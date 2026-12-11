import type { Request } from 'express'
import { Client as Memcached } from 'memjs'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'

const CACHE_PREFIX = 'fbi:v1'
const DEFAULT_TTL = 60

let client: Memcached | null | undefined

/** Lazily-created Memcachier client. Returns null when MEMCACHIER_SERVERS isn't set — caching becomes a no-op. */
const getClient = (): Memcached | null => {
  if (client !== undefined) return client
  if (!env.MEMCACHIER_SERVERS) {
    logger.info('Memcachier not configured — caching disabled')
    client = null
    return client
  }
  client = Memcached.create(env.MEMCACHIER_SERVERS, {
    username: env.MEMCACHIER_USERNAME || undefined,
    password: env.MEMCACHIER_PASSWORD || undefined,
    timeout: 1,
    retries: 1,
    failover: false,
  })
  return client
}

/**
 * Namespaces let us invalidate a whole family of keys (every product-list
 * variant, every filter combination) in one write, which memcached can't do by
 * pattern. Each key embeds the namespace's version; bumping the version
 * orphans the old keys and they expire on their own TTL.
 */
export type CacheNamespace = 'products' | 'categories' | 'delivery' | 'content' | 'marketing'

const versionKey = (ns: CacheNamespace) => `${CACHE_PREFIX}:ns:${ns}`

const getNamespaceVersion = async (ns: CacheNamespace): Promise<string> => {
  const c = getClient()
  if (!c) return '0'
  try {
    const { value } = await c.get(versionKey(ns))
    return value ? value.toString() : '0'
  } catch {
    return '0'
  }
}

export const bumpNamespace = async (ns: CacheNamespace): Promise<void> => {
  const c = getClient()
  if (!c) return
  try {
    await c.set(versionKey(ns), String(Date.now()), { expires: 0 })
    logger.debug({ ns }, 'Cache namespace bumped')
  } catch (error) {
    logger.warn({ err: error, ns }, 'Cache namespace bump failed')
  }
}

/** Stable key from path + sorted query string, scoped to a namespace version. */
export const generateCacheKey = async (req: Request, ns: CacheNamespace): Promise<string> => {
  const version = await getNamespaceVersion(ns)
  const query = Object.entries(req.query)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(',') : String(v)}`)
    .join('&')
  return `${CACHE_PREFIX}:${ns}:${version}:${req.baseUrl}${req.path}${query ? `?${query}` : ''}`.slice(0, 250)
}

export const getCache = async (key: string): Promise<string | null> => {
  const c = getClient()
  if (!c) return null
  try {
    const { value } = await c.get(key)
    return value ? value.toString() : null
  } catch (error) {
    logger.warn({ err: error, key }, 'Cache GET failed — continuing without cache')
    return null
  }
}

export const setCache = async (key: string, value: string, ttl = DEFAULT_TTL): Promise<void> => {
  const c = getClient()
  if (!c) return
  try {
    await c.set(key, value, { expires: ttl })
  } catch (error) {
    logger.warn({ err: error, key }, 'Cache SET failed')
  }
}
