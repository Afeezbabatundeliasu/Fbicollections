'use client'

import { motion, type Variants } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * One motion language for the whole store (design spec: soft ease-out,
 * 200–600ms, nothing bouncy on content). <MotionConfig reducedMotion="user">
 * in AppProviders turns transforms off for people who ask for less motion.
 *
 * Rule: only opacity on wrappers that may contain position:fixed children —
 * a transform on an ancestor would break the sticky add-to-bag / pay bars.
 */
export const EASE = [0.22, 1, 0.36, 1] as const

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
}

/** Fades + rises into view once, when ~20% of it is on screen. */
export function Reveal({ children, delay = 0, y = 24, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  )
}

/** Parent that staggers its <StaggerItem> children as they enter the viewport. */
export function Stagger({ children, className, gap = 0.08, as = 'div' }: { children: ReactNode; className?: string; gap?: number; as?: 'div' | 'ul' }) {
  const Comp = as === 'ul' ? motion.ul : motion.div
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </Comp>
  )
}

export function StaggerItem({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'li' }) {
  const Comp = as === 'li' ? motion.li : motion.div
  return (
    <Comp className={className} variants={fadeUp}>
      {children}
    </Comp>
  )
}

/** Count badges (cart, filters) pop when the number changes. */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  return (
    <motion.span
      key={count}
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 22 }}
      className={className}
    >
      {count}
    </motion.span>
  )
}
