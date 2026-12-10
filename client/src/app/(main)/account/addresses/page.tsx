'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Checkbox, InputField, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import type { Address } from '@/features/account/api'
import { useAddresses, useDeleteAddress, useSaveAddress } from '@/features/account/use-account'
import { NIGERIAN_STATES } from '@/lib/constants'
import { notify } from '@/lib/notify'
import { nigerianPhone } from '../../checkout/schema'

const schema = z.object({
  label: z.string().trim().min(1, 'e.g. Home or Office').max(30),
  fullname: z.string().trim().min(2, 'Enter the recipient name'),
  phone: nigerianPhone,
  line1: z.string().trim().min(5, 'Enter the street address'),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, 'Enter the city or area'),
  state: z.string().min(2, 'Choose a state'),
  isDefault: z.boolean(),
})
type Values = z.infer<typeof schema>

export default function AddressesPage() {
  const { data, isLoading, isError, refetch } = useAddresses()
  const remove = useDeleteAddress()
  const [editing, setEditing] = useState<Address | 'new' | null>(null)

  if (isLoading) return <Skeleton className="h-40 w-full" />
  if (isError) return <ErrorState message="We couldn't load your addresses." onRetry={() => refetch()} />

  return (
    <section aria-labelledby="addr-title">
      <div className="flex items-center justify-between">
        <h2 id="addr-title" className="text-2xl">
          Addresses
        </h2>
        {data && data.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
            <Plus /> Add address
          </Button>
        )}
      </div>

      {!data?.length ? (
        <EmptyState icon={MapPin} title="No saved addresses" description="Save one now and checkout fills it in for you." action={<Button onClick={() => setEditing('new')}>Add an address</Button>} />
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.map(a => (
            <li key={a.id} className="flex flex-col rounded-sm bg-surface p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <p className="font-medium">{a.label}</p>
                {a.isDefault && <Badge tone="brand">Default</Badge>}
              </div>
              <address className="mt-2 text-sm not-italic text-ink-700">
                {a.fullname}
                <br />
                {a.line1}
                {a.line2 && (
                  <>
                    <br />
                    {a.line2}
                  </>
                )}
                <br />
                {a.city}, {a.state}
                <br />
                {a.phone}
              </address>
              <div className="mt-4 flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>
                  <Pencil /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-error-700"
                  loading={remove.isPending && remove.variables === a.id}
                  onClick={() => {
                    if (confirm(`Delete the "${a.label}" address?`)) remove.mutate(a.id, { onSuccess: () => notify.success('Address removed'), onError: e => notify.error(e.message) })
                  }}
                >
                  <Trash2 /> Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && <AddressForm address={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function AddressForm({ address, onClose }: { address: Address | null; onClose: () => void }) {
  const save = useSaveAddress()
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: address
      ? { ...address, line2: address.line2 ?? '' }
      : { label: 'Home', fullname: '', phone: '', line1: '', line2: '', city: '', state: '', isDefault: false },
  })
  const e = formState.errors

  return (
    <Sheet open onOpenChange={o => !o && onClose()} title={address ? 'Edit address' : 'New address'} side="right">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={handleSubmit(v =>
          save.mutate(
            { id: address?.id, body: { ...v, line2: v.line2 || undefined } },
            {
              onSuccess: () => {
                notify.success('Address saved')
                onClose()
              },
              onError: err => notify.error(err.message),
            }
          )
        )}
      >
        <InputField label="Label" placeholder="Home, Office…" error={e.label?.message} {...register('label')} />
        <InputField label="Recipient name" autoComplete="name" error={e.fullname?.message} {...register('fullname')} />
        <InputField label="Phone number" type="tel" autoComplete="tel" error={e.phone?.message} {...register('phone')} />
        <InputField label="Street address" autoComplete="address-line1" error={e.line1?.message} {...register('line1')} />
        <InputField label="Apartment, landmark" optional autoComplete="address-line2" {...register('line2')} />
        <InputField label="City / area" autoComplete="address-level2" error={e.city?.message} {...register('city')} />
        <SelectField label="State" autoComplete="address-level1" placeholder="Choose a state" options={NIGERIAN_STATES} error={e.state?.message} {...register('state')} />
        <Checkbox label="Make this my default address" {...register('isDefault')} />
        <Button type="submit" loading={save.isPending} loadingText="Saving…">
          Save address
        </Button>
      </form>
    </Sheet>
  )
}
