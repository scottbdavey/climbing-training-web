import { useQuery } from '@tanstack/react-query'
import { NavLink } from 'react-router'
import { api, call } from '../api/client'

/** Unread count in the header, refreshed every minute. */
export function NotificationBell() {
  const badge = useQuery({
    queryKey: ['notifications', 'badge'],
    queryFn: () =>
      call(api.GET('/api/v1/me/notifications', { params: { query: { unreadOnly: true, size: 1 } } })),
    refetchInterval: 60_000,
  })
  const unread = badge.data?.unread ?? 0
  return (
    <NavLink to="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
      Notifications{unread > 0 && <span className="count">{unread}</span>}
    </NavLink>
  )
}
