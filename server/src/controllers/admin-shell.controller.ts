import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import { permissionsFor, ROLE_LABEL } from '../lib/permissions.js'
import { sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { escapeLike } from '../lib/utils.js'
import { CategoryModel } from '../models/catalog.js'
import type { StaffContext } from '../middlewares/auth.middleware.js'

/**
 * Everything the admin shell needs on every page: who's signed in, what
 * they're allowed to see (drives the sidebar), and the sidebar badge counts.
 */
export const getAdminMe = tryCatchWrapper(async (_req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const [{ count: ordersToFulfil }, { count: pendingReviews }, { data: me }] = await Promise.all([
    supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['paid', 'processing']),
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('users').select('avatar_url').eq('id', staff.id).maybeSingle(),
  ])

  sendSuccess(res, 200, 'OK', {
    id: staff.id,
    fullname: staff.fullname,
    email: staff.email,
    avatarUrl: me?.avatar_url ?? null,
    role: staff.role,
    roleLabel: ROLE_LABEL[staff.role],
    permissions: permissionsFor(staff.role),
    badges: { orders: ordersToFulfil ?? 0, reviews: pendingReviews ?? 0 },
  })
})

/** Topbar search: top matches across orders, products and customers. */
export const adminSearch = tryCatchWrapper(async (req: Request, res: Response) => {
  const raw = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  if (raw.length < 2) return sendSuccess(res, 200, 'OK', { orders: [], products: [], customers: [] })
  const q = escapeLike(raw.replace(/[,()"*]/g, ''))

  const [orders, products, customers] = await Promise.all([
    supabase
      .from('orders')
      .select('id, order_number, fullname, total, status')
      .or(`order_number.ilike.*${q}*,fullname.ilike.*${q}*,email.ilike.*${q}*,phone.ilike.*${q}*`)
      .neq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase.from('products').select('id, name, slug, price, is_active').ilike('search_text', `%${q.toLowerCase()}%`).limit(5),
    supabase
      .from('users')
      .select('id, fullname, email, phone')
      .eq('role', 'customer')
      .or(`fullname.ilike.*${q}*,email.ilike.*${q}*,phone.ilike.*${q}*`)
      .limit(5),
  ])

  sendSuccess(res, 200, 'OK', {
    orders: (orders.data ?? []).map(o => ({ id: o.id, orderNumber: o.order_number, fullname: o.fullname, total: o.total, status: o.status })),
    products: (products.data ?? []).map(p => ({ id: p.id, name: p.name, slug: p.slug, price: p.price, isActive: p.is_active })),
    customers: (customers.data ?? []).map(c => ({ id: c.id, fullname: c.fullname, email: c.email, phone: c.phone })),
  })
})

/**
 * Bell menu: derived from live data rather than a notifications table —
 * newest paid orders, variants below their threshold, reviews waiting.
 */
export const adminNotifications = tryCatchWrapper(async (_req: Request, res: Response) => {
  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const [orders, lowStock, reviews] = await Promise.all([
    supabase.from('orders').select('id, order_number, fullname, total, paid_at').eq('status', 'paid').gte('paid_at', since).order('paid_at', { ascending: false }).limit(6),
    supabase
      .from('product_variants')
      .select('id, size, color, stock, product:products!inner(name, is_active, low_stock_threshold)')
      .lte('stock', 3)
      .eq('product.is_active', true)
      .order('stock')
      .limit(6),
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ])

  const items = [
    ...(orders.data ?? []).map(o => ({
      id: `order-${o.id}`,
      kind: 'order' as const,
      title: `New order ${o.order_number}`,
      body: `${o.fullname} · ₦${Number(o.total).toLocaleString('en-NG')}`,
      href: `/admin/orders/${o.id}`,
      at: o.paid_at as string,
    })),
    ...(lowStock.data ?? []).map((v: any) => ({
      id: `stock-${v.id}`,
      kind: 'stock' as const,
      title: v.stock === 0 ? `${v.product.name} is sold out` : `${v.product.name} is low`,
      body: `${v.color} / ${v.size} · ${v.stock} left`,
      href: '/admin/inventory',
      at: null,
    })),
    ...((reviews.count ?? 0) > 0
      ? [{ id: 'reviews', kind: 'review' as const, title: `${reviews.count} review(s) waiting`, body: 'Approve or reject before they go live', href: '/admin/reviews', at: null }]
      : []),
  ]
  sendSuccess(res, 200, 'OK', { items, unread: (orders.data?.length ?? 0) + (reviews.count ? 1 : 0) })
})

export const adminListCategories = tryCatchWrapper(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, 'Categories', await CategoryModel.list({ includeInactive: true }))
})
