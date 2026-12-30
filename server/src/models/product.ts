import { supabase } from '../config/database.js'
import { AppError } from '../lib/responseHandler.js'
import { FREE_SIZE, type ProductInput, type ProductQuery } from '../lib/schemaValidation.js'
import { escapeLike, slugify } from '../lib/utils.js'
import { unwrap } from './helpers.js'

export const LOW_STOCK_THRESHOLD = 3

// ───── API shapes (what the client sees) ─────
export interface ProductCard {
  id: string
  name: string
  slug: string
  price: number
  compareAtPrice: number | null
  imageUrl: string | null
  hoverImageUrl: string | null
  categorySlug: string | null
  categoryName: string | null
  parentCategorySlug: string | null
  parentCategoryName: string | null
  colors: string[]
  sizes: string[]
  sizesInStock: string[]
  totalStock: number
  ratingAvg: number
  ratingCount: number
  isFeatured: boolean
  isActive: boolean
  isLive: boolean
  occasions: string[]
  createdAt: string
  /** Set when retired (Archived tab); null for active and draft products */
  archivedAt: string | null
}

export interface ProductVariant {
  id: string
  size: string
  color: string
  colorHex: string
  sku: string
  stock: number
  incomingQty: number
  incomingDue: string | null
}

export interface ProductDetail extends Omit<ProductCard, 'imageUrl' | 'hoverImageUrl' | 'colors' | 'sizes' | 'sizesInStock' | 'totalStock' | 'isLive'> {
  /** Admin: normal price (always kept) and optional promo price */
  regularPrice: number
  promoPrice: number | null
  description: string
  details: string[]
  tags: string[]
  collections: string[]
  costPrice: number | null
  publishAt: string | null
  trackQuantity: boolean
  continueSelling: boolean
  lowStockThreshold: number
  /** Free size: fits UK fitFrom–fitTo (both null when not set) */
  fitFrom: number | null
  fitTo: number | null
  updatedAt: string
  updatedByName: string | null
  categoryId: string | null
  images: { id: string; url: string; publicId: string | null; alt: string; sort: number }[]
  variants: ProductVariant[]
}

const CARD_COLUMNS =
  'id,name,slug,price,compare_at_price,image_url,hover_image_url,category_slug,category_name,parent_category_slug,parent_category_name,colors,sizes,sizes_in_stock,total_stock,rating_avg,rating_count,is_featured,is_active,is_live,occasions,created_at,archived_at'

export const toCard = (r: Record<string, any>): ProductCard => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  price: r.price,
  compareAtPrice: r.compare_at_price,
  imageUrl: r.image_url,
  hoverImageUrl: r.hover_image_url,
  categorySlug: r.category_slug,
  categoryName: r.category_name,
  parentCategorySlug: r.parent_category_slug,
  parentCategoryName: r.parent_category_name,
  colors: r.colors ?? [],
  sizes: r.sizes ?? [],
  sizesInStock: r.sizes_in_stock ?? [],
  totalStock: r.total_stock ?? 0,
  ratingAvg: Number(r.rating_avg ?? 0),
  ratingCount: r.rating_count ?? 0,
  isFeatured: r.is_featured,
  isActive: r.is_active,
  isLive: r.is_live,
  occasions: r.occasions ?? [],
  createdAt: r.created_at,
  archivedAt: r.archived_at ?? null,
})

