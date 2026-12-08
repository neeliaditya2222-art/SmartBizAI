const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'

const TOKEN_STORAGE_KEY = 'smartbiz_auth_token'

export const authTokenStorage = {
  get() {
    try {
      return sessionStorage.getItem(TOKEN_STORAGE_KEY)
    } catch {
      return null
    }
  },
  set(token) {
    try {
      if (token) {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
      } else {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY)
      }
    } catch {
      // ignore storage restrictions
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      // ignore
    }
  },
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

function buildUrl(endpoint, params = {}) {
  const normalizedBase = API_BASE_URL.replace(/\/+$/, '')
  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const url = new URL(`${normalizedBase}${normalizedPath}`)

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  })

  return url.toString()
}

async function request(method, endpoint, { params, body, signal, timeoutMs = 6000, skipAuthEvent = false } = {}) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  if (signal) {
    if (signal.aborted) {
      controller.abort()
    } else {
      signal.addEventListener('abort', () => controller.abort(), { once: true })
    }
  }

  const headers = {
    Accept: 'application/json',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const token = authTokenStorage.get()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  try {
    const response = await fetch(buildUrl(endpoint, params), {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    })

    let payload = null
    try {
      payload = await response.json()
    } catch {
      throw new ApiError('Received an invalid JSON response from the server.', {
        status: response.status,
        code: 'INVALID_JSON',
      })
    }

    if (!response.ok || payload?.success === false) {
      if (response.status === 401 && !skipAuthEvent && typeof window !== 'undefined') {
        authTokenStorage.clear()
        window.dispatchEvent(
          new CustomEvent('smartbiz:unauthorized', {
            detail: { message: payload?.error?.message || 'Session expired. Please sign in again.' },
          }),
        )
      }

      throw new ApiError(
        payload?.error?.message || `Request failed with HTTP ${response.status}.`,
        {
          status: response.status,
          code: payload?.error?.code || 'HTTP_ERROR',
          details: payload?.error?.details || null,
        },
      )
    }

    return payload
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    if (error?.name === 'AbortError') {
      throw new ApiError('Request timed out or was cancelled.', {
        status: 0,
        code: 'REQUEST_ABORTED',
      })
    }
    throw new ApiError('Unable to reach the SmartBiz AI backend service.', {
      status: 0,
      code: 'NETWORK_ERROR',
    })
  } finally {
    clearTimeout(timeoutId)
  }
}

export const apiClient = {
  get(endpoint, options = {}) {
    return request('GET', endpoint, options)
  },
  post(endpoint, body, options = {}) {
    return request('POST', endpoint, { ...options, body })
  },
}
