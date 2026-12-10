'use client'

import { Copy, Percent, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Checkbox, InputField, SelectField } from '@/components/ui/field'
import type { Discount, DiscountInput } from '@/features/admin/api'
import { useDiscountMutations, useDiscounts, useZones } from '@/features/admin/use-admin'
import { ApiError } from '@/lib/api'
import { notify } from '@/lib/notify'
import { formatDate, formatNaira } from '@/lib/utils'
import { ConfirmDialog, DotPill, MobileRow, Modal, PageHeader, StatCard, Switch, Table, TableSkeleton } from '../_components/ui'

const STATE = {
  active: { label: 'Active', tone: 'success' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  draft: { label: 'Off', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  used_up: { label: 'Used up', tone: 'warning' },
} as const

const valueLabel = (d: Pick<Discount, 'type' | 'value'>) => (d.type === 'percent' ? `${d.value}% off` : d.type === 'fixed' ? `${formatNaira(d.value)} off` : 'Free delivery')
const EMPTY: DiscountInput = { code: '', description: '', type: 'percent', value: 10, minOrder: 0, zoneId: null, startsAt: null, endsAt: null, usageLimit: null, perCustomerLimit: 1, firstOrderOnly: false, excludeSaleItems: false, status: 'active' }

/** A06 — Discounts & coupons. */
export default function DiscountsPage() {
  const { data, isLoading, isError, refetch } = useDiscounts()
  const [editing, setEditing] = useState<Discount | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Discount | null>(null)
  const { remove } = useDiscountMutations()

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Discounts & coupons"
        subtitle="Codes customers enter at checkout."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus /> Create discount
          </Button>
        }
      />

      {isError ? (
        <ErrorState message="Discounts didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={5} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <StatCard label="Active codes" value={data.summary.active} />
            <StatCard label="Times used" value={data.summary.redemptions.toLocaleString('en-NG')} />
            <StatCard label="Discount given" value={formatNaira(data.summary.discountGiven)} />
          </div>
          {data.discounts.length === 0 ? (
            <EmptyState icon={Percent} title="No discount codes yet" description="Create a code like WELCOME10 to reward first orders or run a sale." action={<Button onClick={() => setEditing('new')}>Create discount</Button>} />
          ) : (
            <>
              <div className="hidden md:block">
                <Table head={['Code', 'Discount', 'Conditions', 'Used', 'Ends', 'Status', '']}>
                  {data.discounts.map(d => (
                    <tr key={d.id} className="cursor-pointer hover:bg-ivory" onClick={() => setEditing(d)}>
                      <td className="px-4 py-3">
                        <span className="font-mono font-medium tracking-wide">{d.code}</span>
                        {d.description && <span className="block text-xs text-muted-foreground">{d.description}</span>}
                      </td>
                      <td className="px-4 py-3">
                        {valueLabel(d)}
                        {d.zoneName && <span className="block text-xs text-muted-foreground">{d.zoneName} only</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {[d.minOrder ? `Min ${formatNaira(d.minOrder)}` : null, d.firstOrderOnly ? 'First order' : null, d.excludeSaleItems ? 'Full-price only' : null].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {d.usedCount}
                        {d.usageLimit ? ` / ${d.usageLimit}` : ''}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{d.endsAt ? formatDate(d.endsAt) : 'No end'}</td>
                      <td className="px-4 py-3">
                        <DotPill tone={STATE[d.state].tone}>{STATE[d.state].label}</DotPill>
                      </td>
                      <td className="px-2 py-3" onClick={e => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" onClick={() => { void navigator.clipboard?.writeText(d.code); notify.success(`${d.code} copied`) }} aria-label={`Copy ${d.code}`}>
                          <Copy />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => setDeleting(d)} aria-label={`Delete ${d.code}`}>
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </Table>
              </div>
              <ul className="space-y-2 md:hidden">
                {data.discounts.map(d => (
                  <li key={d.id}>
                    <MobileRow>
                      <button className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setEditing(d)}>
                        <span>
                          <span className="block font-mono text-sm font-medium">{d.code}</span>
                          <span className="block text-xs text-muted-foreground">
                            {valueLabel(d)} · used {d.usedCount}
                            {d.usageLimit ? `/${d.usageLimit}` : ''}
                          </span>
                        </span>
                        <DotPill tone={STATE[d.state].tone}>{STATE[d.state].label}</DotPill>
                      </button>
                    </MobileRow>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {editing && <DiscountModal key={editing === 'new' ? 'new' : editing.id} discount={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={o => !o && setDeleting(null)}
        title={`Delete ${deleting?.code}?`}
        body={deleting?.usedCount ? 'This code has been used, so it will be switched off instead (orders keep their history).' : 'Customers won’t be able to use it any more.'}
        confirmLabel={deleting?.usedCount ? 'Switch off' : 'Delete'}
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      />
    </div>
  )
}

const toDate = (iso: string | null) => (iso ? iso.slice(0, 10) : '')
const fromDate = (v: string, end = false) => (v ? new Date(`${v}T${end ? '23:59:59' : '00:00:00'}+01:00`).toISOString() : null)

function DiscountModal({ discount, onClose }: { discount: Discount | null; onClose: () => void }) {
  const { save } = useDiscountMutations()
  const { data: zones } = useZones()
  const [v, setV] = useState<DiscountInput>(discount ? { ...discount } : EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof DiscountInput>(k: K, val: DiscountInput[K]) => {
    setV(prev => ({ ...prev, [k]: val }))
    setErrors(e => ({ ...e, [k]: '' }))
  }

  const submit = () => {
    const e: Record<string, string> = {}
    if (!/^[A-Z0-9_-]{3,24}$/.test(v.code)) e.code = 'Use 3–24 letters, numbers, - or _'
    if (v.type === 'percent' && (v.value < 1 || v.value > 90)) e.value = 'Percent must be 1–90'
    if (v.type === 'fixed' && v.value < 100) e.value = 'Enter at least ₦100'
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) e.endsAt = 'End must be after start'
    setErrors(e)
    if (Object.values(e).some(Boolean)) return
    save.mutate({ id: discount?.id, body: v }, { onSuccess: onClose, onError: err => err instanceof ApiError && setErrors(Object.fromEntries(err.fieldIssues.map(i => [i.path, i.message]))) })
  }

  return (
    <Modal
      open
      wide
      onOpenChange={o => !o && onClose()}
      title={discount ? `Edit ${discount.code}` : 'Create discount'}
      footer={
        <div className="flex items-center justify-between gap-2">
          <Switch label="Active" checked={v.status === 'active'} onChange={x => set('status', x ? 'active' : 'draft')} />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={submit}>
              Save
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField label="Code" value={v.code} onChange={e => set('code', e.target.value.toUpperCase().replace(/\s/g, ''))} error={errors.code} placeholder="WELCOME10" className="font-mono uppercase" />
        <InputField label="Description" optional value={v.description} onChange={e => set('description', e.target.value)} placeholder="First order, full-price items" />
        <SelectField
          label="Type"
          value={v.type}
          onChange={e => set('type', e.target.value as DiscountInput['type'])}
          options={[
            { value: 'percent', label: 'Percentage off' },
            { value: 'fixed', label: 'Fixed amount off (₦)' },
            { value: 'free_delivery', label: 'Free delivery' },
          ]}
        />
        {v.type === 'free_delivery' ? (
          <SelectField label="Delivery zone" value={v.zoneId ?? ''} onChange={e => set('zoneId', e.target.value || null)} options={[{ value: '', label: 'All zones' }, ...(zones?.zones ?? []).map(z => ({ value: z.id, label: z.name }))]} />
        ) : (
          <InputField label={v.type === 'percent' ? 'Percent off' : 'Amount off (₦)'} inputMode="numeric" value={String(v.value || '')} onChange={e => set('value', Number(e.target.value.replace(/\D/g, '')) || 0)} error={errors.value} />
        )}
        <InputField label="Minimum order (₦)" inputMode="numeric" value={v.minOrder ? String(v.minOrder) : ''} onChange={e => set('minOrder', Number(e.target.value.replace(/\D/g, '')) || 0)} placeholder="No minimum" />
        <InputField label="Total uses" optional inputMode="numeric" value={v.usageLimit ? String(v.usageLimit) : ''} onChange={e => set('usageLimit', Number(e.target.value.replace(/\D/g, '')) || null)} placeholder="Unlimited" />
        <InputField label="Starts" type="date" optional value={toDate(v.startsAt)} onChange={e => set('startsAt', fromDate(e.target.value))} />
        <InputField label="Ends" type="date" optional value={toDate(v.endsAt)} onChange={e => set('endsAt', fromDate(e.target.value, true))} error={errors.endsAt} />
        <InputField label="Uses per customer" inputMode="numeric" value={String(v.perCustomerLimit)} onChange={e => set('perCustomerLimit', Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1))} />
        <div className="sm:col-span-2">
          <Checkbox label="First order only" checked={v.firstOrderOnly} onChange={e => set('firstOrderOnly', e.target.checked)} />
          <Checkbox label="Exclude sale items" checked={v.excludeSaleItems} onChange={e => set('excludeSaleItems', e.target.checked)} />
        </div>
      </div>
      <p className="mt-4 rounded-sm bg-ivory p-3 text-sm">
        <span className="font-mono font-medium">{v.code || 'CODE'}</span> · {valueLabel(v)}
        {v.minOrder ? ` on orders over ${formatNaira(v.minOrder)}` : ''}
        {v.firstOrderOnly ? ' · first order' : ''}
        {v.endsAt ? ` · until ${formatDate(v.endsAt)}` : ''}
      </p>
    </Modal>
  )
}
