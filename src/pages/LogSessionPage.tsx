import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api, call, errorMessage, type Schemas } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { timeIn, todayIn, zonedToInstant } from '../lib/dates'

type LocationType = NonNullable<Schemas['CreateActualSession']['locationType']>

const LOCATIONS: { value: LocationType; label: string }[] = [
  { value: 'GYM', label: 'Gym' },
  { value: 'HOME', label: 'Home' },
  { value: 'CRAG', label: 'Crag' },
  { value: 'OTHER', label: 'Other' },
]

/**
 * Logs a session the signed-in athlete did. Opened from a schedule card ({@code ?scheduled=}) it also links
 * that scheduled session, then goes straight to the log so sets can be filled in.
 */
export function LogSessionPage() {
  const user = useCurrentUser()
  const timeZone = user.timezone ?? 'UTC'
  const today = todayIn(timeZone)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const scheduledId = params.get('scheduled') ? Number(params.get('scheduled')) : undefined
  const initialDuration = Number(params.get('duration') ?? 60)
  const initialDate = params.get('date') && params.get('date')! <= today ? params.get('date')! : today

  const [date, setDate] = useState(initialDate)
  const [start, setStart] = useState(() => defaultStart(initialDate, today, initialDuration, timeZone))
  const [duration, setDuration] = useState(String(initialDuration))
  const [locationType, setLocationType] = useState<LocationType>('GYM')
  const [locationText, setLocationText] = useState('')
  const myGyms = useQuery({ queryKey: ['my-gyms'], queryFn: () => call(api.GET('/api/v1/me/gyms')) })
  const [chosenGym, setChosenGym] = useState<string | null>(null)
  // Default to the primary gym once the list arrives.
  const gymId = chosenGym ?? String(myGyms.data?.find((g) => g.primary)?.gym?.id ?? '')
  const [sessionRpe, setSessionRpe] = useState('')
  const [felt, setFelt] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const startedAt = zonedToInstant(date, start, timeZone)
      const minutes = Number(duration)
      const actual = await call(
        api.POST('/api/v1/athletes/{athleteId}/actual-sessions', {
          params: { path: { athleteId: user.id! } },
          body: {
            startedAt: startedAt.toISOString(),
            endedAt: minutes > 0 ? new Date(startedAt.getTime() + minutes * 60_000).toISOString() : undefined,
            locationType,
            gymId: locationType === 'GYM' && gymId ? Number(gymId) : undefined,
            locationText: locationText || undefined,
            sessionRpe: sessionRpe ? Number(sessionRpe) : undefined,
            felt: felt ? Number(felt) : undefined,
            notes: notes || undefined,
          },
        }),
      )
      const actualId = actual.session!.id!
      if (scheduledId) {
        // The session is logged either way; a failed link can be retried from the log page.
        await call(
          api.POST('/api/v1/actual-sessions/{id}/links', {
            params: { path: { id: actualId } },
            body: { scheduledSessionId: scheduledId },
          }),
        ).catch(() => undefined)
      }
      await queryClient.invalidateQueries()
      navigate(`/actual-sessions/${actualId}`)
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <section>
      <h1>Log a session</h1>
      {params.get('title') && <p className="meta">For “{params.get('title')}”</p>}
      <form className="card stack form-grid" onSubmit={submit}>
        <label>
          Date
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          Started
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <label>
          Duration (min)
          <input type="number" min={1} max={1440} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </label>
        <label>
          Where
          <select aria-label="Where" value={locationType} onChange={(e) => setLocationType(e.target.value as LocationType)}>
            {LOCATIONS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        {locationType === 'GYM' && (myGyms.data?.length ?? 0) > 0 && (
          <label>
            Gym
            <select aria-label="Gym" value={gymId} onChange={(e) => setChosenGym(e.target.value)}>
              <option value="">Not listed</option>
              {myGyms.data!.map((g) => (
                <option key={g.gym?.id} value={g.gym?.id}>
                  {g.gym?.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Place
          <input value={locationText} maxLength={200} placeholder="e.g. The Castle" onChange={(e) => setLocationText(e.target.value)} />
        </label>
        <label>
          Session RPE (1–10)
          <input type="number" min={1} max={10} value={sessionRpe} onChange={(e) => setSessionRpe(e.target.value)} />
        </label>
        <label>
          How you felt (1–5)
          <input type="number" min={1} max={5} value={felt} onChange={(e) => setFelt(e.target.value)} />
        </label>
        <label className="wide">
          Notes
          <textarea value={notes} maxLength={4000} rows={3} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error && (
          <p className="error wide" role="alert">
            {error}
          </p>
        )}
        <div className="row wide">
          <button type="submit" className="primary" disabled={busy}>
            {scheduledId ? 'Log and link' : 'Log session'}
          </button>
          <span className="muted">Times are in {timeZone}.</span>
        </div>
      </form>
    </section>
  )
}

/** Today: as if it just finished. Earlier days: an evening session. */
function defaultStart(date: string, today: string, durationMinutes: number, timeZone: string): string {
  if (date !== today) {
    return '18:00'
  }
  const start = new Date(Date.now() - durationMinutes * 60_000)
  // Don't cross midnight back into yesterday.
  return todayIn(timeZone, start) === today ? timeIn(start, timeZone) : '00:00'
}
