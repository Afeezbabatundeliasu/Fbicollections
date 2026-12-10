'use client'

import { MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { OtpInput } from '@/components/ui/otp-input'
import { useResendVerification, useVerifyEmail } from '@/features/auth/use-auth'
import { notify } from '@/lib/notify'
import { safeRedirect } from '../_components/google-button'

const RESEND_SECONDS = 60

function VerifyEmail() {
  const router = useRouter()
  const params = useSearchParams()
  const email = params.get('email') ?? ''
  const redirect = safeRedirect(params.get('redirect'), '/account')
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const verify = useVerifyEmail()
  const resend = useResendVerification()

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const submit = (value = code) => {
    if (value.length !== 6) return
    verify.mutate(
      { email, code: value },
      {
        onSuccess: ({ message }) => {
          notify.success(message)
          router.replace(redirect)
        },
      }
    )
  }

  // Auto-submit once all 6 digits are in (incl. paste / OS autofill)
  useEffect(() => {
    if (code.length === 6 && !verify.isPending) submit(code)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  if (!email) {
    return (
      <p>
        Missing email. <Link href="/auth/register" className="underline">Start again</Link>
      </p>
    )
  }

  return (
    <>
      <span className="flex size-14 items-center justify-center rounded-full bg-gold-100 text-gold-700">
        <MailCheck className="size-7" aria-hidden />
      </span>
      <h1 className="mt-6 text-4xl">Check your email</h1>
      <p className="mt-2 text-muted-foreground">
        We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>. It expires in 10 minutes.
      </p>

      <form
        className="mt-8 flex flex-col gap-5"
        onSubmit={e => {
          e.preventDefault()
          submit()
        }}
      >
        <OtpInput value={code} onChange={setCode} error={verify.error?.message} />
        <Button type="submit" block disabled={code.length !== 6} loading={verify.isPending} loadingText="Checking…">
          Confirm email
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        Didn&apos;t get it? Check spam, or{' '}
        <button
          type="button"
          className="min-h-11 font-medium text-foreground underline underline-offset-4 disabled:text-muted-foreground disabled:no-underline"
          disabled={cooldown > 0 || resend.isPending}
          onClick={() =>
            resend.mutate(email, {
              onSuccess: () => {
                notify.success('New code sent')
                setCooldown(RESEND_SECONDS)
              },
              onError: err => notify.error(err.message),
            })
          }
        >
          {cooldown > 0 ? `resend in ${cooldown}s` : 'send a new code'}
        </button>
      </p>
      <Link href="/auth/register" className="mt-2 inline-flex min-h-11 items-center text-sm underline underline-offset-4">
        Use a different email
      </Link>
    </>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  )
}
