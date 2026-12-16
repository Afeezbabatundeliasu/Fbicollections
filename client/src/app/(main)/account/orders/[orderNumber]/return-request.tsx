'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SelectField, TextareaField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { ordersApi } from '@/features/orders/api'
import type { Order } from '@/features/orders/types'
import { RETURN_REASONS } from '@/lib/constants'
import { notify } from '@/lib/notify'
import { sizeText } from '@/lib/sizes'

/** Return request (agreed flow): pick items + reason → admin approves → refund from the admin order page. */
export function ReturnRequest({ order }: { order: Order }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()
  const submit = useMutation({
    mutationFn: () =>
      ordersApi.requestReturn(order.orderNumber, {
        items: Object.entries(picked)
          .filter(([, q]) => q > 0)
          .map(([orderItemId, quantity]) => ({ orderItemId, quantity })),
        reason,
        note: note || undefined,
      }),
    onSuccess: res => {
      notify.success(res.message)
      setOpen(false)
      qc.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (err: Error) => setError(err.message),
  })

  const deliveredAt = [...order.events].reverse().find(e => e.status === 'delivered')?.createdAt
  const daysLeft = deliveredAt ? 7 - Math.floor((Date.now() - new Date(deliveredAt).getTime()) / 864e5) : 0
  const requested = order.events.some(e => e.status === 'return_requested')
  if (order.status !== 'delivered' || daysLeft <= 0) return null

  return (
    <>
      {requested ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <RotateCcw className="size-4" aria-hidden /> Return requested — we&apos;ll email you within 1 working day.
        </p>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)}>
          <RotateCcw /> Request a return · {daysLeft} day{daysLeft === 1 ? '' : 's'} left
        </Button>
      )}
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Request a return"
        description="Unworn, with tags attached. We'll arrange pickup in Lagos or send a drop-off address."
        footer={
          <Button
            block
            loading={submit.isPending}
            onClick={() => {
              if (!Object.values(picked).some(q => q > 0)) return setError('Choose at least one item')
              if (!reason) return setError('Choose a reason')
              setError(undefined)
              submit.mutate()
            }}
          >
            Send return request
          </Button>
        }
      >
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Items to return</legend>
          <ul className="divide-y divide-border rounded-sm border border-border">
            {order.items.map(i => (
              <li key={i.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 accent-ink-900" checked={(picked[i.id] ?? 0) > 0} onChange={e => setPicked({ ...picked, [i.id]: e.target.checked ? 1 : 0 })} />
                  <span>
                    {i.name}
                    <span className="block text-xs text-muted-foreground">
                      {i.color} · {sizeText(i.size)}
                    </span>
                  </span>
                </label>
                {i.quantity > 1 && (picked[i.id] ?? 0) > 0 && (
                  <select aria-label={`Quantity of ${i.name}`} value={picked[i.id]} onChange={e => setPicked({ ...picked, [i.id]: Number(e.target.value) })} className="h-11 rounded-sm border border-ink-300 px-2">
                    {Array.from({ length: i.quantity }, (_, n) => (
                      <option key={n} value={n + 1}>
                        {n + 1}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
        </fieldset>
        <SelectField containerClassName="mt-4" label="Reason" placeholder="Choose a reason" options={[...RETURN_REASONS]} value={reason} onChange={e => setReason(e.target.value)} />
        <TextareaField containerClassName="mt-4" label="Anything else?" optional rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} />
        {error && (
          <p role="alert" className="mt-3 text-sm text-error-700">
            {error}
          </p>
        )}
      </Sheet>
    </>
  )
}
