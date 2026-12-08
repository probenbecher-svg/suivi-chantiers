// Lecture d'un devis PDF généré par Bobby (bobby.fr).
//
// Mise en page lue (repères en points PDF, page A4 de 595 de large) :
//  - en-tête : « DEVIS N° DE-2606-44 », « Date : 11/06/2026 », « Validité : jusqu'au 10/07/26 »,
//    « Date de début : 07/09/2026 | Durée estimée : 2 mois » ;
//  - client dans la colonne de droite (x ≈ 306), au-dessus de « L’adresse de facturation… » ;
//  - « Objet du devis : Chaligny - rénovation complète » ;
//  - tableau N° | Désignation | Qté | PU HT | Total HT | TVA : les lots sont les lignes numérotées
//    « 1 », « 2 »… (sans quantité) qui portent le sous-total du lot ; les sous-lots « 2.1 » y sont inclus ;
//  - totaux : « Total HT », « Total TVA 10 % », « Total TTC », « Acompte (50 %) ».
import type { PdfLine } from './pdfLines'
import { AMOUNT_NO_EURO, addDuration, checkLots, frDateToIso, parseAmount, round2, type ParsedQuote } from './quoteCommon'

const DATE = String.raw`(\d{2}\/\d{2}\/\d{2,4})`
const AMOUNT_ONLY = new RegExp(String.raw`^` + AMOUNT_NO_EURO + String.raw`$`)

/** Indices qui distinguent un devis Bobby d’un devis Costructor. */
export function looksLikeBobby(text: string): boolean {
  let score = 0
  if (/Objet du devis/i.test(text)) score++
  if (/Date de début\s*:/i.test(text)) score++
  if (/Désignation/i.test(text) && /PU HT/i.test(text)) score++
  if (/N°\s*DE-\d/i.test(text) || /Numéro\s*:\s*DE-/i.test(text)) score++
  if (/adresse de facturation est identique/i.test(text)) score++
  return score >= 2
}

/** « 75 012 - Paris FRANCE » → « 75012 Paris ». */
export function cleanCityLine(s: string): string {
  const m = s.match(/^(\d{2})\s?(\d{3})\s*-?\s*(.+?)\s*$/)
  const out = m ? `${m[1]}${m[2]} ${m[3]}` : s
  return out.replace(/\s+France$/i, '').trim()
}

