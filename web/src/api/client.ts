import type { ActionName, ApiActions, ApiResponse, ErrorCode } from '@core/types'

const API_URL = import.meta.env.VITE_API_URL as string | undefined
const TOKEN_KEY = 'epts.token'
export const IS_DEMO = import.meta.env.VITE_DEMO === 'true'

export class ApiError extends Error {
  code: ErrorCode | 'NETWORK'
  fields?: Record<string, string>
  constructor(code: ErrorCode | 'NETWORK', message: string, fields?: Record<string, string>) {
    super(message)
    this.code = code
    this.fields = fields
  }
}

// sessionStorage can be unavailable (private modes, sandboxed frames): fall back to memory.
let memoryToken: string | null = null
export const tokenStore = {
  get: (): string | null => {
    try {
      return sessionStorage.getItem(TOKEN_KEY)
    } catch {
      return memoryToken
    }
  },
  set: (t: string) => {
    memoryToken = t
    try {
      sessionStorage.setItem(TOKEN_KEY, t)
    } catch {
      /* memory only */
    }
  },
  clear: () => {
    memoryToken = null
    try {
      sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      /* memory only */
    }
  },
}

/** Fired when the server says the session is no longer valid. AuthProvider listens and signs out. */
export const SIGNED_OUT_EVENT = 'epts:signed-out'

/**
 * Calls one API action. The body is sent as text/plain so the browser makes a "simple" request:
 * Apps Script web apps do not answer CORS preflight requests.
 */
export async function api<A extends ActionName>(action: A, payload: ApiActions[A]['req'] = {} as ApiActions[A]['req']): Promise<ApiActions[A]['res']> {
  if (IS_DEMO) return demoCall(action, payload)
  if (!API_URL) throw new ApiError('NETWORK', 'The app is not configured: VITE_API_URL is missing')
  let res: Response
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload, token: tokenStore.get() ?? undefined }),
      redirect: 'follow',
      credentials: 'omit',
    })
  } catch {
    throw new ApiError('NETWORK', 'Cannot reach the server. Check your connection and try again')
  }
  let body: ApiResponse<ApiActions[A]['res']>
  try {
    body = await res.json()
  } catch {
    throw new ApiError('NETWORK', 'The server returned an unexpected response')
  }
  if (!body.ok) {
    if (body.error.code === 'UNAUTHENTICATED' && action !== 'login') {
      tokenStore.clear()
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
    }
    throw new ApiError(body.error.code, body.error.message, body.error.fields)
  }
  return body.data
}

/** Demo mode: the same handler and checks, running in the browser on sample data. */
async function demoCall<A extends ActionName>(action: A, payload: ApiActions[A]['req']): Promise<ApiActions[A]['res']> {
  const { demoRequest } = await import('./demoBackend')
  await new Promise((r) => setTimeout(r, 120))
  const body = demoRequest(JSON.stringify({ action, payload, token: tokenStore.get() ?? undefined })) as ApiResponse<ApiActions[A]['res']>
  if (!body.ok) {
    if (body.error.code === 'UNAUTHENTICATED' && action !== 'login') {
      tokenStore.clear()
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
    }
    throw new ApiError(body.error.code, body.error.message, body.error.fields)
  }
  return body.data
}
