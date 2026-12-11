'use client'

import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { MarketingConfig } from '@/lib/tracking'

/** Public pixel IDs (switched-on platforms only). No tokens ever reach the browser. */
export function useMarketingConfig() {
  return useQuery({
    queryKey: ['marketing-config'],
    queryFn: () => api.get<MarketingConfig>('/marketing/config').then(r => r.data),
    staleTime: 10 * 60_000,
    retry: 1,
  })
}

export const anyPixel = (c?: MarketingConfig | null) => Boolean(c && (c.meta || c.tiktok || c.snapchat || c.google))
