import type { components } from '../api/schema'

type AuthResponse = components['schemas']['AuthResponse']
export type CurrentUser = components['schemas']['UserResponse']

// The access token lives only in memory. The refresh token is kept in localStorage so a reload stays
// signed in; that is fine for local development, but a production client should move it to an
// httpOnly cookie (the API would need to support that).
const REFRESH_KEY = 'climb-training.refreshToken'

/** Refresh this long before the access token expires, so requests never race its expiry. */
const EXPIRY_MARGIN_MS = 30_000

type Listener = (user: CurrentUser | null) => void

let accessToken: string | null = null
let expiresAt = 0
let refreshing: Promise<CurrentUser | null> | null = null
const listeners = new Set<Listener>()

function notify(user: CurrentUser | null) {
  listeners.forEach((listener) => listener(user))
}

function store(response: AuthResponse): CurrentUser {
  accessToken = response.accessToken ?? null
  expiresAt = Date.now() + (response.expiresIn ?? 0) * 1000
  if (response.refreshToken) {
    localStorage.setItem(REFRESH_KEY, response.refreshToken)
  }
  return response.user!
}

function clear() {
  accessToken = null
  expiresAt = 0
  localStorage.removeItem(REFRESH_KEY)
}

async function post(path: string, body: unknown): Promise<Response> {
  const baseUrl =
      import.meta.env.VITE_API_BASE_URL || window.location.origin

  return fetch(`${baseUrl}/api/v1/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export const session = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  /** Signs in from a {@code login} or {@code register} response. */
  start(response: AuthResponse): CurrentUser {
    const user = store(response)
    notify(user)
    return user
  },

  /**
   * Swaps the stored refresh token for a new pair. Concurrent callers share one request, because refresh
   * tokens rotate: replaying the old one would revoke the whole session family.
   */
  refresh(): Promise<CurrentUser | null> {
    refreshing ??= (async () => {
      const refreshToken = localStorage.getItem(REFRESH_KEY)
      if (!refreshToken) {
        return null
      }
      try {
        const response = await post('refresh', { refreshToken })
        if (!response.ok) {
          clear()
          notify(null)
          return null
        }
        return store((await response.json()) as AuthResponse)
      } finally {
        refreshing = null
      }
    })()
    return refreshing
  },

  async accessToken(): Promise<string | null> {
    if (accessToken && Date.now() < expiresAt - EXPIRY_MARGIN_MS) {
      return accessToken
    }
    if (!localStorage.getItem(REFRESH_KEY)) {
      return null
    }
    await session.refresh()
    return accessToken
  },

  /** The profile changed: tell the app without touching tokens. */
  updateUser(user: CurrentUser) {
    notify(user)
  },

  /** The API rejected our token: drop the session so the app shows the sign-in page. */
  expire() {
    clear()
    notify(null)
  },

  async end() {
    const refreshToken = localStorage.getItem(REFRESH_KEY)
    clear()
    notify(null)
    if (refreshToken) {
      await post('logout', { refreshToken }).catch(() => undefined)
    }
  },
}
