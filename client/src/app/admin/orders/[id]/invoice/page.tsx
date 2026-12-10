'use client'

import { Printer, Share2 } from 'lucide-react'
import Image from 'next/image'
import { use } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useInvoice } from '@/features/admin/use-admin'
import { SITE } from '@/lib/constants'
import { notify } from '@/lib/notify'
import { formatDate, formatNaira } from '@/lib/utils'
import { PageHeader } from '../../../_components/ui'
import { DELIVERY_LABEL, PAYMENT_CHANNEL, paymentOf } from '../../_components/order-helpers'
import { addressLines } from '@/features/orders/address'

/**
 * A03 — Invoice. Printing hides the admin chrome (print:hidden on the shell),
 * so "Print" and "Save as PDF" in the browser dialog give a clean A4 page.
 */
export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading, isError, refetch } = useInvoice(id)

  if (isLoading) return <Skeleton className="mx-auto h-[720px] max-w-[800px] rounded-md" />
  if (isError || !data) return <ErrorState message="The invoice didn't load." onRetry={() => refetch()} />
  const { order, store, vat } = data
  const paid = paymentOf(order.status) === 'paid'

  const share = async () => {
    const text = `Invoice ${data.invoiceNumber} — ${store.name} — ${formatNaira(order.total)}`
    if (navigator.share) await navigator.share({ title: data.invoiceNumber, text, url: window.location.href }).catch(() => undefined)
    else {
      window.print()
      notify.info('Choose “Save as PDF” in the print dialog to share a PDF')
    }
  }

  return (
    <div className="mx-auto max-w-[800px]">
      <div className="print:hidden">
        <PageHeader
          back={{ href: `/admin/orders/${order.id}`, label: `Order #${order.orderNumber}` }}
          title="Invoice"
          actions={
            <>
              <Button variant="outline" onClick={share}>
                <Share2 /> Share PDF
              </Button>
              <Button onClick={() => window.print()}>
                <Printer /> Print
              </Button>
            </>
          }
        />
      </div>

      <article className="rounded-md border border-border bg-surface p-6 sm:p-10 print:border-0 print:p-0">
        <header className="flex flex-col justify-between gap-6 sm:flex-row">
          <div>
            <Image src="/logo-512.png" alt={store.name} width={64} height={64} className="rounded-full" />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {store.name} · {SITE.cac}
              <br />
              {store.address}
              <br />
              {store.email} · {store.phone}
            </p>
          </div>
          <div className="sm:text-right">
            <h1 className="text-4xl">Invoice</h1>
            <p className="mt-1 text-sm font-medium">{data.invoiceNumber}</p>
            <p className="text-xs text-muted-foreground">
              Issued {formatDate(order.paidAt ?? order.createdAt)} · Order #{order.orderNumber}
            </p>
            <p className={paid ? 'mt-2 text-sm font-medium text-success-700' : 'mt-2 text-sm font-medium text-warning-700'}>{paid ? 'Paid' : order.status === 'pending' ? 'Unpaid' : 'Refunded'}</p>
          </div>
        </header>

        <div className="mt-8 grid gap-6 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">Bill to</p>
            <p className="mt-1">
              {order.fullname}
              <br />
              {order.email}
              <br />
              {order.phone}
            </p>
          </div>
          <div>
            <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">Ship to</p>
            <p className="mt-1">
              {addressLines(order.shippingAddress).map(line => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
          </div>
          <div>
            <p className="text-xs tracking-[0.12em] text-muted-foreground uppercase">Payment</p>
            <p className="mt-1">
              {order.paymentChannel ? (PAYMENT_CHANNEL[order.paymentChannel] ?? order.paymentChannel) : 'Paystack'}
              <br />
              <span className="break-all">Ref {order.reference}</span>
            </p>
          </div>
        </div>

        <table className="mt-8 w-full text-left text-sm">
          <thead>
            <tr className="bg-ivory">
              {['Item', 'Variant', 'Qty', 'Amount'].map((h, i) => (
                <th key={h} className={`px-3 py-2 text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase ${i > 1 ? 'text-right' : ''}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map(it => (
              <tr key={it.id}>
                <td className="px-3 py-3">{it.name}</td>
                <td className="px-3 py-3 text-muted-foreground">
                  {it.color} · {it.size}
                </td>
                <td className="px-3 py-3 text-right">{it.quantity}</td>
                <td className="px-3 py-3 text-right">{formatNaira(it.unitPrice * it.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-6 ml-auto max-w-xs space-y-2 text-sm">
          <Line label="Subtotal" value={formatNaira(order.subtotal)} />
          {order.discount > 0 && <Line label={`Discount${data.discountCode ? ` (${data.discountCode})` : ''}`} value={`−${formatNaira(order.discount)}`} />}
          <Line label={`Delivery · ${DELIVERY_LABEL[data.deliveryMethod as 'standard'] ?? 'Standard'}`} value={order.deliveryFee ? formatNaira(order.deliveryFee) : 'Free'} />
          {vat.rate > 0 && <Line label={`VAT (${vat.rate}%${vat.inclusive ? ', included' : ''})`} value={formatNaira(vat.amount)} />}
          <div className="flex justify-between border-t border-border pt-3">
            <dt className="font-medium">{paid ? 'Total paid' : 'Total'}</dt>
            <dd className="font-display text-2xl">{formatNaira(vat.inclusive ? order.total : order.total + vat.amount)}</dd>
          </div>
        </dl>

        <p className="mt-10 text-center text-xs text-muted-foreground">
          Thank you for shopping with {store.name}.
        </p>
      </article>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
