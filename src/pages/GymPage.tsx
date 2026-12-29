import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { EquipmentSelect } from '../components/EquipmentSelect'
import { formatDate } from '../lib/dates'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

/** A gym anyone can edit; every change is listed in its history (SPEC §4.9). */
export function GymPage() {
  const id = Number(useParams().gymId)
  const { run, error } = useAction()
  const gym = useQuery({
    queryKey: ['gym', id],
    queryFn: () => call(api.GET('/api/v1/gyms/{id}', { params: { path: { id } } })),
  })
  const history = useQuery({
    queryKey: ['gym-audit', id],
    queryFn: () => call(api.GET('/api/v1/gyms/{id}/audit', { params: { path: { id } } })),
  })
  const [code, setCode] = useState('')
  const [notes, setNotes] = useState('')

  if (gym.isError) {
    return <p className="error">{errorMessage(gym.error)}</p>
  }
  if (!gym.data) {
    return <p>Loading…</p>
  }
  // A merged gym answers with the gym it became.
  if (gym.data.id !== id) {
    return <Navigate to={`/gyms/${gym.data.id}`} replace />
  }

  async function addEquipment(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(api.POST('/api/v1/gyms/{id}/equipment', { params: { path: { id } }, body: { equipment: code, notes: notes || undefined } })),
    )
    if (done) {
      setCode('')
      setNotes('')
    }
  }

  return (
    <section>
      <h1>{gym.data.name}</h1>
      <p className="meta">
        {gym.data.city}, {gym.data.country}
      </p>
      {error && <p className="error">{error}</p>}
      <h2>Equipment</h2>
      {gym.data.equipment?.length === 0 && <p className="muted">None listed yet.</p>}
      <ul className="plain">
        {gym.data.equipment?.map((e) => (
          <li key={e.code} className="row">
            <span>
              {e.name}
              {e.notes && <span className="muted"> · {e.notes}</span>}
            </span>
            <button
              type="button"
              className="link danger-text"
              onClick={() =>
                void run(() => call(api.DELETE('/api/v1/gyms/{id}/equipment/{code}', { params: { path: { id, code: e.code! } } })))
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form className="card row add-equipment" onSubmit={addEquipment}>
        <EquipmentSelect value={code} onChange={setCode} />
        <label>
          Notes
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="e.g. Beastmaker 2000" />
        </label>
        <button type="submit" disabled={!code}>
          Add
        </button>
      </form>
      {(gym.data.circuitGrades?.length ?? 0) > 0 && (
        <>
          <h2>Circuit</h2>
          <table>
            <tbody>
              {gym.data.circuitGrades!.map((c) => (
                <tr key={c.colour}>
                  <td>{c.colour}</td>
                  <td>
                    {c.minNormalized}–{c.maxNormalized} <span className="muted">(boulder scale; V-grade numbers)</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h2>History</h2>
      <table>
        <tbody>
          {history.data?.map((h) => (
            <tr key={h.id}>
              <td>{h.createdAt && formatDate(h.createdAt.slice(0, 10))}</td>
              <td>{humanize(h.action)}</td>
              <td>{h.actor?.displayName}</td>
              <td className="muted">{describeChange(h.before, h.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function describeChange(before?: Record<string, unknown>, after?: Record<string, unknown>): string {
  const equipment = (after?.equipment ?? before?.equipment) as string | string[] | undefined
  if (typeof equipment === 'string') {
    return humanize(equipment)
  }
  if (before?.name && after?.name && before.name !== after.name) {
    return `${String(before.name)} → ${String(after.name)}`
  }
  return ''
}
