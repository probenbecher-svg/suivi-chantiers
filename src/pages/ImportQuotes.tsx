import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Check, ChevronDown, FileText, Loader2, PenLine, Trash2, UploadCloud } from 'lucide-react'
import { useData } from '../data/DataContext'
import { createProjectFromQuote, type PlannedStep, type ProjectDraft } from '../data/createFromQuote'
import { ttc } from '../lib/calc'
import { dateFr, money, money2, todayIso } from '../lib/format'
import { scheduleForQuote, suggestedStatus } from '../lib/importPlan'
import { QUOTE_SOURCE_LABEL, suggestedName, type ParsedQuote } from '../lib/quoteCommon'
import { scheduleDates } from '../lib/schedule'
import { STATUSES, type ProjectStatus } from '../lib/types'
import { Button, Card, Field, Input, PageHeader, Pill, Select, cx } from '../components/ui'

interface Item {
  key: string
  file: File
  state: 'reading' | 'ready' | 'error' | 'done'
  error?: string
  quote?: ParsedQuote
  draft?: ProjectDraft
  steps?: PlannedStep[]
  include: boolean
  duplicateOf?: string
  open: boolean
}

export default function ImportQuotes() {
  const { db, insert, toast } = useData()
  const nav = useNavigate()
  const [items, setItems] = useState<Item[]>([])
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const today = todayIso()

  const patch = (key: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)))

  async function addFiles(files: FileList | File[] | null | undefined) {
    const pdfs = [...(files ?? [])].filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
    if (!pdfs.length) return
    const fresh: Item[] = pdfs.map((file) => ({ key: crypto.randomUUID(), file, state: 'reading', include: true, open: false }))
    setItems((xs) => [...xs, ...fresh])
    const { readQuotePdf } = await import('../lib/pdfBrowser')
    for (const it of fresh) {
      try {
        const q = await readQuotePdf(it.file)
        const status = suggestedStatus(q, today)
        const draft: ProjectDraft = {
          name: suggestedName(q, it.file.name),
          client_name: q.clientName ?? null,
          address: q.siteAddress ?? q.clientAddress ?? null,
          status,
          quote_number: q.quoteNumber ?? null,
          quote_date: q.quoteDate ?? null,
          start_date: q.startDate ?? null,
          end_date: q.endDate ?? null,
          amount_ht: q.totalHT ?? 0,
          vat_rate: q.vatRate ?? 10,
          progress: 0,
          notes: null,
        }
        const tpl = scheduleForQuote(db.settings.default_schedule, q.depositPercent)
        const dates = scheduleDates(tpl, draft.start_date, draft.end_date)
        const steps: PlannedStep[] = tpl.map((s, i) => ({ ...s, due_date: dates[i], paid: false }))
        const dup = q.quoteNumber ? db.projects.find((p) => p.quote_number === q.quoteNumber) : undefined
        patch(it.key, { state: 'ready', quote: q, draft, steps, duplicateOf: dup?.name, include: !dup })
      } catch (e) {
        patch(it.key, { state: 'error', error: (e as Error).message, include: false })
      }
    }
  }

  const ready = items.filter((i) => i.state === 'ready' && i.include && i.draft?.name)
  const totalHT = ready.reduce((s, i) => s + (i.draft?.amount_ht ?? 0), 0)

  async function createAll() {
    setBusy({ done: 0, total: ready.length })
    let n = 0
    for (const it of ready) {
      try {
        await createProjectFromQuote(insert, it.draft!, { quote: it.quote, pdf: it.file, steps: it.steps })
        patch(it.key, { state: 'done' })
        n++
        setBusy({ done: n, total: ready.length })
      } catch { /* l’erreur est déjà affichée par le contexte */ }
    }
    setBusy(null)
    toast(`${n} chantier${n > 1 ? 's' : ''} créé${n > 1 ? 's' : ''}`)
    if (n === ready.length) nav('/chantiers')
  }

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Import" title="Importer des devis" sub="Bobby et Costructor · déposez plusieurs PDF à la fois, vérifiez, puis créez les chantiers d’un coup." />

      <input ref={fileRef} type="file" accept="application/pdf" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
      <button type="button" onClick={() => fileRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files) }}
        className={cx('group w-full rounded-3xl border border-dashed p-8 sm:p-10 text-center transition bg-white',
          drag ? 'border-ink bg-panel scale-[1.01]' : 'border-black/15 hover:border-ink/50')}>
        <span className="mx-auto w-14 h-14 rounded-2xl bg-accent text-ink grid place-items-center shadow-[0_10px_24px_-10px_rgb(255_196_0/0.6)] group-hover:-translate-y-0.5 transition"><UploadCloud size={24} /></span>
        <div className="font-semibold mt-4 tracking-[-0.01em]">Déposez vos devis PDF ici</div>
        <div className="text-sm text-muted mt-1">ou cliquez pour les choisir · client, montants, TVA, lots, dates et signature sont lus automatiquement</div>
        <div className="mt-4 flex justify-center gap-2"><Pill dot={false}>Bobby</Pill><Pill dot={false}>Costructor</Pill></div>
      </button>

      {items.length > 0 && (
        <div className="mt-6 space-y-3">
          {items.map((it) => <ImportCard key={it.key} it={it} patch={(p) => patch(it.key, p)} remove={() => setItems((xs) => xs.filter((x) => x.key !== it.key))} today={today} />)}
        </div>
      )}

      {items.some((i) => i.state === 'ready') && (
        <div className="sticky bottom-20 sm:bottom-4 mt-6 z-30">
          <div className="rounded-2xl bg-ink text-white p-3 pl-5 flex items-center gap-3 shadow-[0_20px_40px_-16px_rgb(0_0_0/0.6)]">
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-medium">{ready.length} chantier{ready.length > 1 ? 's' : ''} à créer</div>
              <div className="text-white/60 tabular text-xs">{money(totalHT)} HT au total</div>
            </div>
            <Button variant="secondary" disabled={!ready.length || !!busy} onClick={createAll} className="!bg-white">
              {busy ? <><Loader2 size={16} className="animate-spin" /> {busy.done}/{busy.total}</> : <><Check size={16} /> Créer</>}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function ImportCard({ it, patch, remove, today }: { it: Item; patch: (p: Partial<Item>) => void; remove: () => void; today: string }) {
  const q = it.quote
  const d = it.draft
  const totalTTC = d ? ttc(d.amount_ht, d.vat_rate) : 0
  const setDraft = (p: Partial<ProjectDraft>) => {
    if (!d) return
    const next = { ...d, ...p }
    // Les échéances suivent les dates du chantier.
    if (('start_date' in p || 'end_date' in p) && it.steps) {
      const dates = scheduleDates(it.steps, next.start_date, next.end_date)
      patch({ draft: next, steps: it.steps.map((s, i) => ({ ...s, due_date: dates[i] })) })
    } else patch({ draft: next })
  }
  const paidTTC = useMemo(() => (it.steps ?? []).filter((s) => s.paid).reduce((s, x) => s + (totalTTC * x.percent) / 100, 0), [it.steps, totalTTC])

  if (it.state === 'reading')
    return <Card className="p-4 flex items-center gap-3"><Loader2 size={18} className="animate-spin text-muted" /><span className="text-sm">Lecture de <b className="font-medium">{it.file.name}</b>…</span></Card>
  if (it.state === 'error')
    return (
      <Card className="p-4 flex items-start gap-3">
        <AlertTriangle size={18} className="text-bad shrink-0 mt-0.5" />
        <div className="text-sm flex-1 min-w-0"><div className="font-medium truncate">{it.file.name}</div><div className="text-muted">Lecture impossible : {it.error}</div></div>
        <button onClick={remove} className="p-1.5 rounded-lg hover:bg-black/[.05]" aria-label="Retirer"><Trash2 size={16} /></button>
      </Card>
    )
  if (!q || !d) return null

  return (
    <Card className={cx('overflow-hidden transition', !it.include && 'opacity-60', it.state === 'done' && 'opacity-70')}>
      <div className="p-4 sm:p-5 flex items-start gap-3">
        <label className="mt-1.5 shrink-0">
          <input type="checkbox" checked={it.include} disabled={it.state === 'done'} onChange={(e) => patch({ include: e.target.checked })} className="w-4 h-4 accent-black" aria-label="Importer ce devis" />
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill dot={false} className="!bg-ink !text-white">{QUOTE_SOURCE_LABEL[q.source]}</Pill>
            {q.quoteNumber && <span className="text-xs text-muted tabular">{q.quoteNumber}{q.quoteDate ? ` · ${dateFr(q.quoteDate)}` : ''}</span>}
            {q.signed ? <Pill tone="ok">Signé{q.signedDate ? ` le ${dateFr(q.signedDate)}` : ''}</Pill> : <Pill tone="info">Non signé</Pill>}
            {it.state === 'done' && <Pill tone="ok">Créé</Pill>}
          </div>
          <div className="mt-1.5 font-semibold tracking-[-0.01em] truncate">{d.name || '—'}</div>
          <div className="text-sm text-muted truncate">{[d.client_name, d.address].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="font-semibold tabular">{money(d.amount_ht)} <span className="text-xs font-normal text-muted">HT</span></div>
          <div className="text-xs text-muted tabular">{money2(totalTTC)} TTC · TVA {String(d.vat_rate).replace('.', ',')} %</div>
        </div>
      </div>

      {(it.duplicateOf || q.warnings.length > 0) && (
        <div className="px-4 sm:px-5 pb-3 space-y-1.5">
          {it.duplicateOf && <div className="text-xs rounded-lg bg-amber-50 text-warn p-2 flex gap-1.5"><AlertTriangle size={14} className="shrink-0" /> Ce devis semble déjà importé (« {it.duplicateOf} ») : décoché par défaut.</div>}
          {q.warnings.map((w) => <div key={w} className="text-xs rounded-lg bg-amber-50 text-warn p-2">{w}</div>)}
        </div>
      )}

      <div className="px-4 sm:px-5 pb-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <Stat label="Début" value={dateFr(d.start_date)} />
        <Stat label="Fin prévue" value={`${dateFr(d.end_date)}${q.durationLabel ? ` (${q.durationLabel})` : ''}`} />
        <Stat label="Lots" value={`${q.lots.length}`} />
        <Stat label="Acompte commande" value={q.depositPercent ? `${q.depositPercent} %` : '—'} />
      </div>

      {it.state !== 'done' && (
        <>
          <button onClick={() => patch({ open: !it.open })} className="w-full flex items-center justify-between px-4 sm:px-5 py-3 border-t border-line text-sm hover:bg-panel transition">
            <span className="inline-flex items-center gap-2 font-medium"><PenLine size={15} /> Vérifier et ajuster</span>
            <span className="inline-flex items-center gap-2 text-muted text-xs">
              <span>{STATUSES.find((s) => s.id === d.status)?.label}{paidTTC > 0 ? ` · ${money(paidTTC)} déjà encaissés` : ''}</span>
              <ChevronDown size={16} className={cx('transition', it.open && 'rotate-180')} />
            </span>
          </button>
          {it.open && (
            <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-line bg-panel space-y-5">
              <div className="grid sm:grid-cols-2 gap-3 pt-3">
                <Field label="Nom du chantier"><Input value={d.name} onChange={(e) => setDraft({ name: e.target.value })} /></Field>
                <Field label="Statut">
                  <Select value={d.status} onChange={(e) => setDraft({ status: e.target.value as ProjectStatus })}>
                    {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </Select>
                </Field>
                <Field label="Client"><Input value={d.client_name ?? ''} onChange={(e) => setDraft({ client_name: e.target.value || null })} /></Field>
                <Field label="Adresse du chantier"><Input value={d.address ?? ''} onChange={(e) => setDraft({ address: e.target.value || null })} /></Field>
                <Field label="Début des travaux"><Input type="date" value={d.start_date ?? ''} onChange={(e) => setDraft({ start_date: e.target.value || null })} /></Field>
                <Field label="Fin prévue"><Input type="date" value={d.end_date ?? ''} onChange={(e) => setDraft({ end_date: e.target.value || null })} /></Field>
              </div>

              {q.lots.length > 0 && (
                <div>
                  <div className="text-[13px] font-medium text-ink-2 mb-1.5">Lots du devis</div>
                  <div className="rounded-xl bg-white shadow-card divide-y divide-line text-sm">
                    {q.lots.map((l) => {
                      const share = d.amount_ht ? (l.amountHT / d.amount_ht) * 100 : 0
                      return (
                        <div key={l.name} className="px-3 py-2 flex items-center gap-3">
                          <span className="flex-1 truncate">{l.name}</span>
                          <span className="hidden sm:block w-24 h-1 rounded-full bg-black/[.06] overflow-hidden"><span className="block h-full bg-ink/70" style={{ width: `${share}%` }} /></span>
                          <span className="tabular w-24 text-right">{money(l.amountHT)}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-end justify-between mb-1.5 gap-2">
                  <div className="text-[13px] font-medium text-ink-2">Échéancier — cochez ce qui est déjà encaissé</div>
                  <button type="button" className="text-xs underline underline-offset-4 text-muted hover:text-ink shrink-0"
                    onClick={() => patch({ steps: it.steps!.map((s) => ({ ...s, paid: !!s.due_date && s.due_date <= today })) })}>
                    Échéances passées = encaissées
                  </button>
                </div>
                <div className="rounded-xl bg-white shadow-card divide-y divide-line text-sm">
                  {it.steps!.map((s, i) => (
                    <label key={i} className="px-3 py-2.5 flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={s.paid} onChange={(e) => patch({ steps: it.steps!.map((x, k) => (k === i ? { ...x, paid: e.target.checked } : x)) })} className="w-4 h-4 accent-black" />
                      <span className="flex-1 min-w-0">
                        <span className="block truncate">{s.label} <span className="text-muted">· {String(s.percent).replace('.', ',')} %</span></span>
                        <span className="block text-xs text-muted">{s.due_date ? `Échéance ${dateFr(s.due_date)}` : 'Échéance à définir'}</span>
                      </span>
                      <span className="tabular font-medium">{money2((totalTTC * s.percent) / 100)}</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted mt-1.5">Les acomptes cochés sont enregistrés comme encaissés à leur date d’échéance (modifiable ensuite dans le chantier).</p>
              </div>

              <div className="flex items-center justify-between text-xs text-muted">
                <span className="inline-flex items-center gap-1.5 truncate"><FileText size={14} /> {it.file.name} · rangé dans « Devis »</span>
                <button onClick={remove} className="inline-flex items-center gap-1 hover:text-bad"><Trash2 size={14} /> Retirer</button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-soft px-3 py-2"><div className="text-muted">{label}</div><div className="font-medium text-ink tabular mt-0.5 truncate">{value}</div></div>
)
