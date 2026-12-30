import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import { bumpNamespace } from '../lib/cache.js'
import { sendCsv } from '../lib/csv.js'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import { productQuerySchema } from '../lib/schemaValidation.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { escapeLike, slugify } from '../lib/utils.js'
import type { StaffContext } from '../middlewares/auth.middleware.js'
import { CategoryModel } from '../models/catalog.js'
import { ProductModel } from '../models/product.js'

// ───────────────────────── Products (A02) ─────────────────────────

/** List with tab counts (all/active/draft/low/out) for the Products screen. */
export const listProducts = tryCatchWrapper(async (req: Request, res: Response) => {
  const query = productQuerySchema.parse({ limit: 20, ...req.query })
  const result = await ProductModel.list(query, { includeInactive: true })

  const count = async (apply: (q: any) => any) => {
    const { count: c } = await apply(supabase.from('product_catalog').select('id', { count: 'exact', head: true }))
    return c ?? 0
  }
  // Tab counts. Archived products are counted only in their own tab.
  const live = (q: any) => q.is('archived_at', null)
  const [all, active, draft, low, out, archived, variants, history] = await Promise.all([
    count(q => live(q)),
    count(q => live(q).eq('is_active', true)),
    count(q => live(q).eq('is_active', false)),
    count(q => live(q).gt('total_stock', 0).lte('total_stock', 9)),
    count(q => live(q).eq('total_stock', 0)),
    count(q => q.not('archived_at', 'is', null)),
    supabase.from('product_variants').select('id', { count: 'exact', head: true }).then(r => r.count ?? 0),
    ProductModel.withHistory(result.products.map(p => p.id)),
  ])
  // canDelete: no orders, reviews or stock history, so a permanent delete loses nothing
  const products = result.products.map(p => ({ ...p, canDelete: !history.has(p.id) }))
  sendSuccess(res, 200, 'Products', { ...result, products, counts: { all, active, draft, low, out, archived }, totals: { products: all, variants } })
})

const assertSkus = async (variants: { id?: string; sku: string }[], productId?: string) => {
  const clashes = await ProductModel.skuClashes(variants, productId)
  if (clashes.length) {
    throw new AppError(
      'Some SKUs are already used. Each SKU must be unique.',
      409,
      clashes.map(i => ({ path: `variants.${i}.sku`, message: 'SKU already in use' }))
    )
  }
}

export const createProduct = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  await assertSkus(req.body.variants)
  const created = await ProductModel.create(req.body)
  await ProductModel.setEditor(created.id, staff.id)
  await bumpNamespace('products')
  sendSuccess(res, 201, 'Product created. Add photos next.', await ProductModel.findById(created.id))
})

export const updateProduct = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const id = String(req.params.id)
  await assertSkus(req.body.variants, id)
  await ProductModel.update(id, req.body)
  await ProductModel.setEditor(id, staff.id)
  await bumpNamespace('products')
  sendSuccess(res, 200, 'Product saved', await ProductModel.findById(id))
})

/** Copy a product as a draft (no photos; SKUs get a -COPY suffix). */
/**
 * Bulk sale. start: price = X% off the original (kept as the crossed-out "was" price),
 * rounded to ₦100. end: original price back. Runs in Postgres (apply_sale / end_sale).
 */
export const bulkSale = tryCatchWrapper(async (req: Request, res: Response) => {
  const { action, scope, productIds, categorySlug, percent } = req.body as {
    action: 'start' | 'end'
    scope: 'ids' | 'category' | 'all'
    productIds: string[]
    categorySlug?: string
    percent?: number
  }

  let ids = productIds
  if (scope !== 'ids') {
    let q = supabase.from('products').select('id').eq('is_active', true)
    if (scope === 'category') {
      const { data: cat } = await supabase.from('categories').select('id').eq('slug', categorySlug!).maybeSingle()
      if (!cat) throw new AppError('Category not found', 404)
      const { data: kids } = await supabase.from('categories').select('id').eq('parent_id', cat.id)
      q = q.in('category_id', [cat.id, ...(kids ?? []).map(k => k.id)])
    }
    const { data, error } = await q
    if (error) throw new Error(error.message)
    ids = (data ?? []).map(p => p.id)
  }
  if (!ids.length) throw new AppError('No products to update', 400)

  const { data: changed, error } =
    action === 'start' ? await supabase.rpc('apply_sale', { p_ids: ids, p_percent: percent! }) : await supabase.rpc('end_sale', { p_ids: ids })
  if (error) throw new AppError(error.message, 400)
  await bumpNamespace('products')

  const n = Number(changed) || 0
  const noun = `product${n === 1 ? '' : 's'}`
  const { data: st } = await supabase.from('store_settings').select('promo_active').eq('id', 1).single()
  const live = st?.promo_active !== false
  sendSuccess(
    res,
    200,
    action === 'start'
      ? `Promo price set to ${percent}% off on ${n} ${noun}${live ? '' : ' (shows when you turn Promo prices on)'}`
      : `Promo price cleared on ${n} ${noun}`,
    { changed: n }
  )
})

