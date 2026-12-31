'use client'

import { AlertTriangle, Archive, ArchiveRestore, ArrowLeft, ArrowRight, Copy, Eye, ImagePlus, Minus, Plus, Upload, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox, InputField, SelectField, TextareaField } from '@/components/ui/field'
import type { ProductInput } from '@/features/admin/api'
import { useAdminCategories, useProductActions, useProductImages, useSaveProduct, usePromo } from '@/features/admin/use-admin'
import { OCCASIONS, type ProductDetail } from '@/features/products/types'
import { ApiError } from '@/lib/api'
import { COLOUR_HEX } from '@/lib/colours'
import { cloudinaryLoader } from '@/lib/image'
import { notify } from '@/lib/notify'
import { convertSize, detectSystem, FREE_SIZE, isPairedSize, LETTER_SIZES, NUMBER_SIZES, PAIRED_SIZES, sortSizes, type ProductSizeSystem } from '@/lib/sizes'
import { cn, formatDate } from '@/lib/utils'
import { Card, ChipsInput, ConfirmDialog, PageHeader, SaveBar, Switch } from '../../_components/ui'


interface Colour { name: string; hex: string }
interface Row { id?: string; size: string; color: string; sku: string; stock: number }
interface State {
  /** UK numbers (default), XS–XXL letters, or Free size (one size for everyone). */
  sizeSystem: ProductSizeSystem
  /** Free size only: "Fits UK fitFrom–fitTo" ('' = not set) */
  fitFrom: string
  fitTo: string
  name: string
  description: string
  detailsText: string
  categoryId: string
  price: string
  /** Optional promo price ('' = none) */
  promoPrice: string
  costPrice: string
  isActive: boolean
  isFeatured: boolean
  schedule: boolean
  publishAt: string
  tags: string[]
  occasions: string[]
  collections: string[]
  trackQuantity: boolean
  continueSelling: boolean
  lowStockThreshold: string
  sizes: string[]
  colours: Colour[]
  rows: Row[]
}

const toLocalInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 60 * 60 * 1000).toISOString().slice(0, 16) : '')
const fromLocalInput = (v: string) => (v ? new Date(`${v}:00+01:00`).toISOString() : null) // Lagos time

const initialState = (p?: ProductDetail): State => {
  const colours: Colour[] = []
  p?.variants.forEach(v => !colours.some(c => c.name === v.color) && colours.push({ name: v.color, hex: v.colorHex }))
  return {
    name: p?.name ?? '',
    description: p?.description ?? '',
    detailsText: p?.details.join('\n') ?? '',
    categoryId: p?.categoryId ?? '',
    // The NORMAL price, not what's showing now (that's the promo price while promo prices are on)
    price: p ? String(p.regularPrice ?? p.price) : '',
    promoPrice: p?.promoPrice ? String(p.promoPrice) : '',
    costPrice: p?.costPrice ? String(p.costPrice) : '',
    isActive: p?.isActive ?? true,
    isFeatured: p?.isFeatured ?? false,
    schedule: Boolean(p?.publishAt),
    publishAt: toLocalInput(p?.publishAt ?? null),
    tags: p?.tags ?? [],
    occasions: p?.occasions ?? [],
    collections: p?.collections ?? [],
    trackQuantity: p?.trackQuantity ?? true,
    continueSelling: p?.continueSelling ?? false,
    lowStockThreshold: String(p?.lowStockThreshold ?? 3),
    sizeSystem: p ? detectSystem(p.variants.map(v => v.size)) : 'number',
    fitFrom: p?.fitFrom ? String(p.fitFrom) : '',
    fitTo: p?.fitTo ? String(p.fitTo) : '',
    sizes: p ? sortSizes([...new Set(p.variants.map(v => v.size))]) : ['8', '10', '12', '14'],
    colours: colours.length ? colours : [{ name: 'Black', hex: '#16130F' }],
    rows: p?.variants.map(v => ({ id: v.id, size: v.size, color: v.color, sku: v.sku, stock: v.stock })) ?? [],
  }
}