const toDetail = (r: Record<string, any>): ProductDetail => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  price: r.price,
  compareAtPrice: r.compare_at_price,
  regularPrice: r.regular_price ?? r.price,
  promoPrice: r.promo_price ?? null,
  categoryId: r.category_id,
  categorySlug: r.category?.slug ?? null,
  categoryName: r.category?.name ?? null,
  parentCategorySlug: r.category?.parent?.slug ?? null,
  parentCategoryName: r.category?.parent?.name ?? null,
  occasions: r.occasions ?? [],
  collections: r.collections ?? [],
  costPrice: r.cost_price,
  publishAt: r.publish_at,
  trackQuantity: r.track_quantity,
  continueSelling: r.continue_selling,
  lowStockThreshold: r.low_stock_threshold,
  fitFrom: r.fit_from ?? null,
  fitTo: r.fit_to ?? null,
  updatedAt: r.updated_at,
  updatedByName: r.editor?.fullname ?? null,
  ratingAvg: Number(r.rating_avg ?? 0),
  ratingCount: r.rating_count ?? 0,
  isFeatured: r.is_featured,
  isActive: r.is_active,
  archivedAt: r.archived_at ?? null,
  createdAt: r.created_at,
  description: r.description,
  details: r.details ?? [],
  tags: r.tags ?? [],
  images: [...(r.images ?? [])]
    .sort((a, b) => a.sort - b.sort)
    .map(i => ({ id: i.id, url: i.url, publicId: i.public_id, alt: i.alt || r.name, sort: i.sort })),
  variants: [...(r.variants ?? [])]
    .map(v => ({ id: v.id, size: v.size, color: v.color, colorHex: v.color_hex, sku: v.sku, stock: v.stock, incomingQty: v.incoming_qty ?? 0, incomingDue: v.incoming_due ?? null }))
    .sort((a, b) => a.color.localeCompare(b.color) || sizeRank(a.size) - sizeRank(b.size)),
})

/** UK numbers first (6, 8, 10…), then letters XXS→5XL, then anything else. Matches client/src/lib/sizes.ts. */
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL']
export const sizeRank = (size: string) => {
  if (/^\d+$/.test(size.trim())) return Number(size)
  if (/^\d+\/\d+$/.test(size.trim())) return Number(size.split('/')[0]) + 0.5 // double size "8/10" sits between 8 and 10
  const i = SIZE_ORDER.indexOf(size.toUpperCase())
  if (i >= 0) return 100 + i
  return /^free[\s-]?size$/i.test(size.trim()) ? 500 : 1000
}

/** A shopper filtering by "10" should also see double sizes that fit a 10 ("8/10", "10/12"). */
export const withPairedSizes = (sizes: string[]) => {
  const out = new Set(sizes)
  for (const s of sizes) {
    if (!/^\d+$/.test(s.trim())) continue
    const n = Number(s)
    out.add(`${n - 2}/${n}`)
    out.add(`${n}/${n + 2}`)
  }
  return [...out]
}

const DETAIL_SELECT =
  '*, editor:users!products_updated_by_fkey(fullname), category:categories(name,slug,parent:parent_id(name,slug)), images:product_images(id,url,public_id,alt,sort), variants:product_variants(id,size,color,color_hex,sku,stock,incoming_qty,incoming_due)'

