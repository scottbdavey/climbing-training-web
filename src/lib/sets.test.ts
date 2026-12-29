import { describe, expect, it } from 'vitest'
import { requestFromRow, rowFromSet, setsFromPrescription } from './sets'

describe('sets', () => {
  it('round-trips a logged set, keeping fields the editor does not show', () => {
    const row = rowFromSet({
      id: 1,
      setNumber: 1,
      prescriptionSetId: 9,
      performance: { reps: 1, loadType: 'ADDED_KG', loadValue: 12.5, durationSeconds: 10, edgeMm: 20, gripType: 'HALF_CRIMP', tempo: '3-1-1-0' },
      restAfterSeconds: 180,
      completed: false,
      failureNote: 'Slipped',
    })
    expect(requestFromRow(row)).toEqual({
      prescriptionSetId: 9,
      completed: false,
      restAfterSeconds: 180,
      failureNote: 'Slipped',
      performance: {
        reps: 1,
        loadType: 'ADDED_KG',
        loadValue: 12.5,
        durationSeconds: 10,
        edgeMm: 20,
        rpe: undefined,
        tempo: '3-1-1-0',
        timeUnderTensionSeconds: undefined,
        gripType: 'HALF_CRIMP',
      },
    })
  })

  it('never sends a load value with bodyweight or no load type', () => {
    const row = rowFromSet({ id: 1, setNumber: 1, performance: { reps: 5 }, completed: true })
    expect(requestFromRow({ ...row, loadType: 'BODYWEIGHT', loadValue: '10' }).performance.loadValue).toBeUndefined()
    expect(requestFromRow({ ...row, loadType: '', loadValue: '10' }).performance.loadValue).toBeUndefined()
    expect(requestFromRow({ ...row, reps: ' ' }).performance.reps).toBeUndefined()
  })

  it('logs a resolved percentage load as kilograms', () => {
    const [set] = setsFromPrescription({
      id: 3,
      prescribedSets: [
        { id: 31, setNumber: 1, dose: { reps: 1, loadType: 'PERCENT_MAX', loadValue: 80 }, resolved: { loadType: 'ADDED_KG', valueKg: 16 } },
      ],
    })
    expect(set.performance).toEqual({ reps: 1, loadType: 'ADDED_KG', loadValue: 16 })
  })

  it('seeds logged sets from a prescription without its target RPE', () => {
    expect(
      setsFromPrescription({
        id: 3,
        prescribedSets: [{ id: 30, setNumber: 1, dose: { reps: 1, loadType: 'BODYWEIGHT', targetRpe: 8 }, restAfterSeconds: 120 }],
      }),
    ).toEqual([{ prescriptionSetId: 30, restAfterSeconds: 120, completed: true, performance: { reps: 1, loadType: 'BODYWEIGHT' } }])
  })
})
