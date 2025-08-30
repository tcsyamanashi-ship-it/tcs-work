const { body, param, query, validationResult } = require('express-validator')

// バリデーションエラーハンドラー
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'バリデーションエラー',
      details: errors.array().map(error => ({
        field: error.path,
        message: error.msg,
        value: error.value
      }))
    })
  }
  
  next()
}

// 共通バリデーションルール
const commonValidations = {
  id: param('id').isInt({ min: 1 }).withMessage('有効なIDを指定してください'),
  
  email: body('email')
    .isEmail()
    .withMessage('有効なメールアドレスを入力してください')
    .normalizeEmail(),
  
  phone: body('phone')
    .optional()
    .matches(/^[0-9-+()]*$/)
    .withMessage('有効な電話番号を入力してください'),
  
  date: (field) => body(field)
    .isISO8601()
    .withMessage('有効な日付形式(YYYY-MM-DD)を入力してください'),
  
  time: (field) => body(field)
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('有効な時刻形式(HH:MM)を入力してください'),
  
  gender: body('gender')
    .isIn(['male', 'female', 'other'])
    .withMessage('性別は male, female, other のいずれかを指定してください')
}

// ユーザー関連バリデーション
const userValidations = {
  register: [
    body('username')
      .isLength({ min: 3, max: 50 })
      .withMessage('ユーザー名は3文字以上50文字以下で入力してください')
      .matches(/^[a-zA-Z0-9._-]+$/)
      .withMessage('ユーザー名は英数字とピリオド、アンダースコア、ハイフンのみ使用可能です'),
    
    commonValidations.email,
    
    body('password')
      .isLength({ min: 8 })
      .withMessage('パスワードは8文字以上で入力してください')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('パスワードは大文字、小文字、数字をそれぞれ1文字以上含む必要があります'),
    
    body('full_name')
      .isLength({ min: 1, max: 100 })
      .withMessage('氏名を入力してください'),
    
    body('role')
      .optional()
      .isIn(['admin', 'manager', 'care_worker', 'staff'])
      .withMessage('有効な役職を指定してください'),
    
    commonValidations.phone,
    
    handleValidationErrors
  ],

  login: [
    body('email').isEmail().withMessage('有効なメールアドレスを入力してください'),
    body('password').notEmpty().withMessage('パスワードを入力してください'),
    handleValidationErrors
  ],

  update: [
    commonValidations.id,
    body('email').optional().isEmail().withMessage('有効なメールアドレスを入力してください'),
    body('full_name').optional().isLength({ min: 1, max: 100 }).withMessage('氏名を入力してください'),
    body('role').optional().isIn(['admin', 'manager', 'care_worker', 'staff']).withMessage('有効な役職を指定してください'),
    commonValidations.phone,
    handleValidationErrors
  ]
}

// 利用者関連バリデーション
const clientValidations = {
  create: [
    body('client_number')
      .isLength({ min: 1, max: 20 })
      .withMessage('利用者番号を入力してください'),
    
    body('full_name')
      .isLength({ min: 1, max: 100 })
      .withMessage('氏名を入力してください'),
    
    body('full_name_kana')
      .optional()
      .isLength({ max: 100 })
      .withMessage('フリガナは100文字以下で入力してください'),
    
    commonValidations.gender,
    
    body('date_of_birth')
      .isISO8601()
      .withMessage('有効な生年月日を入力してください')
      .custom(value => {
        const birthDate = new Date(value)
        const today = new Date()
        if (birthDate > today) {
          throw new Error('生年月日は現在の日付より前である必要があります')
        }
        return true
      }),
    
    body('address').optional().isLength({ max: 500 }).withMessage('住所は500文字以下で入力してください'),
    commonValidations.phone,
    
    body('care_level')
      .optional()
      .isIn(['要支援1', '要支援2', '要介護1', '要介護2', '要介護3', '要介護4', '要介護5'])
      .withMessage('有効な要介護度を指定してください'),
    
    body('emergency_contact_name')
      .isLength({ min: 1, max: 100 })
      .withMessage('緊急連絡先氏名を入力してください'),
    
    body('emergency_contact_phone')
      .matches(/^[0-9-+()]*$/)
      .withMessage('有効な緊急連絡先電話番号を入力してください'),
    
    body('adl_score')
      .optional()
      .isInt({ min: 0, max: 100 })
      .withMessage('ADL得点は0から100の間で入力してください'),
    
    handleValidationErrors
  ],

  update: [
    commonValidations.id,
    body('full_name').optional().isLength({ min: 1, max: 100 }).withMessage('氏名を入力してください'),
    body('full_name_kana').optional().isLength({ max: 100 }).withMessage('フリガナは100文字以下で入力してください'),
    body('gender').optional().isIn(['male', 'female', 'other']).withMessage('性別は male, female, other のいずれかを指定してください'),
    body('date_of_birth').optional().isISO8601().withMessage('有効な生年月日を入力してください'),
    body('adl_score').optional().isInt({ min: 0, max: 100 }).withMessage('ADL得点は0から100の間で入力してください'),
    handleValidationErrors
  ]
}

