import { useState } from 'react'
import { useRouter } from 'next/router'
import { useQuery } from 'react-query'
import { useAuth } from '../../utils/auth'
import { clientsAPI } from '../../utils/api'
import Layout from '../../components/Layout'
import { 
  Plus, 
  Search, 
  Eye, 
  Edit, 
  Trash2,
  Filter,
  ChevronLeft,
  ChevronRight,
  Users
} from 'lucide-react'
import { format } from 'date-fns'
import { ja } from 'date-fns/locale'
import Link from 'next/link'

interface Client {
  id: number
  client_number: string
  full_name: string
  full_name_kana: string
  gender: 'male' | 'female' | 'other'
  date_of_birth: string
  age: number
  phone: string
  care_level: string
  emergency_contact_name: string
  emergency_contact_phone: string
  is_active: boolean
  created_at: string
}

export default function ClientsIndex() {
  const { user, isAuthenticated } = useAuth()
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [isActive, setIsActive] = useState(true)
  const limit = 20

  const { data, isLoading, error } = useQuery(
    ['clients', page, search, isActive],
    () => clientsAPI.getAll({
      page,
      limit,
      search: search || undefined,
      is_active: isActive
    }).then(res => res.data),
    { enabled: isAuthenticated }
  )

  if (!isAuthenticated) {
    router.push('/login')
    return null
  }

  const isManager = user?.role === 'admin' || user?.role === 'manager'

  const getGenderLabel = (gender: string) => {
    switch (gender) {
      case 'male': return '男性'
      case 'female': return '女性'
      case 'other': return 'その他'
      default: return '不明'
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
  }

  return (
    <Layout title="利用者管理">
      <div className="space-y-6">
        {/* ヘッダーアクション */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">利用者管理</h2>
            <p className="mt-1 text-sm text-gray-500">
              ケアサービス利用者の情報を管理します
            </p>
          </div>
          {isManager && (
            <div className="mt-4 sm:mt-0">
              <Link
                href="/clients/new"
                className="btn-primary"
              >
                <Plus className="w-4 h-4 mr-2" />
                新規利用者登録
              </Link>
            </div>
          )}
        </div>

        {/* 検索・フィルター */}
        <div className="card">
          <form onSubmit={handleSearch} className="space-y-4 sm:space-y-0 sm:flex sm:items-center sm:space-x-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="利用者名、フリガナ、利用者番号で検索..."
                  className="form-input pl-10"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => {
                    setIsActive(e.target.checked)
                    setPage(1)
                  }}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">
                  アクティブのみ表示
                </span>
              </label>
              <button type="submit" className="btn-primary">
                検索
              </button>
            </div>
          </form>
        </div>

        {/* 利用者一覧 */}
        <div className="card">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <div className="text-red-600">データの取得に失敗しました</div>
            </div>
          ) : data?.clients && data.clients.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="table">
                  <thead className="table-header">
                    <tr>
                      <th>利用者番号</th>
                      <th>氏名</th>
                      <th>性別・年齢</th>
                      <th>要介護度</th>
                      <th>緊急連絡先</th>
                      <th>ステータス</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody className="table-body">
                    {data.clients.map((client: Client) => (
                      <tr key={client.id}>
                        <td className="font-mono font-medium">
                          {client.client_number}
                        </td>
                        <td>
                          <div>
                            <div className="font-medium text-gray-900">
                              {client.full_name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {client.full_name_kana}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div>
                            <div className="text-sm text-gray-900">
                              {getGenderLabel(client.gender)}
                            </div>
                            <div className="text-sm text-gray-500">
                              {client.age}歳
                            </div>
                          </div>
                        </td>
                        <td>
                          {client.care_level ? (
                            <span className="badge-blue">{client.care_level}</span>
                          ) : (
                            <span className="badge-gray">未設定</span>
                          )}
                        </td>
                        <td>
                          <div>
                            <div className="text-sm text-gray-900">
                              {client.emergency_contact_name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {client.emergency_contact_phone}
                            </div>
                          </div>
                        </td>
                        <td>
                          {client.is_active ? (
                            <span className="badge-green">アクティブ</span>
                          ) : (
                            <span className="badge-red">無効</span>
                          )}
                        </td>
                        <td>
                          <div className="flex items-center space-x-2">
                            <Link
                              href={`/clients/${client.id}`}
                              className="text-primary-600 hover:text-primary-900"
                              title="詳細表示"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            {isManager && (
                              <>
                                <Link
                                  href={`/clients/${client.id}/edit`}
                                  className="text-blue-600 hover:text-blue-900"
                                  title="編集"
                                >
                                  <Edit className="w-4 h-4" />
                                </Link>
                                <button
                                  className="text-red-600 hover:text-red-900"
                                  title="削除"
                                  onClick={() => {
                                    if (confirm('この利用者を削除してもよろしいですか？')) {
                                      // TODO: 削除処理
                                    }
                                  }}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ページネーション */}
              {data.pagination && (
                <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      onClick={() => setPage(Math.max(1, page - 1))}
                      disabled={page === 1}
                      className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      前へ
                    </button>
                    <button
                      onClick={() => setPage(Math.min(data.pagination.total_pages, page + 1))}
                      disabled={page === data.pagination.total_pages}
                      className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      次へ
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-gray-700">
                        {((page - 1) * limit + 1)}〜{Math.min(page * limit, data.pagination.total_items)}件を表示（全{data.pagination.total_items}件中）
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                        <button
                          onClick={() => setPage(Math.max(1, page - 1))}
                          disabled={page === 1}
                          className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        
                        {/* ページ番号 */}
                        {Array.from({ length: Math.min(5, data.pagination.total_pages) }, (_, i) => {
                          const pageNum = Math.max(1, Math.min(data.pagination.total_pages - 4, page - 2)) + i
                          return (
                            <button
                              key={pageNum}
                              onClick={() => setPage(pageNum)}
                              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                                pageNum === page
                                  ? 'z-10 bg-primary-50 border-primary-500 text-primary-600'
                                  : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                              }`}
                            >
                              {pageNum}
                            </button>
                          )
                        })}
                        
                        <button
                          onClick={() => setPage(Math.min(data.pagination.total_pages, page + 1))}
                          disabled={page === data.pagination.total_pages}
                          className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <Users className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">利用者が見つかりません</h3>
              <p className="mt-1 text-sm text-gray-500">
                {search ? '検索条件に一致する利用者がいません' : 'まだ利用者が登録されていません'}
              </p>
              {isManager && (
                <div className="mt-6">
                  <Link
                    href="/clients/new"
                    className="btn-primary"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    新規利用者登録
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}