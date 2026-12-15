export const BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || ''

export class ApiError extends Error {
  constructor(message, status = 500) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getStoredToken() {
  try {
    return localStorage.getItem('netshadow_token') || sessionStorage.getItem('netshadow_token') || null
  } catch (_) {
    return null
  }
}

export async function request(path, { method = 'GET', body, headers = {}, timeout = 10000 } = {}) {
  const url = BASE ? `${BASE}${path}` : path
  const c = new AbortController()
  const t = setTimeout(() => c.abort(), timeout)
  
  const token = getStoredToken()
  const authHeaders = token && !headers.Authorization ? { Authorization: `Bearer ${token}` } : {}

  try {
    const r = await fetch(url, {
      method,
      signal: c.signal,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!r.ok) {
      let detail = `Request failed (HTTP ${r.status})`
      try {
        const errJson = await r.json()
        if (errJson && errJson.detail) {
          detail = errJson.detail
        }
      } catch (_) {}
      throw new ApiError(detail, r.status)
    }

    return await r.json()
  } catch (err) {
    if (err instanceof ApiError) {
      throw err
    }
    throw new ApiError('NetShadow cannot currently reach the security backend.', 503)
  } finally {
    clearTimeout(t)
  }
}

