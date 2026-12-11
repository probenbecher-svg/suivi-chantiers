import { useEffect, useState } from 'react'
import { Download, ExternalLink, Trash2 } from 'lucide-react'
import type { DocumentItem } from '../lib/types'
import { googleEmbed } from '../lib/google'
import { isImage, isPdf, isSheet, useFileUrl } from '../lib/files'
import { Button, Sheet } from './ui'
import PdfView from './PdfView'

export default function DocViewer({ doc, onClose, onDelete }: { doc: DocumentItem | null; onClose: () => void; onDelete?: () => void }) {
  return (
    <Sheet open={!!doc} onClose={onClose} title={doc?.name ?? ''} wide>
      {doc && (doc.kind === 'link' ? <LinkView url={doc.url!} /> : <FileView doc={doc} />)}
      {doc && onDelete && <div className="text-center mt-2"><button type="button" onClick={onDelete} className="inline-flex items-center gap-1.5 text-xs text-bad hover:underline"><Trash2 size={14} /> Supprimer ce document</button></div>}
    </Sheet>
  )
}

function LinkView({ url }: { url: string }) {
  const g = googleEmbed(url)
  return (
    <div className="space-y-3">
      <iframe src={g.embedUrl} className="w-full h-[70dvh] rounded-xl border border-line bg-panel" allow="autoplay" title="Aperçu" />
      <a href={url} target="_blank" rel="noreferrer"><Button variant="secondary" className="w-full"><ExternalLink size={18} /> Ouvrir dans {g.label}</Button></a>
    </div>
  )
}

export function FileView({ doc }: { doc: Pick<DocumentItem, 'storage_path' | 'mime' | 'name'> }) {
  const { url, error } = useFileUrl(doc.storage_path)
  if (error) return <p className="text-bad text-sm">Impossible d’ouvrir le fichier : {error}</p>
  if (!url) return <p className="text-muted text-sm">Chargement…</p>
  return (
    <div className="space-y-3">
      {isImage(doc.mime, doc.name) ? <img src={url} alt={doc.name} className="max-h-[70dvh] mx-auto rounded-xl" />
        : isPdf(doc.mime, doc.name) ? <PdfView url={url} />
          : isSheet(doc.mime, doc.name) ? <SheetPreview url={url} />
            : <p className="text-sm text-muted text-center py-8">Pas d’aperçu pour ce type de fichier.</p>}
      <div className="text-center"><a href={url} download={doc.name} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink"><Download size={14} /> Enregistrer une copie</a></div>
    </div>
  )
}

function SheetPreview({ url }: { url: string }) {
  const [sheets, setSheets] = useState<{ name: string; html: string }[] | null>(null)
  const [active, setActive] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const XLSX = await import('xlsx')
        const buf = await (await fetch(url)).arrayBuffer()
        const wb = XLSX.read(buf, { type: 'array' })
        const out = wb.SheetNames.map((name) => ({ name, html: XLSX.utils.sheet_to_html(wb.Sheets[name], { header: '', footer: '' }) }))
        if (alive) setSheets(out)
      } catch (e) { if (alive) setErr((e as Error).message) }
    })()
    return () => { alive = false }
  }, [url])
  if (err) return <p className="text-bad text-sm">Lecture du tableau impossible : {err}</p>
  if (!sheets) return <p className="text-muted text-sm">Lecture du tableau…</p>
  return (
    <div>
      {sheets.length > 1 && (
        <div className="flex gap-1 overflow-x-auto mb-2">
          {sheets.map((s, i) => <button key={s.name} onClick={() => setActive(i)} className={`px-3 h-8 rounded-lg text-sm whitespace-nowrap ${i === active ? 'bg-ink text-white' : 'bg-soft'}`}>{s.name}</button>)}
        </div>
      )}
      <div className="xlsx-preview overflow-auto max-h-[65dvh] rounded-xl border border-line text-sm [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_td]:whitespace-nowrap [&_table]:border-collapse"
        dangerouslySetInnerHTML={{ __html: sheets[active].html }} />
    </div>
  )
}
