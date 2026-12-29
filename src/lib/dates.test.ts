import { describe, expect, it } from 'vitest'
import { addDays, formatDay, startOfWeek, timeIn, todayIn, weekDays, zonedToInstant } from './dates'

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('starts weeks on Monday', () => {
    expect(startOfWeek('2026-11-13')).toBe('2026-11-09') // Friday
    expect(startOfWeek('2026-11-09')).toBe('2026-11-09') // Monday
    expect(startOfWeek('2026-11-15')).toBe('2026-11-09') // Sunday
  })

  it('is not shifted by daylight saving changes', () => {
    // Europe/London leaves BST on 25 Oct 2026; a naive local-time add would land on the wrong day.
    expect(weekDays('2026-10-19')).toEqual([
      '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25',
    ])
  })

  it("uses the athlete's timezone for today", () => {
    const instant = new Date('2026-11-13T23:30:00Z')
    expect(todayIn('Europe/London', instant)).toBe('2026-11-13')
    expect(todayIn('Australia/Sydney', instant)).toBe('2026-11-14')
    expect(todayIn('America/Los_Angeles', instant)).toBe('2026-11-13')
  })

  it('formats days without timezone drift', () => {
    expect(formatDay('2026-11-16')).toBe('Mon 16 Nov')
  })
})

describe('zoned times', () => {
  it('converts a wall-clock time in a zone to an instant', () => {
    expect(zonedToInstant('2026-01-10', '18:30', 'Europe/London').toISOString()).toBe('2026-01-10T18:30:00.000Z')
    expect(zonedToInstant('2026-07-10', '18:30', 'Europe/London').toISOString()).toBe('2026-07-10T17:30:00.000Z')
    expect(zonedToInstant('2026-07-10', '08:00', 'Australia/Sydney').toISOString()).toBe('2026-07-09T22:00:00.000Z')
  })

  it('handles the day the clocks change', () => {
    // London springs forward at 01:00 UTC on 29 March 2026: 09:00 that day is already BST.
    expect(zonedToInstant('2026-03-29', '09:00', 'Europe/London').toISOString()).toBe('2026-03-29T08:00:00.000Z')
  })

  it('formats instants on the zone wall clock', () => {
    expect(timeIn('2026-07-10T17:30:00Z', 'Europe/London')).toBe('18:30')
    expect(timeIn('2026-01-10T23:30:00Z', 'Australia/Sydney')).toBe('10:30')
  })
})
