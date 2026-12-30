import { prepareImage } from '@/lib/image-prep'
import type { SeasonalSettings } from '@/lib/season'
import { api, cleanParams } from '@/lib/api'
import type { OrderStatus } from '@/lib/constants'
import type { Order } from '@/features/orders/types'
import type { Category, Pagination, ProductDetail, ProductFilters, ProductListResponse } from '@/features/products/types'
import { toQueryParams } from '@/features/products/api'

export type Permission =
  | 'view_orders'
  | 'refund_orders'
  | 'update_fulfilment'
  | 'manage_products'
  | 'edit_content'
  | 'manage_discounts'
  | 'manage_settings'
  | 'manage_staff'
  | 'view_customers'
  | 'moderate_reviews'

export interface AdminMe {
  id: string
  fullname: string
  email: string
  avatarUrl: string | null
  role: string
  roleLabel: string
  permissions: Permission[]
  badges: { orders: number; reviews: number }
}

export interface AdminSearchResults {
  orders: { id: string; orderNumber: string; fullname: string; total: number; status: OrderStatus }[]
  products: { id: string; name: string; slug: string; price: number; isActive: boolean }[]
  customers: { id: string; fullname: string; email: string; phone: string | null }[]
}

export interface AdminNotification {
  id: string
  kind: 'order' | 'stock' | 'review'
  title: string
  body: string
  href: string
  at: string | null
}

export interface ProductInput {
  name: string
  description: string
  details: string[]
  categoryId: string
  /** Normal price (always kept) */
  price: number
  /** Optional promo price: shown while "Promo prices" is ON (top of Admin → Products) */
  promoPrice: number | null
  costPrice: number | null
  isActive: boolean
  isFeatured: boolean
  publishAt: string | null
  tags: string[]
  occasions: string[]
  collections: string[]
  trackQuantity: boolean
  continueSelling: boolean
  lowStockThreshold: number
  /** Free size only: fits UK fitFrom–fitTo */
  fitFrom?: number | null
  fitTo?: number | null
  variants: { id?: string; size: string; color: string; colorHex: string; sku: string; stock: number }[]
}

// ───── Dashboard (A01) ─────
export type RangeKey = '7d' | '30d' | '90d'
export interface Kpi {
  value: number | null
  change: number | null
}
export interface Dashboard {
  range: RangeKey
  kpis: { revenue: Kpi; orders: Kpi; aov: Kpi; conversion: Kpi }
  series: { date: string; revenue: number; orders: number }[]
  topProducts: { productId: string; name: string; slug: string; imageUrl: string | null; sold: number; revenue: number }[]
  recentOrders: { id: string; orderNumber: string; fullname: string; total: number; status: OrderStatus; itemsCount: number; createdAt: string }[]
  lowStock: { variantId: string; productName: string; productSlug: string; size: string; color: string; stock: number; imageUrl: string | null }[]
  ordersToFulfil: number
  pendingReviews: number
}

// ───── Orders (A03) ─────
export type OrderTab = 'all' | 'awaiting' | 'to_pack' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
export type PaymentState = 'pending' | 'failed' | 'refunded' | 'paid'
export interface AdminOrderRow {
  id: string
  orderNumber: string
  fullname: string
  email: string
  phone: string
  total: number
  status: OrderStatus
  paymentStatus: PaymentState
  deliveryMethod: 'standard' | 'express' | 'pickup'
  itemsCount: number
  state: string
  createdAt: string
}
export interface OrdersQuery {
  tab: OrderTab
  q?: string
  range?: string
  page: number
}
export interface ReturnRequest {
  id: string
  status: 'requested' | 'approved' | 'rejected' | 'refunded'
  reason: string
  note: string | null
  createdAt: string
  items: { orderItemId: string; quantity: number }[]
}
export interface AdminOrderDetail extends Order {
  paymentStatus: PaymentState
  deliveryMethod: 'standard' | 'express' | 'pickup'
  discountCode: string | null
  internalNote: string
  refundedAmount: number
  customer: { userId: string | null; ordersCount: number; lifetimeSpent: number }
  returns: ReturnRequest[]
}
export interface Invoice {
  invoiceNumber: string
  order: Order
  deliveryMethod: string
  discountCode: string | null
  store: { name: string; address: string; email: string; phone: string }
  vat: { rate: number; inclusive: boolean; amount: number }
}

