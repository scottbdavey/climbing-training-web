
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Schemas } from '../api/client'

const mocks = vi.hoisted(() => ({
    mutateAsync: vi.fn(),
    skipAsync: vi.fn(),
    invalidateQueries: vi.fn(),
    useQuery: vi.fn(),
    useMutation: vi.fn(),
    useParams: vi.fn(),
    useSearchParams: vi.fn(),
    useCurrentUser: vi.fn(),
    useAthlete: vi.fn(),
}))

vi.mock('@tanstack/react-query', () => ({
    useQuery: mocks.useQuery,
    useMutation: mocks.useMutation,
    useQueryClient: () => ({
        invalidateQueries: mocks.invalidateQueries,
    }),
}))

vi.mock('react-router', async (importOriginal) => {
    const actual = await importOriginal<typeof import('react-router')>()

    return {
        ...actual,
        useParams: mocks.useParams,
        useSearchParams: mocks.useSearchParams,
    }
})

vi.mock('../auth/useAuth', () => ({
    useCurrentUser: mocks.useCurrentUser,
}))

vi.mock('../components/useAthlete', () => ({
    useAthlete: mocks.useAthlete,
}))

import { SchedulePage } from './SchedulePage'

type Entry = Schemas['ScheduleEntry']

const session: Entry = {
    id: 7,
    sessionId: 70,
    planId: 1,
    detailLevel: 'FULL',
    weekStart: '2026-11-09',
    weekEnd: '2026-11-15',
    date: '2026-11-10',
    status: 'SCHEDULED',
    sessionType: 'HANGBOARD',
    intensity: 8,
    estimatedDurationMin: 60,
    scheduledTime: '18:30:00',
    locked: false,
    title: 'Max hangs',
    author: { id: 1, displayName: 'Alex' },
    version: 3,
}

const scheduleData = {
    sessions: [session],
    timezone: 'UTC',
}

function renderPage(entries: Entry[] = [session]) {
    mocks.useQuery.mockReturnValue({
        data: { ...scheduleData, sessions: entries },
        isError: false,
        isSuccess: true,
    })

    return render(
        <MemoryRouter initialEntries={['/athletes/1/schedule?week=2026-11-09']}>
            <SchedulePage />
        </MemoryRouter>,
    )
}

function pointerEvent(type: string, pointerId = 1, x = 100, y = 100) {
    const event = new Event(type, { bubbles: true })

    Object.defineProperties(event, {
        pointerId: { value: pointerId },
        clientX: { value: x },
        clientY: { value: y },
    })

    return event
}

function startDrag() {
    fireEvent.pointerDown(
        screen.getByRole('button', { name: 'Drag Max hangs to another day' }),
        { button: 0, pointerId: 1 },
    )
}

