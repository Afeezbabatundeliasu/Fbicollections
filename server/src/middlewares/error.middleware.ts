import { randomUUID } from 'crypto'
import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { pinoHttp } from 'pino-http'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'
import { AppError, sendError } from '../lib/responseHandler.js'

export const createExpressLogger = () =>
  pinoHttp({
    logger,
    genReqId: () => randomUUID(),
    serializers: {
      req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
    autoLogging: { ignore: req => req.url === '/health' },
  })

export const setupGlobalErrorHandlers = (): void => {
  process.on('uncaughtException', error => {
    logger.fatal({ err: error }, 'Uncaught exception')
    // On Vercel, exiting kills concurrent requests in the same warm instance.
    if (!process.env.VERCEL) setTimeout(() => process.exit(1), 1000)
  })
  process.on('unhandledRejection', reason => {
    logger.error({ reason }, 'Unhandled rejection')
  })
}

export const appErrorHandler = (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.details)
  }
  if (err instanceof multer.MulterError) {
    return sendError(res, 400, err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5MB or smaller' : err.message)
  }
  // Postgres unique violation surfaced through Supabase
  if ((err as { code?: string }).code === '23505') {
    return sendError(res, 409, 'That record already exists')
  }

  logger.error({ err }, 'Unhandled error')
  const message = env.NODE_ENV === 'development' ? err.message : 'Something went wrong on our side. Please try again.'
  sendError(res, 500, message)
}

export const notFoundRoutes = (req: Request, res: Response) => {
  sendError(res, 404, `Cannot find ${req.method} ${req.originalUrl}`)
}
