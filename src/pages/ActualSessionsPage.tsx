import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { useAthlete } from '../components/useAthlete'
import { formatDate, timeIn } from '../lib/dates'
import { humanize } from '../lib/format'

const PAGE_SIZE = 25

/** Logged sessions, newest first. Coaches see busy blocks for sessions not linked to theirs. */
export function ActualSessionsPage() {
  const athleteId = Number(useParams().athleteId)
  const athlete = useAthlete(athleteId)
  const [page, setPage] = useState(0)
  const sessions = useQuery({
    queryKey: ['actuals', athleteId, page],
    queryFn: () =>
      call(
        api.GET('/api/v1/athletes/{athleteId}/actual-sessions', {
          params: { path: { athleteId }, query: { page, size: PAGE_SIZE } },
        }),
      ),
  })
  const items = sessions.data?.items ?? []
  const total = sessions.data?.total ?? 0

  return (
    <section>
      <div className="page-head">
        <h1>{athlete.possessive} training log</h1>
        {athlete.isSelf && <Link to="/log">Log a session</Link>}
      </div>
      {sessions.isError && <p className="error">{errorMessage(sessions.error)}</p>}
      {sessions.isSuccess && items.length === 0 && <p className="muted">Nothing logged yet.</p>}
      {items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Time</th>
              <th>Where</th>
              <th>RPE</th>
              <th>Covers</th>
              <th>Exercises</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link to={`/actual-sessions/${s.id}`}>{formatDate(s.localDate)}</Link>
                  {s.detailLevel === 'BUSY_BLOCK' && <span className="badge">Busy</span>}
                </td>
                <td>
                  {s.startedAt && timeIn(s.startedAt, s.timezone ?? 'UTC')}
                  {s.durationMinutes != null && <span className="muted"> · {s.durationMinutes} min</span>}
                </td>
                <td>{humanize(s.locationType)}</td>
                <td>{s.sessionRpe ?? '—'}</td>
                <td>{s.linkCount ? `${s.linkCount} planned` : 'Unplanned'}</td>
                <td>{s.exerciseCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {total > PAGE_SIZE && (
        <div className="row pager">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Newer
          </button>
          <span className="muted">
            Page {page + 1} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          <button type="button" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(page + 1)}>
            Older
          </button>
        </div>
      )}
    </section>
  )
}
