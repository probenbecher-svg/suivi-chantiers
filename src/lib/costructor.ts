// Lecture d'un devis PDF généré par Costructor.
import type { PdfLine } from './pdfLines'

export interface ParsedQuote {
  quoteNumber?: string
  quoteDate?: string // ISO yyyy-mm-dd
  startDate?: string
  endDate?: string
  durationLabel?: string
  siteName?: string
  siteAddress?: string
  clientName?: string
  clientAddress?: string
  lots: { name: string; amountHT: number }[]
  totalHT?: number
  vatRate?: number
  vatAmount?: number
  totalTTC?: number
  warnings: string[]
}

const AMOUNT = String.raw`(-?\d{1,3}(?:[\s  ]\d{3})*(?:,\d{2}))\s*€`

export function parseAmount(s: string): number {
  return Number(s.replace(/[\s  €]/g, '').replace(',', '.'))
}

export function frDateToIso(d: string): string {
  const [dd, mm, yyyy] = d.split('/')
  return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`
}

export function addDuration(iso: string, n: number, unit: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  if (/^mois/i.test(unit)) d.setUTCMonth(d.getUTCMonth() + n)
  else if (/^sem/i.test(unit)) d.setUTCDate(d.getUTCDate() + 7 * n)
  else d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const NOT_A_LOT = /^(total|tva|net à payer|net a payer|capital|sous-total|remise|acompte|montant)/i

export function parseCostructor(lines: PdfLine[]): ParsedQuote {
  const all = lines.map((l) => l.text)
  const full = all.join('\n')
  const q: ParsedQuote = { lots: [], warnings: [] }

  const num = full.match(/n°\s*([A-Z]-?[\w-]+)/i)
  if (num) q.quoteNumber = num[1]
  const date = full.match(/En date du\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)
  if (date) q.quoteDate = frDateToIso(date[1])
  const start = full.match(/Début des travaux\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)
  if (start) q.startDate = frDateToIso(start[1])
  const dur = full.match(/Durée estimée\s*:?\s*(\d+)\s*(mois|semaines?|jours?)/i)
  if (dur) {
    q.durationLabel = `${dur[1]} ${dur[2]}`
    if (q.startDate) q.endDate = addDuration(q.startDate, Number(dur[1]), dur[2])
  }

  // Totaux
  const ht = full.match(new RegExp(String.raw`Total HT\s+` + AMOUNT, 'i'))
  if (ht) q.totalHT = parseAmount(ht[1])
  const ttc = full.match(new RegExp(String.raw`Total TTC\s+` + AMOUNT, 'i'))
  if (ttc) q.totalTTC = parseAmount(ttc[1])
  const vats = [...full.matchAll(new RegExp(String.raw`TVA\s+(\d+(?:,\d+)?)\s*%\s+` + AMOUNT, 'gi'))]
  if (vats.length) {
    const main = vats.map((m) => ({ rate: Number(m[1].replace(',', '.')), amount: parseAmount(m[2]) }))
      .sort((a, b) => b.amount - a.amount)[0]
    q.vatRate = main.rate
    q.vatAmount = vats.reduce((s, m) => s + parseAmount(m[2]), 0)
    if (vats.length > 1) q.warnings.push(`Le devis comporte ${vats.length} taux de TVA : le taux principal (${main.rate} %) a été retenu.`)
  }

  // Lots : lignes de sous-total « Nom du lot : 1 234,00 € »
  const lotRe = new RegExp(String.raw`^(.+?)\s*:\s*` + AMOUNT + String.raw`$`)
  for (const t of all) {
    const m = t.match(lotRe)
    if (m && !NOT_A_LOT.test(m[1].trim())) q.lots.push({ name: m[1].trim(), amountHT: parseAmount(m[2]) })
  }
  if (q.totalHT !== undefined && q.lots.length) {
    const sum = Math.round(q.lots.reduce((s, l) => s + l.amountHT, 0) * 100) / 100
    if (Math.abs(sum - q.totalHT) > 0.5) q.warnings.push(`La somme des lots (${sum.toFixed(2)} €) diffère du total HT (${q.totalHT.toFixed(2)} €) : remise globale ou ligne non reconnue.`)
  }

  // Blocs CHANTIER / CLIENT (deux colonnes)
  const headerIdx = lines.findIndex((l) => l.items.some((i) => /^CHANTIER$/i.test(i.str.trim())) && l.items.some((i) => /^CLIENT$/i.test(i.str.trim())))
  if (headerIdx >= 0) {
    const h = lines[headerIdx]
    const xSite = h.items.find((i) => /^CHANTIER$/i.test(i.str.trim()))!.x
    const xClient = h.items.find((i) => /^CLIENT$/i.test(i.str.trim()))!.x
    const mid = (xSite + xClient) / 2
    const site: string[] = []
    const client: string[] = []
    for (let k = headerIdx + 1; k < Math.min(lines.length, headerIdx + 8); k++) {
      const l = lines[k]
      if (l.page !== h.page || h.y - l.y > 90) break
      const left = l.items.filter((i) => i.x >= xSite - 40 && i.x < mid).map((i) => i.str.trim()).join(' ').trim()
      const right = l.items.filter((i) => i.x >= mid).map((i) => i.str.trim()).join(' ').trim()
      if (left) site.push(left)
      if (right) client.push(right)
    }
    if (site.length) { q.siteName = site[0]; q.siteAddress = site.slice(1).join(', ') || undefined }
    if (client.length) { q.clientName = client[0]; q.clientAddress = client.slice(1).join(', ') || undefined }
  }

  if (q.totalHT === undefined) q.warnings.push('Total HT introuvable : vérifiez qu’il s’agit bien d’un devis Costructor.')
  return q
}
