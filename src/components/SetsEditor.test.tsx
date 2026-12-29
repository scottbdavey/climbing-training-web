import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Schemas } from '../api/client'
import { SetsEditor } from './SetsEditor'

const logged: Schemas['ActualSetResponse'][] = [
  { id: 1, setNumber: 1, prescriptionSetId: 10, performance: { reps: 1, loadType: 'ADDED_KG', loadValue: 10 }, completed: true },
]
const prescribed: Schemas['SetResponse'][] = [{ id: 10, setNumber: 1, dose: { reps: 1, loadType: 'ADDED_KG', loadValue: 12 } }]

describe('SetsEditor', () => {
  afterEach(cleanup)

  it('shows what was planned and saves edits', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<SetsEditor sets={logged} prescribed={prescribed} onSave={onSave} />)
    expect(screen.getByText('Planned: 1 rep · +12 kg')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Saved' }).hasAttribute('disabled')).toBe(true)

    const load = screen.getByLabelText('Set 1 load')
    await userEvent.clear(load)
    await userEvent.type(load, '11')
    await userEvent.click(screen.getByLabelText('Set 1 completed'))
    await userEvent.click(screen.getByRole('button', { name: 'Save sets' }))

    const [sets] = onSave.mock.calls[0]
    expect(sets).toHaveLength(1)
    expect(sets[0]).toMatchObject({ prescriptionSetId: 10, completed: false, performance: { loadValue: 11 } })
    expect(await screen.findByRole('button', { name: 'Saved' })).toBeTruthy()
  })

  it('adds extra sets that fulfil nothing, and removes sets', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<SetsEditor sets={logged} prescribed={prescribed} onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Add set' }))
    expect(screen.getByText('Extra')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Remove set 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save sets' }))
    const [sets] = onSave.mock.calls[0]
    expect(sets).toEqual([expect.objectContaining({ prescriptionSetId: undefined })])
  })

  it('shows the reason when saving fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Prescribed set 10 is matched more than once.'))
    render(<SetsEditor sets={logged} onSave={onSave} />)
    await userEvent.type(screen.getByLabelText('Set 1 reps'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Save sets' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Prescribed set 10 is matched more than once.')
  })

  it('is a plain table when read-only', () => {
    render(<SetsEditor sets={[{ ...logged[0], completed: false, failureNote: 'Pumped' }]} readOnly onSave={vi.fn()} />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText('Not completed: Pumped')).toBeTruthy()
  })
})
