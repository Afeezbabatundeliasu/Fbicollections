export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi',
  'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers',
  'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
] as const

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'failed'
  | 'refund_pending'
  | 'refunded'

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'brand' }> = {
  pending: { label: 'Awaiting payment', tone: 'warning' },
  paid: { label: 'Confirmed', tone: 'brand' },
  processing: { label: 'Preparing', tone: 'info' },
  shipped: { label: 'On the way', tone: 'info' },
  delivered: { label: 'Delivered', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  failed: { label: 'Payment failed', tone: 'error' },
  refund_pending: { label: 'Refund in progress', tone: 'warning' },
  refunded: { label: 'Refunded', tone: 'neutral' },
}

/** Customer-facing tracking steps. */
export const TRACKING_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'paid', label: 'Order confirmed' },
  { status: 'processing', label: 'Being prepared' },
  { status: 'shipped', label: 'Out with courier' },
  { status: 'delivered', label: 'Delivered' },
]

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Best selling' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
] as const

export const LOW_STOCK_THRESHOLD = 3
export const MAX_QTY_PER_LINE = 10

export const SITE = {
  name: 'FBI Collections',
  tagline: 'Wear Confidence At Affordable Price',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  legalName: 'FBI Collections Ltd',
  /** CAC registration number, shown in the footer and on invoices. */
  cac: 'RC 9333731',
  supportEmail: 'fbicollectionsltd@gmail.com',
  /** Online return requests are off until FBI sets a returns policy. Admin can still record returns. */
  returnsEnabled: false,
  whatsapp: '+234 812 359 9686',
  address: 'Breadfruit Plaza, 10 Davies Street, Balogun, Lagos Island',
}

/** Social profiles confirmed by FBI (6 Dec 2026). Add Facebook / X here if they get them. */
export const SOCIAL = {
  instagram: 'https://www.instagram.com/clothingbyfbi',
  instagramHandle: '@clothingbyfbi',
  tiktok: 'https://www.tiktok.com/@fblcollections',
}

/** Courier tracking page — confirm the exact GIG URL format before launch. */
export const courierTrackingUrl = (trackingNumber: string) => `https://giglogistics.com/track?waybill=${encodeURIComponent(trackingNumber)}`

export const RETURN_REASONS = ['Too small', 'Too big', 'Not as pictured', 'Faulty or damaged', 'Wrong item sent', 'Changed my mind'] as const
