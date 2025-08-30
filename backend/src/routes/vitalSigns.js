const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff, auditLog } = require('../middleware/auth')
const { vitalSignValidations } = require('../middleware/validation')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// バイタルサイン記録作成
router.post('/', vitalSignValidations.create, auditLog('CREATE', 'vital_signs'), async (req, res) => {
  try {
    const {
      client_id, temperature, blood_pressure_systolic, blood_pressure_diastolic,
      pulse, respiratory_rate, oxygen_saturation, weight, notes
    } = req.body

    // 利用者の存在確認
    const client = await database.get('SELECT id, full_name FROM clients WHERE id = ? AND is_active = 1', [client_id])
    
    if (!client) {
      return res.status(404).json({
        error: '利用者が見つかりません',
        message: '指定された利用者IDが存在しないか、無効化されています'
      })
    }

    // バイタルサイン記録作成
    const result = await database.run(`
      INSERT INTO vital_signs (
        client_id, recorded_by, temperature, blood_pressure_systolic, blood_pressure_diastolic,
        pulse, respiratory_rate, oxygen_saturation, weight, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      client_id, req.user.id, temperature, blood_pressure_systolic, blood_pressure_diastolic,
      pulse, respiratory_rate, oxygen_saturation, weight, notes
    ])

    // 作成された記録の詳細を取得
    const newVitalSign = await database.get(`
      SELECT 
        vs.*, c.full_name as client_name, u.full_name as recorded_by_name
      FROM vital_signs vs
      JOIN clients c ON vs.client_id = c.id
      JOIN users u ON vs.recorded_by = u.id
      WHERE vs.id = ?
    `, [result.id])

    res.status(201).json({
      message: 'バイタルサイン記録が正常に作成されました',
      vital_sign: newVitalSign
    })

  } catch (error) {
    console.error('バイタルサイン記録作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'バイタルサイン記録作成中にエラーが発生しました'
    })
  }
})

module.exports = router