import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ApiError, call, type Schemas } from '../api/client'
import { EquipmentSelect } from '../components/EquipmentSelect'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

type Location = Schemas['AddMyEquipment']['location']

/** Where the user climbs and what kit they own: what's available decides exercise substitutions (SPEC §5). */
export function KitPage() {
  return (
    <section>
      <div className="page-head">
        <h1>Gyms and equipment</h1>
        <Link to="/profile">Profile</Link>
        <Link to="/injuries">Injuries</Link>
      </div>
      <MyGyms />
      <MyEquipment />
    </section>
  )
}

function MyGyms() {
  const { run, error } = useAction()
  const mine = useQuery({ queryKey: ['my-gyms'], queryFn: () => call(api.GET('/api/v1/me/gyms')) })
  const add = (gymId: number, primary: boolean) =>
    run(() => call(api.POST('/api/v1/me/gyms', { body: { gymId, primary } })))

  return (
    <>
      <h2>My gyms</h2>
      {error && <p className="error">{error}</p>}
      {mine.isSuccess && mine.data.length === 0 && <p className="muted">No gyms yet. Find yours below.</p>}
      {mine.data?.map((m) => (
        <div key={m.gym?.id} className="card row">
          <span>
            <Link to={`/gyms/${m.gym?.id}`}>{m.gym?.name}</Link>
            <span className="muted">
              {' '}
              · {m.gym?.city}, {m.gym?.country}
            </span>
          </span>
          {m.primary && <span className="badge">Primary</span>}
          <span className="spacer" />
          {!m.primary && (
            <button type="button" className="link" onClick={() => void add(m.gym!.id!, true)}>
              Make primary
            </button>
          )}
          <button
            type="button"
            className="link danger-text"
            onClick={() => void run(() => call(api.DELETE('/api/v1/me/gyms/{gymId}', { params: { path: { gymId: m.gym!.id! } } })))}
          >
            Remove
          </button>
        </div>
      ))}
      <FindGym onPick={(gymId) => add(gymId, (mine.data?.length ?? 0) === 0)} />
    </>
  )
}

/** Search first; only offer to create a gym when nothing matches, and surface likely duplicates. */
function FindGym({ onPick }: { onPick(gymId: number): Promise<unknown> }) {
  const { run, error } = useAction()
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [candidates, setCandidates] = useState<Schemas['GymSummary'][] | null>(null)
  const results = useQuery({
    queryKey: ['gym-search', q],
    queryFn: () => call(api.GET('/api/v1/gyms', { params: { query: { q, size: 10 } } })),
    enabled: q.trim().length >= 2,
  })

  async function create(force: boolean) {
    const gym = await run(async () => {
      try {
        return await call(api.POST('/api/v1/gyms', { params: { query: { force } }, body: { name, city, country } }))
      } catch (e) {
        if (e instanceof ApiError && e.type === 'possible-duplicate') {
          setCandidates((e.body?.candidates as Schemas['GymSummary'][] | undefined) ?? [])
          return undefined
        }
        throw e
      }
    })
    if (gym) {
      await onPick(gym.id!)
      setCreating(false)
      setCandidates(null)
      setQ('')
    }
  }

  return (
    <div className="card stack">
      <label>
        Find a gym
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or city" />
      </label>
      {results.data?.items?.map((g) => (
        <div key={g.id} className="row">
          <span>
            {g.name} <span className="muted">· {g.city}, {g.country}</span>
          </span>
          <button type="button" className="link" onClick={() => void onPick(g.id!).then(() => setQ(''))}>
            Add
          </button>
        </div>
      ))}
      {!creating ? (
        <button type="button" className="link" onClick={() => setCreating(true)}>
          Can't find it? Add a new gym
        </button>
      ) : (
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault()
            void create(false)
          }}
        >
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
          </label>
          <label>
            City
            <input value={city} onChange={(e) => setCity(e.target.value)} required maxLength={100} />
          </label>
          <label>
            Country
            <input value={country} onChange={(e) => setCountry(e.target.value)} required maxLength={100} />
          </label>
          {candidates && (
            <div className="wide card">
              <p>Is it one of these?</p>
              {candidates.map((g) => (
                <div key={g.id} className="row">
                  <span>
                    {g.name} <span className="muted">· {g.city}</span>
                  </span>
                  <button type="button" className="link" onClick={() => void onPick(g.id!).then(() => setCreating(false))}>
                    Yes, use this
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => void create(true)}>
                No, create "{name}" anyway
              </button>
            </div>
          )}
          {error && <p className="error wide">{error}</p>}
          <div className="row wide">
            <button type="submit" className="primary">
              Create gym
            </button>
            <button type="button" onClick={() => setCreating(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

function MyEquipment() {
  const { run, error } = useAction()
  const mine = useQuery({ queryKey: ['my-equipment'], queryFn: () => call(api.GET('/api/v1/me/equipment')) })
  const [code, setCode] = useState('')
  const [location, setLocation] = useState<Location>('HOME')

  async function add(event: FormEvent) {
    event.preventDefault()
    const done = await run(() => call(api.POST('/api/v1/me/equipment', { body: { equipment: code, location } })))
    if (done) {
      setCode('')
    }
  }

  return (
    <>
      <h2>My equipment</h2>
      {error && <p className="error">{error}</p>}
      {mine.isSuccess && mine.data.length === 0 && <p className="muted">Nothing listed.</p>}
      {(mine.data?.length ?? 0) > 0 && (
        <table>
          <tbody>
            {mine.data!.map((e) => (
              <tr key={e.id}>
                <td>{e.name}</td>
                <td>{humanize(e.location)}</td>
                <td>{e.notes}</td>
                <td>
                  <button
                    type="button"
                    className="link danger-text"
                    onClick={() => void run(() => call(api.DELETE('/api/v1/me/equipment/{id}', { params: { path: { id: e.id! } } })))}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form className="card row add-equipment" onSubmit={add}>
        <EquipmentSelect value={code} onChange={setCode} />
        <label>
          Where
          <select aria-label="Where" value={location} onChange={(e) => setLocation(e.target.value as Location)}>
            <option value="HOME">Home</option>
            <option value="PORTABLE">Portable</option>
          </select>
        </label>
        <button type="submit" disabled={!code}>
          Add
        </button>
      </form>
    </>
  )
}
