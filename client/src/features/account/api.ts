import { api } from '@/lib/api'
import type { ProductCard } from '@/features/products/types'

export interface Address {
  id: string
  label: string
  fullname: string
  phone: string
  line1: string
  line2: string | null
  city: string
  state: string
  isDefault: boolean
}

export type AddressInput = Omit<Address, 'id' | 'line2'> & { line2?: string }

export const accountApi = {
  wishlist: () => api.get<{ productIds: string[]; products: ProductCard[] }>('/me/wishlist'),
  addToWishlist: (productId: string) => api.put<undefined>(`/me/wishlist/${productId}`),
  removeFromWishlist: (productId: string) => api.delete<undefined>(`/me/wishlist/${productId}`),
  addresses: () => api.get<Address[]>('/me/addresses'),
  createAddress: (body: AddressInput) => api.post<Address>('/me/addresses', body),
  updateAddress: (id: string, body: AddressInput) => api.put<Address>(`/me/addresses/${id}`, body),
  deleteAddress: (id: string) => api.delete<undefined>(`/me/addresses/${id}`),
}