/**
 * Bulk actions on selected products: show (active), hide (draft), archive, restore
 * (back to draft) or delete. Delete skips any product with orders, reviews or stock
 * history and says which were kept.
 */
export const bulkProducts = tryCatchWrapper(async (req: Request, res: Response) => {
  const { action, ids } = req.body as { action: 'show' | 'hide' | 'archive' | 'restore' | 'delete'; ids: string[] }
  const plural = (n: number) => `${n} product${n === 1 ? '' : 's'}`

  if (action === 'delete') {
    const history = await ProductModel.withHistory(ids)
    const deletable = ids.filter(id => !history.has(id))
    const kept = ids.filter(id => history.has(id))
    if (deletable.length) await ProductModel.destroy(deletable)
    await bumpNamespace('products')
    const keptNote = kept.length ? ` ${plural(kept.length)} kept because they have orders, reviews or stock history. Archive those instead.` : ''
    if (!deletable.length) throw new AppError(`Nothing deleted.${keptNote}`, 409)
    return sendSuccess(res, 200, `Deleted ${plural(deletable.length)}.${keptNote}`, { deleted: deletable.length, kept: kept.length })
  }

  if (action === 'show') await ProductModel.setActive(ids, true)
  if (action === 'hide') await ProductModel.setActive(ids, false)
  if (action === 'archive') await ProductModel.archive(ids)
  if (action === 'restore') await ProductModel.restore(ids)
  await bumpNamespace('products')
  const done = { show: 'now showing on the store', hide: 'hidden (moved to Draft)', archive: 'archived', restore: 'restored to Draft' }[action]
  sendSuccess(res, 200, `${plural(ids.length)} ${done}`, { changed: ids.length })
})

export const duplicateProduct = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const p = await ProductModel.findById(String(req.params.id))
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase()
  const copy = await ProductModel.create({
    name: `${p.name} (copy)`,
    description: p.description,
    details: p.details,
    categoryId: p.categoryId!,
    price: p.regularPrice,
    promoPrice: p.promoPrice ?? null,
    costPrice: p.costPrice,
    tags: p.tags,
    occasions: p.occasions,
    collections: p.collections,
    isFeatured: false,
    isActive: false,
    publishAt: null,
    trackQuantity: p.trackQuantity,
    continueSelling: p.continueSelling,
    lowStockThreshold: p.lowStockThreshold,
    fitFrom: p.fitFrom,
    fitTo: p.fitTo,
    variants: p.variants.map(v => ({ size: v.size, color: v.color, colorHex: v.colorHex, sku: `${v.sku}-${suffix}`, stock: 0 })),
  } as any)
  await ProductModel.setEditor(copy.id, staff.id)
  await bumpNamespace('products')
  sendSuccess(res, 201, 'Draft copy created', copy)
})

// ───────────────────────── Categories ─────────────────────────

export const listCategories = tryCatchWrapper(async (_req: Request, res: Response) => {
  const categories = await CategoryModel.list({ includeInactive: true })
  const { data } = await supabase.from('products').select('category_id')
  const counts = new Map<string, number>()
  for (const r of data ?? []) if (r.category_id) counts.set(r.category_id, (counts.get(r.category_id) ?? 0) + 1)
  sendSuccess(
    res,
    200,
    'Categories',
    categories.map(c => ({
      ...c,
      productCount: (counts.get(c.id) ?? 0) + categories.filter(ch => ch.parentId === c.id).reduce((s, ch) => s + (counts.get(ch.id) ?? 0), 0),
    }))
  )
})

const categoryRow = (b: any) => ({
  name: b.name,
  description: b.description,
  parent_id: b.parentId,
  is_active: b.isActive,
  show_in_nav: b.showInNav,
  sort: b.sort,
})

