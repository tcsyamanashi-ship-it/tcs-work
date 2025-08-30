const express = require('express')
const database = require('../config/database')
const { authenticateToken, requireStaff, requireManager, auditLog } = require('../middleware/auth')
const { scheduleValidations, queryValidations } = require('../middleware/validation')

const router = express.Router()

// 全ルートに認証を適用
router.use(authenticateToken)
router.use(requireStaff)

// スケジュール一覧取得
router.get('/', queryValidations.pagination, queryValidations.dateRange, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 50
    const offset = (page - 1) * limit
    const startDate = req.query.start_date || new Date().toISOString().split('T')[0]
    const endDate = req.query.end_date
    const userId = req.query.user_id
    const clientId = req.query.client_id
    const status = req.query.status

    let whereClause = 'WHERE s.scheduled_date >= ?'
    let params = [startDate]

    // 終了日フィルタ
    if (endDate) {
      whereClause += ' AND s.scheduled_date <= ?'
      params.push(endDate)
    }

    // ユーザーフィルタ
    if (userId) {
      whereClause += ' AND (s.assigned_user_id = ? OR s.backup_user_id = ?)'
      params.push(userId, userId)
    }

    // 利用者フィルタ
    if (clientId) {
      whereClause += ' AND s.client_id = ?'
      params.push(clientId)
    }

    // ステータスフィルタ
    if (status) {
      whereClause += ' AND s.status = ?'
      params.push(status)
    }

    // 権限に応じたフィルタリング
    if (req.user.role === 'care_worker') {
      whereClause += ' AND (s.assigned_user_id = ? OR s.backup_user_id = ?)'
      params.push(req.user.id, req.user.id)
    }

    const schedules = await database.all(`
      SELECT 
        s.id, s.client_id, s.service_type_id, s.assigned_user_id, s.backup_user_id,
        s.scheduled_date, s.start_time, s.end_time, s.status, s.notes,
        s.created_at, s.updated_at,
        c.client_number, c.full_name as client_name, c.address as client_address,
        st.name as service_type_name, st.color_code, st.duration_minutes,
        u1.full_name as assigned_user_name,
        u2.full_name as backup_user_name,
        -- サービス記録の完了状況をチェック
        CASE WHEN sr.id IS NOT NULL THEN 1 ELSE 0 END as has_service_record
      FROM schedules s
      JOIN clients c ON s.client_id = c.id
      JOIN service_types st ON s.service_type_id = st.id
      JOIN users u1 ON s.assigned_user_id = u1.id
      LEFT JOIN users u2 ON s.backup_user_id = u2.id
      LEFT JOIN service_records sr ON s.id = sr.schedule_id
      ${whereClause}
      ORDER BY s.scheduled_date ASC, s.start_time ASC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset])

    res.json({
      schedules: schedules,
      filters: {
        start_date: startDate,
        end_date: endDate,
        user_id: userId,
        client_id: clientId,
        status: status
      }
    })

  } catch (error) {
    console.error('スケジュール一覧取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'スケジュール一覧の取得中にエラーが発生しました'
    })
  }
})

// 週間スケジュール取得
router.get('/weekly', async (req, res) => {
  try {
    const weekStart = req.query.week_start || new Date().toISOString().split('T')[0]
    const userId = req.query.user_id

    // 週の開始日から7日間のスケジュールを取得
    let whereClause = 'WHERE s.scheduled_date >= ? AND s.scheduled_date < date(?, "+7 days")'
    let params = [weekStart, weekStart]

    // ユーザーフィルタ
    if (userId) {
      whereClause += ' AND (s.assigned_user_id = ? OR s.backup_user_id = ?)'
      params.push(userId, userId)
    }

    // 権限に応じたフィルタリング
    if (req.user.role === 'care_worker') {
      whereClause += ' AND (s.assigned_user_id = ? OR s.backup_user_id = ?)'
      params.push(req.user.id, req.user.id)
    }

    const schedules = await database.all(`
      SELECT 
        s.id, s.client_id, s.scheduled_date, s.start_time, s.end_time, s.status, s.notes,
        c.full_name as client_name, c.address as client_address,
        st.name as service_type_name, st.color_code, st.duration_minutes,
        u1.full_name as assigned_user_name,
        u2.full_name as backup_user_name,
        CASE WHEN sr.id IS NOT NULL THEN 1 ELSE 0 END as has_service_record
      FROM schedules s
      JOIN clients c ON s.client_id = c.id
      JOIN service_types st ON s.service_type_id = st.id
      JOIN users u1 ON s.assigned_user_id = u1.id
      LEFT JOIN users u2 ON s.backup_user_id = u2.id
      LEFT JOIN service_records sr ON s.id = sr.schedule_id
      ${whereClause}
      ORDER BY s.scheduled_date ASC, s.start_time ASC
    `, params)

    // 日付ごとにグループ化
    const weeklySchedule = {}
    const weekDates = []
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart)
      date.setDate(date.getDate() + i)
      const dateStr = date.toISOString().split('T')[0]
      weekDates.push(dateStr)
      weeklySchedule[dateStr] = []
    }

    schedules.forEach(schedule => {
      const dateStr = schedule.scheduled_date
      if (weeklySchedule[dateStr]) {
        weeklySchedule[dateStr].push(schedule)
      }
    })

    res.json({
      week_start: weekStart,
      week_dates: weekDates,
      schedules: weeklySchedule
    })

  } catch (error) {
    console.error('週間スケジュール取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: '週間スケジュールの取得中にエラーが発生しました'
    })
  }
})

// スケジュール詳細取得
router.get('/:id', async (req, res) => {
  try {
    const scheduleId = req.params.id

    const schedule = await database.get(`
      SELECT 
        s.*,
        c.client_number, c.full_name as client_name, c.phone as client_phone,
        c.address as client_address, c.emergency_contact_name, c.emergency_contact_phone,
        c.special_notes as client_special_notes,
        st.name as service_type_name, st.description as service_type_description,
        st.color_code, st.duration_minutes,
        u1.full_name as assigned_user_name, u1.phone as assigned_user_phone,
        u2.full_name as backup_user_name, u2.phone as backup_user_phone,
        sr.id as service_record_id
      FROM schedules s
      JOIN clients c ON s.client_id = c.id
      JOIN service_types st ON s.service_type_id = st.id
      JOIN users u1 ON s.assigned_user_id = u1.id
      LEFT JOIN users u2 ON s.backup_user_id = u2.id
      LEFT JOIN service_records sr ON s.id = sr.schedule_id
      WHERE s.id = ?
    `, [scheduleId])

    if (!schedule) {
      return res.status(404).json({
        error: 'スケジュールが見つかりません',
        message: '指定されたIDのスケジュールは存在しません'
      })
    }

    // 権限チェック（ケアワーカーは自分の担当分のみ閲覧可能）
    if (req.user.role === 'care_worker') {
      if (schedule.assigned_user_id !== req.user.id && schedule.backup_user_id !== req.user.id) {
        return res.status(403).json({
          error: '権限エラー',
          message: '自分の担当するスケジュールのみ閲覧できます'
        })
      }
    }

    res.json({
      schedule: schedule
    })

  } catch (error) {
    console.error('スケジュール詳細取得エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'スケジュール詳細の取得中にエラーが発生しました'
    })
  }
})

// スケジュール作成（管理者・マネージャーのみ）
router.post('/', requireManager, scheduleValidations.create, auditLog('CREATE', 'schedules'), async (req, res) => {
  try {
    const {
      client_id, service_type_id, assigned_user_id, backup_user_id,
      scheduled_date, start_time, end_time, notes
    } = req.body

    // スケジュール重複チェック
    const conflictSchedule = await database.get(`
      SELECT id FROM schedules 
      WHERE assigned_user_id = ? 
        AND scheduled_date = ? 
        AND status != 'cancelled'
        AND (
          (start_time <= ? AND end_time > ?) OR
          (start_time < ? AND end_time >= ?) OR
          (start_time >= ? AND end_time <= ?)
        )
    `, [
      assigned_user_id, scheduled_date,
      start_time, start_time,
      end_time, end_time,
      start_time, end_time
    ])

    if (conflictSchedule) {
      return res.status(400).json({
        error: 'スケジュール競合エラー',
        message: '指定された時間帯に既に別のスケジュールが登録されています'
      })
    }

    // スケジュール作成
    const result = await database.run(`
      INSERT INTO schedules (
        client_id, service_type_id, assigned_user_id, backup_user_id,
        scheduled_date, start_time, end_time, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      client_id, service_type_id, assigned_user_id, backup_user_id,
      scheduled_date, start_time, end_time, notes, req.user.id
    ])

    // 作成されたスケジュールの詳細を取得
    const newSchedule = await database.get(`
      SELECT 
        s.*,
        c.full_name as client_name,
        st.name as service_type_name,
        u.full_name as assigned_user_name
      FROM schedules s
      JOIN clients c ON s.client_id = c.id
      JOIN service_types st ON s.service_type_id = st.id
      JOIN users u ON s.assigned_user_id = u.id
      WHERE s.id = ?
    `, [result.id])

    res.status(201).json({
      message: 'スケジュールが正常に作成されました',
      schedule: newSchedule
    })

  } catch (error) {
    console.error('スケジュール作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'スケジュール作成中にエラーが発生しました'
    })
  }
})

