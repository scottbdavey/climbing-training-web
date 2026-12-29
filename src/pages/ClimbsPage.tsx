import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api, call, errorMessage } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { DISCIPLINES, formatGrade, type ClimbDiscipline } from '../lib/climbing'
import { formatDate, todayIn } from '../lib/dates'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

/** The user's climbs: projects to work on and what they've sent. Climbs are added while logging attempts. */
export function ClimbsPage() {
  const user = useCurrentUser()
  const [projectsOnly, setProjectsOnly] = useState(false)
  const [discipline, setDiscipline] = useState<ClimbDiscipline | ''>('')
  const [q, setQ] = useState('')
  const { run, error } = useAction()
  const climbs = useQuery({
    queryKey: ['climbs', projectsOnly, discipline, q],
    queryFn: () =>
      call(
        api.GET('/api/v1/me/climbs', {
          params: { query: { project: projectsOnly || undefined, discipline: discipline || undefined, q: q || undefined, size: 100 } },
        }),
      ),
  })
  const timeZone = user.timezone ?? 'UTC'

  return (
    <section>
      <h1>Climbs</h1>
      <div className="row filters">
        <label className="checkbox">
          <input type="checkbox" checked={projectsOnly} onChange={(e) => setProjectsOnly(e.target.checked)} /> Projects only
        </label>
        <label>
          Discipline
          <select aria-label="Discipline" value={discipline} onChange={(e) => setDiscipline(e.target.value as ClimbDiscipline | '')}>
            <option value="">All</option>
            {DISCIPLINES.map((d) => (
              <option key={d} value={d}>
                {humanize(d)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Search
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or crag" />
        </label>
      </div>
      {climbs.isError && <p className="error">{errorMessage(climbs.error)}</p>}
      {error && <p className="error">{error}</p>}
      {climbs.isSuccess && climbs.data.items?.length === 0 && (
        <p className="muted">No climbs yet. They're added when you log attempts on a session.</p>
      )}
      {(climbs.data?.items?.length ?? 0) > 0 && (
        <table>
          <thead>
            <tr>
              <th>Climb</th>
              <th>Grade</th>
              <th>Discipline</th>
              <th>Where</th>
              <th>Sent</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {climbs.data!.items!.map((c) => (
              <tr key={c.id}>
                <td>
                  {c.name ?? <span className="muted">Unnamed</span>}
                  {c.project && <span className="badge spaced">Project</span>}
                </td>
                <td>{formatGrade(c.grade)}</td>
                <td>{humanize(c.discipline)}</td>
                <td>
                  {c.boardType ? `${humanize(c.boardType)}${c.boardAngleDeg != null ? ` @ ${c.boardAngleDeg}°` : ''}` : c.cragText}
                </td>
                <td>{c.sentAt ? formatDate(todayIn(timeZone, new Date(c.sentAt))) : '—'}</td>
                <td>
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      void run(() =>
                        call(api.PATCH('/api/v1/me/climbs/{id}', { params: { path: { id: c.id! } }, body: { project: !c.project } })),
                      )
                    }
                  >
                    {c.project ? 'Not a project' : 'Make project'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