export const createCategory = tryCatchWrapper(async (req: Request, res: Response) => {
  const slug = slugify(req.body.name)
  const { data: clash } = await supabase.from('categories').select('id').eq('slug', slug).maybeSingle()
  if (clash) throw new AppError('A category with this name already exists', 409, [{ path: 'name', message: 'Already exists' }])
  const { data, error } = await supabase
    .from('categories')
    .insert({ ...categoryRow(req.body), slug })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  await bumpNamespace('categories')
  sendSuccess(res, 201, 'Category created', data)
})

export const updateCategory = tryCatchWrapper(async (req: Request, res: Response) => {
  const id = String(req.params.id)
  if (req.body.parentId === id) throw new AppError("A category can't be its own parent", 400, [{ path: 'parentId', message: 'Choose another parent' }])
  const { error } = await supabase.from('categories').update(categoryRow(req.body)).eq('id', id)
  if (error) throw new Error(error.message)
  await Promise.all([bumpNamespace('categories'), bumpNamespace('products')])
  sendSuccess(res, 200, 'Category saved')
})

export const deleteCategory = tryCatchWrapper(async (req: Request, res: Response) => {
  const id = String(req.params.id)
  const [{ count: products }, { count: children }] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('category_id', id),
    supabase.from('categories').select('id', { count: 'exact', head: true }).eq('parent_id', id),
  ])
  if (products || children) throw new AppError('Move its products and sub-categories first. Only empty categories can be deleted.', 409)
  await supabase.from('categories').delete().eq('id', id)
  await bumpNamespace('categories')
  sendSuccess(res, 200, 'Category deleted')
})

// ───────────────────────── Inventory (A05) ─────────────────────────

const inventoryQuery = (tab: string, q?: string, select = '*', count = false) => {
  let query = supabase.from('inventory_rows').select(select, count ? { count: 'exact' } : undefined)
  if (tab === 'low') query = query.eq('stock_state', 'low')
  if (tab === 'out') query = query.eq('stock_state', 'out')
  if (tab === 'incoming') query = query.gt('incoming_qty', 0)
  if (q) query = query.ilike('search_text', `%${escapeLike(q.toLowerCase())}%`)
  return query
}

export const listInventory = tryCatchWrapper(async (req: Request, res: Response) => {
  const tab = ['all', 'low', 'out', 'incoming'].includes(String(req.query.tab)) ? String(req.query.tab) : 'all'
  const q = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : undefined
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = 25
  // sort=name: grouped by product (the "Sold in store" screen); default: lowest stock first
  const byName = req.query.sort === 'name'
  const base = inventoryQuery(tab, q, '*', true)
  const { data, error, count } = await (byName ? base.order('product_name').order('color').order('size') : base.order('stock', { ascending: true }).order('product_name'))
    .range((page - 1) * limit, page * limit - 1)
  if (error) throw new Error(error.message)

  const counts: Record<string, number> = {}
  await Promise.all(
    ['all', 'low', 'out', 'incoming'].map(async t => {
      const { count: c } = await inventoryQuery(t, q, 'variant_id', true).limit(1)
      counts[t] = c ?? 0
    })
  )

  sendSuccess(res, 200, 'Inventory', {
    rows: (data ?? []).map((r: any) => ({
      variantId: r.variant_id,
      productId: r.product_id,
      productName: r.product_name,
      productSlug: r.product_slug,
      imageUrl: r.image_url,
      size: r.size,
      color: r.color,
      sku: r.sku,
      stock: r.stock,
      incomingQty: r.incoming_qty,
      incomingDue: r.incoming_due,
      stockState: r.stock_state,
      isActive: r.is_active,
      lowStockThreshold: r.low_stock_threshold,
    })),
    counts,
    pagination: { page, limit, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / limit)) },
  })
})

