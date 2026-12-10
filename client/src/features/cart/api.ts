import { api } from '@/lib/api'

export type CartIssue = 'unavailable' | 'out_of_stock' | 'quantity_reduced'

export interface QuoteLine {
  variantId: string
  productId: string
  name: string
  slug: string
  size: string
  color: string
  imageUrl: string | null
  unitPrice: number
  compareAtPrice: number | null
  quantity: number
  requestedQuantity: number
  stock: number
  lineTotal: number
  issue: CartIssue | null
}

export type DeliveryMethod = 'standard' | 'express' | 'pickup'

export interface DeliveryQuote {
  method?: DeliveryMethod
  state: string
  /** Listed area the fee is for, or null for the state's default / pickup */
  area: string | null
  /** park = collected at the motor park in their town; pickup = in store */
  type: 'doorstep' | 'park' | 'pickup'
  fee: number
  isFree: boolean
  etaLabel: string
}

export interface DeliveryOption {
  value: DeliveryMethod
  label: string
  fee: number
  eta: string
  available: boolean
  location?: string
  /** Standard only: doorstep or park delivery */
  type?: 'doorstep' | 'park'
}

export interface CartQuote {
  lines: QuoteLine[]
  itemCount: number
  subtotal: number
  delivery: DeliveryQuote | null
  methods: DeliveryOption[]
  discount: { code: string; description: string; amount: number; freeDelivery: boolean } | null
  discountError: string | null
  paymentMethods: { card: boolean; bankTransfer: boolean }
  total: number
  hasIssues: boolean
  /** The state only delivers to listed areas and none is chosen yet */
  needsArea: boolean
  /** Show the promo code box (Admin → Settings) */
  promoCodes: boolean
}

export interface QuoteOptions {
  state?: string
  /** Town / area as typed ("Lekki", "Benin City"); matched to FBI's price list on the server */
  area?: string
  /** Street address, matched when the town doesn't name a listed place */
  street?: string
  deliveryMethod?: DeliveryMethod
  discountCode?: string
  email?: string
}

export const cartApi = {
  quote: (items: { variantId: string; quantity: number }[], opts: QuoteOptions = {}) => api.post<CartQuote>('/cart/quote', { items, ...opts }),
}
