'use client'

import { Home, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ProductRail } from '@/app/(main)/_sections/product-rail'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { StatusPage } from '@/components/status-page'
import { buttonVariants } from '@/components/ui/button'
import { SITE } from '@/lib/constants'

/** Figma 13 — 404 with search and best sellers so nobody hits a dead end. */
export default function NotFound() {
  const router = useRouter()
  const [q, setQ] = useState('')
  return (
    <>
      <SiteHeader />
      <main id="main">
        <StatusPage
          icon={Search}
          title="We can't find that page"
          body="The link may be old or the piece may have sold out. Try searching, or head back to the shop."
          actions={
            <>
              <Link href="/" className={buttonVariants()}>
                <Home /> Go to homepage
              </Link>
              <a href={`mailto:${SITE.supportEmail}`} className={buttonVariants({ variant: 'outline' })}>
                Contact support
              </a>
            </>
          }
        >
          <form
            role="search"
            className="relative mx-auto mt-8 max-w-sm"
            onSubmit={e => {
              e.preventDefault()
              if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`)
            }}
          >
            <label htmlFor="nf-search" className="sr-only">
              Search FBI Collections
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input id="nf-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search FBI Collections" className="h-12 w-full rounded-full border border-ink-300 bg-surface pr-4 pl-11" />
          </form>
        </StatusPage>
        <ProductRail eyebrow="Popular right now" title="Best sellers" filters={{ sort: 'popular', limit: 4, inStock: true }} href="/shop?sort=popular" linkLabel="Shop all" badge="bestseller" />
      </main>
      <SiteFooter />
    </>
  )
}
