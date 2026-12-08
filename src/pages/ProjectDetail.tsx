import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarClock, Camera, FileSpreadsheet, ExternalLink, FileText, FileUp, Image as ImageIcon, Link2, Pencil, Plus, Receipt, Sheet as SheetIcon, Trash2, Wallet } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend } from '../data/backend'
import { isStepLate, marginAlert, projectFinance, round2, stepAmount, ttc } from '../lib/calc'
import { dateFr, fileSize, money, money2, pct, todayIso, uid } from '../lib/format'
import { isImage, isSheet, useFileUrl } from '../lib/files'
import { realignSteps, scheduleDates } from '../lib/schedule'
import type { DocumentItem, Expense, PaymentStep, Project, ProjectStatus } from '../lib/types'
import { DOC_CATEGORIES, EXPENSE_CATEGORIES, STATUSES } from '../lib/types'
import { DocumentForm, ExpenseForm, ProjectFields, StepPaidForm, type ProjectDraft } from '../components/forms'
import DocViewer, { FileView } from '../components/DocViewer'
import SupplyImport, { sourceUrl } from '../components/SupplyImport'
import { Button, Card, Empty, Field, Input, Kpi, Monogram, MoneyInput, Pill, Progress, SectionTitle, Segmented, Select, Sheet, StatusBadge, StepBadge, cx } from '../components/ui'

type Tab = 'synthese' | 'encaissements' | 'depenses' | 'documents'
const TABS: { id: Tab; label: string }[] = [
  { id: 'synthese', label: 'Synthèse' },
  { id: 'encaissements', label: 'Encaissements' },
  { id: 'depenses', label: 'Dépenses' },
  { id: 'documents', label: 'Documents' },
]

export default function ProjectDetail() {
  const { id } = useParams()
  const { db, loading, update } = useData()
  const [tab, setTab] = useState<Tab>('synthese')
  const [editRequest, setEditRequest] = useState(0)
  const project = db.projects.find((p) => p.id === id)
  if (loading) return <p className="text-muted">Chargement…</p>
  if (!project) return <Card><Empty title="Chantier introuvable" action={<Link to="/chantiers"><Button variant="secondary">Retour aux chantiers</Button></Link>} /></Card>

  return (
    <div>
      <Link to="/chantiers" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink mb-4 transition"><ArrowLeft size={16} /> Chantiers</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <Monogram text={project.name} className="!w-12 !h-12 !rounded-2xl !text-sm" />
          <div className="min-w-0">
            <h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em]">
              <button type="button" onClick={() => { setTab('synthese'); setEditRequest((n) => n + 1) }} className="text-left hover:underline decoration-black/20 underline-offset-4" title="Modifier le chantier">{project.name}</button>
            </h1>
            <p className="text-sm text-muted mt-0.5">{[project.client_name, project.address].filter(Boolean).join(' · ') || '—'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={project.status} />
              {project.quote_number && <Pill dot={false}>Devis {project.quote_number}</Pill>}
              {(project.start_date || project.end_date) && <Pill dot={false}>{dateFr(project.start_date)} → {dateFr(project.end_date)}</Pill>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => { setTab('synthese'); setEditRequest((n) => n + 1) }}><Pencil size={14} /> Modifier</Button>
          <Select value={project.status} onChange={(e) => update('projects', project.id, { status: e.target.value as ProjectStatus })} className="!w-auto !h-9 text-sm" aria-label="Statut">
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </div>
      </div>

      <div className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-0 z-30 bg-soft/80 backdrop-blur-xl">
        <Segmented value={tab} onChange={setTab} options={TABS} className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none" />
      </div>

      <div className="mt-4">
        {tab === 'synthese' && <Synthese project={project} editRequest={editRequest} />}
        {tab === 'encaissements' && <Encaissements project={project} />}
        {tab === 'depenses' && <Depenses project={project} />}
        {tab === 'documents' && <Documents project={project} />}
      </div>
    </div>
  )
}

