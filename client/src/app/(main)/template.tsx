'use client'

import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * template.tsx re-mounts on every navigation, so each page fades in.
 * Opacity only — a transform here would break the position:fixed sticky bars.
 */
export default function MainTemplate({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}
