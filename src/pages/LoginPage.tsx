import { useState, type FormEvent } from 'react'
import { api, call, errorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'

type Mode = 'login' | 'register' | 'forgot' | 'reset'

export function LoginPage() {
  const { login, register } = useAuth()
  const resetToken = new URLSearchParams(window.location.search).get('token')
  const [mode, setMode] = useState<Mode>(window.location.pathname === '/reset-password' && resetToken ? 'reset' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function changeMode(next: Mode) {
    setMode(next)
    setError(null)
    setMessage(null)
    if (next !== 'reset' && window.location.pathname === '/reset-password') {
      window.history.replaceState({}, '', '/')
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      if (mode === 'login') {
        await login(email, password)
      } else if (mode === 'register') {
        await register(email, password, displayName)
      } else if (mode === 'forgot') {
        await call(api.POST('/api/v1/auth/password-reset/request', { body: { email } }))
        setMessage('If an account exists for that email address, a password reset link has been sent.')
      } else {
        if (!resetToken) {
          throw new Error('This password reset link is missing its token. Please request another reset email.')
        }
        if (password !== confirmPassword) {
          throw new Error('Your passwords do not match.')
        }
        await call(api.POST('/api/v1/auth/password-reset/confirm', { body: { token: resetToken, newPassword: password } }))
        window.history.replaceState({}, '', '/')
        setMode('login')
        setPassword('')
        setConfirmPassword('')
        setMessage('Your password has been reset. You can now sign in.')
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create an account' : mode === 'forgot' ? 'Reset your password' : 'Choose a new password'

  return (
    <main className="login">
      <img className="login-brand" src="/brand/climb-training-logo.png" alt="Climb Training — Three Cliffs, climber and crash pad" />
      <h1>Climb Training</h1>
      <form onSubmit={submit} className="card stack">
        <h2>{title}</h2>
        {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
        )}
        {mode === 'register' && (
          <label>
            Name
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={100} />
          </label>
        )}
        {(mode === 'login' || mode === 'register' || mode === 'reset') && (
          <label>
            {mode === 'reset' ? 'New password' : 'Password'}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'login' ? undefined : 12}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>
        )}
        {mode === 'reset' && (
          <label>
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={12}
              autoComplete="new-password"
            />
          </label>
        )}
        {message && <p className="success" role="status">{message}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Reset password'}
        </button>
        {mode === 'login' && (
          <>
            <button type="button" className="link" onClick={() => changeMode('forgot')}>Forgot password?</button>
            <button type="button" className="link" onClick={() => changeMode('register')}>New here? Create an account</button>
          </>
        )}
        {mode === 'register' && (
          <button type="button" className="link" onClick={() => changeMode('login')}>Already have an account? Sign in</button>
        )}
        {(mode === 'forgot' || mode === 'reset') && (
          <button type="button" className="link" onClick={() => changeMode('login')}>Back to sign in</button>
        )}
      </form>
    </main>
  )
}
