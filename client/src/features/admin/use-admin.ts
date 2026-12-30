'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import type { ProductFilters } from '@/features/products/types'
import { notify } from '@/lib/notify'
import {
  adminApi,
  type CategoryInput,
  type CustomerPatch,
  type CustomerTab,
  type DiscountInput,
  type HomepageContent,
  type InventoryTab,
  type OrdersQuery,
  type Permission,
  type ProductInput,
  type RangeKey,
  type ReviewTab,
  type StaffRoleValue,
  type StoreSettings,
  type AreaInput,
  type BulkProductAction,
  type BulkSaleInput,
  type ZoneInput,
  type AdPlatform,
  type EmailMarketingEvent,
  type EmailMarketingStatus,
  type IntegrationInput,
} from './api'

/** Wraps a mutation: toasts the server message (success or error) and refreshes the given caches. */
function useAdminMutation<V, R = unknown>(fn: (v: V) => Promise<{ data: R; message: string }>, invalidate: QueryKey[], opts: { toast?: boolean } = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: res => {
      if (opts.toast !== false) notify.success(res.message)
      invalidate.forEach(queryKey => qc.invalidateQueries({ queryKey }))
    },
    // Errors persist (design rule). Forms also map field issues inline.
    onError: (err: Error) => notify.error(err.message),
  })
}

// ───── Shell ─────
export function useAdminMe() {
  return useQuery({ queryKey: ['admin', 'me'], queryFn: () => adminApi.me().then(r => r.data), staleTime: 30_000, refetchInterval: 60_000 })
}

export function useCan() {
  const { data } = useAdminMe()
  return (p: Permission) => Boolean(data?.permissions.includes(p))
}

export function useAdminSearch(q: string) {
  return useQuery({
    queryKey: ['admin', 'search', q],
    queryFn: () => adminApi.search(q).then(r => r.data),
    enabled: q.trim().length >= 2,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  })
}

export function useAdminNotifications() {
  return useQuery({ queryKey: ['admin', 'notifications'], queryFn: () => adminApi.notifications().then(r => r.data), refetchInterval: 60_000 })
}

export function useDashboard(range: RangeKey) {
  return useQuery({
    queryKey: ['admin', 'dashboard', range],
    queryFn: () => adminApi.dashboard(range).then(r => r.data),
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  })
}

// ───── Products + categories ─────
export function useAdminCategories() {
  return useQuery({ queryKey: ['admin', 'categories'], queryFn: () => adminApi.categories().then(r => r.data) })
}

export function useCategoryMutations() {
  const keys: QueryKey[] = [['admin', 'categories'], ['categories']]
  return {
    save: useAdminMutation(({ id, body }: { id?: string; body: CategoryInput }) => (id ? adminApi.updateCategory(id, body) : adminApi.createCategory(body)), keys),
    remove: useAdminMutation((id: string) => adminApi.deleteCategory(id), keys),
    image: useAdminMutation(({ id, file }: { id: string; file: File }) => adminApi.uploadCategoryImage(id, file), keys),
  }
}

export function useAdminProducts(f: ProductFilters) {
  return useQuery({ queryKey: ['admin', 'products', f], queryFn: () => adminApi.products(f).then(r => r.data), placeholderData: keepPreviousData })
}

export function useAdminProduct(id: string | undefined) {
  return useQuery({ queryKey: ['admin', 'product', id], queryFn: () => adminApi.product(id!).then(r => r.data), enabled: Boolean(id) })
}

export function useSaveProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: ProductInput }) => (id ? adminApi.updateProduct(id, body) : adminApi.createProduct(body)),
    onSuccess: ({ data }) => {
      qc.setQueryData(['admin', 'product', data.id], data)
      qc.invalidateQueries({ queryKey: ['admin', 'products'] })
      qc.invalidateQueries({ queryKey: ['admin', 'inventory'] })
      qc.invalidateQueries({ queryKey: ['products'] })
    },
  })
}

export function useProductActions() {
  return {
    archive: useAdminMutation((id: string) => adminApi.archiveProduct(id), [['admin', 'products'], ['products']]),
    bulk: useAdminMutation((body: { action: BulkProductAction; ids: string[] }) => adminApi.bulkProducts(body), [['admin', 'products'], ['products']]),
    duplicate: useAdminMutation((id: string) => adminApi.duplicateProduct(id), [['admin', 'products']]),
    // Storefront lists/PDPs cache prices too, so refresh those along with admin
    sale: useAdminMutation((body: BulkSaleInput) => adminApi.bulkSale(body), [['admin', 'products'], ['admin', 'promo'], ['products'], ['cart-quote']]),
  }
}

