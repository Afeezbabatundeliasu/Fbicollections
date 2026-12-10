import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'crypto'
import type { Request, Response } from 'express'
import { supabase } from '../config/database.js'
import { env, orderAlertEmail } from '../config/keys.js'
import { bumpNamespace } from '../lib/cache.js'
import { sendCsv } from '../lib/csv.js'
import { ROLE_LABEL, type StaffRole } from '../lib/permissions.js'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { escapeLike } from '../lib/utils.js'
import type { StaffContext } from '../middlewares/auth.middleware.js'
import { DeliveryModel } from '../models/catalog.js'
import { CloudinaryService } from '../services/cloudinary.service.js'
import { SettingsModel } from '../models/settings.js'
import { EmailService } from '../services/email.service.js'

const staffOf = (res: Response) => res.locals.staff as StaffContext
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')
const startOfMonth = () => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString()
}

// ───────────────────────── Customers (A04) ─────────────────────────

const CUSTOMER_TABS = ['all', 'repeat', 'new', 'subscribed'] as const
const customerQuery = (tab: string, q?: string, select = '*', count = false) => {
  let query = supabase.from('customer_stats').select(select, count ? { count: 'exact' } : undefined)
  if (tab === 'repeat') query = query.gte('orders_count', 2)
  if (tab === 'new') query = query.gte('created_at', startOfMonth())
  if (tab === 'subscribed') query = query.eq('marketing_opt_in', true)
  if (q) {
    const s = escapeLike(q).replace(/[,()"]/g, '')
    query = query.or(`fullname.ilike.*${s}*,email.ilike.*${s}*,phone.ilike.*${s}*`)
  }
  return query
}

const toCustomer = (c: any) => ({
  id: c.id,
  fullname: c.fullname,
  email: c.email,
  phone: c.phone,
  joinedAt: c.created_at,
  ordersCount: c.orders_count,
  inProgress: c.in_progress_count,
  totalSpent: c.total_spent,
  lastOrderAt: c.last_order_at,
  location: [c.last_city, c.last_state].filter(Boolean).join(', '),
  marketingOptIn: c.marketing_opt_in,
  marketingSms: c.marketing_sms,
  marketingWhatsapp: c.marketing_whatsapp,
  adminNote: c.admin_note ?? '',
})

export const listCustomers = tryCatchWrapper(async (req: Request, res: Response) => {
  const tab = CUSTOMER_TABS.find(t => t === req.query.tab) ?? 'all'
  const q = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : undefined
  const sort = req.query.sort === 'recent' ? 'last_order_at' : req.query.sort === 'joined' ? 'created_at' : 'total_spent'
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = 20
  const { data, error, count } = await customerQuery(tab, q, '*', true)
    .order(sort, { ascending: false, nullsFirst: false })
    .range((page - 1) * limit, page * limit - 1)
  if (error) throw new Error(error.message)

  const counts: Record<string, number> = {}
  await Promise.all(
    CUSTOMER_TABS.map(async t => {
      const { count: c } = await customerQuery(t, q, 'id', true).limit(1)
      counts[t] = c ?? 0
    })
  )
  sendSuccess(res, 200, 'Customers', {
    customers: (data ?? []).map(toCustomer),
    counts,
    pagination: { page, limit, total: count ?? 0, totalPages: Math.max(1, Math.ceil((count ?? 0) / limit)) },
  })
})

export const exportCustomers = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data } = await customerQuery(String(req.query.tab ?? 'all')).order('total_spent', { ascending: false }).limit(10000)
  sendCsv(
    res,
    `fbi-customers-${new Date().toISOString().slice(0, 10)}.csv`,
    ['Name', 'Email', 'Phone', 'Joined', 'Orders', 'Total spent', 'Last order', 'Location', 'Email opt-in', 'SMS', 'WhatsApp'],
    (data ?? []).map((c: any) => [
      c.fullname,
      c.email,
      c.phone,
      c.created_at,
      c.orders_count,
      c.total_spent,
      c.last_order_at,
      [c.last_city, c.last_state].filter(Boolean).join(', '),
      c.marketing_opt_in ? 'yes' : 'no',
      c.marketing_sms ? 'yes' : 'no',
      c.marketing_whatsapp ? 'yes' : 'no',
    ])
  )
})

