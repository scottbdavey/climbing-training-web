import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api, call } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'

/**
 * Picks a grade on one scale: a grade system (defaulting to the user's preferred one), then a grade in it.
 * Grade systems and grades change rarely, so they are cached for the session.
 */
export function GradePicker({
  scale,
  value,
  onChange,
}: {
  scale: 'BOULDER' | 'ROUTE'
  value: number | null
  onChange(gradeId: number | null): void
}) {
  const user = useCurrentUser()
  const systems = useQuery({
    queryKey: ['grade-systems'],
    queryFn: () => call(api.GET('/api/v1/grade-systems')),
    staleTime: Infinity,
  })
  // Circuit grades are gym-specific (SPEC §4.7) and arrive with gyms.
  const options = (systems.data ?? []).filter((s) => s.scale === scale && s.code !== 'GYM_CIRCUIT')
  const preferred = scale === 'BOULDER' ? user.preferredBoulderGradeSystem : user.preferredRouteGradeSystem
  const [chosen, setChosen] = useState<number | null>(null)
  const systemId = chosen ?? options.find((s) => s.code === preferred)?.id ?? options[0]?.id
  const grades = useQuery({
    queryKey: ['grades', systemId],
    queryFn: () => call(api.GET('/api/v1/grade-systems/{id}/grades', { params: { path: { id: systemId! } } })),
    enabled: systemId != null,
    staleTime: Infinity,
  })

  return (
    <div className="row grade-picker">
      <label>
        System
        <select
          aria-label="Grade system"
          value={systemId ?? ''}
          onChange={(e) => {
            setChosen(Number(e.target.value))
            onChange(null)
          }}
        >
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Grade
        <select
          aria-label="Grade"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          required
        >
          <option value="">—</option>
          {(grades.data ?? []).map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