export const ProductModel = {
  /** Listing, search and filters — one query against the product_catalog view. */
  async list(q: ProductQuery, opts: { includeInactive?: boolean } = {}) {
    let query = supabase.from('product_catalog').select(CARD_COLUMNS, { count: 'exact' })

    if (!opts.includeInactive) query = query.eq('is_live', true)
    // A top-level slug (dresses) matches all its sub-types; a sub-type slug matches itself.
    if (q.category && q.category !== 'new-in') query = query.or(`category_slug.eq.${q.category},parent_category_slug.eq.${q.category}`)
    if (q.occasion) query = query.contains('occasions', [q.occasion])
    if (q.collection) query = query.contains('collections', [q.collection])
    // Admin: archived products only show in the Archived tab
    if (opts.includeInactive) query = q.status === 'archived' ? query.not('archived_at', 'is', null) : query.is('archived_at', null)
    if (q.status === 'active') query = query.eq('is_active', true)
    if (q.status === 'draft') query = query.eq('is_active', false)
    if (q.lowStock) query = query.lte('total_stock', 3)
    if (q.stock === 'out') query = query.eq('total_stock', 0)
    if (q.stock === 'low') query = query.gt('total_stock', 0).lte('total_stock', LOW_STOCK_THRESHOLD * 3)
    if (q.stock === 'in') query = query.gt('total_stock', LOW_STOCK_THRESHOLD * 3)
    if (q.q) query = query.ilike('search_text', `%${escapeLike(q.q.toLowerCase())}%`)
    if (q.sizes.length) query = query.overlaps('sizes_in_stock', withPairedSizes(q.sizes))
    if (q.colors.length) query = query.overlaps('colors', q.colors)
    if (q.minPrice !== undefined) query = query.gte('price', q.minPrice)
    if (q.maxPrice !== undefined) query = query.lte('price', q.maxPrice)
    if (q.inStock) query = query.gt('total_stock', 0)
    if (q.onSale) query = query.not('compare_at_price', 'is', null)
    if (q.featured) query = query.eq('is_featured', true)
    if (q.category === 'new-in') {
      query = query.gte('created_at', new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString())
    }

    const sorts: Record<ProductQuery['sort'], [string, boolean]> = {
      newest: ['created_at', false],
      price_asc: ['price', true],
      price_desc: ['price', false],
      popular: ['sold_count', false],
      rating: ['rating_avg', false],
    }
    const [column, ascending] = sorts[q.sort]
    query = query.order(column, { ascending }).order('id')

    const from = (q.page - 1) * q.limit
    const { data, error, count } = await query.range(from, from + q.limit - 1)
    if (error) throw new Error(error.message)

    const total = count ?? 0
    return {
      products: (data ?? []).map(toCard),
      pagination: { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) },
    }
  },

  /** Facets for the filter sidebar: every size, colour and the price range in the current category. */
  async facets(category?: string) {
    let query = supabase.from('product_catalog').select('sizes,colors,price').eq('is_live', true)
    if (category && category !== 'new-in') query = query.or(`category_slug.eq.${category},parent_category_slug.eq.${category}`)
    const rows = unwrap(await query) as { sizes: string[]; colors: string[]; price: number }[]
    const sizes = [...new Set(rows.flatMap(r => r.sizes))].sort((a, b) => sizeRank(a) - sizeRank(b))
    const colors = [...new Set(rows.flatMap(r => r.colors))].sort()
    const prices = rows.map(r => r.price)
    return { sizes, colors, minPrice: prices.length ? Math.min(...prices) : 0, maxPrice: prices.length ? Math.max(...prices) : 0 }
  },

  async findBySlug(slug: string, opts: { includeInactive?: boolean } = {}): Promise<ProductDetail> {
    let query = supabase.from('products').select(DETAIL_SELECT).eq('slug', slug)
    if (!opts.includeInactive) query = query.eq('is_active', true).or(`publish_at.is.null,publish_at.lte.${new Date().toISOString()}`)
    return toDetail(unwrap(await query.maybeSingle(), 'This product is no longer available'))
  },

  async findById(id: string): Promise<ProductDetail> {
    return toDetail(unwrap(await supabase.from('products').select(DETAIL_SELECT).eq('id', id).maybeSingle(), 'Product not found'))
  },

  async related(productId: string, categorySlug: string | null, limit = 8) {
    let query = supabase.from('product_catalog').select(CARD_COLUMNS).eq('is_live', true).neq('id', productId).gt('total_stock', 0)
    if (categorySlug) query = query.eq('category_slug', categorySlug)
    const rows = unwrap(await query.order('sold_count', { ascending: false }).limit(limit))
    return rows.map(toCard)
  },

  async findCardsByIds(ids: string[]) {
    if (!ids.length) return []
    const rows = unwrap(await supabase.from('product_catalog').select(CARD_COLUMNS).in('id', ids))
    return rows.map(toCard)
  },

  /** Variants + their product, used to price a cart/checkout on the server (never trust client prices). */
  async findVariantsForCart(variantIds: string[]) {
    if (!variantIds.length) return []
    const rows = unwrap(
      await supabase
        .from('product_variants')
        .select('id,size,color,stock,product:products(id,name,slug,price,compare_at_price,is_active,images:product_images(url,sort))')
        .in('id', variantIds)
    ) as any[]
    return rows.map(v => ({
      variantId: v.id as string,
      size: v.size as string,
      color: v.color as string,
      stock: v.stock as number,
      productId: v.product.id as string,
      name: v.product.name as string,
      slug: v.product.slug as string,
      price: v.product.price as number,
      compareAtPrice: v.product.compare_at_price as number | null,
      isActive: v.product.is_active as boolean,
      imageUrl: ([...(v.product.images ?? [])].sort((a: any, b: any) => a.sort - b.sort)[0]?.url as string) ?? null,
    }))
  },

  // ───── Admin writes ─────
  /** SKUs are unique across the store; returns the indexes of variants whose SKU is taken by another product. */
  async skuClashes(variants: { id?: string; sku: string }[], productId?: string): Promise<number[]> {
    const skus = variants.map(v => v.sku)
    const clashes = new Set<number>()
    skus.forEach((s, i) => skus.indexOf(s) !== i && clashes.add(i))
    const { data } = await supabase.from('product_variants').select('id, sku, product_id').in('sku', skus)
    for (const row of data ?? []) {
      if (productId && row.product_id === productId) continue
      skus.forEach((s, i) => s === row.sku && clashes.add(i))
    }
    return [...clashes]
  },

  async setEditor(id: string, userId: string) {
    await supabase.from('products').update({ updated_by: userId }).eq('id', id)
  },

  async create(input: ProductInput): Promise<ProductDetail> {
    const slug = await uniqueSlug(input.name)
    const product = unwrap(
      await supabase
        .from('products')
        .insert({
          slug,
          ...productRow(input),
        })
        .select('id')
        .single()
    ) as { id: string }

    unwrap(
      await supabase.from('product_variants').insert(
        input.variants.map(v => ({ product_id: product.id, size: v.size, color: v.color, color_hex: v.colorHex, sku: v.sku, stock: v.stock }))
      )
    )
    return this.findById(product.id)
  },

  async update(id: string, input: ProductInput): Promise<ProductDetail> {
    unwrap(
      await supabase
        .from('products')
        .update({
          ...productRow(input),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
    )

    // Upsert sent variants; delete ones the admin removed (order_items keep their snapshot).
    const existing = unwrap(await supabase.from('product_variants').select('id').eq('product_id', id)) as { id: string }[]
    const keepIds = input.variants.filter(v => v.id).map(v => v.id!)
    const removeIds = existing.map(v => v.id).filter(vid => !keepIds.includes(vid))
    if (removeIds.length) unwrap(await supabase.from('product_variants').delete().in('id', removeIds))

    for (const v of input.variants) {
      const row = { product_id: id, size: v.size, color: v.color, color_hex: v.colorHex, sku: v.sku, stock: v.stock }
      if (v.id) unwrap(await supabase.from('product_variants').update(row).eq('id', v.id).eq('product_id', id))
      else unwrap(await supabase.from('product_variants').insert(row))
    }
    return this.findById(id)
  },

  /** Archive = retired: off the store, history kept, can be restored. */
  async archive(ids: string | string[]) {
    unwrap(await supabase.from('products').update({ is_active: false, archived_at: new Date().toISOString() }).in('id', ([] as string[]).concat(ids)))
  },
  /** Back from the archive as a draft, so it can be checked before going live. */
  async restore(ids: string[]) {
    unwrap(await supabase.from('products').update({ archived_at: null, is_active: false }).in('id', ids))
  },
  /** Show on store (active) or hide (draft). Activating also takes it out of the archive. */
  async setActive(ids: string[], active: boolean) {
    unwrap(await supabase.from('products').update(active ? { is_active: true, archived_at: null } : { is_active: false }).in('id', ids))
  },
  /**
   * Which of these products have history that a delete would destroy:
   * orders, reviews or stock adjustments. Only products with none can be deleted.
   */
  async withHistory(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set()
    const [orders, reviews, variants] = await Promise.all([
      supabase.from('order_items').select('product_id').in('product_id', ids),
      supabase.from('reviews').select('product_id').in('product_id', ids),
      supabase.from('product_variants').select('id,product_id').in('product_id', ids),
    ])
    for (const r of [orders, reviews, variants]) if (r.error) throw new Error(r.error.message)
    const used = new Set<string>([...(orders.data ?? []), ...(reviews.data ?? [])].map(r => r.product_id as string))
    const variantProduct = new Map<string, string>((variants.data ?? []).map(v => [v.id as string, v.product_id as string] as const))
    if (variantProduct.size) {
      const moves = await supabase.from('stock_movements').select('variant_id').in('variant_id', [...variantProduct.keys()])
      if (moves.error) throw new Error(moves.error.message)
      for (const m of moves.data ?? []) used.add(variantProduct.get(m.variant_id as string)!)
    }
    return used
  },
  /** Permanent delete (variants, photos and wishlist entries go with it). Callers check withHistory first. */
  async destroy(ids: string[]) {
    unwrap(await supabase.from('products').delete().in('id', ids))
  },

  async addImages(productId: string, images: { url: string; publicId: string }[], alt: string) {
    const { count } = await supabase.from('product_images').select('id', { count: 'exact', head: true }).eq('product_id', productId)
    const start = count ?? 0
    unwrap(
      await supabase
        .from('product_images')
        .insert(images.map((img, i) => ({ product_id: productId, url: img.url, public_id: img.publicId, alt, sort: start + i })))
    )
  },

  async removeImage(productId: string, imageId: string): Promise<string | null> {
    const row = unwrap(
      await supabase.from('product_images').delete().eq('id', imageId).eq('product_id', productId).select('public_id').maybeSingle(),
      'Image not found'
    ) as { public_id: string | null }
    return row.public_id
  },

  async reorderImages(productId: string, orderedIds: string[]) {
    await Promise.all(
      orderedIds.map((imageId, sort) => supabase.from('product_images').update({ sort }).eq('id', imageId).eq('product_id', productId))
    )
  },
}

/** Shared column mapping for create + update. */
const productRow = (input: ProductInput) => ({
  name: input.name,
  description: input.description,
  details: input.details,
  category_id: input.categoryId,
  // Normal + promo price. The database works out price / compare_at_price from these and the
  // store-wide "Promo prices" switch (migration 0012), so the shop and checkout always agree.
  regular_price: input.price,
  promo_price: input.promoPrice ?? null,
  cost_price: input.costPrice ?? null,
  is_active: input.isActive,
  ...(input.isActive ? { archived_at: null } : {}),
  is_featured: input.isFeatured,
  publish_at: input.publishAt ?? null,
  tags: input.tags,
  occasions: input.occasions,
  collections: input.collections,
  track_quantity: input.trackQuantity,
  continue_selling: input.continueSelling,
  low_stock_threshold: input.lowStockThreshold,
  // The fit note only means something on free-size products
  ...(input.variants.every(v => v.size === FREE_SIZE)
    ? { fit_from: input.fitFrom ?? null, fit_to: input.fitTo ?? null }
    : { fit_from: null, fit_to: null }),
})

const uniqueSlug = async (name: string): Promise<string> => {
  const base = slugify(name)
  if (!base) throw new AppError('Product name must contain letters or numbers', 400)
  const rows = unwrap(await supabase.from('products').select('slug').like('slug', `${base}%`)) as { slug: string }[]
  const taken = new Set(rows.map(r => r.slug))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}
