import type { Schemas } from '../api/client'

/** "HANGBOARD" → "Hangboard", "LIMIT_BOULDERING" → "Limit bouldering" */
export function humanize(value: string | undefined): string {
  if (!value) {
    return ''
  }
  const words = value.toLowerCase().replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * A compact description of one set, prescribed (a dose) or performed, e.g. "5 reps · +10 kg · 20 mm half
 * crimp · 7 s".
 */
export function formatDose(dose: Schemas['Dose'] | Schemas['Performance'] | undefined): string {
  if (!dose) {
    return '—'
  }
  const parts: string[] = []
  if (dose.reps != null) {
    parts.push(`${dose.reps} rep${dose.reps === 1 ? '' : 's'}`)
  }
  const load = formatLoad(dose.loadType, dose.loadValue)
  if (load) {
    parts.push(load)
  }
  if (dose.edgeMm != null || dose.gripType) {
    parts.push([dose.edgeMm != null ? `${dose.edgeMm} mm` : '', humanize(dose.gripType).toLowerCase()].join(' ').trim())
  }
  if (dose.durationSeconds != null) {
    parts.push(`${dose.durationSeconds} s`)
  }
  if (dose.tempo) {
    parts.push(`tempo ${dose.tempo}`)
  }
  const rpe = 'rpe' in dose ? dose.rpe : 'targetRpe' in dose ? dose.targetRpe : undefined
  if (rpe != null) {
    parts.push(`RPE ${rpe}`)
  }
  return parts.length ? parts.join(' · ') : '—'
}

function formatLoad(type: Schemas['Dose']['loadType'], value: number | undefined): string | undefined {
  switch (type) {
    case 'BODYWEIGHT':
      return 'bodyweight'
    case 'ADDED_KG':
      return value != null ? `+${value} kg` : 'added load'
    case 'ASSISTED_KG':
      return value != null ? `−${value} kg assist` : 'assisted'
    case 'PERCENT_BODYWEIGHT':
      return value != null ? `${value}% BW` : '% BW'
    case 'PERCENT_MAX':
      return value != null ? `${value}% max` : '% max'
    case 'RPE':
      return value != null ? `@ RPE ${value}` : 'by RPE'
    default:
      return undefined
  }
}

const WARNINGS: Record<string, string> = {
  'no-matching-test': 'no matching test',
  'bodyweight-max': 'max was bodyweight',
  'no-body-weight': 'no body weight set',
}

/** " ≈ +16 kg" for a resolved percentage load, or why it couldn't be resolved; empty for plain loads. */
export function formatResolved(resolved: Schemas['ResolvedLoad'] | undefined): string {
  if (!resolved) {
    return ''
  }
  if (resolved.valueKg == null) {
    return ` (${WARNINGS[resolved.warning ?? ''] ?? 'unresolved'})`
  }
  const sign = resolved.loadType === 'ASSISTED_KG' ? '−' : '+'
  return ` ≈ ${sign}${resolved.valueKg} kg`
}
