/**
 * Built-in category photos (client/public/categories). Used until an image is
 * uploaded for that category in Admin → Categories, which always wins.
 * Sub-types (e.g. party-dresses) fall back to their group's photo.
 */
export const CATEGORY_IMAGES: Record<string, string> = {
  dresses: '/categories/dresses.webp',
  tops: '/categories/tops.webp',
  bottoms: '/categories/bottoms.webp',
  sets: '/categories/sets.webp',
}

export const categoryImage = (slug: string | undefined, uploaded?: string | null, parentSlug?: string) =>
  uploaded || (slug && CATEGORY_IMAGES[slug]) || (parentSlug && CATEGORY_IMAGES[parentSlug]) || null