describe('SchedulePage drag and drop', () => {
    let elementFromPoint: ReturnType<typeof vi.fn>
    let mutationCall: number

    beforeEach(() => {
        vi.clearAllMocks()
        mutationCall = 0

        mocks.useParams.mockReturnValue({ athleteId: '1' })

        mocks.useSearchParams.mockReturnValue([
            new URLSearchParams('week=2026-11-09'),
            vi.fn(),
        ])

        mocks.useCurrentUser.mockReturnValue({ id: 1 })

        mocks.useAthlete.mockReturnValue({
            timezone: 'UTC',
            possessive: "Alex's",
            isSelf: true,
        })

        // SchedulePage calls useMutation twice: move first, skip second.
        // Return the same mocks on every render.
        mocks.useMutation.mockImplementation(() => {
            mutationCall += 1

            return {
                mutateAsync: mutationCall % 2 === 1
                    ? mocks.mutateAsync
                    : mocks.skipAsync,
                isError: false,
                error: null,
            }
        })

        mocks.mutateAsync.mockResolvedValue(undefined)
        mocks.skipAsync.mockResolvedValue(undefined)

        elementFromPoint = vi.fn().mockReturnValue(null)

        Object.defineProperty(document, 'elementFromPoint', {
            configurable: true,
            value: elementFromPoint,
        })
    })

    afterEach(() => {
        cleanup()
        vi.restoreAllMocks()
    })

    it('moves a session to another day with its ID and version', async () => {
        renderPage()

        const destination = document.querySelector(
            '[data-schedule-date="2026-11-12"]',
        )

        expect(destination).not.toBeNull()
        elementFromPoint.mockReturnValue(destination)

        startDrag()
        window.dispatchEvent(pointerEvent('pointerup'))

        await waitFor(() => {
            expect(mocks.mutateAsync).toHaveBeenCalledWith({
                id: 7,
                date: '2026-11-12',
                version: 3,
            })
        })
    })

    it('highlights the destination day while dragging over it', async () => {
        renderPage()

        const destination = document.querySelector(
            '[data-schedule-date="2026-11-12"]',
        )

        expect(destination).not.toBeNull()
        elementFromPoint.mockReturnValue(destination)

        startDrag()
        window.dispatchEvent(pointerEvent('pointermove'))

        await waitFor(() => {
            expect(
                document.querySelector('[data-schedule-date="2026-11-12"]')
                    ?.classList.contains('drop-target'),
            ).toBe(true)
        })
    })

    it('removes the destination highlight after dropping', async () => {
        renderPage()

        const destination = document.querySelector(
            '[data-schedule-date="2026-11-12"]',
        )

        expect(destination).not.toBeNull()
        elementFromPoint.mockReturnValue(destination)

        startDrag()
        window.dispatchEvent(pointerEvent('pointermove'))

        await waitFor(() => {
            expect(
                document.querySelector('[data-schedule-date="2026-11-12"]')
                    ?.classList.contains('drop-target'),
            ).toBe(true)
        })

        window.dispatchEvent(pointerEvent('pointerup'))

        await waitFor(() => {
            expect(
                document.querySelector('[data-schedule-date="2026-11-12"]')
                    ?.classList.contains('drop-target'),
            ).toBe(false)
        })
    })

    it('does not move a session when dropped on its existing day', () => {
        renderPage()

        const originalDay = document.querySelector(
            '[data-schedule-date="2026-11-10"]',
        )

        expect(originalDay).not.toBeNull()
        elementFromPoint.mockReturnValue(originalDay)

        startDrag()
        window.dispatchEvent(pointerEvent('pointerup'))

        expect(mocks.mutateAsync).not.toHaveBeenCalled()
    })

    it('does not move a session when dropped outside the calendar', () => {
        renderPage()

        elementFromPoint.mockReturnValue(null)

        startDrag()
        window.dispatchEvent(pointerEvent('pointerup'))

        expect(mocks.mutateAsync).not.toHaveBeenCalled()
    })

    it('does not move a session when the drag is cancelled', () => {
        renderPage()

        const destination = document.querySelector(
            '[data-schedule-date="2026-11-12"]',
        )

        expect(destination).not.toBeNull()
        elementFromPoint.mockReturnValue(destination)

        startDrag()
        window.dispatchEvent(pointerEvent('pointercancel'))

        expect(mocks.mutateAsync).not.toHaveBeenCalled()

        expect(
            document.querySelector('[data-schedule-date="2026-11-12"]')
                ?.classList.contains('drop-target'),
        ).toBe(false)
    })

    it('ignores pointer events from a different pointer', () => {
        renderPage()

        const destination = document.querySelector(
            '[data-schedule-date="2026-11-12"]',
        )

        expect(destination).not.toBeNull()
        elementFromPoint.mockReturnValue(destination)

        startDrag()
        window.dispatchEvent(pointerEvent('pointerup', 2))

        expect(mocks.mutateAsync).not.toHaveBeenCalled()
    })

    it('does not offer dragging for a locked session', () => {
        renderPage([{ ...session, locked: true }])

        expect(
            screen.queryByRole('button', { name: /Drag Max hangs/ }),
        ).toBeNull()
    })
})
