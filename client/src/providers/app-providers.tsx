'use client'

import { GoogleOAuthProvider } from '@react-oauth/google'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Slide, ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { CartProvider } from '@/features/cart/cart-store'
import { ApiError } from '@/lib/api'

export function AppProviders({ children }: { children: ReactNode }) {
  // One QueryClient per browser session (never shared between server requests).
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            gcTime: 5 * 60 * 1000,
            refetchOnWindowFocus: true,
            // Don't retry 4xx — they won't fix themselves.
            retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
          },
        },
      })
  )

  return (
    // Always mounted (even with an empty id) — useGoogleLogin throws outside the provider.
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ''}>
      <QueryClientProvider client={queryClient}>
        <CartProvider>
          {/* reducedMotion="user": transforms switch off when the OS asks for less motion */}
          <MotionConfig reducedMotion="user">{children}</MotionConfig>
          {/* Design: toasts slide in 200ms, auto-dismiss 5s; errors persist until closed. */}
          <ToastContainer position="bottom-center" autoClose={5000} hideProgressBar newestOnTop closeOnClick={false} transition={Slide} theme="light" limit={3} />
        </CartProvider>
      </QueryClientProvider>
    </GoogleOAuthProvider>
  )
}
