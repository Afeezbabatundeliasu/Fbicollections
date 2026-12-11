import type { Request, Response } from 'express'
import { bumpNamespace } from '../lib/cache.js'
import { AppError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { MarketingModel, PLATFORMS, type IntegrationUpdate, type Platform } from '../models/marketing.js'
import { MarketingService } from '../services/marketing.service.js'

const platformParam = (req: Request): Platform => {
  const p = String(req.params.platform) as Platform
  if (!PLATFORMS.includes(p)) throw new AppError('Unknown platform', 404)
  return p
}

/** GET /marketing/config: public pixel IDs for the storefront (no tokens). */
export const publicConfig = tryCatchWrapper(async (_req: Request, res: Response) => {
  sendSuccess(res, 200, 'Marketing config', await MarketingModel.publicConfig())
})

/** GET /admin/integrations */
export const listIntegrations = tryCatchWrapper(async (_req: Request, res: Response) => {
  const [integrations, log] = await Promise.all([MarketingModel.listAdmin(), MarketingModel.recentLog(50)])
  sendSuccess(res, 200, 'Integrations', { integrations, log })
})

/** PUT /admin/integrations/:platform. The token is write-only: send apiToken to replace it, clearToken to remove it. */
export const updateIntegration = tryCatchWrapper(async (req: Request, res: Response) => {
  const platform = platformParam(req)
  const body = req.body as IntegrationUpdate
  if (body.enabled) {
    // Switching on needs an ID; warn (not block) when the server token is missing
    const current = (await MarketingModel.listAdmin()).find(x => x.platform === platform)
    const pixel = body.pixelId ?? current?.pixelId
    if (!pixel?.trim()) throw new AppError(platform === 'google' ? 'Add the GA4 Measurement ID first' : 'Add the Pixel ID first', 400, [{ path: 'pixelId', message: 'Required to switch on' }])
  }
  await MarketingModel.update(platform, body)
  await bumpNamespace('marketing')
  sendSuccess(res, 200, 'Saved')
})

/** POST /admin/integrations/:platform/test */
export const testIntegration = tryCatchWrapper(async (req: Request, res: Response) => {
  const platform = platformParam(req)
  const r = await MarketingService.test(platform)
  if (!r.ok) throw new AppError(`Test failed: ${r.error ?? 'no details from the platform'}`, 400)
  sendSuccess(res, 200, 'Test event accepted')
})