export const getCustomer = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data: c } = await supabase.from('customer_stats').select('*').eq('id', String(req.params.id)).maybeSingle()
  if (!c) throw new AppError('Customer not found', 404)

  const [{ data: orders }, { data: addresses }, { count: total }, { count: higher }, { count: reviews }, { count: wishlist }] = await Promise.all([
    supabase
      .from('orders')
      .select('id, order_number, total, status, created_at, items:order_items(quantity)')
      .or(`user_id.eq.${c.id},email.eq."${c.email}"`)
      .neq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('addresses').select('*').eq('user_id', c.id).order('is_default', { ascending: false }),
    supabase.from('customer_stats').select('id', { count: 'exact', head: true }).gt('total_spent', 0),
    supabase.from('customer_stats').select('id', { count: 'exact', head: true }).gt('total_spent', c.total_spent),
    supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('user_id', c.id),
    supabase.from('wishlists').select('product_id', { count: 'exact', head: true }).eq('user_id', c.id),
  ])

  // "Top 5% of customers" badge — only for people who've spent something.
  const rankPercent = c.total_spent > 0 && total ? Math.max(1, Math.ceil((((higher ?? 0) + 1) / total) * 100)) : null

  sendSuccess(res, 200, 'Customer', {
    ...toCustomer(c),
    averageOrder: c.orders_count ? Math.round(c.total_spent / c.orders_count) : 0,
    rankPercent,
    reviewsCount: reviews ?? 0,
    wishlistCount: wishlist ?? 0,
    orders: (orders ?? []).map((o: any) => ({
      id: o.id,
      orderNumber: o.order_number,
      total: o.total,
      status: o.status,
      createdAt: o.created_at,
      itemsCount: (o.items ?? []).reduce((s: number, i: any) => s + i.quantity, 0),
    })),
    addresses: (addresses ?? []).map((a: any) => ({
      id: a.id,
      label: a.label,
      fullname: a.fullname,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2,
      city: a.city,
      state: a.state,
      isDefault: a.is_default,
    })),
  })
})

export const updateCustomer = tryCatchWrapper(async (req: Request, res: Response) => {
  const b = req.body
  const patch: Record<string, unknown> = {}
  if (b.fullname !== undefined) patch.fullname = b.fullname
  if (b.phone !== undefined) patch.phone = b.phone || null
  if (b.adminNote !== undefined) patch.admin_note = b.adminNote
  if (b.marketingOptIn !== undefined) patch.marketing_opt_in = b.marketingOptIn
  if (b.marketingSms !== undefined) patch.marketing_sms = b.marketingSms
  if (b.marketingWhatsapp !== undefined) patch.marketing_whatsapp = b.marketingWhatsapp
  const { error } = await supabase.from('users').update(patch).eq('id', String(req.params.id)).eq('role', 'customer')
  if (error) throw new Error(error.message)
  sendSuccess(res, 200, 'Customer saved')
})

// ───────────────────────── Discounts (A06) ─────────────────────────

const discountState = (d: any) => {
  const now = Date.now()
  if (d.status === 'draft') return 'draft'
  if (d.ends_at && new Date(d.ends_at).getTime() < now) return 'expired'
  if (d.usage_limit && d.used_count >= d.usage_limit) return 'used_up'
  if (d.starts_at && new Date(d.starts_at).getTime() > now) return 'scheduled'
  return 'active'
}

const toDiscount = (d: any) => ({
  id: d.id,
  code: d.code,
  description: d.description,
  type: d.type,
  value: d.value,
  minOrder: d.min_order,
  zoneId: d.zone_id,
  zoneName: d.zone?.name ?? null,
  startsAt: d.starts_at,
  endsAt: d.ends_at,
  usageLimit: d.usage_limit,
  perCustomerLimit: d.per_customer_limit,
  firstOrderOnly: d.first_order_only,
  excludeSaleItems: d.exclude_sale_items,
  status: d.status,
  state: discountState(d),
  usedCount: d.used_count,
  createdAt: d.created_at,
})

