import { createHmac } from 'crypto'
import axios, { type AxiosInstance } from 'axios'
import { env } from '../config/keys.js'
import logger from '../config/logger.js'
import { AppError } from '../lib/responseHandler.js'
import { SettingsModel } from '../models/settings.js'

/** Payment methods switched on in Settings → Payments (falls back to card + transfer). */
const enabledChannels = async () => {
  try {
    const s = await SettingsModel.get()
    const ch = [s.payCard && 'card', s.payTransfer && 'bank_transfer', s.payUssd && 'ussd'].filter(Boolean) as string[]
    return ch.length ? ch : ['card', 'bank_transfer']
  } catch {
    return ['card', 'bank_transfer']
  }
}

const PAYSTACK_BASE_URL = 'https://api.paystack.co'

export interface InitializeTransactionParams {
  channels?: string[]
  email: string
  amountKobo: number
  reference: string
  callbackUrl: string
  metadata?: Record<string, unknown>
}

export interface VerifyTransactionResult {
  status: 'success' | 'failed' | 'abandoned' | string
  reference: string
  amountKobo: number
  currency: string
  channel: string | null
  paidAt: string | null
}

/**
 * Thin wrapper around Paystack — nothing else in the app calls Paystack
 * directly. Amounts are always kobo; convert at the call site with toKobo().
 */
export class PaystackService {
  private static client: AxiosInstance

  private static getClient(): AxiosInstance {
    if (!this.client) {
      this.client = axios.create({
        baseURL: PAYSTACK_BASE_URL,
        headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
        timeout: 15000,
      })
    }
    return this.client
  }

  private static fail(error: unknown, fallback: string): never {
    const err = error as { response?: { data?: { message?: string } }; message?: string }
    const message = err.response?.data?.message || err.message || fallback
    logger.error({ err: err.response?.data }, `Paystack: ${message}`)
    throw new AppError(fallback, 502)
  }

  /**
   * Card + bank transfer only (the design's two payment options). The client
   * opens Paystack Inline with the returned access code; authorizationUrl is
   * the redirect fallback if the popup can't load.
   */
  static async initializeTransaction(params: InitializeTransactionParams) {
    try {
      const { data } = await this.getClient().post('/transaction/initialize', {
        email: params.email,
        amount: params.amountKobo,
        currency: 'NGN',
        reference: params.reference,
        callback_url: params.callbackUrl,
        // The shopper's choice (card / transfer) narrows the popup, but only to channels switched on in Settings
        channels: await enabledChannels().then(on => (params.channels?.length ? on.filter(c => params.channels!.includes(c)) : on)).then(ch => (ch.length ? ch : undefined)),
        metadata: params.metadata,
      })
      return {
        authorizationUrl: data.data.authorization_url as string,
        accessCode: data.data.access_code as string,
        reference: data.data.reference as string,
      }
    } catch (error) {
      this.fail(error, 'We could not start your payment. Please try again.')
    }
  }

  /** Source of truth for "was this paid" — never trust the redirect or the webhook body alone. */
  static async verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
    try {
      const { data } = await this.getClient().get(`/transaction/verify/${encodeURIComponent(reference)}`)
      return {
        status: data.data.status,
        reference: data.data.reference,
        amountKobo: data.data.amount,
        currency: data.data.currency,
        channel: data.data.channel ?? null,
        paidAt: data.data.paid_at ?? null,
      }
    } catch (error) {
      this.fail(error, 'We could not confirm your payment yet.')
    }
  }

  static async refundTransaction(reference: string, amountKobo?: number) {
    try {
      const { data } = await this.getClient().post('/refund', { transaction: reference, amount: amountKobo })
      return { status: (data.data.status as string) ?? 'pending' }
    } catch (error) {
      this.fail(error, 'Refund could not be started.')
    }
  }

  /** HMAC-SHA512 of the raw body keyed with the secret key (Paystack webhook spec). */
  static isValidSignature(rawBody: Buffer | undefined, signature: string | undefined): boolean {
    if (!rawBody || !signature) return false
    const hash = createHmac('sha512', env.PAYSTACK_SECRET_KEY).update(rawBody).digest('hex')
    return hash === signature
  }
}
