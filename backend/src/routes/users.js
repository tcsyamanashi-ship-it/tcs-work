const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireManager, requireAdmin, auditLog } = require('../middleware/auth')
const { userValidations, queryValidations } = require('../middleware/validation')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)

// ユーザー一覧取得（管理者・マネージャーのみ）
router.get('/', requireManager, queryValidations.pagination, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 20
    const offset = (page - 1) * limit
    const search = req.query.search || ''
    const role = req.query.role
    const isActive = req.query.is_active !== 'false'

    let whereClause = 'WHERE 1=1'
    const params = []

    // 検索条件
    if (search) {
      whereClause += ' AND (full_name LIKE ? OR username LIKE ? OR email LIKE ?)'
      params.push(`%${search}%`, `%${search}%`, `%${search}%`)
    }

    // 役職フィルタ
    if (role) {
      whereClause += ' AND role = ?'
      params.push(role)
    }

    // アクティブ状態フィルタ
    whereClause += ' AND is_active = ?'
    params.push(isActive)

    // 総件数取得
    const countResult = await database.get(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      params
    )
    const total = countResult.total

    // ユーザーデータ取得
    const users = await database.all(`
      SELECT 
        id, username, email, full_name, role, phone, is_active, created_at, updated_at
      FROM users 
      ${whereClause}
      ORDER BY full_name ASC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset])

    res.json({
      users: users,
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit),
        total_items: total,
        items_per_page: limit
      }
    })

  } catch (error) {
    console.error('ユーザー一覧取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'ユーザー一覧の取得中にエラーが発生しました'
    })
  }
})

module.exports = router