// ───── Products & stock (A02, A05) ─────
export interface AdminProductList extends Omit<ProductListResponse, 'products'> {
  /** canDelete: no orders, reviews or stock history, so a permanent delete loses nothing */
  products: (ProductListResponse['products'][number] & { canDelete: boolean })[]
  counts: { all: number; active: number; draft: number; low: number; out: number; archived: number }
  totals: { products: number; variants: number }
}
export interface AdminCategory extends Category {
  productCount: number
}
export interface CategoryInput {
  name: string
  description: string
  parentId: string | null
  isActive: boolean
  showInNav: boolean
  sort: number
}
export type InventoryTab = 'all' | 'low' | 'out' | 'incoming'
export interface InventoryRow {
  variantId: string
  productId: string
  productName: string
  productSlug: string
  imageUrl: string | null
  size: string
  color: string
  sku: string
  stock: number
  incomingQty: number
  incomingDue: string | null
  stockState: 'ok' | 'low' | 'out'
  isActive: boolean
  lowStockThreshold: number
}
export interface StockMovement {
  id: string
  change: number
  reason: 'received' | 'count' | 'sale' | 'return' | 'cancelled' | 'correction'
  note: string | null
  by: string
  orderNumber: string | null
  at: string
}

// ───── Customers (A04) ─────
export type CustomerTab = 'all' | 'repeat' | 'new' | 'subscribed'
export interface CustomerRow {
  id: string
  fullname: string
  email: string
  phone: string | null
  joinedAt: string
  ordersCount: number
  inProgress: number
  totalSpent: number
  lastOrderAt: string | null
  location: string
  marketingOptIn: boolean
  marketingSms: boolean
  marketingWhatsapp: boolean
  adminNote: string
}
export interface CustomerDetail extends CustomerRow {
  averageOrder: number
  rankPercent: number | null
  reviewsCount: number
  wishlistCount: number
  orders: { id: string; orderNumber: string; total: number; status: OrderStatus; createdAt: string; itemsCount: number }[]
  addresses: { id: string; label: string; fullname: string; phone: string; line1: string; line2: string | null; city: string; state: string; isDefault: boolean }[]
}
export type CustomerPatch = Partial<Pick<CustomerRow, 'fullname' | 'phone' | 'adminNote' | 'marketingOptIn' | 'marketingSms' | 'marketingWhatsapp'>>

// ───── Discounts (A06) ─────
export interface DiscountInput {
  code: string
  description: string
  type: 'percent' | 'fixed' | 'free_delivery'
  value: number
  minOrder: number
  zoneId: string | null
  startsAt: string | null
  endsAt: string | null
  usageLimit: number | null
  perCustomerLimit: number
  firstOrderOnly: boolean
  excludeSaleItems: boolean
  status: 'active' | 'draft'
}
export interface Discount extends DiscountInput {
  id: string
  zoneName: string | null
  state: 'active' | 'draft' | 'expired' | 'used_up' | 'scheduled'
  usedCount: number
  createdAt: string
}

// ───── Content (A07) ─────
export interface HomeSection {
  key: string
  label: string
  visible: boolean
}
/** One photo in the hero collage: [0] the big one, [1] top-right, [2] bottom-right. */
export interface HeroTile {
  imageUrl: string | null
  label: string
  link: string
}

export interface HomepageContent {
  /** message = first line; messages = extra lines that rotate after it */
  announcement: { enabled: boolean; message: string; messages?: string[] }
  hero: {
    eyebrow: string
    headline: string
    subtext: string
    primaryLabel: string
    primaryLink: string
    secondaryLabel: string
    secondaryLink: string
    /** Legacy: the big collage photo. Kept in step with tiles[0].imageUrl. */
    imageUrl: string | null
    showFrom: string | null
    until: string | null
    /** The 3 collage photos with their label and link (defaults: Dresses, Tops, Sets) */
    tiles?: HeroTile[]
    /** The ✓ lines under the buttons */
    highlights?: string[]
  }
  /** With a code: "Copy code" button. Without: a link button (ctaLabel to ctaLink), e.g. "Shop the sale". */
  promo: { eyebrow: string; title: string; body: string; code: string; ctaLabel?: string; ctaLink?: string }
  lookbook: { eyebrow: string; title: string; body: string; imageUrl: string | null; collection: string }
  testimonials: { quote: string; name: string; city: string }[]
  ugc: { imageUrl: string; handle: string; link?: string }[]
  newsletter: { title: string; body: string }
  /** "Why shop with us" row: 4 items, icons fixed by position (delivery, help, payment, store) */
  trust?: { title: string; body: string }[]
  /** Santa hat, tree/2027, snow and an optional top-bar line. Missing = automatic by date. */
  seasonal?: SeasonalSettings
  sections: HomeSection[]
}
export interface ContentState {
  draft: HomepageContent
  published: HomepageContent
  publishedAt: string | null
  updatedAt: string
  updatedBy: string | null
  hasUnpublished: boolean
}