// スケジュール関連バリデーション
const scheduleValidations = {
  create: [
    body('client_id').isInt({ min: 1 }).withMessage('有効な利用者IDを指定してください'),
    body('service_type_id').isInt({ min: 1 }).withMessage('有効なサービス種別IDを指定してください'),
    body('assigned_user_id').isInt({ min: 1 }).withMessage('有効な担当者IDを指定してください'),
    body('backup_user_id').optional().isInt({ min: 1 }).withMessage('有効なバックアップ担当者IDを指定してください'),
    
    commonValidations.date('scheduled_date'),
    commonValidations.time('start_time'),
    commonValidations.time('end_time'),
    
    body('start_time').custom((startTime, { req }) => {
      const endTime = req.body.end_time
      if (endTime && startTime >= endTime) {
        throw new Error('開始時刻は終了時刻より前である必要があります')
      }
      return true
    }),
    
    body('notes').optional().isLength({ max: 1000 }).withMessage('備考は1000文字以下で入力してください'),
    
    handleValidationErrors
  ],

  update: [
    commonValidations.id,
    body('client_id').optional().isInt({ min: 1 }).withMessage('有効な利用者IDを指定してください'),
    body('service_type_id').optional().isInt({ min: 1 }).withMessage('有効なサービス種別IDを指定してください'),
    body('assigned_user_id').optional().isInt({ min: 1 }).withMessage('有効な担当者IDを指定してください'),
    body('backup_user_id').optional().isInt({ min: 1 }).withMessage('有効なバックアップ担当者IDを指定してください'),
    commonValidations.date('scheduled_date').optional(),
    commonValidations.time('start_time').optional(),
    commonValidations.time('end_time').optional(),
    body('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled']).withMessage('有効なステータスを指定してください'),
    handleValidationErrors
  ]
}

// サービス記録バリデーション
const serviceRecordValidations = {
  create: [
    body('schedule_id').isInt({ min: 1 }).withMessage('有効なスケジュールIDを指定してください'),
    body('client_id').isInt({ min: 1 }).withMessage('有効な利用者IDを指定してください'),
    
    body('actual_start_time').optional().isISO8601().withMessage('有効な開始時刻を入力してください'),
    body('actual_end_time').optional().isISO8601().withMessage('有効な終了時刻を入力してください'),
    
    body('vital_temperature').optional().isFloat({ min: 30, max: 45 }).withMessage('体温は30-45度の範囲で入力してください'),
    body('vital_blood_pressure_systolic').optional().isInt({ min: 50, max: 300 }).withMessage('収縮期血圧は50-300の範囲で入力してください'),
    body('vital_blood_pressure_diastolic').optional().isInt({ min: 30, max: 200 }).withMessage('拡張期血圧は30-200の範囲で入力してください'),
    body('vital_pulse').optional().isInt({ min: 30, max: 200 }).withMessage('脈拍は30-200の範囲で入力してください'),
    
    body('medication_given').optional().isBoolean().withMessage('服薬確認は真偽値で入力してください'),
    body('toilet_assistance').optional().isBoolean().withMessage('排泄介助は真偽値で入力してください'),
    body('bath_assistance').optional().isBoolean().withMessage('入浴介助は真偽値で入力してください'),
    body('mobility_assistance').optional().isBoolean().withMessage('移動介助は真偽値で入力してください'),
    
    handleValidationErrors
  ]
}

// バイタルサイン関連バリデーション
const vitalSignValidations = {
  create: [
    body('client_id').isInt({ min: 1 }).withMessage('有効な利用者IDを指定してください'),
    body('temperature').optional().isFloat({ min: 30, max: 45 }).withMessage('体温は30-45度の範囲で入力してください'),
    body('blood_pressure_systolic').optional().isInt({ min: 50, max: 300 }).withMessage('収縮期血圧は50-300の範囲で入力してください'),
    body('blood_pressure_diastolic').optional().isInt({ min: 30, max: 200 }).withMessage('拡張期血圧は30-200の範囲で入力してください'),
    body('pulse').optional().isInt({ min: 30, max: 200 }).withMessage('脈拍は30-200の範囲で入力してください'),
    body('respiratory_rate').optional().isInt({ min: 5, max: 50 }).withMessage('呼吸数は5-50の範囲で入力してください'),
    body('oxygen_saturation').optional().isInt({ min: 50, max: 100 }).withMessage('酸素飽和度は50-100の範囲で入力してください'),
    body('weight').optional().isFloat({ min: 10, max: 200 }).withMessage('体重は10-200kgの範囲で入力してください'),
    handleValidationErrors
  ]
}

// クエリパラメータバリデーション
const queryValidations = {
  pagination: [
    query('page').optional().isInt({ min: 1 }).withMessage('ページ番号は1以上の整数を指定してください'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('取得件数は1-100の範囲で指定してください'),
    handleValidationErrors
  ],
  
  dateRange: [
    query('start_date').optional().isISO8601().withMessage('開始日は有効な日付形式で指定してください'),
    query('end_date').optional().isISO8601().withMessage('終了日は有効な日付形式で指定してください'),
    query('start_date').optional().custom((startDate, { req }) => {
      const endDate = req.query.end_date
      if (endDate && new Date(startDate) > new Date(endDate)) {
        throw new Error('開始日は終了日より前である必要があります')
      }
      return true
    }),
    handleValidationErrors
  ]
}

module.exports = {
  handleValidationErrors,
  commonValidations,
  userValidations,
  clientValidations,
  scheduleValidations,
  serviceRecordValidations,
  vitalSignValidations,
  queryValidations
}