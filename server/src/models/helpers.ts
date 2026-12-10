import type { PostgrestError } from '@supabase/supabase-js'
import { AppError } from '../lib/responseHandler.js'

/** Turns a Supabase { data, error } into data-or-throw, so models read like plain async functions. */
export const unwrap = <T>({ data, error }: { data: T | null; error: PostgrestError | null }, notFound?: string): T => {
  if (error) {
    if (error.code === 'PGRST116' && notFound) throw new AppError(notFound, 404)
    if (error.code === '23505') throw new AppError('That record already exists', 409)
    throw Object.assign(new Error(error.message), { code: error.code })
  }
  if (data === null && notFound) throw new AppError(notFound, 404)
  return data as T
}
