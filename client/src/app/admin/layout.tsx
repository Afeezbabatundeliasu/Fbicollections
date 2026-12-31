'use client'

import { Lock } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { OfflineBanner } from '@/components/offline-banner'
import { RequireAuth } from '@/components/require-auth'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { useAdminMe } from '@/features/admin/use-admin'
import { AdminMobileHeader, AdminTabBar } from './_components/admin-mobile'
import { findNavItem } from './_components/admin-nav'
import { AdminSidebar } from './_components/admin-sidebar'
import { AdminTopbar } from './_components/admin-topbar'

/**
 * Admin shell (Figma A01): fixed dark sidebar + topbar on desktop;
 * dark header + bottom tab bar on mobile. Pages a role can't use show a
 * "no access" state (the API refuses them too).
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth role="staff">
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  )
}

function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { data: me, isError, refetch } = useAdminMe()
  const item = findNavItem(pathname)
  const blocked = me && item?.permission && !me.permissions.includes(item.permission)

  return (
    <div className="min-h-dvh bg-ivory lg:grid lg:grid-cols-[256px_minmax(0,1fr)] print:block print:bg-white">
      <aside className="sticky top-0 hidden h-dvh lg:block print:hidden">
        <AdminSidebar me={me} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <div className="print:hidden">
          <OfflineBanner />
          <AdminMobileHeader me={me} />
          <div className="hidden lg:block">
            <AdminTopbar me={me} />
          </div>
        </div>
        <main id="main" className="flex-1 px-4 pt-6 pb-28 has-[[data-savebar]]:pb-48 lg:px-8 lg:pt-8 lg:pb-12 lg:has-[[data-savebar]]:pb-12 print:p-0">
          {isError ? (
            <ErrorState message="We couldn't load your admin account." onRetry={() => refetch()} />
          ) : blocked ? (
            <EmptyState
              icon={Lock}
              title="You don't have access to this page"
              description={`Your role (${me.roleLabel}) can't open ${item.label}. Ask the store owner if you need it.`}
              action={{ label: 'Back to dashboard', href: '/admin' }}
            />
          ) : (
            <Suspense>{children}</Suspense>
          )}
        </main>
      </div>
      <div className="print:hidden">
        <AdminTabBar me={me} />
      </div>
    </div>
  )
}