const discountRow = (b: any) => ({
  code: b.code,
  description: b.description,
  type: b.type,
  value: b.type === 'free_delivery' ? 0 : b.value,
  min_order: b.minOrder,
  zone_id: b.type === 'free_delivery' ? b.zoneId : null,
  starts_at: b.startsAt,
  ends_at: b.endsAt,
  usage_limit: b.usageLimit,
  per_customer_limit: b.perCustomerLimit,
  first_order_only: b.firstOrderOnly,
  exclude_sale_items: b.excludeSaleItems,
  status: b.status,
})

export const listDiscounts = tryCatchWrapper(async (_req: Request, res: Response) => {
  const { data, error } = await supabase.from('discounts').select('*, zone:shipping_zones(name)').order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const { data: red } = await supabase.from('discount_redemptions').select('amount')
  const discounts = (data ?? []).map(toDiscount)
  sendSuccess(res, 200, 'Discounts', {
    discounts,
    summary: {
      active: discounts.filter(d => d.state === 'active').length,
      redemptions: (red ?? []).length,
      discountGiven: (red ?? []).reduce((s, r) => s + r.amount, 0),
    },
  })
})

const uniqueCode = async (code: string, exceptId?: string) => {
  let q = supabase.from('discounts').select('id').eq('code', code)
  if (exceptId) q = q.neq('id', exceptId)
  const { data } = await q.limit(1)
  if (data?.length) throw new AppError('That code already exists', 409, [{ path: 'code', message: 'Already exists' }])
}

export const createDiscount = tryCatchWrapper(async (req: Request, res: Response) => {
  await uniqueCode(req.body.code)
  const { data, error } = await supabase.from('discounts').insert(discountRow(req.body)).select('*').single()
  if (error) throw new Error(error.message)
  sendSuccess(res, 201, `${data.code} created`, toDiscount(data))
})

export const updateDiscount = tryCatchWrapper(async (req: Request, res: Response) => {
  const id = String(req.params.id)
  await uniqueCode(req.body.code, id)
  const { data, error } = await supabase.from('discounts').update(discountRow(req.body)).eq('id', id).select('*').single()
  if (error || !data) throw new AppError('Discount not found', 404)
  sendSuccess(res, 200, 'Discount saved', toDiscount(data))
})

export const deleteDiscount = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data } = await supabase.from('discounts').select('used_count').eq('id', String(req.params.id)).maybeSingle()
  if (!data) throw new AppError('Discount not found', 404)
  // Used codes are kept for order history — switch them to draft instead.
  if (data.used_count > 0) {
    await supabase.from('discounts').update({ status: 'draft' }).eq('id', String(req.params.id))
    return sendSuccess(res, 200, 'Code has been used, so it was switched off instead of deleted')
  }
  await supabase.from('discounts').delete().eq('id', String(req.params.id))
  sendSuccess(res, 200, 'Discount deleted')
})

// ───────────────────────── Content & banners (A07) ─────────────────────────

export const getContent = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data } = await supabase
    .from('site_content')
    .select('draft, published, published_at, updated_at, editor:users(fullname)')
    .eq('key', String(req.params.key))
    .maybeSingle()
  if (!data) throw new AppError('Content not found', 404)
  sendSuccess(res, 200, 'Content', {
    draft: data.draft,
    published: data.published,
    publishedAt: data.published_at,
    updatedAt: data.updated_at,
    updatedBy: (data as any).editor?.fullname ?? null,
    hasUnpublished: JSON.stringify(data.draft) !== JSON.stringify(data.published),
  })
})

export const saveContentDraft = tryCatchWrapper(async (req: Request, res: Response) => {
  const { error } = await supabase
    .from('site_content')
    .update({ draft: req.body.draft, updated_by: staffOf(res).id, updated_at: new Date().toISOString() })
    .eq('key', String(req.params.key))
  if (error) throw new Error(error.message)
  sendSuccess(res, 200, 'Draft saved')
})

