import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, call, errorMessage } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'
import { AlternativesToggle } from '../components/AlternativesToggle'
import { CompliancePanel } from '../components/CompliancePanel'
import { AddPrescriptionForm, PrescriptionEditor, SessionFieldsForm } from '../components/plan/SessionEditor'
import { formatDate, formatTime } from '../lib/dates'
import { formatDose, formatResolved, humanize } from '../lib/format'
import { useAction } from '../lib/useAction'

/**
 * A planned session. Its author edits it and its prescriptions until it is locked (past or logged); the
 * athlete may cancel it; other coaches see a busy block.
 */
export function SessionPage() {
  const id = Number(useParams().sessionId)
  const user = useCurrentUser()
  const [editing, setEditing] = useState(false)
  const cancel = useAction()
  const detail = useQuery({
    queryKey: ['session', id],
    queryFn: () => call(api.GET('/api/v1/sessions/{id}', { params: { path: { id } } })),
  })
  const planId = detail.data?.planId
  // The plan says whose it is, which decides whether the viewer may cancel as the athlete.
  const plan = useQuery({
    queryKey: ['plan', planId],
    queryFn: () => call(api.GET('/api/v1/plans/{planId}', { params: { path: { planId: planId! } } })),
    enabled: planId != null,
  })

  if (detail.isError) {
    return <p className="error">{errorMessage(detail.error)}</p>
  }
  if (!detail.data) {
    return <p>Loading…</p>
  }
  const { session, scheduledStatus, originalDate, coachNotes, prescriptions, timezone } = detail.data
  const busyBlock = session?.detailLevel === 'BUSY_BLOCK'
  const isAuthor = session?.author?.id === user.id
  const athleteId = plan.data?.plan?.owner?.id
  const isAthlete = athleteId === user.id
  const changeable = session?.status === 'ACTIVE' && !session.locked
  const canEdit = isAuthor && changeable

  return (
    <section>
      <div className="session-detail-page">
      <div className="session-detail-hero">
        <div>
          <p className="session-eyebrow">TRAINING SESSION</p>
          <div className="page-head">
            <h1>{busyBlock ? `${humanize(session?.sessionType)} (busy)` : session?.title}</h1>
            <Link to={`/plans/${planId}`}>Back to plan</Link>
          </div>
          <p className="session-detail-meta">
            {humanize(session?.sessionType)} <span>·</span> {formatDate(session?.date)}
            {session?.scheduledTime && <> <span>·</span> {formatTime(session.scheduledTime)}</>}
            {timezone && <> <span>·</span> {timezone}</>}
          </p>
        </div>
        <div className="session-detail-actions">
      <p className="meta">
        {[
          humanize(session?.sessionType),
          `${formatDate(session?.date)}${session?.scheduledTime ? ` at ${formatTime(session.scheduledTime)}` : ''}`,
          timezone,
          session?.intensity != null && `Intensity ${session.intensity}/10`,
          session?.estimatedDurationMin != null && `${session.estimatedDurationMin} min`,
          session?.author && `by ${session.author.displayName}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="badges">
        <span className="badge">{humanize(session?.status === 'CANCELLED' ? 'CANCELLED' : scheduledStatus)}</span>
        {session?.locked && session.status === 'ACTIVE' && <span className="badge">Locked</span>}
        {originalDate && originalDate !== session?.date && (
          <span className="badge">Originally {formatDate(originalDate)}</span>
        )}
      </p>
      {busyBlock && <p className="muted">This is another coach's session, so only its outline is visible.</p>}

      {changeable && (isAuthor || isAthlete) && !editing && (
        <div className="row">
          {canEdit && (
            <button type="button" onClick={() => setEditing(true)}>
              Edit session
            </button>
          )}
          <button
            type="button"
            className="danger"
            disabled={cancel.busy}
            onClick={() => {
              if (window.confirm('Cancel this session? It stays in the plan as cancelled.')) {
                void cancel.run(() => call(api.DELETE('/api/v1/sessions/{id}', { params: { path: { id } } })))
              }
            }}
          >
            Cancel session
          </button>
          {cancel.error && (
            <span className="error" role="alert">
              {cancel.error}
            </span>
          )}
        </div>
      )}
        </div>
      </div>
      <div className="session-detail-stats">
        <div className="session-detail-stat"><span>Exercises</span><strong>{prescriptions?.length ?? 0}</strong><small>Prescribed movements</small></div>
        <div className="session-detail-stat"><span>Session length</span><strong>{session?.estimatedDurationMin ?? '—'}{session?.estimatedDurationMin != null ? ' min' : ''}</strong><small>Planned duration</small></div>
        <div className="session-detail-stat"><span>Intensity</span><strong>{session?.intensity != null ? `${session.intensity}/10` : '—'}</strong><small>Target effort</small></div>
      </div>
      {editing && <SessionFieldsForm detail={detail.data} onDone={() => setEditing(false)} />}

      {!busyBlock &&
        session?.scheduledSessionId &&
        (scheduledStatus === 'COMPLETED' || scheduledStatus === 'PARTIAL') && (
          <CompliancePanel scheduledSessionId={session.scheduledSessionId} />
        )}
      {!editing && coachNotes && (
        <div className="card">
          <h2>Coach notes</h2>
          <p className="pre">{coachNotes}</p>
        </div>
      )}
      {prescriptions && (
        <section className="session-exercises">
          <div className="session-section-heading"><div><p className="session-eyebrow">THE WORKOUT</p><h2>Exercise prescription</h2></div><span className="session-exercise-count">{prescriptions.length} {prescriptions.length === 1 ? 'exercise' : 'exercises'}</span></div>
          {prescriptions.length === 0 && <p className="muted">No exercises prescribed yet.</p>}
          {prescriptions.map((p) =>
            canEdit ? (
              <PrescriptionEditor
                key={`${p.id}-${JSON.stringify(p.prescribedSets)}`}
                prescription={p}
                athleteId={athleteId}
              />
            ) : (
              <div key={p.id} className="card">
                <h3>
                  {p.sequence}. {p.exercise?.name}
                  {p.implement && <span className="muted"> · {humanize(p.implement)}</span>}
                  {p.targetGrade && <span className="muted"> · target {p.targetGrade.label}</span>}
                </h3>
                {p.notes && <p>{p.notes}</p>}
                <AlternativesToggle exerciseId={p.exercise!.id!} athleteId={athleteId} />
                {p.prescribedSets && p.prescribedSets.length > 0 ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Set</th>
                        <th>Dose</th>
                        <th>Rest after</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.prescribedSets.map((set) => (
                        <tr key={set.id}>
                          <td>{set.setNumber}</td>
                          <td>
                            {formatDose(set.dose)}
                            <span className="muted">{formatResolved(set.resolved)}</span>
                          </td>
                          <td>{set.restAfterSeconds != null ? `${set.restAfterSeconds} s` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="meta">
                    {formatDose(p.defaults)}
                    {formatResolved(p.resolvedDefaults)}
                  </p>
                )}
              </div>
            ),
          )}
          {canEdit && <AddPrescriptionForm sessionId={id} />}
        </section>
      )}
    </section>
  )
}
