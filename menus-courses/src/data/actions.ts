import { put, __getDB } from './store'
import type { DB, Item, Meal, Product, Recipe, Settings, SlotKey, Week } from '../lib/types'
import { DEFAULT_SHOPS, SLOT_KEYS } from '../lib/types'
import { findProduct, findRecipe, listChanges } from '../lib/plan'
import { norm, rid, slug } from '../lib/text'
import { addDays, parseYmd, weekDates, ymd } from '../lib/dates'
import type { Idea } from '../lib/ideas'

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o ?? {}))

/** Crée le produit s'il n'existe pas ; met à jour son commerce si on en choisit un autre. */
export function ensureProduct(_db: DB, name: string, shop?: string, extra: Partial<Product> = {}) {
  const n = name.trim()
  if (!n) return
  // Lecture de l'état le plus récent : plusieurs appels peuvent se suivre dans la même action.
  const p = findProduct(__getDB(), n)
  if (!p) {
    put('products', 'p-' + slug(n) + '-' + rid().slice(-4), { name: n, shop: shop ?? '', ...extra })
    return
  }
  if (shop && p.shop !== shop) {
    const { id, ...rest } = p
    put('products', id, { ...rest, shop })
  }
}

export function setProductShop(db: DB, id: string, shop: string) {
  const p = db.products[id]
  if (!p) return
  put('products', id, { ...p, shop })
  for (const [k, i] of Object.entries(db.items))
    if (!i.done && norm(i.name) === norm(p.name) && i.shop !== shop) put('items', k, { ...i, shop })
}

export function installShops(db: DB) {
  for (const [id, s] of DEFAULT_SHOPS) if (!db.shops[id]) put('shops', id, s)
}

// ---------------------------------------------------------------- Liste de courses
export function addItem(db: DB, name: string, qty: string, shop: string) {
  const n = name.trim()
  if (!n) return
  ensureProduct(db, n, shop || undefined)
  const sh = shop || findProduct(__getDB(), n)?.shop || ''
  const same = Object.entries(db.items).find(([, i]) => !i.done && i.src === 'manuel' && norm(i.name) === norm(n))
  if (same) {
    const [id, i] = same
    put('items', id, { ...i, qty: [i.qty, qty.trim()].filter(Boolean).join(' + '), shop: sh || i.shop })
  } else put('items', 'i-' + rid(), { name: n, qty: qty.trim(), shop: sh, src: 'manuel', done: false, t: Date.now() })
}

/** Cocher un produit du placard le remet « en stock ». */
export function tickItem(db: DB, id: string, done: boolean) {
  const i = db.items[id]
  if (!i) return
  put('items', id, { ...i, done })
  const p = findProduct(db, i.name)
  if (done && p?.pantry && p.stock !== 'ok') {
    const { id: pid, ...rest } = p
    put('products', pid, { ...rest, stock: 'ok' })
  }
}

export function clearDone(db: DB) {
  for (const [id, i] of Object.entries(db.items)) if (i.done) put('items', id, null)
}

export function generateList(db: DB, weekId: string) {
  const { writes, count, skipped } = listChanges(db, weekId)
  for (const [id, it] of writes) put('items', id, it as Item | null)
  return { count, skipped }
}

// ---------------------------------------------------------------- Menus
export function setMeal(db: DB, weekId: string, date: string, slot: SlotKey, meal: Meal | null) {
  const w: Week = clone(db.weeks[weekId] ?? {})
  w.days = w.days ?? {}
  const d = (w.days[date] = w.days[date] ?? {})
  if (!meal || !meal.t.trim()) delete d[slot]
  else d[slot] = meal
  if (!Object.keys(d).length) delete w.days[date]
  put('weeks', weekId, w)
}

export function mealFromText(db: DB, text: string, prev?: Meal): Meal {
  const r = findRecipe(db, text)
  const m: Meal = { t: text }
  if (r) m.r = r.id
  if (prev?.p != null) m.p = prev.p
  return m
}

/** Recopie les menus d'une semaine passée dans une autre (jour pour jour). */
export function copyWeek(db: DB, fromId: string, toId: string) {
  const src = db.weeks[fromId]?.days ?? {}
  const w: Week = clone(db.weeks[toId] ?? {})
  w.days = {}
  const from = weekDates(fromId)
  const to = weekDates(toId)
  from.forEach((d, i) => { if (src[d]) w.days![to[i]] = clone(src[d]) })
  put('weeks', toId, w)
}

export function setSpend(db: DB, weekId: string, shop: string, amount: number) {
  const w: Week = clone(db.weeks[weekId] ?? {})
  w.spend = { ...(w.spend ?? {}) }
  if (amount > 0) w.spend[shop] = amount
  else delete w.spend[shop]
  put('weeks', weekId, w)
}

export function saveSettings(db: DB, patch: Partial<Settings>) {
  put('settings', 'main', { ...(db.settings.main ?? {}), ...patch })
}

// ---------------------------------------------------------------- Recettes
/** Enregistre la recette, range ses ingrédients chez leurs commerçants et relie les menus du même nom. */
export function saveRecipe(db: DB, id: string | null, r: Recipe, shopOf: Record<string, string> = {}) {
  const rid_ = id ?? 'r-' + slug(r.name) + '-' + rid().slice(-4)
  for (const g of r.ings) ensureProduct(db, g.name, shopOf[norm(g.name)] || undefined)
  put('recipes', rid_, r)
  for (const [wid, w] of Object.entries(db.weeks)) {
    let changed = false
    const c: Week = clone(w)
    for (const d of Object.values(c.days ?? {}))
      for (const s of SLOT_KEYS) {
        const m = d[s]
        if (m && norm(m.t) === norm(r.name) && m.r !== rid_) { m.r = rid_; changed = true }
      }
    if (changed) put('weeks', wid, c)
  }
  return rid_
}

export function deleteRecipe(db: DB, id: string) {
  put('recipes', id, null)
  for (const [wid, w] of Object.entries(db.weeks)) {
    let changed = false
    const c: Week = clone(w)
    for (const d of Object.values(c.days ?? {}))
      for (const s of SLOT_KEYS) if (d[s]?.r === id) { delete d[s]!.r; changed = true }
    if (changed) put('weeks', wid, c)
  }
}

/** Ajoute une idée à « Mes recettes » (ou retrouve celle qui porte déjà ce nom). */
export function importIdea(db: DB, idea: Idea) {
  const existing = findRecipe(db, idea.name)
  if (existing) return existing.id
  for (const g of idea.ings) {
    if (findProduct(__getDB(), g.name)) continue
    ensureProduct(db, g.name, g.s && db.shops[g.s] ? g.s : '', g.pl ? { pantry: true, stock: 'ok' } : {})
  }
  const id = 'r-' + slug(idea.name) + '-' + rid().slice(-4)
  put('recipes', id, {
    name: idea.name, servings: idea.servings, time: idea.time, tags: idea.tags,
    ings: idea.ings.map(({ name, q, u }) => ({ name, q: q ?? '', u: u ?? '' })),
    notes: idea.why, source: { kind: 'perso', author: 'Idées de l’application' },
  })
  return id
}

export const nextWeekId = (weekId: string) => ymd(addDays(parseYmd(weekId), 7))
