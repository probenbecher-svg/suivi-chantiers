import { useEffect, useRef, useState } from 'react'
import { FileText, Image as ImageIcon, Link2, Receipt, Sheet as SheetIcon } from 'lucide-react'
import { isImage, isPdf, isSheet, useFileUrl } from '../lib/files'
import { openPdf, renderPage } from '../lib/pdfRender'
import { cx } from './ui'

export interface TileDoc { kind: 'file' | 'link'; storage_path: string | null; mime: string | null; name: string }

/** Vignette d’un document : 1re page du PDF ou photo, nom lisible en dessous. Un clic ouvre l’aperçu. */
export default function DocTile({ doc, label, sub, onOpen, receipt }: { doc: TileDoc; label: string; sub?: string; onOpen: () => void; receipt?: boolean }) {
  return (
    <button type="button" onClick={onOpen} className="group text-left min-w-0">
      <div className="aspect-[3/4] rounded-xl overflow-hidden bg-soft shadow-card relative group-hover:shadow-md transition">
        <Thumb doc={doc} receipt={receipt} />
      </div>
      <div className="mt-1.5 text-[13px] font-medium leading-snug line-clamp-2 break-words">{label}</div>
      {sub && <div className="text-[11px] text-muted truncate">{sub}</div>}
    </button>
  )
}

function Thumb({ doc, receipt }: { doc: TileDoc; receipt?: boolean }) {
  const file = doc.kind === 'file' ? doc.storage_path : null
  const { url } = useFileUrl(file && (isImage(doc.mime, doc.name) || isPdf(doc.mime, doc.name) || !doc.mime) ? file : null)
  const icon = doc.kind === 'link' ? <Link2 size={22} /> : receipt ? <Receipt size={22} /> : isImage(doc.mime, doc.name) ? <ImageIcon size={22} /> : isSheet(doc.mime, doc.name) ? <SheetIcon size={22} /> : <FileText size={22} />
  if (url && isImage(doc.mime, doc.name)) return <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
  if (url && (isPdf(doc.mime, doc.name) || !doc.mime)) return <PdfThumb url={url} fallback={icon} />
  return <div className="w-full h-full grid place-items-center text-muted">{icon}</div>
}

function PdfThumb({ url, fallback }: { url: string; fallback: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const d = await openPdf(url)
        const p = await d.getPage(1)
        if (!alive || !ref.current) return
        await renderPage(p, ref.current, ref.current.parentElement?.clientWidth || 160)
        if (alive) setState('ok')
      } catch { if (alive) setState('error') }
    })()
    return () => { alive = false }
  }, [url])
  return (
    <>
      <canvas ref={ref} className={cx('!w-full !h-auto block', state !== 'ok' && 'hidden')} />
      {state !== 'ok' && <div className="absolute inset-0 grid place-items-center text-muted">{fallback}</div>}
    </>
  )
}
