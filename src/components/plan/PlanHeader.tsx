import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { api, call, errorMessage, type Schemas } from '../../api/client'
import { humanize } from '../../lib/format'
import { cleared, useAction } from '../../lib/useAction'
import { PLAN_STATUSES, type PlanStatus } from './options'

/** Rename, re-describe, change status or delete a plan (creator and athlete only). */
export function PlanHeader({ plan }: { plan: Schemas['PlanDetail'] }) {
  const summary = plan.plan!
  const navigate = useNavigate()
  const { run, error: saveError, busy } = useAction()
  const queryClient = useQueryClient()
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const error = saveError ?? deleteError
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(summary.name ?? '')
  const [status, setStatus] = useState<PlanStatus>(summary.status ?? 'DRAFT')
  const [description, setDescription] = useState(plan.description ?? '')

  async function save(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.PATCH('/api/v1/plans/{planId}', {
          params: { path: { planId: summary.id! } },
          body: { name: name.trim(), status, description: cleared(description.trim()), version: plan.version },
        }),
      ),
    )
    if (done) {
      setEditing(false)
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${summary.name}"? This can't be undone.`)) {
      return
    }
    try {
      await call(api.DELETE('/api/v1/plans/{planId}', { params: { path: { planId: summary.id! } } }))
    } catch (e) {
      setDeleteError(errorMessage(e))
      return
    }
    // Leave before refreshing, so the deleted plan isn't fetched again.
    navigate(`/athletes/${summary.owner?.id}/plans`)
    queryClient.removeQueries({ queryKey: ['plan', summary.id] })
    await queryClient.invalidateQueries()
  }

  if (!editing) {
    return (
      <div className="row">
        <button
          type="button"
          onClick={() => {
            setName(summary.name ?? '')
            setStatus(summary.status ?? 'DRAFT')
            setDescription(plan.description ?? '')
            setEditing(true)
          }}
        >
          Edit plan
        </button>
        <button type="button" className="danger" onClick={() => void remove()} disabled={busy}>
          Delete plan
        </button>
        {error && (
          <span className="error" role="alert">
            {error}
          </span>
        )}
      </div>
    )
  }
  return (
    <form className="card form-grid" onSubmit={save}>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
      </label>
      <label>
        Status
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as PlanStatus)}>
          {PLAN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </select>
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
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
    </form>
  )
}
