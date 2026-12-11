'use client'

import { useMutation } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { newsletterApi } from '@/features/content/use-homepage'
import { ApiError } from '@/lib/api'
import { track } from '@/lib/tracking'
import { cn } from '@/lib/utils'

/** Email signup (home card + footer). Inline validation; success replaces the form. */
export function NewsletterForm({ source, className, dark }: { source: 'footer' | 'homepage'; className?: string; dark?: boolean }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const sub = useMutation({
    mutationFn: (e: string) => newsletterApi.subscribe(e, source),
    onError: err => setError(err instanceof ApiError ? (err.fieldIssues[0]?.message ?? err.message) : 'Something went wrong. Try again.'),
  })
  const id = `newsletter-${source}`

  if (sub.isSuccess)
    return (
      <p className={cn('flex items-center gap-2 text-sm', dark ? 'text-gold-500' : 'text-success-700', className)} role="status">
        <Check className="size-4" aria-hidden /> {sub.data.message}
      </p>
    )

  return (
    <form
      noValidate
      className={className}
      onSubmit={e => {
        e.preventDefault()
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address')
        sub.mutate(email.trim(), { onSuccess: () => track('Lead') })
      }}
    >
      <label htmlFor={id} className={cn('text-sm font-medium', dark && 'text-white')}>
        Email address
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={e => {
            setEmail(e.target.value)
            setError(undefined)
          }}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={`${id}-hint`}
          placeholder="you@example.com"
          className={cn(
            'h-12 min-w-0 flex-1 rounded-sm border px-4 text-base focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none',
            dark ? 'border-ink-700 bg-white text-ink-900' : 'border-ink-300 bg-surface',
            error && 'border-error-700'
          )}
        />
        <Button type="submit" variant={dark ? 'accent' : 'primary'} loading={sub.isPending} className="h-12 shrink-0">
          Subscribe
        </Button>
      </div>
      <p id={`${id}-hint`} className={cn('mt-2 text-xs', error ? 'text-error-700' : dark ? 'text-ink-300' : 'text-muted-foreground')} role={error ? 'alert' : undefined}>
        {error ?? 'By subscribing you agree to our Privacy Policy. Unsubscribe anytime.'}
      </p>
    </form>
  )
}
