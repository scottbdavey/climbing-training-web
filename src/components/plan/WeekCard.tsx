import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, call, type Schemas } from '../../api/client'
import { addDays, formatDate, formatDay, formatTime, weekDays } from '../../lib/dates'
import { humanize } from '../../lib/format'
import { cleared, useAction } from '../../lib/useAction'
import { optionalNumber, optionalText, SESSION_TYPES, type SessionType } from './options'

type Props = {
  week: Schemas['WeekResponse']
  canEditStructure: boolean
  today: string
  viewerId: number
}

/** A week's sessions. Anyone who can see the plan may add sessions; only the structure editors change the week. */
export function WeekCard({ week, canEditStructure, today, viewerId }: Props) {
  const { run, error, busy } = useAction()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [intent, setIntent] = useState(week.intent ?? '')
  const [notes, setNotes] = useState(week.notes ?? '')
  const id = week.id!
  const open = week.endDate != null && week.endDate >= today

  async function save(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.PATCH('/api/v1/weeks/{id}', {
          params: { path: { id } },
          body: { intent: cleared(intent.trim()), notes: cleared(notes.trim()) },
        }),
      ),
    )
    if (done) {
      setEditing(false)
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h3>
          Week {week.weekNumber}: {formatDate(week.startDate)} – {formatDate(week.endDate)}
          {week.intent && <span className="muted"> · {week.intent}</span>}
        </h3>
        <span className="spacer" />
        {canEditStructure && !editing && (
          <>
            <button
              type="button"
              className="link"
              onClick={() => {
                setIntent(week.intent ?? '')
                setNotes(week.notes ?? '')
                setEditing(true)
              }}
            >
              Edit week
            </button>
            <button
              type="button"
              className="link danger-text"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Delete this week and its sessions?')) {
                  void run(() => call(api.DELETE('/api/v1/weeks/{id}', { params: { path: { id } } })))
                }
              }}
            >
              Delete week
            </button>
          </>
        )}
      </div>
      {editing && (
        <form className="form-grid" onSubmit={save}>
          <label>
            Intent
            <input value={intent} onChange={(e) => setIntent(e.target.value)} maxLength={200} />
          </label>
          <label className="wide">
            Notes
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={4000} />
          </label>
          <div className="row wide">
            <button type="submit" className="primary" disabled={busy}>
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {!editing && week.notes && <p className="meta pre">{week.notes}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {week.sessions?.length === 0 ? (
        <p className="muted">No sessions.</p>
      ) : (
        <table>
          <tbody>
            {week.sessions?.map((session) => (
              <tr key={session.id} className={session.status === 'CANCELLED' ? 'cancelled' : ''}>
                <td>
                  {session.date && formatDay(session.date)} {formatTime(session.scheduledTime)}
                </td>
                <td>{humanize(session.sessionType)}</td>
                <td>
                  {session.detailLevel === 'BUSY_BLOCK' ? (
                    <span className="muted">Busy (another coach's session)</span>
                  ) : (
                    <Link to={`/sessions/${session.id}`}>{session.title}</Link>
                  )}
                  {session.author?.id != null && session.author.id !== viewerId && (
                    <span className="muted"> · {session.author.displayName}</span>
                  )}
                </td>
                <td>{session.intensity != null && `Intensity ${session.intensity}/10`}</td>
                <td>{session.estimatedDurationMin != null && `${session.estimatedDurationMin} min`}</td>
                <td>
                  {session.status === 'CANCELLED' && <span className="badge">Cancelled</span>}
                  {session.locked && session.status !== 'CANCELLED' && <span className="badge">Locked</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {open &&
        (adding ? (
          <AddSessionForm week={week} today={today} onDone={() => setAdding(false)} />
        ) : (
          <button type="button" onClick={() => setAdding(true)}>
            Add session
          </button>
        ))}
    </div>
  )
}

function AddSessionForm({ week, today, onDone }: { week: Schemas['WeekResponse']; today: string; onDone(): void }) {
  const { run, error, busy } = useAction()
  const days = weekDays(week.startDate!)
  const firstOpen = Math.max(0, days.findIndex((d) => d >= today))
  const [title, setTitle] = useState('')
  const [sessionType, setSessionType] = useState<SessionType>('HANGBOARD')
  const [dayOffset, setDayOffset] = useState(firstOpen)
  const [time, setTime] = useState('')
  const [duration, setDuration] = useState('60')
  const [intensity, setIntensity] = useState('')
  const [coachNotes, setCoachNotes] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.POST('/api/v1/weeks/{weekId}/sessions', {
          params: { path: { weekId: week.id! } },
          body: {
            title: title.trim(),
            sessionType,
            dayOffset,
            scheduledTime: time || undefined,
            estimatedDurationMin: optionalNumber(duration),
            intensity: optionalNumber(intensity),
            coachNotes: optionalText(coachNotes),
          },
        }),
      ),
    )
    if (done) {
      onDone()
    }
  }

  return (
    <form className="form-grid add-session" onSubmit={submit}>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} autoFocus />
      </label>
      <label>
        Type
        <select aria-label="Type" value={sessionType} onChange={(e) => setSessionType(e.target.value as SessionType)}>
          {SESSION_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Day
        <select aria-label="Day" value={dayOffset} onChange={(e) => setDayOffset(Number(e.target.value))}>
          {days.map((day, i) => (
            <option key={day} value={i} disabled={day < today}>
              {formatDay(day)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Time (optional)
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <label>
        Duration (min)
        <input type="number" min={1} max={1440} value={duration} onChange={(e) => setDuration(e.target.value)} />
      </label>
      <label>
        Intensity (1–10)
        <input type="number" min={1} max={10} value={intensity} onChange={(e) => setIntensity(e.target.value)} />
      </label>
      <label className="wide">
        Notes for the athlete
        <textarea value={coachNotes} onChange={(e) => setCoachNotes(e.target.value)} rows={2} maxLength={4000} />
      </label>
      {error && (
        <p className="error wide" role="alert">
          {error}
        </p>
      )}
      <div className="row wide">
        <button type="submit" className="primary" disabled={busy}>
          Add session
        </button>
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <span className="muted">Last day: {formatDate(addDays(week.startDate!, 6))}</span>
      </div>
    </form>
  )
}
