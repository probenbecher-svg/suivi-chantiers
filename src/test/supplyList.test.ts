import { describe, expect, it } from 'vitest'
import { parseCsv, parseMoney, parseSheetUrl, parseSupplyRows, supplierFromLink, supplyTotal } from '../lib/supplyList'

describe('liste de fournitures', () => {
  it('lit les montants', () => {
    expect(parseMoney('2 000,00 €')).toBe(2000)
    expect(parseMoney('528')).toBe(528)
    expect(parseMoney('1,234.50')).toBe(1234.5)
    expect(parseMoney('à chiffrer')).toBeNull()
    expect(parseMoney('TBD avec menuisier')).toBeNull()
  })

  it('format « Item | Lien | (vide) | Prix | délais » avec TOTAL dans la colonne article', () => {
    const q = parseSupplyRows([
      ['', '', '', '', '', ''],
      ['Item', 'Lien', '', 'Prix', 'délais de livraison', 'm2'],
      ['Sol PAV ', 'https://www.surface-parquet.com/p.html', '', '720,00 €', 'reçu', '9'],
      ['Base cuisine', 'https://kitchen.planner.ikea.com/fr/x', '', '2 500,00 €', '', ''],
      ['Spots sdb (2)', 'IP69', '', '', '', ''],
      ['Colonne arrondie', '', '', 'à chiffrer', '', ''],
      ['WC', 'https://www.leroymerlin.fr/produits/wc.html', '', '140,00 €', '', ''],
      ['', '', '', '', '', ''],
      ['TOTAL', '', '', '3 360,00 €', '', ''],
    ])
    expect(q.items.map((i) => [i.name, i.price])).toEqual([['Sol PAV', 720], ['Base cuisine', 2500], ['Spots sdb (2)', null], ['Colonne arrondie', null], ['WC', 140]])
    expect(q.items[0].status).toBe('reçu')
    expect(q.items[0].link).toBe('https://www.surface-parquet.com/p.html')
    expect(q.sheetTotal).toBe(3360)
    expect(supplyTotal(q.items)).toBe(3360)
  })

  it('format « Item | Lien | Prix » avec intertitres et TOTAL dans une autre colonne', () => {
    const q = parseSupplyRows([
      ['Item', 'Lien', 'Prix', '', '', 'Notes'],
      ['Parquet', 'LIEN', '528,00 €', '', '', '11m2'],
      ['Facade', '', 'TBD avec menuisier', '', '', ''],
      ['Salle de bain : ', '', '', '', '', ''],
      ['Douche', 'LIEN', '260,00 €', '', '', ''],
      ['', 'TOTAL', '788,00 €', '', '', ''],
    ])
    expect(q.items.map((i) => [i.name, i.section, i.price])).toEqual([['Parquet', null, 528], ['Facade', null, null], ['Douche', 'Salle de bain', 260]])
    expect(q.sheetTotal).toBe(788)
  })

  it('devine les colonnes sans en-tête', () => {
    const q = parseSupplyRows([['Peinture', '120'], ['Enduit', '45,50 €']])
    expect(q.items.map((i) => i.price)).toEqual([120, 45.5])
    expect(q.warnings.length).toBe(1)
  })

  it('outils : CSV, lien Google Sheets, fournisseur', () => {
    expect(parseCsv('"Item","Prix"\n"Sol, chêne","720,00 €"\n')).toEqual([['Item', 'Prix'], ['Sol, chêne', '720,00 €']])
    expect(parseSheetUrl('https://docs.google.com/spreadsheets/d/1F4LCGC-5rCap35aE2nTLdUnbK83n34Fsn4OYiO2yH_Q/edit#gid=12')).toEqual({ id: '1F4LCGC-5rCap35aE2nTLdUnbK83n34Fsn4OYiO2yH_Q', gid: '12' })
    expect(supplierFromLink('https://www.leroymerlin.fr/produits/x.html')).toBe('Leroy Merlin')
    expect(supplierFromLink('https://kitchen.planner.ikea.com/fr/x')).toBe('IKEA')
    expect(supplierFromLink('https://www.boulanger.com/ref/1')).toBe('Boulanger')
  })
})

describe('liens Google Sheets acceptés', () => {
  const ID = '1LhzkYjIrxyGFQUzPmPIZ2AThTsAkIB8H_j7-tbF1TQg'
  it.each([
    [`https://docs.google.com/spreadsheets/d/${ID}/edit?usp=sharing`, { id: ID, gid: null }],
    [`https://docs.google.com/spreadsheets/d/${ID}/edit?usp=drivesdk&ouid=103013781452782332743`, { id: ID, gid: null }],
    [`https://docs.google.com/spreadsheets/u/0/d/${ID}/edit#gid=42`, { id: ID, gid: '42' }],
    [`https://drive.google.com/open?id=${ID}`, { id: ID, gid: null }],
    [`https://drive.google.com/file/d/${ID}/view`, { id: ID, gid: null }],
    [`  https://docs.google.com/spreadsheets/d/${ID}  `, { id: ID, gid: null }],
    ['https://docs.google.com/spreadsheets/d/e/2PACX-1vQabcdefghijklmnopqrstuvwxyz/pubhtml', { id: '2PACX-1vQabcdefghijklmnopqrstuvwxyz', gid: null, published: true }],
  ])('%s', (url, expected) => expect(parseSheetUrl(url)).toEqual(expected))
  it('refuse un lien qui n’est pas Google', () => expect(parseSheetUrl('https://www.leroymerlin.fr/x')).toBeNull())
})
