import axios from 'axios'
import { env } from '../config/keys.js'
import { AppError } from '../lib/responseHandler.js'

export interface GoogleProfile {
  googleId: string
  email: string
  fullname: string
  avatarUrl: string | null
}

/**
 * Verifies an implicit-flow access token from @react-oauth/google:
 * 1. tokeninfo confirms it was issued to OUR client id (stops token reuse from other apps)
 * 2. userinfo returns the verified profile
 */
export class GoogleAuthService {
  static async verifyAccessToken(accessToken: string): Promise<GoogleProfile> {
    if (!env.GOOGLE_CLIENT_ID) throw new AppError('Google sign-in is not configured', 503)

    try {
      const { data: info } = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
        params: { access_token: accessToken },
        timeout: 8000,
      })
      if (info.aud !== env.GOOGLE_CLIENT_ID) throw new Error('Token audience mismatch')

      const { data: profile } = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 8000,
      })
      if (!profile.email_verified) throw new Error('Google email not verified')

      return {
        googleId: profile.sub,
        email: String(profile.email).toLowerCase(),
        fullname: profile.name || profile.email.split('@')[0],
        avatarUrl: profile.picture ?? null,
      }
    } catch {
      throw new AppError('Google sign-in failed. Please try again.', 401)
    }
  }
}
