import { describe, expect, it } from 'vitest'
import { doseForm, doseRequest } from './dose'
import { cleared } from './useAction'

describe('dose forms', () => {
  it('round-trips a dose, keeping fields the form does not show', () => {
    const dose = { reps: 5, loadType: 'ADDED_KG' as const, loadValue: 20, edgeMm: 20, gripType: 'HALF_CRIMP' as const, targetRpe: 8, tempo: '3-1-1-0' }
    expect(doseRequest(doseForm(dose))).toEqual({
      reps: 5,
      loadType: 'ADDED_KG',
      loadValue: 20,
      durationSeconds: undefined,
      edgeMm: 20,
      gripType: 'HALF_CRIMP',
      targetRpe: 8,
      tempo: '3-1-1-0',
      timeUnderTensionSeconds: undefined,
    })
  })

  it('drops the load value for bodyweight and blank fields entirely', () => {
    const form = { ...doseForm(undefined), reps: '8', loadType: 'BODYWEIGHT' as const, loadValue: '10' }
    expect(doseRequest(form)).toMatchObject({ reps: 8, loadType: 'BODYWEIGHT', loadValue: undefined, gripType: undefined })
  })

  it('marks blank PATCH fields as explicit nulls', () => {
    expect(cleared('')).toBeNull()
    expect(cleared(undefined)).toBeNull()
    expect(cleared(5)).toBe(5)
  })
})
