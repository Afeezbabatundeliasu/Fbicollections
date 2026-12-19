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
import { useRegister } from '@/features/auth/use-auth'
import { ApiError } from '@/lib/api'
import { track } from '@/lib/tracking'
import { GoogleButton, safeRedirect } from '../_components/google-button'
import { fullName } from '@/app/(main)/checkout/schema'

const schema = z.object({
  fullname: fullName('Enter your full name'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(v => !v || /^(\+?234|0)[789][01]\d{8}$/.test(v.replace(/[\s-]/g, '')), 'Enter a valid Nigerian number, e.g. 0803 123 4567'),
  password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include at least one letter').regex(/\d/, 'Include at least one number'),
  marketingOptIn: z.boolean(),
})
type Values = z.infer<typeof schema>

function RegisterForm() {
  const router = useRouter()
  const params = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'), '/account')
  const reg = useRegister()
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { email: params.get('email') ?? '', marketingOptIn: false },
  })

  const onSubmit = handleSubmit(values =>
    reg.mutate(
      { ...values, phone: values.phone || undefined },
      {
        onSuccess: ({ data }) => {
          track('CompleteRegistration')
          router.push(`/auth/verify-email?email=${encodeURIComponent(data.email)}&redirect=${encodeURIComponent(redirect)}`)
        },
        onError: err => {
          if (err instanceof ApiError) err.fieldIssues.forEach(i => setError(i.path as keyof Values, { message: i.message }))
        },
      }
    )
  )

  return (
    <>
      <h1 className="text-4xl">Create an account</h1>
      <p className="mt-2 text-muted-foreground">Faster checkout, saved addresses and order tracking.</p>

      <div className="mt-8 flex flex-col gap-5">
        <GoogleButton onSuccess={() => router.replace(redirect)} />
        {reg.isError && <Alert tone="error">{reg.error.message}</Alert>}
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <InputField label="Full name" autoComplete="name" error={formState.errors.fullname?.message} {...register('fullname')} />
          <InputField label="Email" type="email" autoComplete="email" inputMode="email" error={formState.errors.email?.message} {...register('email')} />
          <InputField label="Phone number" optional type="tel" autoComplete="tel" inputMode="tel" placeholder="0803 123 4567" error={formState.errors.phone?.message} {...register('phone')} />
          <InputField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." error={formState.errors.password?.message} {...register('password')} />
          <Checkbox label="Email me about new drops and private sales" {...register('marketingOptIn')} />
          <Button type="submit" block loading={reg.isPending} loadingText="Creating account…">
            Create account
          </Button>
        </form>
        <p className="text-center text-sm">
          Already have an account?{' '}
          <Link href={`/auth/login?redirect=${encodeURIComponent(redirect)}`} className="font-medium underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </>
  )
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  )
}
