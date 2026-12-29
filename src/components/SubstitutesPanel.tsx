import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { humanize } from '../lib/format'

/**
 * Feasible alternatives to an exercise for one athlete (SPEC §5): ranked, with the reasons (adaptations
 * matched, where the kit is, injury cautions). {@code onPick} adds an action button per candidate.
 */
export function SubstitutesPanel({
  exerciseId,
  athleteId,
  onPick,
  pickLabel = 'Use this',
}: {
  exerciseId: number
  athleteId?: number
  onPick?(exerciseId: number): void
  pickLabel?: string
}) {
  const result = useQuery({
    queryKey: ['substitutions', exerciseId, athleteId],
    queryFn: () =>
      call(
        api.GET('/api/v1/exercises/{id}/substitutions', {
          params: { path: { id: exerciseId }, query: { athleteId, limit: 8 } },
        }),
      ),
  })
  if (result.isError) {
    return <p className="error">{errorMessage(result.error)}</p>
  }
  if (!result.data) {
    return <p className="muted">Finding alternatives…</p>
  }
  const { candidates = [], gym, availableEquipment = [] } = result.data
  return (
    <div className="substitutes">
      <p className="meta">
        Using {availableEquipment.length ? availableEquipment.map((c) => humanize(c)).join(', ') : 'no equipment'}
        {gym ? ` (including ${gym.name})` : ''}. <Link to="/kit">Update your kit</Link>
      </p>
      {candidates.length === 0 && <p className="muted">Nothing suitable with the kit available.</p>}
      <ol>
        {candidates.map((c) => (
          <li key={c.exercise?.id}>
            <div className="row">
              <strong>{c.exercise?.name}</strong>
              {c.relation && <span className="badge">{humanize(c.relation)}</span>}
              <span className="spacer" />
              {onPick && (
                <button type="button" onClick={() => onPick(c.exercise!.id!)}>
                  {pickLabel}
                </button>
              )}
            </div>
            <p className="meta">{c.reasons?.join(' · ')}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
