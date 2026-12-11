import type { OrderStatus } from '@/lib/constants'

/** Where an order goes. line1 can be empty for park delivery (collected at the motor park). */
export type ShippingAddress = { line1: string | null; line2?: string | null; city: string; area?: string | null; state: string; deliveryType?: 'doorstep' | 'park' | 'pickup' | null; park?: string | null }

export interface OrderItem {
  id: string
  productId: string | null
  variantId: string | null
  name: string
  slug: string
  size: string
  color: string
  imageUrl: string | null
  unitPrice: number
  quantity: number
}

export interface OrderEvent {
  id: string
  status: OrderStatus | string
  note: string | null
  actor?: string | null
  createdAt: string
}

export interface Order {
  id: string
  orderNumber: string
  email: string
  fullname: string
  phone: string
  shippingAddress: ShippingAddress
  subtotal: number
  deliveryFee: number
  discount: number
  discountCode?: string | null
  deliveryMethod?: 'standard' | 'express' | 'pickup'
  total: number
  status: OrderStatus
  paymentChannel: string | null
  reference: string
  trackingNumber: string | null
  courier: string | null
  paidAt: string | null
  createdAt: string
  items: OrderItem[]
  events: OrderEvent[]
}

export interface CheckoutInput {
  items: { variantId: string; quantity: number }[]
  email: string
  fullname: string
  phone: string
  address: { line1?: string; line2?: string; city: string; area?: string; park?: string; state: string }
  saveAddress: boolean
  deliveryMethod: 'standard' | 'express' | 'pickup'
  discountCode?: string
  paymentMethod: 'card' | 'bank_transfer'
  marketingOptIn: boolean
  /** Cookie consent + ad click IDs for the server's Purchase event (lib/tracking) */
  tracking?: Partial<Record<string, string>>
}

export interface CheckoutResponse {
  orderNumber: string
  reference: string
  accessCode: string
  authorizationUrl: string
  total: number
}
