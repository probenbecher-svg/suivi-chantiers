// Affichage des PDF avec pdf.js (identique sur iPhone, Android et ordinateur, sans téléchargement).
/* eslint-disable @typescript-eslint/no-explicit-any */
let lib: Promise<any> | null = null
export function pdfjs() {
  lib ??= (async () => {
    const m = await import('pdfjs-dist')
    m.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    return m
  })()
  return lib
}

export async function openPdf(url: string) {
  const m = await pdfjs()
  return m.getDocument({ url }).promise
}

/** Dessine une page dans un canvas à la largeur CSS `width` (net sur écrans haute densité). */
export async function renderPage(page: any, canvas: HTMLCanvasElement, width: number) {
  const base = page.getViewport({ scale: 1 })
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  const viewport = page.getViewport({ scale: (width / base.width) * dpr })
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  canvas.style.width = `${width}px`
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`
  await page.render({ canvasContext: canvas.getContext('2d')!, viewport, canvas }).promise
}
