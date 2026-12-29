import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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

  const scheduleKey = ['schedule', athleteId]
  // "Today" is the athlete's, not the viewer's (SPEC §7.1).
  const today = todayIn(athlete.timezone ?? 'UTC')
  const weekStart = startOfWeek(params.get('week') ?? today)
  const weekEnd = addDays(weekStart, 6)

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

  const goTo = (week: string) => setParams({ week })
  const entries = schedule.data?.sessions ?? []

  return (
    <section>
      <div className="page-head">
        <h1>{athlete.possessive} schedule</h1>
        <Link to={`/athletes/${athleteId}/plans`}>Plans</Link>
      </div>
      <div className="row week-nav">
        <button type="button" onClick={() => goTo(addDays(weekStart, -7))} aria-label="Previous week">
          ←
        </button>
        <button type="button" onClick={() => goTo(today)}>
          This week
        </button>
        <button type="button" onClick={() => goTo(addDays(weekStart, 7))} aria-label="Next week">
          →
        </button>
        <span>
          {formatDate(weekStart)} – {formatDate(weekEnd)}
        </span>
        {schedule.data?.timezone && <span className="muted">Dates in {schedule.data.timezone}</span>}
      </div>
      {schedule.isError && <p className="error">{errorMessage(schedule.error)}</p>}
      <div className="week">
        {weekDays(weekStart).map((day) => (
          <div key={day} className={`day ${day === today ? 'today' : ''}`}>
            <h2>{formatDay(day)}</h2>
            {entries
              .filter((entry) => entry.date === day)
              .map((entry) => (
                <ScheduleCard
                  key={entry.id}
                  entry={entry}
                  viewerIsAthlete={athlete.isSelf}
                  viewerId={user.id!}
                  today={today}
                  onMove={async (e, date, time) => {
                    await move.mutateAsync({ id: e.id!, date, time, version: e.version })
                  }}
                  onSkip={async (e) => {
                    await skip.mutateAsync(e.id!)
                  }}
                />
              ))}
          </div>
        ))}
      </div>
      {schedule.isSuccess && entries.length === 0 && <p className="muted">Nothing scheduled this week.</p>}
    </section>
  )
}
