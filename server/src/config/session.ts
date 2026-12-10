import connectPgSimple from 'connect-pg-simple'
import type { CookieOptions, NextFunction, Request, Response } from 'express'
import session from 'express-session'
import { pgPool } from './database.js'
import { env, isProd } from './keys.js'

const PgStore = connectPgSimple(session)

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/** Normal sign-in: the session row expires after this long with no activity. */
export const IDLE_TIMEOUT_MS = (Number(env.SESSION_IDLE_HOURS) || 24) * HOUR
/** "Keep me signed in": cookie lasts this long, refreshed on every visit. */
export const REMEMBER_ME_MS = (Number(env.REMEMBER_ME_DAYS) || 30) * DAY
/** Hard limits from the moment of sign-in, however active the person is. */
const MAX_LIFETIME_MS = { normal: 7 * DAY, remembered: 90 * DAY }

export const SESSION_COOKIE = '_fbiSid'

/** Shared by express-session and clearCookie (browsers only clear a cookie when these match). */
export const sessionCookieOptions: CookieOptions = {
  httpOnly: true, // JavaScript can't read it, so XSS can't steal it
  secure: isProd, // HTTPS only in production
  sameSite: 'lax', // sent on normal links into the site, not on cross-site POSTs
  path: '/',
}

/**
 * Cookie sessions stored in Supabase Postgres (table "session"). The cookie only
 * holds a signed random id; who's signed in lives in the database row, so
 * deleting the row (logout, password change, "sign out everywhere") kills the
 * session immediately on every device.
 *
 * By default the cookie has no expiry, so it ends when the browser closes, and
 * the row ends after IDLE_TIMEOUT_MS idle. Sign-in with "Keep me signed in"
 * gives the cookie a REMEMBER_ME_MS lifetime instead (see startSession).
 *
 * The storefront proxies /api/v1/* to this server (next.config.ts rewrites), so
 * the cookie is first-party: 'lax' works and Safari/iOS keep it.
 */
export const createSessionMiddleware = () =>
  session({
    secret: env.SESSION_SECRET,
    name: SESSION_COOKIE,
    resave: false,
    saveUninitialized: false,
    rolling: true, // remembered cookies slide forward on each visit
    store: new PgStore({
      pool: pgPool,
      tableName: 'session',
      createTableIfMissing: false,
      pruneSessionInterval: false,
      ttl: IDLE_TIMEOUT_MS / 1000, // used when the cookie has no expiry
    }),
    cookie: sessionCookieOptions,
  })

/**
 * Ends sessions past their absolute lifetime, so a "remembered" phone that's
 * used every day still has to sign in again eventually. Sessions from before
 * this update (no authAt) are stamped now rather than signed out.
 */
export const enforceSessionLifetime = (req: Request, res: Response, next: NextFunction): void => {
  const s = req.session
  if (!s?.userId) return next()

  if (!s.authAt) {
    s.authAt = Date.now()
    return next()
  }

  const limit = s.remember ? MAX_LIFETIME_MS.remembered : MAX_LIFETIME_MS.normal
  if (Date.now() - s.authAt <= limit) return next()

  // regenerate = delete the old row and carry on with an empty, signed-out session
  // (req.session stays defined, so handlers that read req.session.userId don't crash).
  s.regenerate(err => {
    if (err) return next(err)
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions)
    next()
  })
}

export default createSessionMiddleware