/** show = active on the store · hide = draft · archive = retired · restore = archive → draft · delete = permanent (only products with no history) */
export type BulkProductAction = 'show' | 'hide' | 'archive' | 'restore' | 'delete'

/** Put products on X% off (or end the sale). scope: picked rows, a category (incl. sub-types) or all active. */
export interface BulkSaleInput {
  action: 'start' | 'end'
  scope: 'ids' | 'category' | 'all'
  productIds?: string[]
  categorySlug?: string
  percent?: number
}

// ───── Delivery + settings (A08, A10) ─────
export interface ShippingZone {
  id: string
  name: string
  states: string[]
  standardFee: number
  expressFee: number | null
  etaMinDays: number
  etaMaxDays: number
  /** Customers must pick a listed area (no "Other area" at the default fee) */
  areasOnly: boolean
  /** doorstep = street address required; park = sent to the motor park in their town, address optional */
  deliveryType: 'doorstep' | 'park'
  sort: number
}
export type ZoneInput = Omit<ShippingZone, 'id'>
/** A place inside a state with its own fee. Null ETA = use the zone's. */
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
export type AreaInput = Pick<ShippingArea, 'name' | 'fee' | 'etaMinDays' | 'etaMaxDays' | 'isActive' | 'aliases'>
export interface StoreSettings {
  storeName: string
  supportEmail: string
  supportPhone: string
  businessAddress: string
  vatRate: number
  vatInclusive: boolean
  payCard: boolean
  payTransfer: boolean
  payUssd: boolean
  notifyNewOrder: boolean
  notifyDailySummary: boolean
  notifyLowStock: boolean
  pickupEnabled: boolean
  pickupLocation: string
  pickupReadyText: string
  courierPartner: string
  expressCutoff: string
  /** Promo code box in the cart and at checkout */
  showPromoBox: boolean
  updatedAt: string
  paystackMode?: 'live' | 'test'
  ownerEmail?: string | null
}

// ───── Reviews (A09) ─────
export type ReviewTab = 'pending' | 'approved' | 'rejected' | 'spam'
export interface AdminReview {
  id: string
  rating: number
  title: string
  body: string
  sizeBought: string | null
  fit: string | null
  status: 'pending' | 'approved' | 'rejected'
  isSpam: boolean
  verifiedPurchase: boolean
  adminReply: string | null
  repliedAt: string | null
  createdAt: string
  author: string
  authorEmail: string
  product: { name: string; slug: string; imageUrl: string | null }
}

// ───── Staff (A10) ─────
export const STAFF_ROLES = [
  { value: 'owner', label: 'Owner', hint: 'Everything, including payments and the team' },
  { value: 'store_manager', label: 'Store manager', hint: 'Orders, refunds, products, content, discounts, customers' },
  { value: 'fulfilment', label: 'Fulfilment', hint: 'Orders, delivery status and stock' },
  { value: 'content_editor', label: 'Content editor', hint: 'Homepage, banners and reviews' },
  { value: 'customer_care', label: 'Customer care', hint: 'Orders, customers and reviews' },
] as const
export type StaffRoleValue = (typeof STAFF_ROLES)[number]['value']

