'use client'

import { useEffect } from 'react'
import { publicAdminApi } from '@/features/admin/api'

/**
 * Counts one visit per browser tab-session per day for the dashboard's
 * conversion rate. A random id in sessionStorage — no cookie, nothing personal.
 */
export function VisitPing() {
  useEffect(() => {
    try {
      const today = new Date().toISOString().slice(0, 10)
      let vid = sessionStorage.getItem('fbi_vid')
      if (!vid) {
        vid = crypto.randomUUID()
        sessionStorage.setItem('fbi_vid', vid)
      }
      if (sessionStorage.getItem('fbi_vid_day') === today) return
      sessionStorage.setItem('fbi_vid_day', today)
      void publicAdminApi.visit(vid).catch(() => undefined)
    } catch {
      // storage blocked (private mode) — skip quietly
    }
  }, [])
  return null
}