export const publishContent = tryCatchWrapper(async (req: Request, res: Response) => {
  const key = String(req.params.key)
  const { data } = await supabase.from('site_content').select('draft').eq('key', key).single()
  if (!data) throw new AppError('Content not found', 404)
  await supabase
    .from('site_content')
    .update({ published: data.draft, published_at: new Date().toISOString(), updated_by: staffOf(res).id })
    .eq('key', key)
  await bumpNamespace('content')
  sendSuccess(res, 200, 'Published — the homepage is updated')
})

export const uploadContentImage = tryCatchWrapper(async (req: Request, res: Response) => {
  if (!req.file) throw new AppError('Choose an image', 400)
  const image = await CloudinaryService.uploadContentImage(req.file.buffer)
  sendSuccess(res, 201, 'Image uploaded', image)
})

/** Public: the live homepage content (cached by the route). */
export const getPublishedContent = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data } = await supabase.from('site_content').select('published').eq('key', String(req.params.key)).maybeSingle()
  if (!data) throw new AppError('Content not found', 404)
  sendSuccess(res, 200, 'Content', data.published)
})

// ───────────────────────── Delivery (A08) ─────────────────────────

const zoneRow = (b: any) => ({
  name: b.name,
  states: b.states,
  standard_fee: b.standardFee,
  express_fee: b.expressFee,
  eta_min_days: b.etaMinDays,
  eta_max_days: b.etaMaxDays,
  areas_only: b.areasOnly,
  delivery_type: b.deliveryType,
  sort: b.sort,
})

/** A state may only belong to one zone, otherwise checkout pricing is ambiguous. */
const assertStatesFree = async (states: string[], exceptId?: string) => {
  const { data } = await supabase.from('shipping_zones').select('id, name, states').overlaps('states', states)
  const clash = (data ?? []).find(z => z.id !== exceptId)
  if (clash) {
    const taken = states.filter(s => clash.states.includes(s))
    throw new AppError(`${taken.join(', ')} already in "${clash.name}"`, 409, [{ path: 'states', message: `Already in ${clash.name}` }])
  }
}

export const listZones = tryCatchWrapper(async (_req: Request, res: Response) => {
  const [zones, areas, settings] = await Promise.all([DeliveryModel.listZones(), DeliveryModel.listAreas(), SettingsModel.get()])
  sendSuccess(res, 200, 'Zones', { zones, areas, settings })
})

export const createZone = tryCatchWrapper(async (req: Request, res: Response) => {
  await assertStatesFree(req.body.states)
  const { error } = await supabase.from('shipping_zones').insert(zoneRow(req.body))
  if (error) throw new Error(error.message)
  await bumpNamespace('delivery')
  sendSuccess(res, 201, 'Zone added')
})

export const updateZone = tryCatchWrapper(async (req: Request, res: Response) => {
  const id = String(req.params.id)
  await assertStatesFree(req.body.states, id)
  const { error } = await supabase.from('shipping_zones').update(zoneRow(req.body)).eq('id', id)
  if (error) throw new Error(error.message)
  await bumpNamespace('delivery')
  sendSuccess(res, 200, 'Zone saved')
})

export const deleteZone = tryCatchWrapper(async (req: Request, res: Response) => {
  await supabase.from('shipping_zones').delete().eq('id', String(req.params.id))
  await bumpNamespace('delivery')
  sendSuccess(res, 200, 'Zone removed — those states can no longer check out until added to a zone')
})

/** Saves a state's full area list (add, edit, remove and switch off in one go). */
export const replaceAreas = tryCatchWrapper(async (req: Request, res: Response) => {
  const state = String(req.params.state)
  const zones = await DeliveryModel.listZones()
  if (!zones.some(z => z.states.includes(state))) throw new AppError(`Add ${state} to a zone first`, 400)

  const areas = (req.body.areas as any[]).map(a => ({
    name: String(a.name).replace(/\s+/g, ' ').trim(),
    fee: a.fee,
    etaMinDays: a.etaMinDays,
    etaMaxDays: a.etaMaxDays,
    isActive: a.isActive,
    aliases: [...new Set((a.aliases as string[]).map(x => x.replace(/\s+/g, ' ').trim()))],
  }))
  // One transaction in Postgres (0009_replace_areas_fn.sql): the old list is only replaced if the new one saves
  const { error } = await supabase.rpc('replace_shipping_areas', { p_state: state, p_areas: areas })
  if (error) {
    const missing = /function .*replace_shipping_areas|column .*aliases/i.test(error.message)
    throw new AppError(missing ? 'Database update needed: run migrations 0007 and 0009 in Supabase, then try again.' : `Couldn't save areas: ${error.message}`, missing ? 503 : 400)
  }
  const rows = areas
  await bumpNamespace('delivery')
  sendSuccess(res, 200, `${state}: ${rows.length} area${rows.length === 1 ? '' : 's'} saved`)
})

