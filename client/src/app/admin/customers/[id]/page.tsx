'use client'

import { Mail, MessageCircle, Pencil, Phone } from 'lucide-react'
import Link from 'next/link'
import { use, useEffect, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { InputField, TextareaField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import type { CustomerDetail } from '@/features/admin/api'
import { useCan, useCustomer, useUpdateCustomer } from '@/features/admin/use-admin'
import { formatDate, formatNaira } from '@/lib/utils'
import { Avatar, Card, FulfilmentPill, Modal, PageHeader, PaymentPill, StatCard, Switch } from '../../_components/ui'
import { paymentOf, whatsappLink } from '../../orders/_components/order-helpers'

/** A04 — Customer profile: lifetime stats, orders, addresses, consent, private note. */
export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data: c, isLoading, isError, refetch } = useCustomer(id)
  const [editOpen, setEditOpen] = useState(false)

  if (isLoading) return <Skeleton className="mx-auto h-[600px] max-w-[1280px] rounded-md" />
  if (isError || !c) return <ErrorState message="This customer didn't load." onRetry={() => refetch()} />

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        back={{ href: '/admin/customers', label: 'Customers' }}
        title={c.fullname}
        subtitle={`Customer since ${formatDate(c.joinedAt, { month: 'long', year: 'numeric' })}${c.location ? ` · ${c.location}` : ''}`}
        actions={
          <>
            {c.rankPercent !== null && c.rankPercent <= 10 && <span className="rounded-full bg-gold-100 px-3 py-1.5 text-xs font-medium text-gold-800">Top {c.rankPercent}% of customers</span>}
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total spent" value={formatNaira(c.totalSpent)} />
        <StatCard label="Orders" value={c.ordersCount} hint={c.inProgress ? `${c.inProgress} in progress` : undefined} />
        <StatCard label="Average order" value={formatNaira(c.averageOrder)} />
        <StatCard label="Last order" value={c.lastOrderAt ? formatDate(c.lastOrderAt, { day: 'numeric', month: 'short' }) : '—'} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card title="Orders">
            {c.orders.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {c.orders.map(o => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className="flex min-h-11 items-center justify-between gap-3 py-3 hover:bg-ivory">
                      <span>
                        <span className="block text-sm font-medium">#{o.orderNumber}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatDate(o.createdAt)} · {o.itemsCount} item{o.itemsCount === 1 ? '' : 's'}
                        </span>
                      </span>
                      <span className="flex items-center gap-3">
                        {paymentOf(o.status) === 'paid' ? <FulfilmentPill status={o.status} /> : <PaymentPill status={paymentOf(o.status)} />}
                        <span className="w-24 text-right text-sm font-medium">{formatNaira(o.total)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <NoteCard customer={c} />
        </div>

        <div className="space-y-4">
          <Card title="Contact">
            <div className="flex items-center gap-3">
              <Avatar name={c.fullname} />
              <div className="min-w-0 text-sm">
                <p className="flex items-center gap-2 truncate">
                  <Mail className="size-4 text-muted-foreground" aria-hidden /> {c.email}
                </p>
                {c.phone && (
                  <p className="mt-1 flex items-center gap-2">
                    <Phone className="size-4 text-muted-foreground" aria-hidden /> {c.phone}
                  </p>
                )}
              </div>
            </div>
            {c.phone && (
              <a href={whatsappLink(c.phone, `Hi ${c.fullname.split(' ')[0]}, this is FBI Collections.`)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', block: true, className: 'mt-4' })}>
                <MessageCircle /> Message on WhatsApp
              </a>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              {c.reviewsCount} review{c.reviewsCount === 1 ? '' : 's'} · {c.wishlistCount} wishlist item{c.wishlistCount === 1 ? '' : 's'}
            </p>
          </Card>
          <ConsentCard customer={c} />
          <Card title="Addresses">
            {c.addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">No saved addresses.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {c.addresses.map(a => (
                  <li key={a.id}>
                    <p className="font-medium">
                      {a.label}
                      {a.isDefault && <span className="ml-2 text-xs text-brand-text">Default</span>}
                    </p>
                    <p className="text-muted-foreground">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <EditModal customer={c} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  )
}

function NoteCard({ customer }: { customer: CustomerDetail }) {
  const update = useUpdateCustomer(customer.id)
  const [note, setNote] = useState(customer.adminNote)
  useEffect(() => setNote(customer.adminNote), [customer.adminNote])
  return (
    <Card title="Private note">
      <TextareaField label="Only the team sees this" rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Prefers WhatsApp, size M in dresses" hint={`${note.length}/1000 · saves when you click away`} onBlur={() => note !== customer.adminNote && update.mutate({ adminNote: note })} />
    </Card>
  )
}

function ConsentCard({ customer }: { customer: CustomerDetail }) {
  const can = useCan()
  const update = useUpdateCustomer(customer.id)
  const editable = can('view_customers')
  return (
    <Card title="Marketing consent">
      <Switch label="Email" checked={customer.marketingOptIn} disabled={!editable || update.isPending} onChange={v => update.mutate({ marketingOptIn: v })} />
      <Switch label="SMS" checked={customer.marketingSms} disabled={!editable || update.isPending} onChange={v => update.mutate({ marketingSms: v })} />
      <Switch label="WhatsApp" checked={customer.marketingWhatsapp} disabled={!editable || update.isPending} onChange={v => update.mutate({ marketingWhatsapp: v })} />
      <p className="mt-2 text-xs text-muted-foreground">Only change these when the customer asks you to.</p>
    </Card>
  )
}

function EditModal({ customer, open, onOpenChange }: { customer: CustomerDetail; open: boolean; onOpenChange: (o: boolean) => void }) {
  const update = useUpdateCustomer(customer.id)
  const [fullname, setFullname] = useState(customer.fullname)
  const [phone, setPhone] = useState(customer.phone ?? '')
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Edit customer"
      description="Email can’t be changed here — it’s how they sign in."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button loading={update.isPending} disabled={fullname.trim().length < 2} onClick={() => update.mutate({ fullname: fullname.trim(), phone: phone.trim() }, { onSuccess: () => onOpenChange(false) })}>
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <InputField label="Full name" autoComplete="off" value={fullname} onChange={e => setFullname(e.target.value)} />
        <InputField label="Phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
      </div>
    </Modal>
  )
}
