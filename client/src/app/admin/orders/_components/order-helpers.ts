import type { PaymentState } from '@/features/admin/api'
import type { OrderStatus } from '@/lib/constants'

/** Same mapping as server paymentStatusOf(). */
export const paymentOf = (status: OrderStatus): PaymentState =>
  status === 'pending' ? 'pending' : status === 'failed' ? 'failed' : ['refund_pending', 'refunded', 'cancelled'].includes(status) ? 'refunded' : 'paid'

/** Mirrors TRANSITIONS in server admin.controller.ts. Cancel/refund need refund_orders. */
export const NEXT_STATUS: Partial<Record<OrderStatus, { value: OrderStatus; label: string; money?: boolean }[]>> = {
  paid: [
    { value: 'processing', label: 'Processing (packing)' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'cancelled', label: 'Cancel & refund', money: true },
  ],
  processing: [
    { value: 'shipped', label: 'Shipped' },
    { value: 'cancelled', label: 'Cancel & refund', money: true },
  ],
  shipped: [{ value: 'delivered', label: 'Delivered' }],
  refund_pending: [{ value: 'refunded', label: 'Refund done in Paystack', money: true }],
  failed: [{ value: 'refunded', label: 'Refund done in Paystack', money: true }],
}

export const DELIVERY_LABEL = { standard: 'Standard', express: 'Express', pickup: 'Store pickup' } as const

export const PAYMENT_CHANNEL: Record<string, string> = {
  card: 'Card (Paystack)',
  bank_transfer: 'Bank transfer (Paystack)',
  ussd: 'USSD (Paystack)',
  bank: 'Bank (Paystack)',
}

/** wa.me needs international format: 0803… → 234803… */
export const whatsappLink = (phone: string, text?: string) => {
  const digits = phone.replace(/\D/g, '')
  const intl = digits.startsWith('0') ? `234${digits.slice(1)}` : digits
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
