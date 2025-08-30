import axios from 'axios'
import Cookies from 'js-cookie'
import toast from 'react-hot-toast'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://3001-ic6aow52n7s68lzme3zen-6532622b.e2b.dev/api'

// APIクライアントの作成
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// リクエストインターセプター（認証トークンの自動付与）
apiClient.interceptors.request.use(
  (config) => {
    const token = Cookies.get('accessToken')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// レスポンスインターセプター（エラーハンドリングとトークンリフレッシュ）
apiClient.interceptors.response.use(
  (response) => {
    return response
  },
  async (error) => {
    const originalRequest = error.config
    
    // 401エラーでトークンリフレッシュを試行
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      
      try {
        const refreshToken = Cookies.get('refreshToken')
        if (!refreshToken) {
          throw new Error('No refresh token')
        }
        
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken
        })
        
        const { accessToken } = response.data
        Cookies.set('accessToken', accessToken, { expires: 7 })
        
        // 元のリクエストを再実行
        originalRequest.headers.Authorization = `Bearer ${accessToken}`
        return apiClient(originalRequest)
        
      } catch (refreshError) {
        // リフレッシュに失敗した場合はログアウト処理
        Cookies.remove('accessToken')
        Cookies.remove('refreshToken')
        window.location.href = '/login'
        return Promise.reject(refreshError)
      }
    }
    
    // その他のエラーの場合
    if (error.response?.status >= 500) {
      toast.error('サーバーエラーが発生しました。しばらく待ってから再試行してください。')
    } else if (error.response?.status === 429) {
      toast.error('リクエストが多すぎます。しばらく待ってから再試行してください。')
    }
    
    return Promise.reject(error)
  }
)

// API関数の定義

// 認証関連
export const authAPI = {
  login: (email: string, password: string) =>
    apiClient.post('/auth/login', { email, password }),
  
  logout: () =>
    apiClient.post('/auth/logout'),
  
  me: () =>
    apiClient.get('/auth/me'),
  
  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.put('/auth/change-password', { currentPassword, newPassword }),
}

// 利用者関連
export const clientsAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    search?: string
    is_active?: boolean
  }) => apiClient.get('/clients', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/clients/${id}`),
  
  create: (data: any) =>
    apiClient.post('/clients', data),
  
  update: (id: number, data: any) =>
    apiClient.put(`/clients/${id}`, data),
  
  delete: (id: number) =>
    apiClient.delete(`/clients/${id}`),
  
  getVitalSigns: (id: number, params?: {
    page?: number
    limit?: number
    start_date?: string
    end_date?: string
  }) => apiClient.get(`/clients/${id}/vital-signs`, { params }),
}

// スケジュール関連
export const schedulesAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    start_date?: string
    end_date?: string
    user_id?: number
    client_id?: number
    status?: string
  }) => apiClient.get('/schedules', { params }),
  
  getWeekly: (params?: {
    week_start?: string
    user_id?: number
  }) => apiClient.get('/schedules/weekly', { params }),
  
  getById: (id: number) =>
    apiClient.get(`/schedules/${id}`),
  
  create: (data: any) =>
    apiClient.post('/schedules', data),
  
  update: (id: number, data: any) =>
    apiClient.put(`/schedules/${id}`, data),
  
  delete: (id: number) =>
    apiClient.delete(`/schedules/${id}`),
  
  createBulk: (data: any) =>
    apiClient.post('/schedules/bulk', data),
}

// サービス記録関連
export const serviceRecordsAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    client_id?: number
    provider_id?: number
    start_date?: string
    end_date?: string
  }) => apiClient.get('/service-records', { params }),
  
  create: (data: any) =>
    apiClient.post('/service-records', data),
}

// バイタルサイン関連
export const vitalSignsAPI = {
  create: (data: any) =>
    apiClient.post('/vital-signs', data),
}

// インシデント関連
export const incidentsAPI = {
  getAll: () =>
    apiClient.get('/incidents'),
  
  create: (data: any) =>
    apiClient.post('/incidents', data),
}

// 車両関連
export const vehiclesAPI = {
  getAll: () =>
    apiClient.get('/vehicles'),
  
  createCheck: (vehicleId: number, data: any) =>
    apiClient.post(`/vehicles/${vehicleId}/checks`, data),
}

// レポート関連
export const reportsAPI = {
  getDashboard: () =>
    apiClient.get('/reports/dashboard'),
}

// 緊急対応関連
export const emergencyAPI = {
  createContact: (data: any) =>
    apiClient.post('/emergency/contact', data),
  
  emergencyButton: (data: any) =>
    apiClient.post('/emergency/button', data),
}

// ユーザー関連
export const usersAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    search?: string
    role?: string
    is_active?: boolean
  }) => apiClient.get('/users', { params }),
}

export default apiClient