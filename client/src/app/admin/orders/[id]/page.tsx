'use client'

import { MessageCircle, Printer, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { use, useEffect, useState } from 'react'
import { ProductImage } from '@/components/product-image'
import { Button, buttonVariants } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { Checkbox, InputField, SelectField, TextareaField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import type { AdminOrderDetail } from '@/features/admin/api'
import { useCan, useOrderMutations, useAdminOrder } from '@/features/admin/use-admin'
import { ApiError } from '@/lib/api'
import { ORDER_STATUS, type OrderStatus } from '@/lib/constants'
import { formatDate, formatDateTime, formatNaira } from '@/lib/utils'
import { Avatar, Card, CardLink, ConfirmDialog, FulfilmentPill, Modal, PageHeader, PaymentPill } from '../../_components/ui'
import { DELIVERY_LABEL, NEXT_STATUS, PAYMENT_CHANNEL, whatsappLink } from '../_components/order-helpers'
import { addressLines } from '@/features/orders/address'
import { sizeText } from '@/lib/sizes'

/** A03 — Order detail: items + totals, activity log, internal note, status update, customer, delivery, payment, refunds, returns. */
export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data: order, isLoading, isError, refetch } = useAdminOrder(id)
  const can = useCan()
  const m = useOrderMutations(id)
  const [refundOpen, setRefundOpen] = useState(false)

  if (isLoading) return <OrderSkeleton />
  if (isError || !order) return <ErrorState message="This order didn't load." onRetry={() => refetch()} />

  const nextIsDelivered = order.status === 'shipped' && can('update_fulfilment')
  const refundable = ['paid', 'processing', 'shipped', 'delivered', 'refund_pending'].includes(order.status) && order.refundedAmount < order.total

  return (
    <div className="mx-auto max-w-[1280px] pb-24 lg:pb-0">
      <PageHeader
        back={{ href: '/admin/orders', label: 'Orders' }}
        title={`Order #${order.orderNumber}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {formatDate(order.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            <PaymentPill status={order.paymentStatus} />
            {order.paymentStatus === 'paid' && <FulfilmentPill status={order.status} />}
            {order.refundedAmount > 0 && order.status !== 'refunded' && <span className="text-xs text-warning-700">Partly refunded {formatNaira(order.refundedAmount)}</span>}
          </span>
        }
        actions={
          <div className="hidden gap-2 lg:flex">
            <Link href={`/admin/orders/${order.id}/invoice`} className={buttonVariants({ variant: 'outline' })}>
              <Printer /> Print invoice
            </Link>
            {refundable && can('refund_orders') && (
              <Button variant="destructive" onClick={() => setRefundOpen(true)}>
                Refund
              </Button>
            )}
            {nextIsDelivered && (
              <Button loading={m.status.isPending} onClick={() => m.status.mutate({ status: 'delivered', notifyCustomer: true })}>
                Mark as delivered
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <ItemsCard order={order} />
          <ActivityCard order={order} />
          {order.returns.length > 0 && <ReturnsCard order={order} />}
        </div>
        <div className="space-y-4">
          {(NEXT_STATUS[order.status]?.length ?? 0) > 0 && (can('update_fulfilment') || can('refund_orders')) && <StatusCard order={order} />}
          <CustomerCard order={order} />
          <Card title="Delivery">
            <p className="text-sm">
              {addressLines(order.shippingAddress).map(line => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {DELIVERY_LABEL[order.deliveryMethod]}
              {order.trackingNumber && (
                <>
                  {' '}
                  · {order.courier ?? 'Courier'} <span className="font-medium text-foreground">{order.trackingNumber}</span>
                </>
              )}
            </p>
          </Card>
          <Card title="Payment">
            <dl className="space-y-2 text-sm">
              <Row label="Method" value={order.paymentChannel ? (PAYMENT_CHANNEL[order.paymentChannel] ?? order.paymentChannel) : '—'} />
              <Row label="Reference" value={<span className="break-all">{order.reference}</span>} />
              <Row label="Paid" value={order.paidAt ? `${formatDateTime(order.paidAt)} · ${formatNaira(order.total)}` : 'Not paid'} />
              {order.refundedAmount > 0 && <Row label="Refunded" value={formatNaira(order.refundedAmount)} />}
            </dl>
          </Card>
        </div>
      </div>

      {/* Mobile sticky actions (thumb reach) */}
      <div className="pb-safe fixed inset-x-0 bottom-16 z-20 flex gap-2 border-t border-border bg-surface px-4 py-3 lg:hidden">
        <Link href={`/admin/orders/${order.id}/invoice`} className={buttonVariants({ variant: 'outline', className: 'flex-1' })}>
          <Printer /> Invoice
        </Link>
        {nextIsDelivered ? (
          <Button className="flex-1" loading={m.status.isPending} onClick={() => m.status.mutate({ status: 'delivered', notifyCustomer: true })}>
            Delivered
          </Button>
        ) : refundable && can('refund_orders') ? (
          <Button variant="destructive" className="flex-1" onClick={() => setRefundOpen(true)}>
            Refund
          </Button>
        ) : null}
      </div>

      <RefundModal order={order} open={refundOpen} onOpenChange={setRefundOpen} />
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  )
}

function ItemsCard({ order }: { order: AdminOrderDetail }) {
  return (
    <Card title={`Items (${order.items.reduce((s, i) => s + i.quantity, 0)})`}>
      <ul className="divide-y divide-border">
        {order.items.map(it => (
          <li key={it.id} className="flex gap-3 py-3 first:pt-0">
            <div className="relative">
              <ProductImage src={it.imageUrl} alt="" sizes="56px" className="w-14 rounded-sm" />
              <span className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-ink-900 text-[11px] text-white">{it.quantity}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{it.name}</p>
              <p className="text-xs text-muted-foreground">
                {it.color} · {sizeText(it.size)}
              </p>
            </div>
            <p className="text-sm font-medium">{formatNaira(it.unitPrice * it.quantity)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
        <Row label="Subtotal" value={formatNaira(order.subtotal)} />
        {order.discount > 0 && <Row label={`Discount${order.discountCode ? ` (${order.discountCode})` : ''}`} value={<span className="text-success-700">−{formatNaira(order.discount)}</span>} />}
        <Row label={`Delivery · ${DELIVERY_LABEL[order.deliveryMethod]} ${order.shippingAddress.state}`} value={order.deliveryFee ? formatNaira(order.deliveryFee) : 'Free'} />
        <div className="flex justify-between border-t border-border pt-3">
          <dt className="font-medium">Total</dt>
          <dd className="font-display text-2xl">{formatNaira(order.total)}</dd>
        </div>
      </dl>
    </Card>
  )
}

const EVENT_LABEL: Record<string, string> = {
  return_requested: 'Return requested',
  return_approved: 'Return approved',
  return_rejected: 'Return rejected',
  return_refunded: 'Return refunded',
}

function ActivityCard({ order }: { order: AdminOrderDetail }) {
  const m = useOrderMutations(order.id)
  const [note, setNote] = useState(order.internalNote)
  useEffect(() => setNote(order.internalNote), [order.internalNote])
  const events = [...order.events].reverse()
  return (
    <Card title="Activity">
      <ol className="space-y-3">
        {events.map(e => (
          <li key={e.id} className="flex gap-3 text-sm">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-500" aria-hidden />
            <div>
              <p>
                {ORDER_STATUS[e.status as OrderStatus]?.label ?? EVENT_LABEL[e.status] ?? e.status}
                {e.note ? ` — ${e.note}` : ''}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(e.createdAt)}
                {e.actor ? ` · ${e.actor}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-5 border-t border-border pt-4">
        <TextareaField
          label="Internal note"
          hint={`Only the team sees this · ${note.length}/1000`}
          maxLength={1000}
          rows={3}
          value={note}
          onChange={e => setNote(e.target.value)}
          onBlur={() => note !== order.internalNote && m.note.mutate(note)}
          placeholder="e.g. Customer asked for delivery after 4pm"
        />
      </div>
    </Card>
  )
}

function StatusCard({ order }: { order: AdminOrderDetail }) {
  const can = useCan()
  const m = useOrderMutations(order.id)
  const options = (NEXT_STATUS[order.status] ?? []).filter(o => (o.money ? can('refund_orders') : can('update_fulfilment')))
  const [next, setNext] = useState<OrderStatus | ''>(options[0]?.value ?? '')
  const [tracking, setTracking] = useState(order.trackingNumber ?? '')
  const [courier, setCourier] = useState(order.courier ?? 'GIG Logistics')
  const [notifyCustomer, setNotifyCustomer] = useState(true)
  const [error, setError] = useState<string>()
  const [confirmCancel, setConfirmCancel] = useState(false)

  if (!options.length) return null

  const submit = () => {
    if (!next) return
    if (next === 'shipped' && !tracking.trim()) return setError('Add the courier tracking number')
    if (next === 'cancelled' && !confirmCancel) return setConfirmCancel(true)
    m.status.mutate(
      { status: next, trackingNumber: tracking || undefined, courier: next === 'shipped' ? courier : undefined, notifyCustomer },
      {
        onSuccess: () => setConfirmCancel(false),
        onError: err => err instanceof ApiError && setError(err.fieldIssues.find(i => i.path === 'trackingNumber')?.message),
      }
    )
  }

  return (
    <Card title="Update status">
      <div className="space-y-3">
        <SelectField label="Fulfilment status" value={next} onChange={e => setNext(e.target.value as OrderStatus)} options={options.map(o => ({ value: o.value, label: o.label }))} />
        {next === 'shipped' && (
          <>
            <InputField label="Courier" value={courier} onChange={e => setCourier(e.target.value)} />
            <InputField
              label="Tracking number"
              value={tracking}
              onChange={e => {
                setTracking(e.target.value)
                setError(undefined)
              }}
              error={error}
              placeholder="GIG-7781-2290"
            />
          </>
        )}
        <Checkbox label="Notify customer by email" checked={notifyCustomer} onChange={e => setNotifyCustomer(e.target.checked)} />
        <Button block loading={m.status.isPending} onClick={submit}>
          Save status
        </Button>
      </div>
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this order?"
        body="Stock goes back on the shelf and the full amount is refunded through Paystack. This can't be undone."
        confirmLabel="Cancel & refund"
        destructive
        loading={m.status.isPending}
        onConfirm={submit}
      />
    </Card>
  )
}

function CustomerCard({ order }: { order: AdminOrderDetail }) {
  const can = useCan()
  return (
    <Card title="Customer" action={order.customer.userId && can('view_customers') ? <CardLink href={`/admin/customers/${order.customer.userId}`}>View profile</CardLink> : undefined}>
      <div className="flex items-center gap-3">
        <Avatar name={order.fullname} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{order.fullname}</p>
          <p className="truncate text-xs text-muted-foreground">{order.email}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {order.phone} · {order.customer.ordersCount} order{order.customer.ordersCount === 1 ? '' : 's'} · {formatNaira(order.customer.lifetimeSpent)} lifetime
        {!order.customer.userId && ' · Guest'}
      </p>
      <a
        href={whatsappLink(order.phone, `Hi ${order.fullname.split(' ')[0]}, this is FBI Collections about order #${order.orderNumber}.`)}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ variant: 'outline', block: true, className: 'mt-4' })}
      >
        <MessageCircle /> Message on WhatsApp
      </a>
    </Card>
  )
}

