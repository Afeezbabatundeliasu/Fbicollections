'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useCurrentUser } from '@/features/auth/use-auth'
import { notify } from '@/lib/notify'
import { accountApi, type AddressInput } from './api'

const wishlistKey = ['me', 'wishlist'] as const

export function useWishlist() {
  const { isAuthenticated } = useCurrentUser()
  return useQuery({ queryKey: wishlistKey, queryFn: () => accountApi.wishlist().then(r => r.data), enabled: isAuthenticated })
}

/**
 * Optimistic heart toggle. Guests are sent to sign in (and brought back),
 * since the wishlist is account-bound by design.
 */
export function useToggleWishlist() {
  const qc = useQueryClient()
  const router = useRouter()
  const { isAuthenticated } = useCurrentUser()
  const { data } = useWishlist()
  const saved = new Set(data?.productIds ?? [])

  const mutation = useMutation({
    mutationFn: ({ productId, add }: { productId: string; add: boolean }) =>
      add ? accountApi.addToWishlist(productId) : accountApi.removeFromWishlist(productId),
    onMutate: async ({ productId, add }) => {
      await qc.cancelQueries({ queryKey: wishlistKey })
      const prev = qc.getQueryData<typeof data>(wishlistKey)
      if (prev) {
        qc.setQueryData(wishlistKey, {
          productIds: add ? [productId, ...prev.productIds] : prev.productIds.filter(id => id !== productId),
          products: add ? prev.products : prev.products.filter(p => p.id !== productId),
        })
      }
      return { prev }
    },
    onError: (err: Error, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(wishlistKey, ctx.prev)
      notify.error(err.message)
    },
    onSuccess: (_r, { add }) => notify.success(add ? 'Saved to your wishlist' : 'Removed from your wishlist'),
    onSettled: () => qc.invalidateQueries({ queryKey: wishlistKey }),
  })

  const toggle = (productId: string) => {
    if (!isAuthenticated) {
      router.push(`/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`)
      return
    }
    mutation.mutate({ productId, add: !saved.has(productId) })
  }

  return { isSaved: (id: string) => saved.has(id), toggle }
}

export function useAddresses(enabled = true) {
  return useQuery({ queryKey: ['me', 'addresses'], queryFn: () => accountApi.addresses().then(r => r.data), enabled })
}

export function useSaveAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: AddressInput }) => (id ? accountApi.updateAddress(id, body) : accountApi.createAddress(body)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me', 'addresses'] }),
  })
}

export function useDeleteAddress() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: accountApi.deleteAddress, onSuccess: () => qc.invalidateQueries({ queryKey: ['me', 'addresses'] }) })
}
