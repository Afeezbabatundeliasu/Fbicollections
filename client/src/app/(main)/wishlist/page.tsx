'use client'

import { Heart } from 'lucide-react'
import Link from 'next/link'
import { ProductCard, ProductCardSkeleton, ProductGrid } from '@/components/product-card'
import { buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { useWishlist } from '@/features/account/use-account'
import { useCurrentUser } from '@/features/auth/use-auth'
import { pluralize } from '@/lib/utils'

export default function WishlistPage() {
  const { isAuthenticated, isLoading: authLoading } = useCurrentUser()
  const { data, isLoading, isError, refetch } = useWishlist()

  if (!authLoading && !isAuthenticated) {
    return (
      <EmptyState
        icon={Heart}
        title="Save pieces you love"
        description="Sign in to keep a wishlist across your phone and laptop."
        action={{ label: 'Sign in', href: '/auth/login?redirect=/wishlist' }}
      />
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      <h1 className="text-[32px] md:text-[40px]">Saved items</h1>
      {data && <p className="mt-1 text-sm text-muted-foreground">{pluralize(data.products.length, 'piece')}</p>}

      {isError ? (
        <ErrorState message="We couldn't load your wishlist." onRetry={() => refetch()} />
      ) : !isLoading && !authLoading && data?.products.length === 0 ? (
        <EmptyState icon={Heart} title="Nothing saved yet" description="Tap the heart on any piece to save it. We'll keep it here for you." action={{ label: 'Discover new in', href: '/shop?category=new-in' }} />
      ) : (
        <ProductGrid className="mt-8">
          {isLoading || authLoading
            ? Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)
            : data!.products.map((p, i) => (
                <div key={p.id} className="flex flex-col gap-3">
                  <ProductCard product={p} index={i} />
                  {p.totalStock > 0 ? (
                    <Link href={`/products/${p.slug}`} className={buttonVariants({ variant: 'outline', size: 'sm', block: true, className: 'mt-auto' })}>
                      Move to cart
                    </Link>
                  ) : (
                    <span className={buttonVariants({ variant: 'outline', size: 'sm', block: true, className: 'pointer-events-none mt-auto opacity-60' })}>Sold out</span>
                  )}
                </div>
              ))}
        </ProductGrid>
      )}
    </div>
  )
}
