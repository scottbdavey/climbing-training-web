import type { Schemas } from '../api/client'
import type { LoadType } from './sets'

/** Form-friendly dose: every field a string so inputs can be blank. */
export type DoseForm = {
  reps: string
  loadType: LoadType | ''
  loadValue: string
  durationSeconds: string
  edgeMm: string
  gripType: string
  targetRpe: string
  /** Fields the form doesn't show, carried through unchanged. */
  kept: Pick<Schemas['Dose'], 'tempo' | 'timeUnderTensionSeconds'>
}

const text = (value: number | undefined) => (value == null ? '' : String(value))
const number = (value: string) => (value.trim() === '' ? undefined : Number(value))

export function doseForm(dose: Schemas['Dose'] | undefined): DoseForm {
  const d = dose ?? {}
  return {
    reps: text(d.reps),
    loadType: d.loadType ?? '',
    loadValue: text(d.loadValue),
    durationSeconds: text(d.durationSeconds),
    edgeMm: text(d.edgeMm),
    gripType: d.gripType ?? '',
    targetRpe: text(d.targetRpe),
    kept: { tempo: d.tempo, timeUnderTensionSeconds: d.timeUnderTensionSeconds },
  }
}

export function doseRequest(form: DoseForm): Schemas['DoseRequest'] {
  const loadType = form.loadType || undefined
  return {
    reps: number(form.reps),
    loadType,
    loadValue: loadType && loadType !== 'BODYWEIGHT' ? number(form.loadValue) : undefined,
    durationSeconds: number(form.durationSeconds),
    edgeMm: number(form.edgeMm),
    gripType: (form.gripType || undefined) as Schemas['DoseRequest']['gripType'],
    targetRpe: number(form.targetRpe),
    tempo: form.kept.tempo,
    timeUnderTensionSeconds: form.kept.timeUnderTensionSeconds,
  }
}

export const DOSE_HEADERS = ['Reps', 'Load', '', 'Secs', 'Edge mm', 'Grip', 'Target RPE']
