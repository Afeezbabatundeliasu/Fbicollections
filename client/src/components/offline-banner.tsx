'use client'

import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '@/hooks/use-online-status'

/** Global offline state: shown on every screen; cached pages stay browsable. */
export function OfflineBanner() {
  const online = useOnlineStatus()
  if (online) return null
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-warning-50 px-4 py-2 text-sm text-warning-700">
      <WifiOff className="size-4" aria-hidden />
      You are offline. You can keep browsing; checkout will be available when you reconnect.
    </div>
  )
}
