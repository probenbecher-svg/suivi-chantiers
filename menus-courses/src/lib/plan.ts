import type { DB, Item, Meal, Product, Settings, SlotKey } from './types'
import { DEFAULT_SETTINGS, SLOT_KEYS } from './types'
import { norm, slug } from './text'
import { parseYmd, weekDates } from './dates'
import { sumParts, type Part } from './qty'

export const settingsOf = (db: DB): Settings => {
  const s = db.settings.main ?? {}
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    kids: Array.isArray(s.kids) ? s.kids : DEFAULT_SETTINGS.kids,
    slots: { ...DEFAULT_SETTINGS.slots, ...(s.slots ?? {}) },
  }
}

/** Part d'un enfant par rapport à une portion adulte. */
export const kidFactor = (age: number) => (age < 3 ? 0.3 : age < 7 ? 0.5 : age < 12 ? 0.75 : 1)

/** Nombre de portions du foyer (2 adultes + 1 enfant de 3 ans = 2,5). */
export const portionsOf = (s: Settings) =>
  Math.round((s.adults + s.kids.reduce((a, k) => a + kidFactor(k), 0)) * 10) / 10

export const slotsFor = (s: Settings, date: string): SlotKey[] => s.slots[parseYmd(date).getDay()] ?? []

export const findProduct = (db: DB, name: string): (Product & { id: string }) | null => {
  const k = norm(name)
  if (!k) return null
  for (const [id, p] of Object.entries(db.products)) if (norm(p.name) === k) return { id, ...p }
  return null
}

export const findRecipe = (db: DB, name: string) => {
  const k = norm(name)
  if (!k) return null
  for (const [id, r] of Object.entries(db.recipes)) if (norm(r.name) === k) return { id, ...r }
  return null
}

export interface PlannedMeal { date: string; slot: SlotKey; meal: Meal }
export const mealsOf = (db: DB, weekId: string): PlannedMeal[] => {
  const w = db.weeks[weekId]
  const out: PlannedMeal[] = []
  for (const date of weekDates(weekId))
    for (const slot of SLOT_KEYS) {
      const meal = w?.days?.[date]?.[slot]
      if (meal?.t?.trim()) out.push({ date, slot, meal })
    }
  return out
}

/** Le produit est au placard et en stock : inutile de l'acheter. */
const inPantry = (p: Product | null) => !!p?.pantry && (p.stock ?? 'ok') === 'ok'

export interface Need { key: string; name: string; qty: string; shop: string; src: 'menu' | 'placard' }

/** Ce qu'il faut acheter pour les menus d'une semaine, portions ajustées, placard déduit. */
export const needsFor = (db: DB, weekId: string) => {
  const house = portionsOf(settingsOf(db))
  const agg = new Map<string, { name: string; parts: Part[] }>()
  const skipped = new Map<string, string>()
  for (const { meal } of mealsOf(db, weekId)) {
    const r = meal.r ? db.recipes[meal.r] : undefined
    if (!r) continue
    const f = (meal.p ?? house) / (r.servings || house)
    for (const g of r.ings ?? []) {
      if (!g.name?.trim()) continue
      const p = findProduct(db, g.name)
      const key = slug(g.name)
      if (inPantry(p)) { skipped.set(key, p!.name); continue }
      const a = agg.get(key) ?? { name: g.name.trim(), parts: [] }
      a.parts.push({ q: g.q, u: g.u, f })
      agg.set(key, a)
    }
  }
  const needs: Need[] = [...agg].map(([key, a]) => ({
    key, name: a.name, qty: sumParts(a.parts), shop: findProduct(db, a.name)?.shop ?? '', src: 'menu',
  }))
  // Produits du placard bientôt finis ou épuisés
  for (const p of Object.values(db.products))
    if (p.pantry && (p.stock === 'bas' || p.stock === 'vide') && !agg.has(slug(p.name)))
      needs.push({ key: slug(p.name), name: p.name, qty: '', shop: p.shop ?? '', src: 'placard' })
  return { needs, skipped: [...skipped.values()].sort((a, b) => a.localeCompare(b)) }
}

