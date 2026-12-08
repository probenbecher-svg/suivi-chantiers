import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, FileStack, FileUp, Loader2 } from 'lucide-react'
import { useData } from '../data/DataContext'
import { createProjectFromQuote } from '../data/createFromQuote'
import { QUOTE_SOURCE_LABEL, suggestedName, type ParsedQuote } from '../lib/quoteCommon'
import { scheduleForQuote, suggestedStatus } from '../lib/importPlan'
import { money, money2, dateFr, todayIso } from '../lib/format'
import { scheduleDates } from '../lib/schedule'
import { ttc } from '../lib/calc'
import { emptyProject, ProjectFields, type ProjectDraft } from '../components/forms'
import { Button, Card, PageHeader, SectionTitle } from '../components/ui'

export default function ProjectNew() {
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

  async function onPdf(f: File | undefined) {
    if (!f) return
    setParsing(true); setParseError(null)
    try {
      const { readQuotePdf } = await import('../lib/pdfBrowser')
      const q = await readQuotePdf(f)
      setParsed(q); setPdf(f)
      setDraft((d) => ({
        ...d,
        name: suggestedName(q, f.name),
        client_name: q.clientName ?? d.client_name,
        address: q.siteAddress ?? d.address,
        quote_number: q.quoteNumber ?? d.quote_number,
        quote_date: q.quoteDate ?? d.quote_date,
        start_date: q.startDate ?? d.start_date,
        end_date: q.endDate ?? d.end_date,
        amount_ht: q.totalHT ?? d.amount_ht,
        vat_rate: q.vatRate ?? d.vat_rate,
        status: suggestedStatus(q, todayIso()),
      }))
    } catch (e) {
      setParseError('Lecture du PDF impossible : ' + (e as Error).message)
    } finally { setParsing(false) }
  }

  const schedule = scheduleForQuote(db.settings.default_schedule, parsed?.depositPercent)
  const dates = scheduleDates(schedule, draft.start_date, draft.end_date)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const id = await createProjectFromQuote(insert, draft, {
        quote: parsed, pdf,
        steps: withSchedule ? schedule.map((s, i) => ({ ...s, due_date: dates[i], paid: false })) : [],
      })
      toast('Chantier créé')
      nav(`/chantiers/${id}`, { replace: true })
    } catch { setBusy(false) }
  }

  return (
    <form onSubmit={create} className="max-w-2xl mx-auto">
      <PageHeader title="Nouveau chantier" sub="Saisie manuelle, ou à partir d’un devis Bobby / Costructor."
        actions={<Link to="/import"><Button variant="secondary" size="sm" type="button"><FileStack size={16} /> Plusieurs devis</Button></Link>} />

      <Card className="p-4 mb-4">
        <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={(e) => onPdf(e.target.files?.[0])} />
        {!parsed ? (
          <button type="button" onClick={() => fileRef.current?.click()} disabled={parsing}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onPdf(e.dataTransfer.files[0]) }}
            className="w-full rounded-xl border border-dashed border-black/15 p-6 text-center transition hover:border-ink/50">
            {parsing ? <Loader2 className="mx-auto animate-spin" /> : <FileUp className="mx-auto" />}
            <div className="font-medium mt-2">{parsing ? 'Lecture du devis…' : 'Importer un devis Bobby ou Costructor (PDF)'}</div>
            <div className="text-xs text-muted mt-1">Client, chantier, montants, TVA, lots et dates sont remplis automatiquement.</div>
          </button>
        ) : (
          <div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="text-ok shrink-0" />
              <div className="text-sm min-w-0">
                <div className="font-medium">Devis {QUOTE_SOURCE_LABEL[parsed.source]} {parsed.quoteNumber} lu{parsed.signed ? ' · signé' : ''}</div>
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
