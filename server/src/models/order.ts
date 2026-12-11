import { supabase } from '../config/database.js'
import { unwrap } from './helpers.js'

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'failed'
  | 'refund_pending'
  | 'refunded'

export interface OrderItemRow {
  id: string
  product_id: string | null
  variant_id: string | null
  product_name: string
  product_slug: string
  size: string
  color: string
  image_url: string | null
  unit_price: number
  quantity: number
}

export interface OrderRow {
  id: string
  order_number: string
  user_id: string | null
  /** Ad click IDs, pixel cookies and consent from checkout (see MarketingService) */
  tracking?: Record<string, any> | null
  email: string
  fullname: string
  phone: string
  shipping_address: { line1: string | null; line2?: string | null; city: string; area?: string | null; state: string; deliveryType?: 'doorstep' | 'park' | 'pickup' | null; park?: string | null }
  subtotal: number
  delivery_fee: number
  discount: number
  total: number
  status: OrderStatus
  payment_channel: string | null
  paystack_reference: string
  paystack_access_code: string | null
  tracking_number: string | null
  courier: string | null
  paid_at: string | null
  created_at: string
  delivery_method?: 'standard' | 'express' | 'pickup'
  discount_code?: string | null
  discount_id?: string | null
  internal_note?: string
  refunded_amount?: number
  items?: OrderItemRow[]
  events?: { id: string; status: string; note: string | null; actor?: string | null; created_at: string }[]
}

const FULL_SELECT = '*, items:order_items(*), events:order_events(id,status,note,actor,created_at)'

