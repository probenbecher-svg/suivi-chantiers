import { extractPdfLines } from './pdfLines'
import { parseQuote } from './quote'

export async function readQuotePdf(file: File) {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const lines = await extractPdfLines(pdfjs, await file.arrayBuffer())
  const q = parseQuote(lines)
  // Nom de fichier « Devis_signé-… » : devis signé même sans date lisible.
  if (!q.signed && /sign[ée]/i.test(file.name.normalize('NFC'))) q.signed = true
  return q
}
