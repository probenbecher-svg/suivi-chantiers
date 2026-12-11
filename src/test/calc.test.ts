import { describe, expect, it } from 'vitest'
import { projectFinance, portfolio, marginAlert, stepAmount, subcontractStatus, upcomingCollections } from '../lib/calc'
import { googleEmbed } from '../lib/google'
import { fromMode, toMode } from '../lib/amount'
import type { Expense, PaymentStep, Project } from '../lib/types'

const p: Project = { id: 'p1', name: 'Clichy', client_name: null, address: null, status: 'en_cours', quote_number: null, quote_date: null, start_date: null, end_date: null, amount_ht: 31940, vat_rate: 10, progress: 0, notes: null }
const step = (id: string, percent: number, status: PaymentStep['status'], due: string | null = null): PaymentStep =>
  ({ id, project_id: 'p1', position: 0, label: id, percent, due_date: due, status, paid_date: null, paid_amount: null, method: null })
const exp = (category: Expense['category'], ht: number): Expense =>
  ({ id: Math.random() + '', project_id: 'p1', category, supplier: null, description: null, date: '2026-12-01', amount_ht: ht, vat_rate: 20, lot: null, paid: true, receipt_path: null })

describe('finances', () => {
  const steps = [step('a', 50, 'encaissee'), step('b', 20, 'appelee', '2026-12-01'), step('c', 20, 'a_appeler'), step('d', 10, 'a_appeler')]
  const expenses = [exp('fournitures', 8000), exp('sous_traitance', 12000)]
  const f = projectFinance(p, steps, expenses, '2026-12-07')
  it('calcule TTC, coûts et marge', () => {
    expect(f.billedTTC).toBe(35134)
    expect(f.costHT).toBe(20000)
    expect(f.marginHT).toBe(11940)
    expect(f.marginPct).toBeCloseTo(37.38, 1)
  })
  it('calcule les encaissements et retards', () => {
    expect(stepAmount(p, steps[0])).toBe(17567)
    expect(f.receivedTTC).toBe(17567)
    expect(f.remainingTTC).toBe(17567)
    expect(f.lateSteps.map((s) => s.id)).toEqual(['b'])
    expect(f.lateTTC).toBe(7026.8)
    expect(f.scheduledPercent).toBe(100)
  })
  it('alerte marge sous le seuil seulement avec des coûts', () => {
    expect(marginAlert(f, 20)).toBe(false)
    expect(marginAlert(projectFinance(p, [], [exp('fournitures', 28000)], '2026-12-07'), 20)).toBe(true)
    expect(marginAlert(projectFinance(p, [], [], '2026-12-07'), 20)).toBe(false)
  })
  it('agrège uniquement les chantiers actifs', () => {
    const t = portfolio([p, { ...p, id: 'p2', status: 'prospect' }], steps, expenses, '2026-12-07')
    expect(t.count).toBe(1)
    expect(t.billedHT).toBe(31940)
  })
})

describe('liens Google', () => {
  it('convertit Docs, Sheets, dossiers Drive', () => {
    expect(googleEmbed('https://docs.google.com/document/d/ABC_1/edit?usp=sharing').embedUrl).toBe('https://docs.google.com/document/d/ABC_1/preview')
    expect(googleEmbed('https://docs.google.com/spreadsheets/d/XYZ/edit#gid=0').kind).toBe('sheet')
    expect(googleEmbed('https://drive.google.com/drive/folders/FOLD123?usp=drive_link').embedUrl).toBe('https://drive.google.com/embeddedfolderview?id=FOLD123#grid')
    expect(googleEmbed('https://drive.google.com/file/d/F1/view').embedUrl).toBe('https://drive.google.com/file/d/F1/preview')
  })
})

describe('encaissements à venir', () => {
  it('répartit les acomptes non encaissés par mois, retards à part', () => {
    const steps: PaymentStep[] = [
      { ...{ id: 'a', project_id: 'p1', position: 0, label: 'a', percent: 50, due_date: '2026-11-20', status: 'appelee', paid_date: null, paid_amount: null, method: null } },
      { ...{ id: 'b', project_id: 'p1', position: 1, label: 'b', percent: 20, due_date: '2026-12-20', status: 'a_appeler', paid_date: null, paid_amount: null, method: null } },
      { ...{ id: 'c', project_id: 'p1', position: 2, label: 'c', percent: 20, due_date: '2026-12-01', status: 'encaissee', paid_date: null, paid_amount: null, method: null } },
      { ...{ id: 'd', project_id: 'p1', position: 3, label: 'd', percent: 10, due_date: null, status: 'a_appeler', paid_date: null, paid_amount: null, method: null } },
    ]
    const r = upcomingCollections([p], steps, '2026-12-08', 3)
    expect(r.buckets.map((b) => b.key)).toEqual(['late', '2026-12', '2027-01', '2027-02'])
    expect(r.buckets[0].amount).toBe(17567)
    expect(r.buckets[1].amount).toBe(7026.8)
    expect(r.undated).toBe(3513.4)
  })
})

