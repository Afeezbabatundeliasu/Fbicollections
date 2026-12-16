'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Lock, ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ProductImage } from '@/components/product-image'
import { CheckoutSteps } from '@/components/checkout-steps'
import { OrderTotals, PaymentBadges } from '@/components/order-summary'
import { PromoCode } from '@/components/promo-code'
import { Button } from '@/components/ui/button'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Checkbox, InputField, SelectField } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { useAddresses } from '@/features/account/use-account'
import { useCurrentUser, useLogout } from '@/features/auth/use-auth'
import type { CartQuote, DeliveryMethod } from '@/features/cart/api'
import { useCart } from '@/features/cart/cart-store'
import { useCartQuote, usePromoCode } from '@/features/cart/use-cart-quote'
import { openPaystack } from '@/features/orders/paystack'
import { useCheckout } from '@/features/orders/use-orders'
import { useDeliveryZones } from '@/features/products/use-products'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { ApiError } from '@/lib/api'
import { matchArea } from '@/lib/area-match'
import { NIGERIAN_STATES } from '@/lib/constants'
import { notify } from '@/lib/notify'
import { getCheckoutTracking, track } from '@/lib/tracking'
import { cn, formatNaira } from '@/lib/utils'
import { checkoutSchema, type CheckoutValues } from './schema'
import { sizeText } from '@/lib/sizes'

