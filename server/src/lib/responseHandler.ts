import type { Response } from 'express'
import logger from '../config/logger.js'

export type ApiSuccessResponse<TBody = undefined> = {
  success: true
  message: string
} & (TBody extends undefined ? {} : { body: TBody })

export type ApiErrorResponse<TDetails = undefined> = {
  success: false
  message: string
} & (TDetails extends undefined ? {} : { details: TDetails })

/** Every endpoint replies with this envelope — the client's lib/api.ts unwraps `body`. */
export const sendSuccess = <T>(res: Response, status: number, message: string, body?: T): void => {
  res.status(status).json({ success: true, message, ...(body !== undefined && { body }) })
}

export const sendError = <T>(res: Response, status: number, message: string, details?: T): void => {
  if (status >= 500) logger.error({ message }, 'Error response')
  res.status(status).json({ success: false, message, ...(details !== undefined && { details }) })
}

/** Throw from anywhere in a controller/service; the error middleware turns it into a clean response. */
export class AppError extends Error {
  constructor(
    message: string,
    public statusCode = 400,
    public details?: unknown
  ) {
    super(message)
    this.name = 'AppError'
  }
}
