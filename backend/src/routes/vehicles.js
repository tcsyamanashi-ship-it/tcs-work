const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff } = require('../middleware/auth')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// 車両一覧取得
router.get('/', async (req, res) => {
  try {
    const vehicles = await database.all(`
      SELECT * FROM vehicles WHERE is_active = 1 ORDER BY vehicle_name ASC
    `)

    res.json({ vehicles })

  } catch (error) {
    console.error('車両一覧取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '車両一覧の取得中にエラーが発生しました'
    })
  }
})

// 車両チェック記録作成
router.post('/:id/checks', async (req, res) => {
  try {
    const vehicleId = req.params.id
    const {
      check_date, pre_departure_check, fuel_level, tire_condition, brake_function,
      lights_working, wheelchair_equipment_secured, emergency_kit_present,
      cleanliness_check, mileage_start, mileage_end, notes
    } = req.body

    const result = await database.run(`
      INSERT INTO vehicle_checks (
        vehicle_id, checked_by, check_date, pre_departure_check, fuel_level,
        tire_condition, brake_function, lights_working, wheelchair_equipment_secured,
        emergency_kit_present, cleanliness_check, mileage_start, mileage_end, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      vehicleId, req.user.id, check_date, pre_departure_check, fuel_level,
      tire_condition, brake_function, lights_working, wheelchair_equipment_secured,
      emergency_kit_present, cleanliness_check, mileage_start, mileage_end, notes
    ])

    res.status(201).json({
      message: '車両チェック記録が正常に作成されました',
      check_id: result.id
    })

  } catch (error) {
    console.error('車両チェック記録作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '車両チェック記録作成中にエラーが発生しました'
    })
  }
})

module.exports = router