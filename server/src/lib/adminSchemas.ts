import { z } from 'zod'
import { STAFF_ROLES } from './permissions.js'

/** Zod schemas for the admin modules (A01–A10). Shared ones stay in schemaValidation.ts. */

const naira = z.coerce.number().int().min(0)
const optionalDate = z
  .string()
  .datetime({ offset: true })
  .nullable()
  .optional()
  .transform(v => v ?? null)

// ───── Orders ─────
export const orderNoteSchema = z.object({ note: z.string().trim().max(1000) })
export const refundSchema = z.object({
  amount: z.coerce.number().int().min(1, 'Enter an amount'),
  restock: z.boolean().default(true),
  reason: z.string().trim().max(240).optional(),
})
export const returnUpdateSchema = z.object({ status: z.enum(['approved', 'rejected', 'refunded']) })
export const returnCreateSchema = z.object({
  items: z.array(z.object({ orderItemId: z.string().uuid(), quantity: z.coerce.number().int().min(1) })).min(1, 'Choose at least one item'),
  reason: z.enum(['Too small', 'Too big', 'Not as pictured', 'Faulty or damaged', 'Wrong item sent', 'Changed my mind']),
  note: z.string().trim().max(500).optional(),
})

// ───── Categories ─────
export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).default(''),
  parentId: z.string().uuid().nullable().default(null),
  isActive: z.boolean().default(true),
  showInNav: z.boolean().default(true),
  sort: z.coerce.number().int().min(0).default(0),
})

// ───── Inventory ─────
/** Admin → Email marketing */
export const emailMarketingSchema = z.object({ syncContacts: z.boolean().optional(), checkoutEvents: z.boolean().optional(), orderEvents: z.boolean().optional() })
export const emailMarketingTestSchema = z.object({
  event: z.enum(['checkout_started', 'order_paid', 'order_delivered']),
  /** Optional: who gets the test. Empty = the signed-in staff member's own email. */
  email: z.preprocess(v => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().trim().toLowerCase().email('Enter a valid email address').max(254).optional()),
})

/** Admin → Products: the store-wide promo price switch */
export const promoSwitchSchema = z.object({ active: z.boolean() })

/** Admin → Integrations. Token fields are write-only (send a new one to replace, clearToken to remove). */
const idField = z.string().trim().max(120).regex(/^[A-Za-z0-9_-]*$/, 'Letters, numbers, - and _ only')
export const integrationSchema = z.object({
  enabled: z.boolean().optional(),
  pixelId: idField.optional(),
  adsConversionId: idField.optional(),
  adsConversionLabel: idField.optional(),
  domainVerification: z.string().trim().max(120).regex(/^[A-Za-z0-9_-]*$/, 'Paste only the content value, e.g. abc123xyz').optional(),
  testEventCode: z.string().trim().max(60).optional(),
  apiToken: z.string().trim().max(1000).optional(),
  clearToken: z.boolean().optional(),
})

/** Bulk actions on selected products. delete only removes products with no orders, reviews or stock history. */
export const bulkProductsSchema = z.object({
  action: z.enum(['show', 'hide', 'archive', 'restore', 'delete']),
  ids: z.array(z.string().uuid()).min(1, 'Select at least one product').max(200),
})

/** Bulk sale on selected products, a category (with its sub-types) or everything active. */
export const bulkSaleSchema = z
  .object({
    action: z.enum(['start', 'end']),
    scope: z.enum(['ids', 'category', 'all']),
    productIds: z.array(z.string().uuid()).max(500).default([]),
    categorySlug: z.string().trim().max(80).optional(),
    percent: z.coerce.number().int().min(1, 'At least 1%').max(90, 'At most 90%').optional(),
  })
  .refine(b => b.scope !== 'ids' || b.productIds.length > 0, { path: ['productIds'], message: 'Select at least one product' })
  .refine(b => b.scope !== 'category' || Boolean(b.categorySlug), { path: ['categorySlug'], message: 'Choose a category' })
  .refine(b => b.action !== 'start' || b.percent !== undefined, { path: ['percent'], message: 'Enter the discount %' })

export const stockAdjustSchema = z.object({
  // store_sale: sold in the shop (walk-in customer), takes `quantity` off
  mode: z.enum(['adjust', 'receive', 'count', 'store_sale']),
  quantity: z.coerce.number().int(),
  note: z.string().trim().max(240).optional(),
})
export const incomingSchema = z.object({
  incomingQty: z.coerce.number().int().min(0),
  incomingDue: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .transform(v => v ?? null),
})

// ───── Customers ─────
export const customerUpdateSchema = z.object({
  fullname: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).optional(),
  adminNote: z.string().trim().max(1000).optional(),
  marketingOptIn: z.boolean().optional(),
  marketingSms: z.boolean().optional(),
  marketingWhatsapp: z.boolean().optional(),
})

