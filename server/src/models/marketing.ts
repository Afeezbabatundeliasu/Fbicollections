import { supabase } from '../config/database.js'
import { open, seal } from '../lib/secretBox.js'
import { unwrap } from './helpers.js'

export const PLATFORMS = ['meta', 'tiktok', 'snapchat', 'google'] as const
export type Platform = (typeof PLATFORMS)[number]

interface Row {
  platform: Platform
  enabled: boolean
  pixel_id: string | null
  ads_conversion_id: string | null
  ads_conversion_label: string | null
  domain_verification: string | null
  api_token_enc: string | null
  token_last4: string | null
  test_event_code: string | null
  last_event_at: string | null
  last_event_name: string | null
  last_error: string | null
  last_error_at: string | null
  updated_at: string
}

/** What a server send needs: the decrypted token is only ever held in memory. */
export interface ActiveIntegration {
  platform: Platform
  pixelId: string
  token: string
  testEventCode: string | null
}

/** Admin view: the token itself is never returned, only whether one is saved and its last 4 characters. */
const toAdmin = (r: Row) => ({
  platform: r.platform,
  enabled: r.enabled,
  pixelId: r.pixel_id ?? '',
  adsConversionId: r.ads_conversion_id ?? '',
  adsConversionLabel: r.ads_conversion_label ?? '',
  domainVerification: r.domain_verification ?? '',
  hasToken: Boolean(r.api_token_enc),
  tokenLast4: r.token_last4,
  tokenReadable: r.api_token_enc ? open(r.api_token_enc) !== null : true,
  testEventCode: r.test_event_code ?? '',
  lastEventAt: r.last_event_at,
  lastEventName: r.last_event_name,
  lastError: r.last_error,
  lastErrorAt: r.last_error_at,
  updatedAt: r.updated_at,
})
export type AdminIntegration = ReturnType<typeof toAdmin>

const all = async () => unwrap(await supabase.from('marketing_integrations').select('*')) as Row[]

export interface IntegrationUpdate {
  enabled?: boolean
  pixelId?: string
  adsConversionId?: string
  adsConversionLabel?: string
  domainVerification?: string
  testEventCode?: string
  /** New token: replaces the saved one. Omit to keep it. */
  apiToken?: string
  clearToken?: boolean
}

export const MarketingModel = {
  async listAdmin() {
    const rows = await all()
    return PLATFORMS.map(p => rows.find(r => r.platform === p)).filter(Boolean).map(r => toAdmin(r!))
  },

  /** Public IDs for the storefront's browser pixels: only switched-on platforms with an ID. */
  async publicConfig() {
    const rows = await all()
    const on = (p: Platform) => rows.find(r => r.platform === p && r.enabled && r.pixel_id?.trim())
    const g = on('google')
    return {
      meta: on('meta') ? { pixelId: on('meta')!.pixel_id!.trim() } : null,
      tiktok: on('tiktok') ? { pixelId: on('tiktok')!.pixel_id!.trim() } : null,
      snapchat: on('snapchat') ? { pixelId: on('snapchat')!.pixel_id!.trim() } : null,
      google: g
        ? {
            measurementId: g.pixel_id!.trim(),
            adsId: g.ads_conversion_id?.trim() || null,
            adsLabel: g.ads_conversion_label?.trim() || null,
          }
        : null,
      // Shown even while Meta is switched off: verifying the domain comes before running ads
      metaDomainVerification: rows.find(r => r.platform === 'meta')?.domain_verification?.trim() || null,
    }
  },

  /** Switched-on platforms with an ID and a readable token: these get server-side events. */
  async active(): Promise<ActiveIntegration[]> {
    const rows = await all()
    return rows.flatMap(r => {
      const token = open(r.api_token_enc)
      return r.enabled && r.pixel_id?.trim() && token ? [{ platform: r.platform, pixelId: r.pixel_id.trim(), token, testEventCode: r.test_event_code?.trim() || null }] : []
    })
  },

  /** One platform's settings for a test send, even if it's switched off. */
  async forTest(platform: Platform): Promise<ActiveIntegration | null> {
    const r = (await all()).find(x => x.platform === platform)
    const token = open(r?.api_token_enc)
    return r && r.pixel_id?.trim() && token ? { platform, pixelId: r.pixel_id.trim(), token, testEventCode: r.test_event_code?.trim() || null } : null
  },

  async update(platform: Platform, u: IntegrationUpdate) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (u.enabled !== undefined) patch.enabled = u.enabled
    if (u.pixelId !== undefined) patch.pixel_id = u.pixelId.trim() || null
    if (u.adsConversionId !== undefined) patch.ads_conversion_id = u.adsConversionId.trim() || null
    if (u.adsConversionLabel !== undefined) patch.ads_conversion_label = u.adsConversionLabel.trim() || null
    if (u.domainVerification !== undefined) patch.domain_verification = u.domainVerification.trim() || null
    if (u.testEventCode !== undefined) patch.test_event_code = u.testEventCode.trim() || null
    if (u.clearToken) Object.assign(patch, { api_token_enc: null, token_last4: null })
    else if (u.apiToken?.trim()) {
      const t = u.apiToken.trim()
      Object.assign(patch, { api_token_enc: seal(t), token_last4: t.slice(-4), last_error: null, last_error_at: null })
    }
    unwrap(await supabase.from('marketing_integrations').update(patch).eq('platform', platform))
  },

  async recordResult(platform: Platform, eventName: string, eventId: string | null, ok: boolean, httpStatus: number | null, error: string | null) {
    const now = new Date().toISOString()
    await supabase.from('marketing_events_log').insert({ platform, event_name: eventName, event_id: eventId, ok, http_status: httpStatus, error: error?.slice(0, 500) ?? null })
    await supabase
      .from('marketing_integrations')
      .update(ok ? { last_event_at: now, last_event_name: eventName, last_error: null, last_error_at: null } : { last_error: error?.slice(0, 300) ?? 'Failed', last_error_at: now })
      .eq('platform', platform)
    // Keep the log small: roughly 1 in 20 writes trims it to the newest 500 rows
    if (Math.random() < 0.05) {
      const { data } = await supabase.from('marketing_events_log').select('id').order('id', { ascending: false }).range(500, 500)
      if (data?.[0]) await supabase.from('marketing_events_log').delete().lte('id', data[0].id)
    }
  },

  async recentLog(limit = 50) {
    const rows = unwrap(await supabase.from('marketing_events_log').select('*').order('created_at', { ascending: false }).limit(limit)) as any[]
    return rows.map(r => ({ id: r.id, platform: r.platform, eventName: r.event_name, eventId: r.event_id, ok: r.ok, httpStatus: r.http_status, error: r.error, createdAt: r.created_at }))
  },
}
