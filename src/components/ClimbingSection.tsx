import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, call, type Schemas } from '../api/client'
import {
  climbLabel,
  DISCIPLINES,
  formatGrade,
  RESULTS,
  scaleOf,
  STYLES,
  type AttemptResult,
  type AttemptStyle,
  type ClimbDiscipline,
} from '../lib/climbing'
import { humanize } from '../lib/format'
import { useAction } from '../lib/useAction'
import { GradePicker } from './GradePicker'

type Detail = Schemas['ActualSessionDetail']

/** The climbing part of a logged session: attempts in order, with a quick form for the next go. */
export function ClimbingSection({ detail, editable }: { detail: Detail; editable: boolean }) {
  const climbing = detail.climbing
  const actualId = detail.session!.id!
  const { run, error, busy } = useAction()
  const [again, setAgain] = useState<number | null>(null)

  if (!climbing) {
    return editable ? (
      <p>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(() =>
              call(api.PUT('/api/v1/actual-sessions/{id}/climbing', { params: { path: { id: actualId } }, body: {} })),
            )
          }
        >
          Add climbing
        </button>
        {error && <span className="error"> {error}</span>}
      </p>
    ) : null
  }

  return (
    <>
      <h2>Climbing</h2>
      <p className="meta">
        {[
          climbing.disciplineFocus && humanize(climbing.disciplineFocus),
          `${climbing.attemptCount} attempt${climbing.attemptCount === 1 ? '' : 's'}`,
          `${climbing.sendCount} send${climbing.sendCount === 1 ? '' : 's'}`,
          climbing.hardestSend && `hardest ${formatGrade(climbing.hardestSend)}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {climbing.notes && <p className="pre">{climbing.notes}</p>}
      {(climbing.attempts?.length ?? 0) > 0 && (
        <table className="attempts">
          <thead>
            <tr>
              <th>#</th>
              <th>Climb</th>
              <th>Style</th>
              <th>Result</th>
              <th>Notes</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {climbing.attempts!.map((a) => (
              <tr key={a.id} className={a.result === 'SEND' ? 'send' : ''}>
                <td>{a.attemptNumber}</td>
                <td>
                  {climbLabel(a.climb)}
                  <span className="muted"> · {humanize(a.climb?.discipline)}</span>
                </td>
                <td>{humanize(a.style)}</td>
                <td>
                  {humanize(a.result)}
                  {a.highpointPct != null && ` (${a.highpointPct}%)`}
                </td>
                <td>
                  {[a.rpe != null && `RPE ${a.rpe}`, a.restBeforeSeconds != null && `rested ${a.restBeforeSeconds}s`, a.notes]
                    .filter(Boolean)
                    .join(' · ')}
                </td>
                <td className="row">
                  {editable && (
                    <>
                      <button type="button" className="link" onClick={() => setAgain(a.climb!.id!)}>
                        Another go
                      </button>
                      <button
                        type="button"
                        className="link danger-text"
                        aria-label={`Delete attempt ${a.attemptNumber}`}
                        onClick={() => void run(() => call(api.DELETE('/api/v1/attempts/{id}', { params: { path: { id: a.id! } } })))}
                      >
                        ✕
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {editable && (
        <AttemptForm key={again ?? 'new'} climbingSessionId={climbing.id!} initialClimbId={again} onDone={() => setAgain(null)} />
      )}
    </>
  )
}

/** Logs one attempt, on an existing climb or a new one described inline. */
function AttemptForm({
  climbingSessionId,
  initialClimbId,
  onDone,
}: {
  climbingSessionId: number
  initialClimbId: number | null
  onDone(): void
}) {
  const { run, error, busy } = useAction()
  const climbs = useQuery({
    queryKey: ['climbs', 'recent'],
    queryFn: () => call(api.GET('/api/v1/me/climbs', { params: { query: { size: 100 } } })),
  })
  const [climbId, setClimbId] = useState<string>(initialClimbId ? String(initialClimbId) : '')
  const [name, setName] = useState('')
  const [discipline, setDiscipline] = useState<ClimbDiscipline>('BOULDER')
  const [gradeId, setGradeId] = useState<number | null>(null)
  const [project, setProject] = useState(false)
  const [style, setStyle] = useState<AttemptStyle>(initialClimbId ? 'WORKING' : 'FLASH')
  const [result, setResult] = useState<AttemptResult>(initialClimbId ? 'FALL' : 'SEND')
  const [highpoint, setHighpoint] = useState('')
  const [notes, setNotes] = useState('')
  const isNew = climbId === ''

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await run(() =>
      call(
        api.POST('/api/v1/climbing-sessions/{id}/attempts', {
          params: { path: { id: climbingSessionId } },
          body: {
            climbId: isNew ? undefined : Number(climbId),
            climb: isNew ? { name: name.trim() || undefined, discipline, gradeId: gradeId!, project } : undefined,
            style,
            result,
            highpointPct: highpoint ? Number(highpoint) : undefined,
            notes: notes.trim() || undefined,
          },
        }),
      ),
    )
    if (done) {
      onDone()
      setNotes('')
      setHighpoint('')
      if (isNew) {
        // The new climb is now in the list; keep it selected for the next go.
        const attempts = done.climbing?.attempts ?? []
        setClimbId(String(attempts.at(-1)?.climb?.id ?? ''))
        setStyle('WORKING')
        setResult('FALL')
      }
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h3>Log an attempt</h3>
      <label>
        Climb
        <select aria-label="Climb" value={climbId} onChange={(e) => setClimbId(e.target.value)}>
          <option value="">New climb…</option>
          {climbs.data?.items?.map((c) => (
            <option key={c.id} value={c.id}>
              {climbLabel(c)}
              {c.project ? ' · project' : ''}
              {c.sentAt ? ' · sent' : ''}
            </option>
          ))}
        </select>
      </label>
      {isNew && (
        <div className="form-grid">
          <label>
            Name (optional)
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
          </label>
          <label>
            Discipline
            <select
              aria-label="Discipline"
              value={discipline}
              onChange={(e) => {
                setDiscipline(e.target.value as ClimbDiscipline)
                setGradeId(null)
              }}
            >
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {humanize(d)}
                </option>
              ))}
            </select>
          </label>
          <div className="wide">
            <GradePicker key={scaleOf(discipline)} scale={scaleOf(discipline)} value={gradeId} onChange={setGradeId} />
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={project} onChange={(e) => setProject(e.target.checked)} /> Project
          </label>
        </div>
      )}
      <div className="form-grid">
        <label>
          Style
          <select aria-label="Style" value={style} onChange={(e) => setStyle(e.target.value as AttemptStyle)}>
            {STYLES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Result
          <select aria-label="Result" value={result} onChange={(e) => setResult(e.target.value as AttemptResult)}>
            {RESULTS.map((r) => (
              <option key={r} value={r}>
                {humanize(r)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Highpoint %
          <input type="number" min={0} max={100} value={highpoint} onChange={(e) => setHighpoint(e.target.value)} />
        </label>
        <label>
          Notes
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
        </label>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="primary" disabled={busy || (isNew && gradeId == null)}>
          Log attempt
        </button>
      </div>
    </form>
  )
}
