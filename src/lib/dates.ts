// Calendar dates travel as ISO strings ("2026-11-13") in the athlete's timezone (SPEC §7.1).
// Arithmetic is done in UTC so the browser's own timezone can never shift a date.

const DAY_MS = 86_400_000

function toUtc(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number): string {
  return toIso(new Date(toUtc(iso).getTime() + days * DAY_MS))
}

/** The Monday on or before {@code iso}. */
export function startOfWeek(iso: string): string {
  const weekday = (toUtc(iso).getUTCDay() + 6) % 7
  return addDays(iso, -weekday)
}

/** Today's date in {@code timeZone}, e.g. the athlete's zone rather than the browser's. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

/** "Mon 17 Nov" */
export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    toUtc(iso),
  )
}

/** "17 Nov 2026" */
export function formatDate(iso: string | undefined): string {
  if (!iso) {
    return '—'
  }
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    toUtc(iso),
  )
}

/** "18:30:00" → "18:30" */
export function formatTime(time: string | undefined): string | undefined {
  return time?.slice(0, 5)
}

const WALL_CLOCK = new Map<string, Intl.DateTimeFormat>()

/** {@code timeZone}'s offset from UTC at {@code instant}, in milliseconds. */
function offsetMs(timeZone: string, instant: number): number {
  let format = WALL_CLOCK.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    WALL_CLOCK.set(timeZone, format)
  }
  const parts = Object.fromEntries(format.formatToParts(new Date(instant)).map((p) => [p.type, p.value]))
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second)
  return wall - Math.floor(instant / 1000) * 1000
}

/**
 * The instant at which it is {@code date} {@code time} ("18:30") on the wall clock in {@code timeZone}.
 * The second pass corrects for an offset change (daylight saving) between the guess and the answer.
 */
export function zonedToInstant(date: string, time: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  const guess = wall - offsetMs(timeZone, wall)
  return new Date(wall - offsetMs(timeZone, guess))
}

/** "18:30" for an instant, on the wall clock in {@code timeZone}. */
export function timeIn(instant: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    typeof instant === 'string' ? new Date(instant) : instant,
  )
}