// ───────────────────────── Reviews (A09) ─────────────────────────

export const listReviews = tryCatchWrapper(async (req: Request, res: Response) => {
  const tab = ['pending', 'approved', 'rejected', 'spam'].includes(String(req.query.tab)) ? String(req.query.tab) : 'pending'
  const rating = Number(req.query.rating) || undefined
  let query = supabase
    .from('reviews')
    .select('*, user:users(fullname, email), product:products(name, slug, images:product_images(url, sort))')
    .order('created_at', { ascending: false })
    .limit(100)
  query = tab === 'spam' ? query.eq('is_spam', true) : query.eq('status', tab).eq('is_spam', false)
  if (rating) query = query.eq('rating', rating)
  const { data, error } = await query
  if (error) throw new Error(error.message)

  const { data: all } = await supabase.from('reviews').select('status, rating, is_spam')
  const counts = { pending: 0, approved: 0, rejected: 0, spam: 0 }
  let sum = 0
  for (const r of all ?? []) {
    if (r.is_spam) counts.spam++
    else counts[r.status as 'pending']++
    if (r.status === 'approved' && !r.is_spam) sum += r.rating
  }

  sendSuccess(res, 200, 'Reviews', {
    reviews: (data ?? []).map((r: any) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      sizeBought: r.size_bought,
      fit: r.fit,
      status: r.status,
      isSpam: r.is_spam,
      verifiedPurchase: r.verified_purchase,
      adminReply: r.admin_reply,
      repliedAt: r.replied_at,
      createdAt: r.created_at,
      author: r.user?.fullname ?? 'Customer',
      authorEmail: r.user?.email ?? '',
      product: {
        name: r.product?.name,
        slug: r.product?.slug,
        imageUrl: [...(r.product?.images ?? [])].sort((a: any, b: any) => a.sort - b.sort)[0]?.url ?? null,
      },
    })),
    counts,
    average: counts.approved ? Math.round((sum / counts.approved) * 10) / 10 : 0,
  })
})

export const updateReview = tryCatchWrapper(async (req: Request, res: Response) => {
  const { status, reply, isSpam } = req.body as { status?: string; reply?: string | null; isSpam?: boolean }
  const patch: Record<string, unknown> = {}
  if (status) patch.status = status
  if (reply !== undefined) {
    patch.admin_reply = reply || null
    patch.replied_at = reply ? new Date().toISOString() : null
  }
  if (isSpam !== undefined) {
    patch.is_spam = isSpam
    if (isSpam) patch.status = 'rejected'
  }
  const { error } = await supabase.from('reviews').update(patch).eq('id', String(req.params.id))
  if (error) throw new Error(error.message)
  await bumpNamespace('products')
  sendSuccess(res, 200, isSpam ? 'Marked as spam' : reply !== undefined ? 'Reply saved' : status === 'approved' ? 'Review published' : 'Review updated')
})

// ───────────────────────── Settings (A10) ─────────────────────────

const paystackMode = () => (env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_') ? 'live' : 'test')

export const getSettings = tryCatchWrapper(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, 'Settings', { ...(await SettingsModel.get()), paystackMode: paystackMode(), ownerEmail: orderAlertEmail() ?? null })
})

export const updateSettings = tryCatchWrapper(async (req: Request, res: Response) => {
  const saved = await SettingsModel.update(req.body)
  await bumpNamespace('delivery')
  sendSuccess(res, 200, 'Settings saved', { ...saved, paystackMode: paystackMode(), ownerEmail: orderAlertEmail() ?? null })
})