function Step({ n, title, action, children, id }: { n: number; title: string; action?: React.ReactNode; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="flex items-center gap-3 font-sans text-lg font-semibold">
          <span className="flex size-7 items-center justify-center rounded-full bg-ink-900 text-xs text-white">{n}</span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function RadioCard({ name, checked, onChange, title, body, right, disabled, children }: { name: string; checked: boolean; onChange: () => void; title: string; body?: React.ReactNode; right?: React.ReactNode; disabled?: boolean; children?: React.ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 rounded-sm border bg-surface p-4 transition-colors', checked ? 'border-ink-900 bg-gold-50' : 'border-ink-200 hover:border-ink-500', disabled && 'cursor-not-allowed opacity-50')}>
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} className="mt-1 size-5 shrink-0 accent-ink-900" />
      <span className="min-w-0 flex-1 text-sm">
        <span className="flex items-start justify-between gap-3">
          <span className="font-medium">{title}</span>
          {right && <span className="shrink-0 font-medium">{right}</span>}
        </span>
        {body && <span className="mt-0.5 block text-muted-foreground">{body}</span>}
        {children}
      </span>
    </label>
  )
}

/**
 * One-page checkout (Figma 07): contact → address → delivery method → payment.
 * Guest or signed-in, autofill-friendly, inline validation on blur, an error
 * summary at the top on submit, live totals (delivery method + promo code)
 * always visible. Paystack opens on Pay with the chosen channel.
 */
export default function CheckoutPage() {
  const router = useRouter()
  const online = useOnlineStatus()
  const { lines, hydrated, reconcile } = useCart()
  const { user, isAuthenticated } = useCurrentUser()
  const logout = useLogout()
  const { data: addresses } = useAddresses(isAuthenticated)
  const checkout = useCheckout()
  const [paying, setPaying] = useState(false)
  const [stockAlert, setStockAlert] = useState(false)
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>('new')
  const [savedAddressId, setSavedAddressId] = useState<string | null>(null)
  const [method, setMethod] = useState<DeliveryMethod>('standard')
  const [payWith, setPayWith] = useState<'card' | 'bank_transfer'>('card')
  const [promo] = usePromoCode()
  const [errorCount, setErrorCount] = useState(0)

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    mode: 'onBlur',
    defaultValues: { email: '', firstName: '', lastName: '', phone: '', line1: '', line2: '', city: '', state: '', park: '', saveAddress: true, marketingOptIn: false },
  })
  const { register, handleSubmit, formState, setValue, watch, reset, getValues } = form
  const state = watch('state')
  const email = watch('email')
  const town = watch('city')
  const street = [watch('line1'), watch('line2')].filter(Boolean).join(', ')
  const { data: zones } = useDeliveryZones()
  const zone = zones?.find(z => z.state === state)
  const isPark = zone?.deliveryType === 'park'
  const phoneHint = isPark ? 'The park and driver will call this number' : 'Rider calls this number on delivery day'
  // Live preview of the fee from what's typed; the server re-matches and its price is final
  const matched = zone ? matchArea(zone.areas, [town, street]) : null
  const previewFee = zone ? (matched?.fee ?? zone.fee) : null
  // Debounced so the quote doesn't refetch on every keystroke
  const quoteTown = useDebouncedValue(town, 400)
  const quoteStreet = useDebouncedValue(street, 400)
  const quote = useCartQuote({
    state: state || undefined,
    area: quoteTown.trim() || undefined,
    street: quoteStreet.trim() || undefined,
    deliveryMethod: method,
    email: /^\S+@\S+\.\S+$/.test(email) ? email : undefined,
  })

  const splitName = (full: string) => {
    const [first, ...rest] = full.trim().split(/\s+/)
    return { firstName: first ?? '', lastName: rest.join(' ') }
  }

  // Prefill for signed-in shoppers; default saved address preselected
  useEffect(() => {
    if (!user) return
    const names = splitName(user.fullname)
    reset({ ...getValues(), email: user.email, firstName: getValues('firstName') || names.firstName, lastName: getValues('lastName') || names.lastName, phone: getValues('phone') || user.phone || '' })
  }, [user, reset, getValues])

  useEffect(() => {
    const def = addresses?.find(a => a.isDefault) ?? addresses?.[0]
    if (def && !savedAddressId) {
      setAddressMode('saved')
      setSavedAddressId(def.id)
    }
  }, [addresses, savedAddressId])

  useEffect(() => {
    if (addressMode !== 'saved') return
    const a = addresses?.find(x => x.id === savedAddressId)
    if (!a) return
    const opts = { shouldValidate: true }
    const names = splitName(a.fullname)
    setValue('firstName', names.firstName, opts)
    setValue('lastName', names.lastName || names.firstName, opts)
    setValue('phone', a.phone, opts)
    setValue('line1', a.line1, opts)
    setValue('line2', a.line2 ?? '', opts)
    setValue('city', a.city, opts)
    setValue('state', a.state, opts)
    setValue('saveAddress', false)
  }, [addressMode, savedAddressId, addresses, setValue])

  // Keep the chosen method valid for the state (e.g. express isn't offered everywhere)
  const methods = useMemo(() => quote.data?.methods ?? [], [quote.data?.methods])
  useEffect(() => {
    if (methods.length && !methods.some(m => m.value === method)) setMethod('standard')
  }, [methods, method])
  const pm = quote.data?.paymentMethods
  useEffect(() => {
    if (pm && payWith === 'card' && !pm.card && pm.bankTransfer) setPayWith('bank_transfer')
    if (pm && payWith === 'bank_transfer' && !pm.bankTransfer && pm.card) setPayWith('card')
  }, [pm, payWith])

  // Ad pixels: checkout started (once per visit to this page, after the cart has loaded)
  const [checkoutTracked, setCheckoutTracked] = useState(false)
  useEffect(() => {
    if (!hydrated || !lines.length || checkoutTracked) return
    setCheckoutTracked(true)
    track('InitiateCheckout', { items: lines.map(l => ({ id: l.productId, name: l.name, price: l.unitPrice, quantity: l.quantity })) })
  }, [hydrated, lines, checkoutTracked])

  const onSubmit = handleSubmit(
    values => {
      // Area is needed to price delivery wherever the state has listed areas (not for pickup)
      // Doorstep delivery needs a street; park delivery doesn't
      if (!isPark && method !== 'pickup' && values.line1.trim().length < 5) {
        form.setError('line1', { message: 'Enter the street address' }, { shouldFocus: true })
        setErrorCount(1)
        return
      }
      setErrorCount(0)
      setStockAlert(false)
      checkout.mutate(
        {
          items: lines.map(l => ({ variantId: l.variantId, quantity: l.quantity })),
          email: values.email,
          fullname: `${values.firstName} ${values.lastName}`.trim(),
          phone: values.phone,
          address: {
            line1: values.line1.trim() || undefined,
            line2: values.line2 || undefined,
            city: values.city,
            state: values.state,
            park: isPark ? values.park.trim() || undefined : undefined,
          },
          saveAddress: isAuthenticated && addressMode === 'new' && values.saveAddress,
          deliveryMethod: method,
          discountCode: promo || undefined,
          paymentMethod: payWith,
          marketingOptIn: values.marketingOptIn,
          tracking: getCheckoutTracking(),
        },
        {
          onSuccess: ({ data }) => {
            track('AddPaymentInfo', { items: lines.map(l => ({ id: l.productId, name: l.name, price: l.unitPrice, quantity: l.quantity })), value: data.total })
            setPaying(true)
            void openPaystack({
              accessCode: data.accessCode,
              authorizationUrl: data.authorizationUrl,
              onSuccess: reference => router.push(`/checkout/callback?reference=${encodeURIComponent(reference)}`),
              onCancel: () => {
                setPaying(false)
                notify.info('Payment cancelled. Your cart is saved; you can try again any time.')
              },
            })
          },
          onError: err => {
            if (err instanceof ApiError && err.status === 409) {
              const fresh = (err.details as { quote?: CartQuote } | undefined)?.quote
              if (fresh) reconcile(fresh.lines)
              setStockAlert(true)
              window.scrollTo({ top: 0, behavior: 'smooth' })
              return
            }
            if (err instanceof ApiError) {
              for (const issue of err.fieldIssues) {
                const field = issue.path.replace(/^address\./, '') as keyof CheckoutValues
                if (field in getValues()) form.setError(field, { message: issue.message })
              }
            }
            notify.error(err.message)
          },
        }
      )
    },
    errors => {
      setErrorCount(Object.keys(errors).length)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  )

  if (!hydrated) return <CheckoutSkeleton />
  if (lines.length === 0) {
    return <EmptyState icon={ShoppingBag} title="Nothing to check out yet" description="Your cart is empty. Add a piece or two, then come back here." action={{ label: 'Go shopping', href: '/shop' }} />
  }

  const q = quote.data
  const total = q ? q.total : undefined
  const busy = checkout.isPending || paying
  const e = formState.errors

  const summary = (
    <>
      <ul className="divide-y divide-border">
        {(q?.lines ?? []).map(l => (
          <li key={l.variantId} className="flex gap-3 py-3">
            <div className="relative w-14 shrink-0">
              <ProductImage src={l.imageUrl} alt={l.name} sizes="56px" className="rounded-sm" />
              <span className="absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-ink-900 text-[11px] text-white">{l.quantity}</span>
            </div>
            <div className="flex flex-1 justify-between gap-2 text-sm">
              <div>
                <p className="font-medium">{l.name}</p>
                <p className="text-muted-foreground">
                  {l.color} · {sizeText(l.size)}
                </p>
                {l.issue && <p className="text-error-700">{l.issue === 'quantity_reduced' ? 'Quantity reduced' : 'Unavailable'}</p>}
              </div>
              <p className="tabular-nums">{formatNaira(l.lineTotal)}</p>
            </div>
          </li>
        ))}
        {!q && <Skeleton className="my-3 h-14 w-full" />}
      </ul>
      <div className="mt-4">
        <PromoCode quote={q} loading={quote.isFetching} />
      </div>
      <OrderTotals className="mt-4" subtotal={q?.subtotal ?? 0} discount={q?.discount?.amount} discountCode={q?.discount?.code} delivery={state ? q?.delivery : undefined} total={total} />
      <p className="mt-3 text-xs text-muted-foreground">Prices include VAT. You won&apos;t be charged until you confirm payment.</p>
    </>
  )

  const payButton = (className?: string) => (
    <Button type="submit" form="checkout-form" size="lg" block className={className} disabled={!online || quote.isLoading} loading={busy} loadingText={paying ? 'Waiting for payment…' : 'Preparing payment…'}>
      <Lock /> Pay {total !== undefined ? formatNaira(total) : ''}
    </Button>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-32 md:pb-12 lg:px-8">
      {/* Mobile: collapsible summary so the total is always one tap away */}
      <details className="-mx-4 -mt-6 mb-4 border-b border-border bg-surface px-4 md:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm">
          <span className="flex items-center gap-2 underline underline-offset-4">
            <ShoppingBag className="size-4" aria-hidden /> Show order summary
          </span>
          <span className="font-medium tabular-nums">{total !== undefined ? formatNaira(total) : '…'}</span>
        </summary>
        <div className="pb-4">{summary}</div>
      </details>

      <CheckoutSteps current={2} />

      {errorCount > 0 && (
        <Alert tone="error" className="mt-6">
          Please fix {errorCount} field{errorCount === 1 ? '' : 's'} before paying. We&apos;ve kept everything else you entered.
        </Alert>
      )}
      {stockAlert && (
        <Alert tone="warning" title="Your cart was updated" className="mt-6">
          Some items sold out or have fewer left. We&apos;ve updated your cart. Review the summary and pay again.
        </Alert>
      )}
      {!online && (
        <Alert tone="warning" className="mt-6">
          You&apos;re offline. Reconnect to pay; your details will stay filled in.
        </Alert>
      )}

      <div className="mt-6 grid gap-10 md:grid-cols-[minmax(0,1fr)_380px]">
        <form id="checkout-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-10">
          <Step
            n={1}
            id="contact-title"
            title="Contact"
            action={
              !isAuthenticated && (
                <Link href="/auth/login?redirect=/checkout" className="text-sm underline underline-offset-4">
                  Log in
                </Link>
              )
            }
          >
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3 rounded-sm bg-surface p-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-gold-100 text-sm font-medium text-gold-800">{user.fullname.split(' ').map(w => w[0]).slice(0, 2).join('')}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">Signed in as {user.fullname}</span>
                  <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
                </span>
                <button type="button" onClick={() => logout.mutate()} className="min-h-11 text-xs underline underline-offset-4">
                  Not you?
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label="Email" type="email" autoComplete="email" inputMode="email" hint="For your receipt and order updates" error={e.email?.message} {...register('email')} />
                <InputField label="Phone number" type="tel" autoComplete="tel" inputMode="tel" placeholder="0803 412 7781" hint={phoneHint} error={e.phone?.message} {...register('phone')} />
              </div>
            )}
            <Checkbox label="Email me about new drops and offers" {...register('marketingOptIn')} />
          </Step>

          <Step
            n={2}
            id="address-title"
            title="Delivery address"
            action={
              isAuthenticated &&
              addresses &&
              addresses.length > 0 &&
              addressMode === 'saved' && (
                <button type="button" onClick={() => setAddressMode('new')} className="min-h-11 text-sm underline underline-offset-4">
                  Add new
                </button>
              )
            }
          >
            {isAuthenticated && addresses && addresses.length > 0 && addressMode === 'saved' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map(a => (
                  <RadioCard
                    key={a.id}
                    name="addr"
                    checked={savedAddressId === a.id}
                    onChange={() => setSavedAddressId(a.id)}
                    title={a.label}
                    right={
                      <Link href="/account/addresses" className="text-xs underline underline-offset-4">
                        Edit
                      </Link>
                    }
                    body={
                      <>
                        {a.isDefault && <span className="mr-1 rounded-sm bg-ink-100 px-1.5 py-0.5 text-[10px] font-medium tracking-wider text-ink-700 uppercase">Default</span>}
                        <span className="block">{a.fullname}</span>
                        <span className="block">
                          {a.line1}, {a.city}, {a.state} · {a.phone}
                        </span>
                      </>
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {isAuthenticated && addresses && addresses.length > 0 && (
                  <button type="button" onClick={() => setAddressMode('saved')} className="self-start text-sm underline underline-offset-4">
                    Use a saved address
                  </button>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <InputField label="First name" autoComplete="given-name" error={e.firstName?.message} {...register('firstName')} />
                  <InputField label="Last name" autoComplete="family-name" error={e.lastName?.message} {...register('lastName')} />
                </div>
                {isAuthenticated && <InputField label="Phone number" type="tel" autoComplete="tel" inputMode="tel" placeholder="0803 412 7781" hint={phoneHint} error={e.phone?.message} {...register('phone')} />}
                {/* State first: it decides doorstep (street needed) or park delivery (street optional) */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="State" autoComplete="address-level1" placeholder="Select a state" options={NIGERIAN_STATES} error={e.state?.message} hint={!state ? 'Choose your state to see delivery options' : undefined} {...register('state')} />
                  <div>
                    <InputField
                      label={isPark ? 'Town / city' : 'Area'}
                      autoComplete="address-level2"
                      placeholder={isPark ? 'Benin City' : 'Lekki'}
                      list={zone?.areas.length ? 'delivery-places' : undefined}
                      error={e.city?.message}
                      {...register('city')}
                    />
                    {/* Suggestions from FBI's price list; any other town is fine too */}
                    {zone && zone.areas.length > 0 && (
                      <datalist id="delivery-places">
                        {zone.areas.map(a => (
                          <option key={a.name} value={a.name} />
                        ))}
                      </datalist>
                    )}
                  </div>
                </div>
                {zone && previewFee !== null && town.trim().length >= 2 && (
                  <p className="-mt-2 text-sm text-muted-foreground" aria-live="polite">
                    Delivery to <span className="font-medium text-ink-900">{matched ? matched.name : `${town.trim()}, ${state}`}</span>: {formatNaira(previewFee)}
                    {!matched && ` (${zone.zoneName} rate)`}
                  </p>
                )}
                {isPark && (
                  <>
                    <p className="rounded-sm bg-gold-50 p-3 text-sm">
                      <strong>Park delivery:</strong> we send your order to the motor park in your town and text you the waybill and driver&apos;s number. Collect it with your phone number.
                    </p>
                    <InputField label="Preferred park" optional placeholder="Iwo Road park, Ibadan" hint="Leave empty and we'll use the main park in your town" error={e.park?.message} {...register('park')} />
                  </>
                )}
                <InputField
                  label="Street address"
                  optional={isPark}
                  autoComplete="address-line1"
                  placeholder={isPark ? 'Only if you want it on the waybill' : '14B Admiralty Way, Lekki Phase 1'}
                  error={e.line1?.message}
                  {...register('line1')}
                />
                {!isPark && <InputField label="Apartment, landmark" optional autoComplete="address-line2" placeholder="Opposite Mega Plaza, gate 2" {...register('line2')} />}
                {isAuthenticated && <Checkbox label="Save this address to my account" {...register('saveAddress')} />}
              </div>
            )}
          </Step>

          <Step n={3} id="method-title" title="Delivery method">
            {!state ? (
              <p className="rounded-sm bg-surface p-4 text-sm text-muted-foreground">Choose your state above to see delivery options.</p>
            ) : quote.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : !zone && zones ? (
              <Alert tone="warning">We don&apos;t deliver to {state} yet. Message us on WhatsApp and we&apos;ll sort it out.</Alert>
            ) : q?.needsArea && methods.every(m => m.value === 'pickup') ? (
              <>
                <p className="rounded-sm bg-surface p-4 text-sm text-muted-foreground">Enter one of the towns we deliver to above to see the delivery fee.</p>
                {methods.length > 0 && <p className="text-sm text-muted-foreground">Or pick up in store at no cost:</p>}
                {methods.map(m => (
                  <RadioCard key={m.value} name="method" checked={method === m.value} onChange={() => setMethod(m.value)} title={m.label} body={`${m.location} · ${m.eta}`} right="Free" />
                ))}
              </>
            ) : methods.length === 0 ? (
              <Alert tone="warning">We don&apos;t deliver to {state} yet. Message us on WhatsApp and we&apos;ll sort it out.</Alert>
            ) : (
              <div className="flex flex-col gap-3" role="radiogroup" aria-label="Delivery method">
                {methods.map(m => (
                  <RadioCard
                    key={m.value}
                    name="method"
                    checked={method === m.value}
                    onChange={() => setMethod(m.value)}
                    title={m.value === 'express' ? 'Express same-day' : m.value === 'standard' ? (m.type === 'park' ? 'Park delivery' : 'Standard delivery') : m.label}
                    body={m.value === 'pickup' ? `${m.location} · ${m.eta}` : m.type === 'park' ? `${m.eta} · collect at the motor park` : m.eta}
                    right={m.fee === 0 ? 'Free' : formatNaira(m.fee)}
                  />
                ))}
              </div>
            )}
          </Step>

          <Step n={4} id="payment-title" title="Payment">
            <div className="flex flex-col gap-3" role="radiogroup" aria-label="Payment method">
              {(!pm || pm.card) && (
                <RadioCard name="pay" checked={payWith === 'card'} onChange={() => setPayWith('card')} title="Pay with card" body="Visa, Mastercard or Verve — secured by Paystack">
                  <PaymentBadges className="mt-2" />
                </RadioCard>
              )}
              {(!pm || pm.bankTransfer) && (
                <RadioCard name="pay" checked={payWith === 'bank_transfer'} onChange={() => setPayWith('bank_transfer')} title="Pay with bank transfer" body="Transfer to a one-time account number — confirms in about a minute" />
              )}
            </div>
            {payButton('max-md:hidden')}
            <p className="text-xs text-muted-foreground">
              By paying you agree to our Terms of Sale and Privacy Policy. Payments are processed securely by Paystack; we never store your card number.
            </p>
          </Step>
        </form>

        <aside aria-label="Order summary" className="hidden md:sticky md:top-24 md:block md:self-start">
          <div className="rounded-sm border border-border bg-surface p-6">
            <h2 className="text-xl">Order summary</h2>
            <div className="mt-2">{summary}</div>
          </div>
        </aside>
      </div>

      {/* Mobile sticky pay bar — primary action in thumb reach */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface px-4 pt-3 md:hidden">
        {payButton('mb-1')}
        <p className="mb-2 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
          <Lock className="size-3" aria-hidden /> Secured by Paystack
        </p>
      </div>
    </div>
  )
}

function CheckoutSkeleton() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 md:grid-cols-[1fr_380px] lg:px-8" aria-busy>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-48" />
        {[1, 2, 3, 4, 5].map(i => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  )
}
