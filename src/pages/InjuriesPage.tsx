import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, call, type Schemas } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { session } from '../auth/session'
import { formatDate, todayIn } from '../lib/dates'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

type Injury = Schemas['InjuryResponse']
type BodyArea = Schemas['CreateInjury']['bodyArea']
type Side = Schemas['CreateInjury']['side']
type Visibility = NonNullable<Schemas['CreateInjury']['visibility']>

const BODY_AREAS: BodyArea[] = ['FINGER_A2', 'FINGER_A4', 'FINGER_OTHER', 'WRIST', 'ELBOW', 'SHOULDER', 'NECK', 'BACK', 'KNEE', 'ANKLE', 'HIP', 'OTHER']
const SIDES: Side[] = ['LEFT', 'RIGHT', 'BOTH', 'NA']

/**
 * The athlete's injuries (SPEC §4.10). Health data: stored only after explicit consent, and each injury can
 * be shown to all coaches or just chosen ones. Active injuries keep unsafe exercises out of substitutions.
 */
export function InjuriesPage() {
  const user = useCurrentUser()
  const injuries = useQuery({ queryKey: ['injuries'], queryFn: () => call(api.GET('/api/v1/me/injuries')) })
  const coaches = useQuery({
    queryKey: ['my-coaches'],
    queryFn: () => call(api.GET('/api/v1/me/coaches', { params: { query: { size: 100 } } })),
  })
  const activeCoaches = (coaches.data?.items ?? []).filter((r) => r.status === 'ACTIVE').map((r) => r.user!)

  return (
    <section>
      <div className="page-head">
        <h1>Injuries</h1>
        <Link to="/profile">Profile</Link>
        <Link to="/kit">Gyms and equipment</Link>
      </div>
      {injuries.isSuccess && injuries.data.length === 0 && <p className="muted">No injuries recorded.</p>}
      {injuries.data?.map((injury) => (
        <InjuryCard key={`${injury.id}-${injury.visibility}-${injury.sharedWith?.length}`} injury={injury} coaches={activeCoaches} />
      ))}
      <NewInjury coaches={activeCoaches} needsConsent={!user.healthDataConsent} timeZone={user.timezone ?? 'UTC'} />
    </section>
  )
}

