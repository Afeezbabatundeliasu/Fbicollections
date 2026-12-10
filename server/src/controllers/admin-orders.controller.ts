import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import logger from '../config/logger.js'
import { bumpNamespace } from '../lib/cache.js'
import { sendCsv } from '../lib/csv.js'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { toKobo } from '../lib/utils.js'
import type { StaffContext } from '../middlewares/auth.middleware.js'
import { OrderModel, toApiOrder, type OrderStatus } from '../models/order.js'
import { SettingsModel } from '../models/settings.js'
import { EmailService } from '../services/email.service.js'
import { PaystackService } from '../services/paystack.service.js'

/** Tabs on the Orders screen → the statuses each one covers. */
export const ORDER_TABS: Record<string, OrderStatus[]> = {
  all: ['paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refund_pending', 'refunded'],
  awaiting: ['pending'],
  to_pack: ['paid'],
  processing: ['processing'],
  shipped: ['shipped'],
  delivered: ['delivered'],
  cancelled: ['cancelled', 'refund_pending', 'refunded', 'failed'],
}

export const paymentStatusOf = (status: OrderStatus) =>
  status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : ['refund_pending', 'refunded', 'cancelled'].includes(status) ? 'refunded' : 'paid'

const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 }

const buildListQuery = (q: { tab: string; search?: string; range?: string }, select: string, count = false) => {
  let query = supabase.from('orders').select(select, count ? { count: 'exact' } : undefined).in('status', ORDER_TABS[q.tab] ?? ORDER_TABS.all)
  if (q.search) {
    const s = q.search.replace(/[,()"*%]/g, '')
    query = query.or(`order_number.ilike.*${s}*,email.ilike.*${s}*,fullname.ilike.*${s}*,phone.ilike.*${s}*`)
  }
  const days = q.range ? RANGE_DAYS[q.range] : undefined
  if (days) query = query.gte('created_at', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString())
  return query
}

const listParams = (req: Request) => ({
  tab: typeof req.query.tab === 'string' && ORDER_TABS[req.query.tab] ? req.query.tab : 'all',
  search: typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : undefined,
  range: typeof req.query.range === 'string' ? req.query.range : undefined,
  page: Math.max(1, Number(req.query.page) || 1),
})

export const listOrders = tryCatchWrapper(async (req: Request, res: Response) => {
  const p = listParams(req)
  const limit = 20
  const from = (p.page - 1) * limit
  const { data, error, count } = await buildListQuery(p, '*, items:order_items(quantity)', true)
    .order('created_at', { ascending: false })
    .range(from, from + limit - 1)
  if (error) throw new Error(error.message)

  // Tab counts (same search + range, so the numbers match the list)
  const counts: Record<string, number> = {}
  await Promise.all(
    Object.keys(ORDER_TABS).map(async tab => {
      const { count: c } = await buildListQuery({ ...p, tab }, 'id', true).limit(1)
      counts[tab] = c ?? 0
    })
  )

  sendSuccess(res, 200, 'Orders', {
    orders: (data ?? []).map((o: any) => ({
      id: o.id,
      orderNumber: o.order_number,
      fullname: o.fullname,
      email: o.email,
      phone: o.phone,
      total: o.total,
      status: o.status as OrderStatus,
      paymentStatus: paymentStatusOf(o.status),
      deliveryMethod: o.delivery_method,
      itemsCount: (o.items ?? []).reduce((s: number, i: { quantity: number }) => s + i.quantity, 0),
      state: o.shipping_address?.state ?? '',
      createdAt: o.created_at,
    })),
    counts,
    pagination: { page: p.page, limit, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / limit)) },
  })
})

