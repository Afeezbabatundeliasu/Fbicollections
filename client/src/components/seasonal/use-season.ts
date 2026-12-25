'use client'

import { useHomepage } from '@/features/content/use-homepage'
import { activeSeason, type Season } from '@/lib/season'

/** The festive look showing now ('christmas' | 'newyear' | null), from the published homepage content. */
export function useSeason(): Season | null {
  const { data } = useHomepage()
  return activeSeason(data?.seasonal)
}
