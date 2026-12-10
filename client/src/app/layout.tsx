import type { Metadata, Viewport } from 'next'
import { DM_Sans, Playfair_Display } from 'next/font/google'
import type { ReactNode } from 'react'
import { SITE } from '@/lib/constants'
import { AppProviders } from '@/providers/app-providers'
import './globals.css'

// Max 2 families (design rule). Self-hosted by next/font — no layout shift, no Google request at runtime.
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair', display: 'swap', weight: ['400', '500', '600'] })
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.tagline,
  openGraph: { siteName: SITE.name, type: 'website', locale: 'en_NG' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: '/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#16130F',
  width: 'device-width',
  initialScale: 1,
  // Stops pinch-zooming OUT past the page width (a wider-than-screen element can't make the page shrink).
  // Zooming IN stays allowed for accessibility.
  minimumScale: 1,
  viewportFit: 'cover', // lets the bottom nav pad for the iOS home indicator
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG" className={`${playfair.variable} ${dmSans.variable}`}>
      <body>
        <a href="#main" className="sr-only z-[100] bg-ink-900 px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
          Skip to content
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
