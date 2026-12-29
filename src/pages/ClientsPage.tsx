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

  return (
    <section>
      <h1>Clients</h1>
      {clients.isError && <p className="error">{errorMessage(clients.error)}</p>}
      {clients.isSuccess && active.length === 0 && (
        <p className="muted">
          You have no active clients. <Link to="/invites">Invite someone</Link>.
        </p>
      )}
      {active.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Since</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {active.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link to={`/clients/${r.user?.id}`}>{r.user?.displayName}</Link>
                </td>
                <td>{formatDate(r.startedAt?.slice(0, 10))}</td>
                <td className="row">
                  <Link to={`/athletes/${r.user?.id}/schedule`}>Schedule</Link>
                  <Link to={`/athletes/${r.user?.id}/plans`}>Plans</Link>
                  <Link to={`/athletes/${r.user?.id}/log`}>Log</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
