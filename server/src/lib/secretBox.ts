import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { env } from '../config/keys.js'

/**
 * Encrypts ad-platform tokens before they're stored in the database (AES-256-GCM).
 * The key comes from INTEGRATIONS_KEY (set it in Vercel, any long random string),
 * falling back to SESSION_SECRET. Changing the key means re-entering the tokens.
 * Stored format: v1:<iv>:<tag>:<ciphertext>, all base64.
 */
const key = () => createHash('sha256').update(String(env.INTEGRATIONS_KEY || env.SESSION_SECRET)).digest()

export function seal(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join(':')
}

/** Returns null when the value can't be decrypted (e.g. the key changed). */
export function open(sealed: string | null | undefined): string | null {
  if (!sealed) return null
  try {
    const [v, iv, tag, data] = sealed.split(':')
    if (v !== 'v1') return null
    const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'))
    decipher.setAuthTag(Buffer.from(tag, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
