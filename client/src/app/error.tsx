'use client'

import { AlertTriangle, RotateCw, WifiOff } from 'lucide-react'
import { useEffect } from 'react'
import { StatusPage } from '@/components/status-page'
import { Button, buttonVariants } from '@/components/ui/button'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { SITE } from '@/lib/constants'

/** Figma 13 — route-level error (500) and offline variant. Retry + exit, cart is safe either way. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const online = useOnlineStatus()
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main id="main">
      <StatusPage
        icon={online ? AlertTriangle : WifiOff}
        tone={online ? 'error' : 'neutral'}
        title={online ? 'Something went wrong on our side' : "You're offline"}
        body={online ? "It's not you — our servers hit a snag. Your cart is safe. Please try again in a moment." : 'Check your data or Wi-Fi connection. Your cart and saved items are kept on this device.'}
        actions={
          <>
            <Button onClick={reset}>
              <RotateCw /> Try again
            </Button>
            {online ? (
              <a href={`mailto:${SITE.supportEmail}`} className={buttonVariants({ variant: 'outline' })}>
                Contact support
              </a>
            ) : (
              <a href="/wishlist" className={buttonVariants({ variant: 'outline' })}>
                View saved items
              </a>
            )}
          </>
        }
      />
    </main>
  )
}
