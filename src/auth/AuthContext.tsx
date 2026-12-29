import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, call } from '../api/client'
import { session } from './session'
import { AuthContext, type Auth, type AuthState } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    const unsubscribe = session.subscribe((user) =>
      setState(user ? { status: 'signed-in', user } : { status: 'signed-out' }),
    )
    // Resume a previous session from the stored refresh token, if any.
      session
          .refresh()
          .then((user) => {
              setState(user ? { status: 'signed-in', user } : { status: 'signed-out' })
          })
          .catch(() => {
              session.expire()
              setState({ status: 'signed-out' })
          })
    return unsubscribe
  }, [])

  const auth = useMemo<Auth>(
    () => ({
      state,
      async login(email, password) {
        session.start(await call(api.POST('/api/v1/auth/login', { body: { email, password } })))
      },
      async register(email, password, displayName) {
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
        session.start(
          await call(api.POST('/api/v1/auth/register', { body: { email, password, displayName, timezone } })),
        )
      },
      logout: () => session.end(),
    }),
    [state],
  )

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}
