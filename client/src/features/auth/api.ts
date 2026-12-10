import { api } from '@/lib/api'

export interface SanitizedUser {
  id: string
  fullname: string
  email: string
  phone: string | null
  avatarUrl: string | null
  role: 'customer' | 'owner' | 'store_manager' | 'fulfilment' | 'content_editor' | 'customer_care'
  isStaff: boolean
  birthday: string | null
  emailVerified: boolean
  marketingOptIn: boolean
  hasPassword: boolean
  createdAt: string
}

export interface RegisterInput {
  fullname: string
  email: string
  phone?: string
  password: string
  marketingOptIn: boolean
}

export const authApi = {
  me: () => api.get<SanitizedUser>('/auth/me'),
  register: (body: RegisterInput) => api.post<{ email: string }>('/auth/register', body),
  verifyEmail: (body: { email: string; code: string }) => api.post<SanitizedUser>('/auth/verify-email', body),
  resendVerification: (email: string) => api.post<undefined>('/auth/resend-verification', { email }),
  login: (body: { email: string; password: string; remember?: boolean }) => api.post<SanitizedUser>('/auth/login', body),
  google: (body: { accessToken: string; remember?: boolean }) => api.post<SanitizedUser>('/auth/google', body),
  logout: () => api.post<undefined>('/auth/logout'),
  logoutAll: () => api.post<undefined>('/auth/logout-all'),
  forgotPassword: (email: string) => api.post<undefined>('/auth/forgot-password', { email }),
  resetPassword: (body: { email: string; code: string; password: string }) => api.post<SanitizedUser>('/auth/reset-password', body),
  updateProfile: (body: { fullname?: string; phone?: string; marketingOptIn?: boolean }) => api.patch<SanitizedUser>('/auth/me', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) => api.post<undefined>('/auth/change-password', body),
  uploadAvatar: (file: File) => {
    const fd = new FormData()
    fd.append('image', file)
    return api.postForm<SanitizedUser>('/me/avatar', fd)
  },
}