function ReturnsCard({ order }: { order: AdminOrderDetail }) {
  const can = useCan()
  const m = useOrderMutations(order.id)
  const itemName = (id: string) => order.items.find(i => i.id === id)
  return (
    <Card title="Return requests">
      <ul className="space-y-4">
        {order.returns.map(r => (
          <li key={r.id} className="rounded-sm border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-medium">
                <RotateCcw className="size-4" aria-hidden /> {r.reason}
              </p>
              <span className="text-xs text-muted-foreground capitalize">{r.status}</span>
            </div>
            <ul className="mt-2 text-sm text-muted-foreground">
              {r.items.map(i => {
                const it = itemName(i.orderItemId)
                return (
                  <li key={i.orderItemId}>
                    {i.quantity}× {it?.name} ({it?.color} / {it?.size})
                  </li>
                )
              })}
            </ul>
            {r.note && <p className="mt-2 text-sm">“{r.note}”</p>}
            <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(r.createdAt)}</p>
            {can('refund_orders') && (r.status === 'requested' || r.status === 'approved') && (
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status === 'requested' && (
                  <>
                    <Button size="sm" onClick={() => m.returnStatus.mutate({ returnId: r.id, status: 'approved' })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => m.returnStatus.mutate({ returnId: r.id, status: 'rejected' })}>
                      Reject
                    </Button>
                  </>
                )}
                {r.status === 'approved' && (
                  <Button size="sm" variant="outline" onClick={() => m.returnStatus.mutate({ returnId: r.id, status: 'refunded' })}>
                    Mark refunded
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">Approve, then use Refund above for the money once the items are back.</p>
    </Card>
  )
}

function RefundModal({ order, open, onOpenChange }: { order: AdminOrderDetail; open: boolean; onOpenChange: (o: boolean) => void }) {
  const m = useOrderMutations(order.id)
  const remaining = order.total - order.refundedAmount
  const [mode, setMode] = useState<'full' | 'partial'>('full')
  const [amount, setAmount] = useState('')
  const [restock, setRestock] = useState(true)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const value = mode === 'full' ? remaining : Number(amount.replace(/\D/g, ''))

  const submit = () => {
    if (!value || value > remaining) return setError(`Enter between ₦1 and ${formatNaira(remaining)}`)
    m.refund.mutate(
      { amount: value, restock: mode === 'full' && restock, reason: reason || undefined },
      {
        onSuccess: () => onOpenChange(false),
        onError: err => err instanceof ApiError && setError(err.fieldIssues[0]?.message),
      }
    )
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Refund order"
      description={`Paid ${formatNaira(order.total)}${order.refundedAmount ? ` · already refunded ${formatNaira(order.refundedAmount)}` : ''}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" loading={m.refund.isPending} onClick={submit}>
            Refund {value ? formatNaira(value) : ''}
          </Button>
        </div>
      }
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Amount</legend>
        {(['full', 'partial'] as const).map(opt => (
          <label key={opt} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border border-border px-3 has-[:checked]:border-ink-900">
            <input type="radio" name="refund-mode" checked={mode === opt} onChange={() => setMode(opt)} className="accent-ink-900" />
            <span className="text-sm">{opt === 'full' ? `Full refund · ${formatNaira(remaining)}` : 'Partial refund'}</span>
          </label>
        ))}
      </fieldset>
      {mode === 'partial' && (
        <InputField
          containerClassName="mt-3"
          label="Refund amount (₦)"
          inputMode="numeric"
          value={amount}
          onChange={e => {
            setAmount(e.target.value)
            setError(undefined)
          }}
          error={error}
          hint={`Up to ${formatNaira(remaining)}`}
        />
      )}
      {mode === 'full' && <Checkbox className="mt-3" label="Put the items back in stock" checked={restock} onChange={e => setRestock(e.target.checked)} />}
      <InputField containerClassName="mt-3" label="Reason" optional value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Size exchange not available" />
      {error && mode === 'full' && <p className="mt-2 text-sm text-error-700">{error}</p>}
      <p className="mt-4 text-xs text-muted-foreground">Paystack sends the money back to the customer&apos;s card or account. Bank transfers can take 3–5 working days.</p>
    </Modal>
  )
}

function OrderSkeleton() {
  return (
    <div className="mx-auto max-w-[1280px]" aria-busy aria-label="Loading order">
      <Skeleton className="mb-6 h-16 w-72" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Skeleton className="h-[480px] rounded-md" />
        <Skeleton className="h-[480px] rounded-md" />
      </div>
    </div>
  )
}
