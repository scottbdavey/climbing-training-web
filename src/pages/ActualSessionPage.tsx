import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, call, errorMessage, type Schemas } from '../api/client'
import { ClimbingSection } from '../components/ClimbingSection'
import { ExercisePicker } from '../components/ExercisePicker'
import { SetsEditor } from '../components/SetsEditor'
import { SubstitutesPanel } from '../components/SubstitutesPanel'
import { formatDate, formatDay, timeIn } from '../lib/dates'
import { humanize } from '../lib/format'
import { setsFromPrescription } from '../lib/sets'

type Detail = Schemas['ActualSessionDetail']
type Prescription = Schemas['PrescriptionResponse']

/**
 * One logged session. The athlete links it to planned sessions, logs each prescription (pre-filled from the
 * plan) and adds anything unplanned; coaches see the parts linked to their own sessions, read-only.
 */
export function ActualSessionPage() {
  const id = Number(useParams().actualId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [substituting, setSubstituting] = useState<number | null>(null)

  const detail = useQuery({
    queryKey: ['actual', id],
    queryFn: () => call(api.GET('/api/v1/actual-sessions/{id}', { params: { path: { id } } })),
  })
  const editable = detail.data?.session?.detailLevel === 'FULL'
  const links = detail.data?.links ?? []

  // The planned sessions' prescriptions, to offer "log as prescribed" and show what was planned per set.
  const planned = useQueries({
    queries: links.map((link) => ({
      queryKey: ['session', link.plannedSessionId],
      queryFn: () =>
        call(api.GET('/api/v1/sessions/{id}', { params: { path: { id: link.plannedSessionId! } } })),
    })),
  })
  const prescriptions = new Map<number, { prescription: Prescription; sessionTitle?: string }>()
  planned.forEach((q, i) =>
    q.data?.prescriptions?.forEach((p) => prescriptions.set(p.id!, { prescription: p, sessionTitle: links[i].title })),
  )

  // Every change can move compliance, the schedule and suggestions, so refresh everything.
  const refresh = () => queryClient.invalidateQueries()
  const run = async (action: () => Promise<unknown>) => {
    setError(null)
    try {
      await action()
      await refresh()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const addExercise = useMutation({
    mutationFn: (body: Schemas['CreateActualExercise']) =>
      call(api.POST('/api/v1/actual-sessions/{id}/exercises', { params: { path: { id } }, body })),
  })

  if (detail.isError) {
    return <p className="error">{errorMessage(detail.error)}</p>
  }
  if (!detail.data) {
    return <p>Loading…</p>
  }
  const data: Detail = detail.data
  const session = data.session!
  const timeZone = session.timezone ?? 'UTC'
  const loggedPrescriptions = new Set((data.exercises ?? []).map((e) => e.prescriptionId).filter(Boolean))
  const unlogged = [...prescriptions.values()].filter(({ prescription }) => !loggedPrescriptions.has(prescription.id))

  return (
    <section>
      <div className="page-head">
        <h1>Session on {formatDate(session.localDate)}</h1>
        {session.detailLevel !== 'FULL' && <span className="badge">{humanize(session.detailLevel)}</span>}
      </div>
      <p className="meta">
        {[
          session.startedAt &&
            `${timeIn(session.startedAt, timeZone)}${session.endedAt ? `–${timeIn(session.endedAt, timeZone)}` : ''}`,
          session.durationMinutes != null && `${session.durationMinutes} min`,
          [humanize(session.locationType), data.gym?.name, data.locationText].filter(Boolean).join(': '),
          session.sessionRpe != null && `Session RPE ${session.sessionRpe}`,
          data.felt != null && `Felt ${data.felt}/5`,
          timeZone,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {data.notes && <p className="pre">{data.notes}</p>}
      {session.detailLevel === 'BUSY_BLOCK' && (
        <p className="muted">This session isn't linked to any of your sessions, so only its outline is visible.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {session.detailLevel !== 'BUSY_BLOCK' && (
        <>
          <h2>Planned sessions covered</h2>
          {links.length === 0 && <p className="muted">Not linked to any planned session yet.</p>}
          {links.map((link) => (
            <div key={link.scheduledSessionId} className="card row">
              <span>
                <strong>{link.title}</strong> · {humanize(link.sessionType)} · {link.date && formatDay(link.date)}
              </span>
              <span className="badge">{humanize(link.status)}</span>
              <Link to={`/sessions/${link.plannedSessionId}`}>Compliance</Link>
              <span className="spacer" />
              {editable && (
                <button
                  type="button"
                  onClick={() =>
                    void run(() =>
                      call(
                        api.DELETE('/api/v1/actual-sessions/{id}/links/{scheduledSessionId}', {
                          params: { path: { id, scheduledSessionId: link.scheduledSessionId! } },
                        }),
                      ),
                    )
                  }
                >
                  Unlink
                </button>
              )}
            </div>
          ))}
          {editable && <Suggestions actualId={id} onLink={(scheduledSessionId) => run(() => link(id, scheduledSessionId))} />}
        </>
      )}

      {editable && unlogged.length > 0 && (
        <>
          <h2>Still to log</h2>
          {unlogged.map(({ prescription, sessionTitle }) => (
            <div key={prescription.id} className="card">
              <div className="row">
                <span>
                  <strong>{prescription.exercise?.name}</strong>
                  <span className="muted">
                    {' '}
                    · {prescription.prescribedSets?.length ?? 0} sets · {sessionTitle}
                  </span>
                </span>
                <span className="spacer" />
                <button
                  type="button"
                  className="primary"
                  onClick={() =>
                    void run(() =>
                      addExercise.mutateAsync({
                        exerciseId: prescription.exercise!.id!,
                        prescriptionId: prescription.id,
                        implement: prescription.implement,
                        sets: setsFromPrescription(prescription),
                      }),
                    )
                  }
                >
                  Log as prescribed
                </button>
                <button
                  type="button"
                  onClick={() => setSubstituting(substituting === prescription.id ? null : prescription.id!)}
                >
                  {substituting === prescription.id ? 'Hide alternatives' : 'Find a substitute'}
                </button>
              </div>
              {substituting === prescription.id && (
                <SubstitutesPanel
                  exerciseId={prescription.exercise!.id!}
                  pickLabel="Log this instead"
                  onPick={(exerciseId) => {
                    setSubstituting(null)
                    void run(() => addExercise.mutateAsync({ exerciseId, prescriptionId: prescription.id, sets: [] }))
                  }}
                />
              )}
            </div>
          ))}
        </>
      )}

      {session.detailLevel !== 'BUSY_BLOCK' && (
        <>
          <h2>Exercises</h2>
          {(data.exercises ?? []).length === 0 && <p className="muted">Nothing logged yet.</p>}
          {(data.exercises ?? []).map((exercise) => {
            const fulfils = exercise.prescriptionId ? prescriptions.get(exercise.prescriptionId) : undefined
            return (
              <div key={exercise.id} className="card">
                <div className="row">
                  <h3>
                    {exercise.sequence}. {exercise.exercise?.name}
                    {exercise.implement && <span className="muted"> · {humanize(exercise.implement)}</span>}
                  </h3>
                  {exercise.substitutedFor && <span className="badge">Instead of {exercise.substitutedFor.name}</span>}
                  {fulfils ? (
                    <span className="badge">For {fulfils.sessionTitle}</span>
                  ) : (
                    !exercise.prescriptionId && <span className="badge">Unplanned</span>
                  )}
                  <span className="spacer" />
                  {editable && (
                    <button
                      type="button"
                      className="link"
                      onClick={() =>
                        void run(() =>
                          call(api.DELETE('/api/v1/actual-exercises/{id}', { params: { path: { id: exercise.id! } } })),
                        )
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
                <SetsEditor
                  key={JSON.stringify(exercise.sets)}
                  sets={exercise.sets ?? []}
                  prescribed={fulfils?.prescription.prescribedSets}
                  readOnly={!editable}
                  onSave={async (sets) => {
                    await call(
                      api.PUT('/api/v1/actual-exercises/{id}/sets', { params: { path: { id: exercise.id! } }, body: sets }),
                    )
                    await refresh()
                  }}
                />
              </div>
            )
          })}
        </>
      )}

      {session.detailLevel !== 'BUSY_BLOCK' && <ClimbingSection detail={data} editable={editable} />}

      {editable && (
        <AddExercise
          unlogged={unlogged.map(({ prescription, sessionTitle }) => ({
            id: prescription.id!,
            label: `${prescription.exercise?.name} (${sessionTitle})`,
          }))}
          onAdd={(body) => run(() => addExercise.mutateAsync(body))}
        />
      )}

      {editable && (
        <p>
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (window.confirm('Delete this logged session? Linked sessions go back to scheduled.')) {
                void run(async () => {
                  await call(api.DELETE('/api/v1/actual-sessions/{id}', { params: { path: { id } } }))
                  navigate(-1)
                })
              }
            }}
          >
            Delete session
          </button>
        </p>
      )}
    </section>
  )
}

function link(id: number, scheduledSessionId: number) {
  return call(api.POST('/api/v1/actual-sessions/{id}/links', { params: { path: { id } }, body: { scheduledSessionId } }))
}

function Suggestions({ actualId, onLink }: { actualId: number; onLink(scheduledSessionId: number): Promise<void> }) {
  const suggestions = useQuery({
    queryKey: ['suggested-links', actualId],
    queryFn: () =>
      call(api.GET('/api/v1/actual-sessions/{id}/suggested-links', { params: { path: { id: actualId } } })),
  })
  if (!suggestions.data?.length) {
    return null
  }
  return (
    <>
      <h3>Did this cover…</h3>
      {suggestions.data.map((s) => (
        <div key={s.scheduledSessionId} className="card row suggestion">
          <span>
            <strong>{s.title}</strong> · {humanize(s.sessionType)} · {s.date && formatDay(s.date)}
            {s.author?.displayName && <span className="muted"> · by {s.author.displayName}</span>}
          </span>
          {!s.sameDay && <span className="badge">Different day</span>}
          <span className="spacer" />
          <button type="button" onClick={() => void onLink(s.scheduledSessionId!)}>
            Link
          </button>
        </div>
      ))}
    </>
  )
}

/** Unplanned exercises, or a substitute for something prescribed ("counts for"). */
function AddExercise({
  unlogged,
  onAdd,
}: {
  unlogged: { id: number; label: string }[]
  onAdd(body: Schemas['CreateActualExercise']): Promise<void>
}) {
  const [exercise, setExercise] = useState<Schemas['ExerciseSummary'] | null>(null)
  const [prescriptionId, setPrescriptionId] = useState('')
  // Remounting the picker after an add clears its search text.
  const [pickerKey, setPickerKey] = useState(0)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!exercise) {
      return
    }
    await onAdd({ exerciseId: exercise.id!, prescriptionId: prescriptionId ? Number(prescriptionId) : undefined, sets: [] })
    setExercise(null)
    setPrescriptionId('')
    setPickerKey(pickerKey + 1)
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Add an exercise</h2>
      <ExercisePicker key={pickerKey} value={exercise} onChange={setExercise} />
      {unlogged.length > 0 && (
        <label>
          Counts for
          <select aria-label="Counts for" value={prescriptionId} onChange={(e) => setPrescriptionId(e.target.value)}>
            <option value="">Nothing planned (extra exercise)</option>
            {unlogged.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="row">
        <button type="submit" className="primary" disabled={!exercise}>
          Add exercise
        </button>
      </div>
    </form>
  )
}
