import { describe, expect, it } from 'vitest'
import { climbLabel, formatGrade, scaleOf } from './climbing'

describe('climbing helpers', () => {
  it('maps disciplines to grade scales', () => {
    expect(scaleOf('BOARD')).toBe('BOULDER')
    expect(scaleOf('TOP_ROPE')).toBe('ROUTE')
  })

  it('shows the grade as entered with the preferred equivalent', () => {
    expect(formatGrade({ label: '7A', display: 'V6' })).toBe('7A (V6)')
    expect(formatGrade({ label: 'V6' })).toBe('V6')
    expect(formatGrade(undefined)).toBe('—')
    expect(climbLabel({ name: 'The Roof', grade: { label: '7A', display: 'V6' } })).toBe('The Roof · 7A (V6)')
    expect(climbLabel({ grade: { label: '6c+' } })).toBe('6c+')
  })
})
