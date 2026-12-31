import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { useAthlete } from '../components/useAthlete'
import { formatDate } from '../lib/dates'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'
import { optionalText } from '../components/plan/options'

export function PlansPage() {
  const athleteId = Number(useParams().athleteId)
  const athlete = useAthlete(athleteId)
  const plans = useQuery({
    queryKey: ['plans', athleteId],
    queryFn: () =>
      call(
        api.GET('/api/v1/athletes/{athleteId}/plans', {
          params: { path: { athleteId }, query: { page: 0, size: 100 } },
        }),
      ),
  })

  const planItems = plans.data?.items ?? []
  const activeCount = planItems.filter((plan) => String(plan.status).toUpperCase() === 'ACTIVE').length
  const draftCount = planItems.filter((plan) => String(plan.status).toUpperCase() === 'DRAFT').length

  return (
    <section className="plans-page">
      <div className="plans-heading">
        <div>
          <p className="plans-eyebrow">TRAIN WITH INTENTION</p>
          <h1>{athlete.possessive} training plans</h1>
          <p className="plans-subtitle">
            {athlete.isSelf
              ? 'Build your next training block and keep every session working towards your goals.'
              : `Create and manage training blocks for ${athlete.name}.`}
          </p>
        </div>
        <Link className="plans-schedule-link" to={`/athletes/${athleteId}/schedule`}>
          View schedule <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="plans-overview" aria-label="Training plan overview">
        <article className="plans-stat">
          <span className="plans-stat-label">Total plans</span>
          <strong>{planItems.length}</strong>
          <span className="plans-stat-note">Training blocks created</span>
        </article>
        <article className="plans-stat plans-stat-active">
          <span className="plans-stat-label">Active plans</span>
          <strong>{activeCount}</strong>
          <span className="plans-stat-note">Currently in progress</span>
        </article>
        <article className="plans-stat">
          <span className="plans-stat-label">Draft plans</span>
          <strong>{draftCount}</strong>
          <span className="plans-stat-note">Still being built</span>
        </article>
      </div>

      <div className="plans-section-heading">
        <div>
          <h2>Training library</h2>
          <p>Structured blocks for strength, power and climbing performance.</p>
        </div>
        <div className="plans-library-actions">
          <span className="plans-count">{planItems.length} {planItems.length === 1 ? 'plan' : 'plans'}</span>
          <NewPlanForm athleteId={athleteId} forName={athlete.isSelf ? undefined : athlete.name} />
        </div>
      </div>

      {plans.isLoading && <p className="muted">Loading training plans…</p>}
      {plans.isError && <p className="error" role="alert">{errorMessage(plans.error)}</p>}
      {plans.isSuccess && planItems.length === 0 && (
        <div className="plans-empty card">
          <div className="plans-empty-mark" aria-hidden="true">＋</div>
          <h3>No training plans yet</h3>
          <p className="muted">
            Create a plan to start building phases, weeks and sessions around your climbing goals.
          </p>
        </div>
      )}
      {plans.isSuccess && planItems.length > 0 && (
        <div className="plans-grid">
          {planItems.map((plan) => {
            const status = String(plan.status).toUpperCase()
            return (
              <article className="plan-card" key={plan.id}>
                <div className="plan-card-topline">
                  <span className={`plan-status plan-status-${status.toLowerCase()}`}>{humanize(plan.status)}</span>
                  <span className="plan-card-kind">TRAINING BLOCK</span>
                </div>
                <h3><Link to={`/plans/${plan.id}`}>{plan.name}</Link></h3>
                <p className="plan-card-dates">
                  {plan.startDate ? `${formatDate(plan.startDate)} – ${formatDate(plan.endDate)}` : 'No training weeks added yet'}
                </p>
                <div className="plan-card-footer">
                  <span>Created by {plan.createdBy?.displayName || '—'}</span>
                  <Link className="plan-open-link" to={`/plans/${plan.id}`}>Open plan <span aria-hidden="true">→</span></Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** The athlete plans for themselves; an active coach creates plans for a client (SPEC §4.3). */
function NewPlanForm({ athleteId, forName }: { athleteId: number; forName?: string }) {
  const navigate = useNavigate()
  const { run, error, busy } = useAction()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const created = await run(() =>
      call(
        api.POST('/api/v1/athletes/{athleteId}/plans', {
          params: { path: { athleteId } },
          body: { name: name.trim(), description: optionalText(description), status: 'DRAFT' },
        }),
      ),
    )
    if (created) {
      navigate(`/plans/${created.plan!.id}`)
    }
  }

  if (!open) {
    return (
      <p>
        <button type="button" className="primary" onClick={() => setOpen(true)}>
          New plan{forName ? ` for ${forName}` : ''}
        </button>
      </p>
    )
  }
  return (
    <form className="card form-grid" onSubmit={submit}>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} autoFocus />
      </label>
      <label className="wide">
        Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={4000} />
      </label>
      {error && (
        <p className="error wide" role="alert">
          {error}
        </p>
      )}
      <div className="row wide">
        <button type="submit" className="primary" disabled={busy}>
          Create plan
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <span className="muted">Starts as a draft; add phases and weeks next.</span>
      </div>
    </form>
  )
}
