// Types et outils communs aux lecteurs de devis (Costructor, Bobby).

export type QuoteSource = 'costructor' | 'bobby'
export const QUOTE_SOURCE_LABEL: Record<QuoteSource, string> = { costructor: 'Costructor', bobby: 'Bobby' }

export interface ParsedQuote {
  source: QuoteSource
  quoteNumber?: string
  quoteDate?: string // ISO yyyy-mm-dd
  validUntil?: string
  startDate?: string
  endDate?: string
  durationLabel?: string
  /** Intitulé du chantier (objet du devis, ou nom du chantier). */
  siteName?: string
  siteAddress?: string
  clientName?: string
  clientAddress?: string
  lots: { name: string; amountHT: number }[]
  totalHT?: number
  vatRate?: number
  vatAmount?: number
  totalTTC?: number
  /** Acompte demandé à la commande, en % du TTC. */
  depositPercent?: number
  /** Devis signé (signature électronique ou date de signature lue). */
  signed?: boolean
  signedDate?: string
  warnings: string[]
}

/** Montant français : « 31 940,00 », espaces fines ou insécables tolérées, € facultatif. */
export const AMOUNT_NO_EURO = String.raw`(-?\d{1,3}(?:[\s  ]\d{3})*,\d{2})`
export const AMOUNT = AMOUNT_NO_EURO + String.raw`\s*€`

export function parseAmount(s: string): number {
  return Number(s.replace(/[\s  €]/g, '').replace(',', '.'))
}

/** « 12/11/2026 » ou « 10/07/26 » → « 2026-11-12 ». */
export function frDateToIso(d: string): string {
  const [dd, mm, y] = d.split('/')
  const yyyy = y.length === 2 ? `20${y}` : y
  return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`
}

export function addDuration(iso: string, n: number, unit: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  if (/^mois/i.test(unit)) d.setUTCMonth(d.getUTCMonth() + n)
  else if (/^sem/i.test(unit)) d.setUTCDate(d.getUTCDate() + 7 * n)
  else d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const round2 = (n: number) => Math.round(n * 100) / 100

/** Contrôle commun : somme des lots = total HT. */
export function checkLots(q: ParsedQuote) {
  if (q.totalHT === undefined || !q.lots.length) return
  const sum = round2(q.lots.reduce((s, l) => s + l.amountHT, 0))
  if (Math.abs(sum - q.totalHT) > 0.5)
    q.warnings.push(`La somme des lots (${sum.toFixed(2)} €) diffère du total HT (${q.totalHT.toFixed(2)} €) : remise globale ou ligne non reconnue.`)
}

/** Nom de chantier proposé à partir du devis. */
export function suggestedName(q: ParsedQuote, fileName = ''): string {
  if (q.source === 'bobby' && q.siteName) return q.siteName
  return [q.siteName, q.siteAddress?.split(',')[0]].filter(Boolean).join(' — ') || fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim()
}
