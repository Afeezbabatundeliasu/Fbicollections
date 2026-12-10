'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { BackLink } from '@/components/back-link'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { OtpInput } from '@/components/ui/otp-input'
import { useResetPassword } from '@/features/auth/use-auth'
import { notify } from '@/lib/notify'

const schema = z
  .object({
    code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
    password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include at least one letter').regex(/\d/, 'Include at least one number'),
    confirm: z.string(),
  })
  .refine(v => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })
type Values = z.infer<typeof schema>

function ResetPassword() {
  const router = useRouter()
  const email = useSearchParams().get('email') ?? ''
  const reset = useResetPassword()
  const { control, register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema), mode: 'onBlur', defaultValues: { code: '', password: '', confirm: '' } })

  return (
    <>
      <BackLink href="/auth/forgot-password" label="Back" />
      <h1 className="mt-2 text-4xl">Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">
        Enter the code we sent to <span className="font-medium text-foreground">{email || 'your email'}</span>.
      </p>
      {reset.isError && (
        <Alert tone="error" className="mt-6">
          {reset.error.message}
        </Alert>
      )}
      <form
        noValidate
        className="mt-8 flex flex-col gap-5"
        onSubmit={handleSubmit(v =>
          reset.mutate(
            { email, code: v.code, password: v.password },
            {
              onSuccess: () => {
                notify.success('Password updated. You are signed in.')
                router.replace('/account')
              },
            }
          )
        )}
      >
        <Controller control={control} name="code" render={({ field, fieldState }) => <OtpInput value={field.value} onChange={field.onChange} error={fieldState.error?.message} />} />
        <InputField label="New password" type="password" autoComplete="new-password" error={formState.errors.password?.message} {...register('password')} />
        <InputField label="Confirm new password" type="password" autoComplete="new-password" error={formState.errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" block loading={reset.isPending} loadingText="Saving…">
          Save password
        </Button>
      </form>
    </>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  )
}
