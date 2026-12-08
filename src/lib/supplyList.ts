// Lecture d’une liste de fournitures (Google Sheet, Excel ou CSV) : article, prix, lien, statut.
//
// Formats rencontrés : une ligne d’en-tête « Item | Lien | Prix | délais de livraison | … » (colonnes dans
// n’importe quel ordre), des intertitres (« Salle de bain : »), des prix à venir (« à chiffrer », « TBD
// menuisier »), et une ligne « TOTAL » (dans la colonne de l’article ou une autre).

export interface SupplyItem {
  name: string
  section: string | null
  price: number | null // montant lu, null si « à chiffrer »
  priceText: string
  link: string | null
  status: string | null
}
export interface SupplyList { items: SupplyItem[]; sheetTotal: number | null; warnings: string[] }

const norm = (s: unknown) => String(s ?? '').replace(/[  ]/g, ' ').trim()
const HEAD_ITEM = /^(items?|articles?|désignations?|designations?|fournitures?|produits?|éléments?|elements?|libellés?)$/i
const HEAD_PRICE = /^(prix|montant|co[uû]t|tarif|total|prix ttc|prix ht|montant ttc|montant ht)( ?(ttc|ht|€|\(€\)))*$/i
const HEAD_LINK = /^(liens?|url|site|réf(érence)?)$/i
const HEAD_STATUS = /(délai|delai|livraison|statut|état|etat|commande)/i