// スケジュール更新（管理者・マネージャーのみ）
router.put('/:id', requireManager, scheduleValidations.update, auditLog('UPDATE', 'schedules'), async (req, res) => {
  try {
    const scheduleId = req.params.id

    // 現在のスケジュール情報を取得
    const currentSchedule = await database.get('SELECT * FROM schedules WHERE id = ?', [scheduleId])
    
    if (!currentSchedule) {
      return res.status(404).json({
        error: 'スケジュールが見つかりません',
        message: '指定されたIDのスケジュールは存在しません'
      })
    }

    // 更新可能なフィールドの抽出
    const allowedFields = [
      'client_id', 'service_type_id', 'assigned_user_id', 'backup_user_id',
      'scheduled_date', 'start_time', 'end_time', 'status', 'notes'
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

    // スケジュール重複チェック（担当者・日時が変更される場合）
    if (req.body.assigned_user_id || req.body.scheduled_date || req.body.start_time || req.body.end_time) {
      const checkUserId = req.body.assigned_user_id || currentSchedule.assigned_user_id
      const checkDate = req.body.scheduled_date || currentSchedule.scheduled_date
      const checkStartTime = req.body.start_time || currentSchedule.start_time
      const checkEndTime = req.body.end_time || currentSchedule.end_time

      const conflictSchedule = await database.get(`
        SELECT id FROM schedules 
        WHERE assigned_user_id = ? 
          AND scheduled_date = ? 
          AND status != 'cancelled'
          AND id != ?
          AND (
            (start_time <= ? AND end_time > ?) OR
            (start_time < ? AND end_time >= ?) OR
            (start_time >= ? AND end_time <= ?)
          )
      `, [
        checkUserId, checkDate, scheduleId,
        checkStartTime, checkStartTime,
        checkEndTime, checkEndTime,
        checkStartTime, checkEndTime
      ])

      if (conflictSchedule) {
        return res.status(400).json({
          error: 'スケジュール競合エラー',
          message: '指定された時間帯に既に別のスケジュールが登録されています'
        })
      }
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP')
    updateValues.push(scheduleId)

    // スケジュール更新
    await database.run(`
      UPDATE schedules SET ${updateFields.join(', ')} WHERE id = ?
    `, updateValues)

    // 更新後のスケジュール情報を取得
    const updatedSchedule = await database.get(`
      SELECT 
        s.*,
        c.full_name as client_name,
        st.name as service_type_name,
        u.full_name as assigned_user_name
      FROM schedules s
      JOIN clients c ON s.client_id = c.id
      JOIN service_types st ON s.service_type_id = st.id
      JOIN users u ON s.assigned_user_id = u.id
      WHERE s.id = ?
    `, [scheduleId])

    // 監査ログ用の古い値を追加
    req.body.oldValues = currentSchedule

    res.json({
      message: 'スケジュールが正常に更新されました',
      schedule: updatedSchedule
    })

  } catch (error) {
    console.error('スケジュール更新エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'スケジュール更新中にエラーが発生しました'
    })
  }
})

// スケジュール削除（管理者・マネージャーのみ）
router.delete('/:id', requireManager, auditLog('DELETE', 'schedules'), async (req, res) => {
  try {
    const scheduleId = req.params.id

    const schedule = await database.get('SELECT * FROM schedules WHERE id = ?', [scheduleId])
    
    if (!schedule) {
      return res.status(404).json({
        error: 'スケジュールが見つかりません',
        message: '指定されたIDのスケジュールは存在しません'
      })
    }

    // サービス記録が既に作成されている場合は削除不可
    const existingRecord = await database.get(
      'SELECT id FROM service_records WHERE schedule_id = ?',
      [scheduleId]
    )

    if (existingRecord) {
      return res.status(400).json({
        error: '削除エラー',
        message: 'サービス記録が既に作成されているスケジュールは削除できません'
      })
    }

    // スケジュール削除
    await database.run('DELETE FROM schedules WHERE id = ?', [scheduleId])

    res.json({
      message: 'スケジュールが正常に削除されました',
      schedule_id: parseInt(scheduleId)
    })

  } catch (error) {
    console.error('スケジュール削除エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'スケジュール削除中にエラーが発生しました'
    })
  }
})