function InjuryCard({ injury, coaches }: { injury: Injury; coaches: Schemas['UserSummary'][] }) {
  const { run, error } = useAction()
  const id = injury.id!
  const status = (s: Schemas['InjuryResponse']['status']) =>
    run(() => call(api.PATCH('/api/v1/me/injuries/{id}', { params: { path: { id } }, body: { status: s } })))

  return (
    <div className="card">
      <div className="row">
        <h3>
          {humanize(injury.bodyArea)}
          {injury.side !== 'NA' && ` (${humanize(injury.side).toLowerCase()})`}
        </h3>
        <span className="badge">{humanize(injury.status)}</span>
        <span className="muted">
          Severity {injury.severity}/5 · since {formatDate(injury.onsetDate)}
          {injury.resolvedDate && ` · resolved ${formatDate(injury.resolvedDate)}`}
        </span>
        <span className="spacer" />
        {injury.status === 'ACTIVE' && (
          <button type="button" className="link" onClick={() => void status('RECOVERING')}>
            Recovering
          </button>
        )}
        {injury.status !== 'RESOLVED' && (
          <button type="button" className="link" onClick={() => void status('RESOLVED')}>
            Resolved
          </button>
        )}
        <button
          type="button"
          className="link danger-text"
          onClick={() => {
            if (window.confirm('Delete this injury record?')) {
              void run(() => call(api.DELETE('/api/v1/me/injuries/{id}', { params: { path: { id } } })))
            }
          }}
        >
          Delete
        </button>
      </div>
      {injury.notes && <p className="pre">{injury.notes}</p>}
      <VisibilityEditor injury={injury} coaches={coaches} />
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function VisibilityEditor({ injury, coaches }: { injury: Injury; coaches: Schemas['UserSummary'][] }) {
  const { run, error } = useAction()
  const [selected, setSelected] = useState<number[]>((injury.sharedWith ?? []).map((c) => c.id!))
  const restricted = injury.visibility === 'SELECTED_COACHES'
  const save = (visibility: Visibility, coachIds: number[]) =>
    run(() =>
      call(api.PUT('/api/v1/me/injuries/{id}/visibility', { params: { path: { id: injury.id! } }, body: { visibility, coachIds } })),
    )

  return (
    <div className="visibility">
      <label className="checkbox">
        <input type="checkbox" checked={!restricted} onChange={(e) => void save(e.target.checked ? 'ALL_COACHES' : 'SELECTED_COACHES', selected)} />
        Visible to all my coaches
      </label>
      {restricted && (
        <div className="row">
          <span className="muted">Only:</span>
          {coaches.length === 0 && <span className="muted">no coaches yet</span>}
          {coaches.map((coach) => (
            <label key={coach.id} className="checkbox">
              <input
                type="checkbox"
                checked={selected.includes(coach.id!)}
                onChange={(e) => {
                  const next = e.target.checked ? [...selected, coach.id!] : selected.filter((c) => c !== coach.id)
                  setSelected(next)
                  void save('SELECTED_COACHES', next)
                }}
              />
              {coach.displayName}
            </label>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function NewInjury({ coaches, needsConsent, timeZone }: { coaches: Schemas['UserSummary'][]; needsConsent: boolean; timeZone: string }) {
  const { run, error, busy } = useAction()
  const [bodyArea, setBodyArea] = useState<BodyArea>('FINGER_A2')
  const [side, setSide] = useState<Side>('LEFT')
  const [severity, setSeverity] = useState('2')
  const [onsetDate, setOnsetDate] = useState(todayIn(timeZone))
  const [notes, setNotes] = useState('')
  const [onlySome, setOnlySome] = useState(false)
  const [coachIds, setCoachIds] = useState<number[]>([])
  const [consent, setConsent] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const created = await run(() =>
      call(
        api.POST('/api/v1/me/injuries', {
          body: {
            bodyArea,
            side,
            severity: Number(severity),
            onsetDate,
            notes: notes.trim() || undefined,
            visibility: onlySome ? 'SELECTED_COACHES' : 'ALL_COACHES',
            coachIds: onlySome ? coachIds : undefined,
            healthDataConsent: needsConsent ? consent : undefined,
          },
        }),
      ),
    )
    if (created) {
      setNotes('')
      if (needsConsent) {
        // The server now has consent; refresh the user so we don't ask again.
        const me = await call(api.GET('/api/v1/me'))
        session.updateUser(me)
      }
    }
  }

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h2 className="wide">Record an injury</h2>
      <label>
        Where
        <select aria-label="Where" value={bodyArea} onChange={(e) => setBodyArea(e.target.value as BodyArea)}>
          {BODY_AREAS.map((a) => (
            <option key={a} value={a}>
              {humanize(a)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Side
        <select aria-label="Side" value={side} onChange={(e) => setSide(e.target.value as Side)}>
          {SIDES.map((s) => (
            <option key={s} value={s}>
              {s === 'NA' ? 'Not applicable' : humanize(s)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Severity (1–5)
        <input type="number" min={1} max={5} value={severity} onChange={(e) => setSeverity(e.target.value)} required />
      </label>
      <label>
        Since
        <input type="date" value={onsetDate} max={todayIn(timeZone)} onChange={(e) => setOnsetDate(e.target.value)} required />
      </label>
      <label className="wide">
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={4000} />
      </label>
      <label className="checkbox wide">
        <input type="checkbox" checked={onlySome} onChange={(e) => setOnlySome(e.target.checked)} />
        Only show this to some of my coaches
      </label>
      {onlySome && (
        <div className="row wide">
          {coaches.map((coach) => (
            <label key={coach.id} className="checkbox">
              <input
                type="checkbox"
                checked={coachIds.includes(coach.id!)}
                onChange={(e) =>
                  setCoachIds(e.target.checked ? [...coachIds, coach.id!] : coachIds.filter((c) => c !== coach.id))
                }
              />
              {coach.displayName}
            </label>
          ))}
        </div>
      )}
      {needsConsent && (
        <label className="checkbox wide consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
          I agree to Climb Training storing health information about my injuries, and sharing it with the coaches I choose.
        </label>
      )}
      {error && <p className="error wide">{error}</p>}
      <div className="row wide">
        <button type="submit" className="primary" disabled={busy}>
          Save injury
        </button>
      </div>
    </form>
  )
}
