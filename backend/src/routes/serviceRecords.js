const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff, auditLog } = require('../middleware/auth')
const { serviceRecordValidations, queryValidations } = require('../middleware/validation')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// サービス記録一覧取得
router.get('/', queryValidations.pagination, queryValidations.dateRange, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 20
    const offset = (page - 1) * limit
    const clientId = req.query.client_id
    const providerId = req.query.provider_id
    const startDate = req.query.start_date
    const endDate = req.query.end_date

    let whereClause = 'WHERE 1=1'
    const params = []

    // 利用者フィルタ
    if (clientId) {
      whereClause += ' AND sr.client_id = ?'
      params.push(clientId)
    }

    // 提供者フィルタ
    if (providerId) {
      whereClause += ' AND sr.provider_id = ?'
      params.push(providerId)
    }

    // 日付範囲フィルタ
    if (startDate) {
      whereClause += ' AND date(sr.completed_at) >= ?'
      params.push(startDate)
    }
    if (endDate) {
      whereClause += ' AND date(sr.completed_at) <= ?'
      params.push(endDate)
    }

    // 権限に応じたフィルタリング（ケアワーカーは自分の記録のみ）
    if (req.user.role === 'care_worker') {
      whereClause += ' AND sr.provider_id = ?'
      params.push(req.user.id)
    }

    const serviceRecords = await database.all(`
      SELECT 
        sr.id, sr.schedule_id, sr.client_id, sr.provider_id,
        sr.actual_start_time, sr.actual_end_time, sr.service_content,
        sr.vital_temperature, sr.vital_blood_pressure_systolic, sr.vital_blood_pressure_diastolic,
        sr.vital_pulse, sr.medication_given, sr.medication_notes,
        sr.meal_intake, sr.toilet_assistance, sr.bath_assistance, sr.mobility_assistance,
        sr.client_condition, sr.special_observations, sr.family_communication,
        sr.completed_at,
        c.client_number, c.full_name as client_name,
        u.full_name as provider_name,
        s.scheduled_date, s.start_time as scheduled_start_time, s.end_time as scheduled_end_time,
        st.name as service_type_name
      FROM service_records sr
      JOIN clients c ON sr.client_id = c.id
      JOIN users u ON sr.provider_id = u.id
      JOIN schedules s ON sr.schedule_id = s.id
      JOIN service_types st ON s.service_type_id = st.id
      ${whereClause}
      ORDER BY sr.completed_at DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset])

    res.json({
      service_records: serviceRecords
    })

  } catch (error) {
    console.error('サービス記録一覧取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'サービス記録一覧の取得中にエラーが発生しました'
    })
  }
})

// サービス記録作成
router.post('/', serviceRecordValidations.create, auditLog('CREATE', 'service_records'), async (req, res) => {
  try {
    const {
      schedule_id, client_id, actual_start_time, actual_end_time, service_content,
      vital_temperature, vital_blood_pressure_systolic, vital_blood_pressure_diastolic, vital_pulse,
      medication_given, medication_notes, meal_intake, toilet_assistance, bath_assistance,
      mobility_assistance, client_condition, special_observations, family_communication,
      signature_data, photos
    } = req.body

    // スケジュールの存在確認と権限チェック
    const schedule = await database.get(`
      SELECT s.*, c.full_name as client_name 
      FROM schedules s 
      JOIN clients c ON s.client_id = c.id 
      WHERE s.id = ?
    `, [schedule_id])

    if (!schedule) {
      return res.status(404).json({
        error: 'スケジュールが見つかりません',
        message: '指定されたスケジュールIDが存在しません'
      })
    }

    // 権限チェック（担当者または管理者のみ作成可能）
    if (req.user.role === 'care_worker') {
      if (schedule.assigned_user_id !== req.user.id && schedule.backup_user_id !== req.user.id) {
        return res.status(403).json({
          error: '権限エラー',
          message: '自分の担当するスケジュールのサービス記録のみ作成できます'
        })
      }
    }

    // 既存のサービス記録チェック
    const existingRecord = await database.get(
      'SELECT id FROM service_records WHERE schedule_id = ?',
      [schedule_id]
    )

    if (existingRecord) {
      return res.status(400).json({
        error: 'サービス記録エラー',
        message: 'このスケジュールのサービス記録は既に作成されています'
      })
    }

    // サービス記録作成
    const result = await database.run(`
      INSERT INTO service_records (
        schedule_id, client_id, provider_id,
        actual_start_time, actual_end_time, service_content,
        vital_temperature, vital_blood_pressure_systolic, vital_blood_pressure_diastolic, vital_pulse,
        medication_given, medication_notes, meal_intake, toilet_assistance, bath_assistance,
        mobility_assistance, client_condition, special_observations, family_communication,
        signature_data, photos, completed_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      schedule_id, client_id, req.user.id,
      actual_start_time, actual_end_time, service_content,
      vital_temperature, vital_blood_pressure_systolic, vital_blood_pressure_diastolic, vital_pulse,
      medication_given, medication_notes, meal_intake, toilet_assistance, bath_assistance,
      mobility_assistance, client_condition, special_observations, family_communication,
      signature_data, photos ? JSON.stringify(photos) : null, req.user.id
    ])

    // スケジュールのステータスを完了に更新
    await database.run(
      'UPDATE schedules SET status = "completed", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [schedule_id]
    )

    // 作成されたサービス記録の詳細を取得
    const newRecord = await database.get(`
      SELECT 
        sr.*, c.full_name as client_name, u.full_name as provider_name
      FROM service_records sr
      JOIN clients c ON sr.client_id = c.id
      JOIN users u ON sr.provider_id = u.id
      WHERE sr.id = ?
    `, [result.id])

    res.status(201).json({
      message: 'サービス記録が正常に作成されました',
      service_record: newRecord
    })

  } catch (error) {
    console.error('サービス記録作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'サービス記録作成中にエラーが発生しました'
    })
  }
})

module.exports = router