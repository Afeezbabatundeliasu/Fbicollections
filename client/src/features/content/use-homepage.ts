'use client'

import { useQuery } from '@tanstack/react-query'
import type { HomepageContent } from '@/features/admin/api'
import { api } from '@/lib/api'

export type { HomepageContent }

/** Published homepage content (Admin → Content & banners). Shared by the header and home page. */
/** Pre-filled on the server by (main)/layout.tsx, so it's usually ready on first paint. */
export function useHomepage() {
  return useQuery({
    queryKey: ['content', 'homepage'],
    queryFn: () => api.get<HomepageContent>('/content/homepage').then(r => r.data),
    staleTime: 60 * 1000,
  })
}

export const DEFAULT_SECTIONS = ['hero', 'trust', 'categories', 'new_arrivals', 'promo', 'best_sellers', 'lookbook', 'testimonials', 'instagram', 'newsletter']

/** Hero schedule: outside its window we fall back to the evergreen hero copy. */
export const heroIsLive = (h: HomepageContent['hero']) => {
  const now = Date.now()
  return (!h.showFrom || new Date(h.showFrom).getTime() <= now) && (!h.until || new Date(h.until).getTime() > now)
}

export const newsletterApi = {
  subscribe: (email: string, source: 'footer' | 'homepage' | 'checkout') => api.post<undefined>('/newsletter', { email, source }),
}
