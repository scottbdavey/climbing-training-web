import { useState, type FormEvent } from 'react'
import { api, call, type Schemas } from '../../api/client'
import { humanize } from '../../lib/format'
import { cleared, useAction } from '../../lib/useAction'
import { optionalText, PHASE_TYPES, type PhaseType } from './options'
import { WeekCard } from './WeekCard'

type Props = {
  phase: Schemas['PhaseResponse']
  index: number
  phaseCount: number
  canEditStructure: boolean
  /** Where a new week should start by default: the day after the plan's last week. */
  nextWeekStart: string
  today: string
  viewerId: number
}

export function PhaseSection({ phase, index, phaseCount, canEditStructure, nextWeekStart, today, viewerId }: Props) {
  const { run, error, busy } = useAction()
  const [editing, setEditing] = useState(false)
  const [type, setType] = useState<PhaseType>(phase.type ?? 'OTHER')
  const [name, setName] = useState(phase.name ?? '')
  const [notes, setNotes] = useState(phase.notes ?? '')
  // Follows the plan's next free week unless the user picks a date.
  const [chosenStart, setChosenStart] = useState<string | null>(null)
  const weekStart = chosenStart ?? nextWeekStart
  const [intent, setIntent] = useState('')
  const id = phase.id!

  function startEditing() {
    setType(phase.type ?? 'OTHER')
    setName(phase.name ?? '')
    setNotes(phase.notes ?? '')
    setEditing(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.PATCH('/api/v1/phases/{id}', {
          params: { path: { id } },
          body: { type, name: name.trim(), notes: cleared(notes.trim()) },
        }),
      ),
    )
    if (done) {
      setEditing(false)
    }
  }

  const move = (position: number) =>
    run(() => call(api.POST('/api/v1/phases/{id}/reorder', { params: { path: { id } }, body: { position } })))

  async function addWeek(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.POST('/api/v1/phases/{phaseId}/weeks', {
          params: { path: { phaseId: id } },
          body: { startDate: weekStart, intent: optionalText(intent) },
        }),
      ),
    )
    if (done) {
      setIntent('')
      setChosenStart(null)
    }
  }

  return (
    <section className="phase">
      {editing ? (
        <form className="card form-grid" onSubmit={save}>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
          </label>
          <label>
            Type
            <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as PhaseType)}>
              {PHASE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {humanize(t)}
                </option>
              ))}
            </select>
          </label>
          <label className="wide">
            Notes
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={4000} />
          </label>
          <div className="row wide">
            <button type="submit" className="primary" disabled={busy}>
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="row phase-head">
          <h2>
            {phase.name} <span className="badge">{humanize(phase.type)}</span>
          </h2>
          <span className="spacer" />
          {canEditStructure && (
            <>
              <button type="button" onClick={startEditing}>
                Edit
              </button>
              <button type="button" aria-label={`Move ${phase.name} up`} disabled={index === 0 || busy} onClick={() => void move(index)}>
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move ${phase.name} down`}
                disabled={index === phaseCount - 1 || busy}
                onClick={() => void move(index + 2)}
              >
                ↓
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete the "${phase.name}" phase and its weeks?`)) {
                    void run(() => call(api.DELETE('/api/v1/phases/{id}', { params: { path: { id } } })))
                  }
                }}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
      {phase.focusAdaptations && phase.focusAdaptations.length > 0 && (
        <p className="meta">Focus: {phase.focusAdaptations.map((a) => a.name).join(', ')}</p>
      )}
      {!editing && phase.notes && <p>{phase.notes}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {phase.weeks?.map((week) => (
        <WeekCard key={week.id} week={week} canEditStructure={canEditStructure} today={today} viewerId={viewerId} />
      ))}
      {canEditStructure && (
        <form className="row add-week" onSubmit={addWeek}>
          <label>
            New week starting
            <input type="date" value={weekStart} onChange={(e) => setChosenStart(e.target.value)} required />
          </label>
          <label>
            Intent
            <input value={intent} onChange={(e) => setIntent(e.target.value)} placeholder="e.g. test week" maxLength={200} />
          </label>
          <button type="submit" disabled={busy}>
            Add week
          </button>
        </form>
      )}
    </section>
  )
}
