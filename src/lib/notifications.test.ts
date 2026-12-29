import { describe as group, expect, it } from 'vitest'
import { describe } from './notifications'

const actor = { id: 2, displayName: 'Alex' }

group('notification text', () => {
  it('describes schedule changes with a link to the session', () => {
    expect(
      describe({ type: 'SESSION_MOVED', payload: { actor, sessionId: 9, title: 'Max hangs', from: '2026-11-17', to: '2026-11-19' } }, 1),
    ).toEqual({ text: 'Alex moved “Max hangs” from Tue 17 Nov to Thu 19 Nov', href: '/sessions/9' })
    expect(describe({ type: 'SESSION_COMPLETED', payload: { actor, sessionId: 9, title: 'Max hangs', status: 'PARTIAL' } }, 1).text).toBe(
      'Alex logged “Max hangs” (partly done)',
    )
  })

  it('describes invites from the recipient side', () => {
    expect(describe({ type: 'INVITE_RECEIVED', payload: { actor, direction: 'COACH_TO_CLIENT' } }, 1)).toEqual({
      text: 'Alex invited you to be their client',
      href: '/invites',
    })
    expect(describe({ type: 'INVITE_ACCEPTED', payload: { actor, direction: 'COACH_TO_CLIENT' } }, 1).href).toBe('/clients')
  })

  it('pluralises removed sessions and copes with missing payloads', () => {
    expect(describe({ type: 'SESSIONS_REMOVED', payload: { actor, count: 1 } }, 1).text).toBe('1 upcoming session from Alex was removed')
    expect(describe({ type: 'SESSIONS_REMOVED', payload: { actor, count: 3 } }, 1).text).toBe('3 upcoming sessions from Alex were removed')
    expect(describe({ type: 'SESSION_ADDED' }, 1)).toEqual({ text: 'Someone added a session', href: '/athletes/1/schedule' })
  })
})
