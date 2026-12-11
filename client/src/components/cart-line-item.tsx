'use client'

import { Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { EASE } from '@/components/motion'
import { ProductImage } from '@/components/product-image'
import { QuantityStepper } from '@/components/ui/commerce'
import type { QuoteLine } from '@/features/cart/api'
import { useCart, type CartLine } from '@/features/cart/cart-store'
import { MAX_QTY_PER_LINE } from '@/lib/constants'
import { cn, formatNaira } from '@/lib/utils'

const ISSUE_COPY = {
  unavailable: 'No longer available — remove to continue',
  out_of_stock: 'Sold out in this size — remove to continue',
  quantity_reduced: 'Fewer left than you wanted — quantity updated',
} as const

/** One cart line, used by the mini-bag drawer and the full /cart page. `quote` is the server's view of the same line. */
export function CartLineItem({ line, quote, compact }: { line: CartLine; quote?: QuoteLine; compact?: boolean }) {
  const { setQuantity, remove } = useCart()
  const unitPrice = quote?.unitPrice ?? line.unitPrice
  const blocked = quote?.issue === 'unavailable' || quote?.issue === 'out_of_stock'
  const max = Math.min(MAX_QTY_PER_LINE, quote?.stock ?? line.maxQuantity)

  return (
    // layout + exit: remaining lines glide up when one is removed (parent wraps in AnimatePresence)
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: blocked ? 0.8 : 1, y: 0 }}
      exit={{ opacity: 0, x: -40, height: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="flex gap-4 overflow-hidden py-4"
    >
      <Link href={`/products/${line.slug}`} className="w-20 shrink-0 sm:w-24">
        <ProductImage src={line.imageUrl} alt={line.name} sizes="96px" className="rounded-sm" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex justify-between gap-2">
          <Link href={`/products/${line.slug}`} className="text-sm font-medium hover:underline">
            {line.name}
          </Link>
          <p className="text-sm font-medium tabular-nums">{formatNaira(unitPrice * line.quantity)}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {line.color} · {line.size}
          {!compact && line.quantity > 1 && ` · ${formatNaira(unitPrice)} each`}
        </p>
        {quote?.issue && (
          <p role="status" className={cn('text-sm', blocked ? 'text-error-700' : 'text-warning-700')}>
            {ISSUE_COPY[quote.issue]}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          {blocked ? (
            <span />
          ) : (
            <QuantityStepper size="sm" value={line.quantity} max={max} onChange={q => setQuantity(line.variantId, q)} label={`Quantity for ${line.name}`} />
          )}
          <button
            type="button"
            onClick={() => remove(line.variantId)}
            className="flex h-11 items-center gap-1 px-2 text-sm text-muted-foreground hover:text-error-700"
            aria-label={`Remove ${line.name} from cart`}
          >
            <Trash2 className="size-4" /> Remove
          </button>
        </div>
      </div>
    </motion.li>
  )
}
