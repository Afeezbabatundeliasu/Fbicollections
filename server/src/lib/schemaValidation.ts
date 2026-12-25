import { z } from 'zod'

/** One-size-fits-most products use this as their only size. Same text in client/src/lib/sizes.ts. */
export const FREE_SIZE = 'Free size'

/** Shop-by-occasion tags (mega menu column). */
export const OCCASIONS = ['Party & owambe', 'Office / corporate', 'Casual & weekend', 'Travel'] as const

const email = z.string().trim().toLowerCase().email('Enter a valid email address')
// Nigerian mobile: 080…, 081…, 070…, 090…, 091… or +234 / 234 prefix
const phone = z
  .string()
  .trim()
  .transform(v => v.replace(/[\s-]/g, ''))
  .refine(v => /^(\+?234|0)[789][01]\d{8}$/.test(v), 'Enter a valid Nigerian phone number, e.g. 0803 123 4567')
const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number')
const otp = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code')

/**
 * A person's name: letters (any language, accents included) plus spaces, - ' and .
 * Blocks numbers, commas and symbols, so an address can't be typed in as a name.
 * Same rule on the website: client/src/app/(main)/checkout/schema.ts
 */
const NAME_CHARS = /^\p{L}[\p{L}\p{M}\s.'’-]*$/u
const personName = (empty: string) =>
  z
    .string()
    .trim()
    .transform(s => s.replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(2, empty)
        .max(60, 'Keep the name under 60 characters. Put the address in the address fields.')
        .regex(NAME_CHARS, 'Use letters only in the name. Put the address in the address fields.')
        .refine(s => s.split(' ').length <= 6, 'That looks too long for a name. Put the address in the address fields.')
    )

// ───── Auth ─────
export const registerSchema = z.object({
  fullname: personName('Enter your full name'),
  email,
  phone: phone.optional(),
  password,
  marketingOptIn: z.boolean().default(false),
})
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password'), remember: z.boolean().default(false) })
export const emailOnlySchema = z.object({ email })
export const verifyEmailSchema = z.object({ email, code: otp })
export const resetPasswordSchema = z.object({ email, code: otp, password })
export const googleAuthSchema = z.object({ accessToken: z.string().min(10), remember: z.boolean().default(false) })
export const updateProfileSchema = z.object({
  fullname: personName('Enter your full name').optional(),
  phone: phone.optional(),
  marketingOptIn: z.boolean().optional(),
})
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password })

// ───── Addresses ─────
export const addressSchema = z.object({
  label: z.string().trim().max(30).default('Home'),
  fullname: personName('Enter the recipient name'),
  phone,
  line1: z.string().trim().min(5, 'Enter the street address'),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2, 'Enter the city or area'),
  state: z.string().trim().min(2, 'Choose a state'),
  isDefault: z.boolean().default(false),
})

// ───── Catalogue ─────
const csv = z
  .string()
  .optional()
  .transform(v => (v ? v.split(',').map(s => s.trim()).filter(Boolean) : []))

export const productQuerySchema = z.object({
  category: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'Invalid category')
    .optional(),
  occasion: z.string().trim().max(40).optional(),
  collection: z.string().trim().max(60).optional(),
  status: z.enum(['active', 'draft', 'archived']).optional(),
  stock: z.enum(['in', 'low', 'out']).optional(),
  lowStock: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => v === 'true'),
  q: z.string().trim().max(80).optional(),
  sizes: csv,
  colors: csv,
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => v === 'true'),
  onSale: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => v === 'true'),
  featured: z
    .enum(['true', 'false'])
    .optional()
    .transform(v => v === 'true'),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular', 'rating']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
})
export type ProductQuery = z.infer<typeof productQuerySchema>

const variantInput = z.object({
  id: z.string().uuid().optional(),
  // "free size" in any spelling is stored as exactly 'Free size'
  size: z
    .string()
    .trim()
    .min(1)
    .transform(s => (/^free[\s-]?size$/i.test(s) ? FREE_SIZE : s)),
  color: z.string().trim().min(1),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #16130F'),
  sku: z.string().trim().min(3),
  stock: z.coerce.number().int().min(0),
})

