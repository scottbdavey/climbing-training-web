import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api, call, type Schemas } from '../api/client'
import { humanize } from '../lib/format'

type Exercise = Schemas['ExerciseSummary']

/** Searches the exercise library (global plus the viewer's visible private exercises). */
export function ExercisePicker({
  value,
  onChange,
  label = 'Exercise',
}: {
  value: Exercise | null
  onChange(exercise: Exercise | null): void
  label?: string
}) {
  const [query, setQuery] = useState(value?.name ?? '')
  const search = useQuery({
    queryKey: ['exercise-search', query],
    queryFn: () => call(api.GET('/api/v1/exercises', { params: { query: { q: query, size: 10 } } })),
    enabled: query.trim().length >= 2 && value?.name !== query,
  })

  return (
    <div className="stack picker-field">
      <label>
        {label}
        <input
          value={query}
          placeholder="Search the library, e.g. pull-up"
          onChange={(e) => {
            setQuery(e.target.value)
            onChange(null)
          }}
        />
      </label>
      {!value && (search.data?.items?.length ?? 0) > 0 && (
        <ul className="picker" role="listbox" aria-label="Matching exercises">
          {search.data!.items!.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="link"
                onClick={() => {
                  onChange(item)
                  setQuery(item.name ?? '')
                }}
              >
                {item.name} <span className="muted">· {humanize(item.category)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
