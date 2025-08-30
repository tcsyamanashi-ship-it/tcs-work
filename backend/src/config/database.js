const sqlite3 = require('sqlite3').verbose()
const path = require('path')
const fs = require('fs')

class Database {
  constructor () {
    this.db = null
    this.dbPath = path.resolve(__dirname, process.env.DB_FILE || '../database/careservice.db')
  }

  async connect () {
    return new Promise((resolve, reject) => {
      // データベースディレクトリが存在しない場合は作成
      const dbDir = path.dirname(this.dbPath)
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true })
      }

      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('データベース接続エラー:', err.message)
          reject(err)
        } else {
          console.log('SQLiteデータベースに接続しました:', this.dbPath)
          // WALモードを有効にして並行性を向上
          this.db.run('PRAGMA journal_mode = WAL;')
          // 外部キー制約を有効化
          this.db.run('PRAGMA foreign_keys = ON;')
          resolve()
        }
      })
    })
  }

  async initSchema () {
    const schemaPath = path.resolve(__dirname, '../../database/schema.sql')
    const sampleDataPath = path.resolve(__dirname, '../../database/sample_data.sql')

    try {
      // スキーマファイルの読み込みと実行
      if (fs.existsSync(schemaPath)) {
        const schemaSql = fs.readFileSync(schemaPath, 'utf8')
        const statements = schemaSql.split(';').filter(stmt => stmt.trim())
        
        for (const statement of statements) {
          if (statement.trim()) {
            await this.run(statement)
          }
        }
        console.log('データベーススキーマを初期化しました')
      }

      // サンプルデータの読み込みと実行
      if (fs.existsSync(sampleDataPath)) {
        const sampleSql = fs.readFileSync(sampleDataPath, 'utf8')
        const statements = sampleSql.split(';').filter(stmt => stmt.trim())
        
        for (const statement of statements) {
          if (statement.trim()) {
            try {
              await this.run(statement)
            } catch (err) {
              // INSERT文でDUPLICATEエラーは無視（既にデータが存在する場合）
              if (!err.message.includes('UNIQUE constraint failed')) {
                throw err
              }
            }
          }
        }
        console.log('サンプルデータを挿入しました')
      }
    } catch (error) {
      console.error('データベース初期化エラー:', error)
      throw error
    }
  }

  async run (sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function (err) {
        if (err) {
          reject(err)
        } else {
          resolve({ id: this.lastID, changes: this.changes })
        }
      })
    })
  }

  async get (sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          reject(err)
        } else {
          resolve(row)
        }
      })
    })
  }

  async all (sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err)
        } else {
          resolve(rows)
        }
      })
    })
  }

  async close () {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            reject(err)
          } else {
            console.log('データベース接続を閉じました')
            resolve()
          }
        })
      } else {
        resolve()
      }
    })
  }

  // トランザクション処理
  async transaction (callback) {
    await this.run('BEGIN TRANSACTION')
    try {
      await callback()
      await this.run('COMMIT')
    } catch (error) {
      await this.run('ROLLBACK')
      throw error
    }
  }

  // バックアップ作成
  async backup (backupPath) {
    return new Promise((resolve, reject) => {
      const backup = new sqlite3.Database(backupPath)
      this.db.backup(backup, (err) => {
        backup.close()
        if (err) {
          reject(err)
        } else {
          console.log(`データベースをバックアップしました: ${backupPath}`)
          resolve()
        }
      })
    })
  }
}

// シングルトンインスタンス
const database = new Database()

module.exports = database

// CLIからの実行時はデータベース初期化を実行
if (require.main === module) {
  (async () => {
    try {
      await database.connect()
      await database.initSchema()
      console.log('データベースの初期化が完了しました')
    } catch (error) {
      console.error('初期化エラー:', error)
    } finally {
      await database.close()
    }
  })()
}