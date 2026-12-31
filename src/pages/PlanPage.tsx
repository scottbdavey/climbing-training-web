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
  const weeks = phases.flatMap((phase) => phase.weeks ?? [])
  const sessions = weeks.flatMap((week) => week.sessions ?? [])
  const activeSessions = sessions.filter((session) => session.status !== 'CANCELLED')
  const planProgress = weeks.length === 0 ? 0 : Math.min(100, Math.round((weeks.filter((week) => week.endDate && week.endDate < today).length / weeks.length) * 100))

  return (
    <section className="plan-detail-page">
      <header className="plan-detail-hero">
        <div className="plan-detail-hero-copy">
          <p className="plans-eyebrow">TRAINING BLOCK</p>
          <h1>{summary?.name}</h1>
          <p className="plan-detail-subtitle">
            {summary?.owner?.displayName ? `Training programme for ${summary.owner.displayName}` : 'Your climbing training programme'}
          </p>
          <div className="plan-detail-meta">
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
          </div>
          {description && <p className="plan-detail-description">{description}</p>}
        </div>
        <Link className="plans-schedule-link" to={`/athletes/${summary?.owner?.id}/schedule`}>
          View schedule <span aria-hidden="true">→</span>
        </Link>
      </header>

      <div className="plan-detail-stats" aria-label="Plan overview">
        <article className="plan-detail-stat">
          <span>Phases</span>
          <strong>{phases.length}</strong>
          <small>Training focus blocks</small>
        </article>
        <article className="plan-detail-stat">
          <span>Weeks</span>
          <strong>{weeks.length}</strong>
          <small>Planned training weeks</small>
        </article>
        <article className="plan-detail-stat">
          <span>Sessions</span>
          <strong>{activeSessions.length}</strong>
          <small>Scheduled sessions</small>
        </article>
        <article className="plan-detail-stat plan-detail-progress">
          <span>Plan progress</span>
          <strong>{planProgress}%</strong>
          <div className="plan-progress-track" role="progressbar" aria-label="Completed weeks" aria-valuenow={planProgress} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${planProgress}%` }} />
          </div>
        </article>
      </div>

      <div className="plan-structure-heading">
        <div>
          <p className="plans-eyebrow">PROGRAMME STRUCTURE</p>
          <h2>Training phases</h2>
          <p>Build the block in stages, then add weeks and sessions to each phase.</p>
        </div>
        {canEditStructure && <span className="plan-structure-hint">Edit the plan as training evolves</span>}
      </div>

      {canEditStructure ? (
        <div className="plan-header-actions"><PlanHeader plan={plan.data} /></div>
      ) : (
        <p className="plan-permission-note">
          You can add sessions to open weeks. The plan structure is managed by {summary?.createdBy?.displayName} and {summary?.owner?.displayName}.
        </p>
      )}
      {phases.length === 0 && <div className="plans-empty card">
        <div className="plans-empty-mark" aria-hidden="true">＋</div>
        <h3>No training phases yet</h3>
        <p className="muted">Start with a training focus such as base fitness, strength, power or a performance peak.</p>
      </div>}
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
