import { useState } from 'react'
import type { Schemas } from '../api/client'
import { errorMessage } from '../api/client'
import { formatDose, formatResolved } from '../lib/format'
import { emptyRow, GRIP_TYPES, LOAD_TYPES, requestFromRow, rowFromSet, type SetRow } from '../lib/sets'
import { humanize } from '../lib/format'

type Props = {
  sets: Schemas['ActualSetResponse'][]
  /** The prescription's sets, when this exercise fulfils one, so rows can show what was planned. */
  prescribed?: Schemas['SetResponse'][]
  readOnly?: boolean
  onSave(sets: Schemas['ActualSetRequest'][]): Promise<void>
}

/** Logged sets as individual, mobile-friendly cards; nothing is sent until Save. */
export function SetsEditor({ sets, prescribed, readOnly, onSave }: Props) {
  const [rows, setRows] = useState<SetRow[]>(() => sets.map(rowFromSet))
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const planned = new Map((prescribed ?? []).map((s) => [s.id, s]))

  function update(index: number, change: Partial<SetRow>) {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)))
    setDirty(true)
  }

  function addRow() {
    const last = rows.at(-1)
    setRows([...rows, last ? { ...last, prescriptionSetId: undefined, completed: true } : emptyRow()])
    setDirty(true)
  }

  function removeRow(index: number) {
    setRows(rows.filter((_, i) => i !== index))
    setDirty(true)
  }

  async function save() {
    setBusy(true)
    setError(null)
    try {
      await onSave(rows.map(requestFromRow))
      setDirty(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (readOnly) {
    return (
      <div className="logged-set-list">
        {sets.map((set) => (
          <div className="logged-set" key={set.id}>
            <strong>Set {set.setNumber}</strong>
            <span>{formatDose(set.performance)}</span>
            {!set.completed && <span className="error">{set.failureNote ? `Not completed: ${set.failureNote}` : 'Not completed'}</span>}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="sets-editor">
      <div className="set-card-list">
        {rows.map((row, i) => {
          const plan = row.prescriptionSetId != null ? planned.get(row.prescriptionSetId) : undefined
          const label = `Set ${i + 1}`
          return (
            <article className={`actual-set-card ${row.completed ? '' : 'not-completed'}`} key={i}>
              <div className="actual-set-card-head">
                <div>
                  <strong>{label}</strong>
                  {plan && <span className="set-planned-dose">Planned: {formatDose(plan.dose)}{formatResolved(plan.resolved)}</span>}
                  {!plan && !row.prescriptionSetId && <span className="set-planned-dose">Extra set</span>}
                </div>
                <label className="set-completed-toggle">
                  <input type="checkbox" aria-label={`${label} completed`} checked={row.completed} onChange={(e) => update(i, { completed: e.target.checked })} />
                  Completed
                </label>
                <button type="button" className="link danger-text" onClick={() => removeRow(i)} aria-label={`Remove ${label.toLowerCase()}`}>Remove</button>
              </div>
              <div className="actual-set-fields">
                <label>
                  Reps
                  <input aria-label={`${label} reps`} inputMode="numeric" value={row.reps} onChange={(e) => update(i, { reps: e.target.value })} />
                </label>
                <label>
                  Duration (sec)
                  <input aria-label={`${label} seconds`} inputMode="numeric" value={row.durationSeconds} onChange={(e) => update(i, { durationSeconds: e.target.value })} />
                </label>
                <label>
                  Load
                  <select aria-label={`${label} load type`} value={row.loadType} onChange={(e) => update(i, { loadType: e.target.value as SetRow['loadType'] })}>
                    {LOAD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </label>
                <label>
                  Load value (kg / %)
                  <input aria-label={`${label} load`} inputMode="decimal" value={row.loadValue} disabled={!row.loadType || row.loadType === 'BODYWEIGHT'} onChange={(e) => update(i, { loadValue: e.target.value })} />
                </label>
                <label>
                  Edge (mm)
                  <input aria-label={`${label} edge`} inputMode="numeric" value={row.edgeMm} onChange={(e) => update(i, { edgeMm: e.target.value })} />
                </label>
                <label>
                  Grip
                  <select aria-label={`${label} grip`} value={row.kept.gripType ?? ''} onChange={(e) => update(i, { kept: { ...row.kept, gripType: (e.target.value || undefined) as SetRow['kept']['gripType'] } })}>
                    <option value="">Not specified</option>
                    {GRIP_TYPES.map((grip) => <option key={grip} value={grip}>{humanize(grip)}</option>)}
                  </select>
                </label>
                <label>
                  RPE
                  <input aria-label={`${label} RPE`} inputMode="decimal" value={row.rpe} onChange={(e) => update(i, { rpe: e.target.value })} />
                </label>
              </div>
            </article>
          )
        })}
      </div>
      <div className="row set-editor-actions">
        <button type="button" onClick={addRow}>Add set</button>
        <button type="button" className="primary" onClick={() => void save()} disabled={!dirty || busy}>
          {busy ? 'Saving…' : dirty ? 'Save sets' : 'Saved'}
        </button>
        {error && <span className="error" role="alert">{error}</span>}
      </div>
    </div>
  )
}
