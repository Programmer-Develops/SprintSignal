const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const REQUEST_TIMEOUT_MS = 10000

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', isNetworkError = false, details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.isNetworkError = isNetworkError
    this.details = details
  }
}

export async function apiRequest(path, { method = 'GET', body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })

    if (response.status === 204) return null

    const contentType = response.headers.get('content-type') || ''
    const payload = contentType.includes('application/json') ? await response.json() : null

    if (!response.ok) {
      throw new ApiError(payload?.message || `Request failed (${response.status})`, {
        status: response.status,
        code: payload?.code || `HTTP_${response.status}`,
        details: payload,
      })
    }

    return payload
  } catch (err) {
    if (err instanceof ApiError) throw err
    const isAbort = err?.name === 'AbortError'
    throw new ApiError(
      isAbort ? 'API request timed out.' : 'Unable to reach SprintSignal API server.',
      {
        status: 0,
        code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
        isNetworkError: true,
      },
    )
  } finally {
    clearTimeout(timer)
  }
}