/** Public order shape. `email`/`phone` are included because only the owner (or a verified guest) ever sees it. */
export const toApiOrder = (o: OrderRow) => ({
  id: o.id,
  orderNumber: o.order_number,
  email: o.email,
  fullname: o.fullname,
  phone: o.phone,
  shippingAddress: o.shipping_address,
  subtotal: o.subtotal,
  deliveryFee: o.delivery_fee,
  discount: o.discount,
  discountCode: o.discount_code ?? null,
  deliveryMethod: o.delivery_method ?? 'standard',
  total: o.total,
  status: o.status,
  paymentChannel: o.payment_channel,
  reference: o.paystack_reference,
  trackingNumber: o.tracking_number,
  courier: o.courier,
  paidAt: o.paid_at,
  createdAt: o.created_at,
  items: (o.items ?? []).map(i => ({
    id: i.id,
    productId: i.product_id,
    variantId: i.variant_id,
    name: i.product_name,
    slug: i.product_slug,
    size: i.size,
    color: i.color,
    imageUrl: i.image_url,
    unitPrice: i.unit_price,
    quantity: i.quantity,
  })),
  events: [...(o.events ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(e => ({ id: e.id, status: e.status, note: e.note, actor: e.actor ?? null, createdAt: e.created_at })),
})
export type ApiOrder = ReturnType<typeof toApiOrder>

export const OrderModel = {
  async createPending(
    order: Omit<OrderRow, 'id' | 'created_at' | 'status' | 'payment_channel' | 'tracking_number' | 'courier' | 'paid_at' | 'items' | 'events'>,
    items: Omit<OrderItemRow, 'id'>[]
  ): Promise<OrderRow> {
    const created = unwrap(await supabase.from('orders').insert(order).select('*').single()) as OrderRow
    unwrap(await supabase.from('order_items').insert(items.map(i => ({ ...i, order_id: created.id }))))
    unwrap(await supabase.from('order_events').insert({ order_id: created.id, status: 'pending', note: 'Order placed, awaiting payment', actor: 'Customer' }))
    return created
  },

  async findByReference(reference: string): Promise<OrderRow | null> {
    return unwrap(await supabase.from('orders').select(FULL_SELECT).eq('paystack_reference', reference).maybeSingle())
  },

  async findByNumber(orderNumber: string): Promise<OrderRow | null> {
    return unwrap(await supabase.from('orders').select(FULL_SELECT).eq('order_number', orderNumber).maybeSingle())
  },

  async findById(id: string): Promise<OrderRow> {
    return unwrap(await supabase.from('orders').select(FULL_SELECT).eq('id', id).maybeSingle(), 'Order not found')
  },

  async listForUser(userId: string, email: string) {
    // Includes guest orders placed with the same email before they signed up.
    const rows = unwrap(
      await supabase
        .from('orders')
        .select(FULL_SELECT)
        .or(`user_id.eq.${userId},email.eq."${email}"`)
        .neq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(50)
    ) as OrderRow[]
    return rows.map(toApiOrder)
  },

  async listForEmail(email: string) {
    const rows = unwrap(
      await supabase.from('orders').select(FULL_SELECT).eq('email', email).neq('status', 'pending').order('created_at', { ascending: false }).limit(50)
    ) as OrderRow[]
    return rows.map(toApiOrder)
  },

  /** Runs the confirm_order_payment SQL function: atomic stock decrement + status flip. */
  async confirmPayment(orderId: string, channel: string | null): Promise<'paid' | 'out_of_stock' | string> {
    const { data, error } = await supabase.rpc('confirm_order_payment', { p_order_id: orderId, p_channel: channel })
    if (error) {
      if (error.message.includes('OUT_OF_STOCK')) return 'out_of_stock'
      throw new Error(error.message)
    }
    return data as string
  },

  /** actor shows in the admin activity log: 'System', 'Customer' or the staff member's name. */
  async setStatus(orderId: string, status: OrderStatus, note: string | null, patch: Partial<OrderRow> = {}, actor = 'System') {
    unwrap(await supabase.from('orders').update({ ...patch, status, updated_at: new Date().toISOString() }).eq('id', orderId))
    unwrap(await supabase.from('order_events').insert({ order_id: orderId, status, note, actor }))
  },

  async patch(orderId: string, patch: Partial<OrderRow>) {
    unwrap(await supabase.from('orders').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', orderId))
  },

  async restock(orderId: string) {
    const { error } = await supabase.rpc('restock_order', { p_order_id: orderId })
    if (error) throw new Error(error.message)
  },

  async hasPurchased(userId: string, productId: string): Promise<boolean> {
    const { data } = await supabase
      .from('order_items')
      .select('id, order:orders!inner(user_id,status)')
      .eq('product_id', productId)
      .eq('order.user_id', userId)
      .in('order.status', ['paid', 'processing', 'shipped', 'delivered'])
      .limit(1)
    return Boolean(data?.length)
  },

  // ───── Admin ─────
  async adminList(params: { status?: string; q?: string; page: number; limit: number }) {
    let query = supabase.from('orders').select('*, items:order_items(quantity)', { count: 'exact' })
    if (params.status) query = query.eq('status', params.status)
    else query = query.neq('status', 'pending')
    if (params.q) {
      const q = params.q.replace(/[,()"*%]/g, '')
      query = query.or(`order_number.ilike.*${q}*,email.ilike.*${q}*,fullname.ilike.*${q}*`)
    }
    const from = (params.page - 1) * params.limit
    const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, from + params.limit - 1)
    if (error) throw new Error(error.message)
    return {
      orders: (data ?? []).map((o: any) => ({
        id: o.id,
        orderNumber: o.order_number,
        fullname: o.fullname,
        email: o.email,
        total: o.total,
        status: o.status as OrderStatus,
        itemsCount: (o.items ?? []).reduce((s: number, i: { quantity: number }) => s + i.quantity, 0),
        state: o.shipping_address?.state ?? '',
        createdAt: o.created_at,
      })),
      pagination: { page: params.page, limit: params.limit, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / params.limit)) },
    }
  },

  /** Stale unpaid orders (abandoned at Paystack) — cleaned up by the cron. */
  async findStalePending(olderThanMinutes: number) {
    const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000).toISOString()
    return unwrap(
      await supabase.from('orders').select('id, paystack_reference, created_at').eq('status', 'pending').lt('created_at', cutoff).limit(100)
    ) as { id: string; paystack_reference: string; created_at: string }[]
  },
}
