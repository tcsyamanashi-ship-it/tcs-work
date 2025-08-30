import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useQuery } from 'react-query'
import { useAuth } from '../utils/auth'
import { reportsAPI, schedulesAPI } from '../utils/api'
import Layout from '../components/Layout'
import { 
  Users, 
  Calendar, 
  FileText, 
  AlertTriangle,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle
} from 'lucide-react'
import { format } from 'date-fns'
import { ja } from 'date-fns/locale'

interface DashboardStats {
  today_schedules: number
  monthly_records: number
  active_clients: number
  incomplete_schedules: number
}

interface Schedule {
  id: number
  client_name: string
  service_type_name: string
  start_time: string
  end_time: string
  status: string
  has_service_record: boolean
}

export default function Dashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login')
    }
  }, [authLoading, isAuthenticated, router])

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // ダッシュボード統計の取得
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>(
    'dashboard-stats',
    () => reportsAPI.getDashboard().then(res => res.data),
    { enabled: isAuthenticated }
  )

  // 今日のスケジュール取得
  const today = format(new Date(), 'yyyy-MM-dd')
  const { data: todaySchedules, isLoading: schedulesLoading } = useQuery(
    ['today-schedules', today],
    () => schedulesAPI.getAll({
      start_date: today,
      end_date: today,
      limit: 20
    }).then(res => res.data.schedules),
    { enabled: isAuthenticated }
  )

  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  const getStatusBadge = (status: string, hasRecord: boolean) => {
    if (hasRecord) {
      return <span className="badge-green">完了</span>
    }
    
    switch (status) {
      case 'scheduled':
        return <span className="badge-blue">予定</span>
      case 'in_progress':
        return <span className="badge-yellow">実行中</span>
      case 'completed':
        return <span className="badge-green">完了</span>
      case 'cancelled':
        return <span className="badge-red">キャンセル</span>
      default:
        return <span className="badge-gray">不明</span>
    }
  }

  return (
    <Layout title="ダッシュボード">
      <div className="space-y-6">
        {/* ウェルカムメッセージ */}
        <div className="bg-gradient-to-r from-primary-500 to-care-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">
                おかえりなさい、{user?.full_name}さん
              </h2>
              <p className="text-primary-100 mt-1">
                今日も安全で質の高いケアサービスを提供しましょう
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-primary-100">現在時刻</p>
              <p className="text-xl font-mono">
                {format(currentTime, 'HH:mm:ss')}
              </p>
              <p className="text-sm text-primary-100">
                {format(currentTime, 'yyyy年MM月dd日(E)', { locale: ja })}
              </p>
            </div>
          </div>
        </div>

        {/* 統計カード */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Calendar className="h-8 w-8 text-primary-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    本日のスケジュール
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {statsLoading ? '...' : stats?.today_schedules || 0}件
                  </dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FileText className="h-8 w-8 text-green-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    今月のサービス記録
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {statsLoading ? '...' : stats?.monthly_records || 0}件
                  </dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    アクティブ利用者
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {statsLoading ? '...' : stats?.active_clients || 0}名
                  </dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <AlertTriangle className="h-8 w-8 text-yellow-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    未完了スケジュール
                  </dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {statsLoading ? '...' : stats?.incomplete_schedules || 0}件
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        {/* 今日のスケジュール */}
        <div className="card">
          <div className="card-header">
            <div className="flex items-center justify-between">
              <h3 className="text-lg leading-6 font-medium text-gray-900">
                本日のスケジュール
              </h3>
              <span className="text-sm text-gray-500">
                {format(new Date(), 'yyyy年MM月dd日(E)', { locale: ja })}
              </span>
            </div>
          </div>

          {schedulesLoading ? (
            <div className="flex justify-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
          ) : todaySchedules && todaySchedules.length > 0 ? (
            <div className="overflow-hidden">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th>時間</th>
                    <th>利用者</th>
                    <th>サービス種別</th>
                    <th>担当者</th>
                    <th>ステータス</th>
                  </tr>
                </thead>
                <tbody className="table-body">
                  {todaySchedules.map((schedule: any) => (
                    <tr key={schedule.id}>
                      <td className="font-mono">
                        {schedule.start_time} - {schedule.end_time}
                      </td>
                      <td className="font-medium">{schedule.client_name}</td>
                      <td>
                        <span 
                          className="inline-block w-3 h-3 rounded-full mr-2"
                          style={{ backgroundColor: schedule.color_code }}
                        ></span>
                        {schedule.service_type_name}
                      </td>
                      <td>{schedule.assigned_user_name}</td>
                      <td>
                        {getStatusBadge(schedule.status, schedule.has_service_record)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-6">
              <Calendar className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">
                本日のスケジュールはありません
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                今日は予定されているケアサービスがありません
              </p>
            </div>
          )}
        </div>

        {/* クイックアクション */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="card hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push('/schedules')}>
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-primary-600" />
              <div className="ml-4">
                <h3 className="text-lg font-medium text-gray-900">スケジュール管理</h3>
                <p className="text-sm text-gray-500">今日の予定を確認・管理</p>
              </div>
            </div>
          </div>

          <div className="card hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push('/clients')}>
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <h3 className="text-lg font-medium text-gray-900">利用者管理</h3>
                <p className="text-sm text-gray-500">利用者情報の確認・更新</p>
              </div>
            </div>
          </div>

          <div className="card hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push('/service-records')}>
            <div className="flex items-center">
              <FileText className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <h3 className="text-lg font-medium text-gray-900">サービス記録</h3>
                <p className="text-sm text-gray-500">ケア記録の入力・確認</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}