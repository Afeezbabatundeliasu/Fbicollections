'use client'

import { useEffect } from 'react'
import { track } from '@/lib/tracking'

/** Ad pixels: one Search event per search term. */
export function TrackSearch({ q }: { q?: string }) {
  useEffect(() => {
    const term = q?.trim()
    if (term) track('Search', { searchTerm: term.slice(0, 100) })
  }, [q])
  return null
}
