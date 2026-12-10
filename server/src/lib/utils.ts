import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto'

/** ₦38,500 — whole naira, thousands separator, no decimals (design rule). */
export const formatNaira = (amount: number): string => `₦${Math.round(amount).toLocaleString('en-NG')}`

/** Paystack works in kobo. */
export const toKobo = (naira: number): number => Math.round(naira * 100)

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')

/** FBI-7K3QD9 — short, unambiguous (no 0/O/1/I), easy to read over the phone. */
export const generateOrderNumber = (): string => {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let code = ''
  for (let i = 0; i < 6; i++) code += alphabet[randomInt(alphabet.length)]
  return `FBI-${code}`
}

export const generatePaymentReference = (): string => `fbi_${Date.now()}_${randomBytes(4).toString('hex')}`

export const generateOtp = (): string => String(randomInt(100000, 1000000))

export const hashOtp = (code: string): string => createHash('sha256').update(code).digest('hex')

export const safeEqual = (a: string, b: string): boolean => {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

/** Escapes user text before it goes into an ilike pattern. */
export const escapeLike = (value: string): string => value.replace(/[%_\\]/g, m => `\\${m}`)
