import { ReactNode, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useAuth } from '../utils/auth'
import { 
  Calendar, 
  Users, 
  FileText, 
  BarChart3, 
  Settings, 
  LogOut,
  Menu,
  X,
  Heart,
  AlertTriangle,
  Car,
  Shield,
  Bell
} from 'lucide-react'
import Head from 'next/head'

interface LayoutProps {
  children: ReactNode
  title?: string
}

const navigation = [
  { name: 'ダッシュボード', href: '/dashboard', icon: BarChart3 },
  { name: 'スケジュール', href: '/schedules', icon: Calendar },
  { name: '利用者管理', href: '/clients', icon: Users },
  { name: 'サービス記録', href: '/service-records', icon: FileText },
  { name: 'インシデント', href: '/incidents', icon: AlertTriangle },
  { name: '車両管理', href: '/vehicles', icon: Car },
  { name: 'レポート', href: '/reports', icon: BarChart3 },
]

const adminNavigation = [
  { name: 'ユーザー管理', href: '/admin/users', icon: Shield },
  { name: 'システム設定', href: '/admin/settings', icon: Settings },
]

export default function Layout({ children, title = 'ケアサービス管理システム' }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const router = useRouter()

  const isAdmin = user?.role === 'admin'
  const isManager = user?.role === 'admin' || user?.role === 'manager'

  const isActive = (href: string) => {
    return router.pathname === href || router.pathname.startsWith(href + '/')
  }

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content="ケアサービス業務管理システム" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div className="min-h-screen bg-gray-50">
        {/* Mobile sidebar */}
        <div className={`fixed inset-0 z-50 lg:hidden ${sidebarOpen ? '' : 'pointer-events-none'}`}>
          <div className={`fixed inset-0 bg-gray-600 bg-opacity-75 transition-opacity duration-300 ease-linear ${sidebarOpen ? 'opacity-100' : 'opacity-0'}`} />
          
          <div className={`relative flex-1 flex flex-col max-w-xs w-full bg-white transform transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
            <div className="absolute top-0 right-0 -mr-12 pt-2">
              <button
                type="button"
                className="ml-1 flex items-center justify-center h-10 w-10 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-6 w-6 text-white" />
              </button>
            </div>
            
            <div className="flex-1 h-0 pt-5 pb-4 overflow-y-auto">
              <div className="flex-shrink-0 flex items-center px-4">
                <Heart className="h-8 w-8 text-primary-600" />
                <span className="ml-2 text-xl font-bold text-gray-900">ケアサービス</span>
              </div>
              <nav className="mt-5 px-2 space-y-1">
                {navigation.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={`mobile-nav-item ${active ? 'active' : ''}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <item.icon className="mr-3 h-5 w-5" />
                      {item.name}
                    </Link>
                  )
                })}
                
                {isAdmin && (
                  <>
                    <div className="border-t border-gray-200 mt-4 pt-4">
                      <p className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        管理者メニュー
                      </p>
                    </div>
                    {adminNavigation.map((item) => {
                      const active = isActive(item.href)
                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          className={`mobile-nav-item ${active ? 'active' : ''}`}
                          onClick={() => setSidebarOpen(false)}
                        >
                          <item.icon className="mr-3 h-5 w-5" />
                          {item.name}
                        </Link>
                      )
                    })}
                  </>
                )}
              </nav>
            </div>
          </div>
        </div>

        {/* Static sidebar for desktop */}
        <div className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0">
          <div className="flex-1 flex flex-col min-h-0 border-r border-gray-200 bg-white">
            <div className="flex-1 flex flex-col pt-5 pb-4 overflow-y-auto">
              <div className="flex items-center flex-shrink-0 px-4">
                <Heart className="h-8 w-8 text-primary-600" />
                <span className="ml-2 text-xl font-bold text-gray-900">ケアサービス</span>
              </div>
              <nav className="mt-5 flex-1 px-2 space-y-1">
                {navigation.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={`sidebar-nav-item ${active ? 'active' : ''}`}
                    >
                      <item.icon className="mr-3 h-5 w-5" />
                      {item.name}
                    </Link>
                  )
                })}
                
                {isAdmin && (
                  <>
                    <div className="border-t border-gray-200 mt-6 pt-6">
                      <p className="px-2 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                        管理者メニュー
                      </p>
                    </div>
                    {adminNavigation.map((item) => {
                      const active = isActive(item.href)
                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          className={`sidebar-nav-item ${active ? 'active' : ''}`}
                        >
                          <item.icon className="mr-3 h-5 w-5" />
                          {item.name}
                        </Link>
                      )
                    })}
                  </>
                )}
              </nav>
            </div>
            
            {/* User info */}
            <div className="flex-shrink-0 border-t border-gray-200 p-4">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 bg-primary-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-medium text-primary-600">
                      {user?.full_name?.charAt(0)}
                    </span>
                  </div>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-700">{user?.full_name}</p>
                  <p className="text-xs text-gray-500">{user?.role === 'admin' ? '管理者' : user?.role === 'manager' ? 'マネージャー' : user?.role === 'care_worker' ? 'ケアワーカー' : 'スタッフ'}</p>
                </div>
                <button
                  onClick={logout}
                  className="ml-auto p-1 text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="lg:pl-64 flex flex-col flex-1">
          <div className="relative z-10 flex-shrink-0 flex h-16 bg-white shadow lg:border-none">
            <button
              type="button"
              className="px-4 border-r border-gray-200 text-gray-400 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500 lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </button>
            
            <div className="flex-1 px-4 flex justify-between sm:px-6 lg:px-8">
              <div className="flex-1 flex items-center">
                <h1 className="text-lg font-medium text-gray-900">
                  {title}
                </h1>
              </div>
              
              <div className="ml-4 flex items-center md:ml-6">
                <button
                  type="button"
                  className="bg-white p-1 rounded-full text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                >
                  <Bell className="h-6 w-6" />
                </button>
                
                <div className="ml-3 relative">
                  <button
                    onClick={logout}
                    className="max-w-xs bg-white flex items-center text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  >
                    <div className="h-8 w-8 bg-primary-100 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium text-primary-600">
                        {user?.full_name?.charAt(0)}
                      </span>
                    </div>
                    <span className="hidden md:block ml-2 text-sm text-gray-700">{user?.full_name}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <main className="flex-1">
            <div className="py-6">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </>
  )
}