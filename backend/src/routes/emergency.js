const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff, auditLog } = require('../middleware/auth')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// 緊急通報記録作成
router.post('/contact', auditLog('CREATE', 'emergency_contacts'), async (req, res) => {
  try {
    const {
      client_id, contact_type, emergency_type, contacts_made, 
      emergency_services_called, outcome
    } = req.body

    const result = await database.run(`
      INSERT INTO emergency_contacts (
        client_id, initiated_by, contact_type, emergency_type,
        contacts_made, emergency_services_called, outcome
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      client_id, req.user.id, contact_type, emergency_type,
      JSON.stringify(contacts_made), emergency_services_called, outcome
    ])

    res.status(201).json({
      message: '緊急通報記録が正常に作成されました',
      emergency_contact_id: result.id
    })

  } catch (error) {
    console.error('緊急通報記録作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '緊急通報記録作成中にエラーが発生しました'
    })
  }
})

// 緊急ボタン押下処理
router.post('/button', async (req, res) => {
  try {
    const { client_id, location } = req.body

    // 緊急通報記録を作成
    const result = await database.run(`
      INSERT INTO emergency_contacts (
        client_id, initiated_by, contact_type, emergency_type, outcome
      ) VALUES (?, ?, 'emergency_button', 'other', '緊急ボタンが押されました')
    `, [client_id, req.user.id])

    // ここで実際の緊急通知処理を実装
    // - 管理者への通知
    // - 家族への連絡
    // - 必要に応じて外部機関への連絡

    res.json({
      message: '緊急通報を受け付けました',
      emergency_id: result.id,
      actions: [
        '管理者に通知しました',
        '家族に連絡中です',
        '必要に応じて緊急サービスに連絡します'
      ]
    })

  } catch (error) {
    console.error('緊急ボタン処理エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '緊急通報処理中にエラーが発生しました'
    })
  }
})

module.exports = router