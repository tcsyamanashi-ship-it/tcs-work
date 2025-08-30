const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireManager } = require('../middleware/auth')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireManager)

// ダッシュボード統計取得
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0]
    const thisMonth = new Date().toISOString().slice(0, 7)

    // 本日のスケジュール数
    const todaySchedules = await database.get(`
      SELECT COUNT(*) as count FROM schedules WHERE scheduled_date = ?
    `, [today])

    // 今月のサービス記録数
    const monthlyRecords = await database.get(`
      SELECT COUNT(*) as count FROM service_records 
      WHERE date(completed_at) LIKE ?
    `, [`${thisMonth}%`])

    // アクティブ利用者数
    const activeClients = await database.get(`
      SELECT COUNT(*) as count FROM clients WHERE is_active = 1
    `)

    // 未完了スケジュール数
    const incompleteSchedules = await database.get(`
      SELECT COUNT(*) as count FROM schedules 
      WHERE scheduled_date <= ? AND status != 'completed' AND status != 'cancelled'
    `, [today])

    res.json({
      today_schedules: todaySchedules.count,
      monthly_records: monthlyRecords.count,
      active_clients: activeClients.count,
      incomplete_schedules: incompleteSchedules.count
    })

  } catch (error) {
    console.error('ダッシュボード統計取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'ダッシュボード統計の取得中にエラーが発生しました'
    })
  }
})

module.exports = router