import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { formatDate } from '../lib/dates'

export function ClientsPage() {
  const clients = useQuery({
    queryKey: ['clients'],
    queryFn: () => call(api.GET('/api/v1/me/clients', { params: { query: { page: 0, size: 100 } } })),
  })
  const active = clients.data?.items?.filter((r) => r.status === 'ACTIVE') ?? []
  const invites = useQuery({
    queryKey: ['invites', 'outgoing'],
    queryFn: () => call(api.GET('/api/v1/invites', { params: { query: { direction: 'outgoing', size: 50 } } })),
  })
  const pending = invites.data?.items?.filter((invite) => invite.status === 'PENDING') ?? []

  return (
    <section className="coach-dashboard">
      <header className="coach-hero">
        <div>
          <p className="eyebrow">COACHING SPACE</p>
          <h1>Your athletes</h1>
          <p className="coach-intro">Manage your coaching relationships, keep an eye on each athlete's training and build their next block.</p>
        </div>
        <Link className="button primary coach-invite" to="/invites">＋ Invite an athlete</Link>
      </header>

      {clients.isError && <p className="error" role="alert">{errorMessage(clients.error)}</p>}

      <div className="coach-stats">
        <article className="coach-stat">
          <span>Active athletes</span>
          <strong>{clients.isSuccess ? active.length : '—'}</strong>
          <small>Connected and coaching</small>
        </article>
        <article className="coach-stat">
          <span>Pending invites</span>
          <strong>{invites.isSuccess ? pending.length : '—'}</strong>
          <small>Waiting to be accepted</small>
        </article>
        <article className="coach-stat coach-stat-accent">
          <span>Coaching workspace</span>
          <strong>{active.length ? 'In motion' : 'Ready when you are'}</strong>
          <small>{active.length ? 'Your athletes are one click away' : 'Invite your first athlete to get started'}</small>
        </article>
      </div>

      <div className="coach-section-head">
        <div>
          <p className="eyebrow">YOUR PEOPLE</p>
          <h2>Client roster</h2>
        </div>
        <span className="muted">{active.length} {active.length === 1 ? 'athlete' : 'athletes'}</span>
      </div>

      {clients.isSuccess && active.length === 0 && (
        <div className="coach-empty card">
          <div className="coach-empty-mark" aria-hidden="true">＋</div>
          <div>
            <h3>Your coaching roster starts here</h3>
            <p className="muted">Invite an athlete to connect. Once they accept, you can view their schedule, training plans and log, and create a plan for them.</p>
            <Link className="button primary" to="/invites">Send your first invite</Link>
          </div>
        </div>
      )}

      {active.length > 0 && (
        <div className="coach-client-grid">
          {active.map((r) => (
            <article className="coach-client-card" key={r.id}>
              <div className="coach-client-top">
                <div className="coach-avatar" aria-hidden="true">{(r.user?.displayName ?? '?').trim().charAt(0).toUpperCase()}</div>
                <div className="coach-client-name">
                  <h3>{r.user?.displayName ?? 'Athlete'}</h3>
                  <span className="badge coach-active-badge">Active client</span>
                </div>
              </div>
              <p className="muted coach-client-since">Coaching since {formatDate(r.startedAt?.slice(0, 10))}</p>
              <Link className="coach-profile-link" to={`/clients/${r.user?.id}`}>View athlete profile <span aria-hidden="true">→</span></Link>
              <div className="coach-client-actions">
                <Link to={`/athletes/${r.user?.id}/schedule`}>Schedule</Link>
                <Link to={`/athletes/${r.user?.id}/plans`}>Training plans</Link>
                <Link to={`/athletes/${r.user?.id}/log`}>Training log</Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <footer className="coach-footer">
        <span>Need to manage invitations or connect with another coach?</span>
        <Link to="/invites">Open invitations →</Link>
      </footer>
    </section>
  )
}
