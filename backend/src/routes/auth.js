const express = require('express')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const database = require('../config/database')
const { userValidations } = require('../middleware/validation')
const { authenticateToken } = require('../middleware/auth')

const router = express.Router()

// ユーザー登録（管理者のみ）
router.post('/register', userValidations.register, async (req, res) => {
  try {
    const { username, email, password, full_name, role = 'care_worker', phone } = req.body

    // 既存ユーザーの確認
    const existingUser = await database.get(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    )

    if (existingUser) {
      return res.status(400).json({
        error: 'ユーザー登録エラー',
        message: 'ユーザー名またはメールアドレスが既に使用されています'
      })
    }

    // パスワードハッシュ化
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10
    const passwordHash = await bcrypt.hash(password, saltRounds)

    // ユーザー作成
    const result = await database.run(`
      INSERT INTO users (username, email, password_hash, full_name, role, phone)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [username, email, passwordHash, full_name, role, phone])

    // 作成されたユーザー情報を取得（パスワードハッシュを除く）
    const newUser = await database.get(`
      SELECT id, username, email, full_name, role, phone, is_active, created_at
      FROM users WHERE id = ?
    `, [result.id])

    res.status(201).json({
      message: 'ユーザーが正常に登録されました',
      user: newUser
    })

  } catch (error) {
    console.error('ユーザー登録エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'ユーザー登録中にエラーが発生しました'
    })
  }
})

// ログイン
router.post('/login', userValidations.login, async (req, res) => {
  try {
    const { email, password } = req.body

    // ユーザーの取得
    const user = await database.get(
      'SELECT id, username, email, password_hash, full_name, role, is_active FROM users WHERE email = ?',
      [email]
    )

    if (!user) {
      return res.status(401).json({
        error: 'ログインエラー',
        message: 'メールアドレスまたはパスワードが正しくありません'
      })
    }

    // アカウントの有効性確認
    if (!user.is_active) {
      return res.status(401).json({
        error: 'ログインエラー',
        message: 'アカウントが無効化されています。管理者にお問い合わせください'
      })
    }

    // パスワード確認
    const isPasswordValid = await bcrypt.compare(password, user.password_hash)
    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'ログインエラー',
        message: 'メールアドレスまたはパスワードが正しくありません'
      })
    }

    // JWTトークン生成
    const accessToken = jwt.sign(
      { 
        userId: user.id,
        username: user.username,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    )

    // リフレッシュトークン生成
    const refreshToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
    )

    // ログイン記録を監査ログに追加
    await database.run(`
      INSERT INTO audit_logs (user_id, action, table_name, ip_address, user_agent, timestamp)
      VALUES (?, 'LOGIN', 'users', ?, ?, ?)
    `, [
      user.id,
      req.ip || req.connection.remoteAddress,
      req.get('User-Agent'),
      new Date().toISOString()
    ])

    // レスポンス
    res.json({
      message: 'ログインに成功しました',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        role: user.role
      },
      accessToken,
      refreshToken,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    })

  } catch (error) {
    console.error('ログインエラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'ログイン処理中にエラーが発生しました'
    })
  }
})

// トークンリフレッシュ
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body

    if (!refreshToken) {
      return res.status(401).json({
        error: 'トークンエラー',
        message: 'リフレッシュトークンが必要です'
      })
    }

    // リフレッシュトークンの検証
    const decoded = jwt.verify(
      refreshToken, 
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
    )

    // ユーザーの存在確認
    const user = await database.get(
      'SELECT id, username, email, full_name, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    )

    if (!user || !user.is_active) {
      return res.status(401).json({
        error: 'トークンエラー',
        message: '無効なリフレッシュトークンです'
      })
    }

    // 新しいアクセストークンを生成
    const newAccessToken = jwt.sign(
      { 
        userId: user.id,
        username: user.username,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    )

    res.json({
      message: 'トークンが更新されました',
      accessToken: newAccessToken,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    })

  } catch (error) {
    console.error('トークンリフレッシュエラー:', error)
    
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'トークンエラー',
        message: '無効なリフレッシュトークンです'
      })
    }

    res.status(500).json({
      error: 'サーバーエラー',
      message: 'トークン更新中にエラーが発生しました'
    })
  }
})

// ログアウト
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // ログアウト記録を監査ログに追加
    await database.run(`
      INSERT INTO audit_logs (user_id, action, table_name, ip_address, user_agent, timestamp)
      VALUES (?, 'LOGOUT', 'users', ?, ?, ?)
    `, [
      req.user.id,
      req.ip || req.connection.remoteAddress,
      req.get('User-Agent'),
      new Date().toISOString()
    ])

    res.json({
      message: 'ログアウトしました'
    })

  } catch (error) {
    console.error('ログアウトエラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'ログアウト処理中にエラーが発生しました'
    })
  }
})

// 現在のユーザー情報取得
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await database.get(`
      SELECT id, username, email, full_name, role, phone, is_active, created_at, updated_at
      FROM users WHERE id = ?
    `, [req.user.id])

    if (!user) {
      return res.status(404).json({
        error: 'ユーザーが見つかりません'
      })
    }

    res.json({
      user: user
    })

  } catch (error) {
    console.error('ユーザー情報取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'ユーザー情報の取得中にエラーが発生しました'
    })
  }
})

// パスワード変更
router.put('/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body

    // 入力検証
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: 'バリデーションエラー',
        message: '現在のパスワードと新しいパスワードの両方が必要です'
      })
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        error: 'バリデーションエラー',
        message: '新しいパスワードは8文字以上である必要があります'
      })
    }

    // 現在のユーザー情報取得
    const user = await database.get(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.user.id]
    )

    // 現在のパスワード確認
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash)
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        error: 'パスワードエラー',
        message: '現在のパスワードが正しくありません'
      })
    }

    // 新しいパスワードのハッシュ化
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds)

    // パスワード更新
    await database.run(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newPasswordHash, req.user.id]
    )

    // 監査ログ記録
    await database.run(`
      INSERT INTO audit_logs (user_id, action, table_name, record_id, ip_address, user_agent, timestamp)
      VALUES (?, 'PASSWORD_CHANGE', 'users', ?, ?, ?, ?)
    `, [
      req.user.id,
      req.user.id,
      req.ip || req.connection.remoteAddress,
      req.get('User-Agent'),
      new Date().toISOString()
    ])

    res.json({
      message: 'パスワードが正常に変更されました'
    })

  } catch (error) {
    console.error('パスワード変更エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'パスワード変更中にエラーが発生しました'
    })
  }
})

module.exports = router