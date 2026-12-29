import type { Schemas } from '../api/client'
import { formatDay } from './dates'

type Notification = Schemas['NotificationResponse']

type Payload = {
  actor?: { id?: number; displayName?: string }
  direction?: string
  endedByRole?: string
  sessionId?: number
  title?: string
  date?: string
  from?: string
  to?: string
  status?: string
  count?: number
}

/** A sentence and a link for each notification type (SPEC §4.11). */
export function describe(notification: Notification, viewerId: number): { text: string; href: string } {
  const p = (notification.payload ?? {}) as Payload
  const who = p.actor?.displayName ?? 'Someone'
  const title = p.title ? `“${p.title}”` : 'a session'
  const session = p.sessionId ? `/sessions/${p.sessionId}` : `/athletes/${viewerId}/schedule`
  switch (notification.type) {
    case 'INVITE_RECEIVED':
      return {
        text: `${who} invited you to be ${p.direction === 'COACH_TO_CLIENT' ? 'their client' : 'their coach'}`,
        href: '/invites',
      }
    case 'INVITE_ACCEPTED':
      return {
        text: `${who} accepted your invite`,
        href: p.direction === 'COACH_TO_CLIENT' ? '/clients' : `/athletes/${viewerId}/schedule`,
      }
    case 'INVITE_DECLINED':
      return { text: `${who} declined your invite`, href: '/invites' }
    case 'RELATIONSHIP_ENDED':
      return {
        text: p.endedByRole === 'COACH' ? `${who} stopped coaching you` : `${who} ended your coaching relationship`,
        href: p.endedByRole === 'COACH' ? `/athletes/${viewerId}/schedule` : '/clients',
      }
    case 'SESSION_ADDED':
      return { text: `${who} added ${title}${p.date ? ` on ${formatDay(p.date)}` : ''}`, href: session }
    case 'SESSION_MOVED':
      return {
        text: `${who} moved ${title}${p.from && p.to ? ` from ${formatDay(p.from)} to ${formatDay(p.to)}` : ''}`,
        href: session,
      }
    case 'SESSION_COMPLETED':
      return {
        text: `${who} logged ${title}${p.status === 'PARTIAL' ? ' (partly done)' : ''}`,
        href: session,
      }
    case 'SESSIONS_REMOVED': {
      const count = p.count ?? 0
      return {
        text: `${count} upcoming session${count === 1 ? '' : 's'} from ${who} ${count === 1 ? 'was' : 'were'} removed`,
        href: `/athletes/${viewerId}/schedule`,
      }
    }
    default:
      return { text: 'Something happened', href: '/' }
  }
}
