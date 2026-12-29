import { useState } from 'react'
import type { Schemas } from '../api/client'
import { errorMessage } from '../api/client'
import { formatDose, formatResolved } from '../lib/format'
import { emptyRow, LOAD_TYPES, requestFromRow, rowFromSet, type SetRow } from '../lib/sets'

type Props = {
  sets: Schemas['ActualSetResponse'][]
  /** The prescription's sets, when this exercise fulfils one, so rows can show what was planned. */
  prescribed?: Schemas['SetResponse'][]
  readOnly?: boolean
  onSave(sets: Schemas['ActualSetRequest'][]): Promise<void>
}

/** Logged sets as an editable table; nothing is sent until Save. */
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
    // A copy of the last set, but as an extra set: it doesn't fulfil a prescribed one.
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
      <table className="sets">
        <tbody>
          {sets.map((set) => (
            <tr key={set.id}>
              <td>{set.setNumber}</td>
              <td>{formatDose(set.performance)}</td>
              <td>{set.completed ? '' : `Not completed${set.failureNote ? `: ${set.failureNote}` : ''}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <div className="sets-editor">
      <table className="sets">
        <thead>
          <tr>
            <th>Set</th>
            <th>Reps</th>
            <th>Load</th>
            <th />
            <th>Secs</th>
            <th>Edge mm</th>
            <th>RPE</th>
            <th>Done</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const plan = row.prescriptionSetId != null ? planned.get(row.prescriptionSetId) : undefined
            const label = `Set ${i + 1}`
            return (
              <tr key={i}>
                <td>
                  {i + 1}
                  <div className="meta">{plan ? `Planned: ${formatDose(plan.dose)}${formatResolved(plan.resolved)}` : row.prescriptionSetId ? '' : 'Extra'}</div>
                </td>
                <td>
                  <input aria-label={`${label} reps`} inputMode="numeric" value={row.reps} onChange={(e) => update(i, { reps: e.target.value })} />
                </td>
                <td>
                  <select
                    aria-label={`${label} load type`}
                    value={row.loadType}
                    onChange={(e) => update(i, { loadType: e.target.value as SetRow['loadType'] })}
                  >
                    {LOAD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    aria-label={`${label} load`}
                    inputMode="decimal"
                    value={row.loadValue}
                    disabled={!row.loadType || row.loadType === 'BODYWEIGHT'}
                    onChange={(e) => update(i, { loadValue: e.target.value })}
                  />
                </td>
                <td>
                  <input aria-label={`${label} seconds`} inputMode="numeric" value={row.durationSeconds} onChange={(e) => update(i, { durationSeconds: e.target.value })} />
                </td>
                <td>
                  <input aria-label={`${label} edge`} inputMode="numeric" value={row.edgeMm} onChange={(e) => update(i, { edgeMm: e.target.value })} />
                </td>
                <td>
                  <input aria-label={`${label} RPE`} inputMode="decimal" value={row.rpe} onChange={(e) => update(i, { rpe: e.target.value })} />
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${label} completed`}
                    checked={row.completed}
                    onChange={(e) => update(i, { completed: e.target.checked })}
                  />
                </td>
                <td>
                  <button type="button" className="link" onClick={() => removeRow(i)} aria-label={`Remove ${label.toLowerCase()}`}>
                    ✕
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="row">
        <button type="button" onClick={addRow}>
          Add set
        </button>
        <button type="button" className="primary" onClick={() => void save()} disabled={!dirty || busy}>
          {dirty ? 'Save sets' : 'Saved'}
        </button>
        {error && (
          <span className="error" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  )
}
