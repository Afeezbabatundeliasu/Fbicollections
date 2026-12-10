'use client'

import { BadgeCheck, Ban, Check, MessageSquareReply, Star, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { ProductImage } from '@/components/product-image'
import { Button } from '@/components/ui/button'
import { RatingStars } from '@/components/ui/commerce'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { TextareaField } from '@/components/ui/field'
import type { AdminReview, ReviewTab } from '@/features/admin/api'
import { useAdminReviews, useUpdateReview } from '@/features/admin/use-admin'
import { formatDate } from '@/lib/utils'
import { MiniSelect, PageHeader, TableSkeleton, Tabs } from '../_components/ui'

const TABS: { value: ReviewTab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'spam', label: 'Spam' },
]
const RATINGS = [{ value: '', label: 'All ratings' }, ...[5, 4, 3, 2, 1].map(n => ({ value: String(n), label: `${n} star${n === 1 ? '' : 's'}` }))]
const FIT = { small: 'Runs small', true: 'True to size', large: 'Runs large' } as const

/** A09 — Reviews: approve/reject, reply publicly, mark spam. Only published reviews count toward the rating. */
export default function ReviewsPage() {
  const [tab, setTab] = useState<ReviewTab>('pending')
  const [rating, setRating] = useState('')
  const { data, isLoading, isError, refetch } = useAdminReviews({ tab, rating: Number(rating) || undefined })

  return (
    <div className="mx-auto max-w-[1000px]">
      <PageHeader
        title="Reviews"
        subtitle={
          data ? (
            <span className="flex items-center gap-2">
              <Star className="size-4 fill-gold-500 text-gold-500" aria-hidden /> {data.average || '—'} average from {data.counts.approved} published
            </span>
          ) : (
            ' '
          )
        }
        actions={<MiniSelect label="Rating" value={rating} onChange={setRating} options={RATINGS} />}
      />
      <Tabs id="reviews" tabs={TABS} value={tab} onChange={setTab} counts={data?.counts} />

      <div className="mt-4">
        {isError ? (
          <ErrorState message="Reviews didn't load." onRetry={() => refetch()} />
        ) : isLoading || !data ? (
          <TableSkeleton rows={4} cols={2} />
        ) : data.reviews.length === 0 ? (
          <EmptyState icon={tab === 'pending' ? Check : Star} title={tab === 'pending' ? 'All caught up' : 'Nothing here'} description={tab === 'pending' ? 'New reviews appear here for you to check before they go live.' : 'No reviews in this list.'} />
        ) : (
          <ul className="space-y-3">
            {data.reviews.map(r => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function ReviewCard({ review: r }: { review: AdminReview }) {
  const update = useUpdateReview()
  const [replying, setReplying] = useState(false)
  const [reply, setReply] = useState(r.adminReply ?? '')
  const busy = update.isPending

  return (
    <li className="rounded-md border border-border bg-surface p-4 sm:p-5">
      <div className="flex gap-3">
        <Link href={`/products/${r.product.slug}`} target="_blank" className="shrink-0">
          <ProductImage src={r.product.imageUrl} alt="" sizes="48px" className="w-12 rounded-sm" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <RatingStars value={r.rating} />
            <span className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            on <span className="text-foreground">{r.product.name}</span>
          </p>
          <h3 className="mt-2 font-sans text-sm font-semibold">{r.title}</h3>
          <p className="mt-1 text-sm whitespace-pre-line text-ink-700">{r.body}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{r.author}</span>
            {r.verifiedPurchase && (
              <span className="flex items-center gap-1 text-success-700">
                <BadgeCheck className="size-3.5" aria-hidden /> Verified purchase
              </span>
            )}
            {r.sizeBought && <span>Bought {r.sizeBought}</span>}
            {r.fit && <span>{FIT[r.fit as keyof typeof FIT]}</span>}
          </p>
          {r.adminReply && !replying && (
            <div className="mt-3 rounded-sm bg-ivory p-3 text-sm">
              <p className="text-xs font-medium text-brand-text">Reply from FBI Collections</p>
              <p className="mt-1">{r.adminReply}</p>
            </div>
          )}
          {replying && (
            <div className="mt-3">
              <TextareaField label="Public reply" rows={3} maxLength={600} value={reply} onChange={e => setReply(e.target.value)} hint={`Shown under the review on the product page · ${reply.length}/600`} />
              <div className="mt-2 flex gap-2">
                <Button size="sm" loading={busy} onClick={() => update.mutate({ id: r.id, reply: reply.trim() || null }, { onSuccess: () => setReplying(false) })}>
                  Save reply
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setReplying(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {r.status !== 'approved' && !r.isSpam && (
              <Button size="sm" disabled={busy} onClick={() => update.mutate({ id: r.id, status: 'approved' })}>
                <Check /> Publish
              </Button>
            )}
            {r.status !== 'rejected' && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => update.mutate({ id: r.id, status: 'rejected' })}>
                <X /> {r.status === 'approved' ? 'Unpublish' : 'Reject'}
              </Button>
            )}
            {!replying && (
              <Button size="sm" variant="ghost" onClick={() => setReplying(true)}>
                <MessageSquareReply /> {r.adminReply ? 'Edit reply' : 'Reply'}
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => update.mutate({ id: r.id, isSpam: !r.isSpam })}>
              <Ban /> {r.isSpam ? 'Not spam' : 'Spam'}
            </Button>
          </div>
        </div>
      </div>
    </li>
  )
}