export const productInputSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10, 'Add a short description'),
    details: z.array(z.string().trim().min(1)).default([]),
    categoryId: z.string().uuid('Choose a category'),
    /** Normal price (always kept) */
    price: z.coerce.number().int().min(100, 'Price must be at least ₦100'),
    /** Optional promo price: shown while "Promo prices" is ON (Products page) */
    promoPrice: z.coerce.number().int().positive().nullable().optional(),
    costPrice: z.coerce.number().int().min(0).nullable().optional(),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    publishAt: z.string().datetime({ offset: true }).nullable().optional(),
    tags: z.array(z.string().trim().toLowerCase()).default([]),
    occasions: z.array(z.enum(OCCASIONS)).default([]),
    collections: z.array(z.string().trim().min(1)).default([]),
    trackQuantity: z.boolean().default(true),
    continueSelling: z.boolean().default(false),
    lowStockThreshold: z.coerce.number().int().min(0).max(100).default(3),
    /** Free size only: "Fits UK fitFrom to fitTo" (both or neither) */
    fitFrom: z.coerce.number().int().min(4).max(30).nullable().optional(),
    fitTo: z.coerce.number().int().min(4).max(30).nullable().optional(),
    variants: z.array(variantInput).min(1, 'Add at least one size/colour'),
  })
  .refine(p => !p.variants.some(v => v.size === FREE_SIZE) || p.variants.every(v => v.size === FREE_SIZE), {
    message: 'A free-size product can only use "Free size" (no other sizes)',
    path: ['variants'],
  })
  .refine(p => (p.fitFrom == null) === (p.fitTo == null), { message: 'Fill in both sizes, or leave both empty', path: ['fitTo'] })
  .refine(p => p.fitFrom == null || p.fitTo == null || p.fitTo >= p.fitFrom, { message: 'The second size must be the same or bigger', path: ['fitTo'] })
  .refine(p => !p.promoPrice || p.promoPrice < p.price, {
    message: 'Promo price must be lower than the normal price',
    path: ['promoPrice'],
  })
export type ProductInput = z.infer<typeof productInputSchema>

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(3, 'Add a short title').max(80),
  body: z.string().trim().min(10, 'Tell others a bit more (10+ characters)').max(1500),
  sizeBought: z.string().trim().max(20).optional(),
  fit: z.enum(['small', 'true', 'large']).optional(),
})

// ───── Cart & checkout ─────
export const cartItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(10),
})
const deliveryMethod = z.enum(['standard', 'express', 'pickup']).default('standard')
const discountCode = z
  .string()
  .trim()
  .toUpperCase()
  .max(24)
  .optional()
  .transform(v => v || undefined)

export const cartQuoteSchema = z.object({
  items: z.array(cartItemSchema).max(30),
  state: z.string().optional(),
  area: z.string().trim().max(80).optional(),
  street: z.string().trim().max(300).optional(),
  deliveryMethod,
  discountCode,
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('').transform(() => undefined)),
})

export const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'Your cart is empty').max(30),
  email,
  fullname: personName('Enter your full name'),
  phone,
  address: z.object({
    /** Required for doorstep delivery (checked in OrderService once the state's delivery type is known); optional for park delivery */
    line1: z.string().trim().max(160).optional(),
    line2: z.string().trim().max(120).optional(),
    city: z.string().trim().min(2, 'Enter the city or area'),
    state: z.string().trim().min(2, 'Choose a state'),
    /** Delivery area picked at checkout ("Lekki"); prices the delivery */
    area: z.string().trim().max(80).optional(),
    /** Park delivery: preferred motor park, e.g. "Iwo Road park" */
    park: z.string().trim().max(80).optional(),
  }),
  saveAddress: z.boolean().default(false),
  deliveryMethod,
  discountCode,
  paymentMethod: z.enum(['card', 'bank_transfer']).default('card'),
  marketingOptIn: z.boolean().default(false),
  /** From the browser: cookie consent, ad click IDs and pixel cookies (for the Purchase conversion event) */
  tracking: z
    .object({
      consent: z.enum(['granted', 'denied']).optional(),
      fbp: z.string().max(200).optional(),
      fbc: z.string().max(300).optional(),
      ttclid: z.string().max(300).optional(),
      ttp: z.string().max(200).optional(),
      scid: z.string().max(200).optional(),
      sccid: z.string().max(300).optional(),
      gclid: z.string().max(300).optional(),
      gaClientId: z.string().max(100).optional(),
      pageUrl: z.string().max(500).optional(),
    })
    .optional(),
})
export type CheckoutInput = z.infer<typeof checkoutSchema>

export const guestOrderLookupSchema = z.object({ email, orderNumber: z.string().trim().toUpperCase().min(5) })

// ───── Admin ─────
export const orderStatusUpdateSchema = z.object({
  status: z.enum(['processing', 'shipped', 'delivered', 'cancelled', 'refunded']),
  note: z.string().trim().max(240).optional(),
  trackingNumber: z.string().trim().max(60).optional(),
  courier: z.string().trim().max(40).optional(),
  notifyCustomer: z.boolean().default(true),
})

export const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  source: z.enum(['footer', 'homepage', 'checkout']).default('footer'),
})
