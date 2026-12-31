import { useState, type FormEvent } from 'react'
import { api, call, type Schemas } from '../../api/client'
import { DOSE_HEADERS, doseForm, doseRequest, type DoseForm } from '../../lib/dose'
import { formatDose, humanize } from '../../lib/format'
import { cleared, useAction } from '../../lib/useAction'
import { AlternativesToggle } from '../AlternativesToggle'
import { ExercisePicker } from '../ExercisePicker'
import { DoseCells } from './DoseFields'
import { optionalNumber, optionalText, SESSION_TYPES, type SessionType } from './options'

type Detail = Schemas['SessionDetail']

/** Title, type, duration, intensity and notes; the author only. */
export function SessionFieldsForm({ detail, onDone }: { detail: Detail; onDone(): void }) {
  const session = detail.session!
  const { run, error, busy } = useAction()
  const [title, setTitle] = useState(session.title ?? '')
  const [sessionType, setSessionType] = useState<SessionType>(session.sessionType ?? 'OTHER')
  const [duration, setDuration] = useState(session.estimatedDurationMin?.toString() ?? '')
  const [intensity, setIntensity] = useState(session.intensity?.toString() ?? '')
  const [notes, setNotes] = useState(detail.coachNotes ?? '')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.PATCH('/api/v1/sessions/{id}', {
          params: { path: { id: session.id! } },
          body: {
            title: title.trim(),
            sessionType,
            estimatedDurationMin: cleared(optionalNumber(duration)),
            intensity: cleared(optionalNumber(intensity)),
            coachNotes: cleared(notes.trim()),
            version: detail.version,
          },
        }),
      ),
    )
    if (done) {
      onDone()
    }
  }

  return (
    <form className="card form-grid" onSubmit={submit}>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
      </label>
      <label>
        Type
        <select aria-label="Type" value={sessionType} onChange={(e) => setSessionType(e.target.value as SessionType)}>
          {SESSION_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Duration (min)
        <input type="number" min={1} max={1440} value={duration} onChange={(e) => setDuration(e.target.value)} />
      </label>
      <label>
        Intensity (1–10)
        <input type="number" min={1} max={10} value={intensity} onChange={(e) => setIntensity(e.target.value)} />
      </label>
      <label className="wide">
        Notes for the athlete
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={4000} />
      </label>
      {error && (
        <p className="error wide" role="alert">
          {error}
        </p>
      )}
      <div className="row wide">
        <button type="submit" className="primary" disabled={busy}>
          Save
        </button>
        <button type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}

type SetForm = { dose: DoseForm; restAfter: string }

/** A prescription's sets, edited as a table and replaced on save (supports pyramids and drop sets). */
export function PrescriptionEditor({
  prescription,
  athleteId,
}: {
  prescription: Schemas['PrescriptionResponse']
  athleteId?: number
}) {
  const { run, error, busy } = useAction()
  const initial = (prescription.prescribedSets ?? []).map((s) => ({
    dose: doseForm(s.dose),
    restAfter: s.restAfterSeconds?.toString() ?? '',
  }))
  const [rows, setRows] = useState<SetForm[]>(initial)
  const [dirty, setDirty] = useState(false)
  const id = prescription.id!

  const update = (rows: SetForm[]) => {
    setRows(rows)
    setDirty(true)
  }

  async function save() {
    const done = await run(() =>
      call(
        api.PUT('/api/v1/prescriptions/{id}/sets', {
          params: { path: { id } },
          body: rows.map((r) => ({ dose: doseRequest(r.dose), restAfterSeconds: optionalNumber(r.restAfter) })),
        }),
      ),
    )
    if (done) {
      setDirty(false)
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h3>
          {prescription.sequence}. {prescription.exercise?.name}
          {prescription.implement && <span className="muted"> · {humanize(prescription.implement)}</span>}
        </h3>
        <span className="spacer" />
        <button
          type="button"
          className="link danger-text"
          disabled={busy}
          onClick={() => void run(() => call(api.DELETE('/api/v1/prescriptions/{id}', { params: { path: { id } } })))}
        >
          Remove exercise
        </button>
      </div>
      {prescription.notes && <p>{prescription.notes}</p>}
      <AlternativesToggle exerciseId={prescription.exercise!.id!} athleteId={athleteId} />
      <div className="prescription-sets" aria-label="Prescribed sets">
        {rows.map((row, i) => (
          <fieldset className="prescription-set" key={i}>
            <legend><span>SET {String(i + 1).padStart(2, '0')}</span></legend>
            <div className="prescription-set-fields">
              <label>Reps<input aria-label={`Set ${i + 1} reps`} inputMode="numeric" value={row.dose.reps} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, reps: e.target.value } } : r)))} /></label>
              <label>Load type<select aria-label={`Set ${i + 1} load type`} value={row.dose.loadType} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, loadType: e.target.value as DoseForm['loadType'] } } : r)))}>{[{value:'',label:'—'},{value:'BODYWEIGHT',label:'Bodyweight'},{value:'ADDED',label:'Added load'},{value:'ASSISTED',label:'Assisted'}].map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
              <label>Load<input aria-label={`Set ${i + 1} load`} inputMode="decimal" value={row.dose.loadValue} disabled={!row.dose.loadType || row.dose.loadType === 'BODYWEIGHT'} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, loadValue: e.target.value } } : r)))} /></label>
              <label>Duration (sec)<input aria-label={`Set ${i + 1} seconds`} inputMode="numeric" value={row.dose.durationSeconds} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, durationSeconds: e.target.value } } : r)))} /></label>
              <label>Edge (mm)<input aria-label={`Set ${i + 1} edge`} inputMode="numeric" value={row.dose.edgeMm} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, edgeMm: e.target.value } } : r)))} /></label>
              <label>Grip<select aria-label={`Set ${i + 1} grip`} value={row.dose.gripType} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, gripType: e.target.value } } : r)))}><option value="">—</option>{['OPEN_HAND','HALF_CRIMP','FULL_CRIMP','SLOPER','PINCH','POCKET'].map((g) => <option key={g} value={g}>{humanize(g)}</option>)}</select></label>
              <label>Target RPE<input aria-label={`Set ${i + 1} target RPE`} inputMode="decimal" value={row.dose.targetRpe} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, dose: { ...r.dose, targetRpe: e.target.value } } : r)))} /></label>
              <label>Rest after (sec)<input aria-label={`Set ${i + 1} rest`} inputMode="numeric" value={row.restAfter} onChange={(e) => update(rows.map((r, j) => (j === i ? { ...r, restAfter: e.target.value } : r)))} /></label>
            </div>
            <button type="button" className="link danger-text prescription-remove-set" aria-label={`Remove set ${i + 1}`} onClick={() => update(rows.filter((_, j) => j !== i))}>Remove set</button>
          </fieldset>
        ))}
        {rows.length === 0 && <p className="muted">No sets yet. Add a set to build the prescription.</p>}
      </div>
      <div className="row">
        <button
          type="button"
          onClick={() => {
            const last = rows.at(-1)
            update([...rows, last ? { ...last } : { dose: doseForm(prescription.defaults), restAfter: '' }])
          }}
        >
          Add set
        </button>
        <button type="button" className="primary" onClick={() => void save()} disabled={!dirty || busy}>
          {dirty ? 'Save sets' : 'Saved'}
        </button>
        {error && (
          <span className="error" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  )
}

