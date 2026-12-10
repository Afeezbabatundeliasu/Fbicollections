import 'server-only'

const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '')

/**
 * Server-component fetch straight to the API (no rewrite hop). Used for SEO
 * metadata and first paint of product pages; cached by Next for `revalidate`s.
 * Returns null instead of throwing so a page can still render its own error state.
 */
export async function serverGet<T>(path: string, revalidate = 120): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, { next: { revalidate } })
    if (!res.ok) return null
    const json = (await res.json()) as { body: T }
    return json.body
  } catch {
    return null
  }
}
