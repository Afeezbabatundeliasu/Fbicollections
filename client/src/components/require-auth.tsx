'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { useCurrentUser } from '@/features/auth/use-auth'

/**
 * Client guard for account/admin areas. The API enforces auth on every call
 * regardless — this only decides what to render and where to send guests.
 */
export function RequireAuth({ children, role }: { children: ReactNode; role?: 'staff' }) {
  const { isLoading, isAuthenticated, isStaff } = useCurrentUser()
  const router = useRouter()
  const pathname = usePathname()
  const allowed = isAuthenticated && (role !== 'staff' || isStaff)

  useEffect(() => {
    if (isLoading) return
    if (!isAuthenticated) router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`)
    else if (role === 'staff' && !isStaff) router.replace('/')
  }, [isLoading, isAuthenticated, isStaff, role, router, pathname])

  if (!allowed) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status">
        <Spinner label="Checking your account…" />
      </div>
    )
  }
  return <>{children}</>
}
