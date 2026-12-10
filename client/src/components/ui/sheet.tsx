'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Drawer / bottom sheet / modal on Radix Dialog (focus trap, Esc, scroll lock).
 * Motion per design: panel slides 240ms ease-out, scrim fades 200ms.
 * Every instance has an exit: × button, Esc, and scrim tap.
 */
interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  side?: 'right' | 'left' | 'bottom' | 'center'
  children: ReactNode
  footer?: ReactNode
  className?: string
}

const panelBySide = {
  right:
    'inset-y-0 right-0 h-full w-full max-w-md data-[state=open]:animate-[slide-in-right_240ms_var(--ease-out-soft)] data-[state=closed]:animate-[slide-out-right_200ms_ease-in]',
  left: 'inset-y-0 left-0 h-full w-[88%] max-w-sm data-[state=open]:animate-[slide-in-left_240ms_var(--ease-out-soft)] data-[state=closed]:animate-[slide-out-left_200ms_ease-in]',
  bottom:
    'inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-lg data-[state=open]:animate-[slide-in-up_240ms_var(--ease-out-soft)] data-[state=closed]:animate-[slide-out-down_200ms_ease-in]',
  center:
    'top-1/2 left-1/2 max-h-[88dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-md data-[state=open]:animate-[pop-in_240ms_var(--ease-out-soft)] data-[state=closed]:animate-[fade-out_150ms_ease-in]',
}

export function Sheet({ open, onOpenChange, title, description, side = 'right', children, footer, className }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-900/50 backdrop-blur-[2px] data-[state=closed]:animate-[fade-out_200ms_ease-in] data-[state=open]:animate-[fade-in_200ms_ease-out]" />
        <Dialog.Content
          className={cn('fixed z-50 flex flex-col bg-surface shadow-lg focus-visible:outline-none', panelBySide[side], className)}
        >
          <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-2 sm:px-6">
            <div>
              <Dialog.Title className="font-display text-xl">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="text-sm text-muted-foreground">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close className="-mr-2 flex size-11 items-center justify-center rounded-sm hover:bg-ink-100" aria-label="Close">
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
          {footer && <div className="pb-safe border-t border-border px-4 py-4 sm:px-6">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