// ============================================================ Synthèse
function Synthese({ project, editRequest = 0 }: { project: Project; editRequest?: number }) {
  const { db, update, remove, toast } = useData()
  const nav = useNavigate()
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState<ProjectDraft>(project)
  const [progress, setProgress] = useState(project.progress)
  const [realign, setRealign] = useState(true)
  // Ouverture demandée depuis l’en-tête (bouton « Modifier » ou clic sur le nom).
  useEffect(() => {
    if (!editRequest) return
    setDraft(project); setRealign(true); setEdit(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRequest])
  const projectSteps = db.payment_steps.filter((s) => s.project_id === project.id)
  const datesChanged = draft.start_date !== project.start_date || draft.end_date !== project.end_date
  const moves = datesChanged ? realignSteps(projectSteps, draft.start_date, draft.end_date) : []
  const f = projectFinance(project, db.payment_steps, db.expenses, todayIso())
  const threshold = db.settings.margin_threshold
  const lots = db.quote_lots.filter((l) => l.project_id === project.id).sort((a, b) => a.position - b.position)
  const exps = db.expenses.filter((e) => e.project_id === project.id)
  const spentByLot = (name: string) => round2(exps.filter((e) => e.lot === name).reduce((s, e) => s + Number(e.amount_ht), 0))
  const unassigned = round2(exps.filter((e) => !e.lot).reduce((s, e) => s + Number(e.amount_ht), 0))
  const low = marginAlert(f, threshold)

  async function del() {
    if (!confirm(`Supprimer définitivement « ${project.name} » et tous ses documents, dépenses et acomptes ?`)) return
    const paths = [...db.documents.filter((d) => d.project_id === project.id).map((d) => d.storage_path), ...exps.map((e) => e.receipt_path)].filter(Boolean) as string[]
    await Promise.allSettled(paths.map((p) => backend.removeFile(p)))
    await remove('projects', project.id)
    toast('Chantier supprimé')
    nav('/chantiers', { replace: true })
  }

  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Facturé HT" value={money(f.billedHT)} sub={`${money(f.billedTTC)} TTC · TVA ${String(project.vat_rate).replace('.', ',')} %`} />
        <Kpi label="Coût réel HT" value={money(f.costHT)} sub={`Fourn. ${money(f.materialsHT)} · S-T ${money(f.subcontractHT)}`} />
        <Kpi label="Marge brute HT" value={money(f.marginHT)} sub={f.costHT ? `${pct(f.marginPct)}${low ? ` · sous le seuil de ${threshold} %` : ''}` : 'Aucune dépense saisie'} tone={f.costHT ? (low ? 'bad' : 'ok') : undefined} />
        <Kpi label="Encaissé TTC" value={money(f.receivedTTC)} sub={`Reste ${money(f.remainingTTC)}${f.lateTTC ? ` · ${money(f.lateTTC)} en retard` : ''}`} tone={f.lateTTC ? 'bad' : undefined} />
      </div>

      <Card className="p-4 mt-3">
        <div className="flex justify-between text-sm mb-2"><span className="font-medium">Avancement du chantier</span><span className="tabular">{progress} %</span></div>
        <input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))}
          onPointerUp={() => progress !== project.progress && update('projects', project.id, { progress })}
          onKeyUp={() => progress !== project.progress && update('projects', project.id, { progress })}
          className="w-full accent-black" aria-label="Avancement" />
        <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
          <div>
            <div className="flex justify-between text-xs text-muted mb-1 tabular"><span>Coûts / facturé</span><span>{pct(f.costRatio, 0)}</span></div>
            <Progress value={f.costRatio} tone={f.costRatio > 100 - threshold ? 'bad' : 'ink'} />
          </div>
          <div>
            <div className="flex justify-between text-xs text-muted mb-1 tabular"><span>Encaissé / TTC</span><span>{pct(f.receivedPct, 0)}</span></div>
            <Progress value={f.receivedPct} tone="ok" />
          </div>
        </div>
        <p className="text-xs text-muted mt-3">Repère : si l’avancement dépasse nettement la part encaissée, pensez à appeler l’acompte suivant.</p>
      </Card>

      {lots.length > 0 && (
        <>
          <SectionTitle>Budget par lot (devis vs dépensé)</SectionTitle>
          <Card className="overflow-hidden">
            <table className="w-full text-sm tabular">
              <thead className="text-xs text-muted bg-panel"><tr><th className="text-left font-medium px-4 py-2">Lot</th><th className="text-right font-medium px-2 py-2">Devis HT</th><th className="text-right font-medium px-4 py-2">Dépensé HT</th></tr></thead>
              <tbody className="divide-y divide-line">
                {lots.map((l) => {
                  const spent = spentByLot(l.name)
                  return (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5">{l.name}</td>
                      <td className="px-2 py-2.5 text-right">{money(l.amount_ht)}</td>
                      <td className={cx('px-4 py-2.5 text-right', spent > Number(l.amount_ht) * (1 - threshold / 100) && 'text-bad font-medium')}>{spent ? money(spent) : '—'}</td>
                    </tr>
                  )
                })}
                {unassigned > 0 && <tr><td className="px-4 py-2.5 text-muted">Non affecté à un lot</td><td /><td className="px-4 py-2.5 text-right">{money(unassigned)}</td></tr>}
              </tbody>
            </table>
            <p className="text-xs text-muted px-4 py-2 border-t border-line">En rouge : lot dont les dépenses dépassent {100 - threshold} % du montant devisé (marge du lot sous {threshold} %).</p>
          </Card>
        </>
      )}

      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => { setDraft(project); setRealign(true); setEdit(true) }}><Pencil size={14} /> Modifier</Button>}>Informations</SectionTitle>
      <Card className="p-4 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
        <Info label="Client" value={project.client_name} />
        <Info label="Adresse" value={project.address} />
        <Info label="Devis" value={[project.quote_number, project.quote_date && `du ${dateFr(project.quote_date)}`].filter(Boolean).join(' ')} />
        <Info label="Dates" value={`${dateFr(project.start_date)} → ${dateFr(project.end_date)}`} />
        {project.notes && <div className="sm:col-span-2"><Info label="Notes" value={project.notes} /></div>}
      </Card>
      <div className="mt-6"><Button variant="danger" size="sm" onClick={del}><Trash2 size={14} /> Supprimer le chantier</Button></div>

      <Sheet open={edit} onClose={() => setEdit(false)} title="Modifier le chantier">
        <form onSubmit={async (e) => {
          e.preventDefault()
          const { id: _i, created_at: _c, updated_at: _u, ...patch } = draft as Project
          await update('projects', project.id, patch)
          if (realign && moves.length) for (const m of moves) await update('payment_steps', m.id, { due_date: m.due_date })
          setEdit(false)
          toast(realign && moves.length ? `Chantier mis à jour · ${moves.length} échéance${moves.length > 1 ? 's' : ''} recalée${moves.length > 1 ? 's' : ''}` : 'Chantier mis à jour')
        }}>
          <ProjectFields value={draft} onChange={setDraft} />
          {datesChanged && moves.length > 0 && (
            <label className="mt-4 flex items-start gap-3 rounded-xl bg-soft p-3 text-sm cursor-pointer">
              <input type="checkbox" checked={realign} onChange={(e) => setRealign(e.target.checked)} className="w-4 h-4 mt-0.5 accent-black" />
              <span>
                <span className="font-medium">Recaler les appels de fonds sur les nouvelles dates</span>
                <span className="block text-xs text-muted mt-0.5">{moves.length} échéance{moves.length > 1 ? 's' : ''} non encaissée{moves.length > 1 ? 's' : ''}, réparties du {dateFr(draft.start_date)} au {dateFr(draft.end_date)}. Les acomptes déjà encaissés ne bougent pas.</span>
              </span>
            </label>
          )}
          <Button type="submit" className="w-full mt-5">Enregistrer</Button>
        </form>
      </Sheet>
    </div>
  )
}
const Info = ({ label, value }: { label: string; value: string | null | undefined }) => (
  <div><div className="text-xs text-muted">{label}</div><div className="whitespace-pre-line">{value || '—'}</div></div>
)

