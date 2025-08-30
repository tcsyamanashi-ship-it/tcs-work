const jwt = require('jsonwebtoken')
const database = require('../config/database')

// JWT認証ミドルウェア
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization']
    const token = authHeader && authHeader.split(' ')[1] // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        error: '認証が必要です',
        message: 'アクセストークンが提供されていません'
      })
    }

    // トークンの検証
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    
    // ユーザー情報の取得
    const user = await database.get(
      'SELECT id, username, email, full_name, role, is_active FROM users WHERE id = ?',
      [decoded.userId]
    )

    if (!user) {
      return res.status(401).json({
        error: '認証エラー',
        message: 'ユーザーが見つかりません'
      })
    }

    if (!user.is_active) {
      return res.status(401).json({
        error: '認証エラー',
        message: 'アカウントが無効化されています'
      })
    }

    // リクエストオブジェクトにユーザー情報を追加
    req.user = user
    req.userId = user.id
    req.userRole = user.role

    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(403).json({
        error: '認証エラー',
        message: '無効なトークンです'
      })
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(403).json({
        error: '認証エラー',
        message: 'トークンの有効期限が切れています'
      })
    }

    console.error('認証ミドルウェアエラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '認証処理中にエラーが発生しました'
    })
  }
}

// 権限チェックミドルウェア
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: '認証が必要です'
      })
    }

    const userRole = req.user.role
    
    // 配列として渡された場合
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]
    
    if (!roles.includes(userRole)) {
      return res.status(403).json({
        error: '権限エラー',
        message: 'この操作を実行する権限がありません',
        requiredRoles: roles,
        userRole: userRole
      })
    }

    next()
  }
}

// 管理者権限チェック
const requireAdmin = requireRole(['admin'])

// 管理者またはマネージャー権限チェック  
const requireManager = requireRole(['admin', 'manager'])

// 職員以上の権限チェック
const requireStaff = requireRole(['admin', 'manager', 'care_worker', 'staff'])

// 自分のデータまたは管理者権限チェック
const requireOwnerOrAdmin = (getUserIdFromParams) => {
  return (req, res, next) => {
    const requestedUserId = getUserIdFromParams ? getUserIdFromParams(req) : req.params.userId
    const currentUserId = req.user.id
    const userRole = req.user.role

    // 管理者は全てのデータにアクセス可能
    if (userRole === 'admin' || userRole === 'manager') {
      return next()
    }

    // 自分のデータのみアクセス可能
    if (parseInt(requestedUserId) === parseInt(currentUserId)) {
      return next()
    }

    return res.status(403).json({
      error: '権限エラー',
      message: '他のユーザーのデータにはアクセスできません'
    })
  }
}

// 監査ログ記録ミドルウェア
const auditLog = (action, tableName) => {
  return async (req, res, next) => {
    const originalSend = res.send
    
    res.send = function(data) {
      // レスポンスが正常な場合のみログ記録
      if (res.statusCode < 400) {
        const logData = {
          userId: req.user?.id || null,
          action: action || req.method,
          tableName: tableName || 'unknown',
          recordId: req.params.id || null,
          oldValues: req.body.oldValues ? JSON.stringify(req.body.oldValues) : null,
          newValues: JSON.stringify(req.body),
          ipAddress: req.ip || req.connection.remoteAddress,
          userAgent: req.get('User-Agent'),
          timestamp: new Date().toISOString()
        }

        // 非同期でログ挿入（レスポンスをブロックしない）
        database.run(`
          INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values, ip_address, user_agent, timestamp)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          logData.userId,
          logData.action,
          logData.tableName,
          logData.recordId,
          logData.oldValues,
          logData.newValues,
          logData.ipAddress,
          logData.userAgent,
          logData.timestamp
        ]).catch(error => {
          console.error('監査ログ記録エラー:', error)
        })
      }

      originalSend.call(this, data)
    }

    next()
  }
}

// API レート制限（認証後の細かい制御）
const apiRateLimit = (maxRequests = 60, windowMs = 60000) => {
  const requests = new Map()

  return (req, res, next) => {
    const userId = req.user?.id
    if (!userId) return next()

    const now = Date.now()
    const userRequests = requests.get(userId) || []
    
    // 古いリクエストを削除
    const validRequests = userRequests.filter(time => now - time < windowMs)
    
    if (validRequests.length >= maxRequests) {
      return res.status(429).json({
        error: 'レート制限超過',
        message: `${windowMs/1000}秒以内に${maxRequests}回以上のリクエストは送信できません`
      })
    }

    validRequests.push(now)
    requests.set(userId, validRequests)
    
    next()
  }
}

module.exports = {
  authenticateToken,
  requireRole,
  requireAdmin,
  requireManager,
  requireStaff,
  requireOwnerOrAdmin,
  auditLog,
  apiRateLimit
}