/** Read-only copy of server/src/lib/permissions.ts MATRIX for the A10 table. */
export const PERMISSION_ROWS: { key: Permission; label: string }[] = [
  { key: 'view_orders', label: 'View orders' },
  { key: 'refund_orders', label: 'Refund & cancel orders' },
  { key: 'update_fulfilment', label: 'Update fulfilment status' },
  { key: 'manage_products', label: 'Manage products & stock' },
  { key: 'edit_content', label: 'Edit homepage & banners' },
  { key: 'manage_discounts', label: 'Create discounts' },
  { key: 'view_customers', label: 'View customers' },
  { key: 'moderate_reviews', label: 'Moderate reviews' },
  { key: 'manage_settings', label: 'Payments, delivery & store settings' },
  { key: 'manage_staff', label: 'Invite & remove admins' },
]
export const ROLE_MATRIX: Record<StaffRoleValue, Permission[]> = {
  owner: PERMISSION_ROWS.map(p => p.key),
  store_manager: ['view_orders', 'refund_orders', 'update_fulfilment', 'manage_products', 'edit_content', 'manage_discounts', 'view_customers', 'moderate_reviews'],
  fulfilment: ['view_orders', 'update_fulfilment', 'manage_products'],
  content_editor: ['edit_content', 'moderate_reviews'],
  customer_care: ['view_orders', 'view_customers', 'moderate_reviews'],
}
export interface StaffMember {
  id: string
  fullname: string
  email: string
  avatarUrl: string | null
  role: StaffRoleValue
  roleLabel: string
  status: 'active' | 'disabled'
  lastActiveAt: string | null
  joinedAt: string
}
export interface StaffInvite {
  id: string
  email: string
  role: StaffRoleValue
  roleLabel: string
  invitedBy: string | null
  createdAt: string
  expiresAt: string
  expired: boolean
}

type Paged<K extends string, T, C extends string> = { [P in K]: T[] } & { counts: Record<C, number>; pagination: Pagination }

/** Opens a CSV export in a new tab; the session cookie authorises it (same origin). */
export const downloadCsv = (path: string, params: Record<string, unknown> = {}) => {
  const qs = new URLSearchParams(Object.entries(cleanParams(params)).map(([k, v]) => [k, String(v)])).toString()
  window.location.href = `/api/v1${path}${qs ? `?${qs}` : ''}`
}

// ───── Ad integrations (Admin → Integrations) ─────
export type AdPlatform = 'meta' | 'tiktok' | 'snapchat' | 'google'
export interface AdminIntegration {
  platform: AdPlatform
  enabled: boolean
  pixelId: string
  adsConversionId: string
  adsConversionLabel: string
  domainVerification: string
  hasToken: boolean
  tokenLast4: string | null
  /** false when INTEGRATIONS_KEY changed since the token was saved: re-enter it */
  tokenReadable: boolean
  testEventCode: string
  lastEventAt: string | null
  lastEventName: string | null
  lastError: string | null
  lastErrorAt: string | null
  updatedAt: string
}
export interface IntegrationLogRow {
  id: number
  platform: AdPlatform
  eventName: string
  eventId: string | null
  ok: boolean
  httpStatus: number | null
  error: string | null
  createdAt: string
}
export interface IntegrationInput {
  enabled?: boolean
  pixelId?: string
  adsConversionId?: string
  adsConversionLabel?: string
  domainVerification?: string
  testEventCode?: string
  apiToken?: string
  clearToken?: boolean
}

// ───── Email marketing (Brevo) ─────
export type EmailMarketingEvent = 'checkout_started' | 'order_paid' | 'order_delivered'
export interface EmailMarketingStatus {
  syncContacts: boolean
  checkoutEvents: boolean
  orderEvents: boolean
  fieldsReady: boolean
  webhookToken: string
  lastSyncAt: string | null
  lastSyncCount: number | null
  lastEventAt: string | null
  lastEventName: string | null
  lastError: string | null
  lastErrorAt: string | null
  /** People who agreed to marketing emails (newsletter or "send me offers") */
  consentedContacts: number
}

