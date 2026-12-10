import { supabase } from '../config/database.js'
import { AppError } from '../lib/responseHandler.js'
import { generateOtp, hashOtp, safeEqual } from '../lib/utils.js'
import { unwrap } from './helpers.js'

export type OtpPurpose = 'verify_email' | 'reset_password' | 'guest_orders'

const TTL_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 5

export const OtpModel = {
  /** Issues a fresh 6-digit code (only its hash is stored) and voids older unused ones. */
  async issue(email: string, purpose: OtpPurpose): Promise<string> {
    const code = generateOtp()
    await supabase
      .from('otp_codes')
      .update({ consumed_at: new Date().toISOString() })
      .eq('email', email)
      .eq('purpose', purpose)
      .is('consumed_at', null)
    unwrap(
      await supabase.from('otp_codes').insert({
        email,
        purpose,
        code_hash: hashOtp(code),
        expires_at: new Date(Date.now() + TTL_MS).toISOString(),
      })
    )
    return code
  },

  /** Checks a code; burns it on success, counts attempts on failure (5 strikes and it's dead). */
  async consume(email: string, purpose: OtpPurpose, code: string): Promise<void> {
    const row = unwrap(
      await supabase
        .from('otp_codes')
        .select('*')
        .eq('email', email)
        .eq('purpose', purpose)
        .is('consumed_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
    ) as { id: string; code_hash: string; attempts: number; expires_at: string } | null

    if (!row || new Date(row.expires_at).getTime() < Date.now() || row.attempts >= MAX_ATTEMPTS) {
      throw new AppError('That code has expired. Request a new one.', 400)
    }
    if (!safeEqual(row.code_hash, hashOtp(code))) {
      await supabase.from('otp_codes').update({ attempts: row.attempts + 1 }).eq('id', row.id)
      throw new AppError('That code is incorrect. Check the email and try again.', 400)
    }
    await supabase.from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', row.id)
  },
}
