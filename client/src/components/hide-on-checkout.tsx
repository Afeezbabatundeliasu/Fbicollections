'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/** Checkout is distraction-free: no footer / announcement extras. */
export function HideOnCheckout({ children }: { children: ReactNode }) {
  return usePathname() === '/checkout' ? null : <>{children}</>
}
