'use client'

import { CreditCard, Lock, Users } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { buttonVariants } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { Checkbox, InputField, TextareaField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import type { StoreSettings } from '@/features/admin/api'
import { useCan, useSaveSettings, useSettings } from '@/features/admin/use-admin'
import { ApiError } from '@/lib/api'
import { Card, DotPill, PageHeader, SaveBar, Switch } from '../_components/ui'

type Form = Omit<StoreSettings, 'updatedAt' | 'paystackMode' | 'ownerEmail'>
const KEYS = ['storeName', 'supportEmail', 'supportPhone', 'businessAddress', 'vatRate', 'vatInclusive', 'payCard', 'payTransfer', 'payUssd', 'notifyNewOrder', 'notifyDailySummary', 'notifyLowStock', 'pickupEnabled', 'pickupLocation', 'pickupReadyText', 'courierPartner', 'expressCutoff', 'showPromoBox'] as const
const pick = (s: StoreSettings) => Object.fromEntries(KEYS.map(k => [k, s[k]])) as Form

/** A10 — Store settings: details, payments (Paystack), tax, notifications. Keys stay in Vercel env, never here. */
export default function SettingsPage() {
  const { data, isLoading, isError, refetch } = useSettings()
  const save = useSaveSettings()
  const can = useCan()
  const [v, setV] = useState<Form | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => {
    if (data) setV(pick(data))
  }, [data])

  if (isError) return <ErrorState message="Settings didn't load." onRetry={() => refetch()} />
  if (isLoading || !data || !v) return <Skeleton className="mx-auto h-[600px] max-w-[1000px] rounded-md" />

  const dirty = JSON.stringify(v) !== JSON.stringify(pick(data))
  const set = <K extends keyof Form>(k: K, val: Form[K]) => {
    setV({ ...v, [k]: val })
    setErrors(e => ({ ...e, [k]: '' }))
  }
  const submit = () => {
    if (!v.payCard && !v.payTransfer && !v.payUssd) return setErrors({ payCard: 'Keep at least one payment method on' })
    save.mutate(v, { onError: err => err instanceof ApiError && setErrors(Object.fromEntries(err.fieldIssues.map(i => [i.path, i.message]))) })
  }

  return (
    <div className="mx-auto max-w-[1000px] pb-24 lg:pb-0">
      <SaveBar dirty={dirty} saving={save.isPending} onDiscard={() => setV(pick(data))} onSave={submit} saveLabel="Save settings" error={Object.values(errors).find(Boolean) || null} />
      <PageHeader
        title="Settings"
        subtitle="Store details, payments, tax and notifications."
        actions={
          can('manage_staff') && (
            <Link href="/admin/users" className={buttonVariants({ variant: 'outline' })}>
              <Users /> Users &amp; roles
            </Link>
          )
        }
      />

      <div className="space-y-4">
        <Card title="Store details">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="Store name" value={v.storeName} onChange={e => set('storeName', e.target.value)} error={errors.storeName} />
            <InputField label="Support email" type="email" value={v.supportEmail} onChange={e => set('supportEmail', e.target.value)} error={errors.supportEmail} />
            <InputField label="Support phone / WhatsApp" type="tel" value={v.supportPhone} onChange={e => set('supportPhone', e.target.value)} error={errors.supportPhone} />
            <TextareaField label="Business address" rows={2} value={v.businessAddress} onChange={e => set('businessAddress', e.target.value)} error={errors.businessAddress} hint="Shown on invoices" />
          </div>
        </Card>

        <Card
          title={
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
              <CreditCard className="size-4" aria-hidden /> Payments · Paystack
            </h2>
          }
          action={data.paystackMode === 'live' ? <DotPill tone="success">Live</DotPill> : <DotPill tone="warning">Test mode</DotPill>}
        >
          <p className="flex items-start gap-2 rounded-sm bg-ivory p-3 text-sm text-ink-700">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
            API keys live in Vercel environment variables (PAYSTACK_SECRET_KEY), never in the database. {data.paystackMode === 'test' && 'You’re using a test key — switch to the live key in Vercel before launch.'}
          </p>
          <fieldset className="mt-4">
            <legend className="mb-1 text-sm font-medium">Methods at checkout</legend>
            <Switch label="Card" description="Visa, Mastercard, Verve" checked={v.payCard} onChange={x => set('payCard', x)} />
            <Switch label="Bank transfer" description="Pay with transfer in the Paystack popup" checked={v.payTransfer} onChange={x => set('payTransfer', x)} />
            <Switch label="USSD" checked={v.payUssd} onChange={x => set('payUssd', x)} />
            {errors.payCard && <p className="mt-1 text-sm text-error-700">{errors.payCard}</p>}
          </fieldset>
          <fieldset className="mt-4 border-t border-border pt-4">
            <legend className="sr-only">Promo codes</legend>
            <Switch
              label="Promo code box"
              description="Shows the promo code field in the cart and at checkout. Keep it off when no codes are running."
              checked={v.showPromoBox}
              onChange={x => set('showPromoBox', x)}
            />
          </fieldset>
        </Card>

        <Card title="Tax">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField label="VAT rate (%)" inputMode="decimal" value={String(v.vatRate)} onChange={e => set('vatRate', Number(e.target.value.replace(/[^\d.]/g, '')) || 0)} error={errors.vatRate} />
            <div className="pt-7">
              <Checkbox label="Prices already include VAT" checked={v.vatInclusive} onChange={e => set('vatInclusive', e.target.checked)} />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Used on invoices. Nigeria’s standard VAT is 7.5%.</p>
        </Card>

        <Card title="Notifications">
          <p className="mb-2 text-sm text-muted-foreground">Sent by email to {data.ownerEmail ?? 'the EMAIL_OWNER address (not set in Vercel yet)'}.</p>
          <Switch label="New paid order" checked={v.notifyNewOrder} onChange={x => set('notifyNewOrder', x)} />
          <Switch label="Daily summary at 8pm" checked={v.notifyDailySummary} onChange={x => set('notifyDailySummary', x)} />
          <Switch label="Low stock in the daily summary" checked={v.notifyLowStock} onChange={x => set('notifyLowStock', x)} />
        </Card>
      </div>
    </div>
  )
}
