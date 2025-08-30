import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { useRouter } from 'next/router'
import Cookies from 'js-cookie'
import { apiClient } from './api'
import toast from 'react-hot-toast'

interface User {
  id: number
  username: string
  email: string
  full_name: string
  role: 'admin' | 'manager' | 'care_worker' | 'staff'
}

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
  isLoading: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const token = Cookies.get('accessToken')
    if (token) {
      checkAuth()
    } else {
      setIsLoading(false)
    }
  }, [])

  const checkAuth = async () => {
    try {
      const response = await apiClient.get('/auth/me')
      setUser(response.data.user)
    } catch (error) {
      // トークンが無効な場合はクリア
      Cookies.remove('accessToken')
      Cookies.remove('refreshToken')
    } finally {
      setIsLoading(false)
    }
  }

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true)
      const response = await apiClient.post('/auth/login', { email, password })
      
      const { accessToken, refreshToken, user } = response.data
      
      // トークンをCookieに保存
      Cookies.set('accessToken', accessToken, { expires: 7 }) // 7日間
      Cookies.set('refreshToken', refreshToken, { expires: 30 }) // 30日間
      
      setUser(user)
      toast.success('ログインに成功しました')
      
      return true
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'ログインに失敗しました')
      return false
    } finally {
      setIsLoading(false)
    }
  }

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout')
    } catch (error) {
      // エラーがあってもログアウトを継続
      console.error('ログアウトエラー:', error)
    }
    
    // ローカルの状態をクリア
    setUser(null)
    Cookies.remove('accessToken')
    Cookies.remove('refreshToken')
    
    toast.success('ログアウトしました')
    router.push('/login')
  }

  const value = {
    user,
    login,
    logout,
    isLoading,
    isAuthenticated: !!user
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}