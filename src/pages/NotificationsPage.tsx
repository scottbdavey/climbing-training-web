import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { formatDate, timeIn, todayIn } from '../lib/dates'
import { describe } from '../lib/notifications'
import { useAction } from '../lib/useAction'

export function NotificationsPage() {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const { run, error } = useAction()
  const feed = useQuery({
    queryKey: ['notifications'],
    queryFn: () => call(api.GET('/api/v1/me/notifications', { params: { query: { size: 50 } } })),
  })
  const timeZone = user.timezone ?? 'UTC'

  async function open(id: number, href: string, unread: boolean) {
    if (unread) {
      await run(() => call(api.POST('/api/v1/me/notifications/{id}/read', { params: { path: { id } } })))
    }
    navigate(href)
  }

  return (
    <section>
      <div className="page-head">
        <h1>Notifications</h1>
        {(feed.data?.unread ?? 0) > 0 && (
          <button type="button" onClick={() => void run(() => call(api.POST('/api/v1/me/notifications/read-all')))}>
            Mark all read
          </button>
        )}
        <Link to="/invites">Invites</Link>
      </div>
      {feed.isError && <p className="error">{errorMessage(feed.error)}</p>}
      {error && <p className="error">{error}</p>}
      {feed.isSuccess && feed.data.items?.length === 0 && <p className="muted">Nothing yet.</p>}
      <ul className="feed">
        {feed.data?.items?.map((n) => {
          const { text, href } = describe(n, user.id!)
          const unread = !n.readAt
          return (
            <li key={n.id} className={unread ? 'unread' : ''}>
              <button type="button" className="link" onClick={() => void open(n.id!, href, unread)}>
                {text}
              </button>
              <span className="muted">
                {n.createdAt && `${formatDate(todayIn(timeZone, new Date(n.createdAt)))} ${timeIn(n.createdAt, timeZone)}`}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
