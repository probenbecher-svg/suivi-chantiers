import type { Expense, PaymentStep, Project } from './types'
import { ACTIVE_STATUSES } from './types'

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const ttc = (ht: number, rate: number) => round2(ht * (1 + rate / 100))

export const stepAmount = (project: Project, step: PaymentStep) =>
  round2(ttc(project.amount_ht, project.vat_rate) * step.percent / 100)

export const stepReceived = (project: Project, step: PaymentStep) =>
  step.status === 'encaissee' ? (step.paid_amount ?? stepAmount(project, step)) : 0

export const isStepLate = (step: PaymentStep, today: string) =>
  step.status !== 'encaissee' && !!step.due_date && step.due_date < today

export interface Finance {
  billedHT: number
  billedTTC: number
  materialsHT: number
  subcontractHT: number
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

export function projectFinance(project: Project, steps: PaymentStep[], expenses: Expense[], today: string): Finance {
  const ps = steps.filter((s) => s.project_id === project.id)
  const ex = expenses.filter((e) => e.project_id === project.id)
  const billedHT = Number(project.amount_ht) || 0
  const billedTTC = ttc(billedHT, Number(project.vat_rate) || 0)
  const materialsHT = round2(ex.filter((e) => e.category === 'fournitures').reduce((s, e) => s + Number(e.amount_ht), 0))
  const subcontractHT = round2(ex.filter((e) => e.category === 'sous_traitance').reduce((s, e) => s + Number(e.amount_ht), 0))
  const costHT = round2(materialsHT + subcontractHT)
  const marginHT = round2(billedHT - costHT)
  const receivedTTC = round2(ps.reduce((s, st) => s + stepReceived(project, st), 0))
  const lateSteps = ps.filter((s) => isStepLate(s, today))
  return {
    billedHT,
    billedTTC,
    materialsHT,
    subcontractHT,
    costHT,
    marginHT,
    marginPct: billedHT > 0 ? (marginHT / billedHT) * 100 : 0,
    costRatio: billedHT > 0 ? (costHT / billedHT) * 100 : 0,
    receivedTTC,
    remainingTTC: round2(billedTTC - receivedTTC),
    calledTTC: round2(ps.filter((s) => s.status === 'appelee').reduce((s, st) => s + stepAmount(project, st), 0)),
    lateTTC: round2(lateSteps.reduce((s, st) => s + stepAmount(project, st), 0)),
    lateSteps,
    scheduledPercent: round2(ps.reduce((s, st) => s + Number(st.percent), 0)),
    receivedPct: billedTTC > 0 ? (receivedTTC / billedTTC) * 100 : 0,
  }
}

export interface PortfolioTotals extends Finance { count: number }

export function portfolio(projects: Project[], steps: PaymentStep[], expenses: Expense[], today: string): PortfolioTotals {
  const active = projects.filter((p) => ACTIVE_STATUSES.includes(p.status))
  const fs = active.map((p) => projectFinance(p, steps, expenses, today))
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
    materialsHT: sum('materialsHT'),
    subcontractHT: sum('subcontractHT'),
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