export const exportOrders = tryCatchWrapper(async (req: Request, res: Response) => {
  const p = listParams(req)
  const { data, error } = await buildListQuery(p, '*, items:order_items(product_name, size, color, quantity)').order('created_at', { ascending: false }).limit(10000)
  if (error) throw new Error(error.message)
  sendCsv(
    res,
    `fbi-orders-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Order', 'Date', 'Customer', 'Email', 'Phone', 'Items', 'Subtotal', 'Discount', 'Delivery', 'Total', 'Payment', 'Status', 'Delivery method', 'State', 'City', 'Tracking'],
    (data ?? []).map((o: any) => [
      o.order_number,
      o.created_at,
      o.fullname,
      o.email,
      o.phone,
      (o.items ?? []).map((i: any) => `${i.quantity}× ${i.product_name} (${i.color}/${i.size})`).join('; '),
      o.subtotal,
      o.discount,
      o.delivery_fee,
      o.total,
      paymentStatusOf(o.status),
      o.status,
      o.delivery_method,
      o.shipping_address?.state,
      o.shipping_address?.city,
      o.tracking_number,
    ])
  )
})

/** Order detail + what the side cards need: customer lifetime stats, returns. */
export const getOrderDetail = tryCatchWrapper(async (req: Request, res: Response) => {
  const order = await OrderModel.findById(String(req.params.id))
  const [{ data: history }, { data: returns }, { data: account }] = await Promise.all([
    supabase.from('orders').select('total, status').eq('email', order.email).in('status', ['paid', 'processing', 'shipped', 'delivered']),
    supabase
      .from('return_requests')
      .select('*, items:return_items(quantity, order_item_id)')
      .eq('order_id', order.id)
      .order('created_at', { ascending: false }),
    order.user_id ? supabase.from('users').select('id').eq('id', order.user_id).maybeSingle() : Promise.resolve({ data: null }),
  ])

  sendSuccess(res, 200, 'Order', {
    ...toApiOrder(order),
    paymentStatus: paymentStatusOf(order.status),
    deliveryMethod: (order as any).delivery_method ?? 'standard',
    discountCode: (order as any).discount_code ?? null,
    internalNote: (order as any).internal_note ?? '',
    refundedAmount: (order as any).refunded_amount ?? 0,
    customer: {
      userId: account?.id ?? null,
      ordersCount: history?.length ?? 0,
      lifetimeSpent: (history ?? []).reduce((s, o) => s + o.total, 0),
    },
    returns: (returns ?? []).map((r: any) => ({
      id: r.id,
      status: r.status,
      reason: r.reason,
      note: r.note,
      createdAt: r.created_at,
      items: (r.items ?? []).map((i: any) => ({ orderItemId: i.order_item_id, quantity: i.quantity })),
    })),
  })
})

export const updateOrderNote = tryCatchWrapper(async (req: Request, res: Response) => {
  await OrderModel.patch(String(req.params.id), { internal_note: req.body.note } as any)
  sendSuccess(res, 200, 'Note saved')
})

/**
 * Full or partial refund through Paystack. A full refund moves the order to
 * "refunded" (optionally restocking); a partial one only logs the amount.
 */
export const refundOrder = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const order = await OrderModel.findById(String(req.params.id))
  const { amount, restock, reason } = req.body as { amount: number; restock: boolean; reason?: string }
  const alreadyRefunded = (order as any).refunded_amount ?? 0
  const remaining = order.total - alreadyRefunded

  if (!['paid', 'processing', 'shipped', 'delivered', 'refund_pending'].includes(order.status)) {
    throw new AppError(`A "${order.status}" order can't be refunded`, 400)
  }
  if (amount < 1 || amount > remaining) {
    throw new AppError(`Refund must be between ₦1 and ₦${remaining.toLocaleString('en-NG')}`, 400, [{ path: 'amount', message: 'Too high' }])
  }

  try {
    await PaystackService.refundTransaction(order.paystack_reference, toKobo(amount))
  } catch {
    throw new AppError('Paystack could not start the refund. Try again, or refund from the Paystack dashboard.', 502)
  }

  const full = alreadyRefunded + amount >= order.total
  if (full && restock) {
    await OrderModel.restock(order.id)
    await bumpNamespace('products')
  }
  await OrderModel.setStatus(
    order.id,
    full ? 'refunded' : order.status,
    `${full ? 'Refunded' : 'Partial refund'} ₦${amount.toLocaleString('en-NG')}${reason ? ` — ${reason}` : ''}${full && restock ? ' · items restocked' : ''}`,
    { refunded_amount: alreadyRefunded + amount } as any,
    staff.fullname
  )
  if (full) void EmailService.sendOrderStatus(order.email, order.fullname, order.order_number, 'refunded', { note: reason ?? null })

  sendSuccess(res, 200, full ? 'Order refunded' : 'Partial refund sent', await refreshed(order.id))
})