// スケジュール一括作成（定期スケジュール用）
router.post('/bulk', requireManager, async (req, res) => {
  try {
    const { template, start_date, end_date, exclude_dates = [] } = req.body

    if (!template || !start_date || !end_date) {
      return res.status(400).json({
        error: 'バリデーションエラー',
        message: 'テンプレート、開始日、終了日は必須です'
      })
    }

    const schedules = []
    const errors = []
    
    // 日付範囲でループ
    const currentDate = new Date(start_date)
    const endDateObj = new Date(end_date)

    while (currentDate <= endDateObj) {
      const dateStr = currentDate.toISOString().split('T')[0]
      const dayOfWeek = currentDate.getDay() // 0=日曜日, 1=月曜日...
      
      // 除外日付をスキップ
      if (exclude_dates.includes(dateStr)) {
        currentDate.setDate(currentDate.getDate() + 1)
        continue
      }

      // テンプレートの曜日設定に基づいてスケジュール作成
      if (template.days_of_week && template.days_of_week.includes(dayOfWeek)) {
        try {
          // スケジュール重複チェック
          const conflictSchedule = await database.get(`
            SELECT id FROM schedules 
            WHERE assigned_user_id = ? 
              AND scheduled_date = ? 
              AND status != 'cancelled'
              AND (
                (start_time <= ? AND end_time > ?) OR
                (start_time < ? AND end_time >= ?) OR
                (start_time >= ? AND end_time <= ?)
              )
          `, [
            template.assigned_user_id, dateStr,
            template.start_time, template.start_time,
            template.end_time, template.end_time,
            template.start_time, template.end_time
          ])

          if (!conflictSchedule) {
            const result = await database.run(`
              INSERT INTO schedules (
                client_id, service_type_id, assigned_user_id, backup_user_id,
                scheduled_date, start_time, end_time, notes, created_by
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              template.client_id,
              template.service_type_id,
              template.assigned_user_id,
              template.backup_user_id,
              dateStr,
              template.start_time,
              template.end_time,
              template.notes,
              req.user.id
            ])
            
            schedules.push({ id: result.id, date: dateStr })
          } else {
            errors.push({ date: dateStr, error: 'スケジュール競合' })
          }
        } catch (error) {
          errors.push({ date: dateStr, error: error.message })
        }
      }

      currentDate.setDate(currentDate.getDate() + 1)
    }

    res.json({
      message: `${schedules.length}件のスケジュールが作成されました`,
      created_schedules: schedules,
      errors: errors
    })

  } catch (error) {
    console.error('スケジュール一括作成エラー:', error)
    res.status(500).json({
      error: 'サーバーエラー',
      message: 'スケジュール一括作成中にエラーが発生しました'
    })
  }
})

module.exports = router