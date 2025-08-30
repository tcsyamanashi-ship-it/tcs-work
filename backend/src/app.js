require('dotenv').config()
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const morgan = require('morgan')
const compression = require('compression')
const rateLimit = require('express-rate-limit')
const path = require('path')
const fs = require('fs')

const database = require('./config/database')

// ルーターのインポート
const authRoutes = require('./routes/auth')
const userRoutes = require('./routes/users')
const clientRoutes = require('./routes/clients')
const scheduleRoutes = require('./routes/schedules')
const serviceRecordRoutes = require('./routes/serviceRecords')
const vitalSignRoutes = require('./routes/vitalSigns')
const incidentRoutes = require('./routes/incidents')
const vehicleRoutes = require('./routes/vehicles')
const reportRoutes = require('./routes/reports')
const emergencyRoutes = require('./routes/emergency')

const app = express()

// セキュリティミドルウェア
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}))

// CORS設定
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-domain.com'] 
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}))

// レート制限
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15分
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // 制限回数
  message: {
    error: 'リクエストが多すぎます。しばらく待ってから再試行してください。'
  }
})

app.use('/api/', limiter)

// 基本ミドルウェア
app.use(compression())
app.use(morgan('combined'))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// 静的ファイル配信
const uploadsDir = path.join(__dirname, '../uploads')
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true })
}
app.use('/uploads', express.static(uploadsDir))

// ヘルスチェックエンドポイント
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: require('../package.json').version
  })
})

// APIルート
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/clients', clientRoutes)
app.use('/api/schedules', scheduleRoutes)
app.use('/api/service-records', serviceRecordRoutes)
app.use('/api/vital-signs', vitalSignRoutes)
app.use('/api/incidents', incidentRoutes)
app.use('/api/vehicles', vehicleRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/emergency', emergencyRoutes)

// ルートパス
app.get('/', (req, res) => {
  res.json({
    message: 'ケアサービス業務管理システム API',
    version: require('../package.json').version,
    documentation: '/api/docs',
    health: '/health'
  })
})

// 404エラーハンドリング
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'エンドポイントが見つかりません',
    path: req.originalUrl,
    method: req.method
  })
})

// エラーハンドリングミドルウェア
app.use((err, req, res, next) => {
  console.error('エラー:', err)

  // バリデーションエラー
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'バリデーションエラー',
      details: err.details
    })
  }

  // JWT関連エラー
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: '認証エラー',
      message: 'トークンが無効です'
    })
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: '認証エラー',
      message: 'トークンの有効期限が切れています'
    })
  }

  // データベースエラー
  if (err.code === 'SQLITE_CONSTRAINT') {
    return res.status(400).json({
      error: 'データベースエラー',
      message: '制約違反が発生しました'
    })
  }

  // その他のエラー
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' 
      ? 'サーバーエラーが発生しました' 
      : err.message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  })
})

// サーバー起動
const PORT = process.env.PORT || 3001
const HOST = process.env.HOST || '0.0.0.0'

async function startServer() {
  try {
    // データベース接続
    await database.connect()
    console.log('データベースに接続しました')

    // データベース初期化（初回のみ）
    try {
      await database.initSchema()
      console.log('データベーススキーマを確認しました')
    } catch (error) {
      console.log('データベースは既に初期化済みです')
    }

    // サーバー開始
    const server = app.listen(PORT, HOST, () => {
      console.log(`🚀 ケアサービスAPIサーバーが起動しました`)
      console.log(`📍 URL: http://${HOST}:${PORT}`)
      console.log(`🏥 環境: ${process.env.NODE_ENV}`)
      console.log(`📊 ヘルスチェック: http://${HOST}:${PORT}/health`)
    })

    // グレースフルシャットダウン
    const gracefulShutdown = async (signal) => {
      console.log(`\n${signal} シグナルを受信しました。サーバーを終了しています...`)
      
      server.close(async () => {
        console.log('HTTPサーバーを閉じました')
        
        try {
          await database.close()
          console.log('データベース接続を閉じました')
        } catch (error) {
          console.error('データベース切断エラー:', error)
        }
        
        console.log('サーバーが正常に終了しました')
        process.exit(0)
      })

      // 強制終了のタイムアウト
      setTimeout(() => {
        console.error('強制終了します')
        process.exit(1)
      }, 10000)
    }

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
    process.on('SIGINT', () => gracefulShutdown('SIGINT'))

  } catch (error) {
    console.error('サーバー起動エラー:', error)
    process.exit(1)
  }
}

// サーバー起動
if (require.main === module) {
  startServer()
}

module.exports = app