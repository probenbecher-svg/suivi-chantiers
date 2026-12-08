import { describe, expect, it } from 'vitest'
import { parseBobby, cleanCityLine } from '../lib/bobby'
import { parseQuote } from '../lib/quote'
import { itemsToLines } from '../lib/pdfLines'

// Reproduit la mise en page d’un devis Bobby (coordonnées réelles, données fictives).
const L = (page: number, y: number, ...parts: [number, string][]) => parts.map(([x, str]) => ({ x, y, str, page }))
const bobbyLines = () => itemsToLines([
  ...L(1, 831, [14, 'Devis'], [30, 'page 1 / 2'], [529, 'Numéro :'], [554, 'DE-2601-07']),
  ...L(1, 825, [17, 'Docusign Envelope ID: 00000000-0000-0000-0000-000000000000']),
  ...L(1, 797, [307, 'DEVIS'], [348, 'N°'], [365, 'DE-2601-07']),
  ...L(1, 783, [23, 'MON ENTREPRISE']),
  ...L(1, 782, [307, 'Date :'], [332, '11/06/2026']),
  ...L(1, 770, [307, 'Validité :'], [340, "jusqu'au 10/07/26"]),
  ...L(1, 720, [23, 'Date de début :'], [78, '07/09/2026'], [119, '|'], [123, 'Durée estimée :'], [180, '2'], [187, 'mois']),
  ...L(1, 705, [306, 'Mme DUPONT Alice']),
  ...L(1, 695, [306, '3 rue des Lilas']),
  ...L(1, 685, [306, '75 011 - Paris FRANCE']),
  ...L(1, 659, [306, 'L’adresse de facturation est identique au lieu d\'intervention.']),
  ...L(1, 570, [23, 'Objet du devis'], [79, ':'], [89, 'Lilas - rénovation salle de bains']),
  ...L(1, 547, [29, 'N°'], [59, 'Désignation'], [374, 'Qté'], [427, 'PU HT'], [504, 'Total HT'], [553, 'TVA']),
  ...L(1, 527, [29, '1'], [59, 'Préparation du site'], [518, '0,00']),
  ...L(1, 507, [29, '2'], [59, 'Démolition'], [503, '2'], [510, '490,00']),
  ...L(1, 487, [29, '2.1'], [59, 'Sols et murs'], [503, '1'], [510, '680,00']),
  ...L(1, 467, [59, 'Dépose carrelage'], [362, '1,0 ens'], [420, '1'], [426, '680,00'], [503, '1'], [510, '680,00'], [543, '10,0'], [560, '%']),
  ...L(1, 447, [29, '2.2'], [59, 'Gravats'], [510, '810,00']),
  ...L(1, 427, [29, '3'], [59, 'Plomberie'], [503, '5'], [510, '510,00']),
  ...L(1, 407, [59, 'Fourniture et pose d\'un WC'], [370, '1,0 u'], [426, '980,00'], [510, '980,00'], [543, '10,0'], [560, '%']),
  ...L(2, 546, [313, 'Total HT'], [533, '8 000,00']),
  ...L(2, 544, [23, 'Acompte à la commande de 30 %']),
  ...L(2, 526, [313, 'Total TVA 10 %'], [537, '800,00']),
  ...L(2, 507, [313, 'Total TTC'], [533, '8 800,00']),
  ...L(2, 467, [313, 'Acompte'], [346, '(30 %)'], [533, '2 640,00']),
  ...L(2, 310, [419, 'Signature du Client']),
  ...L(2, 247, [360, '14/09/2026']),
  ...L(2, 245, [345, 'Le : ......./......./.......']),
])

describe('import Bobby', () => {
  it('nettoie la ligne code postal / ville', () => {
    expect(cleanCityLine('75 012 - Paris FRANCE')).toBe('75012 Paris')
    expect(cleanCityLine('92 110 - Clichy')).toBe('92110 Clichy')
  })

  it('extrait en-tête, client, lots, totaux et signature', () => {
    const q = parseBobby(bobbyLines())
    expect(q.source).toBe('bobby')
    expect(q.quoteNumber).toBe('DE-2601-07')
    expect(q.quoteDate).toBe('2026-06-11')
    expect(q.validUntil).toBe('2026-07-10')
    expect(q.startDate).toBe('2026-09-07')
    expect(q.endDate).toBe('2026-11-07')
    expect(q.siteName).toBe('Lilas - rénovation salle de bains')
    expect(q.clientName).toBe('Mme DUPONT Alice')
    expect(q.clientAddress).toBe('3 rue des Lilas, 75011 Paris')
    expect(q.siteAddress).toBe(q.clientAddress)
    // Lots de 1er niveau seulement, lot à 0 € ignoré, sous-lots 2.1 / 2.2 inclus dans le 2.
    expect(q.lots).toEqual([{ name: 'Démolition', amountHT: 2490 }, { name: 'Plomberie', amountHT: 5510 }])
    expect(q.totalHT).toBe(8000)
    expect(q.vatRate).toBe(10)
    expect(q.totalTTC).toBe(8800)
    expect(q.depositPercent).toBe(30)
    expect(q.signed).toBe(true)
    expect(q.signedDate).toBe('2026-09-14')
    expect(q.warnings).toEqual([])
  })

  it('reconnaît automatiquement le format', () => {
    expect(parseQuote(bobbyLines()).source).toBe('bobby')
    const costructor = itemsToLines([
      ...L(1, 780, [400, 'En date du :'], [480, '12/11/2026']),
      ...L(1, 700, [200, 'CHANTIER'], [380, 'CLIENT']),
      ...L(1, 500, [300, 'Total HT'], [500, '8 000,00 €']),
    ])
    expect(parseQuote(costructor).source).toBe('costructor')
  })
})