describe('travaux supplémentaires (TS)', () => {
  const ts = (id: string, ht: number, status: PaymentStep['status'], due: string | null = null, vat: number | null = 20): PaymentStep =>
    ({ id, project_id: 'p1', kind: 'ts', position: 9, label: id, percent: 0, amount_ht: ht, vat_rate: vat, due_date: due, status, paid_date: null, paid_amount: null, method: null })
  const steps = [step('a', 50, 'encaissee'), step('b', 50, 'a_appeler'), ts('t1', 1000, 'encaissee'), ts('t2', 500, 'appelee', '2026-12-01', null)]
  const f = projectFinance(p, steps, [exp('fournitures', 8000)], '2026-12-07')
  it('s’ajoutent au facturé et à la marge', () => {
    expect(f.quoteHT).toBe(31940)
    expect(f.extrasHT).toBe(1500)
    expect(f.billedHT).toBe(33440)
    expect(f.marginHT).toBe(25440)
    expect(stepAmount(p, steps[2])).toBe(1200)
    expect(stepAmount(p, steps[3])).toBe(550) // TVA du chantier par défaut
    expect(f.billedTTC).toBe(35134 + 1200 + 550)
  })
  it('se suivent comme des acomptes sans fausser le % de l’échéancier', () => {
    expect(f.scheduledPercent).toBe(100)
    expect(f.receivedTTC).toBe(17567 + 1200)
    expect(f.remainingTTC).toBe(17567 + 550)
    expect(f.lateSteps.map((s) => s.id)).toEqual(['t2'])
    expect(f.lateTTC).toBe(550)
  })
})

describe('saisie en %, HT ou TTC', () => {
  // devis 31 940 € HT, TVA 10 % → 35 134 € TTC
  it('convertit un acompte saisi en TTC en % sans perdre de centimes', () => {
    const v = fromMode(10000, 'ttc', 10, 31940)
    expect(v.ttc).toBe(10000)
    expect(v.ht).toBe(9090.91)
    expect(v.pct).toBe(28.462458)
    expect(stepAmount(p, step('x', v.pct, 'a_appeler'))).toBe(10000)
  })
  it('convertit une saisie HT et en %', () => {
    expect(fromMode(3194, 'ht', 10, 31940)).toEqual({ ht: 3194, ttc: 3513.4, pct: 10 })
    expect(fromMode(20, 'pct', 10, 31940)).toEqual({ ht: 6388, ttc: 7026.8, pct: 20 })
  })
  it('affiche un montant HT dans chaque unité', () => {
    expect(toMode(6388, 'pct', 10, 31940)).toBe(20)
    expect(toMode(6388, 'ttc', 10, 31940)).toBe(7026.8)
    expect(toMode(6388, 'ht', 10, 0)).toBe(6388)
    expect(toMode(6388, 'pct', 10, 0)).toBe(0)
  })
})

describe('sous-traitance', () => {
  const sc = (id: string, ht: number) => ({ id, project_id: 'p1', name: id, description: null, amount_ht: ht, vat_rate: 0, lot: null })
  const pay = (sid: string | null, ht: number): Expense => ({ ...exp('sous_traitance', ht), vat_rate: 0, subcontract_id: sid })
  const contracts = [sc('elec', 12000), sc('plomb', 8000)]
  const ex = [pay('elec', 3600), pay('elec', 2400), pay('plomb', 9000), pay(null, 500), exp('fournitures', 1000)]
  it('calcule payé et reste à payer par sous-traitant', () => {
    const s = subcontractStatus(contracts[0], ex)
    expect([s.paidHT, s.restHT, s.paidPct]).toEqual([6000, 6000, 50])
    expect(subcontractStatus(contracts[1], ex).restHT).toBe(-1000)
  })
  it('compte le budget engagé dans la marge (ou le payé s’il dépasse)', () => {
    const f = projectFinance(p, [], ex, '2026-12-07', contracts)
    expect(f.subcontractHT).toBe(12000 + 9000 + 500)
    expect(f.subcontractPaidHT).toBe(15500)
    expect(f.subcontractRestHT).toBe(6000)
    expect(f.materialsHT).toBe(1000)
    expect(f.costHT).toBe(22500)
  })
  it('reste compatible sans contrats', () => {
    expect(projectFinance(p, [], ex, '2026-12-07').subcontractHT).toBe(15500)
  })
})

