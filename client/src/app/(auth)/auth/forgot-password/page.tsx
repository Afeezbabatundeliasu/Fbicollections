'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { BackLink } from '@/components/back-link'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { useForgotPassword } from '@/features/auth/use-auth'

const schema = z.object({ email: z.string().trim().email('Enter a valid email address') })

export default function ForgotPasswordPage() {
  const router = useRouter()
  const forgot = useForgotPassword()
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: 'onBlur' })

  return (
    <>
      <BackLink href="/auth/login" label="Back to sign in" />
      <h1 className="mt-2 text-4xl">Reset your password</h1>
      <p className="mt-2 text-muted-foreground">Enter your email and we&apos;ll send you a 6-digit reset code.</p>
      {forgot.isError && (
        <Alert tone="error" className="mt-6">
          {forgot.error.message}
        </Alert>
      )}
      <form
        noValidate
        className="mt-8 flex flex-col gap-5"
        onSubmit={handleSubmit(({ email }) => forgot.mutate(email, { onSuccess: () => router.push(`/auth/reset-password?email=${encodeURIComponent(email)}`) }))}
      >
        <InputField label="Email" type="email" autoComplete="email" inputMode="email" error={formState.errors.email?.message} {...register('email')} />
        <Button type="submit" block loading={forgot.isPending} loadingText="Sending…">
          Send reset code
        </Button>
      </form>
    </>
  )
}
