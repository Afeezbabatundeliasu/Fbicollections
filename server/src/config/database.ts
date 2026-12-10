import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import pg from 'pg'
import { env } from './keys.js'

/**
 * Supabase client with the service_role key — bypasses RLS, so it must only
 * ever live on the server. Every model in src/models goes through this.
 * Module-level singleton: survives across warm serverless invocations.
 */
export const supabase: SupabaseClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

/**
 * Raw Postgres pool — used only by the session store (connect-pg-simple).
 * Point DATABASE_URL at Supabase's *transaction pooler* (port 6543) so
 * hundreds of short-lived Vercel functions don't exhaust direct connections.
 */
export const pgPool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: 3,
  idleTimeoutMillis: 10_000,
  ssl: { rejectUnauthorized: false },
})

export const pingDatabase = async (): Promise<boolean> => {
  const { error } = await supabase.from('categories').select('id', { head: true, count: 'exact' })
  return !error
}
