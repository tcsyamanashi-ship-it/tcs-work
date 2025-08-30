const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff, requireManager, auditLog } = require('../middleware/auth')
const { clientValidations, queryValidations } = require('../middleware/validation')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// 利用者一覧取得
router.get('/', queryValidations.pagination, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 20
    const offset = (page - 1) * limit
    const search = req.query.search || ''
    const isActive = req.query.is_active !== 'false' // デフォルトはアクティブなユーザーのみ

    let whereClause = 'WHERE 1=1'
    const params = []

    // 検索条件
    if (search) {
      whereClause += ' AND (full_name LIKE ? OR full_name_kana LIKE ? OR client_number LIKE ?)'
      params.push(`%${search}%`, `%${search}%`, `%${search}%`)
    }

    // アクティブ状態フィルタ
    if (isActive !== undefined) {
      whereClause += ' AND is_active = ?'
      params.push(isActive)
    }

    // 総件数取得
    const countResult = await database.get(
      `SELECT COUNT(*) as total FROM clients ${whereClause}`,
      params
    )
    const total = countResult.total

    // 利用者データ取得
    const clients = await database.all(`
      SELECT 
        id, client_number, full_name, full_name_kana, gender, 
        date_of_birth,
        CASE 
          WHEN date_of_birth IS NOT NULL 
          THEN (julianday('now') - julianday(date_of_birth)) / 365.25 
          ELSE NULL 
        END as age,
        address, phone, care_level, emergency_contact_name, 
        emergency_contact_phone, emergency_contact_relationship,
        care_manager_name, care_manager_phone, adl_score, cognitive_level,
        is_active, created_at, updated_at
      FROM clients 
      ${whereClause}
      ORDER BY full_name ASC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset])

    res.json({
      clients: clients.map(client => ({
        ...client,
        age: client.age ? Math.floor(client.age) : null
      })),
      pagination: {
        current_page: page,
        total_pages: Math.ceil(total / limit),
        total_items: total,
        items_per_page: limit
      }
    })

  } catch (error) {
    console.error('利用者一覧取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '利用者一覧の取得中にエラーが発生しました'
    })
  }
})

// 利用者詳細取得
router.get('/:id', async (req, res) => {
  try {
    const clientId = req.params.id

    const client = await database.get(`
      SELECT 
        *, 
        CASE 
          WHEN date_of_birth IS NOT NULL 
          THEN (julianday('now') - julianday(date_of_birth)) / 365.25 
          ELSE NULL 
        END as age
      FROM clients 
      WHERE id = ?
    `, [clientId])

    if (!client) {
      return res.status(404).json({
        error: '利用者が見つかりません',
        message: '指定されたIDの利用者は存在しません'
      })
    }

    // 最近のサービス記録も取得
    const recentRecords = await database.all(`
      SELECT 
        sr.id, sr.actual_start_time, sr.actual_end_time, sr.service_content,
        sr.vital_temperature, sr.vital_blood_pressure_systolic, sr.vital_blood_pressure_diastolic,
        sr.vital_pulse, sr.client_condition, sr.completed_at,
        u.full_name as provider_name,
        st.name as service_type_name
      FROM service_records sr
      JOIN users u ON sr.provider_id = u.id
      JOIN schedules s ON sr.schedule_id = s.id
      JOIN service_types st ON s.service_type_id = st.id
      WHERE sr.client_id = ?
      ORDER BY sr.completed_at DESC
      LIMIT 5
    `, [clientId])

    // 今後のスケジュールも取得
    const upcomingSchedules = await database.all(`
      SELECT 
        s.id, s.scheduled_date, s.start_time, s.end_time, s.status, s.notes,
        st.name as service_type_name, st.color_code,
        u.full_name as assigned_user_name
      FROM schedules s
      JOIN service_types st ON s.service_type_id = st.id
      JOIN users u ON s.assigned_user_id = u.id
      WHERE s.client_id = ? AND s.scheduled_date >= date('now')
      ORDER BY s.scheduled_date ASC, s.start_time ASC
      LIMIT 10
    `, [clientId])

    res.json({
      client: {
        ...client,
        age: client.age ? Math.floor(client.age) : null
      },
      recent_records: recentRecords,
      upcoming_schedules: upcomingSchedules
    })

  } catch (error) {
    console.error('利用者詳細取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '利用者詳細の取得中にエラーが発生しました'
    })
  }
})

// 利用者作成（管理者・マネージャーのみ）
router.post('/', requireManager, clientValidations.create, auditLog('CREATE', 'clients'), async (req, res) => {
  try {
    const {
      client_number, full_name, full_name_kana, gender, date_of_birth,
      address, phone, care_level, insurance_number,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
      care_manager_name, care_manager_phone,
      medical_history, allergies, medications, special_notes,
      adl_score, cognitive_level
    } = req.body

    // 利用者番号の重複チェック
    const existingClient = await database.get(
      'SELECT id FROM clients WHERE client_number = ?',
      [client_number]
    )

    if (existingClient) {
      return res.status(400).json({
        error: '利用者番号エラー',
        message: 'この利用者番号は既に使用されています'
      })
    }

    // 利用者作成
    const result = await database.run(`
      INSERT INTO clients (
        client_number, full_name, full_name_kana, gender, date_of_birth,
        address, phone, care_level, insurance_number,
        emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
        care_manager_name, care_manager_phone,
        medical_history, allergies, medications, special_notes,
        adl_score, cognitive_level
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      client_number, full_name, full_name_kana, gender, date_of_birth,
      address, phone, care_level, insurance_number,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
      care_manager_name, care_manager_phone,
      medical_history, allergies, medications, special_notes,
      adl_score, cognitive_level
    ])

    // 作成された利用者情報を取得
    const newClient = await database.get(
      'SELECT * FROM clients WHERE id = ?',
      [result.id]
    )

    res.status(201).json({
      message: '利用者が正常に作成されました',
      client: newClient
    })

  } catch (error) {
    console.error('利用者作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '利用者作成中にエラーが発生しました'
    })
  }
})

