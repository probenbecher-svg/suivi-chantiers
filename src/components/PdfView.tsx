import { useEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { openPdf, renderPage } from '../lib/pdfRender'

/** Lecteur PDF intégré : toutes les pages, à la largeur de l’écran, avec zoom. */
export default function PdfView({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<any>(null) // eslint-disable-line @typescript-eslint/no-explicit-any
  const [err, setErr] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    let alive = true
    setDoc(null); setErr(null)
    openPdf(url).then((d) => alive && setDoc(d)).catch((e) => alive && setErr(e.message))
    return () => { alive = false }
  }, [url])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div className="relative">
      <div ref={box} className="h-[72dvh] overflow-auto rounded-xl bg-soft overscroll-contain">
        {err ? <p className="text-bad text-sm p-4">Lecture du PDF impossible : {err}</p>
          : !doc || !width ? <p className="text-muted text-sm p-4">Ouverture du document…</p>
            : <div className="p-2 space-y-2" style={{ width: Math.max(width, (width - 16) * zoom + 16) }}>
                {Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} n={i + 1} width={Math.round((width - 16) * zoom)} />)}
              </div>}
      </div>
      {doc && (
        <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-white/95 shadow-card p-1 text-sm">
          <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} className="w-8 h-8 grid place-items-center rounded-full hover:bg-black/[.05] disabled:opacity-30" disabled={zoom <= 1} aria-label="Dézoomer"><Minus size={16} /></button>
          <span className="tabular w-10 text-center text-xs">{Math.round(zoom * 100)} %</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.5))} className="w-8 h-8 grid place-items-center rounded-full hover:bg-black/[.05] disabled:opacity-30" disabled={zoom >= 3} aria-label="Zoomer"><Plus size={16} /></button>
        </div>
      )}
      {doc && <div className="absolute left-3 bottom-3 rounded-full bg-white/95 shadow-card px-3 h-10 grid place-items-center text-xs text-muted">{doc.numPages} page{doc.numPages > 1 ? 's' : ''}</div>}
    </div>
  )
}

function Page({ doc, n, width }: { doc: any; n: number; width: number }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let alive = true
    doc.getPage(n).then((p: unknown) => alive && ref.current && renderPage(p, ref.current, width)).catch(() => {})
    return () => { alive = false }
  }, [doc, n, width])
  return <canvas ref={ref} className="block mx-auto bg-white shadow-card rounded-sm" style={{ width }} />
}
