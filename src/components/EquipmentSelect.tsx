import { useQuery } from '@tanstack/react-query'
import { api, call } from '../api/client'

/** The shared equipment list (hangboard, rings, …), cached for the session. */
export function EquipmentSelect({ value, onChange, label = 'Equipment' }: { value: string; onChange(code: string): void; label?: string }) {
  const equipment = useQuery({
    queryKey: ['equipment'],
    queryFn: () => call(api.GET('/api/v1/equipment')),
    staleTime: Infinity,
  })
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Choose…</option>
        {(equipment.data ?? []).map((e) => (
          <option key={e.code} value={e.code}>
            {e.name}
          </option>
        ))}
      </select>
    </label>
  )
}
