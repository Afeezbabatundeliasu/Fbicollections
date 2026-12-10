import { existsSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { v2 as cloudinary } from 'cloudinary'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'

/**
 * Email logo. Mail apps (Gmail, Outlook) fetch images from the internet, so the
 * logo can't live on localhost. It's stored on Cloudinary under a fixed name,
 * which gives a public HTTPS address that works in dev and production.
 * Override with EMAIL_LOGO_URL if you'd rather host it elsewhere.
 */
const PUBLIC_ID = 'fbi-collections/brand/email-logo'

export const emailLogoUrl = () =>
  env.EMAIL_LOGO_URL ||
  (env.CLOUDINARY_CLOUD_NAME ? `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/w_160,h_160,c_fit,f_png/${PUBLIC_ID}.png` : '')

/**
 * Uploads server/assets/email-logo.png once (overwrite:false = no-op after the
 * first time). Runs on local start; on Vercel the file isn't bundled, so it
 * quietly skips — by then the logo is already on Cloudinary.
 */
export async function ensureEmailLogo() {
  if (env.EMAIL_LOGO_URL || !env.CLOUDINARY_CLOUD_NAME) return
  const file = join(dirname(fileURLToPath(import.meta.url)), '../../assets/email-logo.png')
  if (!existsSync(file)) return
  try {
    const dataUri = `data:image/png;base64,${readFileSync(file).toString('base64')}`
    await cloudinary.uploader.upload(dataUri, { public_id: PUBLIC_ID, overwrite: false, resource_type: 'image' })
    logger.info('Email logo ready on Cloudinary')
  } catch (err) {
    logger.warn({ message: (err as Error).message }, 'Email logo upload skipped')
  }
}
