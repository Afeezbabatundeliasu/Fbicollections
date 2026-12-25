// Mirrors server/src/models/product.ts response shapes.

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
  /** Set when archived (retired); null for active and draft */
  archivedAt?: string | null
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

export interface ProductImage {
  id: string
  url: string
  publicId: string | null
  alt: string
  sort: number
}

export interface ProductDetail {
  id: string
  name: string
  slug: string
  price: number
  compareAtPrice: number | null
  /** Admin only: normal price (always kept) and optional promo price */
  regularPrice?: number
  promoPrice?: number | null
  categoryId: string | null
  categorySlug: string | null
  categoryName: string | null
  parentCategorySlug: string | null
  parentCategoryName: string | null
  ratingAvg: number
  ratingCount: number
  isFeatured: boolean
  isActive: boolean
  /** Set when archived (retired); null for active and draft */
  archivedAt?: string | null
  createdAt: string
  description: string
  details: string[]
  tags: string[]
  occasions: string[]
  collections: string[]
  costPrice: number | null
  publishAt: string | null
  trackQuantity: boolean
  continueSelling: boolean
  lowStockThreshold: number
  /** Free size: fits UK fitFrom–fitTo (null when not set) */
  fitFrom?: number | null
  fitTo?: number | null
  updatedAt: string
  updatedByName?: string | null
  images: ProductImage[]
  variants: ProductVariant[]
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ProductListResponse {
  products: ProductCard[]
  pagination: Pagination
}

export interface ProductFilters {
  category?: string
  occasion?: string
  collection?: string
  status?: 'active' | 'draft' | 'archived'
  stock?: 'in' | 'low' | 'out'
  lowStock?: boolean
  q?: string
  sizes?: string[]
  colors?: string[]
  minPrice?: number
  maxPrice?: number
  inStock?: boolean
  onSale?: boolean
  featured?: boolean
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'rating'
  page?: number
  limit?: number
}

export interface Facets {
  sizes: string[]
  colors: string[]
  minPrice: number
  maxPrice: number
}

export interface Review {
  id: string
  rating: number
  title: string
  body: string
  sizeBought: string | null
  fit: 'small' | 'true' | 'large' | null
  status: 'pending' | 'approved' | 'rejected'
  verifiedPurchase: boolean
  adminReply?: string | null
  author: string
  productName?: string
  productSlug?: string
  createdAt: string
}

export interface ReviewsResponse {
  reviews: Review[]
  distribution: { star: number; count: number }[]
  total: number
  fitTrue?: number | null
}

export interface Category {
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

export const OCCASIONS = ['Party & owambe', 'Office / corporate', 'Casual & weekend', 'Travel'] as const

/** A place inside a state with its own delivery fee (Lekki ₦3,500). */
export interface DeliveryArea {
  name: string
  /** Other names customers type for this place ("VI", "Benin City") */
  aliases: string[]
  fee: number
  etaMinDays: number
  etaMaxDays: number
}

/** One state's delivery: default fee for unlisted areas + its listed areas. */
export interface DeliveryZone {
  state: string
  zoneName: string
  /** Fee for "Other area" in this state (unused when areasOnly) */
  fee: number
  expressFee: number | null
  etaMinDays: number
  etaMaxDays: number
  /** Only the listed areas can be delivered to */
  areasOnly: boolean
  /** doorstep = to the street address; park = to the motor park in their town (address optional) */
  deliveryType: 'doorstep' | 'park'
  areas: DeliveryArea[]
}
