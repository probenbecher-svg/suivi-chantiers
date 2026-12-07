import { describe, expect, it } from 'vitest'
import { projectFinance, portfolio, marginAlert, stepAmount } from '../lib/calc'
import { googleEmbed } from '../lib/google'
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
