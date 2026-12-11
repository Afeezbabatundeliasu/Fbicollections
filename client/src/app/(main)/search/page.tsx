import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ListingView } from '@/components/listing/listing-view'
import { TrackSearch } from '@/components/track-search'

type Props = { searchParams: Promise<{ q?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams
  return { title: q ? `Search: ${q}` : 'Search', robots: { index: false } }
}

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams
  return (
    <Suspense>
      <TrackSearch q={q} />
      <ListingView title={q ? `Results for “${q}”` : 'Search'} intro={q ? undefined : 'Use the search bar to find a piece.'} />
    </Suspense>
  )
}
