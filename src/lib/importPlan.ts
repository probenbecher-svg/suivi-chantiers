// Préparation d’un chantier à partir d’un devis lu (statut, échéancier, acomptes déjà encaissés).
import type { ParsedQuote } from './quoteCommon'
import type { ProjectStatus, ScheduleTemplateStep } from './types'
import { round2 } from './quoteCommon'

/** Statut proposé : signé → « En cours » si les travaux ont commencé, sinon « Signé » ; non signé → « Devis envoyé ». */
export function suggestedStatus(q: ParsedQuote, today: string): ProjectStatus {
  if (!q.signed) return 'devis_envoye'
  return q.startDate && q.startDate <= today ? 'en_cours' : 'signe'
}

/**
 * Adapte l’échéancier par défaut à l’acompte prévu par le devis : la 1re étape prend le % du devis,
 * les suivantes se partagent le reste au prorata (total toujours = 100 %).
 */
export function scheduleForQuote(template: ScheduleTemplateStep[], depositPercent?: number): ScheduleTemplateStep[] {
  if (!template.length || depositPercent === undefined || depositPercent <= 0 || depositPercent >= 100 || template[0].percent === depositPercent)
    return template.map((s) => ({ ...s }))
  const rest = template.slice(1)
  const restTotal = rest.reduce((s, x) => s + x.percent, 0)
  const out: ScheduleTemplateStep[] = [{ label: template[0].label, percent: depositPercent }]
  if (!rest.length) { out.push({ label: 'Solde', percent: round2(100 - depositPercent) }); return out }
  let used = depositPercent
  rest.forEach((s, i) => {
    const p = i === rest.length - 1 ? round2(100 - used) : round2(restTotal ? (s.percent / restTotal) * (100 - depositPercent) : (100 - depositPercent) / rest.length)
    used = round2(used + p)
    out.push({ label: s.label, percent: p })
  })
  return out
}
