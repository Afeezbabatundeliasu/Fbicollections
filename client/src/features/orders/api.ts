import { api } from '@/lib/api'
import type { CheckoutInput, CheckoutResponse, Order } from './types'

export const ordersApi = {
  checkout: (body: CheckoutInput) => api.post<CheckoutResponse>('/orders/checkout', body),
  byReference: (reference: string) => api.get<Order>(`/orders/reference/${encodeURIComponent(reference)}`),
  mine: () => api.get<Order[]>('/orders/mine'),
  mineByNumber: (orderNumber: string) => api.get<Order>(`/orders/mine/${encodeURIComponent(orderNumber)}`),
  track: (body: { email: string; orderNumber: string }) => api.post<Order>('/orders/track', body),
  requestReturn: (orderNumber: string, body: { items: { orderItemId: string; quantity: number }[]; reason: string; note?: string }) =>
    api.post<undefined>(`/orders/mine/${encodeURIComponent(orderNumber)}/returns`, body),
}
