'use client'

import { useGoogleLogin } from '@react-oauth/google'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { authApi, type SanitizedUser } from './api'

export const currentUserKey = ['auth', 'me'] as const

/** Single source of truth for "who is signed in". A 401 simply means signed out. */
export function useCurrentUser() {
  const query = useQuery({
    queryKey: currentUserKey,
    queryFn: () => authApi.me().then(r => r.data),
    retry: false,
    staleTime: 60 * 1000,
  })
  return {
    user: query.data ?? undefined,
    isLoading: query.isLoading,
    isAuthenticated: Boolean(query.data),
    isStaff: Boolean(query.data?.isStaff),
  }
}

export function primeCurrentUser(qc: QueryClient, user: SanitizedUser) {
  qc.setQueryData(currentUserKey, user)
  // Wishlist/orders/addresses belong to the new user
  qc.invalidateQueries({ queryKey: ['me'] })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: authApi.login, onSuccess: ({ data }) => primeCurrentUser(qc, data) })
}

export function useRegister() {
  return useMutation({ mutationFn: authApi.register })
}

export function useVerifyEmail() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: authApi.verifyEmail, onSuccess: ({ data }) => primeCurrentUser(qc, data) })
}

export function useResendVerification() {
  return useMutation({ mutationFn: authApi.resendVerification })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: authApi.forgotPassword })
}

export function useResetPassword() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: authApi.resetPassword, onSuccess: ({ data }) => primeCurrentUser(qc, data) })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: authApi.updateProfile, onSuccess: ({ data }) => qc.setQueryData(currentUserKey, data) })
}

export function useChangePassword() {
  return useMutation({ mutationFn: authApi.changePassword })
}

export function useUploadAvatar() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: authApi.uploadAvatar, onSuccess: ({ data }) => qc.setQueryData(currentUserKey, data) })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: authApi.logout,
    // Settled, not success: the person asked to sign out, so clear local state regardless.
    // clear() wipes every cached query so nothing leaks to the next person on a shared phone.
    onSettled: () => qc.clear(),
  })
}

/** "Sign out everywhere": ends every session for this account on the server, this one included. */
export function useLogoutAll() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: authApi.logoutAll, onSuccess: () => qc.clear() })
}

/** Google implicit flow → access token → verified server-side (tokeninfo audience check). */
export function useGoogleAuth({
  onSuccess,
  onError,
  remember = false,
}: { onSuccess?: (u: SanitizedUser) => void; onError?: (m: string) => void; remember?: boolean } = {}) {
  const qc = useQueryClient()
  const exchange = useMutation({
    mutationFn: authApi.google,
    onSuccess: ({ data }) => {
      primeCurrentUser(qc, data)
      onSuccess?.(data)
    },
    onError: (err: Error) => onError?.(err.message),
  })
  const googleLogin = useGoogleLogin({
    flow: 'implicit',
    scope: 'openid email profile',
    onSuccess: t => exchange.mutate({ accessToken: t.access_token, remember }),
    onError: () => onError?.('Google sign-in was cancelled'),
  })
  return {
    enabled: Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID),
    login: () => googleLogin(),
    isPending: exchange.isPending,
  }
}
