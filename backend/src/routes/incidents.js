const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff, requireManager, auditLog } = require('../middleware/auth')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// インシデント一覧取得
router.get('/', async (req, res) => {
  try {
    const incidents = await database.all(`
      SELECT 
        i.*, c.full_name as client_name, u.full_name as reported_by_name
      FROM incidents i
      LEFT JOIN clients c ON i.client_id = c.id
      JOIN users u ON i.reported_by = u.id
      ORDER BY i.incident_date DESC
      LIMIT 50
    `)

    res.json({ incidents })

  } catch (error) {
    console.error('インシデント一覧取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'インシデント一覧の取得中にエラーが発生しました'
    })
  }
})

// インシデント作成
router.post('/', auditLog('CREATE', 'incidents'), async (req, res) => {
  try {
    const {
      client_id, incident_date, incident_type, severity, location, description,
      immediate_action, follow_up_action, family_notified, manager_notified, external_agencies_notified
    } = req.body

    const result = await database.run(`
      INSERT INTO incidents (
        client_id, reported_by, incident_date, incident_type, severity, location, description,
        immediate_action, follow_up_action, family_notified, manager_notified, external_agencies_notified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      client_id, req.user.id, incident_date, incident_type, severity, location, description,
      immediate_action, follow_up_action, family_notified, manager_notified, external_agencies_notified
    ])

    res.status(201).json({
      message: 'インシデントが正常に報告されました',
      incident_id: result.id
    })

  } catch (error) {
    console.error('インシデント作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'インシデント報告中にエラーが発生しました'
    })
  }
})

module.exports = router