'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { ordersApi } from './api'

export function useCheckout() {
  return useMutation({ mutationFn: ordersApi.checkout })
}

/**
 * Polls the order every 2s while it's still "pending". Each poll makes the
 * server re-verify with Paystack, so this self-heals even if the webhook never
 * arrives. Bank transfers can take a minute to land, so we allow ~2 minutes
 * before showing the "still confirming" state.
 */
const MAX_POLLS = 60

export function useOrderByReference(reference: string | null) {
  return useQuery({
    queryKey: ['orders', 'reference', reference],
    queryFn: () => ordersApi.byReference(reference!).then(r => r.data),
    enabled: Boolean(reference),
    retry: 2,
    refetchInterval: q => (q.state.data?.status === 'pending' && q.state.dataUpdateCount < MAX_POLLS ? 2000 : false),
  })
}

export function useMyOrders(enabled = true) {
  return useQuery({ queryKey: ['me', 'orders'], queryFn: () => ordersApi.mine().then(r => r.data), enabled })
}

export function useMyOrder(orderNumber: string) {
  return useQuery({ queryKey: ['me', 'orders', orderNumber], queryFn: () => ordersApi.mineByNumber(orderNumber).then(r => r.data) })
}

export function useTrackOrder() {
  return useMutation({ mutationFn: ordersApi.track })
}
