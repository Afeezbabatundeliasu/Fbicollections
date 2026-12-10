import type { NextFunction, Request, Response } from 'express'
import type { ZodTypeAny } from 'zod'
import { sendError } from '../lib/responseHandler.js'

type Source = 'body' | 'query'

/**
 * Validates req.body (or req.query) against a Zod schema. On success the parsed,
 * typed value replaces the original; on failure → 400 with field-level details
 * the client can map straight onto react-hook-form errors.
 */
export const validate = (schema: ZodTypeAny, source: Source = 'body') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      const details = result.error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message }))
      sendError(res, 400, details[0]?.message ?? 'Validation failed', details)
      return
    }
    if (source === 'body') req.body = result.data
    // Express 5 makes req.query a getter, so stash the parsed copy instead.
    else res.locals.query = result.data
    next()
  }
}
