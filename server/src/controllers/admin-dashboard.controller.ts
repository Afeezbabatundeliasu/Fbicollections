import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import { sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'

const PAID = ['paid', 'processing', 'shipped', 'delivered']
const RANGES = { '7d': 7, '30d': 30, '90d': 90 } as const
type RangeKey = keyof typeof RANGES

/** Lagos calendar day (UTC+1, no DST) for bucketing. */
const lagosDay = (d: Date) => new Date(d.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10)

const pct = (now: number, prev: number) => (prev === 0 ? (now === 0 ? 0 : null) : Math.round(((now - prev) / prev) * 1000) / 10)

export const parseRange = (raw: unknown): { key: RangeKey; days: number; from: Date; prevFrom: Date } => {
  const key = (Object.keys(RANGES).includes(String(raw)) ? raw : '30d') as RangeKey
  const days = RANGES[key]
  const now = new Date()
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
  const prevFrom = new Date(from.getTime() - days * 24 * 60 * 60 * 1000)
  return { key, days, from, prevFrom }
}

/**
 * A01 dashboard. One request returns everything on the page: KPIs with
 * % change vs the previous period, daily revenue bars, top products,
 * recent orders and low stock.
 */
export const getDashboard = tryCatchWrapper(async (req: Request, res: Response) => {
  const { key, days, from, prevFrom } = parseRange(req.query.range)

  const [ordersRes, sessionsRes, recentRes, lowStockRes, fulfilRes, reviewsRes] = await Promise.all([
    supabase.from('orders').select('id, total, created_at').in('status', PAID).gte('created_at', prevFrom.toISOString()).limit(20000),
    supabase.from('daily_sessions').select('day').gte('day', lagosDay(prevFrom)).limit(100000),
    supabase
      .from('orders')
      .select('id, order_number, fullname, total, status, created_at, items:order_items(quantity)')
      .neq('status', 'failed')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase.from('inventory_rows').select('variant_id, product_name, product_slug, size, color, stock, image_url').eq('is_active', true).neq('stock_state', 'ok').order('stock').limit(6),
    supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['paid', 'processing']),
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ])
  if (ordersRes.error) throw new Error(ordersRes.error.message)

  const orders = ordersRes.data ?? []
  const current = orders.filter(o => new Date(o.created_at) >= from)
  const previous = orders.filter(o => new Date(o.created_at) < from)
  const sum = (list: typeof orders) => list.reduce((s, o) => s + o.total, 0)

  const fromDay = lagosDay(from)
  const sessions = sessionsRes.data ?? []
  const sessionsNow = sessions.filter(s => s.day >= fromDay).length
  const sessionsPrev = sessions.length - sessionsNow

  const revenue = sum(current)
  const revenuePrev = sum(previous)
  const aov = current.length ? Math.round(revenue / current.length) : 0
  const aovPrev = previous.length ? Math.round(revenuePrev / previous.length) : 0
  const conversion = sessionsNow ? Math.round((current.length / sessionsNow) * 1000) / 10 : null
  const conversionPrev = sessionsPrev ? Math.round((previous.length / sessionsPrev) * 1000) / 10 : null

  // Daily series (one bar per Lagos day)
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000) // last bar = today
    return { date: lagosDay(d), revenue: 0, orders: 0 }
  })
  const byDay = new Map(series.map(p => [p.date, p] as const))
  for (const o of current) {
    const p = byDay.get(lagosDay(new Date(o.created_at)))
    if (p) {
      p.revenue += o.total
      p.orders += 1
    }
  }

  // Top products by revenue in range
  const ids = current.map(o => o.id)
  const top: Record<string, { productId: string; name: string; slug: string; imageUrl: string | null; sold: number; revenue: number }> = {}
  for (let i = 0; i < ids.length; i += 500) {
    const { data: items } = await supabase.from('order_items').select('product_id, product_name, product_slug, image_url, quantity, unit_price').in('order_id', ids.slice(i, i + 500))
    for (const it of items ?? []) {
      const k = it.product_id ?? it.product_slug
      top[k] ??= { productId: it.product_id, name: it.product_name, slug: it.product_slug, imageUrl: it.image_url, sold: 0, revenue: 0 }
      top[k].sold += it.quantity
      top[k].revenue += it.quantity * it.unit_price
    }
  }

  sendSuccess(res, 200, 'Dashboard', {
    range: key,
    kpis: {
      revenue: { value: revenue, change: pct(revenue, revenuePrev) },
      orders: { value: current.length, change: pct(current.length, previous.length) },
      aov: { value: aov, change: pct(aov, aovPrev) },
      conversion: { value: conversion, change: conversion !== null && conversionPrev !== null ? Math.round((conversion - conversionPrev) * 10) / 10 : null },
    },
    series,
    topProducts: Object.values(top).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    recentOrders: (recentRes.data ?? []).map((o: any) => ({
      id: o.id,
      orderNumber: o.order_number,
      fullname: o.fullname,
      total: o.total,
      status: o.status,
      itemsCount: (o.items ?? []).reduce((s: number, i: { quantity: number }) => s + i.quantity, 0),
      createdAt: o.created_at,
    })),
    lowStock: (lowStockRes.data ?? []).map((v: any) => ({
      variantId: v.variant_id,
      productName: v.product_name,
      productSlug: v.product_slug,
      size: v.size,
      color: v.color,
      stock: v.stock,
      imageUrl: v.image_url,
    })),
    ordersToFulfil: fulfilRes.count ?? 0,
    pendingReviews: reviewsRes.count ?? 0,
  })
})
