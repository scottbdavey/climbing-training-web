import { useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router'
import type { Schemas } from '../api/client'
import { formatDay, formatTime } from '../lib/dates'
import { humanize } from '../lib/format'

type Entry = Schemas['ScheduleEntry']

type Props = {
  entry: Entry
  /** The viewer is the athlete whose schedule this is. */
  viewerIsAthlete: boolean
  viewerId: number
  today: string
  onMove(entry: Entry, date: string, time: string | undefined): Promise<void>
  onSkip(entry: Entry): Promise<void>
  onDragStart?(event: ReactPointerEvent<HTMLButtonElement>): void
}

/**
 * One session on the calendar. Actions mirror the API's rules (SPEC §4.4) so users aren't offered things
 * that will be refused; the API still has the final say and its message is shown when it disagrees.
 */
export function ScheduleCard({ entry, viewerIsAthlete, viewerId, today, onMove, onSkip, onDragStart }: Props) {
  const [moving, setMoving] = useState(false)
  const [date, setDate] = useState(entry.date ?? today)
  const [time, setTime] = useState(formatTime(entry.scheduledTime) ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const busyBlock = entry.detailLevel === 'BUSY_BLOCK'
  const scheduled = entry.status === 'SCHEDULED'
  const isAuthor = entry.author?.id === viewerId
  const canMove =
      !busyBlock && scheduled && !entry.locked && (viewerIsAthlete || isAuthor)
  const canSkip = scheduled && viewerIsAthlete
  // Logging links the new actual session to this one; skipped sessions can still turn out to have happened.
  const canLog =
    viewerIsAthlete && (scheduled || entry.status === 'SKIPPED') && entry.date != null && entry.date <= today
  const logUrl = `/log?${new URLSearchParams({
    scheduled: String(entry.id),
    date: entry.date ?? today,
    duration: String(entry.estimatedDurationMin ?? 60),
    title: entry.title ?? '',
  })}`
  // The athlete can only move someone else's session within its plan week; authors can go anywhere in the plan.
  const withinWeek = viewerIsAthlete && !isAuthor
  const minDate = withinWeek && entry.weekStart && entry.weekStart > today ? entry.weekStart : today
  const maxDate = withinWeek ? entry.weekEnd : undefined

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      setMoving(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function toggleMoving(open: boolean) {
    setMoving(open)
    setError(null)
  }

  function submitMove(event: FormEvent) {
    event.preventDefault()
    void run(() => onMove(entry, date, time || undefined))
  }

  return (
    <article className={`session ${busyBlock ? 'busy' : ''} status-${entry.status?.toLowerCase()}`}>
      <div className="session-head">
        {canMove && (
          <button
            type="button"
            className="drag-handle"
            aria-label={`Drag ${entry.title ?? 'session'} to another day`}
            title="Drag to another day"
            onPointerDown={onDragStart}
          >
            ⠿
          </button>
        )}
        <span className="type">{humanize(entry.sessionType)}</span>
        {entry.scheduledTime && <span className="muted">{formatTime(entry.scheduledTime)}</span>}
      </div>
      {busyBlock ? (
        <p className="muted">Busy (another coach's session)</p>
      ) : (
        <p className="title">
          <Link to={`/sessions/${entry.sessionId}`}>{entry.title}</Link>
        </p>
      )}
      <p className="meta">
        {[
          entry.intensity != null ? `Intensity ${entry.intensity}/10` : null,
          entry.estimatedDurationMin != null ? `${entry.estimatedDurationMin} min` : null,
          entry.author?.displayName ? `by ${entry.author.displayName}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="badges">
        {entry.status !== 'SCHEDULED' && <span className="badge">{humanize(entry.status)}</span>}
        {entry.locked && <span className="badge">Locked</span>}
        {entry.originalDate && entry.originalDate !== entry.date && (
          <span className="badge" title={`Moved by ${entry.movedBy?.displayName ?? 'someone'}`}>
            Moved from {formatDay(entry.originalDate)}
          </span>
        )}
      </p>
      {moving ? (
        <form className="move-form" onSubmit={submitMove}>
          <label>
            Date
            <input type="date" value={date} min={minDate} max={maxDate} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label>
            Time
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <div className="row">
            <button type="submit" className="primary" disabled={busy}>
              Save
            </button>
            <button type="button" onClick={() => toggleMoving(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        (canMove || canSkip || canLog) && (
          <div className="row">
            {canLog && (
              <Link to={logUrl} className="button primary">
                Log
              </Link>
            )}
            {canMove && (
              <button type="button" onClick={() => toggleMoving(true)}>
                Move
              </button>
            )}
            {canSkip && (
              <button type="button" onClick={() => void run(() => onSkip(entry))} disabled={busy}>
                Skip
              </button>
            )}
          </div>
        )
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </article>
  )
}
