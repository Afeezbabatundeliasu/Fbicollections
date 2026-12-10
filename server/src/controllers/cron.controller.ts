import type { Request, Response } from 'express'
import { isAuthorizedCronCall } from '../lib/cronAuth.js'
import { sendError, sendSuccess } from '../lib/responseHandler.js'
import tryCatchWrapper from '../lib/tryCatchWrapper.js'
import { processEmailQueue } from '../jobs/emailCron.js'
import { expirePendingOrders } from '../jobs/pendingOrderCron.js'

export const runEmailQueue = tryCatchWrapper(async (req: Request, res: Response) => {
  if (!isAuthorizedCronCall(req)) return sendError(res, 401, 'Unauthorized')
  sendSuccess(res, 200, 'Email queue processed', await processEmailQueue())
})

export const runExpirePendingOrders = tryCatchWrapper(async (req: Request, res: Response) => {
  if (!isAuthorizedCronCall(req)) return sendError(res, 401, 'Unauthorized')
  sendSuccess(res, 200, 'Pending orders swept', await expirePendingOrders())
})

/** 19:00 UTC (8pm Lagos): today's numbers to the owner, if switched on in Settings. */
export const runDailySummary = tryCatchWrapper(async (req: Request, res: Response) => {
  if (!isAuthorizedCronCall(req)) return sendError(res, 401, 'Unauthorized')
  const { sendDailySummary } = await import('../jobs/dailySummaryCron.js')
  sendSuccess(res, 200, 'Daily summary', await sendDailySummary())
})
