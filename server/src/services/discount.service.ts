import { supabase } from '../config/database.js'

export interface DiscountLine {
  lineTotal: number
  compareAtPrice: number | null
  unitPrice: number
}

export interface AppliedDiscount {
  id: string
  code: string
  type: 'percent' | 'fixed' | 'free_delivery'
  description: string
  /** Naira off the items (percent/fixed). Free delivery is applied to the delivery fee instead. */
  itemsAmount: number
  freeDelivery: boolean
}

type Result = { ok: true; discount: AppliedDiscount } | { ok: false; error: string }

/**
 * Validates a code against everything set in Admin → Discounts. Messages are
 * written for the shopper (shown under the promo field).
 */
export async function evaluateDiscount(rawCode: string, ctx: { lines: DiscountLine[]; email?: string; zoneId?: string | null }): Promise<Result> {
  const code = rawCode.trim().toUpperCase()
  const { data: d } = await supabase.from('discounts').select('*').eq('code', code).maybeSingle()
  const now = Date.now()
  if (!d || d.status !== 'active') return { ok: false, error: "That code isn't valid" }
  if (d.starts_at && new Date(d.starts_at).getTime() > now) return { ok: false, error: "That code isn't active yet" }
  if (d.ends_at && new Date(d.ends_at).getTime() < now) return { ok: false, error: 'That code has expired' }
  if (d.usage_limit && d.used_count >= d.usage_limit) return { ok: false, error: 'That code has been fully used' }

  const eligible = ctx.lines.filter(l => !(d.exclude_sale_items && l.compareAtPrice && l.compareAtPrice > l.unitPrice))
  const eligibleSubtotal = eligible.reduce((s, l) => s + l.lineTotal, 0)
  if (!eligibleSubtotal) return { ok: false, error: d.exclude_sale_items ? 'This code is for full-price items only' : 'Add items to use this code' }
  if (d.min_order && eligibleSubtotal < d.min_order)
    return { ok: false, error: `Spend ₦${(d.min_order - eligibleSubtotal).toLocaleString('en-NG')} more${d.exclude_sale_items ? ' on full-price items' : ''} to use this code` }

  if (d.type === 'free_delivery' && d.zone_id && ctx.zoneId && d.zone_id !== ctx.zoneId) return { ok: false, error: "Free delivery with this code isn't available in your state" }

  // Checks that need the email run once it's known (checkout), not in the cart.
  if (ctx.email) {
    if (d.first_order_only) {
      const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('email', ctx.email).in('status', ['paid', 'processing', 'shipped', 'delivered'])
      if ((count ?? 0) > 0) return { ok: false, error: 'This code is for first orders only' }
    }
    const { count: used } = await supabase.from('discount_redemptions').select('id', { count: 'exact', head: true }).eq('discount_id', d.id).eq('email', ctx.email)
    if ((used ?? 0) >= (d.per_customer_limit ?? 1)) return { ok: false, error: "You've already used this code" }
  }

  const itemsAmount = d.type === 'percent' ? Math.round((eligibleSubtotal * d.value) / 100) : d.type === 'fixed' ? Math.min(d.value, eligibleSubtotal) : 0
  const label = d.type === 'percent' ? `${d.value}% off` : d.type === 'fixed' ? `₦${d.value.toLocaleString('en-NG')} off` : 'Free delivery'
  return {
    ok: true,
    discount: { id: d.id, code: d.code, type: d.type, description: d.description || label, itemsAmount, freeDelivery: d.type === 'free_delivery' },
  }
}

/** After payment: log the redemption (idempotent — unique per order). */
export async function recordRedemption(discountId: string, orderId: string, email: string, amount: number) {
  await supabase.from('discount_redemptions').upsert({ discount_id: discountId, order_id: orderId, email, amount }, { onConflict: 'discount_id,order_id', ignoreDuplicates: true })
}
