import type { Schemas } from '../../api/client'

export type PhaseType = Schemas['CreatePhase']['type']
export type SessionType = Schemas['CreateSession']['sessionType']
export type PlanStatus = NonNullable<Schemas['CreatePlan']['status']>

export const PHASE_TYPES: PhaseType[] = ['BASE', 'STRENGTH', 'POWER', 'POWER_ENDURANCE', 'PEAK', 'DELOAD', 'RECOVERY', 'TRIP', 'OTHER']

export const SESSION_TYPES: SessionType[] = [
  'HANGBOARD',
  'LIMIT_BOULDERING',
  'POWER',
  'POWER_ENDURANCE',
  'ENDURANCE_ARC',
  'STRENGTH',
  'MOBILITY',
  'ROUTE_VOLUME',
  'OUTDOOR',
  'TRIP_DAY',
  'REST',
  'OTHER',
]

export const PLAN_STATUSES: PlanStatus[] = ['DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED']

/** Empty form fields become undefined (omitted), numbers are parsed. */
export const optionalNumber = (value: string) => (value.trim() === '' ? undefined : Number(value))
export const optionalText = (value: string) => (value.trim() === '' ? undefined : value.trim())
