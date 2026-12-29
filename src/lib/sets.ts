import type { Schemas } from '../api/client'

export type LoadType = NonNullable<Schemas['Performance']['loadType']>

export const LOAD_TYPES: { value: LoadType | ''; label: string }[] = [
  { value: '', label: '—' },
  { value: 'BODYWEIGHT', label: 'Bodyweight' },
  { value: 'ADDED_KG', label: '+ kg' },
  { value: 'ASSISTED_KG', label: '− kg assist' },
  { value: 'PERCENT_BODYWEIGHT', label: '% BW' },
  { value: 'PERCENT_MAX', label: '% max' },
  { value: 'RPE', label: 'RPE' },
]

export const GRIP_TYPES = ['HALF_CRIMP', 'FULL_CRIMP', 'OPEN_HAND', 'THREE_FINGER_DRAG', 'PINCH', 'SLOPER', 'MIXED'] as const

/** One editable row. Fields the editor doesn't show (tempo, grip…) ride along in {@code kept}. */
export type SetRow = {
  prescriptionSetId?: number
  reps: string
  loadType: LoadType | ''
  loadValue: string
  durationSeconds: string
  edgeMm: string
  rpe: string
  completed: boolean
  kept: Pick<Schemas['Performance'], 'tempo' | 'timeUnderTensionSeconds' | 'gripType'> & {
    restAfterSeconds?: number
    failureNote?: string
  }
}

const text = (value: number | undefined) => (value == null ? '' : String(value))
const number = (value: string) => (value.trim() === '' ? undefined : Number(value))

export function rowFromSet(set: Schemas['ActualSetResponse']): SetRow {
  const p = set.performance ?? {}
  return {
    prescriptionSetId: set.prescriptionSetId,
    reps: text(p.reps),
    loadType: p.loadType ?? '',
    loadValue: text(p.loadValue),
    durationSeconds: text(p.durationSeconds),
    edgeMm: text(p.edgeMm),
    rpe: text(p.rpe),
    completed: set.completed ?? true,
    kept: {
      tempo: p.tempo,
      timeUnderTensionSeconds: p.timeUnderTensionSeconds,
      gripType: p.gripType,
      restAfterSeconds: set.restAfterSeconds,
      failureNote: set.failureNote,
    },
  }
}

export function requestFromRow(row: SetRow): Schemas['ActualSetRequest'] {
  const loadType = row.loadType || undefined
  return {
    prescriptionSetId: row.prescriptionSetId,
    completed: row.completed,
    restAfterSeconds: row.kept.restAfterSeconds,
    failureNote: row.kept.failureNote,
    performance: {
      reps: number(row.reps),
      loadType,
      // The API rejects a value alongside BODYWEIGHT, and requires one for every other load type.
      loadValue: loadType && loadType !== 'BODYWEIGHT' ? number(row.loadValue) : undefined,
      durationSeconds: number(row.durationSeconds),
      edgeMm: number(row.edgeMm),
      rpe: number(row.rpe),
      tempo: row.kept.tempo,
      timeUnderTensionSeconds: row.kept.timeUnderTensionSeconds,
      gripType: row.kept.gripType,
    },
  }
}

export function emptyRow(): SetRow {
  return { reps: '', loadType: '', loadValue: '', durationSeconds: '', edgeMm: '', rpe: '', completed: true, kept: {} }
}

/** Seeds logged sets from a prescription, so the athlete only edits what differed. */
export function setsFromPrescription(prescription: Schemas['PrescriptionResponse']): Schemas['ActualSetRequest'][] {
  return (prescription.prescribedSets ?? []).map((set) => {
    const { targetRpe: _target, ...dose } = set.dose ?? {}
    // A percentage load is logged as the kilograms it resolved to, which is what was actually done.
    const resolved = set.resolved?.valueKg != null ? set.resolved : undefined
    return {
      prescriptionSetId: set.id,
      restAfterSeconds: set.restAfterSeconds,
      completed: true,
      performance: resolved ? { ...dose, loadType: resolved.loadType, loadValue: resolved.valueKg } : dose,
    }
  })
}
