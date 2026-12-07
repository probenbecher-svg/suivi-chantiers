import { extractPdfLines } from './pdfLines'
import { parseCostructor } from './costructor'

export async function readCostructorPdf(file: File) {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const lines = await extractPdfLines(pdfjs, await file.arrayBuffer())
  return parseCostructor(lines)
}
