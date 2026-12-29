import type { Schemas } from '../api/client'

export type ClimbDiscipline = Schemas['CreateClimb']['discipline']
export type AttemptStyle = Schemas['CreateAttempt']['style']
export type AttemptResult = Schemas['CreateAttempt']['result']

export const DISCIPLINES: ClimbDiscipline[] = ['BOULDER', 'SPORT', 'TRAD', 'TOP_ROPE', 'BOARD']
export const STYLES: AttemptStyle[] = ['ONSIGHT', 'FLASH', 'REDPOINT', 'REPEAT', 'WORKING']
export const RESULTS: AttemptResult[] = ['SEND', 'FALL', 'HIGHPOINT', 'DOGGED', 'TOP_ROPE_CLEAN']

/** Boulders and board problems use the boulder scale; roped climbing the route scale (SPEC §4.7). */
export function scaleOf(discipline: ClimbDiscipline): 'BOULDER' | 'ROUTE' {
  return discipline === 'BOULDER' || discipline === 'BOARD' ? 'BOULDER' : 'ROUTE'
}

/** "7A (V6)": as entered, with the viewer's preferred-system equivalent when there is one. */
export function formatGrade(grade: Schemas['ClimbGrade'] | undefined): string {
  if (!grade?.label) {
    return '—'
  }
  return grade.display ? `${grade.label} (${grade.display})` : grade.label
}

/** "The Roof · 7A (V6)", or just the grade for unnamed climbs. */
export function climbLabel(climb: Schemas['ClimbResponse'] | undefined): string {
  if (!climb) {
    return '—'
  }
  return [climb.name, formatGrade(climb.grade)].filter(Boolean).join(' · ')
}