/** Picks an exercise and prescribes N identical sets from one dose; sets can be varied afterwards. */
export function AddPrescriptionForm({ sessionId }: { sessionId: number }) {
  const { run, error, busy } = useAction()
  const [exercise, setExercise] = useState<Schemas['ExerciseSummary'] | null>(null)
  const [implement, setImplement] = useState('')
  const [sets, setSets] = useState('3')
  const [dose, setDose] = useState<DoseForm>(doseForm(undefined))
  const [rest, setRest] = useState('')
  const [notes, setNotes] = useState('')
  const [pickerKey, setPickerKey] = useState(0)
  const [expanded, setExpanded] = useState(false)
  // Implements: any equipment from the exercise's requirement groups (SPEC §4.3, kit variants).
  const implementOptions = [...new Set((exercise?.equipment ?? []).flat().map((e) => e.code!))]

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!exercise) {
      return
    }
    const done = await run(() =>
      call(
        api.POST('/api/v1/sessions/{id}/prescriptions', {
          params: { path: { id: sessionId } },
          body: {
            exerciseId: exercise.id!,
            implement: implement || undefined,
            sets: optionalNumber(sets),
            defaults: doseRequest(dose),
            restBetweenSetsSeconds: optionalNumber(rest),
            notes: optionalText(notes),
          },
        }),
      ),
    )
    if (done) {
      setExercise(null)
      setImplement('')
      setDose(doseForm(undefined))
      setNotes('')
      setPickerKey(pickerKey + 1)
    }
  }

  return (
    <section className="workout-builder card" aria-labelledby="workout-builder-title">
      <div className="workout-builder-heading">
        <div>
          <p className="session-eyebrow">WORKOUT BUILDER</p>
          <h2 id="workout-builder-title">Add an exercise</h2>
          <p className="muted">Build the prescription one movement at a time.</p>
        </div>
        <button type="button" className="primary" onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'Close builder' : '+ Add exercise'}
        </button>
      </div>
      {expanded && (
        <form className="workout-builder-form" onSubmit={submit}>
          <div className="workout-builder-step">
            <span className="workout-step-number">01</span>
            <div className="workout-step-content">
              <h3>Choose an exercise</h3>
              <ExercisePicker key={pickerKey} value={exercise} onChange={(e) => {
                setExercise(e)
                setImplement('')
              }} />
              {implementOptions.length > 1 && (
                <label className="workout-implement">
                  Equipment / implement
                  <select aria-label="Implement" value={implement} onChange={(e) => setImplement(e.target.value)}>
                    <option value="">Athlete's choice</option>
                    {implementOptions.map((code) => <option key={code} value={code}>{humanize(code)}</option>)}
                  </select>
                </label>
              )}
            </div>
          </div>
          <div className="workout-builder-step">
            <span className="workout-step-number">02</span>
            <div className="workout-step-content">
              <h3>Set the prescription</h3>
              <div className="workout-prescription-grid">
                <label>Number of sets<input type="number" min={1} max={30} value={sets} onChange={(e) => setSets(e.target.value)} /></label>
                <label>Rest between sets (seconds)<input type="number" min={0} max={3600} value={rest} onChange={(e) => setRest(e.target.value)} /></label>
              </div>
              <div className="workout-dose-table">
                <table className="sets">
                  <thead><tr>{DOSE_HEADERS.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
                  <tbody><tr><DoseCells label="Each set" value={dose} onChange={setDose} /></tr></tbody>
                </table>
              </div>
              <p className="workout-dose-summary">Each set · {formatDose(doseRequest(dose))}</p>
            </div>
          </div>
          <label className="workout-notes">
            Coaching notes for this exercise
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} placeholder="Technique cues, tempo, focus or adaptations…" />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="workout-builder-actions">
            <button type="button" onClick={() => setExpanded(false)}>Cancel</button>
            <button type="submit" className="primary" disabled={!exercise || busy}>{busy ? 'Adding…' : 'Add exercise to session'}</button>
          </div>
        </form>
      )}
    </section>
  )
}