// ============================================================ Encaissements
function Encaissements({ project }: { project: Project }) {
  const { db, update, insert, remove, toast } = useData()
  const [paying, setPaying] = useState<PaymentStep | null>(null)
  const [editing, setEditing] = useState(false)
  const today = todayIso()
  const steps = db.payment_steps.filter((s) => s.project_id === project.id).sort((a, b) => a.position - b.position)
  const f = projectFinance(project, db.payment_steps, db.expenses, today)
  const moves = realignSteps(steps, project.start_date, project.end_date)

  async function applyDefault() {
    for (const [i, s] of db.settings.default_schedule.entries())
      await insert('payment_steps', { id: uid(), project_id: project.id, position: i, label: s.label, percent: s.percent, due_date: scheduleDates(db.settings.default_schedule, project.start_date, project.end_date)[i], status: 'a_appeler', paid_date: null, paid_amount: null, method: null })
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Total TTC" value={money(f.billedTTC)} />
        <Kpi label="Encaissé" value={money(f.receivedTTC)} sub={pct(f.receivedPct, 0)} tone="ok" />
        <Kpi label="Reste" value={money(f.remainingTTC)} sub={f.lateTTC ? `${money(f.lateTTC)} en retard` : f.calledTTC ? `${money(f.calledTTC)} appelé` : undefined} tone={f.lateTTC ? 'bad' : undefined} />
      </div>

      <SectionTitle action={steps.length > 0 && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}><Pencil size={14} /> Modifier l’échéancier</Button>}>Échéancier</SectionTitle>
      {moves.length > 0 && (
        <div className="mb-3 rounded-xl bg-white shadow-card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <CalendarClock size={18} className="shrink-0 text-ink-2" />
          <div className="text-sm flex-1">
            <div className="font-medium">Les appels de fonds ne suivent pas les dates du chantier</div>
            <div className="text-xs text-muted">Chantier du {dateFr(project.start_date)} au {dateFr(project.end_date)} · {moves.length} échéance{moves.length > 1 ? 's' : ''} non encaissée{moves.length > 1 ? 's' : ''} à recaler. Les acomptes encaissés ne bougent pas.</div>
          </div>
          <Button size="sm" onClick={async () => { for (const m of moves) await update('payment_steps', m.id, { due_date: m.due_date }); toast(`${moves.length} échéance${moves.length > 1 ? 's' : ''} recalée${moves.length > 1 ? 's' : ''}`) }}>Recaler les dates</Button>
        </div>
      )}
      {f.scheduledPercent !== 100 && steps.length > 0 && <div className="mb-3 text-sm rounded-xl bg-amber-50 text-warn p-3">Le total de l’échéancier fait {pct(f.scheduledPercent, 1)} au lieu de 100 %.</div>}
      {steps.length === 0 ? (
        <Card><Empty icon={<Wallet size={22} />} title="Pas d’échéancier" text={`Appliquer l’échéancier par défaut : ${db.settings.default_schedule.map((s) => s.percent + ' %').join(' / ')}.`}
          action={<Button onClick={applyDefault}>Créer l’échéancier</Button>} /></Card>
      ) : (
        <Card className="divide-y divide-line">
          {steps.map((s) => {
            const late = isStepLate(s, today)
            return (
              <div key={s.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium">{s.label} <span className="text-muted font-normal">· {String(s.percent).replace('.', ',')} %</span></div>
                    <div className="text-xs text-muted mt-0.5">
                      {s.status === 'encaissee' ? `Reçu le ${dateFr(s.paid_date)}${s.method ? ` · ${s.method}` : ''}` : s.due_date ? `Échéance ${dateFr(s.due_date)}` : 'Échéance non définie'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold tabular">{money2(s.status === 'encaissee' ? (s.paid_amount ?? stepAmount(project, s)) : stepAmount(project, s))}</div>
                    <div className="mt-1"><StepBadge status={s.status} late={late} /></div>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  {s.status === 'a_appeler' && <Button size="sm" variant="secondary" onClick={() => { update('payment_steps', s.id, { status: 'appelee', due_date: s.due_date && s.due_date >= today ? s.due_date : addDays(today, 7) }); toast('Acompte appelé (échéance à 7 jours)') }}>Marquer appelé</Button>}
                  {s.status !== 'encaissee' && <Button size="sm" onClick={() => setPaying(s)}>Encaissé</Button>}
                  {s.status === 'encaissee' && <Button size="sm" variant="ghost" onClick={() => update('payment_steps', s.id, { status: 'appelee', paid_amount: null, paid_date: null })}>Annuler l’encaissement</Button>}
                </div>
              </div>
            )
          })}
        </Card>
      )}

      <Sheet open={!!paying} onClose={() => setPaying(null)} title="Encaissement">
        {paying && <StepPaidForm project={project} step={paying} onDone={() => setPaying(null)} />}
      </Sheet>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Échéancier">
        <ScheduleEditor project={project} steps={steps} onDone={() => setEditing(false)} insert={insert} update={update} remove={remove} />
      </Sheet>
    </div>
  )
}
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

function ScheduleEditor({ project, steps, onDone, insert, update, remove }: {
  project: Project; steps: PaymentStep[]; onDone: () => void
  insert: ReturnType<typeof useData>['insert']; update: ReturnType<typeof useData>['update']; remove: ReturnType<typeof useData>['remove']
}) {
  type Row = { id: string; label: string; percent: number | ''; due_date: string | null; isNew?: boolean; locked: boolean }
  const [rows, setRows] = useState<Row[]>(steps.map((s) => ({ id: s.id, label: s.label, percent: Number(s.percent), due_date: s.due_date, locked: s.status === 'encaissee' })))
  const total = rows.reduce((s, r) => s + (Number(r.percent) || 0), 0)
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const totalTTC = ttc(project.amount_ht, project.vat_rate)

  async function save() {
    const keep = new Set(rows.map((r) => r.id))
    for (const s of steps) if (!keep.has(s.id)) await remove('payment_steps', s.id)
    for (const [i, r] of rows.entries()) {
      const row = { position: i, label: r.label, percent: Number(r.percent) || 0, due_date: r.due_date || null }
      if (r.isNew) await insert('payment_steps', { id: r.id, project_id: project.id, ...row, status: 'a_appeler', paid_date: null, paid_amount: null, method: null })
      else await update('payment_steps', r.id, row)
    }
    onDone()
  }

  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={r.id} className="rounded-xl border border-line p-3 space-y-2">
          <div className="flex gap-2">
            <Input value={r.label} onChange={(e) => set(i, { label: e.target.value })} className="flex-1" />
            {!r.locked && <Button variant="ghost" size="sm" className="!h-11" onClick={() => setRows((x) => x.filter((_, k) => k !== i))} aria-label="Supprimer"><Trash2 size={16} /></Button>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="%" hint={money2(totalTTC * (Number(r.percent) || 0) / 100)}><MoneyInput value={r.percent} onChange={(n) => set(i, { percent: n })} /></Field>
            <Field label="Échéance"><Input type="date" value={r.due_date ?? ''} onChange={(e) => set(i, { due_date: e.target.value || null })} /></Field>
          </div>
        </div>
      ))}
      <Button variant="secondary" className="w-full" onClick={() => setRows((r) => [...r, { id: uid(), label: 'Acompte', percent: Math.max(0, round2(100 - total)), due_date: null, isNew: true, locked: false }])}><Plus size={16} /> Ajouter une étape</Button>
      <div className={cx('text-sm text-center tabular', total === 100 ? 'text-ok' : 'text-warn')}>Total : {pct(total, 2)}</div>
      <Button className="w-full" onClick={save}>Enregistrer</Button>
    </div>
  )
}

