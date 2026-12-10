'use client'

import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { EASE } from '@/components/motion'

/** Auth screens slide gently between steps (login → verify → done). No fixed children here, so a small rise is safe. */
export default function AuthTemplate({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }}>
      {children}
    </motion.div>
  )
}
