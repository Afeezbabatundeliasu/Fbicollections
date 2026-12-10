'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { BackLink } from '@/components/back-link'
import { OrderItemsList, OrderStatusPill, OrderTimeline, ShippingAddressBlock } from '@/components/order-parts'
import { OrderTotals } from '@/components/order-summary'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { useTrackOrder } from '@/features/orders/use-orders'
import { formatDate } from '@/lib/utils'

const schema = z.object({
  orderNumber: z.string().trim().min(5, 'Enter the order number from your email, e.g. FBI-7K3QD9'),
  email: z.string().trim().email('Enter the email you used at checkout'),
})
type Values = z.infer<typeof schema>

/** Guest order tracking: order number + checkout email must both match. */
function TrackOrder() {
  const params = useSearchParams()
  const track = useTrackOrder()
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: { orderNumber: params.get('order') ?? '', email: '' },
  })
  const order = track.data?.data

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <BackLink href="/" label="Home" />
      <h1 className="mt-2 text-4xl">Track your order</h1>
      <p className="mt-2 text-muted-foreground">Use the order number from your confirmation email.</p>

      <form onSubmit={handleSubmit(v => track.mutate({ ...v, orderNumber: v.orderNumber.toUpperCase() }))} noValidate className="mt-8 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <InputField label="Order number" autoComplete="off" placeholder="FBI-7K3QD9" error={formState.errors.orderNumber?.message} {...register('orderNumber')} />
        <InputField label="Email" type="email" autoComplete="email" error={formState.errors.email?.message} {...register('email')} />
        <Button type="submit" className="sm:mt-7" loading={track.isPending} loadingText="Finding…">
          Track
        </Button>
      </form>

      {track.isError && (
        <Alert tone="error" className="mt-6">
          {track.error.message}
        </Alert>
      )}

      {order && (
        <section className="mt-10 rounded-sm bg-surface p-6 shadow-sm" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl">{order.orderNumber}</h2>
              <p className="text-sm text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
            </div>
            <OrderStatusPill status={order.status} />
          </div>
          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            <OrderTimeline order={order} />
            <ShippingAddressBlock order={order} />
          </div>
          <div className="mt-8 border-t border-border pt-4">
            <OrderItemsList order={order} />
            <OrderTotals className="mt-4" subtotal={order.subtotal} deliveryFee={order.deliveryFee} total={order.total} />
          </div>
        </section>
      )}
    </div>
  )
}

export default function TrackOrderPage() {
  return (
    <Suspense>
      <TrackOrder />
    </Suspense>
  )
}
