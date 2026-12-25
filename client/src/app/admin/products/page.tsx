'use client'

import { Archive, ArchiveRestore, Eye, EyeOff, MoreHorizontal, PackageOpen, Percent, Plus, SearchX, Trash2, Upload } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { ProductImage } from '@/components/product-image'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { InputField } from '@/components/ui/field'
import { useAdminCategories, useAdminProducts, useProductActions, usePromo, useSetPromo } from '@/features/admin/use-admin'
import type { BulkProductAction } from '@/features/admin/api'
import type { ProductCard, ProductFilters } from '@/features/products/types'
import { useClickOutside } from '@/hooks/use-click-outside'
import { cn, formatNaira } from '@/lib/utils'
import { Card, ConfirmDialog, DotPill, MiniSelect, MobileRow, Modal, PageHeader, Pagination, SearchInput, Switch, Table, TableSkeleton, Tabs, Truncate } from '../_components/ui'

type Tab = 'all' | 'active' | 'draft' | 'low' | 'out' | 'archived'
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
  { value: 'archived', label: 'Archived' },
]

const stockLabel = (p: ProductCard) => (p.totalStock === 0 ? <span className="text-error-700">Out of stock</span> : p.totalStock <= 9 ? <span className="text-warning-700">{p.totalStock} left</span> : `${p.totalStock} in stock`)

