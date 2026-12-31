import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { ScheduleCard } from '../components/ScheduleCard'
import { useAthlete } from '../components/useAthlete'
import { addDays, formatDate, formatDay, startOfWeek, todayIn, weekDays } from '../lib/dates'

/** A Monday-to-Sunday view of the athlete's sessions across all their plans. */
export function SchedulePage() {
  const athleteId = Number(useParams().athleteId)
  const user = useCurrentUser()
  const athlete = useAthlete(athleteId)
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [dragOverDate, setDragOverDate] = useState<string | null>(null)
  const dragCleanup = useRef<(() => void) | null>(null)

  const scheduleKey = ['schedule', athleteId]
  // "Today" is the athlete's, not the viewer's (SPEC §7.1).
  const today = todayIn(athlete.timezone ?? 'UTC')
  const weekStart = startOfWeek(params.get('week') ?? today)
  const weekEnd = addDays(weekStart, 6)

  type ScheduleEntry = NonNullable<
      NonNullable<typeof schedule.data>['sessions']
  >[number]

  const schedule = useQuery({
    queryKey: [...scheduleKey, weekStart],
    queryFn: () =>
      call(
        api.GET('/api/v1/athletes/{athleteId}/schedule', {
          params: { path: { athleteId }, query: { from: weekStart, to: weekEnd } },
        }),
      ),
    // Wait for a client's timezone so the first fetch is already the right week.
    enabled: athlete.timezone != null,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: scheduleKey })
  const move = useMutation({
    mutationFn: ({ id, date, time, version }: { id: number; date: string; time?: string; version?: number }) =>
      call(api.POST('/api/v1/scheduled-sessions/{id}/move', { params: { path: { id } }, body: { date, time, version } })),
    onSettled: refresh,
  })
  const skip = useMutation({
    mutationFn: (id: number) => call(api.POST('/api/v1/scheduled-sessions/{id}/skip', { params: { path: { id } } })),
    onSettled: refresh,
  })

  function beginDrag(
      event: ReactPointerEvent<HTMLButtonElement>,
      entry: ScheduleEntry
  ) {
    if (event.button !== 0) return
    event.preventDefault()
    dragCleanup.current?.()
    const pointerId = event.pointerId

    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      const target = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest<HTMLElement>('[data-schedule-date]')
      setDragOverDate(target?.dataset.scheduleDate ?? null)
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      setDragOverDate(null)
      dragCleanup.current = null
    }

    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return
      const target = document.elementFromPoint(upEvent.clientX, upEvent.clientY)?.closest<HTMLElement>('[data-schedule-date]')
      const destination = target?.dataset.scheduleDate
      cleanup()
      if (destination && destination !== entry.date) {
        void move.mutateAsync({ id: entry.id!, date: destination, version: entry.version }).catch(() => undefined)
      }
    }

    const onCancel = () => cleanup()
    dragCleanup.current = cleanup
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
  }

  const goTo = (week: string) => setParams({ week })
  const entries = schedule.data?.sessions ?? []
  const activeDays = new Set(entries.map((entry) => entry.date)).size

  return (
    <section className="schedule-page">
      <div className="schedule-heading">
        <div>
          <p className="schedule-eyebrow">YOUR TRAINING, AT A GLANCE</p>
          <h1>{athlete.possessive} schedule</h1>
          <p className="schedule-subtitle">Build consistency, track your sessions and keep your training moving.</p>
        </div>
        <Link className="schedule-plans-link" to={`/athletes/${athleteId}/plans`}>View training plans <span aria-hidden="true">→</span></Link>
      </div>
      <div className="schedule-stats" aria-label="This week's training summary">
        <article className="schedule-stat">
          <span className="schedule-stat-label">Sessions this week</span>
          <strong>{entries.length}</strong>
          <span className="schedule-stat-note">Scheduled sessions</span>
        </article>
        <article className="schedule-stat">
          <span className="schedule-stat-label">Training days</span>
          <strong>{activeDays}</strong>
          <span className="schedule-stat-note">Days with a session</span>
        </article>
        <article className="schedule-stat schedule-stat-highlight">
          <span className="schedule-stat-label">Your training week</span>
          <strong>{entries.length === 0 ? 'Open' : 'In progress'}</strong>
          <span className="schedule-stat-note">{entries.length === 0 ? 'Add a session to get started' : 'Keep building momentum'}</span>
        </article>
      </div>
      <div className="schedule-toolbar">
        <div className="schedule-week-controls">
        <button className="schedule-arrow" type="button" onClick={() => goTo(addDays(weekStart, -7))} aria-label="Previous week">
          ←
        </button>
        <button className="schedule-this-week" type="button" onClick={() => goTo(today)}>
          This week
        </button>
        <button className="schedule-arrow" type="button" onClick={() => goTo(addDays(weekStart, 7))} aria-label="Next week">
          →
        </button>
        </div>
        <div className="schedule-date-range">
          <strong>{formatDate(weekStart)} – {formatDate(weekEnd)}</strong>
          {schedule.data?.timezone && <span>Dates in {schedule.data.timezone}</span>}
        </div>
      </div>
      {schedule.isError && <p className="error">{errorMessage(schedule.error)}</p>}
      {move.isError && <p className="error" role="alert">Could not move session: {errorMessage(move.error)}</p>}
      <div className="week schedule-week">
        {weekDays(weekStart).map((day) => {
          const dayEntries = entries.filter((entry) => entry.date === day)
          return (
            <div key={day} data-schedule-date={day} className={`day schedule-day ${day === today ? 'today' : ''} ${dragOverDate === day ? 'drop-target' : ''}`}>
              <div className="schedule-day-heading">
                <h2>{formatDay(day)}</h2>
                {day === today && <span className="schedule-today-label">TODAY</span>}
              </div>
              {dayEntries.length === 0 ? (
                <div className="schedule-rest-day">
                  <strong>Rest day</strong>
                  <span className="schedule-rest-intro">Recovery is part of the plan</span>
                  <ul>
                    <li>10k steps</li>
                    <li>Stay hydrated</li>
                    <li>Gentle stretching</li>
                  </ul>
                </div>
              ) : dayEntries.map((entry) => (
                <ScheduleCard
                  key={entry.id}
                  entry={entry}
                  viewerIsAthlete={athlete.isSelf}
                  viewerId={user.id!}
                  today={today}
                  onDragStart={(event) => beginDrag(event, entry)}
                  onMove={async (e, date, time) => {
                    await move.mutateAsync({ id: e.id!, date, time, version: e.version })
                  }}
                  onSkip={async (e) => {
                    await skip.mutateAsync(e.id!)
                  }}
                />
              ))}
            </div>
          )
        })}
      </div>
      {schedule.isSuccess && entries.length === 0 && <p className="muted">Nothing scheduled this week.</p>}
    </section>
  )
}
