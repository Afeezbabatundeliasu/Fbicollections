import axios from 'axios'

/**
 * Always same-origin: /api/v1 is rewritten to the Express API by
 * next.config.ts, so the session cookie is first-party.
 */
export const axiosClient = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
})

// Matches server/src/lib/responseHandler.ts — every endpoint replies with this envelope.
type ApiEnvelope<T> = { success: boolean; message: string; body: T }

export interface FieldIssue {
  path: string
  message: string
}

/** Thrown for any failed request. `details` carries field errors (400) or extra data (e.g. a fresh cart quote on 409). */
export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
  get fieldIssues(): FieldIssue[] {
    return Array.isArray(this.details) ? (this.details as FieldIssue[]) : []
  }
}

async function request<T>(method: string, path: string, options?: { data?: unknown; params?: Record<string, unknown>; form?: boolean; timeout?: number }) {
  try {
    const response = await axiosClient.request<ApiEnvelope<T>>({
      method,
      url: path,
      data: options?.data,
      params: options?.params,
      ...(options?.timeout && { timeout: options.timeout }),
      // Let the browser set multipart/form-data; boundary=… for FormData
      headers: options?.form ? { 'Content-Type': undefined } : undefined,
    })
    return { data: response.data.body, message: response.data.message }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        const body = error.response.data as { message?: string; details?: unknown } | undefined
        throw new ApiError(body?.message || 'Something went wrong. Please try again.', error.response.status, body?.details)
      }
      const offline = typeof navigator !== 'undefined' && !navigator.onLine
      throw new ApiError(offline ? 'You appear to be offline. Check your connection and try again.' : 'We could not reach the server. Please try again.', 0)
    }
    throw error
  }
}

export const api = {
  get: <T>(path: string, params?: Record<string, unknown>) => request<T>('GET', path, { params }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { data: body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { data: body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { data: body }),
  delete: <T>(path: string) => request<T>('DELETE', path),
  // Uploads get 2 minutes: photos on a mobile connection plus the hand-off to Cloudinary can take a while
  postForm: <T>(path: string, formData: FormData) => request<T>('POST', path, { data: formData, form: true, timeout: 120_000 }),
}

/** Strips empty values so query strings (and cache keys) stay tidy. */
/** Drops empty values from a query object. Accepts any object type (interfaces have no index signature). */
export function cleanParams<T extends object>(params: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== '' && v !== null && !(Array.isArray(v) && !v.length)))
}
