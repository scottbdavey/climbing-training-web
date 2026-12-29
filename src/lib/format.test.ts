import { describe, expect, it } from 'vitest'
import { formatDose, formatResolved, humanize } from './format'

describe('format', () => {
  it('humanizes enum values', () => {
    expect(humanize('LIMIT_BOULDERING')).toBe('Limit bouldering')
    expect(humanize(undefined)).toBe('')
  })

  it('describes a hangboard dose', () => {
    expect(
      formatDose({ reps: 5, loadType: 'ADDED_KG', loadValue: 10, edgeMm: 20, gripType: 'HALF_CRIMP', durationSeconds: 7 }),
    ).toBe('5 reps · +10 kg · 20 mm half crimp · 7 s')
  })

  it('handles empty and relative doses', () => {
    expect(formatDose(undefined)).toBe('—')
    expect(formatDose({})).toBe('—')
    expect(formatDose({ reps: 1, loadType: 'PERCENT_MAX', loadValue: 85 })).toBe('1 rep · 85% max')
  })

  it('shows resolved percentage loads or why not', () => {
    expect(formatResolved({ loadType: 'ADDED_KG', valueKg: 16 })).toBe(' ≈ +16 kg')
    expect(formatResolved({ loadType: 'ASSISTED_KG', valueKg: 8 })).toBe(' ≈ −8 kg')
    expect(formatResolved({ warning: 'no-matching-test' })).toBe(' (no matching test)')
    expect(formatResolved(undefined)).toBe('')
  })
})
