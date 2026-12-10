'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { publicAdminApi } from '@/features/admin/api'
import { notify } from '@/lib/notify'

/** Staff invite landing (link from the invite email). Creates or upgrades the account, then sends them to sign in. */
function AcceptInvite() {
  const router = useRouter()
  const token = useSearchParams().get('token') ?? ''
  const invite = useQuery({ queryKey: ['invite', token], queryFn: () => publicAdminApi.lookupInvite(token).then(r => r.data), enabled: Boolean(token), retry: false })
  const accept = useMutation({ mutationFn: publicAdminApi.acceptInvite })
  const [fullname, setFullname] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  if (!token || invite.isError)
    return (
      <>
        <h1 className="text-4xl">Invite link not valid</h1>
        <Alert tone="error" className="mt-6">
          {invite.error?.message ?? 'This link is missing its code. Open it again from the email.'}
        </Alert>
        <Link href="/" className={buttonVariants({ variant: 'outline', className: 'mt-6' })}>
          Go to the store
        </Link>
      </>
    )
  if (invite.isLoading || !invite.data) return <Skeleton className="h-72 w-full" />
  const inv = invite.data

  const submit = () => {
    const e: Record<string, string> = {}
    if (fullname.trim().length < 2) e.fullname = 'Enter your name'
    if (inv.needsPassword && (password.length < 8 || !/\d/.test(password) || !/[a-z]/i.test(password))) e.password = 'At least 8 characters with a letter and a number'
    setErrors(e)
    if (Object.keys(e).length) return
    accept.mutate(
      { token, fullname: fullname.trim(), password: inv.needsPassword ? password : undefined },
      {
        onSuccess: ({ message }) => {
          notify.success(message)
          router.replace(`/auth/login?redirect=/admin&email=${encodeURIComponent(inv.email)}`)
        },
      }
    )
  }

  return (
    <>
      <span className="flex size-12 items-center justify-center rounded-full bg-gold-100 text-gold-700">
        <ShieldCheck className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-4xl">Join the FBI admin</h1>
      <p className="mt-2 text-muted-foreground">
        You’ve been invited as <span className="font-medium text-foreground">{inv.roleLabel}</span> with {inv.email}.
      </p>
      {accept.isError && (
        <Alert tone="error" className="mt-6">
          {accept.error.message}
        </Alert>
      )}
      <form noValidate className="mt-8 flex flex-col gap-5" onSubmit={e => { e.preventDefault(); submit() }}>
        <InputField label="Email" value={inv.email} readOnly disabled />
        <InputField label="Full name" autoComplete="name" value={fullname} onChange={e => setFullname(e.target.value)} error={errors.fullname} />
        {inv.needsPassword ? (
          <InputField label="Create a password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} error={errors.password} />
        ) : (
          <p className="text-sm text-muted-foreground">You already have an account — keep using your current password or Google sign-in.</p>
        )}
        <Button type="submit" block loading={accept.isPending} loadingText="Setting up…">
          Accept invite
        </Button>
      </form>
    </>
  )
}

export default function AcceptInvitePage() {
  return (
    <Suspense>
      <AcceptInvite />
    </Suspense>
  )
}
