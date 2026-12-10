import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { productsApi } from './api'
import type { ProductDetail, ProductFilters } from './types'

export const productKeys = {
  all: ['products'] as const,
  list: (f: ProductFilters) => ['products', 'list', f] as const,
  infinite: (f: ProductFilters) => ['products', 'infinite', f] as const,
  facets: (category?: string) => ['products', 'facets', category ?? 'all'] as const,
  detail: (slug: string) => ['products', 'detail', slug] as const,
  related: (slug: string) => ['products', 'related', slug] as const,
  reviews: (slug: string, page: number) => ['products', 'reviews', slug, page] as const,
}

export function useProducts(filters: ProductFilters, enabled = true) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: () => productsApi.list(filters),
    select: r => r.data,
    placeholderData: keepPreviousData, // no layout jump while filters change
    enabled,
  })
}

/** Listing + search use "Load more" (mobile-friendly, keeps scroll position). */
export function useInfiniteProducts(filters: Omit<ProductFilters, 'page'>) {
  return useInfiniteQuery({
    queryKey: productKeys.infinite(filters),
    queryFn: ({ pageParam }) => productsApi.list({ ...filters, page: pageParam }).then(r => r.data),
    initialPageParam: 1,
    getNextPageParam: last => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useFacets(category?: string) {
  return useQuery({
    queryKey: productKeys.facets(category),
    queryFn: () => productsApi.facets(category),
    select: r => r.data,
    staleTime: 10 * 60 * 1000,
  })
}

/** `initialData` comes from the server component, so the PDP paints instantly and is SEO-complete. */
export function useProduct(slug: string, initialData?: ProductDetail | null) {
  return useQuery({
    queryKey: productKeys.detail(slug),
    queryFn: () => productsApi.get(slug).then(r => r.data),
    initialData: initialData ?? undefined,
    staleTime: 30 * 1000, // stock moves; refresh soon after hydration
  })
}

export function useRelatedProducts(slug: string) {
  return useQuery({ queryKey: productKeys.related(slug), queryFn: () => productsApi.related(slug), select: r => r.data, staleTime: 5 * 60 * 1000, enabled: Boolean(slug) })
}

export function useProductReviews(slug: string, page: number) {
  return useQuery({
    queryKey: productKeys.reviews(slug, page),
    queryFn: () => productsApi.reviews(slug, page),
    select: r => r.data,
    placeholderData: keepPreviousData,
  })
}

export function useCreateReview(slug: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof productsApi.createReview>[1]) => productsApi.createReview(slug, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products', 'reviews', slug] }),
  })
}

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: productsApi.categories, select: r => r.data, staleTime: 60 * 60 * 1000 })
}

export function useDeliveryZones() {
  // 5 min: delivery fees edited in admin show up at checkout without a hard refresh
  return useQuery({ queryKey: ['delivery-zones'], queryFn: productsApi.deliveryZones, select: r => r.data, staleTime: 5 * 60 * 1000 })
}
