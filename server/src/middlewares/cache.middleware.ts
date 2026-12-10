import type { NextFunction, Request, Response } from 'express'
import { generateCacheKey, getCache, setCache, type CacheNamespace } from '../lib/cache.js'

/**
 * Caches successful GET JSON responses in Memcachier.
 *   router.get('/', cacheMiddleware('products', 120), controller)
 * Adds `x-cache: HIT | MISS`. Invalidate with bumpNamespace('products') after writes.
 */
export const cacheMiddleware = (ns: CacheNamespace, ttlSeconds = 60) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method !== 'GET') return next()

    const key = await generateCacheKey(req, ns)
    const cached = await getCache(key)
    if (cached !== null) {
      res.setHeader('x-cache', 'HIT')
      res.status(200).type('application/json').send(cached)
      return
    }

    const originalJson = res.json.bind(res)
    res.json = (body: unknown) => {
      if (res.statusCode === 200) void setCache(key, JSON.stringify(body), ttlSeconds)
      res.setHeader('x-cache', 'MISS')
      return originalJson(body)
    }
    next()
  }
}
