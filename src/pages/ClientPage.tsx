import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { formatDate } from '../lib/dates'
import { humanize } from '../lib/format'

/** A coach's overview of one client: goals, events, injuries shared with them, gyms and equipment. */
export function ClientPage() {
  const athleteId = Number(useParams().athleteId)
  const client = useQuery({
    queryKey: ['client', athleteId],
    queryFn: () => call(api.GET('/api/v1/clients/{athleteId}', { params: { path: { athleteId } } })),
  })
  if (client.isError) {
    return <p className="error">{errorMessage(client.error)}</p>
  }
  if (!client.data) {
    return <p>Loading…</p>
  }
  const { athlete, goals = [], events = [], injuries = [], equipment = [], gyms = [] } = client.data
  return (
    <section>
      <div className="page-head">
        <h1>{athlete?.displayName}</h1>
        <Link to={`/athletes/${athleteId}/schedule`}>Schedule</Link>
        <Link to={`/athletes/${athleteId}/plans`}>Plans</Link>
        <Link to={`/athletes/${athleteId}/log`}>Log</Link>
        <Link to={`/athletes/${athleteId}/tests`}>Maxes</Link>
      </div>
      <p className="meta">
        {[athlete?.timezone, athlete?.bodyWeightKg != null && `${athlete.bodyWeightKg} kg`].filter(Boolean).join(' · ')}
      </p>

      <h2>Injuries</h2>
      {injuries.length === 0 && <p className="muted">None shared with you.</p>}
      {injuries.map((i) => (
        <div key={i.id} className="card row">
          <strong>
            {humanize(i.bodyArea)}
            {i.side !== 'NA' && ` (${humanize(i.side).toLowerCase()})`}
          </strong>
          <span className="badge">{humanize(i.status)}</span>
          <span className="muted">
            Severity {i.severity}/5 · since {formatDate(i.onsetDate)}
          </span>
          {i.notes && <span>{i.notes}</span>}
        </div>
      ))}

      <h2>Goals and events</h2>
      {goals.length + events.length === 0 && <p className="muted">None yet.</p>}
      <ul className="plain">
        {goals.map((g) => (
          <li key={`g${g.id}`}>
            Goal: {g.title}
            {g.targetDate && <span className="muted"> · by {formatDate(g.targetDate)}</span>}
          </li>
        ))}
        {events.map((e) => (
          <li key={`e${e.id}`}>
            {humanize(e.type)}: {e.name}
            <span className="muted">
              {' '}
              · {formatDate(e.startDate)}
              {e.endDate && e.endDate !== e.startDate && ` – ${formatDate(e.endDate)}`}
            </span>
          </li>
        ))}
      </ul>

      <h2>Where they train</h2>
      {gyms.length === 0 && equipment.length === 0 && <p className="muted">No gyms or equipment listed.</p>}
      <ul className="plain">
        {gyms.map((m) => (
          <li key={m.gym?.id}>
            <Link to={`/gyms/${m.gym?.id}`}>{m.gym?.name}</Link>
            <span className="muted"> · {m.gym?.city}</span>
            {m.primary && <span className="badge spaced">Primary</span>}
          </li>
        ))}
        {equipment.map((e) => (
          <li key={e.id}>
            {e.name} <span className="muted">· {humanize(e.location)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
