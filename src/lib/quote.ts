// Point d’entrée : reconnaît le logiciel qui a produit le devis et applique le bon lecteur.
import type { PdfLine } from './pdfLines'
import { parseCostructor } from './costructor'
import { looksLikeBobby, parseBobby } from './bobby'
import type { ParsedQuote } from './quoteCommon'

export * from './quoteCommon'

export function parseQuote(lines: PdfLine[]): ParsedQuote {
  const text = lines.map((l) => l.text).join('\n')
  if (/En date du/i.test(text) && /CHANTIER/.test(text) && /CLIENT/.test(text)) return parseCostructor(lines)
  if (looksLikeBobby(text)) return parseBobby(lines)
  // Format inconnu : on garde la lecture la plus complète.
  const a = parseCostructor(lines)
  const b = parseBobby(lines)
  const score = (q: ParsedQuote) => (q.totalHT !== undefined ? 10 : 0) + q.lots.length + (q.clientName ? 1 : 0)
  const best = score(b) > score(a) ? b : a
  best.warnings.unshift('Format de devis non reconnu avec certitude : vérifiez les informations reprises.')
  return best
}