// ───── Discounts ─────
export const discountInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,24}$/, 'Use 3–24 letters, numbers, - or _'),
    description: z.string().trim().max(120).default(''),
    type: z.enum(['percent', 'fixed', 'free_delivery']),
    value: naira.default(0),
    minOrder: naira.default(0),
    zoneId: z.string().uuid().nullable().default(null),
    startsAt: optionalDate,
    endsAt: optionalDate,
    usageLimit: z.coerce.number().int().min(1).nullable().default(null),
    perCustomerLimit: z.coerce.number().int().min(1).default(1),
    firstOrderOnly: z.boolean().default(false),
    excludeSaleItems: z.boolean().default(false),
    status: z.enum(['active', 'draft']).default('active'),
  })
  .superRefine((d, ctx) => {
    if (d.type === 'percent' && (d.value < 1 || d.value > 90)) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Percent must be 1–90' })
    if (d.type === 'fixed' && d.value < 100) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Enter at least ₦100' })
    if (d.startsAt && d.endsAt && new Date(d.endsAt) <= new Date(d.startsAt)) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'End must be after start' })
  })

// ───── Delivery ─────
export const zoneInputSchema = z
  .object({
    name: z.string().trim().min(2).max(40),
    states: z.array(z.string().trim().min(2)).min(1, 'Pick at least one state'),
    standardFee: naira,
    expressFee: naira.nullable().default(null),
    etaMinDays: z.coerce.number().int().min(0).max(30),
    etaMaxDays: z.coerce.number().int().min(0).max(30),
    areasOnly: z.boolean().default(false),
    deliveryType: z.enum(['doorstep', 'park']).default('doorstep'),
    sort: z.coerce.number().int().min(0).default(0),
  })
  .refine(z => z.etaMaxDays >= z.etaMinDays, { path: ['etaMaxDays'], message: 'Max must be ≥ min' })

/** Replaces every area in one state (the admin edits a state's list, then saves). */
export const areaListSchema = z.object({
  areas: z
    .array(
      z
        .object({
          name: z.string().trim().min(2, 'Enter the area name').max(60),
          fee: naira.max(500_000),
          etaMinDays: z.coerce.number().int().min(0).max(30).nullable().default(null),
          etaMaxDays: z.coerce.number().int().min(0).max(30).nullable().default(null),
          isActive: z.boolean().default(true),
          /** Other names customers type for this place, e.g. ["VI", "V.I"] */
          aliases: z.array(z.string().trim().min(2).max(40)).max(20).default([]),
        })
        .refine(a => a.etaMinDays === null || a.etaMaxDays === null || a.etaMaxDays >= a.etaMinDays, { path: ['etaMaxDays'], message: 'Max must be ≥ min' })
    )
    .max(300)
    .refine(list => new Set(list.map(a => a.name.toLowerCase())).size === list.length, { message: 'Each area can only be listed once' }),
})

// ───── Reviews ─────
export const reviewAdminSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']).optional(),
  reply: z.string().trim().max(600).nullable().optional(),
  isSpam: z.boolean().optional(),
})

// ───── Content ─────
export const contentDraftSchema = z.object({ draft: z.record(z.string(), z.unknown()) })

// ───── Settings ─────
export const settingsSchema = z
  .object({
    storeName: z.string().trim().min(2).max(60),
    supportEmail: z.string().trim().email(),
    supportPhone: z.string().trim().min(7).max(20),
    businessAddress: z.string().trim().min(5).max(200),
    vatRate: z.coerce.number().min(0).max(30),
    vatInclusive: z.boolean(),
    payCard: z.boolean(),
    payTransfer: z.boolean(),
    payUssd: z.boolean(),
    notifyNewOrder: z.boolean(),
    notifyDailySummary: z.boolean(),
    notifyLowStock: z.boolean(),
    pickupEnabled: z.boolean(),
    pickupLocation: z.string().trim().max(200),
    pickupReadyText: z.string().trim().max(80),
    courierPartner: z.string().trim().max(60),
    expressCutoff: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
    showPromoBox: z.boolean(),
  })
  .partial()
  .refine(s => s.payCard !== false || s.payTransfer !== false || s.payUssd === true || Object.keys(s).every(k => !k.startsWith('pay')), {
    path: ['payCard'],
    message: 'Keep at least one payment method on',
  })

// ───── Staff ─────
const staffRole = z.enum(STAFF_ROLES as unknown as [string, ...string[]])
export const inviteSchema = z.object({ email: z.string().trim().toLowerCase().email(), role: staffRole })
export const staffUpdateSchema = z.object({ role: staffRole.optional(), staffStatus: z.enum(['active', 'disabled']).optional() })
export const acceptInviteSchema = z.object({
  token: z.string().min(20),
  fullname: z.string().trim().min(2).max(80),
  password: z.string().min(8, 'Use at least 8 characters').optional(),
})
