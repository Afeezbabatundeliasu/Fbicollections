import { supabase } from '../config/database.js'
import { matchArea } from '../lib/areaMatch.js'
import { unwrap } from './helpers.js'

/** Small lookup tables: categories, delivery zones, wishlists, reviews. */

export interface ApiCategory {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  parentId: string | null
  isActive: boolean
  showInNav: boolean
  sort: number
}

const toApiCategory = (c: any): ApiCategory => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  description: c.description,
  imageUrl: c.image_url,
  parentId: c.parent_id,
  isActive: c.is_active,
  showInNav: c.show_in_nav,
  sort: c.sort,
})

/** Categories are a 2-level tree: Dresses → Party dresses, Bandage dresses… Products sit on the sub-type. */
export const CategoryModel = {
  async list(opts: { includeInactive?: boolean } = {}): Promise<ApiCategory[]> {
    let query = supabase.from('categories').select('*').order('sort')
    if (!opts.includeInactive) query = query.eq('is_active', true)
    const rows = unwrap(await query) as any[]
    return rows.map(toApiCategory)
  },
  async setImage(id: string, imageUrl: string) {
    unwrap(await supabase.from('categories').update({ image_url: imageUrl }).eq('id', id))
  },
}

/** Shipping zone as stored (Delivery settings, Figma A08). Its fee is the default for areas not listed. */
export interface ShippingZone {
  id: string
  name: string
  states: string[]
  standardFee: number
  expressFee: number | null
  etaMinDays: number
  etaMaxDays: number
  /** true = customers must pick a listed area (no "Other area" at the default fee) */
  areasOnly: boolean
  /** doorstep = to the street address; park = to the motor park in their town (waybill) */
  deliveryType: DeliveryType
  sort: number
}

export type DeliveryType = 'doorstep' | 'park'

/** A named place inside a state with its own fee (Lekki ₦3,500, Ikorodu ₦4,000). */
export interface ShippingArea {
  id: string
  state: string
  name: string
  fee: number
  etaMinDays: number | null
  etaMaxDays: number | null
  /** Other names customers type for this place ("VI", "Benin City") */
  aliases: string[]
  isActive: boolean
  sort: number
}

/** One state as the storefront sees it: default fee + the areas to choose from. */
export interface DeliveryZone {
  zoneId: string
  state: string
  zoneName: string
  fee: number
  expressFee: number | null
  etaMinDays: number
  etaMaxDays: number
  areasOnly: boolean
  deliveryType: DeliveryType
  areas: { name: string; aliases: string[]; fee: number; etaMinDays: number; etaMaxDays: number }[]
}

/** The price for one state + area, after resolving the area against the zone. */
export interface ResolvedDelivery {
  zoneId: string
  state: string
  /** Listed area name, or null when the customer is on the state's default fee */
  area: string | null
  fee: number
  expressFee: number | null
  etaMinDays: number
  etaMaxDays: number
  /** The state only delivers to listed areas and none was chosen */
  needsArea: boolean
  deliveryType: DeliveryType
}

const toShippingZone = (z: any): ShippingZone => ({
  id: z.id,
  name: z.name,
  states: z.states ?? [],
  standardFee: z.standard_fee,
  expressFee: z.express_fee,
  etaMinDays: z.eta_min_days,
  etaMaxDays: z.eta_max_days,
  areasOnly: Boolean(z.areas_only),
  deliveryType: z.delivery_type === 'park' ? 'park' : 'doorstep',
  sort: z.sort,
})

const toShippingArea = (a: any): ShippingArea => ({
  id: a.id,
  state: a.state,
  name: a.name,
  fee: a.fee,
  etaMinDays: a.eta_min_days,
  etaMaxDays: a.eta_max_days,
  aliases: a.aliases ?? [],
  isActive: a.is_active,
  sort: a.sort,
})

const byName = (a: { name: string; sort?: number }, b: { name: string; sort?: number }) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name)

export const DeliveryModel = {
  async listZones(): Promise<ShippingZone[]> {
    const rows = unwrap(await supabase.from('shipping_zones').select('*').order('sort')) as any[]
    return rows.map(toShippingZone)
  },
  /** Every area, including switched-off ones (admin). */
  async listAreas(): Promise<ShippingArea[]> {
    const rows = unwrap(await supabase.from('shipping_areas').select('*').order('state').order('sort').order('name')) as any[]
    return rows.map(toShippingArea)
  },
  /** One entry per state with its active areas (the storefront's state + area pickers). */
  async list(): Promise<DeliveryZone[]> {
    const [zones, areas] = await Promise.all([this.listZones(), this.listAreas()])
    return zones
      .flatMap(z =>
        z.states.map(state => ({
          zoneId: z.id,
          state,
          zoneName: z.name,
          fee: z.standardFee,
          expressFee: z.expressFee,
          etaMinDays: z.etaMinDays,
          etaMaxDays: z.etaMaxDays,
          areasOnly: z.areasOnly,
          deliveryType: z.deliveryType,
          areas: areas
            .filter(a => a.isActive && a.state === state)
            .sort(byName)
            .map(a => ({ name: a.name, aliases: a.aliases, fee: a.fee, etaMinDays: a.etaMinDays ?? z.etaMinDays, etaMaxDays: a.etaMaxDays ?? z.etaMaxDays })),
        }))
      )
      .filter(z => !z.areasOnly || z.areas.length > 0) // an areas-only state with no areas can't be delivered to
      .sort((a, b) => a.state.localeCompare(b.state))
  },
  /**
   * Price for a state and (optional) area. A listed area uses its own fee; anything
   * else uses the state's default fee, unless the zone is areas-only, in which case
   * the customer must choose a listed area first (needsArea).
   */
  /**
   * texts = what the customer typed, most specific first (picked area / town, then street).
   * The first listed area found in them (name or alias, whole words) sets the fee.
   */
  async find(state: string, ...texts: (string | null | undefined)[]): Promise<ResolvedDelivery | null> {
    const z = unwrap(await supabase.from('shipping_zones').select('*').contains('states', [state]).limit(1).maybeSingle()) as any
    if (!z) return null
    const zone = toShippingZone(z)
    const rows = unwrap(await supabase.from('shipping_areas').select('*').eq('state', state).eq('is_active', true)) as any[]
    const match = matchArea(rows.map(toShippingArea), texts)
    if (zone.areasOnly && rows.length === 0) return null
    const base = { zoneId: zone.id, state, expressFee: zone.expressFee, deliveryType: zone.deliveryType }
    if (match) {
      return { ...base, area: match.name, fee: match.fee, etaMinDays: match.etaMinDays ?? zone.etaMinDays, etaMaxDays: match.etaMaxDays ?? zone.etaMaxDays, needsArea: false }
    }
    return { ...base, area: null, fee: zone.standardFee, etaMinDays: zone.etaMinDays, etaMaxDays: zone.etaMaxDays, needsArea: zone.areasOnly }
  },
}

