import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { PhaseSection } from '../components/plan/PhaseSection'
import { PlanHeader } from '../components/plan/PlanHeader'
import { PHASE_TYPES, type PhaseType } from '../components/plan/options'
import { addDays, formatDate, startOfWeek, todayIn } from '../lib/dates'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

/**
 * The plan's phase → week → session structure. The athlete and the plan's creator edit the structure; any
 * active coach can add sessions to open weeks. Other coaches' sessions appear as busy blocks.
 */
export function PlanPage() {
  const planId = Number(useParams().planId)
  const user = useCurrentUser()
  const plan = useQuery({
    queryKey: ['plan', planId],
    queryFn: () => call(api.GET('/api/v1/plans/{planId}', { params: { path: { planId } } })),
  })

  if (plan.isError) {
    return <p className="error">{errorMessage(plan.error)}</p>
  }
  if (!plan.data) {
    return <p>Loading…</p>
  }
  const { plan: summary, description, phases = [], timezone, canEditStructure = false } = plan.data
  const today = todayIn(timezone ?? 'UTC')
  const lastEnd = phases
    .flatMap((p) => p.weeks ?? [])
    .map((w) => w.endDate!)
    .sort()
    .at(-1)
  const nextWeekStart = lastEnd ? addDays(lastEnd, 1) : startOfWeek(today)

  return (
    <section>
      <div className="page-head">
        <h1>{summary?.name}</h1>
        <Link to={`/athletes/${summary?.owner?.id}/schedule`}>{summary?.owner?.displayName}'s schedule</Link>
      </div>
      <p className="meta">
        {[
          humanize(summary?.status),
          summary?.startDate && `${formatDate(summary.startDate)} – ${formatDate(summary.endDate)}`,
          summary?.goal && `Goal: ${summary.goal.name}`,
          summary?.event && `Event: ${summary.event.name}`,
          `Created by ${summary?.createdBy?.displayName}`,
          timezone && `Dates in ${timezone}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {description && <p>{description}</p>}
      {canEditStructure ? (
        <PlanHeader plan={plan.data} />
      ) : (
        <p className="muted">
          You can add sessions to this plan's weeks; its phases and weeks belong to {summary?.createdBy?.displayName}{' '}
          and {summary?.owner?.displayName}.
        </p>
      )}
      {phases.length === 0 && <p className="muted">This plan has no phases yet.</p>}
      {phases.map((phase, i) => (
        <PhaseSection
          key={phase.id}
          phase={phase}
          index={i}
          phaseCount={phases.length}
          canEditStructure={canEditStructure}
          nextWeekStart={nextWeekStart}
          today={today}
          viewerId={user.id!}
        />
      ))}
      {canEditStructure && <AddPhaseForm planId={planId} />}
    </section>
  )
}

function AddPhaseForm({ planId }: { planId: number }) {
  const { run, error, busy } = useAction()
  const [type, setType] = useState<PhaseType>('BASE')
  const [name, setName] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(api.POST('/api/v1/plans/{planId}/phases', { params: { path: { planId } }, body: { type, name: name.trim() } })),
    )
    if (done) {
      setName('')
    }
  }

  return (
    <form className="card row add-phase" onSubmit={submit}>
      <label>
        New phase
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Max strength" required maxLength={200} />
      </label>
      <label>
        Type
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as PhaseType)}>
          {PHASE_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={busy}>
        Add phase
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </form>
  )
}