/** « 2 000,00 € », « 528 », « 1 234.5 » → nombre ; null si ce n’est pas un montant. */
export function parseMoney(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const s = norm(raw).replace(/€|eur(os?)?/gi, '').replace(/\s/g, '')
  if (!s || !/^-?\d[\d.,]*$/.test(s)) return null
  let t = s
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  else if (t.includes(',')) t = t.replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

export function parseSupplyRows(rows: unknown[][]): SupplyList {
  const warnings: string[] = []
  const grid = rows.map((r) => (r ?? []).map(norm))
  // En-tête : première ligne qui a une colonne « article » et une colonne « prix ».
  let h = grid.findIndex((r) => r.some((c) => HEAD_ITEM.test(c)) && r.some((c) => HEAD_PRICE.test(c)))
  let itemCol: number, priceCol: number, linkCol = -1, statusCol = -1
  if (h >= 0) {
    itemCol = grid[h].findIndex((c) => HEAD_ITEM.test(c))
    priceCol = grid[h].findIndex((c, i) => i !== itemCol && HEAD_PRICE.test(c))
    linkCol = grid[h].findIndex((c) => HEAD_LINK.test(c))
    statusCol = grid[h].findIndex((c) => HEAD_STATUS.test(c))
  } else {
    // Sans en-tête : la colonne qui contient le plus de montants est le prix, la 1re colonne de texte l’article.
    const width = Math.max(0, ...grid.map((r) => r.length))
    const score = (i: number, f: (c: string) => boolean) => grid.filter((r) => f(r[i] ?? '')).length
    priceCol = [...Array(width).keys()].sort((a, b) => score(b, (c) => parseMoney(c) !== null) - score(a, (c) => parseMoney(c) !== null))[0] ?? 1
    itemCol = [...Array(width).keys()].find((i) => i !== priceCol && score(i, (c) => /[a-zà-ÿ]{3}/i.test(c)) > 0) ?? 0
    h = -1
    warnings.push('Pas de ligne d’en-tête « Item / Prix » trouvée : colonnes devinées, vérifiez la liste.')
  }

  const items: SupplyItem[] = []
  let sheetTotal: number | null = null
  let section: string | null = null
  for (const r of grid.slice(h + 1)) {
    const name = r[itemCol] ?? ''
    const priceText = r[priceCol] ?? ''
    if (r.some((c) => /^(sous-)?total\b/i.test(c))) {
      const t = parseMoney(priceText) ?? r.map(parseMoney).find((v) => v !== null) ?? null
      if (t !== null && !/^sous/i.test(r.find((c) => /total/i.test(c)) ?? '')) sheetTotal = t
      continue
    }
    if (!name && !priceText) continue
    if (!name) continue // montant sans libellé
    if (!priceText && /:\s*$/.test(name)) { section = name.replace(/\s*:\s*$/, ''); continue }
    const link = linkCol >= 0 && /^https?:\/\//i.test(r[linkCol] ?? '') ? r[linkCol] : r.find((c) => /^https?:\/\//i.test(c)) ?? null
    items.push({ name, section, price: parseMoney(priceText), priceText, link, status: statusCol >= 0 ? r[statusCol] || null : null })
  }
  if (!items.length) warnings.push('Aucun article trouvé dans ce tableau.')
  return { items, sheetTotal, warnings }
}

export const supplyTotal = (items: SupplyItem[]) => Math.round(items.reduce((s, i) => s + (i.price ?? 0), 0) * 100) / 100

/** Nom de fournisseur lisible à partir d’un lien (« leroymerlin.fr » → « Leroy Merlin »). */
const KNOWN: Record<string, string> = {
  leroymerlin: 'Leroy Merlin', castorama: 'Castorama', ikea: 'IKEA', boulanger: 'Boulanger', cdiscount: 'Cdiscount', sklum: 'Sklum',
  amazon: 'Amazon', manomano: 'ManoMano', bricodepot: 'Brico Dépôt', pointp: 'Point P', cedeo: 'Cedeo', 'surface-parquet': 'Surface Parquet',
  ledkia: 'Ledkia', millumine: 'Millumine', sunclear: 'Sunclear', finitionsplatre: 'Finitions Plâtre', lapeyre: 'Lapeyre', darty: 'Darty',
}
export function supplierFromLink(link: string | null): string | null {
  if (!link) return null
  try {
    const host = new URL(link).hostname.replace(/^www\./, '').replace(/^(fr|kitchen\.planner|kitchen)\./, '')
    const base = host.split('.').slice(0, -1).join('.') || host
    const key = base.split('.').pop()!
    return KNOWN[key] ?? key.charAt(0).toUpperCase() + key.slice(1)
  } catch { return null }
}

/**
 * Identifiant d’un Google Sheet (et de l’onglet) à partir de son lien, quelle que soit sa forme :
 * docs.google.com/spreadsheets/d/ID, …/spreadsheets/u/0/d/ID, drive.google.com/open?id=ID,
 * drive.google.com/file/d/ID, ou tableau publié …/spreadsheets/d/e/2PACX-… (published).
 */
export function parseSheetUrl(raw: string): { id: string; gid: string | null; published?: boolean } | null {
  const url = raw.trim()
  if (!/google\.com/i.test(url)) return null
  const gid = url.match(/[#?&]gid=(\d+)/)?.[1] ?? null
  const pub = url.match(/\/spreadsheets\/d\/e\/([\w-]{20,})/)
  if (pub) return { id: pub[1], gid, published: true }
  const m = url.match(/\/(?:spreadsheets\/(?:u\/\d+\/)?d|file\/d|document\/d)\/([\w-]{20,})/) ?? url.match(/[?&]id=([\w-]{20,})/) ?? url.match(/\/d\/([\w-]{20,})/)
  return m ? { id: m[1], gid } : null
}

/** Lit un Google Sheet partagé « tous les utilisateurs disposant du lien » (export CSV public). */
export async function fetchSheetRows(url: string): Promise<string[][]> {
  const ref = parseSheetUrl(url)
  if (!ref) throw new Error('Lien non reconnu : copiez le lien du Google Sheet (bouton « Partager » → « Copier le lien »).')
  const csvUrl = ref.published
    ? `https://docs.google.com/spreadsheets/d/e/${ref.id}/pub?output=csv${ref.gid ? `&gid=${ref.gid}` : ''}`
    : `https://docs.google.com/spreadsheets/d/${ref.id}/gviz/tq?tqx=out:csv${ref.gid ? `&gid=${ref.gid}` : ''}`
  let res: Response
  try { res = await fetch(csvUrl) } catch { throw new Error('PRIVATE') }
  const text = await res.text()
  if (!res.ok || /^\s*<!DOCTYPE html|<html/i.test(text)) throw new Error('PRIVATE')
  return parseCsv(text)
}

/** Lit un fichier Excel ou CSV (export du Google Sheet). */
export async function readSupplyFile(file: File): Promise<unknown[][]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }) as unknown[][]
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') q = false
      else cell += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}
