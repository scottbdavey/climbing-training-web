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

  return (
    <section>
      <div className="page-head">
        <h1>{athlete.possessive} plans</h1>
        <Link to={`/athletes/${athleteId}/schedule`}>Schedule</Link>
      </div>
      <NewPlanForm athleteId={athleteId} forName={athlete.isSelf ? undefined : athlete.name} />
      {plans.isError && <p className="error">{errorMessage(plans.error)}</p>}
      {plans.isSuccess && plans.data.items?.length === 0 && <p className="muted">No plans yet.</p>}
      {plans.isSuccess && (plans.data.items?.length ?? 0) > 0 && (
        <table>
          <thead>
            <tr>
              <th>Plan</th>
              <th>Status</th>
              <th>Dates</th>
              <th>Created by</th>
            </tr>
          </thead>
          <tbody>
            {plans.data.items!.map((plan) => (
              <tr key={plan.id}>
                <td>
                  <Link to={`/plans/${plan.id}`}>{plan.name}</Link>
                </td>
                <td>{humanize(plan.status)}</td>
                <td>
                  {plan.startDate ? `${formatDate(plan.startDate)} – ${formatDate(plan.endDate)}` : 'No weeks yet'}
                </td>
                <td>{plan.createdBy?.displayName}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