// ───────────────────────── Users & roles (A10) ─────────────────────────

export const listStaff = tryCatchWrapper(async (_req: Request, res: Response) => {
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase
      .from('users')
      .select('id, fullname, email, avatar_url, role, staff_status, last_active_at, created_at')
      .neq('role', 'customer')
      .order('created_at'),
    supabase
      .from('staff_invites')
      .select('id, email, role, created_at, expires_at, inviter:users(fullname)')
      .is('accepted_at', null)
      .order('created_at', { ascending: false }),
  ])
  sendSuccess(res, 200, 'Team', {
    members: (members ?? []).map(m => ({
      id: m.id,
      fullname: m.fullname,
      email: m.email,
      avatarUrl: m.avatar_url,
      role: m.role,
      roleLabel: ROLE_LABEL[m.role as StaffRole],
      status: m.staff_status ?? 'active',
      lastActiveAt: m.last_active_at,
      joinedAt: m.created_at,
    })),
    invites: (invites ?? []).map((i: any) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      roleLabel: ROLE_LABEL[i.role as StaffRole],
      invitedBy: i.inviter?.fullname ?? null,
      createdAt: i.created_at,
      expiresAt: i.expires_at,
      expired: new Date(i.expires_at).getTime() < Date.now(),
    })),
  })
})

const issueInvite = async (email: string, role: StaffRole, inviter: StaffContext, existingId?: string) => {
  const token = randomBytes(32).toString('base64url')
  const row = { email, role, token_hash: sha256(token), invited_by: inviter.id, expires_at: new Date(Date.now() + 7 * 864e5).toISOString() }
  const { error } = existingId ? await supabase.from('staff_invites').update(row).eq('id', existingId) : await supabase.from('staff_invites').insert(row)
  if (error) throw new Error(error.message)
  await EmailService.sendStaffInvite(email, inviter.fullname, ROLE_LABEL[role], `${env.CLIENT_URL}/auth/accept-invite?token=${token}`)
}

export const inviteStaff = tryCatchWrapper(async (req: Request, res: Response) => {
  const { email, role } = req.body as { email: string; role: StaffRole }
  const { data: user } = await supabase.from('users').select('role').eq('email', email).maybeSingle()
  if (user && user.role !== 'customer') throw new AppError('This person is already on the team', 409, [{ path: 'email', message: 'Already a team member' }])
  const { data: pending } = await supabase.from('staff_invites').select('id').eq('email', email).is('accepted_at', null).maybeSingle()
  await issueInvite(email, role, staffOf(res), pending?.id)
  sendSuccess(res, 201, `Invite sent to ${email}`)
})

export const resendInvite = tryCatchWrapper(async (req: Request, res: Response) => {
  const { data: inv } = await supabase.from('staff_invites').select('id, email, role').eq('id', String(req.params.id)).is('accepted_at', null).maybeSingle()
  if (!inv) throw new AppError('Invite not found', 404)
  await issueInvite(inv.email, inv.role, staffOf(res), inv.id)
  sendSuccess(res, 200, 'Invite re-sent')
})

export const cancelInvite = tryCatchWrapper(async (req: Request, res: Response) => {
  await supabase.from('staff_invites').delete().eq('id', String(req.params.id)).is('accepted_at', null)
  sendSuccess(res, 200, 'Invite cancelled')
})

/** Never leave the store without an active owner, and don't let people lock themselves out. */
const assertOwnerRemains = async (targetId: string, nextRole?: string, nextStatus?: string) => {
  const { data: target } = await supabase.from('users').select('role, staff_status').eq('id', targetId).single()
  if (!target || target.role === 'customer') throw new AppError('Team member not found', 404)
  const losingOwner = target.role === 'owner' && ((nextRole && nextRole !== 'owner') || nextStatus === 'disabled' || nextRole === 'customer')
  if (!losingOwner) return
  const { count } = await supabase.from('users').select('id', { count: 'exact', head: true }).eq('role', 'owner').eq('staff_status', 'active')
  if ((count ?? 0) <= 1) throw new AppError('The store needs at least one active owner. Make someone else owner first.', 409)
}

