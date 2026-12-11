import { supabase } from '../config/database.js'
import { unwrap } from './helpers.js'

export interface StoreSettings {
  storeName: string
  supportEmail: string
  supportPhone: string
  businessAddress: string
  vatRate: number
  vatInclusive: boolean
  payCard: boolean
  payTransfer: boolean
  payUssd: boolean
  notifyNewOrder: boolean
  notifyDailySummary: boolean
  notifyLowStock: boolean
  pickupEnabled: boolean
  pickupLocation: string
  pickupReadyText: string
  courierPartner: string
  expressCutoff: string
  /** Show the promo code box in the cart and at checkout */
  showPromoBox: boolean
  updatedAt: string
}

const toApi = (r: any): StoreSettings => ({
  storeName: r.store_name,
  supportEmail: r.support_email,
  supportPhone: r.support_phone,
  businessAddress: r.business_address,
  vatRate: Number(r.vat_rate),
  vatInclusive: r.vat_inclusive,
  payCard: r.pay_card,
  payTransfer: r.pay_transfer,
  payUssd: r.pay_ussd,
  notifyNewOrder: r.notify_new_order,
  notifyDailySummary: r.notify_daily_summary,
  notifyLowStock: r.notify_low_stock,
  pickupEnabled: r.pickup_enabled,
  pickupLocation: r.pickup_location,
  pickupReadyText: r.pickup_ready_text,
  courierPartner: r.courier_partner,
  expressCutoff: r.express_cutoff,
  showPromoBox: Boolean(r.show_promo_box),
  updatedAt: r.updated_at,
})

const COLUMN: Record<keyof Omit<StoreSettings, 'updatedAt'>, string> = {
  storeName: 'store_name',
  supportEmail: 'support_email',
  supportPhone: 'support_phone',
  businessAddress: 'business_address',
  vatRate: 'vat_rate',
  vatInclusive: 'vat_inclusive',
  payCard: 'pay_card',
  payTransfer: 'pay_transfer',
  payUssd: 'pay_ussd',
  notifyNewOrder: 'notify_new_order',
  notifyDailySummary: 'notify_daily_summary',
  notifyLowStock: 'notify_low_stock',
  pickupEnabled: 'pickup_enabled',
  pickupLocation: 'pickup_location',
  pickupReadyText: 'pickup_ready_text',
  courierPartner: 'courier_partner',
  expressCutoff: 'express_cutoff',
  showPromoBox: 'show_promo_box',
}

// Read on every checkout/email — keep a 30s in-memory copy per warm instance.
let cached: { value: StoreSettings; at: number } | null = null
const TTL = 30_000

export const SettingsModel = {
  async get(): Promise<StoreSettings> {
    if (cached && Date.now() - cached.at < TTL) return cached.value
    const row = unwrap(await supabase.from('store_settings').select('*').eq('id', 1).single(), 'Store settings missing — run migration 0002')
    cached = { value: toApi(row), at: Date.now() }
    return cached.value
  },

  async update(patch: Partial<Omit<StoreSettings, 'updatedAt'>>): Promise<StoreSettings> {
    const row: Record<string, unknown> = { updated_at: new Date().toISOString() }
    for (const [k, v] of Object.entries(patch)) {
      const col = COLUMN[k as keyof typeof COLUMN]
      if (col && v !== undefined) row[col] = v
    }
    const updated = unwrap(await supabase.from('store_settings').update(row).eq('id', 1).select('*').single())
    cached = { value: toApi(updated), at: Date.now() }
    return cached.value
  },
}
