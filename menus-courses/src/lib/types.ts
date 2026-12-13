export type SlotKey = 'midi' | 'soir'
export const SLOT_KEYS: SlotKey[] = ['midi', 'soir']
export const SLOT_LABEL: Record<SlotKey, string> = { midi: 'Midi', soir: 'Soir' }

export interface Shop { name: string; group?: string; color?: string; order?: number }

/** stock : seulement pour les produits du placard. */
export type Stock = 'ok' | 'bas' | 'vide'
export interface Product { name: string; shop?: string; fav?: boolean; pantry?: boolean; stock?: Stock }

export interface Ing { name: string; q?: string; u?: string }
export type SourceKind = 'livre' | 'instagram' | 'youtube' | 'web' | 'perso'
export interface Source { kind: SourceKind; author?: string; book?: string; page?: string; url?: string }
export interface Recipe {
  name: string
  servings?: number
  ings: Ing[]
  notes?: string
  source?: Source
  tags?: string[]
  time?: number
}

/** Un repas : texte libre, recette liée éventuelle, nombre de portions (sinon celles du foyer). */
export interface Meal { t: string; r?: string; p?: number }
export interface Week {
  /** clé = date AAAA-MM-JJ */
  days?: Record<string, Partial<Record<SlotKey, Meal>>>
  /** montant payé par commerce (€) */
  spend?: Record<string, number>
}
export type ItemSrc = 'menu' | 'manuel' | 'placard'
export interface Item { name: string; qty?: string; shop?: string; done?: boolean; src?: ItemSrc; week?: string; t?: number }

export interface Settings {
  /** 0 = dimanche … 6 = samedi */
  startDay: number
  adults: number
  /** âges des enfants */
  kids: number[]
  /** repas prévus par jour de la semaine (0 = dimanche) */
  slots: Record<number, SlotKey[]>
  /** budget hebdomadaire en € (0 = pas de budget) */
  budget: number
}

export interface DB {
  shops: Record<string, Shop>
  products: Record<string, Product>
  recipes: Record<string, Recipe>
  weeks: Record<string, Week>
  items: Record<string, Item>
  settings: Record<string, Partial<Settings>>
}
export type Col = keyof DB
export const COLS: Col[] = ['shops', 'products', 'recipes', 'weeks', 'items', 'settings']
export const emptyDB = (): DB => ({ shops: {}, products: {}, recipes: {}, weeks: {}, items: {}, settings: {} })

export const DEFAULT_SETTINGS: Settings = {
  startDay: 6,
  adults: 2,
  kids: [3],
  slots: { 0: ['midi', 'soir'], 1: ['soir'], 2: ['soir'], 3: ['soir'], 4: ['soir'], 5: ['soir'], 6: ['midi', 'soir'] },
  budget: 0,
}

export const TAGS: [string, string][] = [
  ['poisson', 'Poisson'],
  ['poisson-gras', 'Poisson gras'],
  ['volaille', 'Volaille'],
  ['viande-rouge', 'Viande rouge'],
  ['oeufs', 'Œufs'],
  ['legumineuses', 'Légumineuses'],
  ['vege', 'Végétarien'],
  ['proteines', 'Riche en protéines'],
  ['legumes', 'Plein de légumes'],
  ['complet', 'Céréales complètes'],
  ['rapide', 'Rapide'],
  ['enfant', 'Enfant ok'],
]
export const TAG_LABEL = Object.fromEntries(TAGS) as Record<string, string>

export const SOURCE_LABEL: Record<SourceKind, string> = {
  livre: 'Livre', instagram: 'Instagram', youtube: 'YouTube', web: 'Site web', perso: 'Perso',
}
export const AUTHORS = ['Ottolenghi', 'Loulou Kitchen', 'Loubna']

export const DEFAULT_SHOPS: [string, Shop][] = [
  ['boucher', { name: 'Boucher', group: 'Marché', color: '#b3261e', order: 1 }],
  ['poissonnier', { name: 'Poissonnier', group: 'Marché', color: '#1d5fa8', order: 2 }],
  ['primeur-bio', { name: 'Primeur bio', group: 'Marché', color: '#3f8f3a', order: 3 }],
  ['primeur-asiatique', { name: 'Primeur asiatique', group: 'Marché', color: '#d4860b', order: 4 }],
  ['primeur', { name: 'Primeur', group: '', color: '#2f9e8f', order: 5 }],
  ['auchan', { name: 'Auchan', group: '', color: '#6b4fa0', order: 6 }],
]
