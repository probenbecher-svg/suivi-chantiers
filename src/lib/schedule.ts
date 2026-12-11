import type { ScheduleTemplateStep } from './types'

/** Répartit les échéances : 1re au démarrage, dernière à la fin prévue, les autres réparties entre les deux. */
export function scheduleDates(steps: ScheduleTemplateStep[], start: string | null, end: string | null): (string | null)[] {
  if (!start) return steps.map(() => null)
  if (!end || steps.length < 2) return steps.map((_, i) => (i === 0 ? start : null))
  const a = new Date(start + 'T12:00:00Z').getTime()
  const b = new Date(end + 'T12:00:00Z').getTime()
  return steps.map((_, i) => new Date(a + ((b - a) * i) / (steps.length - 1)).toISOString().slice(0, 10))
}

/**
 * Recale les échéances non encaissées sur les dates du chantier (même répartition qu’à la création).
 * Les acomptes déjà encaissés gardent leur date ; les factures de TS ne sont pas concernées.
 * Renvoie uniquement les échéances dont la date change.
 */
export function realignSteps<T extends { id: string; position: number; status: string; due_date: string | null; kind?: string }>(
  steps: T[], start: string | null, end: string | null,
): { id: string; due_date: string | null }[] {
  if (!start) return []
  const sorted = steps.filter((s) => s.kind !== 'ts').sort((a, b) => a.position - b.position)
  const dates = scheduleDates(sorted.map(() => ({ label: '', percent: 0 })), start, end)
  return sorted
    .map((s, i) => ({ s, d: dates[i] }))
    .filter(({ s, d }) => s.status !== 'encaissee' && d !== null && d !== s.due_date)
    .map(({ s, d }) => ({ id: s.id, due_date: d }))
}