/**
 * Écritures à faire pour mettre la liste à jour : les articles générés pour la semaine
 * portent un id stable, une nouvelle génération les met à jour au lieu de les dupliquer.
 */
export const listChanges = (db: DB, weekId: string, now = Date.now()) => {
  const { needs, skipped } = needsFor(db, weekId)
  const writes: [string, Item | null][] = []
  const ids = new Set<string>()
  for (const n of needs) {
    const id = (n.src === 'menu' ? 'm-' : 'pl-') + weekId + '-' + n.key
    ids.add(id)
    const old = db.items[id]
    const it: Item = { name: n.name, qty: n.qty, shop: n.shop, src: n.src, week: weekId, done: old?.done ?? false, t: old?.t ?? now }
    if (!old || JSON.stringify(old) !== JSON.stringify(it)) writes.push([id, it])
  }
  for (const [id, it] of Object.entries(db.items))
    if ((id.startsWith('m-' + weekId + '-') || id.startsWith('pl-' + weekId + '-')) && !ids.has(id) && !it.done) writes.push([id, null])
  return { writes, count: needs.length, skipped }
}

// ---------------------------------------------------------------- Équilibre
const PROTEIN_TAGS = ['proteines', 'poisson', 'poisson-gras', 'volaille', 'viande-rouge', 'oeufs', 'legumineuses']

export interface Balance {
  meals: number
  linked: number
  fish: number
  fatFish: number
  pulses: number
  red: number
  veg: number
  protein: number
  greens: number
}

export const balanceOf = (db: DB, weekId: string): Balance => {
  const b: Balance = { meals: 0, linked: 0, fish: 0, fatFish: 0, pulses: 0, red: 0, veg: 0, protein: 0, greens: 0 }
  for (const { meal } of mealsOf(db, weekId)) {
    b.meals++
    const r = meal.r ? db.recipes[meal.r] : undefined
    if (!r) continue
    b.linked++
    const t = new Set(r.tags ?? [])
    if (t.has('poisson') || t.has('poisson-gras')) b.fish++
    if (t.has('poisson-gras')) b.fatFish++
    if (t.has('legumineuses')) b.pulses++
    if (t.has('viande-rouge')) b.red++
    if (t.has('vege')) b.veg++
    if (t.has('legumes')) b.greens++
    if (PROTEIN_TAGS.some((x) => t.has(x))) b.protein++
  }
  return b
}

/** Repères Santé publique France (Manger Bouger) + une protéine à chaque repas pour les sportifs. */
export const checksOf = (b: Balance) => [
  { key: 'poisson', label: 'Poisson 2 fois par semaine', ok: b.fish >= 2, value: `${b.fish}/2` },
  { key: 'poisson-gras', label: 'Dont 1 poisson gras (saumon, maquereau, sardine…)', ok: b.fatFish >= 1, value: `${b.fatFish}/1` },
  { key: 'legumineuses', label: 'Légumineuses au moins 2 fois', ok: b.pulses >= 2, value: `${b.pulses}/2` },
  { key: 'viande-rouge', label: 'Viande rouge : 2 repas maximum', ok: b.red <= 2, value: `${b.red}` },
  { key: 'proteines', label: 'Une source de protéines à chaque repas', ok: b.linked > 0 && b.protein >= b.linked, value: `${b.protein}/${b.linked}` },
]

// ---------------------------------------------------------------- Historique
/** Dernière date où chaque recette a été au menu, et nombre de fois. */
export const recipeHistory = (db: DB) => {
  const last: Record<string, string> = {}
  const count: Record<string, number> = {}
  for (const w of Object.values(db.weeks))
    for (const [date, d] of Object.entries(w.days ?? {}))
      for (const slot of SLOT_KEYS) {
        const r = d[slot]?.r
        if (!r) continue
        count[r] = (count[r] ?? 0) + 1
        if (!last[r] || last[r] < date) last[r] = date
      }
  return { last, count }
}

export const spentOf = (db: DB, weekId: string) =>
  Object.values(db.weeks[weekId]?.spend ?? {}).reduce((a, n) => a + (Number(n) || 0), 0)
