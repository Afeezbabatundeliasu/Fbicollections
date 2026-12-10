import pino, { type Logger } from 'pino'
import { env } from './keys.js'

const isDev = env.NODE_ENV === 'development'

const logger: Logger = pino({
  level: env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
  base: { env: env.NODE_ENV },
  redact: ['req.headers.cookie', 'req.headers.authorization', '*.password', '*.password_hash'],
  transport: isDev
    ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' } }
    : undefined,
})

export const logError = (error: unknown, context: string, extra?: Record<string, unknown>) => {
  logger.error({ err: error, ...extra }, context)
}

export default logger
