import type { MetadataRoute } from 'next'

/** Lets shoppers "Add to Home Screen" with the brand icon on iOS/Android. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FBI Collections',
    short_name: 'FBI',
    description: 'Wear Confidence At Affordable Price',
    start_url: '/',
    display: 'standalone',
    background_color: '#FBF8F3',
    theme_color: '#16130F',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/logo-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
