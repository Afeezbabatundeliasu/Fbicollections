import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import helmet from 'helmet'
import { pingDatabase } from './config/database.js'
import { env } from './config/keys.js'
import { isAllowedOrigin } from './config/origins.js'
import { AppError } from './lib/responseHandler.js'
import logger from './config/logger.js'
import createSessionMiddleware, { enforceSessionLifetime } from './config/session.js'
import { appErrorHandler, createExpressLogger, notFoundRoutes, setupGlobalErrorHandlers } from './middlewares/error.middleware.js'
import { globalLimiter } from './middlewares/rateLimit.middleware.js'
import adminRoutes from './routes/admin.routes.js'
import authRoutes from './routes/auth.routes.js'
import catalogRoutes from './routes/catalog.routes.js'
import cronRoutes from './routes/cron.routes.js'
import orderRoutes from './routes/order.routes.js'
import productRoutes from './routes/product.routes.js'
import userRoutes from './routes/user.routes.js'
import { ensureEmailLogo } from './lib/emailLogo.js'

declare global {
  namespace Express {
    interface Request {
      rawBody?: Buffer
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    userId?: string
    role?: string
    /** When this person signed in (ms). Used for the absolute session lifetime. */
    authAt?: number
    /** Signed in with "Keep me signed in". */
    remember?: boolean
  }
}

const app = express()
setupGlobalErrorHandlers()

app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(helmet())
app.use(createExpressLogger())

const jsonWithRawBody = express.json({
  limit: '1mb',
  verify: (req: Request, _res: Response, buf: Buffer) => {
    req.rawBody = buf // Paystack signature is computed over the exact bytes
  },
})

// Lean path: crons + Paystack webhook — no session, CORS or rate limit.
app.use('/api', jsonWithRawBody, cronRoutes)

// CORS only matters for direct calls (local dev on another port, mobile apps).
// The storefront normally reaches us through its same-origin /api/v1 rewrite.
// Allowed addresses: config/origins.ts (CLIENT_URL + ALLOWED_ORIGINS + the live domain with/without www).
app.use(
  cors({
    origin: (origin, cb) => (!origin || isAllowedOrigin(origin) ? cb(null, true) : cb(new AppError(`Origin ${origin} not allowed`, 403))),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  })
)

app.use(createSessionMiddleware())
app.use(enforceSessionLifetime)
app.use(globalLimiter)
app.use(jsonWithRawBody)
app.use(express.urlencoded({ extended: true, limit: '1mb' }))

app.get('/health', async (_req: Request, res: Response) => {
  const dbReachable = await pingDatabase()
  res.status(dbReachable ? 200 : 503).json({
    status: dbReachable ? 'success' : 'error',
    database: dbReachable ? 'connected' : 'unreachable',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/products', productRoutes)
app.use('/api/v1', catalogRoutes)
app.use('/api/v1', orderRoutes)
app.use('/api/v1/me', userRoutes)
app.use('/api/v1/admin', adminRoutes)

app.use(notFoundRoutes)
app.use((err: Error, req: Request, res: Response, next: NextFunction) => appErrorHandler(err, req, res, next))

const PORT = Number(process.env.PORT) || 4000

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    logger.info(`API running in ${env.NODE_ENV} mode on http://localhost:${PORT}`)
    void ensureEmailLogo()
  })
}

export default app
