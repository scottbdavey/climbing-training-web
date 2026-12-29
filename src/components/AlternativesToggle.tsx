import { useState } from 'react'
import { SubstitutesPanel } from './SubstitutesPanel'

/** "Alternatives" for a prescribed exercise, checked against this athlete's kit and injuries. */
export function AlternativesToggle({ exerciseId, athleteId }: { exerciseId: number; athleteId?: number }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="link" onClick={() => setOpen(!open)}>
        {open ? 'Hide alternatives' : 'Alternatives'}
      </button>
      {open && <SubstitutesPanel exerciseId={exerciseId} athleteId={athleteId} />}
    </>
  )
}