/** FBI-<NAME>-<COLOUR>-<SIZE>, e.g. FBI-ADAEZE-SAN-M. Editable per row. */
const autoSku = (name: string, colour: string, size: string) => {
  const base = name.replace(/[^a-z0-9 ]/gi, '').trim().split(/\s+/)[0]?.slice(0, 8).toUpperCase() || 'ITEM'
  return `FBI-${base}-${colour.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase()}-${size === FREE_SIZE ? 'FS' : size.replace('/', '-')}`
}

/** Rebuilds the size × colour matrix, keeping existing rows (ids, SKUs, stock). */
const buildRows = (s: State): Row[] =>
  s.colours.flatMap(c =>
    sortSizes(s.sizes).map(size => s.rows.find(r => r.color === c.name && r.size === size) ?? { size, color: c.name, sku: autoSku(s.name, c.name, size), stock: 0 })
  )

type Errors = Partial<Record<string, string>>

const validate = (s: State): Errors => {
  const e: Errors = {}
  if (s.name.trim().length < 2) e.name = 'Enter a product title'
  if (s.description.trim().length < 10) e.description = 'Add a short description (10+ characters)'
  if (!s.categoryId) e.categoryId = 'Choose a category'
  const price = Number(s.price)
  if (!price || price < 100) e.price = 'Price must be at least ₦100'
  if (s.promoPrice && Number(s.promoPrice) >= price) e.promoPrice = 'Must be lower than the normal price'
  if (s.schedule && !s.publishAt) e.publishAt = 'Pick a date and time'
  if (!s.sizes.length) e.sizes = 'Pick at least one size'
  if (s.sizeSystem === 'free' && Boolean(s.fitFrom) !== Boolean(s.fitTo)) e.fitTo = 'Pick both sizes, or leave both empty'
  else if (s.sizeSystem === 'free' && s.fitFrom && Number(s.fitTo) < Number(s.fitFrom)) e.fitTo = 'Must be the same or bigger than the first size'
  if (!s.colours.length) e.colours = 'Add at least one colour'
  const skus = s.rows.map(r => r.sku.trim())
  s.rows.forEach((r, i) => {
    if (r.sku.trim().length < 3) e[`variants.${i}.sku`] = 'SKU needed'
    else if (skus.indexOf(r.sku.trim()) !== i) e[`variants.${i}.sku`] = 'Duplicate SKU'
  })
  return e
}