const refreshed = async (id: string) => toApiOrder(await OrderModel.findById(id))

export const updateReturn = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const { status } = req.body as { status: 'approved' | 'rejected' | 'refunded' }
  const { data: ret, error } = await supabase
    .from('return_requests')
    .update({ status, resolved_by: staff.id, resolved_at: new Date().toISOString() })
    .eq('id', String(req.params.id))
    .select('order_id')
    .single()
  if (error || !ret) throw new AppError('Return not found', 404)
  await supabase.from('order_events').insert({ order_id: ret.order_id, status: `return_${status}`, note: `Return ${status}`, actor: staff.fullname })
  sendSuccess(res, 200, `Return ${status}`)
})

/** Invoice data: order + business details from Store settings. */
export const getInvoice = tryCatchWrapper(async (req: Request, res: Response) => {
  const order = await OrderModel.findById(String(req.params.id))
  const settings = await SettingsModel.get()
  const year = new Date(order.created_at).getFullYear()
  const vat = settings.vatInclusive ? Math.round((order.total * settings.vatRate) / (100 + settings.vatRate)) : Math.round((order.total * settings.vatRate) / 100)
  sendSuccess(res, 200, 'Invoice', {
    invoiceNumber: `INV-${year}-${order.order_number.replace(/^FBI-/, '')}`,
    order: toApiOrder(order),
    deliveryMethod: (order as any).delivery_method ?? 'standard',
    discountCode: (order as any).discount_code ?? null,
    store: { name: settings.storeName, address: settings.businessAddress, email: settings.supportEmail, phone: settings.supportPhone },
    vat: { rate: settings.vatRate, inclusive: settings.vatInclusive, amount: vat },
  })
})

/** Customer side (used by the account page): request a return within 7 days of delivery. */
export const createReturnRequest = tryCatchWrapper(async (req: Request, res: Response) => {
  const userId = req.session.userId!
  const order = await OrderModel.findByNumber(String(req.params.orderNumber).toUpperCase())
  const { data: user } = await supabase.from('users').select('email').eq('id', userId).single()
  if (!order || (order.user_id !== userId && order.email !== user?.email)) throw new AppError('Order not found', 404)
  if (order.status !== 'delivered') throw new AppError('Returns open once your order has been delivered', 400)

  const deliveredAt = [...(order.events ?? [])].reverse().find(e => e.status === 'delivered')?.created_at ?? order.created_at
  if (Date.now() - new Date(deliveredAt).getTime() > 7 * 24 * 60 * 60 * 1000) throw new AppError('The 7-day return window for this order has closed', 400)

  const { data: open } = await supabase.from('return_requests').select('id').eq('order_id', order.id).in('status', ['requested', 'approved']).limit(1)
  if (open?.length) throw new AppError('You already have a return in progress for this order', 409)

  const { items, reason, note } = req.body as { items: { orderItemId: string; quantity: number }[]; reason: string; note?: string }
  const valid = new Map((order.items ?? []).map(i => [i.id, i.quantity] as const))
  if (!items.every(i => valid.has(i.orderItemId) && i.quantity <= (valid.get(i.orderItemId) ?? 0))) throw new AppError('Choose items from this order', 400)

  const { data: created, error } = await supabase.from('return_requests').insert({ order_id: order.id, user_id: userId, reason, note: note ?? null }).select('id').single()
  if (error || !created) throw new Error(error?.message ?? 'Could not create return')
  await supabase.from('return_items').insert(items.map(i => ({ return_id: created.id, order_item_id: i.orderItemId, quantity: i.quantity })))
  await supabase.from('order_events').insert({ order_id: order.id, status: 'return_requested', note: reason, actor: 'Customer' })
  logger.info({ order: order.order_number }, 'Return requested')
  sendSuccess(res, 201, "Return requested. We'll email you within 1 working day.")
})