// 利用者更新（管理者・マネージャーのみ）
router.put('/:id', requireManager, clientValidations.update, auditLog('UPDATE', 'clients'), async (req, res) => {
  try {
    const clientId = req.params.id

    // 現在の利用者情報を取得（監査ログ用）
    const currentClient = await database.get('SELECT * FROM clients WHERE id = ?', [clientId])
    
    if (!currentClient) {
      return res.status(404).json({
        error: '利用者が見つかりません',
        message: '指定されたIDの利用者は存在しません'
      })
    }

    // 更新可能なフィールドの抽出
    const allowedFields = [
      'full_name', 'full_name_kana', 'gender', 'date_of_birth',
      'address', 'phone', 'care_level', 'insurance_number',
      'emergency_contact_name', 'emergency_contact_phone', 'emergency_contact_relationship',
      'care_manager_name', 'care_manager_phone',
      'medical_history', 'allergies', 'medications', 'special_notes',
      'adl_score', 'cognitive_level', 'is_active'
    ]

    const updateFields = []
    const updateValues = []

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateFields.push(`${field} = ?`)
        updateValues.push(req.body[field])
      }
    })

    if (updateFields.length === 0) {
      return res.status(400).json({
        error: 'バリデーションエラー',
        message: '更新するフィールドが指定されていません'
      })
    }

    // 利用者番号の重複チェック（変更される場合）
    if (req.body.client_number && req.body.client_number !== currentClient.client_number) {
      const existingClient = await database.get(
        'SELECT id FROM clients WHERE client_number = ? AND id != ?',
        [req.body.client_number, clientId]
      )

      if (existingClient) {
        return res.status(400).json({
          error: '利用者番号エラー',
          message: 'この利用者番号は既に使用されています'
        })
      }

      updateFields.push('client_number = ?')
      updateValues.push(req.body.client_number)
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP')
    updateValues.push(clientId)

    // 利用者情報更新
    await database.run(`
      UPDATE clients SET ${updateFields.join(', ')} WHERE id = ?
    `, updateValues)

    // 更新後の利用者情報を取得
    const updatedClient = await database.get('SELECT * FROM clients WHERE id = ?', [clientId])

    // 監査ログ用の古い値を追加
    req.body.oldValues = currentClient

    res.json({
      message: '利用者情報が正常に更新されました',
      client: updatedClient
    })

  } catch (error) {
    console.error('利用者更新エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '利用者更新中にエラーが発生しました'
    })
  }
})

// 利用者削除（論理削除）（管理者・マネージャーのみ）
router.delete('/:id', requireManager, auditLog('DELETE', 'clients'), async (req, res) => {
  try {
    const clientId = req.params.id

    const client = await database.get('SELECT * FROM clients WHERE id = ?', [clientId])
    
    if (!client) {
      return res.status(404).json({
        error: '利用者が見つかりません',
        message: '指定されたIDの利用者は存在しません'
      })
    }

    // 論理削除（is_activeをfalseにする）
    await database.run(
      'UPDATE clients SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [clientId]
    )

    res.json({
      message: '利用者が正常に削除されました',
      client_id: parseInt(clientId)
    })

  } catch (error) {
    console.error('利用者削除エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '利用者削除中にエラーが発生しました'
    })
  }
})

// 利用者のバイタルサイン履歴取得
router.get('/:id/vital-signs', queryValidations.pagination, queryValidations.dateRange, async (req, res) => {
  try {
    const clientId = req.params.id
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const offset = (page - 1) * limit

    let whereClause = 'WHERE client_id = ?'
    const params = [clientId]

    // 日付範囲フィルタ
    if (req.query.start_date) {
      whereClause += ' AND date(recorded_at) >= ?'
      params.push(req.query.start_date)
    }
    if (req.query.end_date) {
      whereClause += ' AND date(recorded_at) <= ?'
      params.push(req.query.end_date)
    }

    const vitalSigns = await database.all(`
      SELECT 
        vs.*, u.full_name as recorded_by_name
      FROM vital_signs vs
      JOIN users u ON vs.recorded_by = u.id
      ${whereClause}
      ORDER BY vs.recorded_at DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset])

    res.json({
      vital_signs: vitalSigns,
      client_id: parseInt(clientId)
    })

  } catch (error) {
    console.error('バイタルサイン履歴取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'バイタルサイン履歴の取得中にエラーが発生しました'
    })
  }
})

module.exports = router