export const exportInventory = tryCatchWrapper(async (req: Request, res: Response) => {
  const tab = String(req.query.tab ?? 'all')
  const { data } = await inventoryQuery(tab).order('product_name').limit(10000)
  sendCsv(
    res,
    `fbi-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Product', 'SKU', 'Colour', 'Size', 'In stock', 'Incoming', 'Due', 'State'],
    (data ?? []).map((r: any) => [r.product_name, r.sku, r.color, r.size, r.stock, r.incoming_qty, r.incoming_due, r.stock_state])
  )
})

/**
 * One endpoint for the three stock actions:
 *  adjust  → +/- change (correction)   receive → +qty (received, clears incoming)   count → set exact number
 */
export const adjustStock = tryCatchWrapper(async (req: Request, res: Response) => {
  const staff = res.locals.staff as StaffContext
  const variantId = String(req.params.variantId)
  const { mode, quantity, note } = req.body as { mode: 'adjust' | 'receive' | 'count' | 'store_sale'; quantity: number; note?: string }

  const { data: v } = await supabase.from('product_variants').select('stock, incoming_qty').eq('id', variantId).single()
  if (!v) throw new AppError('Variant not found', 404)

  let change = quantity
  let reason = 'correction'
  if (mode === 'receive') {
    if (quantity < 1) throw new AppError('Enter how many arrived', 400, [{ path: 'quantity', message: 'At least 1' }])
    reason = 'received'
  }
  if (mode === 'count') {
    if (quantity < 0) throw new AppError("Count can't be negative", 400, [{ path: 'quantity', message: '0 or more' }])
    change = quantity - v.stock
    reason = 'count'
  }
  if (mode === 'store_sale') {
    // Walk-in customer: take it off so the website can't sell a piece that has left the shop
    if (quantity < 1) throw new AppError('Enter how many were sold', 400, [{ path: 'quantity', message: 'At least 1' }])
    if (v.stock < 1) throw new AppError('Already sold out on the website', 409)
    if (quantity > v.stock) throw new AppError(`Only ${v.stock} left on the website`, 409)
    change = -quantity
    reason = 'sale'
  }
  if (change === 0) return sendSuccess(res, 200, 'No change', { stock: v.stock })

  const { data: stock, error } = await supabase.rpc('adjust_stock', {
    p_variant_id: variantId,
    p_change: change,
    p_reason: reason,
    p_note: note ?? (mode === 'store_sale' ? 'Sold in store' : null),
    p_user_id: staff.id,
  })
  if (error) throw new Error(error.message)
  if (mode === 'receive' && v.incoming_qty > 0) {
    const left = Math.max(0, v.incoming_qty - quantity)
    await supabase
      .from('product_variants')
      .update({ incoming_qty: left, ...(left === 0 && { incoming_due: null }) })
      .eq('id', variantId)
  }
  // The website reads stock through the products cache: clearing it here is what makes the
  // shop show the new stock (or "Sold out") on the very next page load
  await bumpNamespace('products')
  sendSuccess(res, 200, mode === 'store_sale' ? `Sold ${quantity} in store · ${stock} left on the website` : 'Stock updated', { stock })
})

export const setIncoming = tryCatchWrapper(async (req: Request, res: Response) => {
  const { incomingQty, incomingDue } = req.body
  await supabase
    .from('product_variants')
    .update({ incoming_qty: incomingQty, incoming_due: incomingQty ? incomingDue : null })
    .eq('id', String(req.params.variantId))
  sendSuccess(res, 200, 'Incoming stock saved')
})

export const stockHistory = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data } = await supabase
    .from('stock_movements')
    .select('id, change, reason, note, created_at, user:users(fullname), order:orders(order_number)')
    .eq('variant_id', String(req.params.variantId))
    .order('created_at', { ascending: false })
    .limit(50)
  sendSuccess(
    res,
    200,
    'History',
    (data ?? []).map((m: any) => ({
      id: m.id,
      change: m.change,
      reason: m.reason,
      note: m.note,
      by: m.user?.fullname ?? (m.reason === 'sale' ? 'Customer order' : 'System'),
      orderNumber: m.order?.order_number ?? null,
      at: m.created_at,
    }))
  )
})

/** GET /admin/promo: the "Promo prices" switch and how many products have a promo price. */
export const getPromo = tryCatchWrapper(async (_req: Request, res: Response) => {
  const [{ data: st, error }, { count }] = await Promise.all([
    supabase.from('store_settings').select('promo_active').eq('id', 1).single(),
    supabase.from('products').select('id', { count: 'exact', head: true }).not('promo_price', 'is', null).is('archived_at', null),
  ])
  if (error) throw new AppError('Run migration 0012 (promo switch) in Supabase first', 500)
  sendSuccess(res, 200, 'Promo prices', { active: st?.promo_active !== false, withPromo: count ?? 0 })
})

/** PUT /admin/promo { active }: shows every promo price, or every normal price, store-wide. */
export const setPromo = tryCatchWrapper(async (req: Request, res: Response) => {
  const active = Boolean((req.body as { active: boolean }).active)
  const { data, error } = await supabase.rpc('set_promo_active', { p_active: active })
  if (error) throw new AppError(error.message, 400)
  await bumpNamespace('products')
  const n = Number(data) || 0
  sendSuccess(
    res,
    200,
    active ? `Promo prices are on: ${n} product${n === 1 ? '' : 's'} now show their promo price` : 'Promo prices are off: every product shows its normal price',
    { active, withPromo: n }
  )
})
