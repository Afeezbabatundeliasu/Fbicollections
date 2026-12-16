'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { BadgeCheck, MessageSquareText } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { RatingStars } from '@/components/ui/commerce'
import { ErrorState } from '@/components/ui/feedback'
import { InputField, SelectField, TextareaField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { SkeletonText } from '@/components/ui/skeleton'
import { useCurrentUser } from '@/features/auth/use-auth'
import { useCreateReview, useProductReviews } from '@/features/products/use-products'
import { notify } from '@/lib/notify'
import { formatDate } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { Star } from 'lucide-react'
import { sizeText } from '@/lib/sizes'

const FIT_LABEL = { small: 'Runs small', true: 'True to size', large: 'Runs large' } as const

export function Reviews({ slug, ratingAvg, ratingCount }: { slug: string; ratingAvg: number; ratingCount: number }) {
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const { data, isLoading, isError, refetch } = useProductReviews(slug, page)
  const { isAuthenticated } = useCurrentUser()
  const router = useRouter()

  const openForm = () => (isAuthenticated ? setFormOpen(true) : router.push(`/auth/login?redirect=${encodeURIComponent(`/products/${slug}#reviews`)}`))
  const totalPages = data ? Math.max(1, Math.ceil(data.total / 10)) : 1

  return (
    <section id="reviews" className="mt-20 scroll-mt-28" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-overline text-brand-text">Reviews</p>
          <h2 id="reviews-title" className="mt-2 text-[28px] md:text-[32px]">
            What customers say
          </h2>
        </div>
        <button type="button" onClick={openForm} className="flex min-h-11 items-center gap-1 text-sm hover:text-brand-text">
          Write a review →
        </button>
      </div>

      {isLoading ? (
        <SkeletonText lines={6} className="mt-8" />
      ) : isError ? (
        <ErrorState message="Reviews didn't load." onRetry={() => refetch()} />
      ) : !data || data.total === 0 ? (
        <div className="mt-8 flex flex-col items-start gap-4 rounded-sm bg-surface p-6 text-muted-foreground sm:flex-row sm:items-center">
          <MessageSquareText className="size-5 shrink-0" aria-hidden />
          <p className="flex-1">No reviews yet. Bought this piece? Tell others how it fits.</p>
          <Button variant="outline" onClick={openForm}>
            Write the first review
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-10 md:grid-cols-[280px_1fr] lg:gap-16">
          <div>
            <p className="flex items-end gap-3">
              <span className="font-display text-6xl leading-none">{ratingAvg.toFixed(1)}</span>
              <span className="pb-1">
                <RatingStars value={ratingAvg} />
                <span className="mt-1 block text-xs text-muted-foreground">Based on {ratingCount} review{ratingCount === 1 ? '' : 's'}</span>
              </span>
            </p>
            <ul className="mt-6 flex flex-col gap-2" aria-label="Rating breakdown">
              {data.distribution.map(d => {
                const pct = data.total ? Math.round((d.count / data.total) * 100) : 0
                return (
                  <li key={d.star} className="flex items-center gap-3 text-xs">
                    <span className="w-6">{d.star}★</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100">
                      <span className="block h-full bg-gold-500" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-8 text-right text-muted-foreground">{pct}%</span>
                  </li>
                )
              })}
            </ul>
            {data.fitTrue != null && <p className="mt-4 text-sm font-medium">{data.fitTrue}% say it fits true to size</p>}
          </div>
          <div>
            <ul className="divide-y divide-border">
              {data.reviews.map(r => (
                <li key={r.id} className="py-6 first:pt-0">
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <RatingStars value={r.rating} />
                    {r.fit && FIT_LABEL[r.fit]}
                  </p>
                  <p className="mt-2 font-medium">{r.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-700">{r.body}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>{r.author}</span>
                    {r.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-success-700">
                        · <BadgeCheck className="size-3.5" aria-hidden /> Verified buyer
                      </span>
                    )}
                    {r.sizeBought && <span>· {sizeText(r.sizeBought)}</span>}
                    <span>· {formatDate(r.createdAt)}</span>
                  </p>
                  {r.adminReply && (
                    <div className="mt-3 rounded-sm bg-surface p-3 text-sm">
                      <p className="text-xs font-medium text-brand-text">Reply from FBI Collections</p>
                      <p className="mt-1">{r.adminReply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <nav className="mt-6 flex items-center gap-3" aria-label="Review pages">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                  Previous
                </Button>
                <span className="text-sm">
                  Page {page} of {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                  Next
                </Button>
              </nav>
            )}
          </div>
        </div>
      )}

      <ReviewForm slug={slug} open={formOpen} onOpenChange={setFormOpen} />
    </section>
  )
}

const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose a star rating').max(5),
  title: z.string().trim().min(3, 'Add a short title').max(80),
  body: z.string().trim().min(10, 'Tell others a bit more (10+ characters)').max(1500),
  sizeBought: z.string().max(20).optional(),
  fit: z.enum(['small', 'true', 'large', '']).optional(),
})
type ReviewValues = z.infer<typeof reviewSchema>

function ReviewForm({ slug, open, onOpenChange }: { slug: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const create = useCreateReview(slug)
  const { register, handleSubmit, control, reset, formState } = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 0, title: '', body: '', sizeBought: '', fit: '' },
    mode: 'onBlur',
  })

  const onSubmit = handleSubmit(values =>
    create.mutate(
      { ...values, fit: values.fit || undefined, sizeBought: values.sizeBought || undefined },
      {
        onSuccess: ({ message }) => {
          notify.success(message)
          reset()
          onOpenChange(false)
        },
        onError: err => notify.error(err.message),
      }
    )
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Write a review" side="center">
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <Controller
          control={control}
          name="rating"
          render={({ field, fieldState }) => (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Your rating</legend>
              <div className="flex" role="radiogroup">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" role="radio" aria-checked={field.value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => field.onChange(n)} className="flex size-11 items-center justify-center">
                    <Star className={n <= field.value ? 'size-7 fill-gold-500 text-gold-500' : 'size-7 text-ink-300'} />
                  </button>
                ))}
              </div>
              {fieldState.error && (
                <p role="alert" className="mt-1 text-sm text-error-700">
                  {fieldState.error.message}
                </p>
              )}
            </fieldset>
          )}
        />
        <InputField label="Title" placeholder="e.g. Perfect for Sunday service" error={formState.errors.title?.message} {...register('title')} />
        <TextareaField label="Your review" placeholder="How does it fit and feel?" error={formState.errors.body?.message} {...register('body')} />
        <div className="grid grid-cols-2 gap-4">
          <InputField label="Size bought" optional placeholder="M" {...register('sizeBought')} />
          <SelectField label="Fit" optional placeholder="Choose" options={[{ value: 'small', label: 'Runs small' }, { value: 'true', label: 'True to size' }, { value: 'large', label: 'Runs large' }]} {...register('fit')} />
        </div>
        <Button type="submit" loading={create.isPending} loadingText="Submitting…">
          Submit review
        </Button>
        <p className="text-xs text-muted-foreground">Reviews are checked before they appear, usually within a day.</p>
      </form>
    </Sheet>
  )
}
