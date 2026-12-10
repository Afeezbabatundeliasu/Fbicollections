import type { NextConfig } from 'next'

// The Express API's address. Accepts "my-api.vercel.app" too: https:// is added if missing
// (a rewrite destination without it fails the build with "Invalid rewrite found").
const rawApiUrl = (process.env.API_URL ?? 'http://localhost:4000').trim().replace(/\/+$/, '')
const API_URL = /^https?:\/\//.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`

const nextConfig: NextConfig = {
  // Pin the project root locally: a stray package-lock.json higher up (e.g. in the user folder) confuses Turbopack.
  // Not on Vercel, which sets its own root (setting both there gives a "must have the same value" warning).
  ...(process.env.VERCEL ? {} : { turbopack: { root: __dirname } }),
  /**
   * The browser always calls /api/v1/* on the storefront's own domain, and
   * Vercel proxies it to the Express API. The session cookie is therefore
   * first-party: no SameSite=None, no Safari/iOS third-party-cookie drops,
   * and no CORS preflights.
   */
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${API_URL}/api/v1/:path*` }]
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
