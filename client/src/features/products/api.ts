import { api, cleanParams } from '@/lib/api'
import type { Category, DeliveryZone, Facets, ProductCard, ProductDetail, ProductFilters, ProductListResponse, ReviewsResponse } from './types'

export const toQueryParams = (f: ProductFilters) =>
  cleanParams({
    ...f,
    sizes: f.sizes?.join(','),
    colors: f.colors?.join(','),
    inStock: f.inStock ? 'true' : undefined,
    onSale: f.onSale ? 'true' : undefined,
    featured: f.featured ? 'true' : undefined,
    lowStock: f.lowStock ? 'true' : undefined,
  })

export const productsApi = {
  list: (filters: ProductFilters) => api.get<ProductListResponse>('/products', toQueryParams(filters)),
  facets: (category?: string) => api.get<Facets>('/products/facets', cleanParams({ category })),
  get: (slug: string) => api.get<ProductDetail>(`/products/${slug}`),
  related: (slug: string) => api.get<ProductCard[]>(`/products/${slug}/related`),
  reviews: (slug: string, page: number) => api.get<ReviewsResponse>(`/products/${slug}/reviews`, { page }),
  createReview: (slug: string, body: { rating: number; title: string; body: string; sizeBought?: string; fit?: string }) =>
    api.post<undefined>(`/products/${slug}/reviews`, body),
  categories: () => api.get<Category[]>('/categories'),
  deliveryZones: () => api.get<DeliveryZone[]>('/delivery-zones'),
}
