// Reconstitue des lignes de texte (avec positions) à partir des items pdf.js.
export interface PdfItem { str: string; x: number; y: number; page: number }
export interface PdfLine { page: number; y: number; text: string; items: { str: string; x: number }[] }

export function itemsToLines(items: PdfItem[], tolerance = 2.5): PdfLine[] {
  const lines: PdfLine[] = []
  const sorted = items
    .filter((i) => i.str.trim() !== '')
    .sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
  for (const it of sorted) {
    const line = lines.find((l) => l.page === it.page && Math.abs(l.y - it.y) <= tolerance)
    if (line) line.items.push({ str: it.str, x: it.x })
    else lines.push({ page: it.page, y: it.y, text: '', items: [{ str: it.str, x: it.x }] })
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x)
    l.text = l.items.map((i) => i.str.trim()).join(' ').replace(/\s+/g, ' ').trim()
  }
  return lines.sort((a, b) => a.page - b.page || b.y - a.y)
}

// pdfjs est injecté pour pouvoir utiliser la version navigateur ou Node.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function extractPdfLines(pdfjs: any, data: ArrayBuffer | Uint8Array): Promise<PdfLine[]> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data instanceof Uint8Array ? data.slice() : data) }).promise
  const items: PdfItem[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    for (const it of content.items as { str?: string; transform?: number[] }[]) {
      if (typeof it.str !== 'string' || !it.transform) continue
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], page: p })
    }
  }
  return itemsToLines(items)
}
