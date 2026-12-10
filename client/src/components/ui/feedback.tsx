import { AlertTriangle, CheckCircle2, Info, RefreshCw, WifiOff, XCircle, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Reusable page states: empty, error, offline, inline alerts. Every one offers a way forward. */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: { label: string; href: string } | ReactNode
  className?: string
}) {
  return (
    <div className={cn('mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center', className)}>
      <span className="mb-6 flex size-16 items-center justify-center rounded-full bg-gold-100 text-gold-700">
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 text-muted-foreground">{description}</p>
      {action && (
        <div className="mt-8">
          {typeof action === 'object' && action !== null && 'href' in action ? (
            <Link href={action.href} className={buttonVariants()}>
              {action.label}
            </Link>
          ) : (
            action
          )}
        </div>
      )}
    </div>
  )
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  offline,
  className,
}: {
  title?: string
  message?: string
  onRetry?: () => void
  offline?: boolean
  className?: string
}) {
  const Icon = offline ? WifiOff : AlertTriangle
  return (
    <div role="alert" className={cn('mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center', className)}>
      <span className="mb-6 flex size-16 items-center justify-center rounded-full bg-error-50 text-error-700">
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="text-2xl">{offline ? 'You are offline' : title}</h2>
      <p className="mt-2 text-muted-foreground">
        {offline ? 'Check your connection. We will reload this as soon as you are back online.' : message ?? 'Please try again in a moment.'}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={cn(buttonVariants({ variant: 'outline' }), 'mt-8')}>
          <RefreshCw /> Try again
        </button>
      )}
    </div>
  )
}

const ALERT = {
  info: { Icon: Info, cls: 'bg-info-50 text-info-700' },
  success: { Icon: CheckCircle2, cls: 'bg-success-50 text-success-700' },
  warning: { Icon: AlertTriangle, cls: 'bg-warning-50 text-warning-700' },
  error: { Icon: XCircle, cls: 'bg-error-50 text-error-700' },
}

export function Alert({ tone = 'info', title, children, className }: { tone?: keyof typeof ALERT; title?: string; children: ReactNode; className?: string }) {
  const { Icon, cls } = ALERT[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-sm p-4 text-sm', cls, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        {title && <p className="font-medium">{title}</p>}
        <div className={cn(title && 'mt-1')}>{children}</div>
      </div>
    </div>
  )
}
