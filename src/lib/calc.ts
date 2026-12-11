import type { Expense, PaymentStep, Project, Subcontract } from './types'
import { ACTIVE_STATUSES } from './types'

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const ttc = (ht: number, rate: number) => round2(ht * (1 + rate / 100))

export const isTS = (step: Pick<PaymentStep, 'kind'>) => step.kind === 'ts'

/** Montant TTC attendu : % du devis initial pour un acompte, montant propre pour un TS. */
export const stepAmount = (project: Project, step: PaymentStep) =>
  isTS(step)
    ? ttc(Number(step.amount_ht) || 0, Number(step.vat_rate ?? project.vat_rate) || 0)
    : round2(ttc(project.amount_ht, project.vat_rate) * step.percent / 100)

export const stepReceived = (project: Project, step: PaymentStep) =>
  step.status === 'encaissee' ? (step.paid_amount ?? stepAmount(project, step)) : 0

export const isStepLate = (step: PaymentStep, today: string) =>
  step.status !== 'encaissee' && !!step.due_date && step.due_date < today

export interface SubcontractStatus { budgetHT: number; budgetTTC: number; paidHT: number; paidTTC: number; restHT: number; restTTC: number; paidPct: number; payments: Expense[] }

/** Budget, payé et reste à payer d’un sous-traitant (HT et TTC). */
export function subcontractStatus(sc: Subcontract, expenses: Expense[]): SubcontractStatus {
  const payments = expenses.filter((e) => e.subcontract_id === sc.id).sort((a, b) => a.date.localeCompare(b.date) || (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const budgetHT = Number(sc.amount_ht) || 0
  const budgetTTC = ttc(budgetHT, Number(sc.vat_rate) || 0)
  const paidHT = round2(payments.reduce((s, e) => s + Number(e.amount_ht), 0))
  const paidTTC = round2(payments.reduce((s, e) => s + ttc(Number(e.amount_ht), Number(e.vat_rate)), 0))
  return { budgetHT, budgetTTC, paidHT, paidTTC, restHT: round2(budgetHT - paidHT), restTTC: round2(budgetTTC - paidTTC), paidPct: budgetHT > 0 ? (paidHT / budgetHT) * 100 : 0, payments }
}

export interface Finance {
  /** Devis initial + travaux supplémentaires. */
  billedHT: number
  billedTTC: number
  quoteHT: number
  extrasHT: number
  extrasTTC: number
  materialsHT: number
  /** Sous-traitance engagée : budgets des contrats (ou payé s’il dépasse) + paiements non rattachés. */
  subcontractHT: number
  subcontractPaidHT: number
  /** Reste à payer aux sous-traitants (contrats). */
  subcontractRestHT: number
  subcontractRestTTC: number
  costHT: number
  marginHT: number
  marginPct: number
  costRatio: number // coûts / facturé
  receivedTTC: number
  remainingTTC: number
  calledTTC: number // appelé non encaissé
  lateTTC: number
  lateSteps: PaymentStep[]
  scheduledPercent: number
  receivedPct: number
}

export function projectFinance(project: Project, steps: PaymentStep[], expenses: Expense[], today: string, subcontracts: Subcontract[] = []): Finance {
  const ps = steps.filter((s) => s.project_id === project.id)
  const ex = expenses.filter((e) => e.project_id === project.id)
  const scs = subcontracts.filter((c) => c.project_id === project.id)
  const scIds = new Set(scs.map((c) => c.id))
  const st = scs.map((c) => subcontractStatus(c, ex))
  const unlinkedST = ex.filter((e) => e.category === 'sous_traitance' && !(e.subcontract_id && scIds.has(e.subcontract_id))).reduce((s, e) => s + Number(e.amount_ht), 0)
  const quoteHT = Number(project.amount_ht) || 0
  const ts = ps.filter(isTS)
  const extrasHT = round2(ts.reduce((s, st) => s + (Number(st.amount_ht) || 0), 0))
  const extrasTTC = round2(ts.reduce((s, st) => s + stepAmount(project, st), 0))
  const billedHT = round2(quoteHT + extrasHT)
  const billedTTC = round2(ttc(quoteHT, Number(project.vat_rate) || 0) + extrasTTC)
  const subcontractPaidHT = round2(ex.filter((e) => e.category === 'sous_traitance' || (e.subcontract_id && scIds.has(e.subcontract_id))).reduce((s, e) => s + Number(e.amount_ht), 0))
  const subcontractHT = round2(unlinkedST + st.reduce((s, x) => s + Math.max(x.budgetHT, x.paidHT), 0))
  const materialsOnly = round2(ex.filter((e) => e.category === 'fournitures' && !(e.subcontract_id && scIds.has(e.subcontract_id))).reduce((s, e) => s + Number(e.amount_ht), 0))
  const costHT = round2(materialsOnly + subcontractHT)
  const marginHT = round2(billedHT - costHT)
  const receivedTTC = round2(ps.reduce((s, st) => s + stepReceived(project, st), 0))
  const lateSteps = ps.filter((s) => isStepLate(s, today))
  return {
    billedHT,
    billedTTC,
    quoteHT,
    extrasHT,
    extrasTTC,
    materialsHT: materialsOnly,
    subcontractHT,
    subcontractPaidHT,
    subcontractRestHT: round2(st.reduce((s, x) => s + Math.max(0, x.restHT), 0)),
    subcontractRestTTC: round2(st.reduce((s, x) => s + Math.max(0, x.restTTC), 0)),
    costHT,
    marginHT,
    marginPct: billedHT > 0 ? (marginHT / billedHT) * 100 : 0,
    costRatio: billedHT > 0 ? (costHT / billedHT) * 100 : 0,
    receivedTTC,
    remainingTTC: round2(billedTTC - receivedTTC),
    calledTTC: round2(ps.filter((s) => s.status === 'appelee').reduce((s, st) => s + stepAmount(project, st), 0)),
    lateTTC: round2(lateSteps.reduce((s, st) => s + stepAmount(project, st), 0)),
    lateSteps,
    scheduledPercent: round2(ps.filter((s) => !isTS(s)).reduce((s, st) => s + Number(st.percent), 0)),
    receivedPct: billedTTC > 0 ? (receivedTTC / billedTTC) * 100 : 0,
  }
}

export interface PortfolioTotals extends Finance { count: number }

export function portfolio(projects: Project[], steps: PaymentStep[], expenses: Expense[], today: string, subcontracts: Subcontract[] = []): PortfolioTotals {
  const active = projects.filter((p) => ACTIVE_STATUSES.includes(p.status))
  const fs = active.map((p) => projectFinance(p, steps, expenses, today, subcontracts))
  const sum = (k: keyof Finance) => round2(fs.reduce((s, f) => s + (f[k] as number), 0))
  const billedHT = sum('billedHT')
  const costHT = sum('costHT')
  const marginHT = round2(billedHT - costHT)
  const billedTTC = sum('billedTTC')
  const receivedTTC = sum('receivedTTC')
  return {
    count: active.length,
    billedHT,
    billedTTC,
    quoteHT: sum('quoteHT'),
    extrasHT: sum('extrasHT'),
    extrasTTC: sum('extrasTTC'),
    materialsHT: sum('materialsHT'),
    subcontractHT: sum('subcontractHT'),
    subcontractPaidHT: sum('subcontractPaidHT'),
    subcontractRestHT: sum('subcontractRestHT'),
    subcontractRestTTC: sum('subcontractRestTTC'),
    costHT,
    marginHT,
    marginPct: billedHT > 0 ? (marginHT / billedHT) * 100 : 0,
    costRatio: billedHT > 0 ? (costHT / billedHT) * 100 : 0,
    receivedTTC,
    remainingTTC: sum('remainingTTC'),
    calledTTC: sum('calledTTC'),
    lateTTC: sum('lateTTC'),
    lateSteps: fs.flatMap((f) => f.lateSteps),
    scheduledPercent: 0,
    receivedPct: billedTTC > 0 ? (receivedTTC / billedTTC) * 100 : 0,
  }
}

/** Alerte marge : seulement si des coûts ont été saisis (sinon la marge vaut 100 %). */
export const marginAlert = (f: Finance, threshold: number) => f.costHT > 0 && f.billedHT > 0 && f.marginPct < threshold

export interface CollectionBucket { key: string; label: string; amount: number; count: number; late?: boolean }

/**
 * Encaissements attendus (TTC, acomptes et TS non encaissés des chantiers actifs) : retards, puis les `months` prochains mois.
 * Les échéances sans date sont comptées à part.
 */
export function upcomingCollections(projects: Project[], steps: PaymentStep[], today: string, months = 6) {
  const active = new Map(projects.filter((p) => ACTIVE_STATUSES.includes(p.status)).map((p) => [p.id, p]))
  const start = new Date(today.slice(0, 7) + '-01T12:00:00Z')
  const buckets: CollectionBucket[] = [{ key: 'late', label: 'En retard', amount: 0, count: 0, late: true }]
  for (let i = 0; i < months; i++) {
    const d = new Date(start); d.setUTCMonth(d.getUTCMonth() + i)
    const label = d.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' }).replace('.', '')
    buckets.push({ key: d.toISOString().slice(0, 7), label, amount: 0, count: 0 })
  }
  let undated = 0
  let later = 0
  for (const s of steps) {
    const p = active.get(s.project_id)
    if (!p || s.status === 'encaissee') continue
    const amt = stepAmount(p, s)
    if (!s.due_date) { undated += amt; continue }
    const b = s.due_date < today ? buckets[0] : buckets.find((x) => x.key === s.due_date!.slice(0, 7))
    if (b) { b.amount = round2(b.amount + amt); b.count++ } else later += amt
  }
  return { buckets, undated: round2(undated), later: round2(later) }
}
