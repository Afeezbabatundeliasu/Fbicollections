'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { Checkbox, InputField } from '@/components/ui/field'
import { useLogin } from '@/features/auth/use-auth'
import { ApiError } from '@/lib/api'
import { GoogleButton, safeRedirect } from '../_components/google-button'

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean(),
})
type Values = z.infer<typeof schema>

function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'), '/')
  const login = useLogin()
  const { register, handleSubmit, formState, watch } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { email: params.get('email') ?? '', password: '', remember: false },
  })
  const remember = watch('remember')

  const done = () => router.replace(redirect)

  const onSubmit = handleSubmit(values =>
    login.mutate(values, {
      onSuccess: done,
      onError: err => {
        if (err instanceof ApiError && err.status === 403) {
          router.push(`/auth/verify-email?email=${encodeURIComponent(values.email)}&redirect=${encodeURIComponent(redirect)}`)
        }
      },
    })
  )

  return (
    <>
      <h1 className="text-4xl">Welcome back</h1>
      <p className="mt-2 text-muted-foreground">Sign in to see your orders and wishlist.</p>

      <div className="mt-8 flex flex-col gap-5">
        <GoogleButton onSuccess={done} remember={remember} />
        {login.isError && !(login.error instanceof ApiError && login.error.status === 403) && <Alert tone="error">{login.error.message}</Alert>}
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <InputField label="Email" type="email" autoComplete="email" inputMode="email" error={formState.errors.email?.message} {...register('email')} />
          <InputField label="Password" type="password" autoComplete="current-password" error={formState.errors.password?.message} {...register('password')} />
          <div className="-mt-2 flex items-center justify-between gap-4">
            {/* Off by default: shared phones are common. On → stays signed in for 30 days on this device. */}
            <Checkbox label="Keep me signed in" {...register('remember')} />
            <Link href="/auth/forgot-password" className="text-sm underline underline-offset-4">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" block loading={login.isPending} loadingText="Signing in…">
            Sign in
          </Button>
        </form>
        <p className="text-center text-sm">
          New here?{' '}
          <Link href={`/auth/register?redirect=${encodeURIComponent(redirect)}`} className="font-medium underline underline-offset-4">
            Create an account
          </Link>
        </p>
        <p className="text-center text-sm text-muted-foreground">
          Checking out as a guest?{' '}
          <Link href="/checkout" className="underline underline-offset-4">
            Continue without an account
          </Link>
        </p>
      </div>
    </>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
