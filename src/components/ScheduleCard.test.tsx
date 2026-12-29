import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Schemas } from '../api/client'
import { ApiError } from '../api/client'
import { ScheduleCard } from './ScheduleCard'

const TODAY = '2026-11-13'

const coachSession: Schemas['ScheduleEntry'] = {
  id: 7,
  sessionId: 70,
  planId: 1,
  detailLevel: 'FULL',
  weekStart: '2026-11-11',
  weekEnd: '2026-11-17',
  date: '2026-11-14',
  status: 'SCHEDULED',
  sessionType: 'HANGBOARD',
  intensity: 8,
  estimatedDurationMin: 60,
  locked: false,
  title: 'Max hangs',
  author: { id: 2, displayName: 'Alex' },
  originalDate: '2026-11-14',
}

function renderCard(entry: Schemas['ScheduleEntry'], viewer: { id: number; athlete: boolean }, handlers = {}) {
  const props = { onMove: vi.fn().mockResolvedValue(undefined), onSkip: vi.fn().mockResolvedValue(undefined), ...handlers }
  render(
    <MemoryRouter>
      <ScheduleCard entry={entry} viewerIsAthlete={viewer.athlete} viewerId={viewer.id} today={TODAY} {...props} />
    </MemoryRouter>,
  )
  return props
}

describe('ScheduleCard', () => {
  afterEach(cleanup)

  it("shows another coach's session as a busy block with no actions", () => {
    renderCard(
      { ...coachSession, detailLevel: 'BUSY_BLOCK', title: undefined, author: undefined, originalDate: undefined },
      { id: 3, athlete: false },
    )
    expect(screen.getByText(/Busy/)).toBeTruthy()
    expect(screen.queryByText('Max hangs')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('lets the athlete move a session to a new date and time', async () => {
    const { onMove } = renderCard(coachSession, { id: 1, athlete: true })
    await userEvent.click(screen.getByRole('button', { name: 'Move' }))
    const date = screen.getByLabelText('Date')
    await userEvent.clear(date)
    await userEvent.type(date, '2026-11-15')
    await userEvent.type(screen.getByLabelText('Time'), '18:30')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onMove).toHaveBeenCalledWith(coachSession, '2026-11-15', '18:30')
  })

  it("limits the athlete's date picker to the session's plan week, but not the author's", async () => {
    renderCard(coachSession, { id: 1, athlete: true })
    await userEvent.click(screen.getByRole('button', { name: 'Move' }))
    const date = screen.getByLabelText('Date')
    expect(date.getAttribute('min')).toBe(TODAY)
    expect(date.getAttribute('max')).toBe('2026-11-17')
    cleanup()

    renderCard(coachSession, { id: 2, athlete: false })
    await userEvent.click(screen.getByRole('button', { name: 'Move' }))
    expect(screen.getByLabelText('Date').getAttribute('max')).toBeNull()
  })

  it("shows the API's reason when a move is refused", async () => {
    const refused = new ApiError(422, 'reschedule-outside-week', 'Sessions can only be moved within their week.')
    renderCard(coachSession, { id: 1, athlete: true }, { onMove: vi.fn().mockRejectedValue(refused) })
    await userEvent.click(screen.getByRole('button', { name: 'Move' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Sessions can only be moved within their week.')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('only offers skip to the athlete, and nothing once skipped', () => {
    renderCard(coachSession, { id: 2, athlete: false })
    expect(screen.getByRole('button', { name: 'Move' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull()
    cleanup()

    renderCard({ ...coachSession, status: 'SKIPPED' }, { id: 1, athlete: true })
    expect(screen.getByText('Skipped')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('does not offer moving a locked session but still allows skipping it', () => {
    renderCard({ ...coachSession, date: '2026-11-12', locked: true }, { id: 1, athlete: true })
    expect(screen.queryByRole('button', { name: 'Move' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy()
  })
})

describe('ScheduleCard logging', () => {
  afterEach(cleanup)

  it('offers the athlete a Log link for sessions up to today, carrying the session along', () => {
    renderCard({ ...coachSession, date: TODAY }, { id: 1, athlete: true })
    const href = screen.getByRole('link', { name: 'Log' }).getAttribute('href')!
    const params = new URLSearchParams(href.split('?')[1])
    expect(params.get('scheduled')).toBe('7')
    expect(params.get('date')).toBe(TODAY)
    expect(params.get('duration')).toBe('60')
  })

  it('does not offer logging for future sessions or to coaches', () => {
    renderCard(coachSession, { id: 1, athlete: true })
    expect(screen.queryByRole('link', { name: 'Log' })).toBeNull()
    cleanup()
    renderCard({ ...coachSession, date: TODAY }, { id: 2, athlete: false })
    expect(screen.queryByRole('link', { name: 'Log' })).toBeNull()
  })
})
