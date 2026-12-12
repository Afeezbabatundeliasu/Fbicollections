import { config } from 'dotenv'

// Vercel injects env vars itself; only read .env locally.
if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
  config()
}

interface EnvSpec {
  key: string
  required?: boolean
}

const ENV_VARS: EnvSpec[] = [
  { key: 'NODE_ENV', required: true },
  { key: 'SUPABASE_URL', required: true },
  { key: 'SUPABASE_SERVICE_ROLE_KEY', required: true },
  { key: 'DATABASE_URL', required: true },
  { key: 'SESSION_SECRET', required: true },
  { key: 'CLIENT_URL', required: true },
  { key: 'ALLOWED_ORIGINS' },
  { key: 'API_URL', required: true },
  { key: 'PAYSTACK_SECRET_KEY', required: true },
  { key: 'CLOUDINARY_CLOUD_NAME', required: true },
  { key: 'CLOUDINARY_API_KEY', required: true },
  { key: 'CLOUDINARY_API_SECRET', required: true },
  { key: 'BREVO_API_KEY', required: true },
  { key: 'CRON_SECRET', required: true },
  { key: 'LOG_LEVEL' },
  { key: 'SESSION_IDLE_HOURS' },
  { key: 'REMEMBER_ME_DAYS' },
  { key: 'ORDER_ALERT_EMAIL' },
  { key: 'EMAIL_REPLY_TO' },
  { key: 'INTEGRATIONS_KEY' },
  { key: 'MEMCACHIER_SERVERS' },
  { key: 'MEMCACHIER_USERNAME' },
  { key: 'MEMCACHIER_PASSWORD' },
  { key: 'EMAIL_OWNER' },
  { key: 'EMAIL_SENDER_NAME' },
  { key: 'EMAIL_LOGO_URL' }, // optional: public https logo for emails (default: Cloudinary copy)
  { key: 'GOOGLE_CLIENT_ID' },
  { key: 'BREVO_LIST_ID' }, // newsletter contact list (optional)
]

interface Env {
  readonly [key: string]: string
}

const env: Env = process.env as Env

const missingKeys = ENV_VARS.filter(k => k.required && !env[k.key])
if (missingKeys.length > 0) {
  throw new Error(`Missing required env key: ${missingKeys.map(k => k.key).join(', ')}`)
}

export const isProd = env.NODE_ENV === 'production'

/** Where new-order alerts and the daily summary go (falls back to the sender address). */
export const orderAlertEmail = (): string | undefined => env.ORDER_ALERT_EMAIL || env.EMAIL_OWNER || undefined
export { env }