export const updateStaff = tryCatchWrapper(async (req: Request, res: Response) => {
  const id = String(req.params.id)
  if (id === staffOf(res).id) throw new AppError("You can't change your own role or access", 400)
  const { role, staffStatus } = req.body as { role?: string; staffStatus?: string }
  await assertOwnerRemains(id, role, staffStatus)
  await supabase
    .from('users')
    .update({ ...(role && { role }), ...(staffStatus && { staff_status: staffStatus }) })
    .eq('id', id)
  if (staffStatus === 'disabled') await supabase.from('session').delete().filter('sess->>userId', 'eq', id)
  sendSuccess(res, 200, staffStatus === 'disabled' ? 'Access paused' : 'Team member updated')
})

export const removeStaff = tryCatchWrapper(async (req: Request, res: Response) => {
  const id = String(req.params.id)
  if (id === staffOf(res).id) throw new AppError("You can't remove yourself", 400)
  await assertOwnerRemains(id, 'customer')
  // They keep their shopper account; only admin access goes.
  await supabase.from('users').update({ role: 'customer', staff_status: 'active' }).eq('id', id)
  await supabase.from('session').delete().filter('sess->>userId', 'eq', id)
  sendSuccess(res, 200, 'Removed from the team')
})

// ───────────────────────── Public: invite + visits ─────────────────────────

const findInvite = async (token: string) => {
  const { data } = await supabase.from('staff_invites').select('*').eq('token_hash', sha256(token)).is('accepted_at', null).maybeSingle()
  if (!data || new Date(data.expires_at).getTime() < Date.now()) throw new AppError('This invite link has expired or was already used. Ask the owner to resend it.', 410)
  return data
}

export const lookupInvite = tryCatchWrapper(async (req: Request, res: Response) => {
  const inv = await findInvite(String(req.query.token ?? ''))
  const { data: user } = await supabase.from('users').select('id, password_hash, google_id').eq('email', inv.email).maybeSingle()
  sendSuccess(res, 200, 'Invite', {
    email: inv.email,
    role: inv.role,
    roleLabel: ROLE_LABEL[inv.role as StaffRole],
    hasAccount: Boolean(user),
    needsPassword: !user || (!user.password_hash && !user.google_id),
  })
})

/** Accept: create or upgrade the account, then the client signs in as usual. */
export const acceptInvite = tryCatchWrapper(async (req: Request, res: Response) => {
  const { token, fullname, password } = req.body as { token: string; fullname: string; password?: string }
  const inv = await findInvite(token)
  const { data: user } = await supabase.from('users').select('id, password_hash, google_id').eq('email', inv.email).maybeSingle()
  const needsPassword = !user || (!user.password_hash && !user.google_id)
  if (needsPassword && !password) throw new AppError('Create a password', 400, [{ path: 'password', message: 'Required' }])

  const patch = {
    fullname,
    role: inv.role,
    staff_status: 'active',
    email_verified: true, // they proved inbox access by opening the link
    ...(password && needsPassword && { password_hash: await bcrypt.hash(password, 12) }),
  }
  const { error } = user ? await supabase.from('users').update(patch).eq('id', user.id) : await supabase.from('users').insert({ ...patch, email: inv.email })
  if (error) throw new Error(error.message)
  await supabase.from('staff_invites').update({ accepted_at: new Date().toISOString() }).eq('id', inv.id)
  sendSuccess(res, 200, 'Welcome to the team — sign in to open the admin', { email: inv.email })
})

/**
 * One row per browser tab-session per Lagos day → conversion rate on the dashboard.
 * The client sends a random id kept in sessionStorage (no cookie, no personal data).
 */
export const recordVisit = tryCatchWrapper(async (req: Request, res: Response) => {
  const vid = typeof req.body?.vid === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(req.body.vid) ? req.body.vid : null
  if (!vid) return void res.status(204).end()
  const day = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10)
  await supabase.from('daily_sessions').upsert({ day, session_id: vid }, { onConflict: 'day,session_id', ignoreDuplicates: true })
  res.status(204).end()
})
