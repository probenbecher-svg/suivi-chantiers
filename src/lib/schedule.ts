import type { ScheduleTemplateStep } from './types'

/** Répartit les échéances : 1re au démarrage, dernière à la fin prévue, les autres réparties entre les deux. */
export function scheduleDates(steps: ScheduleTemplateStep[], start: string | null, end: string | null): (string | null)[] {
  if (!start) return steps.map(() => null)
  if (!end || steps.length < 2) return steps.map((_, i) => (i === 0 ? start : null))
  const a = new Date(start + 'T12:00:00Z').getTime()
  const b = new Date(end + 'T12:00:00Z').getTime()
  return steps.map((_, i) => new Date(a + ((b - a) * i) / (steps.length - 1)).toISOString().slice(0, 10))
}
