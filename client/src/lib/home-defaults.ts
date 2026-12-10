import type { HeroTile, HomepageContent } from '@/features/admin/api'
import { CATEGORY_IMAGES } from '@/lib/category-images'

/**
 * Built-in homepage defaults, used until FBI sets their own in Admin → Content
 * (and to fill any item they leave empty). Shared by the storefront and the editor.
 */
export const DEFAULT_HERO_TILES: (HeroTile & { imageUrl: string })[] = [
  { imageUrl: CATEGORY_IMAGES.dresses, label: 'Dresses', link: '/shop?category=dresses' },
  { imageUrl: CATEGORY_IMAGES.tops, label: 'Tops', link: '/shop?category=tops' },
  { imageUrl: CATEGORY_IMAGES.sets, label: '2 piece', link: '/shop?category=sets' },
]

export const DEFAULT_HIGHLIGHTS = ['Nationwide delivery', 'Pay by card or transfer', 'Store on Lagos Island']

export const DEFAULT_ANNOUNCEMENTS = ['End of Year Sale · up to 50% off', 'Lagos delivery from ₦3,500 · Nationwide delivery', 'Pay by card or bank transfer · Secured by Paystack']

export const DEFAULT_TRUST: { title: string; body: string }[] = [
  { title: 'Lagos delivery from ₦3,500', body: 'Fee by area, shown at checkout' },
  { title: 'Help on WhatsApp', body: 'We reply 9am–7pm' },
  { title: 'Secure checkout', body: 'Card or bank transfer via Paystack' },
  { title: 'Visit our store', body: 'Breadfruit Plaza, Lagos Island' },
]

/** The 3 collage tiles with defaults filled in. Older content only had hero.imageUrl (the big photo). */
export function resolveHeroTiles(hero?: HomepageContent['hero']): (HeroTile & { imageUrl: string })[] {
  return DEFAULT_HERO_TILES.map((d, i) => {
    const t = hero?.tiles?.[i]
    const legacy = i === 0 ? hero?.imageUrl : null
    return {
      imageUrl: t?.imageUrl || legacy || d.imageUrl,
      label: t?.label?.trim() || d.label,
      link: t?.link?.trim() || d.link,
    }
  })
}

/** Common store links for the link pickers in the editor. */
export const STORE_LINKS = [
  { href: '/shop', label: 'All products' },
  { href: '/shop?category=new-in', label: 'New in' },
  { href: '/shop?onSale=true', label: 'Sale' },
  { href: '/shop?category=dresses', label: 'Dresses' },
  { href: '/shop?category=tops', label: 'Tops' },
  { href: '/shop?category=bottoms', label: 'Bottoms' },
  { href: '/shop?category=sets', label: 'Sets' },
  { href: '/lookbook', label: 'Lookbook' },
  { href: '/help/delivery', label: 'Delivery info' },
]
