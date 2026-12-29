import { humanize } from '../../lib/format'
import type { DoseForm } from '../../lib/dose'
import { GRIP_TYPES, LOAD_TYPES } from '../../lib/sets'

/** The dose inputs as table cells, labelled for screen readers with {@code label}. */
export function DoseCells({ value, onChange, label }: { value: DoseForm; onChange(next: DoseForm): void; label: string }) {
  const set = (change: Partial<DoseForm>) => onChange({ ...value, ...change })
  return (
    <>
      <td>
        <input aria-label={`${label} reps`} inputMode="numeric" value={value.reps} onChange={(e) => set({ reps: e.target.value })} />
      </td>
      <td>
        <select aria-label={`${label} load type`} value={value.loadType} onChange={(e) => set({ loadType: e.target.value as DoseForm['loadType'] })}>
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
          value={value.loadValue}
          disabled={!value.loadType || value.loadType === 'BODYWEIGHT'}
          onChange={(e) => set({ loadValue: e.target.value })}
        />
      </td>
      <td>
        <input aria-label={`${label} seconds`} inputMode="numeric" value={value.durationSeconds} onChange={(e) => set({ durationSeconds: e.target.value })} />
      </td>
      <td>
        <input aria-label={`${label} edge`} inputMode="numeric" value={value.edgeMm} onChange={(e) => set({ edgeMm: e.target.value })} />
      </td>
      <td>
        <select aria-label={`${label} grip`} value={value.gripType} onChange={(e) => set({ gripType: e.target.value })}>
          <option value="">—</option>
          {GRIP_TYPES.map((g) => (
            <option key={g} value={g}>
              {humanize(g)}
            </option>
          ))}
        </select>
      </td>
      <td>
        <input aria-label={`${label} target RPE`} inputMode="decimal" value={value.targetRpe} onChange={(e) => set({ targetRpe: e.target.value })} />
      </td>
    </>
  )
}