/** The store-wide "Promo prices" switch */
export function usePromo() {
  return useQuery({ queryKey: ['admin', 'promo'], queryFn: () => adminApi.promo().then(r => r.data) })
}
export function useSetPromo() {
  // Every price on the store changes, so refresh admin lists, storefront lists/pages and cart totals
  return useAdminMutation((active: boolean) => adminApi.setPromo(active), [['admin', 'promo'], ['admin', 'products'], ['products'], ['cart-quote']])
}

/** All image mutations return the fresh product, so we just replace the cache entry. */
export function useProductImages(id: string) {
  const qc = useQueryClient()
  const onSuccess = ({ data }: { data: { id: string } }) => qc.setQueryData(['admin', 'product', id], data)
  return {
    upload: useMutation({ mutationFn: (files: File[]) => adminApi.uploadImages(id, files), onSuccess }),
    remove: useMutation({ mutationFn: (imageId: string) => adminApi.deleteImage(id, imageId), onSuccess }),
    reorder: useMutation({ mutationFn: (ids: string[]) => adminApi.reorderImages(id, ids), onSuccess }),
  }
}

// ───── Inventory ─────
export function useInventory(p: { tab: InventoryTab; q?: string; page: number; sort?: 'name' }) {
  return useQuery({ queryKey: ['admin', 'inventory', p], queryFn: () => adminApi.inventory(p).then(r => r.data), placeholderData: keepPreviousData })
}

export function useStockHistory(variantId: string | null) {
  return useQuery({
    queryKey: ['admin', 'stock-history', variantId],
    queryFn: () => adminApi.stockHistory(variantId!).then(r => r.data),
    enabled: Boolean(variantId),
  })
}

export function useStockMutations() {
  // ['products']: storefront lists and product pages open in this browser refresh too
  const keys: QueryKey[] = [['admin', 'inventory'], ['admin', 'stock-history'], ['admin', 'products'], ['admin', 'dashboard'], ['products']]
  return {
    adjust: useAdminMutation(
      ({ variantId, ...body }: { variantId: string; mode: 'adjust' | 'receive' | 'count' | 'store_sale'; quantity: number; note?: string }) =>
        adminApi.adjustStock(variantId, body),
      keys
    ),
    incoming: useAdminMutation(
      ({ variantId, ...body }: { variantId: string; incomingQty: number; incomingDue: string | null }) => adminApi.setIncoming(variantId, body),
      keys
    ),
  }
}

// ───── Orders ─────
export function useAdminOrders(p: OrdersQuery) {
  return useQuery({ queryKey: ['admin', 'orders', p], queryFn: () => adminApi.orders(p).then(r => r.data), placeholderData: keepPreviousData })
}

export function useAdminOrder(id: string) {
  return useQuery({ queryKey: ['admin', 'order', id], queryFn: () => adminApi.order(id).then(r => r.data) })
}

export function useInvoice(id: string) {
  return useQuery({ queryKey: ['admin', 'invoice', id], queryFn: () => adminApi.invoice(id).then(r => r.data) })
}

export function useOrderMutations(id: string) {
  const keys: QueryKey[] = [['admin', 'order', id], ['admin', 'orders'], ['admin', 'dashboard'], ['admin', 'me']]
  return {
    status: useAdminMutation((body: Parameters<typeof adminApi.updateOrderStatus>[1]) => adminApi.updateOrderStatus(id, body), keys),
    note: useAdminMutation((note: string) => adminApi.saveOrderNote(id, note), [['admin', 'order', id]]),
    refund: useAdminMutation((body: { amount: number; restock: boolean; reason?: string }) => adminApi.refundOrder(id, body), [...keys, ['admin', 'inventory']]),
    returnStatus: useAdminMutation(
      ({ returnId, status }: { returnId: string; status: 'approved' | 'rejected' | 'refunded' }) => adminApi.updateReturn(returnId, status),
      keys
    ),
  }
}

// ───── Customers ─────
export function useCustomers(p: { tab: CustomerTab; q?: string; sort?: string; page: number }) {
  return useQuery({ queryKey: ['admin', 'customers', p], queryFn: () => adminApi.customers(p).then(r => r.data), placeholderData: keepPreviousData })
}

export function useCustomer(id: string) {
  return useQuery({ queryKey: ['admin', 'customer', id], queryFn: () => adminApi.customer(id).then(r => r.data) })
}

export function useUpdateCustomer(id: string) {
  return useAdminMutation((body: CustomerPatch) => adminApi.updateCustomer(id, body), [['admin', 'customer', id], ['admin', 'customers']])
}

// ───── Discounts ─────
export function useDiscounts() {
  return useQuery({ queryKey: ['admin', 'discounts'], queryFn: () => adminApi.discounts().then(r => r.data) })
}