/** A02 — Product editor (create + edit). */
export function ProductForm({ product }: { product?: ProductDetail }) {
  const router = useRouter()
  const save = useSaveProduct()
  const actions = useProductActions()
  const { data: categories } = useAdminCategories()
  const initial = useMemo(() => initialState(product), [product])
  const { data: promo } = usePromo()
  const [s, setS] = useState<State>(() => ({ ...initial, rows: product ? initial.rows : buildRows(initial) }))
  const [errors, setErrors] = useState<Errors>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmHide, setConfirmHide] = useState(false)
  const dirty = JSON.stringify(s) !== JSON.stringify({ ...initial, rows: product ? initial.rows : buildRows(initial) })

  const set = <K extends keyof State>(key: K, value: State[K]) =>
    setS(prev => {
      const next = { ...prev, [key]: value }
      return key === 'sizes' || key === 'colours' ? { ...next, rows: buildRows(next) } : next
    })
  /**
   * Switch UK numbers ↔ letters ↔ Free size.
   * Numbers ↔ letters relabels each variant (10 → M), keeping stock and history.
   * To Free size: each colour's sizes become one "Free size" line, stock added together
   *   (the first variant's id is kept, so its stock history stays).
   * From Free size: that line becomes the first chosen size, keeping id and stock.
   * Nothing is saved until Save, so Discard undoes it.
   */
  const switchSizeSystem = (to: ProductSizeSystem) => {
    if (to === 'free' && s.sizeSystem !== 'free' && new Set(s.rows.map(r => r.size)).size > 1 && s.rows.some(r => r.stock > 0)) {
      notify.info('Sizes combined into one “Free size” line per colour, with stock added together. Press Discard to undo.')
    }
    setS(prev => {
      if (prev.sizeSystem === to) return prev
      if (to === 'free') {
        const rows = prev.colours.map(c => {
          const mine = prev.rows.filter(r => r.color === c.name)
          return { id: mine[0]?.id, size: FREE_SIZE, color: c.name, sku: autoSku(prev.name, c.name, FREE_SIZE), stock: mine.reduce((t, r) => t + r.stock, 0) }
        })
        return { ...prev, sizeSystem: 'free', sizes: [FREE_SIZE], rows }
      }
      if (prev.sizeSystem === 'free') {
        const sizes = to === 'number' ? ['8', '10', '12', '14'] : ['S', 'M', 'L', 'XL']
        const next = { ...prev, sizeSystem: to, sizes, rows: [] as Row[] }
        const rows = buildRows(next).map(row => {
          const old = row.size === sizes[0] ? prev.rows.find(r => r.color === row.color) : undefined
          return old ? { ...row, id: old.id, stock: old.stock } : row
        })
        return { ...next, rows }
      }
      const map = (size: string) => convertSize(size, to) ?? size
      const rows = prev.rows.map(r => ({ ...r, size: map(r.size), sku: r.sku.endsWith(`-${r.size}`) ? `${r.sku.slice(0, -r.size.length)}${map(r.size)}` : r.sku }))
      return { ...prev, sizeSystem: to, sizes: sortSizes([...new Set(prev.sizes.map(map))]), rows }
    })
  }
  const sizeChoices = s.sizeSystem === 'free' ? [] : sortSizes([...new Set([...(s.sizeSystem === 'number' ? NUMBER_SIZES : LETTER_SIZES), ...s.sizes.filter(x => !isPairedSize(x))])])
  /** UK numbers only: double sizes like 8/10, mixable with single sizes (8/10, 12/14, 16) */
  const pairedChoices = s.sizeSystem === 'number' ? sortSizes([...new Set([...PAIRED_SIZES, ...s.sizes.filter(isPairedSize)])]) : []
  const sizeButton = (sz: string) => {
    const on = s.sizes.includes(sz)
    return (
      <button key={sz} type="button" aria-pressed={on} onClick={() => set('sizes', on ? s.sizes.filter(x => x !== sz) : [...s.sizes, sz])} className={cn('min-h-11 min-w-12 rounded-sm border px-3 text-sm', on ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300 hover:border-ink-700')}>
        {sz}
      </button>
    )
  }
  const setRow = (i: number, patch: Partial<Row>) => setS(prev => ({ ...prev, rows: prev.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) }))

  const parent = categories?.find(c => c.id === categories.find(x => x.id === s.categoryId)?.parentId)
  const price = Number(s.price) || 0
  const cost = Number(s.costPrice) || 0
  const margin = price && cost ? Math.round(((price - cost) / price) * 1000) / 10 : null

  const submit = () => {
    const e = validate(s)
    setErrors(e)
    if (Object.keys(e).length) {
      setSaveError('Fix the highlighted fields — your other edits are kept.')
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const hexOf = (name: string) => s.colours.find(c => c.name === name)?.hex ?? '#16130F'
    const body: ProductInput = {
      name: s.name.trim(),
      description: s.description.trim(),
      details: s.detailsText.split('\n').map(l => l.trim()).filter(Boolean),
      categoryId: s.categoryId,
      price,
      promoPrice: s.promoPrice ? Number(s.promoPrice) : null,
      costPrice: s.costPrice ? cost : null,
      isActive: s.isActive,
      isFeatured: s.isFeatured,
      publishAt: s.schedule ? fromLocalInput(s.publishAt) : null,
      tags: s.tags.map(t => t.toLowerCase()),
      occasions: s.occasions,
      collections: s.collections,
      trackQuantity: s.trackQuantity,
      continueSelling: s.continueSelling,
      lowStockThreshold: Number(s.lowStockThreshold) || 0,
      fitFrom: s.sizeSystem === 'free' && s.fitFrom ? Number(s.fitFrom) : null,
      fitTo: s.sizeSystem === 'free' && s.fitTo ? Number(s.fitTo) : null,
      variants: s.rows.map(r => ({ id: r.id, size: r.size, color: r.color, colorHex: hexOf(r.color), sku: r.sku.trim(), stock: Math.max(0, r.stock) })),
    }
    save.mutate(
      { id: product?.id, body },
      {
        onSuccess: ({ data, message }) => {
          notify.success(message)
          setSaveError(null)
          if (!product) router.replace(`/admin/products/${data.id}#media`) // lands on the photos section, ready to upload
        },
        onError: err => {
          const issues = err instanceof ApiError ? err.fieldIssues : []
          setErrors(Object.fromEntries(issues.map(i => [i.path, i.message])))
          const sku = issues.find(i => i.path.startsWith('variants.'))
          const row = sku ? s.rows[Number(sku.path.split('.')[1])] : undefined
          setSaveError(row ? `Couldn't save: SKU ${row.sku} is already used by another variant. Change it and try again — your other edits are kept.` : `Couldn't save: ${err.message}`)
        },
      }
    )
  }

  const categoryOptions = (categories ?? [])
    .filter(c => c.parentId)
    .map(c => ({ value: c.id, label: `${categories?.find(p => p.id === c.parentId)?.name ?? ''} › ${c.name}` }))

  return (
    <div className="mx-auto max-w-[1280px] pb-24 lg:pb-0">
      <SaveBar dirty={dirty} saving={save.isPending} onDiscard={() => { setS({ ...initial, rows: product ? initial.rows : buildRows(initial) }); setErrors({}); setSaveError(null) }} onSave={submit} saveLabel={product ? 'Save changes' : 'Create product'} error={saveError} />

      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        <Link href="/admin/products" className="min-h-11 content-center hover:text-foreground">Products</Link>
        {parent && <span>/ {parent.name}</span>}
        <span className="text-foreground">/ {product?.name ?? 'New product'}</span>
      </nav>
      <PageHeader
        title={product?.name ?? 'New product'}
        subtitle={product ? `Last edited${product.updatedByName ? ` by ${product.updatedByName}` : ''} · ${formatDate(product.updatedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Fill in the details, save, then add photos.'}
        actions={
          product && (
            <>
              <Link href={`/products/${product.slug}`} target="_blank" className={buttonVariants({ variant: 'outline' })}>
                <Eye /> Preview
              </Link>
              <Button variant="ghost" loading={actions.duplicate.isPending} onClick={() => actions.duplicate.mutate(product.id, { onSuccess: ({ data }) => router.push(`/admin/products/${(data as { id: string }).id}`) })}>
                <Copy /> Duplicate
              </Button>
              {product.archivedAt ? (
                <Button variant="outline" loading={actions.bulk.isPending} onClick={() => actions.bulk.mutate({ action: 'restore', ids: [product.id] })}>
                  <ArchiveRestore /> Restore
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => setConfirmHide(true)}>
                  <Archive /> Archive
                </Button>
              )}
            </>
          )
        }
      />

      {product?.archivedAt && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm bg-ink-100 p-3 text-sm">
          <span>
            <strong>Archived</strong> {formatDate(product.archivedAt, { day: 'numeric', month: 'short', year: 'numeric' })}. It&apos;s off the store; restore it to edit and relaunch.
          </span>
        </div>
      )}

      {saveError && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-sm bg-error-50 p-3 text-sm text-error-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {saveError}
        </div>
      )}

      <form onSubmit={e => { e.preventDefault(); submit() }} noValidate className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card title="Details">
            <div className="space-y-4">
              <InputField label="Product title" value={s.name} onChange={e => set('name', e.target.value)} error={errors.name} placeholder="Adaeze Linen Wrap Dress" />
              <TextareaField label="Description" rows={5} maxLength={1000} value={s.description} onChange={e => set('description', e.target.value)} error={errors.description} hint={`${s.description.length} / 1000`} />
              <TextareaField label="Fabric & care (one per line)" optional rows={3} value={s.detailsText} onChange={e => set('detailsText', e.target.value)} placeholder={'100% linen\nHand wash cold'} />
            </div>
          </Card>

          {product ? <Media product={product} /> : (
            <Card title="Media">
              <div className="flex flex-col items-center rounded-sm border border-dashed border-ink-300 py-10 text-center text-sm text-muted-foreground">
                <ImagePlus className="mb-2 size-6" aria-hidden /> Tap “Create product” at the bottom first. You will come straight back here to add photos.
              </div>
            </Card>
          )}

          <Card title="Pricing">
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField label="Normal price (₦)" inputMode="numeric" value={s.price} onChange={e => set('price', e.target.value.replace(/\D/g, ''))} error={errors.price} />
              <InputField
                label="Promo price (₦)"
                optional
                inputMode="numeric"
                value={s.promoPrice}
                onChange={e => set('promoPrice', e.target.value.replace(/\D/g, ''))}
                error={errors.promoPrice}
                hint={promo ? (promo.active ? 'Promo prices are ON: shoppers see this, with the normal price crossed out' : 'Promo prices are OFF: kept for when you turn them on (Products page)') : 'Shown while Promo prices is on (top of the Products page)'}
              />
              <InputField label="Cost per item (₦)" optional inputMode="numeric" value={s.costPrice} onChange={e => set('costPrice', e.target.value.replace(/\D/g, ''))} hint="Customers won't see this" />
              <InputField label="Margin" value={margin === null ? '—' : `${margin}%`} readOnly disabled />
            </div>
          </Card>

          <Card title="Variants">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Sizes</legend>
              <div className="mb-3">
                <div role="radiogroup" aria-label="Size system" className="inline-flex rounded-sm border border-ink-300 p-0.5 text-sm">
                  {([['number', 'UK numbers'], ['letter', 'Letters (S/M/L)'], ['free', 'Free size']] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={s.sizeSystem === value}
                      onClick={() => switchSizeSystem(value)}
                      className={cn('min-h-11 rounded-[2px] px-3', s.sizeSystem === value ? 'bg-ink-900 text-white' : 'hover:bg-ink-100')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {s.sizeSystem === 'free' ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">One size for everyone. Each colour gets a single stock line, and shoppers see a “Free size” badge instead of a size picker.</p>
                  <fieldset>
                    <legend className="mb-1 text-sm font-medium">
                      Fits UK <span className="font-normal text-muted-foreground">(optional)</span>
                    </legend>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <select aria-label="Fits from UK size" value={s.fitFrom} onChange={e => set('fitFrom', e.target.value)} className="h-11 rounded-sm border border-ink-300 bg-surface px-3">
                        <option value="">–</option>
                        {NUMBER_SIZES.map(n => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                      <span>to</span>
                      <select
                        aria-label="Fits up to UK size"
                        value={s.fitTo}
                        onChange={e => set('fitTo', e.target.value)}
                        aria-invalid={Boolean(errors.fitTo) || undefined}
                        className={cn('h-11 rounded-sm border bg-surface px-3', errors.fitTo ? 'border-error-700' : 'border-ink-300')}
                      >
                        <option value="">–</option>
                        {NUMBER_SIZES.map(n => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Shown under the badge, e.g. “Fits UK 8–16”. Helps shoppers know it will fit.</p>
                    {errors.fitTo && <p className="mt-1 text-sm text-error-700">{errors.fitTo}</p>}
                  </fieldset>
                </div>
              ) : (
              <div className="space-y-3">
                <div>
                  {s.sizeSystem === 'number' && <p className="mb-1.5 text-xs font-medium text-muted-foreground">Single sizes</p>}
                  <div className="flex flex-wrap gap-2">{sizeChoices.map(sizeButton)}</div>
                </div>
                {s.sizeSystem === 'number' && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">Double sizes (one piece fits both)</p>
                    <div className="flex flex-wrap gap-2">{pairedChoices.map(sizeButton)}</div>
                    <p className="mt-1.5 text-xs text-muted-foreground">Mix them freely, e.g. 8/10, 12/14 and 16.</p>
                  </div>
                )}
              </div>
              )}
              {s.sizeSystem !== 'free' && <p className="mt-2 text-xs text-muted-foreground">Shoppers can view UK sizes as letters (and the other way round) on the product page. What they buy is always the size you set here.</p>}
              {errors.sizes && <p className="mt-2 text-sm text-error-700">{errors.sizes}</p>}
            </fieldset>
            <ColourPicker colours={s.colours} onChange={c => set('colours', c)} error={errors.colours} />

            <ul className="mt-5 divide-y divide-border rounded-sm border border-border">
              {s.rows.map((r, i) => (
                <li key={`${r.color}-${r.size}`} className="grid grid-cols-[1fr_auto] items-center gap-3 p-3 sm:grid-cols-[140px_1fr_auto]">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className="size-3 rounded-full border border-border" style={{ background: s.colours.find(c => c.name === r.color)?.hex }} aria-hidden />
                    {r.color} / {r.size}
                  </p>
                  <label className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                    <span className="sr-only">SKU for {r.color} {r.size}</span>
                    <input value={r.sku} onChange={e => setRow(i, { sku: e.target.value.toUpperCase() })} aria-invalid={Boolean(errors[`variants.${i}.sku`]) || undefined} className={cn('h-11 w-full rounded-sm border bg-surface px-3 text-sm', errors[`variants.${i}.sku`] ? 'border-error-700' : 'border-ink-300')} />
                    {errors[`variants.${i}.sku`] && <span className="text-xs text-error-700">{errors[`variants.${i}.sku`]}</span>}
                  </label>
                  <Stepper value={r.stock} onChange={v => setRow(i, { stock: v })} label={`Stock for ${r.color} ${r.size}`} disabled={!s.trackQuantity} />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">{s.rows.length} variant{s.rows.length === 1 ? '' : 's'} · {s.rows.reduce((t, r) => t + r.stock, 0)} in stock. For deliveries and counts, use Inventory — it keeps a history.</p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Status">
            <Switch label="Visible on the store" description={s.isActive ? 'Active' : 'Draft — only the team can see it'} checked={s.isActive} onChange={v => set('isActive', v)} />
            <Switch label="Feature on homepage" checked={s.isFeatured} onChange={v => set('isFeatured', v)} />
            <Switch label="Schedule publish" description="Goes live at this time (Lagos)" checked={s.schedule} onChange={v => set('schedule', v)} />
            {s.schedule && <InputField label="Publish at" type="datetime-local" value={s.publishAt} onChange={e => set('publishAt', e.target.value)} error={errors.publishAt} containerClassName="mt-2" />}
          </Card>

          <Card title="Organisation">
            <div className="space-y-4">
              <SelectField label="Category" placeholder="Choose" options={categoryOptions} value={s.categoryId} onChange={e => set('categoryId', e.target.value)} error={errors.categoryId} />
              <fieldset>
                <legend className="mb-1 text-sm font-medium">Occasions</legend>
                {OCCASIONS.map(o => (
                  <Checkbox key={o} label={o} checked={s.occasions.includes(o)} onChange={e => set('occasions', e.target.checked ? [...s.occasions, o] : s.occasions.filter(x => x !== o))} />
                ))}
              </fieldset>
              <ChipsInput label="Collections" value={s.collections} onChange={v => set('collections', v)} placeholder="The Lagos Edit" suggestions={['The Lagos Edit', 'Linen season', 'Owambe edit']} />
              <ChipsInput label="Tags" value={s.tags} onChange={v => set('tags', v)} placeholder="linen, wrap, midi" hint="Help search find this item" />
            </div>
          </Card>

          <Card title="Inventory">
            <Switch label="Track quantity" checked={s.trackQuantity} onChange={v => set('trackQuantity', v)} />
            <InputField label="Low-stock alert at" inputMode="numeric" value={s.lowStockThreshold} onChange={e => set('lowStockThreshold', e.target.value.replace(/\D/g, ''))} containerClassName="mt-2" hint="Per size & colour" />
            <Checkbox className="mt-2" label="Continue selling when out of stock" checked={s.continueSelling} onChange={e => set('continueSelling', e.target.checked)} />
          </Card>
        </div>
      </form>

      {product && (
        <ConfirmDialog
          open={confirmHide}
          onOpenChange={setConfirmHide}
          title="Archive this product?"
          body="It comes off the store and moves to the Archived tab. Orders, reviews and stock history are kept, and you can restore it any time. To just hide it for now, switch off “Visible on the store” instead."
          confirmLabel="Archive product"
          destructive
          loading={actions.archive.isPending}
          onConfirm={() => actions.archive.mutate(product.id, { onSuccess: () => router.replace('/admin/products') })}
        />
      )}
    </div>
  )
}

function Stepper({ value, onChange, label, disabled }: { value: number; onChange: (v: number) => void; label: string; disabled?: boolean }) {
  return (
    <div className="flex items-center rounded-sm border border-ink-300" role="group" aria-label={label}>
      <button type="button" disabled={disabled || value <= 0} onClick={() => onChange(value - 1)} className="flex size-11 items-center justify-center disabled:opacity-30" aria-label="Decrease">
        <Minus className="size-4" />
      </button>
      <input inputMode="numeric" disabled={disabled} value={value} onChange={e => onChange(Number(e.target.value.replace(/\D/g, '')) || 0)} className="h-11 w-12 bg-transparent text-center text-sm" aria-label={label} />
      <button type="button" disabled={disabled} onClick={() => onChange(value + 1)} className="flex size-11 items-center justify-center disabled:opacity-30" aria-label="Increase">
        <Plus className="size-4" />
      </button>
    </div>
  )
}

function ColourPicker({ colours, onChange, error }: { colours: Colour[]; onChange: (c: Colour[]) => void; error?: string }) {
  const [name, setName] = useState('')
  const [hex, setHex] = useState('#16130F')
  const add = () => {
    const n = name.trim().replace(/\b\w/g, m => m.toUpperCase())
    if (!n || colours.some(c => c.name.toLowerCase() === n.toLowerCase())) return
    onChange([...colours, { name: n, hex }])
    setName('')
  }
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 text-sm font-medium">Colours</legend>
      <div className="flex flex-wrap gap-2">
        {colours.map(c => (
          <span key={c.name} className="inline-flex items-center gap-2 rounded-full bg-ink-100 py-1 pr-1 pl-2 text-sm">
            <label className="relative size-4 cursor-pointer overflow-hidden rounded-full border border-border" style={{ background: c.hex }}>
              <span className="sr-only">Change {c.name} colour</span>
              <input type="color" value={c.hex} onChange={e => onChange(colours.map(x => (x.name === c.name ? { ...x, hex: e.target.value.toUpperCase() } : x)))} className="absolute inset-0 opacity-0" />
            </label>
            {c.name}
            <button type="button" onClick={() => onChange(colours.filter(x => x.name !== c.name))} className="flex size-7 items-center justify-center rounded-full hover:bg-ink-200" aria-label={`Remove ${c.name}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <label className="flex-1">
          <span className="sr-only">New colour name</span>
          <input
            value={name}
            onChange={e => {
              setName(e.target.value)
              const known = COLOUR_HEX[e.target.value.trim().toLowerCase()]
              if (known) setHex(known)
            }}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), add())}
            placeholder="Add colour, e.g. Sand"
            className="h-11 w-full rounded-sm border border-ink-300 bg-surface px-3 text-sm"
          />
        </label>
        <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-sm border border-ink-300" style={{ background: hex }}>
          <span className="sr-only">Pick colour</span>
          <input type="color" value={hex} onChange={e => setHex(e.target.value.toUpperCase())} className="absolute inset-0 opacity-0" />
        </label>
        <Button variant="outline" onClick={add} disabled={!name.trim()}>
          Add
        </Button>
      </div>
      {error && <p className="mt-2 text-sm text-error-700">{error}</p>}
    </fieldset>
  )
}

