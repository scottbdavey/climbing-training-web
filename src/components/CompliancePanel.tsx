import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { formatDose } from '../lib/format'

/** Prescribed vs logged, set by set, for one scheduled session (SPEC §4.5). */
export function CompliancePanel({ scheduledSessionId }: { scheduledSessionId: number }) {
  const compliance = useQuery({
    queryKey: ['compliance', scheduledSessionId],
    queryFn: () =>
      call(api.GET('/api/v1/scheduled-sessions/{id}/compliance', { params: { path: { id: scheduledSessionId } } })),
  })
  if (compliance.isError) {
    return <p className="error">{errorMessage(compliance.error)}</p>
  }
  const data = compliance.data
  if (!data?.actualSessionId) {
    return null
  }
  return (
    <div className="card compliance">
      <div className="row">
        <h2>What was done</h2>
        <span className="spacer" />
        <Link to={`/actual-sessions/${data.actualSessionId}`}>Open the log</Link>
      </div>
      <p className="meta">
        {data.loggedSets} of {data.prescribedSets} prescribed sets logged
        {data.missingSets ? ` · ${data.missingSets} missing` : ''}
        {data.extraSets ? ` · ${data.extraSets} extra` : ''}
      </p>
      {data.prescriptions?.map((p) => (
        <div key={p.prescriptionId}>
          <h3>
            {p.exercise?.name}
            {p.substitutedWith?.length ? (
              <span className="badge">Done as {p.substitutedWith.map((e) => e.name).join(', ')}</span>
            ) : null}
          </h3>
          <table className="sets">
            <thead>
              <tr>
                <th>Set</th>
                <th>Prescribed</th>
                <th>Done</th>
              </tr>
            </thead>
            <tbody>
              {p.sets?.map((set) => (
                <tr key={set.prescriptionSetId} className={set.actual ? '' : 'missing'}>
                  <td>{set.setNumber}</td>
                  <td>{formatDose(set.prescribed)}</td>
                  <td>
                    {set.actual
                      ? `${formatDose(set.actual.performance)}${set.actual.completed ? '' : ' (not completed)'}`
                      : 'Missing'}
                  </td>
                </tr>
              ))}
              {p.extraSets?.map((set) => (
                <tr key={set.id}>
                  <td>+</td>
                  <td className="muted">Extra</td>
                  <td>{formatDose(set.performance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