/** Standard delivery price for a resolved state/area. FBI doesn't offer free delivery. */
export const quoteDelivery = (zone: ResolvedDelivery | null) => {
  if (!zone || zone.needsArea) return null
  return { state: zone.state, area: zone.area, fee: zone.fee, type: zone.deliveryType, etaLabel: etaLabel(zone) }
}

export const etaLabel = (zone: Pick<DeliveryZone, 'etaMinDays' | 'etaMaxDays'>) =>
  zone.etaMinDays === zone.etaMaxDays ? `${zone.etaMinDays} working days` : `${zone.etaMinDays}–${zone.etaMaxDays} working days`

export const WishlistModel = {
  async productIds(userId: string): Promise<string[]> {
    const rows = unwrap(await supabase.from('wishlists').select('product_id').eq('user_id', userId).order('created_at', { ascending: false })) as {
      product_id: string
    }[]
    return rows.map(r => r.product_id)
  },
  async add(userId: string, productId: string) {
    unwrap(await supabase.from('wishlists').upsert({ user_id: userId, product_id: productId }, { ignoreDuplicates: true }))
  },
  async remove(userId: string, productId: string) {
    unwrap(await supabase.from('wishlists').delete().eq('user_id', userId).eq('product_id', productId))
  },
}

const toApiReview = (r: any) => ({
  id: r.id as string,
  rating: r.rating as number,
  title: r.title as string,
  body: r.body as string,
  sizeBought: r.size_bought as string | null,
  fit: r.fit as 'small' | 'true' | 'large' | null,
  status: r.status as 'pending' | 'approved' | 'rejected',
  verifiedPurchase: r.verified_purchase as boolean,
  adminReply: (r.admin_reply as string | null) ?? null,
  author: (r.user?.fullname as string | undefined)?.split(' ')[0] ?? 'Customer',
  productName: r.product?.name as string | undefined,
  productSlug: r.product?.slug as string | undefined,
  createdAt: r.created_at as string,
})
export type ApiReview = ReturnType<typeof toApiReview>

export const ReviewModel = {
  async listForProduct(productId: string, page: number, limit: number) {
    const from = (page - 1) * limit
    const { data, error, count } = await supabase
      .from('reviews')
      .select('*, user:users(fullname)', { count: 'exact' })
      .eq('product_id', productId)
      .eq('status', 'approved')
      .eq('is_spam', false)
      .order('created_at', { ascending: false })
      .range(from, from + limit - 1)
    if (error) throw new Error(error.message)

    const { data: dist } = await supabase.from('reviews').select('rating, fit').eq('product_id', productId).eq('status', 'approved').eq('is_spam', false)
    const rows = dist ?? []
    const distribution = [5, 4, 3, 2, 1].map(star => ({ star, count: rows.filter(d => d.rating === star).length }))
    // "94% say it fits true to size" — only from reviews that answered the fit question
    const fitAnswers = rows.filter(d => d.fit)
    const fitTrue = fitAnswers.length ? Math.round((fitAnswers.filter(d => d.fit === 'true').length / fitAnswers.length) * 100) : null
    return { reviews: (data ?? []).map(toApiReview), distribution, total: count ?? 0, fitTrue }
  },

  async create(input: { productId: string; userId: string; rating: number; title: string; body: string; sizeBought?: string; fit?: string; verifiedPurchase: boolean }) {
    unwrap(
      await supabase.from('reviews').insert({
        product_id: input.productId,
        user_id: input.userId,
        rating: input.rating,
        title: input.title,
        body: input.body,
        size_bought: input.sizeBought ?? null,
        fit: input.fit ?? null,
        verified_purchase: input.verifiedPurchase,
      })
    )
  },

  async adminList(status: 'pending' | 'approved' | 'rejected') {
    const rows = unwrap(
      await supabase.from('reviews').select('*, user:users(fullname), product:products(name,slug)').eq('status', status).order('created_at', { ascending: false }).limit(100)
    )
    return (rows as any[]).map(toApiReview)
  },

  async setStatus(id: string, status: 'approved' | 'rejected') {
    unwrap(await supabase.from('reviews').update({ status }).eq('id', id).select('id').single(), 'Review not found')
  },
}
