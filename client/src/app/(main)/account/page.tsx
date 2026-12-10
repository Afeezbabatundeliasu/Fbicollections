'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Camera } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useRef } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Checkbox, InputField } from '@/components/ui/field'
import { useChangePassword, useCurrentUser, useLogoutAll, useUpdateProfile, useUploadAvatar } from '@/features/auth/use-auth'
import { ApiError } from '@/lib/api'
import { notify } from '@/lib/notify'
import { nigerianPhone } from '../checkout/schema'

const profileSchema = z.object({ fullname: z.string().trim().min(2, 'Enter your full name'), phone: nigerianPhone.or(z.literal('')), marketingOptIn: z.boolean() })
const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
})

export default function ProfilePage() {
  const { user } = useCurrentUser()
  const update = useUpdateProfile()
  const changePassword = useChangePassword()
  const upload = useUploadAvatar()
  const logoutAll = useLogoutAll()
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)

  const profile = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    mode: 'onBlur',
    values: user ? { fullname: user.fullname, phone: user.phone ?? '', marketingOptIn: user.marketingOptIn } : undefined,
  })
  const pw = useForm<z.infer<typeof passwordSchema>>({ resolver: zodResolver(passwordSchema), mode: 'onBlur' })

  if (!user) return null

  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-sm bg-surface p-6 shadow-sm" aria-labelledby="profile-title">
        <h2 id="profile-title" className="text-2xl">
          Profile
        </h2>
        <div className="mt-6 flex items-center gap-4">
          <div className="relative size-20 overflow-hidden rounded-full bg-gold-100">
            {user.avatarUrl ? (
              <Image src={user.avatarUrl} alt="" fill sizes="80px" className="object-cover" />
            ) : (
              <span className="flex h-full items-center justify-center font-display text-2xl text-gold-800">{user.fullname[0]}</span>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Upload a profile photo"
            onChange={e => {
              const file = e.target.files?.[0]
              if (!file) return
              if (file.size > 5 * 1024 * 1024) return notify.error('Photo must be 5MB or smaller')
              upload.mutate(file, { onSuccess: () => notify.success('Photo updated'), onError: err => notify.error(err.message) })
            }}
          />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} loading={upload.isPending} loadingText="Uploading…">
            <Camera /> Change photo
          </Button>
        </div>

        <form
          noValidate
          className="mt-6 grid gap-5 sm:grid-cols-2"
          onSubmit={profile.handleSubmit(v =>
            update.mutate({ ...v, phone: v.phone || undefined }, { onSuccess: () => notify.success('Profile saved'), onError: err => notify.error(err.message) })
          )}
        >
          <InputField label="Full name" autoComplete="name" error={profile.formState.errors.fullname?.message} {...profile.register('fullname')} />
          <InputField label="Phone number" type="tel" autoComplete="tel" error={profile.formState.errors.phone?.message} {...profile.register('phone')} />
          <InputField label="Email" value={user.email} readOnly disabled hint="Contact us to change your email." containerClassName="sm:col-span-2" />
          <Checkbox label="Email me about new drops and private sales" className="sm:col-span-2" {...profile.register('marketingOptIn')} />
          <div className="sm:col-span-2">
            <Button type="submit" loading={update.isPending} loadingText="Saving…" disabled={!profile.formState.isDirty}>
              Save changes
            </Button>
          </div>
        </form>
      </section>

      {user.hasPassword && (
        <section className="rounded-sm bg-surface p-6 shadow-sm" aria-labelledby="pw-title">
          <h2 id="pw-title" className="text-2xl">
            Password
          </h2>
          <form
            noValidate
            className="mt-6 grid gap-5 sm:grid-cols-2"
            onSubmit={pw.handleSubmit(v =>
              changePassword.mutate(v, {
                onSuccess: ({ message }) => {
                  notify.success(message)
                  pw.reset({ currentPassword: '', newPassword: '' })
                },
                onError: err => {
                  if (err instanceof ApiError && err.fieldIssues.length) err.fieldIssues.forEach(i => pw.setError(i.path as 'currentPassword', { message: i.message }))
                  else notify.error(err.message)
                },
              })
            )}
          >
            <InputField label="Current password" type="password" autoComplete="current-password" error={pw.formState.errors.currentPassword?.message} {...pw.register('currentPassword')} />
            <InputField label="New password" type="password" autoComplete="new-password" error={pw.formState.errors.newPassword?.message} {...pw.register('newPassword')} />
            <div className="sm:col-span-2">
              <Button type="submit" variant="outline" loading={changePassword.isPending} loadingText="Updating…">
                Update password
              </Button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-sm bg-surface p-6 shadow-sm" aria-labelledby="devices-title">
        <h2 id="devices-title" className="text-2xl">
          Signed-in devices
        </h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Lost a phone or signed in on someone else&apos;s device? Sign out everywhere, including here. You&apos;ll need to sign in again.
        </p>
        <Button
          variant="outline"
          className="mt-5"
          loading={logoutAll.isPending}
          loadingText="Signing out…"
          onClick={() =>
            logoutAll.mutate(undefined, {
              onSuccess: ({ message }) => {
                notify.success(message)
                router.replace('/auth/login')
              },
              onError: err => notify.error(err.message),
            })
          }
        >
          Sign out of all devices
        </Button>
      </section>
    </div>
  )
}