/** Upload (multi), delete and reorder photos. First photo = cover. Cloudinary crops to 4:5. */
function Media({ product }: { product: ProductDetail }) {
  const { upload, remove, reorder } = useProductImages(product.id)
  const fileRef = useRef<HTMLInputElement>(null)
  const ids = product.images.map(i => i.id)
  const move = (i: number, dir: -1 | 1) => {
    const next = ids.slice()
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    reorder.mutate(next, { onError: err => notify.error(err.message) })
  }
  const pick = (files: File[]) => {
    if (!files.length) return
    // Big phone photos are fine: they're shrunk before upload (lib/image-prep.ts)
    if (files.some(f => f.size > 25 * 1024 * 1024)) return notify.error('Each photo must be 25MB or smaller')
    upload.mutate(files, { onSuccess: ({ message }) => notify.success(message), onError: err => notify.error(err.message) })
  }
  return (
    <Card title="Media" className="scroll-mt-24" id="media">
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {product.images.map((img, i) => (
          <li key={img.id} className="group relative">
            <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-image">
              <Image src={img.url} alt={img.alt} fill sizes="160px" loader={cloudinaryLoader} className="object-cover" />
              {i === 0 && <span className="absolute top-1 left-1 rounded-sm bg-ink-900 px-1.5 text-[11px] text-white">Cover</span>}
            </div>
            <div className="mt-1 flex justify-between">
              <button type="button" className="flex size-11 items-center justify-center disabled:opacity-30" disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)} aria-label="Move earlier">
                <ArrowLeft className="size-4" />
              </button>
              <button type="button" className="flex size-11 items-center justify-center text-error-700" disabled={remove.isPending} onClick={() => remove.mutate(img.id, { onError: err => notify.error(err.message) })} aria-label="Delete photo">
                <X className="size-4" />
              </button>
              <button type="button" className="flex size-11 items-center justify-center disabled:opacity-30" disabled={i === ids.length - 1 || reorder.isPending} onClick={() => move(i, 1)} aria-label="Move later">
                <ArrowRight className="size-4" />
              </button>
            </div>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault()
              pick(Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/')))
            }}
            disabled={upload.isPending}
            className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-ink-300 text-sm text-muted-foreground hover:border-ink-700"
          >
            <Upload className={cn('size-5', upload.isPending && 'animate-pulse')} aria-hidden />
            {upload.isPending ? 'Uploading…' : 'Add'}
          </button>
        </li>
      </ul>
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Upload product photos"
        onChange={ev => {
          pick(Array.from(ev.target.files ?? []))
          ev.target.value = ''
        }}
      />
      <p className="mt-3 text-xs text-muted-foreground">JPG or PNG, at least 1200×1500 px (4:5). First image is the cover. Drag photos onto “Add”.</p>
    </Card>
  )
}
