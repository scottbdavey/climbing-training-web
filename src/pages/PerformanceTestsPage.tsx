import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api, call, type Schemas } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { ExercisePicker } from '../components/ExercisePicker'
import { useAthlete } from '../components/useAthlete'
import { formatDate, todayIn } from '../lib/dates'
import { humanize } from '../lib/format'
import { GRIP_TYPES } from '../lib/sets'
import { useAction } from '../lib/useAction'

type TestLoad = 'ADDED_KG' | 'ASSISTED_KG' | 'BODYWEIGHT'

/**
 * Maxes (SPEC §4.12). Prescriptions written as a percentage of max resolve against the latest test with
 * matching conditions, so record the edge, grip and duration you tested on.
 */
export function PerformanceTestsPage() {
  const athleteId = Number(useParams().athleteId)
  const user = useCurrentUser()
  const athlete = useAthlete(athleteId)
  const { run, error } = useAction()
  const tests = useQuery({
    queryKey: ['performance-tests', athleteId],
    queryFn: () =>
      call(api.GET('/api/v1/athletes/{athleteId}/performance-tests', { params: { path: { athleteId } } })),
  })

  const canChange = (t: Schemas['TestResponse']) => athlete.isSelf || t.recordedBy?.id === user.id

  return (
    <section>
      <div className="page-head">
        <h1>{athlete.possessive} maxes</h1>
        {!athlete.isSelf && <Link to={`/clients/${athleteId}`}>Client overview</Link>}
      </div>
      {error && <p className="error">{error}</p>}
      {tests.isSuccess && tests.data.length === 0 && <p className="muted">No tests recorded yet.</p>}
      {(tests.data?.length ?? 0) > 0 && (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Exercise</th>
              <th>Conditions</th>
              <th>Result</th>
              <th>Recorded by</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {tests.data!.map((t) => (
              <tr key={t.id}>
                <td>{formatDate(t.testedOn)}</td>
                <td>{t.exercise?.name}</td>
                <td>
                  {[
                    t.edgeMm != null && `${t.edgeMm} mm`,
                    t.gripType && humanize(t.gripType).toLowerCase(),
                    t.durationSeconds != null && `${t.durationSeconds} s`,
                    t.reps != null && `${t.reps} rep${t.reps === 1 ? '' : 's'}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </td>
                <td>
                  {t.loadType === 'BODYWEIGHT' ? 'Bodyweight' : `${t.loadType === 'ASSISTED_KG' ? '−' : '+'}${t.loadValue} kg`}
                  {t.bodyWeightKgAtTest != null && <span className="muted"> @ {t.bodyWeightKgAtTest} kg BW</span>}
                </td>
                <td>{t.recordedBy?.displayName}</td>
                <td>
                  {canChange(t) && (
                    <button
                      type="button"
                      className="link danger-text"
                      onClick={() =>
                        void run(() => call(api.DELETE('/api/v1/performance-tests/{id}', { params: { path: { id: t.id! } } })))
                      }
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <RecordTest athleteId={athleteId} timeZone={athlete.timezone ?? user.timezone ?? 'UTC'} />
    </section>
  )
}

function RecordTest({ athleteId, timeZone }: { athleteId: number; timeZone: string }) {
  const { run, error, busy } = useAction()
  const [exercise, setExercise] = useState<Schemas['ExerciseSummary'] | null>(null)
  const [pickerKey, setPickerKey] = useState(0)
  const [testedOn, setTestedOn] = useState(todayIn(timeZone))
  const [edgeMm, setEdgeMm] = useState('')
  const [gripType, setGripType] = useState('')
  const [duration, setDuration] = useState('')
  const [reps, setReps] = useState('1')
  const [loadType, setLoadType] = useState<TestLoad>('ADDED_KG')
  const [loadValue, setLoadValue] = useState('')
  const num = (v: string) => (v.trim() === '' ? undefined : Number(v))

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.POST('/api/v1/athletes/{athleteId}/performance-tests', {
          params: { path: { athleteId } },
          body: {
            exerciseId: exercise!.id!,
            testedOn,
            edgeMm: num(edgeMm),
            gripType: (gripType || undefined) as Schemas['CreateTest']['gripType'],
            durationSeconds: num(duration),
            reps: num(reps),
            loadType,
            loadValue: loadType === 'BODYWEIGHT' ? undefined : num(loadValue),
          },
        }),
      ),
    )
    if (done) {
      setExercise(null)
      setPickerKey(pickerKey + 1)
      setLoadValue('')
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Record a test</h2>
      <ExercisePicker key={pickerKey} value={exercise} onChange={setExercise} />
      <div className="form-grid">
        <label>
          Date
          <input type="date" value={testedOn} max={todayIn(timeZone)} onChange={(e) => setTestedOn(e.target.value)} required />
        </label>
        <label>
          Edge (mm)
          <input type="number" min={1} max={100} value={edgeMm} onChange={(e) => setEdgeMm(e.target.value)} />
        </label>
        <label>
          Grip
          <select aria-label="Grip" value={gripType} onChange={(e) => setGripType(e.target.value)}>
            <option value="">—</option>
            {GRIP_TYPES.map((g) => (
              <option key={g} value={g}>
                {humanize(g)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Duration (s)
          <input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </label>
        <label>
          Reps
          <input type="number" min={1} value={reps} onChange={(e) => setReps(e.target.value)} />
        </label>
        <label>
          Result
          <select aria-label="Result" value={loadType} onChange={(e) => setLoadType(e.target.value as TestLoad)}>
            <option value="ADDED_KG">Added weight</option>
            <option value="ASSISTED_KG">Assisted (weight removed)</option>
            <option value="BODYWEIGHT">Bodyweight</option>
          </select>
        </label>
        {loadType !== 'BODYWEIGHT' && (
          <label>
            Kg
            <input type="number" min={0} step="0.5" value={loadValue} onChange={(e) => setLoadValue(e.target.value)} required />
          </label>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" className="primary" disabled={!exercise || busy}>
          Save test
        </button>
        <span className="muted">Prescriptions in % of max use the latest test with the same edge, grip, duration and reps.</span>
      </div>
    </form>
  )
}