export function useDiscountMutations() {
  const keys: QueryKey[] = [['admin', 'discounts']]
  return {
    save: useAdminMutation(({ id, body }: { id?: string; body: DiscountInput }) => (id ? adminApi.updateDiscount(id, body) : adminApi.createDiscount(body)), keys),
    remove: useAdminMutation((id: string) => adminApi.deleteDiscount(id), keys),
  }
}

// ───── Content ─────
export function useContent() {
  return useQuery({ queryKey: ['admin', 'content'], queryFn: () => adminApi.content().then(r => r.data), refetchOnWindowFocus: false })
}

export function useContentMutations() {
  const keys: QueryKey[] = [['admin', 'content'], ['content']]
  return {
    save: useAdminMutation((draft: HomepageContent) => adminApi.saveContent(draft), keys),
    publish: useAdminMutation(() => adminApi.publishContent(), keys),
  }
}

// ───── Delivery + settings ─────
export function useZones() {
  return useQuery({ queryKey: ['admin', 'zones'], queryFn: () => adminApi.zones().then(r => r.data) })
}

export function useZoneMutations() {
  const keys: QueryKey[] = [['admin', 'zones'], ['delivery-zones']]
  return {
    save: useAdminMutation(({ id, body }: { id?: string; body: ZoneInput }) => (id ? adminApi.updateZone(id, body) : adminApi.createZone(body)), keys),
    remove: useAdminMutation((id: string) => adminApi.deleteZone(id), keys),
    saveAreas: useAdminMutation(({ state, areas }: { state: string; areas: AreaInput[] }) => adminApi.saveAreas(state, areas), keys),
  }
}

export function useSettings() {
  return useQuery({ queryKey: ['admin', 'settings'], queryFn: () => adminApi.settings().then(r => r.data) })
}

export function useSaveSettings() {
  return useAdminMutation((body: Partial<StoreSettings>) => adminApi.updateSettings(body), [['admin', 'settings'], ['admin', 'zones']])
}

// ───── Ad integrations ─────
export function useIntegrations() {
  return useQuery({ queryKey: ['admin', 'integrations'], queryFn: () => adminApi.integrations().then(r => r.data) })
}

export function useIntegrationMutations() {
  const keys: QueryKey[] = [['admin', 'integrations'], ['marketing-config']]
  return {
    save: useAdminMutation(({ platform, body }: { platform: AdPlatform; body: IntegrationInput }) => adminApi.saveIntegration(platform, body), keys),
    test: useAdminMutation((platform: AdPlatform) => adminApi.testIntegration(platform), [['admin', 'integrations']]),
  }
}

// ───── Email marketing (Brevo) ─────
export function useEmailMarketing() {
  return useQuery({ queryKey: ['admin', 'email-marketing'], queryFn: () => adminApi.emailMarketing().then(r => r.data) })
}
export function useEmailMarketingMutations() {
  const keys: QueryKey[] = [['admin', 'email-marketing']]
  return {
    save: useAdminMutation((body: Partial<Pick<EmailMarketingStatus, 'syncContacts' | 'checkoutEvents' | 'orderEvents'>>) => adminApi.saveEmailMarketing(body), keys),
    sync: useAdminMutation(() => adminApi.syncEmailMarketing(), keys),
    test: useAdminMutation(({ event, email }: { event: EmailMarketingEvent; email?: string }) => adminApi.testEmailMarketing(event, email), keys),
  }
}

// ───── Reviews ─────
export function useAdminReviews(p: { tab: ReviewTab; rating?: number }) {
  return useQuery({ queryKey: ['admin', 'reviews', p], queryFn: () => adminApi.reviews(p).then(r => r.data), placeholderData: keepPreviousData })
}

export function useUpdateReview() {
  return useAdminMutation(
    ({ id, ...body }: { id: string; status?: 'approved' | 'rejected' | 'pending'; reply?: string | null; isSpam?: boolean }) => adminApi.updateReview(id, body),
    [['admin', 'reviews'], ['admin', 'me'], ['admin', 'dashboard']]
  )
}

// ───── Staff ─────
export function useStaff() {
  return useQuery({ queryKey: ['admin', 'staff'], queryFn: () => adminApi.staff().then(r => r.data) })
}

export function useStaffMutations() {
  const keys: QueryKey[] = [['admin', 'staff']]
  return {
    invite: useAdminMutation((body: { email: string; role: StaffRoleValue }) => adminApi.invite(body), keys),
    resend: useAdminMutation((id: string) => adminApi.resendInvite(id), keys),
    cancel: useAdminMutation((id: string) => adminApi.cancelInvite(id), keys),
    update: useAdminMutation(
      ({ id, ...body }: { id: string; role?: StaffRoleValue; staffStatus?: 'active' | 'disabled' }) => adminApi.updateStaff(id, body),
      keys
    ),
    remove: useAdminMutation((id: string) => adminApi.removeStaff(id), keys),
  }
}
