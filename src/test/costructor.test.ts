import { describe, expect, it } from 'vitest'
import { parseCostructor, parseAmount, addDuration } from '../lib/costructor'
import { itemsToLines } from '../lib/pdfLines'

const L = (y: number, ...parts: [number, string][]) => parts.map(([x, str]) => ({ x, y, str, page: 1 }))

describe('import Costructor', () => {
  it('lit montants et durées', () => {
    expect(parseAmount('31 940,00 €')).toBe(31940)
    expect(parseAmount('1 080,00')).toBe(1080)
    expect(addDuration('2026-11-23', 3, 'mois')).toBe('2027-02-23')
  })
  it('extrait les informations principales', () => {
    const lines = itemsToLines([
      ...L(800, [400, 'DEVIS']), ...L(790, [400, 'n° D-112026-06 / Rév. #5']),
      ...L(780, [400, 'En date du :'], [480, '12/11/2026']),
      ...L(770, [400, 'Début des travaux :'], [480, '23/11/2026']),
      ...L(760, [400, 'Durée estimée :'], [480, '3 mois']),
      ...L(700, [200, 'CHANTIER'], [380, 'CLIENT']),
      ...L(690, [200, 'Clichy'], [380, 'ATOM CAPITAL']),
      ...L(680, [200, '21 rue de Clichy'], [380, '15 rue Pigalle']),
      ...L(600, [300, 'Plomberie : 5 610,00 €']),
      ...L(590, [300, 'Peinture : 2 390,00 €']),
      ...L(500, [300, 'Total HT'], [500, '8 000,00 €']),
      ...L(490, [300, 'TVA 10 %'], [500, '800,00 €']),
      ...L(480, [300, 'Total TTC'], [500, '8 800,00 €']),
      ...L(470, [10, 'TVA : FR11944879360']),
    ])
    const q = parseCostructor(lines)
    expect(q.quoteNumber).toBe('D-112026-06')
    expect(q.startDate).toBe('2026-11-23')
    expect(q.endDate).toBe('2027-02-23')
    expect(q.siteName).toBe('Clichy')
    expect(q.clientName).toBe('ATOM CAPITAL')
    expect(q.lots).toEqual([{ name: 'Plomberie', amountHT: 5610 }, { name: 'Peinture', amountHT: 2390 }])
    expect(q.totalHT).toBe(8000)
    expect(q.vatRate).toBe(10)
    expect(q.totalTTC).toBe(8800)
    expect(q.warnings).toEqual([])
  })
})
