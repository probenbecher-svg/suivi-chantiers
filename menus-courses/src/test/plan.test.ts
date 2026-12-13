import { describe, expect, it } from 'vitest'
import { emptyDB, type DB } from '../lib/types'
import { balanceOf, checksOf, listChanges, needsFor, portionsOf, settingsOf, slotsFor } from '../lib/plan'
import { sumParts, parseNum } from '../lib/qty'
import { weekDates, weekId, ymd } from '../lib/dates'

const base = (): DB => {
  const db = emptyDB()
  db.shops.boucher = { name: 'Boucher', group: 'Marché', order: 1 }
  db.shops.auchan = { name: 'Auchan', order: 2 }
  db.products.veau = { name: 'Veau', shop: 'boucher' }
  db.products.riz = { name: 'Riz', shop: 'auchan', pantry: true, stock: 'ok' }
  db.products.sel = { name: 'Sel', shop: 'auchan', pantry: true, stock: 'vide' }
  db.recipes.r1 = { name: 'Blanquette', servings: 4, tags: ['viande-rouge'], ings: [{ name: 'Veau', q: '800', u: 'g' }, { name: 'Carottes', q: '4' }, { name: 'Riz', q: '250', u: 'g' }] }
  db.recipes.r2 = { name: 'Saumon', servings: 2, tags: ['poisson', 'poisson-gras'], ings: [{ name: 'Saumon', q: '2' }, { name: 'veau', q: '0,2', u: 'kg' }] }
  return db
}

describe('foyer et semaine', () => {
  it('2 adultes + un enfant de 3 ans = 2,5 portions', () => {
    expect(portionsOf(settingsOf(emptyDB()))).toBe(2.5)
  })
  it('semaine du samedi au vendredi par défaut', () => {
    expect(weekId(new Date(2026, 11, 13), 6)).toBe('2026-12-12') // dimanche 13 → samedi 12
    expect(weekId(new Date(2026, 11, 12), 6)).toBe('2026-12-12')
    expect(weekId(new Date(2026, 11, 18), 6)).toBe('2026-12-12') // vendredi
    expect(weekDates('2026-12-12')).toHaveLength(7)
  })
  it('soir en semaine, midi et soir le week-end', () => {
    const s = settingsOf(emptyDB())
    expect(slotsFor(s, '2026-12-14')).toEqual(['soir']) // lundi
    expect(slotsFor(s, '2026-12-12')).toEqual(['midi', 'soir']) // samedi
  })
})

describe('quantités', () => {
  it('lit les nombres français et les fractions', () => {
    expect(parseNum('0,5')).toBe(0.5)
    expect(parseNum('1/2')).toBe(0.5)
    expect(parseNum('une pincée')).toBeNaN()
  })
  it('additionne g et kg, arrondit et affiche en kg', () => {
    expect(sumParts([{ q: '800', u: 'g' }, { q: '0,5', u: 'kg' }])).toBe('1,3 kg')
    expect(sumParts([{ q: '4', f: 2.5 / 4 }])).toBe('2,5')
    expect(sumParts([{ q: '3', f: 2.5 / 4 }])).toBe('2') // 1,875 → 2
    expect(sumParts([{ q: '1 pincée' }, { q: '2', u: 'gousses' }])).toBe('2 gousses + 1 pincée')
  })
})

describe('liste de courses', () => {
  const W = '2026-12-12'
  const plan = (db: DB) => {
    db.weeks[W] = { days: {
      '2026-12-12': { midi: { t: 'Blanquette', r: 'r1' }, soir: { t: 'Saumon', r: 'r2', p: 3 } },
      '2026-12-14': { soir: { t: 'Blanquette', r: 'r1', p: 4 } },
      '2026-12-15': { soir: { t: 'Pizza du vendredi' } },
    } }
    return db
  }
  it('ajuste les portions, cumule, déduit le placard et ajoute ce qui manque au placard', () => {
    const { needs, skipped } = needsFor(plan(base()), W)
    const by = Object.fromEntries(needs.map((n) => [n.name, n]))
    // Blanquette pour 2,5 (500 g) + pour 4 (800 g) + saumon : 0,2 kg × 3/2 (300 g)
    expect(by.Veau.qty).toBe('1,6 kg')
    expect(by.Veau.shop).toBe('boucher')
    expect(by.Carottes.qty).toBe('6,5') // 2,5 + 4
    expect(by.Saumon.qty).toBe('3')
    expect(by.Riz).toBeUndefined()
    expect(skipped).toEqual(['Riz'])
    expect(by.Sel.src).toBe('placard')
  })
  it('une nouvelle génération met à jour sans doublon et garde les articles cochés', () => {
    const db = plan(base())
    const first = listChanges(db, W, 1)
    for (const [id, it] of first.writes) if (it) db.items[id] = it
    const n = Object.keys(db.items).length
    db.items[`m-${W}-veau`].done = true
    delete db.weeks[W].days!['2026-12-14'] // on retire un repas
    const second = listChanges(db, W, 2)
    for (const [id, it] of second.writes) { if (it) db.items[id] = it; else delete db.items[id] }
    expect(Object.keys(db.items).length).toBe(n)
    expect(db.items[`m-${W}-veau`].done).toBe(true)
    expect(db.items[`m-${W}-carottes`].qty).toBe('2,5')
  })
})

describe('équilibre', () => {
  it('compte poisson, viande rouge et protéines', () => {
    const db = base()
    db.weeks.w = { days: { '2026-12-12': { midi: { t: 'Blanquette', r: 'r1' }, soir: { t: 'Saumon', r: 'r2' } } } }
    // la semaine « w » n'est pas une date : on passe par une vraie semaine
    db.weeks['2026-12-12'] = db.weeks.w
    const b = balanceOf(db, '2026-12-12')
    expect(b).toMatchObject({ meals: 2, linked: 2, fish: 1, fatFish: 1, red: 1, protein: 2 })
    const c = Object.fromEntries(checksOf(b).map((x) => [x.key, x.ok]))
    expect(c).toMatchObject({ poisson: false, 'poisson-gras': true, 'viande-rouge': true, proteines: true, legumineuses: false })
  })
  it('date locale', () => { expect(ymd(new Date(2026, 0, 5))).toBe('2026-01-05') })
})