// ============================================================ Dépenses
function Depenses({ project }: { project: Project }) {
  const { db, remove, toast } = useData()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [viewing, setViewing] = useState<Expense | null>(null)
  const [cat, setCat] = useState<'all' | Expense['category']>('all')
  const [importing, setImporting] = useState<{ url?: string } | null>(null)
  const all = db.expenses.filter((e) => e.project_id === project.id).sort((a, b) => b.date.localeCompare(a.date))
  const list = all.filter((e) => cat === 'all' || e.category === cat)
  const f = projectFinance(project, db.payment_steps, db.expenses, todayIso())
  const unpaid = round2(all.filter((e) => !e.paid).reduce((s, e) => s + ttc(Number(e.amount_ht), Number(e.vat_rate)), 0))
  const sources = [...new Set(all.map((e) => e.source).filter(Boolean) as string[])].map((source) => {
    const rows = all.filter((e) => e.source === source)
    return { source, count: rows.length, totalHT: round2(rows.reduce((s, e) => s + Number(e.amount_ht), 0)) }
  })

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Fournitures HT" value={money(f.materialsHT)} />
        <Kpi label="Sous-traitance HT" value={money(f.subcontractHT)} />
        <Kpi label="Total HT" value={money(f.costHT)} sub={unpaid ? `${money(unpaid)} TTC à régler` : undefined} />
      </div>
      <div className="flex flex-wrap-reverse items-center justify-between mt-6 mb-3 gap-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[{ id: 'all', label: 'Tout' }, ...EXPENSE_CATEGORIES].map((c) => (
            <button key={c.id} onClick={() => setCat(c.id as typeof cat)} className={cx('h-8 px-3 rounded-full text-sm whitespace-nowrap border', cat === c.id ? 'bg-ink text-white border-ink' : 'bg-white border-line')}>{c.label}</button>
          ))}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button size="sm" variant="secondary" onClick={() => setImporting({})} aria-label="Importer une liste de fournitures"><FileSpreadsheet size={16} /> Liste de fournitures</Button>
          <Button size="sm" onClick={() => setAdding(true)}><Plus size={16} /> Dépense</Button>
        </div>
      </div>
      {sources.length > 0 && (
        <div className="mb-3 space-y-2">
          {sources.map((s) => (
            <div key={s.source} className="rounded-xl bg-white shadow-card p-3 flex items-center gap-3 text-sm">
              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 grid place-items-center shrink-0"><FileSpreadsheet size={16} /></span>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">Liste de fournitures{s.source.startsWith('file:') ? ` · ${s.source.slice(5)}` : ''}</div>
                <div className="text-xs text-muted tabular">{s.count} article{s.count > 1 ? 's' : ''} · {money(s.totalHT)} HT</div>
              </div>
              {sourceUrl(s.source) && <>
                <a href={sourceUrl(s.source)!} target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-black/[.05]" aria-label="Ouvrir le Google Sheet"><ExternalLink size={16} /></a>
                <Button size="sm" variant="secondary" onClick={() => setImporting({ url: sourceUrl(s.source)! })}>Actualiser</Button>
              </>}
            </div>
          ))}
        </div>
      )}
      {list.length === 0 ? <Card><Empty icon={<Receipt size={22} />} title="Aucune dépense" text="Ajoutez vos achats et factures de sous-traitants, avec la photo du justificatif." action={<Button onClick={() => setAdding(true)}><Camera size={18} /> Ajouter une dépense</Button>} /></Card> : (
        <Card className="divide-y divide-line">
          {list.map((e) => (
            <div key={e.id} className="p-4 flex items-start gap-3">
              <button onClick={() => e.receipt_path && setViewing(e)} className={cx('w-10 h-10 rounded-xl grid place-items-center shrink-0', e.receipt_path ? 'bg-ink text-white' : 'bg-soft text-muted')} aria-label="Justificatif" title={e.receipt_path ? 'Voir le justificatif' : 'Pas de justificatif'}>
                <Receipt size={18} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{e.source ? e.description : e.supplier || (e.category === 'sous_traitance' ? 'Sous-traitant' : 'Fournisseur')}</div>
                <div className="text-xs text-muted truncate">{[dateFr(e.date), e.source ? e.supplier : e.description, e.lot].filter(Boolean).join(' · ')}</div>
                <div className="flex gap-1.5 mt-1">
                  <span className="text-[11px] rounded-full border border-line px-2 py-px">{e.category === 'sous_traitance' ? 'Sous-traitance' : 'Fournitures'}</span>
                  {!e.paid && <span className="text-[11px] rounded-full bg-amber-50 text-warn px-2 py-px">À régler</span>}
                  {e.source && <span className="text-[11px] rounded-full bg-emerald-50 text-emerald-800 px-2 py-px">Liste</span>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold tabular">{money2(Number(e.amount_ht))}</div>
                <div className="text-[11px] text-muted tabular">{money2(ttc(Number(e.amount_ht), Number(e.vat_rate)))} TTC</div>
                <div className="flex justify-end gap-1 mt-1">
                  <button onClick={() => setEditing(e)} className="p-1.5 rounded-lg hover:bg-black/[.05]" aria-label="Modifier"><Pencil size={14} /></button>
                  <button onClick={async () => { if (!confirm('Supprimer cette dépense ?')) return; if (e.receipt_path) backend.removeFile(e.receipt_path).catch(() => {}); await remove('expenses', e.id); toast('Dépense supprimée') }} className="p-1.5 rounded-lg hover:bg-black/[.05]" aria-label="Supprimer"><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Nouvelle dépense"><ExpenseForm projectId={project.id} onDone={() => setAdding(false)} /></Sheet>
      <Sheet open={!!importing} onClose={() => setImporting(null)} title="Importer une liste de fournitures">{importing && <SupplyImport project={project} initialUrl={importing.url} onDone={() => setImporting(null)} />}</Sheet>
      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Modifier la dépense">{editing && <ExpenseForm expense={editing} onDone={() => setEditing(null)} />}</Sheet>
      <Sheet open={!!viewing} onClose={() => setViewing(null)} title="Justificatif" wide>{viewing && <FileView doc={{ storage_path: viewing.receipt_path, mime: null, name: viewing.receipt_path?.split('/').pop() ?? 'justificatif' }} />}</Sheet>
    </div>
  )
}

// ============================================================ Documents
function Documents({ project }: { project: Project }) {
  const { db, remove, toast } = useData()
  const [adding, setAdding] = useState<null | DocumentItem['category']>(null)
  const [viewing, setViewing] = useState<DocumentItem | null>(null)
  const docs = db.documents.filter((d) => d.project_id === project.id)
  const grouped = useMemo(() => DOC_CATEGORIES.map((c) => ({ ...c, items: docs.filter((d) => d.category === c.id) })), [docs])

  async function del(d: DocumentItem) {
    if (!confirm(`Supprimer « ${d.name} » ?`)) return
    if (d.storage_path) backend.removeFile(d.storage_path).catch(() => {})
    await remove('documents', d.id)
    toast('Document supprimé')
  }

  return (
    <div>
      <div className="flex justify-end mb-2"><Button size="sm" onClick={() => setAdding('autre')}><FileUp size={16} /> Ajouter</Button></div>
      {grouped.map((g) => (
        <div key={g.id}>
          <SectionTitle action={<button onClick={() => setAdding(g.id)} className="text-sm inline-flex items-center gap-1 text-muted hover:text-ink"><Plus size={14} /> Ajouter</button>}>{g.label} <span className="font-normal">({g.items.length})</span></SectionTitle>
          {g.items.length === 0 ? <div className="text-sm text-muted rounded-2xl border border-dashed border-line p-4 text-center">Aucun document</div>
            : g.id === 'photo' ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {g.items.map((d) => <PhotoThumb key={d.id} doc={d} onOpen={() => setViewing(d)} />)}
              </div>
            ) : (
              <Card className="divide-y divide-line">
                {g.items.map((d) => (
                  <div key={d.id} className="flex items-center gap-3 p-3">
                    <button onClick={() => setViewing(d)} className="flex items-center gap-3 min-w-0 flex-1 text-left">
                      <div className="w-10 h-10 rounded-xl bg-soft grid place-items-center shrink-0"><DocIcon d={d} /></div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{d.name}</div>
                        <div className="text-xs text-muted">{d.kind === 'link' ? 'Lien Google' : fileSize(d.size)} · {dateFr(d.created_at?.slice(0, 10))}</div>
                      </div>
                    </button>
                    {d.kind === 'link' && <a href={d.url!} target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-black/[.05]" aria-label="Ouvrir"><ExternalLink size={16} /></a>}
                    <button onClick={() => del(d)} className="p-2 rounded-lg hover:bg-black/[.05]" aria-label="Supprimer"><Trash2 size={16} /></button>
                  </div>
                ))}
              </Card>
            )}
        </div>
      ))}
      <Sheet open={!!adding} onClose={() => setAdding(null)} title="Ajouter un document">{adding && <DocumentForm projectId={project.id} defaultCategory={adding} onDone={() => setAdding(null)} />}</Sheet>
      <DocViewer doc={viewing} onClose={() => setViewing(null)} />
    </div>
  )
}

function DocIcon({ d }: { d: DocumentItem }) {
  if (d.kind === 'link') return <Link2 size={18} />
  if (isImage(d.mime, d.name)) return <ImageIcon size={18} />
  if (isSheet(d.mime, d.name)) return <SheetIcon size={18} />
  return <FileText size={18} />
}

function PhotoThumb({ doc, onOpen }: { doc: DocumentItem; onOpen: () => void }) {
  const { url } = useFileUrl(doc.kind === 'file' ? doc.storage_path : null)
  return (
    <button onClick={onOpen} className="aspect-square rounded-xl overflow-hidden bg-soft relative">
      {url && isImage(doc.mime, doc.name) ? <img src={url} alt={doc.name} className="w-full h-full object-cover" loading="lazy" /> : <div className="grid place-items-center h-full text-muted"><DocIcon d={doc} /></div>}
      <span className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent text-white text-[10px] px-1.5 py-1 text-left">{dateFr(doc.created_at?.slice(0, 10))}</span>
    </button>
  )
}
