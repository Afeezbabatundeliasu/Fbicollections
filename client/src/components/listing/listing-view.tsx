'use client'

import { SearchX, SlidersHorizontal, X } from 'lucide-react'
import Link from 'next/link'
import { ProductCard, ProductCardSkeleton, ProductGrid } from '@/components/product-card'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Sheet } from '@/components/ui/sheet'
import { useCategories, useFacets, useInfiniteProducts } from '@/features/products/use-products'
import { useOnlineStatus } from '@/hooks/use-online-status'
import { SORT_OPTIONS } from '@/lib/constants'
import { formatNaira, pluralize } from '@/lib/utils'
import { useState } from 'react'
import { FilterPanel } from './filter-panel'
import { useListingFilters } from './use-listing-filters'

/** Category listing and search results: filters, sort, active chips, load-more grid + all states. */
export function ListingView({ title: fallbackTitle, intro }: { title: string; intro?: string }) {
  const { filters, update, clearAll, activeCount } = useListingFilters()
  const { data: categories } = useCategories()
  // Category context: a group (dresses) or a type inside it (party-dresses)
  const current = categories?.find(c => c.slug === filters.category)
  const parent = current?.parentId ? categories?.find(c => c.id === current.parentId) : current
  const subCategories = parent ? (categories ?? []).filter(c => c.parentId === parent.id).sort((a, b) => a.sort - b.sort) : []
  const title = current?.name ?? (filters.occasion ? filters.occasion : fallbackTitle)
  const { data: facets, isLoading: facetsLoading } = useFacets(filters.category)
  const query = useInfiniteProducts(filters)
  const online = useOnlineStatus()
  const [sheetOpen, setSheetOpen] = useState(false)

  const products = query.data?.pages.flatMap(p => p.products) ?? []
  const total = query.data?.pages[0]?.pagination.total ?? 0

  const panel = (
    <FilterPanel
      facets={facets}
      loading={facetsLoading}
      subCategories={subCategories}
      category={filters.category}
      parentSlug={parent?.slug}
      occasion={filters.occasion}
      sizes={filters.sizes ?? []}
      colors={filters.colors ?? []}
      minPrice={filters.minPrice}
      maxPrice={filters.maxPrice}
      inStock={Boolean(filters.inStock)}
      onSale={Boolean(filters.onSale)}
      update={update}
    />
  )

  const chips = [
    ...(current?.parentId ? [{ label: current.name, clear: () => update({ category: parent?.slug }) }] : []),
    ...(filters.occasion ? [{ label: filters.occasion, clear: () => update({ occasion: undefined }) }] : []),
    ...(filters.sizes ?? []).map(s => ({ label: `Size ${s}`, clear: () => update({ sizes: filters.sizes!.filter(x => x !== s) }) })),
    ...(filters.colors ?? []).map(c => ({ label: c, clear: () => update({ colors: filters.colors!.filter(x => x !== c) }) })),
    ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
      ? [{ label: `${filters.minPrice !== undefined ? formatNaira(filters.minPrice) : '₦0'} – ${filters.maxPrice !== undefined ? formatNaira(filters.maxPrice) : 'any'}`, clear: () => update({ minPrice: undefined, maxPrice: undefined }) }]
      : []),
    ...(filters.inStock ? [{ label: 'In stock', clear: () => update({ inStock: false }) }] : []),
    ...(filters.onSale ? [{ label: 'On sale', clear: () => update({ onSale: false }) }] : []),
  ]

  const chipList = chips.length > 0 && (
    <ul className="no-scrollbar flex gap-2 overflow-x-auto lg:flex-wrap" aria-label="Active filters">
      {chips.map(chip => (
        <li key={chip.label} className="shrink-0">
          <button type="button" onClick={chip.clear} className="flex h-9 items-center gap-1 rounded-full border border-ink-200 bg-surface px-3 text-xs hover:border-ink-900" aria-label={`Remove filter ${chip.label}`}>
            {chip.label} <X className="size-3.5" aria-hidden />
          </button>
        </li>
      ))}
      <li className="shrink-0">
        <button type="button" onClick={clearAll} className="flex h-9 items-center px-2 text-xs underline underline-offset-4">
          Clear all
        </button>
      </li>
    </ul>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
          </li>
          {parent && parent.id !== current?.id && (
            <li>
              /{' '}
              <Link href={`/shop?category=${parent.slug}`} className="hover:text-foreground">
                {parent.name}
              </Link>
            </li>
          )}
          <li aria-current="page" className="text-foreground">
            / {title}
          </li>
        </ol>
      </nav>
      <header className="mt-4">
        <h1 className="text-[32px] md:text-[40px]">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
          {query.isLoading ? 'Loading…' : pluralize(total, 'style')}
          {intro && !current ? ` · ${intro}` : current?.description ? ` · ${current.description}` : ''}
        </p>
      </header>

      {/* Toolbar — sticky on mobile so Filter / Sort stay in thumb reach (Figma 03) */}
      <div className="sticky top-[97px] z-30 -mx-4 mt-6 grid grid-cols-2 gap-2 bg-ivory px-4 py-2 lg:static lg:mx-0 lg:flex lg:items-center lg:px-0 lg:pl-[280px]">
        <Button variant="outline" className="lg:hidden" onClick={() => setSheetOpen(true)}>
          <SlidersHorizontal /> Filter{activeCount ? ` (${activeCount})` : ''}
        </Button>
        <div className="hidden min-w-0 flex-1 lg:block">{chipList}</div>
        <label className="relative flex items-center gap-2 text-sm lg:ml-auto">
          <span className="sr-only lg:not-sr-only lg:shrink-0 lg:text-muted-foreground">Sort by</span>
          <select
            value={filters.sort}
            onChange={e => update({ sort: e.target.value === 'newest' ? undefined : e.target.value })}
            className="h-11 w-full rounded-sm border border-ink-900 bg-surface px-3 text-sm font-medium tracking-[0.06em] uppercase lg:w-auto lg:border-ink-300 lg:font-normal lg:tracking-normal lg:normal-case"
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {chips.length > 0 && <div className="mt-3 lg:hidden">{chipList}</div>}

      <div className="mt-4 grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          {panel}
        </aside>

        <section aria-label="Products">
          {query.isError && !products.length ? (
            <ErrorState offline={!online} message="We couldn't load products right now." onRetry={() => query.refetch()} />
          ) : !query.isLoading && products.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={filters.q ? `No results for “${filters.q}”` : 'Nothing matches those filters'}
              description={filters.q ? 'Check the spelling, or try a broader word like “dress” or “shirt”.' : 'Try removing a filter or two to see more pieces.'}
              action={activeCount ? <Button variant="outline" onClick={clearAll}>Clear filters</Button> : { label: 'Browse everything', href: '/shop' }}
            />
          ) : (
            <>
              <ProductGrid className="lg:grid-cols-3">
                {query.isLoading
                  ? Array.from({ length: 9 }, (_, i) => <ProductCardSkeleton key={i} />)
                  : products.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} index={i} />)}
              </ProductGrid>
              {total > 0 && (
                <div className="mt-12 flex flex-col items-center gap-3">
                  <p className="text-sm text-muted-foreground">
                    Showing {products.length} of {pluralize(total, 'style')}
                  </p>
                  <div className="h-0.5 w-48 overflow-hidden rounded-full bg-ink-100" aria-hidden>
                    <div className="h-full bg-ink-900 transition-all" style={{ width: `${Math.min(100, (products.length / total) * 100)}%` }} />
                  </div>
                  {query.hasNextPage && (
                    <Button variant="outline" className="mt-2 w-full sm:w-auto" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage} loadingText="Loading…">
                      Load more
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Filter"
        side="bottom"
        footer={
          <div className="flex gap-3">
            <Button variant="ghost" className="flex-1" onClick={clearAll} disabled={!activeCount}>
              Clear all
            </Button>
            <Button className="flex-1" onClick={() => setSheetOpen(false)}>
              Show {pluralize(total, 'result')}
            </Button>
          </div>
        }
      >
        {panel}
      </Sheet>
    </div>
  )
}
