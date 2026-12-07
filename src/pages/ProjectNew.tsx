import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, FileUp, Loader2 } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend } from '../data/backend'
import type { ParsedQuote } from '../lib/costructor'
import { money, money2, dateFr, uid } from '../lib/format'
import { scheduleDates } from '../lib/schedule'
import { ttc } from '../lib/calc'
import { emptyProject, ProjectFields, type ProjectDraft } from '../components/forms'
import { Button, Card, SectionTitle } from '../components/ui'

export default function ProjectNew() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { db, insert, toast } = useData()
  const [draft, setDraft] = useState<ProjectDraft>(emptyProject())
  const [parsed, setParsed] = useState<ParsedQuote | null>(null)
  const [pdf, setPdf] = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [withSchedule, setWithSchedule] = useState(true)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const importMode = params.get('import') === '1'

  async function onPdf(f: File | undefined) {
    if (!f) return
    setParsing(true); setParseError(null)
    try {
      const { readCostructorPdf } = await import('../lib/pdfBrowser')
      const q = await readCostructorPdf(f)
      setParsed(q); setPdf(f)
      setDraft((d) => ({
        ...d,
        name: [q.siteName, q.siteAddress?.split(',')[0]].filter(Boolean).join(' — ') || f.name.replace(/\.pdf$/i, ''),
        client_name: q.clientName ?? d.client_name,
        address: q.siteAddress ?? d.address,
        quote_number: q.quoteNumber ?? d.quote_number,
        quote_date: q.quoteDate ?? d.quote_date,
        start_date: q.startDate ?? d.start_date,
        end_date: q.endDate ?? d.end_date,
        amount_ht: q.totalHT ?? d.amount_ht,
        vat_rate: q.vatRate ?? d.vat_rate,
        status: 'signe',
      }))
    } catch (e) {
      setParseError('Lecture du PDF impossible : ' + (e as Error).message)
    } finally { setParsing(false) }
  }

  const schedule = db.settings.default_schedule
  const dates = scheduleDates(schedule, draft.start_date, draft.end_date)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const id = uid()
      await insert('projects', { id, ...draft })
      if (parsed) {
        for (const [i, l] of parsed.lots.entries())
          await insert('quote_lots', { id: uid(), project_id: id, position: i, name: l.name, amount_ht: l.amountHT })
      }
      if (withSchedule) {
        for (const [i, s] of schedule.entries())
          await insert('payment_steps', { id: uid(), project_id: id, position: i, label: s.label, percent: s.percent, due_date: dates[i], status: 'a_appeler', paid_date: null, paid_amount: null, method: null })
      }
      if (pdf) {
        const path = await backend.uploadFile(id, pdf, pdf.name)
        await insert('documents', { id: uid(), project_id: id, category: 'devis', name: pdf.name, kind: 'file', storage_path: path, url: null, mime: 'application/pdf', size: pdf.size })
      }
      toast('Chantier créé')
      nav(`/chantiers/${id}`, { replace: true })
    } catch { setBusy(false) }
  }

  return (
    <form onSubmit={create} className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold tracking-tight mb-4">Nouveau chantier</h1>

      <Card className="p-4 mb-4">
        <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => onPdf(e.target.files?.[0])} />
        {!parsed ? (
          <button type="button" onClick={() => fileRef.current?.click()} disabled={parsing}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onPdf(e.dataTransfer.files[0]) }}
            className={`w-full rounded-xl border-2 border-dashed p-6 text-center transition ${importMode ? 'border-ink' : 'border-line'} hover:border-ink`}>
            {parsing ? <Loader2 className="mx-auto animate-spin" /> : <FileUp className="mx-auto" />}
            <div className="font-medium mt-2">{parsing ? 'Lecture du devis…' : 'Importer un devis Costructor (PDF)'}</div>
            <div className="text-xs text-muted mt-1">Client, chantier, montants, TVA, lots et dates sont remplis automatiquement.</div>
          </button>
        ) : (
          <div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="text-ok shrink-0" />
              <div className="text-sm min-w-0">
                <div className="font-medium">Devis {parsed.quoteNumber} lu</div>
                <div className="text-muted">{money2(parsed.totalHT ?? 0)} HT · TVA {parsed.vatRate} % · {money2(parsed.totalTTC ?? 0)} TTC · {parsed.lots.length} lots · début {dateFr(parsed.startDate)}{parsed.durationLabel ? ` (${parsed.durationLabel})` : ''}</div>
              </div>
            </div>
            {parsed.warnings.map((w) => <div key={w} className="mt-2 text-xs rounded-lg bg-amber-50 text-warn p-2">{w}</div>)}
          </div>
        )}
        {parseError && <p className="text-sm text-bad mt-2">{parseError}</p>}
      </Card>

      <Card className="p-4"><ProjectFields value={draft} onChange={setDraft} /></Card>

      {parsed && parsed.lots.length > 0 && (
        <>
          <SectionTitle>Lots du devis</SectionTitle>
          <Card className="divide-y divide-line">
            {parsed.lots.map((l) => (
              <div key={l.name} className="flex justify-between px-4 py-2.5 text-sm"><span>{l.name}</span><span className="tabular">{money(l.amountHT)}</span></div>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Échéancier d’acomptes</SectionTitle>
      <Card className="p-4">
        <label className="flex items-center gap-2 text-sm mb-3"><input type="checkbox" checked={withSchedule} onChange={(e) => setWithSchedule(e.target.checked)} className="w-4 h-4 accent-black" /> Créer l’échéancier par défaut (modifiable ensuite)</label>
        {withSchedule && (
          <div className="divide-y divide-line text-sm">
            {schedule.map((s, i) => (
              <div key={i} className="flex justify-between py-2 tabular">
                <span>{s.label} <span className="text-muted">· {s.percent} %{dates[i] ? ` · ${dateFr(dates[i])}` : ''}</span></span>
                <span className="font-medium">{money2(ttc(draft.amount_ht, draft.vat_rate) * s.percent / 100)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="sticky bottom-20 sm:bottom-4 mt-6">
        <Button type="submit" className="w-full shadow-lg" disabled={busy || !draft.name}>{busy ? 'Création…' : 'Créer le chantier'}</Button>
      </div>
    </form>
  )
}