export const adminApi = {
  // Shell
  me: () => api.get<AdminMe>('/admin/me'),
  search: (q: string) => api.get<AdminSearchResults>('/admin/search', { q }),
  notifications: () => api.get<{ items: AdminNotification[]; unread: number }>('/admin/notifications'),
  dashboard: (range: RangeKey) => api.get<Dashboard>('/admin/dashboard', { range }),

  // Products
  categories: () => api.get<AdminCategory[]>('/admin/categories'),
  createCategory: (body: CategoryInput) => api.post<{ id: string }>('/admin/categories', body),
  updateCategory: (id: string, body: CategoryInput) => api.put<undefined>(`/admin/categories/${id}`, body),
  deleteCategory: (id: string) => api.delete<undefined>(`/admin/categories/${id}`),
  uploadCategoryImage: async (id: string, file: File) => {
    const fd = new FormData()
    fd.append('image', await prepareImage(file))
    return api.postForm<{ imageUrl: string }>(`/admin/categories/${id}/image`, fd)
  },
  products: (f: ProductFilters) => api.get<AdminProductList>('/admin/products', toQueryParams(f)),
  product: (id: string) => api.get<ProductDetail>(`/admin/products/${id}`),
  createProduct: (body: ProductInput) => api.post<ProductDetail>('/admin/products', body),
  updateProduct: (id: string, body: ProductInput) => api.put<ProductDetail>(`/admin/products/${id}`, body),
  duplicateProduct: (id: string) => api.post<ProductDetail>(`/admin/products/${id}/duplicate`),
  archiveProduct: (id: string) => api.delete<undefined>(`/admin/products/${id}`),
  bulkSale: (body: BulkSaleInput) => api.post<{ changed: number }>('/admin/products/sale', body),
  promo: () => api.get<{ active: boolean; withPromo: number }>('/admin/promo'),
  setPromo: (active: boolean) => api.put<{ active: boolean; withPromo: number }>('/admin/promo', { active }),
  bulkProducts: (body: { action: BulkProductAction; ids: string[] }) => api.post<{ changed?: number; deleted?: number; kept?: number }>('/admin/products/bulk', body),
  /**
   * Photos are shrunk in the browser, then sent one per request: Vercel refuses
   * requests over ~4.5MB, so several photos in one request would fail.
   * Returns the product as it is after the last photo.
   */
  uploadImages: async (id: string, files: File[]) => {
    let last: { data: ProductDetail; message: string } | null = null
    for (const file of files) {
      const fd = new FormData()
      fd.append('images', await prepareImage(file))
      last = await api.postForm<ProductDetail>(`/admin/products/${id}/images`, fd)
    }
    if (!last) throw new Error('No photos selected')
    return { ...last, message: files.length > 1 ? `${files.length} photos added` : last.message }
  },
  deleteImage: (id: string, imageId: string) => api.delete<ProductDetail>(`/admin/products/${id}/images/${imageId}`),
  reorderImages: (id: string, imageIds: string[]) => api.put<ProductDetail>(`/admin/products/${id}/images/order`, { imageIds }),

  // Inventory
  inventory: (p: { tab: InventoryTab; q?: string; page: number; sort?: 'name' }) =>
    api.get<Paged<'rows', InventoryRow, InventoryTab>>('/admin/inventory', cleanParams(p)),
  adjustStock: (variantId: string, body: { mode: 'adjust' | 'receive' | 'count' | 'store_sale'; quantity: number; note?: string }) =>
    api.post<{ stock: number }>(`/admin/inventory/${variantId}/adjust`, body),
  setIncoming: (variantId: string, body: { incomingQty: number; incomingDue: string | null }) =>
    api.put<undefined>(`/admin/inventory/${variantId}/incoming`, body),
  stockHistory: (variantId: string) => api.get<StockMovement[]>(`/admin/inventory/${variantId}/history`),

  // Orders
  orders: (p: OrdersQuery) => api.get<Paged<'orders', AdminOrderRow, OrderTab>>('/admin/orders', cleanParams(p)),
  order: (id: string) => api.get<AdminOrderDetail>(`/admin/orders/${id}`),
  invoice: (id: string) => api.get<Invoice>(`/admin/orders/${id}/invoice`),
  updateOrderStatus: (id: string, body: { status: OrderStatus; note?: string; trackingNumber?: string; courier?: string; notifyCustomer?: boolean }) =>
    api.patch<Order>(`/admin/orders/${id}/status`, body),
  saveOrderNote: (id: string, note: string) => api.patch<undefined>(`/admin/orders/${id}/note`, { note }),
  refundOrder: (id: string, body: { amount: number; restock: boolean; reason?: string }) => api.post<Order>(`/admin/orders/${id}/refund`, body),
  updateReturn: (id: string, status: 'approved' | 'rejected' | 'refunded') => api.patch<undefined>(`/admin/returns/${id}`, { status }),

  // Customers
  customers: (p: { tab: CustomerTab; q?: string; sort?: string; page: number }) =>
    api.get<Paged<'customers', CustomerRow, CustomerTab>>('/admin/customers', cleanParams(p)),
  customer: (id: string) => api.get<CustomerDetail>(`/admin/customers/${id}`),
  updateCustomer: (id: string, body: CustomerPatch) => api.patch<undefined>(`/admin/customers/${id}`, body),

  // Discounts
  discounts: () => api.get<{ discounts: Discount[]; summary: { active: number; redemptions: number; discountGiven: number } }>('/admin/discounts'),
  createDiscount: (body: DiscountInput) => api.post<Discount>('/admin/discounts', body),
  updateDiscount: (id: string, body: DiscountInput) => api.put<Discount>(`/admin/discounts/${id}`, body),
  deleteDiscount: (id: string) => api.delete<undefined>(`/admin/discounts/${id}`),

  // Content
  content: (key = 'homepage') => api.get<ContentState>(`/admin/content/${key}`),
  saveContent: (draft: HomepageContent, key = 'homepage') => api.put<undefined>(`/admin/content/${key}`, { draft }),
  publishContent: (key = 'homepage') => api.post<undefined>(`/admin/content/${key}/publish`),
  uploadContentImage: async (file: File) => {
    const fd = new FormData()
    fd.append('image', await prepareImage(file))
    return api.postForm<{ url: string; publicId: string }>('/admin/content-images', fd)
  },

  // Delivery + settings
  zones: () => api.get<{ zones: ShippingZone[]; areas: ShippingArea[]; settings: StoreSettings }>('/admin/delivery-zones'),
  saveAreas: (state: string, areas: AreaInput[]) => api.put<undefined>(`/admin/delivery-areas/${encodeURIComponent(state)}`, { areas }),
  integrations: () => api.get<{ integrations: AdminIntegration[]; log: IntegrationLogRow[] }>('/admin/integrations'),
  emailMarketing: () => api.get<EmailMarketingStatus>('/admin/email-marketing'),
  saveEmailMarketing: (body: Partial<Pick<EmailMarketingStatus, 'syncContacts' | 'checkoutEvents' | 'orderEvents'>>) => api.put<undefined>('/admin/email-marketing', body),
  syncEmailMarketing: () => api.post<{ count: number }>('/admin/email-marketing/sync'),
  testEmailMarketing: (event: EmailMarketingEvent, email?: string) => api.post<undefined>('/admin/email-marketing/test', { event, email }),
  saveIntegration: (platform: AdPlatform, body: IntegrationInput) => api.put<undefined>(`/admin/integrations/${platform}`, body),
  testIntegration: (platform: AdPlatform) => api.post<undefined>(`/admin/integrations/${platform}/test`),
  createZone: (body: ZoneInput) => api.post<undefined>('/admin/delivery-zones', body),
  updateZone: (id: string, body: ZoneInput) => api.put<undefined>(`/admin/delivery-zones/${id}`, body),
  deleteZone: (id: string) => api.delete<undefined>(`/admin/delivery-zones/${id}`),
  settings: () => api.get<StoreSettings>('/admin/settings'),
  updateSettings: (body: Partial<StoreSettings>) => api.put<StoreSettings>('/admin/settings', body),

  // Reviews
  reviews: (p: { tab: ReviewTab; rating?: number }) =>
    api.get<{ reviews: AdminReview[]; counts: Record<ReviewTab, number>; average: number }>('/admin/reviews', cleanParams(p)),
  updateReview: (id: string, body: { status?: 'approved' | 'rejected' | 'pending'; reply?: string | null; isSpam?: boolean }) =>
    api.patch<undefined>(`/admin/reviews/${id}`, body),

  // Staff
  staff: () => api.get<{ members: StaffMember[]; invites: StaffInvite[] }>('/admin/staff'),
  invite: (body: { email: string; role: StaffRoleValue }) => api.post<undefined>('/admin/staff/invites', body),
  resendInvite: (id: string) => api.post<undefined>(`/admin/staff/invites/${id}/resend`),
  cancelInvite: (id: string) => api.delete<undefined>(`/admin/staff/invites/${id}`),
  updateStaff: (id: string, body: { role?: StaffRoleValue; staffStatus?: 'active' | 'disabled' }) => api.patch<undefined>(`/admin/staff/${id}`, body),
  removeStaff: (id: string) => api.delete<undefined>(`/admin/staff/${id}`),
}

/** Public (no admin session) — invite acceptance + visit ping. */
export const publicAdminApi = {
  lookupInvite: (token: string) =>
    api.get<{ email: string; role: string; roleLabel: string; hasAccount: boolean; needsPassword: boolean }>('/staff-invites/lookup', { token }),
  acceptInvite: (body: { token: string; fullname: string; password?: string }) => api.post<{ email: string }>('/staff-invites/accept', body),
  visit: (vid: string) => api.post<undefined>('/visit', { vid }),
}
