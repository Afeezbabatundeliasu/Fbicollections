'use client'

import { use } from 'react'
import { ErrorState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminProduct } from '@/features/admin/use-admin'
import { ProductForm } from '../_components/product-form'

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading, isError, refetch } = useAdminProduct(id)

  if (isLoading) return <Skeleton className="h-[600px] max-w-4xl" />
  if (isError || !data) return <ErrorState message="This product didn't load." onRetry={() => refetch()} />
  // key resets the form when the saved product comes back with new variant ids
  return <ProductForm key={data.id + data.variants.map(v => v.id).join()} product={data} />
}
