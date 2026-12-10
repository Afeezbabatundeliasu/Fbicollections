import type { ImageLoaderProps } from 'next/image'

/**
 * Serves Cloudinary images through Cloudinary's own CDN with f_auto/q_auto
 * and the exact width Next asks for — skips Vercel's image optimiser (and its
 * per-image cost). Non-Cloudinary URLs are returned untouched.
 */
export function cloudinaryLoader({ src, width, quality }: ImageLoaderProps) {
  if (!src.includes('res.cloudinary.com') || !src.includes('/upload/')) return src
  const params = ['f_auto', `q_${quality ?? 'auto'}`, 'c_limit', `w_${width}`].join(',')
  return src.replace('/upload/', `/upload/${params}/`)
}

/** Design ratios (flag for content team): product 4:5, category 3:4, hero 2:1 desktop / 2:3 mobile. */
export const RATIO = {
  product: 'aspect-[4/5]',
  category: 'aspect-[3/4]',
} as const
