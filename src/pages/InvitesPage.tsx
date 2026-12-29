import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, ApiError, call, errorMessage, type Schemas } from '../api/client'
import { formatDate } from '../lib/dates'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

type Direction = Schemas['CreateInvite']['direction']

/** Coaching invites: respond to incoming ones, send or revoke your own, or redeem a shared code. */
export function InvitesPage() {
  const incoming = useQuery({
    queryKey: ['invites', 'incoming'],
    queryFn: () => call(api.GET('/api/v1/invites', { params: { query: { direction: 'incoming', size: 50 } } })),
  })
  const outgoing = useQuery({
    queryKey: ['invites', 'outgoing'],
    queryFn: () => call(api.GET('/api/v1/invites', { params: { query: { direction: 'outgoing', size: 50 } } })),
  })
  const { run, error } = useAction()
  const pendingIn = incoming.data?.items?.filter((i) => i.status === 'PENDING') ?? []
  const act = (id: number, action: 'accept' | 'decline' | 'revoke') =>
    run(() => call(api.POST(`/api/v1/invites/{id}/${action}`, { params: { path: { id } } })))

  return (
    <section>
      <h1>Invites</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <h2>Waiting for you</h2>
      {incoming.isError && <p className="error">{errorMessage(incoming.error)}</p>}
      {incoming.isSuccess && pendingIn.length === 0 && <p className="muted">No pending invites.</p>}
      {pendingIn.map((invite) => (
        <div key={invite.id} className="card row">
          <span>
            <strong>{invite.inviter?.displayName}</strong>{' '}
            {invite.direction === 'COACH_TO_CLIENT' ? 'wants to coach you' : 'wants you to coach them'}
            <span className="muted"> · expires {formatDate(invite.expiresAt?.slice(0, 10))}</span>
          </span>
          <span className="spacer" />
          <button type="button" className="primary" onClick={() => void act(invite.id!, 'accept')}>
            Accept
          </button>
          <button type="button" onClick={() => void act(invite.id!, 'decline')}>
            Decline
          </button>
        </div>
      ))}

      <SendInvite />
      <RedeemCode />

      <h2>Sent</h2>
      {outgoing.isSuccess && outgoing.data.items?.length === 0 && <p className="muted">You haven't sent any invites.</p>}
      {(outgoing.data?.items?.length ?? 0) > 0 && (
        <table>
          <tbody>
            {outgoing.data!.items!.map((invite) => (
              <tr key={invite.id}>
                <td>{invite.inviteeEmail ?? 'Shareable code'}</td>
                <td>{invite.direction === 'COACH_TO_CLIENT' ? 'You coach them' : 'They coach you'}</td>
                <td>
                  <span className="badge">{humanize(invite.status)}</span>
                </td>
                <td>{formatDate(invite.createdAt?.slice(0, 10))}</td>
                <td>
                  {invite.status === 'PENDING' && (
                    <button type="button" className="link" onClick={() => void act(invite.id!, 'revoke')}>
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

function SendInvite() {
  const { run, error, busy } = useAction()
  const [email, setEmail] = useState('')
  const [direction, setDirection] = useState<Direction>('COACH_TO_CLIENT')
  const [code, setCode] = useState<string | null>(null)
  const [needsProfile, setNeedsProfile] = useState(false)

  async function send(event: FormEvent) {
    event.preventDefault()
    setCode(null)
    setNeedsProfile(false)
    const invite = await run(async () => {
      try {
        return await call(api.POST('/api/v1/invites', { body: { direction, email: email.trim() || undefined } }))
      } catch (e) {
        setNeedsProfile(e instanceof ApiError && e.type === 'coach-profile-required')
        throw e
      }
    })
    if (invite) {
      setEmail('')
      setCode(invite.code ?? null)
    }
  }

  return (
    <form className="card form-grid" onSubmit={send}>
      <h2 className="wide">Send an invite</h2>
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Leave blank for a shareable code" />
      </label>
      <label>
        Relationship
        <select aria-label="Relationship" value={direction} onChange={(e) => setDirection(e.target.value as Direction)}>
          <option value="COACH_TO_CLIENT">I'll coach them</option>
          <option value="CLIENT_TO_COACH">They'll coach me</option>
        </select>
      </label>
      {error && (
        <p className="error wide" role="alert">
          {error}
          {needsProfile && (
            <>
              {' '}
              <button
                type="button"
                className="link"
                onClick={() =>
                  void run(async () => {
                    await call(api.PUT('/api/v1/me/coach-profile', { body: { specialities: [] } }))
                    setNeedsProfile(false)
                  })
                }
              >
                Create a coach profile
              </button>
            </>
          )}
        </p>
      )}
      {code && (
        <p className="wide">
          Share this code (shown once): <code className="code">{code}</code>
        </p>
      )}
      <div className="row wide">
        <button type="submit" className="primary" disabled={busy}>
          {email.trim() ? 'Send invite' : 'Create code'}
        </button>
        <span className="muted">Invites need a verified email address and expire after 14 days.</span>
      </div>
    </form>
  )
}

function RedeemCode() {
  const { run, error, busy } = useAction()
  const [code, setCode] = useState('')
  const [done, setDone] = useState<string | null>(null)

  async function redeem(event: FormEvent) {
    event.preventDefault()
    const relationship = await run(() => call(api.POST('/api/v1/invites/redeem', { body: { code: code.trim() } })))
    if (relationship) {
      setCode('')
      setDone(`You're now connected with ${relationship.user?.displayName}.`)
    }
  }

  return (
    <form className="card row" onSubmit={redeem}>
      <label>
        Have a code?
        <input value={code} onChange={(e) => setCode(e.target.value)} required />
      </label>
      <button type="submit" disabled={busy}>
        Redeem
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
      {done && <span>{done}</span>}
    </form>
  )
}