/** A02 — Products list (tabs = status/stock, category filter, numbered pages). */
export default function AdminProductsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const tab = (TABS.find(t => t.value === sp.get('tab'))?.value ?? 'all') as Tab
  const q = sp.get('q') ?? ''
  const category = sp.get('category') ?? ''
  const page = Number(sp.get('page')) || 1
  const { data: categories } = useAdminCategories()

  const set = useCallback(
    (patch: Record<string, string | number | undefined>) => {
      const next = new URLSearchParams(sp.toString())
      Object.entries(patch).forEach(([k, v]) => (v === undefined || v === '' ? next.delete(k) : next.set(k, String(v))))
      if (!('page' in patch)) next.delete('page')
      router.replace(`${pathname}?${next.toString()}`, { scroll: false })
    },
    [sp, router, pathname]
  )

  const filters: ProductFilters = {
    q: q || undefined,
    category: category || undefined,
    status: tab === 'active' || tab === 'draft' || tab === 'archived' ? tab : undefined,
    stock: tab === 'low' ? 'low' : tab === 'out' ? 'out' : undefined,
    page,
    limit: 20,
  }
  const { data, isLoading, isError, refetch, isFetching } = useAdminProducts(filters)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saleOpen, setSaleOpen] = useState(false)
  const pageIds = data?.products.map(p => p.id) ?? []
  const allOnPage = pageIds.length > 0 && pageIds.every(id => selected.has(id))
  const toggleOne = (id: string) => setSelected(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const togglePage = () => setSelected(prev => { const next = new Set(prev); pageIds.forEach(id => (allOnPage ? next.delete(id) : next.add(id))); return next })
  const filtered = Boolean(q || category) || tab !== 'all'
  const { bulk } = useProductActions()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const chosen = (data?.products ?? []).filter(p => selected.has(p.id))
  const deletable = chosen.filter(p => p.canDelete)
  // Selection is per tab/page/filter: clear it when the list changes
  const listKey = `${tab}|${q}|${category}|${page}`
  useEffect(() => setSelected(new Set()), [listKey])
  const runBulk = (action: BulkProductAction, ids = [...selected]) =>
    bulk.mutate({ action, ids }, { onSuccess: () => { setSelected(new Set()); setConfirmDelete(false) } })
  // Whole row opens the product, except clicks on the checkbox, menu or links inside it
  const openRow = (e: MouseEvent<HTMLTableRowElement>, id: string) => {
    if ((e.target as HTMLElement).closest('a, button, input, label, [role="menu"]')) return
    if (e.metaKey || e.ctrlKey) window.open(`/admin/products/${id}`, '_blank')
    else router.push(`/admin/products/${id}`)
  }

  const categoryOptions = [
    { value: '', label: 'All categories' },
    ...(categories ?? []).filter(c => !c.parentId).flatMap(p => [{ value: p.slug, label: p.name }, ...(categories ?? []).filter(c => c.parentId === p.id).map(c => ({ value: c.slug, label: `— ${c.name}` }))]),
  ]

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        title="Products"
        subtitle={data ? `${data.totals.products.toLocaleString('en-NG')} products · ${data.totals.variants.toLocaleString('en-NG')} variants` : ' '}
        actions={
          <>
            <Button variant="outline" disabled title="Coming after launch">
              <Upload /> Import CSV
            </Button>
            <Button variant="outline" onClick={() => setSaleOpen(true)}>
              <Percent /> {selected.size ? `Set promo prices (${selected.size})` : 'Set promo prices'}
            </Button>
            <Link href="/admin/products/new" className={buttonVariants()}>
              <Plus /> Add product
            </Link>
          </>
        }
      />

      <PromoSwitch />

      <Tabs id="products" tabs={TABS} value={tab} onChange={v => set({ tab: v === 'all' ? undefined : v })} counts={data?.counts} />
      {tab === 'archived' && <p className="mt-3 text-sm text-muted-foreground">Archived products are off the store but keep their orders, reviews and stock history. Restore one to bring it back as a draft.</p>}

      <div className="my-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={q} onChange={v => set({ q: v })} placeholder="Search by name or SKU" className="sm:w-80" />
        <MiniSelect label="Category" value={category} onChange={v => set({ category: v })} options={categoryOptions} />
      </div>

      {isError ? (
        <ErrorState message="Products didn't load." onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <TableSkeleton cols={6} />
      ) : data.products.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="No matching products" description="Try another search, tab or category." action={<Button variant="outline" onClick={() => router.replace(pathname)}>Clear filters</Button>} />
        ) : (
          <EmptyState icon={PackageOpen} title="Add your first product" description="Products you add show up in the store once they're active and have stock." action={{ label: 'Add product', href: '/admin/products/new' }} />
        )
      ) : (
        <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          {selected.size > 0 && (
            <div role="toolbar" aria-label="Actions for selected products" className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-md border border-ink-900 bg-surface p-2 shadow-sm">
              <span className="px-2 text-sm font-medium">{selected.size} selected</span>
              {tab === 'archived' ? (
                <Button size="sm" variant="outline" loading={bulk.isPending && bulk.variables?.action === 'restore'} disabled={bulk.isPending} onClick={() => runBulk('restore')}>
                  <ArchiveRestore /> Restore
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="outline" loading={bulk.isPending && bulk.variables?.action === 'show'} disabled={bulk.isPending} onClick={() => runBulk('show')}>
                    <Eye /> Show on store
                  </Button>
                  <Button size="sm" variant="outline" loading={bulk.isPending && bulk.variables?.action === 'hide'} disabled={bulk.isPending} onClick={() => runBulk('hide')}>
                    <EyeOff /> Hide
                  </Button>
                  <Button size="sm" variant="outline" disabled={bulk.isPending} onClick={() => setSaleOpen(true)}>
                    <Percent /> Promo price
                  </Button>
                  <Button size="sm" variant="outline" loading={bulk.isPending && bulk.variables?.action === 'archive'} disabled={bulk.isPending} onClick={() => runBulk('archive')}>
                    <Archive /> Archive
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="outline"
                className="border-error-700 text-error-700 hover:bg-error-50"
                disabled={bulk.isPending || deletable.length === 0}
                title={deletable.length === 0 ? 'Only products with no orders, reviews or stock history can be deleted' : undefined}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 /> Delete{deletable.length > 0 && deletable.length < selected.size ? ` (${deletable.length})` : ''}
              </Button>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </div>
          )}
          <div className="hidden md:block">
            <Table
              head={[
                <input key="all" type="checkbox" checked={allOnPage} onChange={togglePage} aria-label="Select all products on this page" className="size-4 accent-ink-900" />,
                'Product',
                'Category',
                'Price',
                'Stock',
                'Status',
                '',
              ]}
            >
              {data.products.map(p => (
                <tr key={p.id} onClick={e => openRow(e, p.id)} className={cn('cursor-pointer', selected.has(p.id) ? 'bg-gold-50' : 'hover:bg-ivory')}>
                  <td className="w-12 py-1 pl-2">
                    <label className="flex size-11 cursor-pointer items-center justify-center">
                      <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleOne(p.id)} aria-label={`Select ${p.name}`} className="size-4 accent-ink-900" />
                    </label>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 hover:underline">
                      <ProductImage src={p.imageUrl} alt="" sizes="40px" className="w-10 shrink-0 rounded-sm" />
                      <Truncate className="font-medium">{p.name}</Truncate>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <Truncate className="max-w-[10rem] lg:max-w-[12rem] xl:max-w-[14rem]">{[p.parentCategoryName, p.categoryName].filter(Boolean).join(' · ')}</Truncate>
                  </td>
                  <td className="px-4 py-3">
                    {formatNaira(p.price)}
                    {p.compareAtPrice && p.compareAtPrice > p.price && (
                      <span className="block text-xs text-muted-foreground">
                        <s>{formatNaira(p.compareAtPrice)}</s> · <span className="text-error-700">-{Math.round((1 - p.price / p.compareAtPrice) * 100)}%</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{stockLabel(p)}</td>
                  <td className="px-4 py-3">{statusPill(p)}</td>
                  <td className="px-2 py-3 text-right">
                    <RowMenu product={p} />
                  </td>
                </tr>
              ))}
            </Table>
          </div>
          <ul className="space-y-2 md:hidden">
            {data.products.map(p => (
              <li key={p.id}>
                <MobileRow href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                  <ProductImage src={p.imageUrl} alt="" sizes="48px" className="w-12 shrink-0 rounded-sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{stockLabel(p)}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-medium">{formatNaira(p.price)}</span>
                    {statusPill(p)}
                  </span>
                </MobileRow>
              </li>
            ))}
          </ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} label="products" onChange={p => set({ page: p })} />
        </div>
      )}

      {saleOpen && (
        <SaleModal
          selectedIds={[...selected]}
          category={category}
          categoryOptions={categoryOptions.filter(o => o.value)}
          onClose={() => setSaleOpen(false)}
          onDone={() => {
            setSelected(new Set())
            setSaleOpen(false)
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${deletable.length === 1 ? `“${deletable[0]?.name}”` : `${deletable.length} products`} permanently?`}
        body={
          deletable.length < selected.size
            ? `${selected.size - deletable.length} of the selected products have orders, reviews or stock history and will be kept; archive those instead. This can't be undone.`
            : 'Their photos, sizes and colours are removed too. This can’t be undone.'
        }
        confirmLabel="Delete permanently"
        destructive
        loading={bulk.isPending}
        onConfirm={() => runBulk('delete', deletable.map(p => p.id))}
      />

      <Link href="/admin/products/new" className={buttonVariants({ block: true, className: 'fixed inset-x-4 bottom-20 z-20 w-auto shadow-lg md:hidden' })}>
        <Plus /> Add product
      </Link>
    </div>
  )
}

const statusPill = (p: ProductCard) =>
  p.archivedAt ? <DotPill tone="neutral">Archived</DotPill> : p.isActive ? <DotPill tone="success">Active</DotPill> : <DotPill tone="warning">Draft</DotPill>

function RowMenu({ product }: { product: ProductCard & { canDelete?: boolean } }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))
  const router = useRouter()
  const { archive, duplicate, bulk } = useProductActions()
  const [confirm, setConfirm] = useState(false)
  return (
    <div ref={ref} className="relative inline-block">
      <button onClick={() => setOpen(o => !o)} className="flex size-11 items-center justify-center rounded-sm hover:bg-ink-100" aria-label={`Actions for ${product.name}`} aria-expanded={open}>
        <MoreHorizontal className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-border bg-surface py-1 text-left shadow-lg">
          <Link role="menuitem" href={`/admin/products/${product.id}`} className="block px-4 py-2.5 text-sm hover:bg-ink-100">Edit</Link>
          <Link role="menuitem" href={`/products/${product.slug}`} target="_blank" className="block px-4 py-2.5 text-sm hover:bg-ink-100">View in store</Link>
          <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-ink-100" onClick={() => duplicate.mutate(product.id, { onSuccess: ({ data }) => router.push(`/admin/products/${(data as { id: string }).id}`) })}>
            Duplicate
          </button>
          {!product.archivedAt && (
            <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-ink-100" onClick={() => { bulk.mutate({ action: product.isActive ? 'hide' : 'show', ids: [product.id] }); setOpen(false) }}>
              {product.isActive ? 'Hide (move to Draft)' : 'Show on store'}
            </button>
          )}
          {product.archivedAt ? (
            <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-ink-100" onClick={() => { bulk.mutate({ action: 'restore', ids: [product.id] }); setOpen(false) }}>
              Restore to Draft
            </button>
          ) : (
            <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm hover:bg-ink-100" onClick={() => { archive.mutate(product.id); setOpen(false) }}>
              Archive
            </button>
          )}
          {product.canDelete && (
            <button role="menuitem" className="block w-full px-4 py-2.5 text-left text-sm text-error-700 hover:bg-error-50" onClick={() => { setConfirm(true); setOpen(false) }}>
              Delete permanently
            </button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete “${product.name}” permanently?`}
        body="It has no orders, reviews or stock history. Its photos, sizes and colours are removed too. This can’t be undone."
        confirmLabel="Delete permanently"
        destructive
        loading={bulk.isPending}
        onConfirm={() => bulk.mutate({ action: 'delete', ids: [product.id] }, { onSuccess: () => setConfirm(false) })}
      />
    </div>
  )
}

type SaleScope = 'ids' | 'category' | 'all'

/**
 * The store-wide "Promo prices" switch. ON: every product with a promo price shows it, normal price
 * crossed out. OFF: every product shows its normal price. Promo prices are kept either way.
 */
function PromoSwitch() {
  const { data } = usePromo()
  const setPromo = useSetPromo()
  const [confirm, setConfirm] = useState<boolean | null>(null)
  if (!data) return null
  const n = data.withPromo
  return (
    <Card className="mb-4">
      <Switch
        checked={data.active}
        disabled={setPromo.isPending}
        onChange={v => setConfirm(v)}
        label={<span className="font-medium">Promo prices {data.active ? 'ON' : 'OFF'}</span>}
        description={
          data.active
            ? `${n} product${n === 1 ? '' : 's'} showing a promo price, normal price crossed out. Turn off to show normal prices everywhere.`
            : `Every product shows its normal price. ${n} product${n === 1 ? ' has' : 's have'} a promo price saved, ready for when you turn this on.`
        }
      />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={o => !o && setConfirm(null)}
        title={confirm ? 'Turn promo prices on?' : 'Turn promo prices off?'}
        body={
          confirm
            ? `${n} product${n === 1 ? '' : 's'} will show their promo price straight away, with the normal price crossed out. Cart and checkout totals follow.`
            : 'Every product will show its normal price straight away. Promo prices stay saved, so you can turn this back on any time.'
        }
        confirmLabel={confirm ? 'Turn on' : 'Turn off'}
        loading={setPromo.isPending}
        onConfirm={() => confirm !== null && setPromo.mutate(confirm, { onSuccess: () => setConfirm(null) })}
      />
    </Card>
  )
}

/** Fill in promo prices as X% off the normal price, or clear them. Whether they show is the Promo prices switch. */
function SaleModal({ selectedIds, category, categoryOptions, onClose, onDone }: { selectedIds: string[]; category: string; categoryOptions: { value: string; label: string }[]; onClose: () => void; onDone: () => void }) {
  const { sale } = useProductActions()
  const [scope, setScope] = useState<SaleScope>(selectedIds.length ? 'ids' : category ? 'category' : 'all')
  const [cat, setCat] = useState(category || categoryOptions[0]?.value || '')
  const [percent, setPercent] = useState('50')
  const pct = Number(percent)
  const pctError = !pct || pct < 1 || pct > 90 ? 'Enter 1 to 90' : undefined
  const example = 24000
  const exampleSale = Math.round((example * (100 - (pct || 0))) / 100 / 100) * 100
  const scopeLabel = scope === 'ids' ? `${selectedIds.length} selected product${selectedIds.length === 1 ? '' : 's'}` : scope === 'category' ? `everything in ${categoryOptions.find(o => o.value === cat)?.label.replace(/^— /, '') ?? 'this category'}` : 'every active product'

  const run = (action: 'start' | 'end') =>
    sale.mutate({ action, scope, productIds: scope === 'ids' ? selectedIds : undefined, categorySlug: scope === 'category' ? cat : undefined, percent: action === 'start' ? pct : undefined }, { onSuccess: onDone })

  const option = (value: SaleScope, label: string, disabled = false) => (
    <label className={`flex min-h-11 items-center gap-3 text-sm ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input type="radio" name="sale-scope" checked={scope === value} disabled={disabled} onChange={() => setScope(value)} className="size-4 accent-ink-900" />
      {label}
    </label>
  )

  return (
    <Modal
      open
      onOpenChange={o => !o && onClose()}
      title="Set promo prices"
      description="Fills in each product's promo price as a % off its normal price. They show while Promo prices is ON (top of this page)."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="outline" loading={sale.isPending && sale.variables?.action === 'end'} disabled={sale.isPending} onClick={() => run('end')}>
            Clear promo price
          </Button>
          <Button loading={sale.isPending && sale.variables?.action === 'start'} disabled={sale.isPending || Boolean(pctError)} onClick={() => run('start')}>
            Set {pct || ''}% off
          </Button>
        </div>
      }
    >
      <fieldset className="space-y-1">
        <legend className="mb-1 text-sm font-medium">Apply to</legend>
        {option('ids', `Selected products (${selectedIds.length})`, selectedIds.length === 0)}
        {option('category', 'A category')}
        {scope === 'category' && (
          <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Category" className="ml-7 h-11 w-[calc(100%-1.75rem)] rounded-sm border border-ink-300 bg-surface px-3 text-sm">
            {categoryOptions.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        {option('all', 'All active products')}
      </fieldset>
      <InputField
        containerClassName="mt-4"
        label="Discount (%)"
        inputMode="numeric"
        value={percent}
        onChange={e => setPercent(e.target.value.replace(/\D/g, '').slice(0, 2))}
        error={pctError}
        hint={pctError ? undefined : `Example: ${formatNaira(example)} → ${formatNaira(exampleSale)}. Rounded to the nearest ₦100.`}
      />
      <p className="mt-4 rounded-sm bg-ivory p-3 text-sm">
        This changes {scopeLabel}. Always worked out from the normal price, so 50% twice stays 50%.
      </p>
    </Modal>
  )
}
