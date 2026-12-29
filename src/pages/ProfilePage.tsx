import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, call, type Schemas } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { session } from '../auth/session'
import { useAction } from '../lib/useAction'

/**
 * Name, timezone, body weight and preferred grade systems. Grades are always stored as entered; the
 * preferences only change how they are displayed (SPEC §4.7).
 */
export function ProfilePage() {
  const user = useCurrentUser()
  const { run, error, busy } = useAction()
  const systems = useQuery({
    queryKey: ['grade-systems'],
    queryFn: () => call(api.GET('/api/v1/grade-systems')),
    staleTime: Infinity,
  })
  const [displayName, setDisplayName] = useState(user.displayName ?? '')
  const [timezone, setTimezone] = useState(user.timezone ?? '')
  const [bodyWeight, setBodyWeight] = useState(user.bodyWeightKg?.toString() ?? '')
  const [boulder, setBoulder] = useState(user.preferredBoulderGradeSystem ?? '')
  const [route, setRoute] = useState(user.preferredRouteGradeSystem ?? '')
  const [saved, setSaved] = useState(false)
  const zones = [...new Set([user.timezone ?? 'UTC', ...Intl.supportedValuesOf('timeZone')])]

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaved(false)
    const updated = await run(() =>
      call(
        api.PATCH('/api/v1/me', {
          body: {
            displayName: displayName.trim(),
            timezone,
            bodyWeightKg: bodyWeight ? Number(bodyWeight) : undefined,
            preferredBoulderGradeSystem: boulder || undefined,
            preferredRouteGradeSystem: route || undefined,
          },
        }),
      ),
    )
    if (updated) {
      session.updateUser(updated)
      setSaved(true)
    }
  }

  const systemOptions = (scale: 'BOULDER' | 'ROUTE') =>
    (systems.data ?? [])
      .filter((s: Schemas['GradeSystemResponse']) => s.scale === scale && s.code !== 'GYM_CIRCUIT')
      .map((s) => (
        <option key={s.code} value={s.code}>
          {s.name}
        </option>
      ))

  return (
    <section>
      <div className="page-head">
        <h1>Profile</h1>
        <Link to="/kit">Gyms and equipment</Link>
        <Link to="/injuries">Injuries</Link>
        <Link to={`/athletes/${user.id}/tests`}>Maxes</Link>
      </div>
      <form className="card form-grid" onSubmit={submit}>
        <label>
          Name
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={100} />
        </label>
        <label>
          Timezone
          <select aria-label="Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </label>
        <label>
          Body weight (kg)
          <input type="number" min={20} max={300} step="0.1" value={bodyWeight} onChange={(e) => setBodyWeight(e.target.value)} />
        </label>
        <label>
          Show boulder grades in
          <select aria-label="Show boulder grades in" value={boulder} onChange={(e) => setBoulder(e.target.value)}>
            <option value="">As entered</option>
            {systemOptions('BOULDER')}
          </select>
        </label>
        <label>
          Show route grades in
          <select aria-label="Show route grades in" value={route} onChange={(e) => setRoute(e.target.value)}>
            <option value="">As entered</option>
            {systemOptions('ROUTE')}
          </select>
        </label>
        {error && (
          <p className="error wide" role="alert">
            {error}
          </p>
        )}
        <div className="row wide">
          <button type="submit" className="primary" disabled={busy}>
            Save
          </button>
          {saved && <span className="muted">Saved.</span>}
          <span className="muted">
            Changing timezone doesn't move sessions already scheduled; "today" follows the new zone.
          </span>
        </div>
      </form>
      <p className="meta">
        Signed in as {user.email}
        {user.emailVerified ? '' : ' (email not verified: check your inbox before sending invites)'}
      </p>
    </section>
  )
}