export function parseBobby(lines: PdfLine[]): ParsedQuote {
  const texts = lines.map((l) => l.text)
  const full = texts.join('\n')
  const q: ParsedQuote = { source: 'bobby', lots: [], warnings: [] }

  // En-tête
  const num = full.match(/N°\s*((?:DE|D|DEV)-[\w-]+)/i) ?? full.match(/Numéro\s*:\s*([\w-]+)/i)
  if (num) q.quoteNumber = num[1]
  const date = full.match(new RegExp(String.raw`(?:^|\s)Date\s*:\s*` + DATE, 'im'))
  if (date) q.quoteDate = frDateToIso(date[1])
  const valid = full.match(new RegExp(String.raw`Validité\s*:\s*(?:jusqu'au|jusqu’au)?\s*` + DATE, 'i'))
  if (valid) q.validUntil = frDateToIso(valid[1])
  const start = full.match(new RegExp(String.raw`Date de début\s*:\s*` + DATE, 'i'))
  if (start) q.startDate = frDateToIso(start[1])
  const dur = full.match(/Durée estimée\s*:\s*(\d+)\s*(mois|semaines?|jours?)/i)
  if (dur) {
    q.durationLabel = `${dur[1]} ${dur[2]}`
    if (q.startDate) q.endDate = addDuration(q.startDate, Number(dur[1]), dur[2])
  }
  const obj = full.match(/Objet du devis\s*:\s*(.+)/i)
  if (obj) q.siteName = obj[1].trim()

  // Client : colonne de droite sous l’en-tête, jusqu’à la mention de facturation ou l’objet.
  const startIdx = lines.findIndex((l) => /Date de début|Durée estimée/i.test(l.text))
  if (startIdx >= 0) {
    const page = lines[startIdx].page
    const block: string[] = []
    for (let k = startIdx + 1; k < lines.length && block.length < 6; k++) {
      const l = lines[k]
      if (l.page !== page || /adresse de facturation|Objet du devis|Désignation/i.test(l.text)) break
      const right = l.items.filter((i) => i.x >= 250).map((i) => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim()
      if (right) block.push(right)
    }
    if (block.length) {
      q.clientName = block[0]
      const addr = block.slice(1).map((s, i, a) => (i === a.length - 1 ? cleanCityLine(s) : s))
      if (addr.length) q.clientAddress = addr.join(', ')
    }
  }
  if (/adresse de facturation est identique au lieu d.intervention/i.test(full)) q.siteAddress = q.clientAddress
  else {
    const li = lines.findIndex((l) => /Lieu d.intervention|Adresse (?:du chantier|d.intervention)/i.test(l.text))
    if (li >= 0) {
      const after = lines[li].text.replace(/.*(?:Lieu d.intervention|Adresse (?:du chantier|d.intervention))\s*:?\s*/i, '').trim()
      const parts = after ? [after] : []
      for (let k = li + 1; k < lines.length && parts.length < 3 && lines[k].page === lines[li].page && lines[li].y - lines[k].y < 40; k++) parts.push(lines[k].text)
      if (parts.length) q.siteAddress = parts.map((s, i, a) => (i === a.length - 1 ? cleanCityLine(s) : s)).join(', ')
    }
    if (!q.siteAddress) {
      q.siteAddress = q.clientAddress
      if (q.clientAddress) q.warnings.push('Adresse du chantier non trouvée : l’adresse du client a été reprise.')
    }
  }

  // Lots : ligne qui commence par un numéro entier dans la colonne N°, sans quantité, avec un total.
  for (const l of lines) {
    const first = l.items[0]
    if (!first || first.x > 50 || !/^\d{1,2}$/.test(first.str.trim())) continue
    const designation = l.items.filter((i) => i.x > 50 && i.x < 350).map((i) => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim()
    const hasQty = l.items.some((i) => i.x >= 350 && i.x < 480)
    const amountTxt = l.items.filter((i) => i.x >= 480 && i.x < 540).map((i) => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim()
    if (!designation || hasQty || !AMOUNT_ONLY.test(amountTxt)) continue
    const amount = parseAmount(amountTxt)
    if (amount === 0) continue
    q.lots.push({ name: designation, amountHT: amount })
  }

  // Totaux (pas de symbole € dans les colonnes de Bobby)
  const ht = full.match(new RegExp(String.raw`Total HT\s+` + AMOUNT_NO_EURO, 'i'))
  if (ht) q.totalHT = parseAmount(ht[1])
  const ttc = full.match(new RegExp(String.raw`Total TTC\s+` + AMOUNT_NO_EURO, 'i'))
  if (ttc) q.totalTTC = parseAmount(ttc[1])
  const vats = [...full.matchAll(new RegExp(String.raw`Total TVA\s+(\d+(?:,\d+)?)\s*%\s+` + AMOUNT_NO_EURO, 'gi'))]
  if (vats.length) {
    const all = vats.map((m) => ({ rate: Number(m[1].replace(',', '.')), amount: parseAmount(m[2]) }))
    const main = [...all].sort((a, b) => b.amount - a.amount)[0]
    q.vatRate = main.rate
    q.vatAmount = round2(all.reduce((s, v) => s + v.amount, 0))
    if (all.length > 1) q.warnings.push(`Le devis comporte ${all.length} taux de TVA : le taux principal (${main.rate} %) a été retenu.`)
  } else if (q.totalHT && q.totalTTC) {
    q.vatRate = Math.round(((q.totalTTC / q.totalHT - 1) * 100) * 10) / 10
  }
  const dep = full.match(/Acompte\s*\(\s*(\d+(?:,\d+)?)\s*%\s*\)/i) ?? full.match(/Acompte à la commande de\s*(\d+(?:,\d+)?)\s*%/i)
  if (dep) q.depositPercent = Number(dep[1].replace(',', '.'))

  // Signature : enveloppe Docusign / Yousign, ou date écrite sous « Signature du Client ».
  if (/Docusign Envelope ID|Yousign|Signé électroniquement/i.test(full)) q.signed = true
  const sigIdx = lines.findIndex((l) => /Signature du Client/i.test(l.text))
  if (sigIdx >= 0) {
    const sig = lines[sigIdx]
    for (let k = sigIdx + 1; k < lines.length; k++) {
      const l = lines[k]
      if (l.page !== sig.page || sig.y - l.y > 120) break
      // La date manuscrite/électronique peut partager la ligne de « Le : ……/……/…… ».
      const m = l.text.match(new RegExp(String.raw`(?:^|\s)` + DATE + String.raw`(?:\s|$)`))
      if (m) { q.signedDate = frDateToIso(m[1]); q.signed = true; break }
    }
  }

  checkLots(q)
  if (q.totalHT === undefined) q.warnings.push('Total HT introuvable : vérifiez qu’il s’agit bien d’un devis Bobby.')
  if (!q.lots.length) q.warnings.push('Aucun lot reconnu : les montants globaux ont tout de même été repris.')
  return q
}
