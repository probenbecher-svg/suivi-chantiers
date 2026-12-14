import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarClock, Camera, HardHat, FilePlus2, FileUp, FolderOpen, LayoutGrid, Pencil, Plus, Receipt, Trash2, Wallet } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend } from '../data/backend'
import { isStepLate, isTS, marginAlert, projectFinance, round2, stepAmount, subcontractStatus, ttc } from '../lib/calc'
import { dateFr, money, money2, pct, todayIso, uid } from '../lib/format'
import { realignSteps, scheduleDates } from '../lib/schedule'
import type { DocumentItem, Expense, PaymentStep, Project, ProjectStatus, Subcontract } from '../lib/types'
import { DOC_CATEGORIES, EXPENSE_CATEGORIES, STATUSES, VAT_RATES } from '../lib/types'
import { DocumentForm, ExpenseForm, ProjectFields, StepPaidForm, type ProjectDraft } from '../components/forms'
import DocViewer from '../components/DocViewer'
import DocTile from '../components/DocTile'
import { AmountInput, ModeSwitch, useAmountMode } from '../components/AmountInput'
import { roundPct } from '../lib/amount'
import { Button, Card, Empty, Field, Input, Kpi, Monogram, Pill, Progress, SectionTitle, Select, Sheet, StatusBadge, StepBadge, cx } from '../components/ui'

type Tab = 'synthese' | 'encaissements' | 'depenses' | 'documents'
const TABS: { id: Tab; label: string; short?: string; icon: typeof Wallet }[] = [
  { id: 'synthese', label: 'Synthèse', icon: LayoutGrid },
  { id: 'encaissements', label: 'Encaissements', short: 'Paiements', icon: Wallet },
  { id: 'depenses', label: 'Dépenses', icon: Receipt },
  { id: 'documents', label: 'Documents', icon: FolderOpen },
]

/** Les 4 onglets toujours visibles, même sur un petit téléphone. */
function TabBar({ value, onChange, docCount }: { value: Tab; onChange: (t: Tab) => void; docCount: number }) {
  return (
    <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/[.045] w-full sm:max-w-2xl" role="tablist">
      {TABS.map(({ id, label, short, icon: Icon }) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={cx('relative min-w-0 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 h-12 sm:h-9 px-1 rounded-lg font-medium transition', value === id ? 'bg-ink text-accent shadow-card' : 'text-muted hover:text-ink')}>
          <Icon size={17} className="shrink-0" />
          <span className="text-[11px] sm:text-sm leading-none max-w-full truncate"><span className="sm:hidden">{short ?? label}</span><span className="hidden sm:inline">{label}</span></span>
          {id === 'documents' && docCount > 0 && <span className="absolute top-1 right-1 sm:static min-w-4 h-4 px-1 rounded-full bg-accent text-ink font-semibold text-[10px] leading-4 tabular">{docCount}</span>}
        </button>
      ))}
    </div>
  )
}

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
        <TabBar value={tab} onChange={setTab} docCount={db.documents.filter((d) => d.project_id === project.id).length + db.expenses.filter((e) => e.project_id === project.id && e.receipt_path).length} />
      </div>

      <div className="mt-4">
        {tab === 'synthese' && <Synthese project={project} editRequest={editRequest} onShowDocs={() => setTab('documents')} />}
        {tab === 'encaissements' && <Encaissements project={project} />}
        {tab === 'depenses' && <Depenses project={project} />}
        {tab === 'documents' && <Documents project={project} />}
      </div>
    </div>
  )
}

// ============================================================ Synthèse
function Synthese({ project, editRequest = 0, onShowDocs }: { project: Project; editRequest?: number; onShowDocs: () => void }) {
  const { db, update, remove, toast } = useData()
  const nav = useNavigate()
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState<ProjectDraft>(project)
  const [progress, setProgress] = useState(project.progress)
  const [editProgress, setEditProgress] = useState(false)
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
  const f = projectFinance(project, db.payment_steps, db.expenses, todayIso(), db.subcontracts)
  const threshold = db.settings.margin_threshold
  const lots = db.quote_lots.filter((l) => l.project_id === project.id).sort((a, b) => a.position - b.position)
  const exps = db.expenses.filter((e) => e.project_id === project.id)
  // Engagé par lot : dépenses saisies + reste à payer des contrats de sous-traitance du lot.
  const scRest = (lot: string | null) => db.subcontracts.filter((c) => c.project_id === project.id && (c.lot ?? null) === lot)
    .reduce((s, c) => s + Math.max(0, subcontractStatus(c, exps).restHT), 0)
  const spentByLot = (name: string) => round2(exps.filter((e) => e.lot === name).reduce((s, e) => s + Number(e.amount_ht), 0) + scRest(name))
  const unassigned = round2(exps.filter((e) => !e.lot).reduce((s, e) => s + Number(e.amount_ht), 0) + scRest(null))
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
        <Kpi label={f.extrasHT ? 'Total HT (devis + TS)' : 'Facturé HT'} value={money(f.billedHT)} sub={<><span className="font-medium text-ink">{money(f.billedTTC)} TTC</span>{f.extrasHT ? <span className="block">Devis {money(f.quoteHT)} + TS {money(f.extrasHT)} HT</span> : ` · TVA ${String(project.vat_rate).replace('.', ',')} %`}</>} />
        <Kpi label="Coût réel HT" value={money(f.costHT)} sub={`Fourn. ${money(f.materialsHT)} · S-T ${money(f.subcontractHT)}`} />
        <Kpi label="Marge brute HT" value={money(f.marginHT)} sub={f.costHT ? `${pct(f.marginPct)}${low ? ` · sous le seuil de ${threshold} %` : ''}` : 'Aucune dépense saisie'} tone={f.costHT ? (low ? 'bad' : 'ok') : undefined} />
        <Kpi label="Encaissé TTC" value={money(f.receivedTTC)} sub={`Reste ${money(f.remainingTTC)}${f.lateTTC ? ` · ${money(f.lateTTC)} en retard` : ''}`} tone={f.lateTTC ? 'bad' : undefined} />
      </div>

      <DocsGlance project={project} onShowAll={onShowDocs} />

      <Card className="p-4 mt-3">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-sm font-medium">Avancement du chantier</span>
          <div className="flex items-center gap-2">
            <span className="tabular font-semibold">{project.progress} %</span>
            <Button size="sm" variant="secondary" onClick={() => { setProgress(project.progress); setEditProgress(true) }}><Pencil size={14} /> Modifier</Button>
          </div>
        </div>
        <Progress value={project.progress} className="!h-2.5" />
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
          <SectionTitle>Budget par lot (devis vs engagé)</SectionTitle>
          <Card className="overflow-hidden">
            <table className="w-full text-sm tabular">
              <thead className="text-xs text-muted bg-panel"><tr><th className="text-left font-medium px-4 py-2">Lot</th><th className="text-right font-medium px-2 py-2">Devis HT</th><th className="text-right font-medium px-4 py-2">Engagé HT</th></tr></thead>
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
            <p className="text-xs text-muted px-4 py-2 border-t border-line">En rouge : lot dont les dépenses et contrats de sous-traitance dépassent {100 - threshold} % du montant devisé (marge du lot sous {threshold} %).</p>
          </Card>
        </>
      )}

      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => { setDraft(project); setRealign(true); setEdit(true) }}><Pencil size={14} /> Modifier</Button>}>Informations</SectionTitle>
      <Card className="p-4 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
        <Info label="Client" value={project.client_name} />
        <Info label="Adresse" value={project.address} />
        <Info label="Devis" value={[project.quote_number, project.quote_date && `du ${dateFr(project.quote_date)}`].filter(Boolean).join(' ')} />
        {f.extrasHT !== 0 && <Info label="Travaux supplémentaires" value={`${money(f.extrasHT)} HT · ${money(f.extrasTTC)} TTC`} />}
        <Info label="Dates" value={`${dateFr(project.start_date)} → ${dateFr(project.end_date)}`} />
        {project.notes && <div className="sm:col-span-2"><Info label="Notes" value={project.notes} /></div>}
      </Card>
      <div className="mt-6"><Button variant="danger" size="sm" onClick={del}><Trash2 size={14} /> Supprimer le chantier</Button></div>

      <Sheet open={editProgress} onClose={() => setEditProgress(false)} title="Avancement du chantier">
        <form onSubmit={async (e) => {
          e.preventDefault()
          const v = Math.max(0, Math.min(100, Math.round(progress)))
          if (v !== project.progress) await update('projects', project.id, { progress: v })
          setEditProgress(false)
          toast(`Avancement : ${v} %`)
        }} className="space-y-4">
          <div className="text-center"><span className="text-4xl font-semibold tabular">{progress}</span><span className="text-xl text-muted"> %</span></div>
          <input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="w-full accent-black" aria-label="Avancement" />
          <div className="grid grid-cols-5 gap-2">
            {[0, 25, 50, 75, 100].map((v) => (
              <button type="button" key={v} onClick={() => setProgress(v)} className={cx('h-10 rounded-xl text-sm font-medium border tabular', progress === v ? 'bg-accent text-ink border-accent' : 'bg-white border-line')}>{v} %</button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => setProgress((p) => Math.max(0, p - 5))}>− 5 %</Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setProgress((p) => Math.min(100, p + 5))}>+ 5 %</Button>
          </div>
          {f.receivedPct + 10 < progress && <p className="text-xs text-warn text-center">Encaissé : {pct(f.receivedPct, 0)} seulement. Pensez à appeler l’acompte suivant.</p>}
          <Button type="submit" className="w-full">Enregistrer {progress} %</Button>
        </form>
      </Sheet>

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
  const [tsEdit, setTsEdit] = useState<PaymentStep | 'new' | null>(null)
  const today = todayIso()
  const all = db.payment_steps.filter((s) => s.project_id === project.id).sort((a, b) => a.position - b.position)
  const steps = all.filter((s) => !isTS(s))
  const extras = all.filter(isTS).sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.position - b.position)
  const f = projectFinance(project, db.payment_steps, db.expenses, today, db.subcontracts)
  const moves = realignSteps(steps, project.start_date, project.end_date)

  async function applyDefault() {
    for (const [i, s] of db.settings.default_schedule.entries())
      await insert('payment_steps', { id: uid(), project_id: project.id, kind: 'acompte', position: i, label: s.label, percent: s.percent, due_date: scheduleDates(db.settings.default_schedule, project.start_date, project.end_date)[i], status: 'a_appeler', paid_date: null, paid_amount: null, method: null })
  }

  const row = (s: PaymentStep) => (
    <StepRow key={s.id} project={project} step={s} today={today} onPay={() => setPaying(s)} onEdit={isTS(s) ? () => setTsEdit(s) : undefined}
      onCall={() => { update('payment_steps', s.id, { status: 'appelee', due_date: s.due_date && s.due_date >= today ? s.due_date : addDays(today, 7) }); toast(`${isTS(s) ? 'Facture TS' : 'Acompte'} appelé${isTS(s) ? 'e' : ''} (échéance à 7 jours)`) }}
      onUnpay={() => update('payment_steps', s.id, { status: 'appelee', paid_amount: null, paid_date: null })} />
  )

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Total TTC" value={money(f.billedTTC)} sub={f.extrasTTC ? `dont TS ${money(f.extrasTTC)}` : undefined} />
        <Kpi label="Encaissé" value={money(f.receivedTTC)} sub={pct(f.receivedPct, 0)} tone="ok" />
        <Kpi label="Reste" value={money(f.remainingTTC)} sub={f.lateTTC ? `${money(f.lateTTC)} en retard` : f.calledTTC ? `${money(f.calledTTC)} appelé` : undefined} tone={f.lateTTC ? 'bad' : undefined} />
      </div>

      <SectionTitle action={steps.length > 0 && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}><Pencil size={14} /> Modifier l’échéancier</Button>}>Échéancier du devis</SectionTitle>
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
        <Card className="divide-y divide-line">{steps.map(row)}</Card>
      )}

      <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => setTsEdit('new')}><Plus size={14} /> Facture TS</Button>}>
        Travaux supplémentaires{extras.length > 0 && <span className="font-normal"> · {money(f.extrasHT)} HT</span>}
      </SectionTitle>
      {extras.length === 0 ? (
        <Card><Empty icon={<FilePlus2 size={22} />} title="Aucun TS" text="Ajoutez ici les factures de travaux supplémentaires : elles s’ajoutent au chiffre d’affaires du chantier et se suivent comme les acomptes."
          action={<Button variant="secondary" onClick={() => setTsEdit('new')}><Plus size={16} /> Ajouter une facture TS</Button>} /></Card>
      ) : (
        <Card className="divide-y divide-line">{extras.map(row)}</Card>
      )}

      <Sheet open={!!paying} onClose={() => setPaying(null)} title="Encaissement">
        {paying && <StepPaidForm project={project} step={paying} onDone={() => setPaying(null)} />}
      </Sheet>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Échéancier">
        <ScheduleEditor project={project} steps={steps} onDone={() => setEditing(false)} insert={insert} update={update} remove={remove} />
      </Sheet>
      <Sheet open={!!tsEdit} onClose={() => setTsEdit(null)} title={tsEdit === 'new' ? 'Nouvelle facture TS' : 'Facture TS'}>
        {tsEdit && <ExtraWorkForm key={tsEdit === 'new' ? 'new' : tsEdit.id} project={project} step={tsEdit === 'new' ? null : tsEdit} nextPosition={all.reduce((m, s) => Math.max(m, s.position + 1), 0)} onDone={() => setTsEdit(null)} />}
      </Sheet>
    </div>
  )
}

function StepRow({ project, step: s, today, onCall, onPay, onUnpay, onEdit }: {
  project: Project; step: PaymentStep; today: string; onCall: () => void; onPay: () => void; onUnpay: () => void; onEdit?: () => void
}) {
  const late = isStepLate(s, today)
  const ts = isTS(s)
  return (
    <div className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">{s.label} <span className="text-muted font-normal">· {ts ? `${money2(Number(s.amount_ht) || 0)} HT · TVA ${String(s.vat_rate ?? project.vat_rate).replace('.', ',')} %` : pct(Number(s.percent), 2)}</span></div>
          <div className="text-xs text-muted mt-0.5">
            {s.status === 'encaissee' ? `Reçu le ${dateFr(s.paid_date)}${s.method ? ` · ${s.method}` : ''}` : s.due_date ? `Échéance ${dateFr(s.due_date)}` : 'Échéance non définie'}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="font-semibold tabular">{money2(s.status === 'encaissee' ? (s.paid_amount ?? stepAmount(project, s)) : stepAmount(project, s))}</div>
          <div className="mt-1"><StepBadge status={s.status} late={late} /></div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {s.status === 'a_appeler' && <Button size="sm" variant="secondary" onClick={onCall}>Marquer appelé</Button>}
        {s.status !== 'encaissee' && <Button size="sm" onClick={onPay}>Encaissé</Button>}
        {s.status === 'encaissee' && <Button size="sm" variant="ghost" onClick={onUnpay}>Annuler l’encaissement</Button>}
        {onEdit && <Button size="sm" variant="ghost" onClick={onEdit}><Pencil size={14} /> Modifier</Button>}
      </div>
    </div>
  )
}

/** Facture de travaux supplémentaires : montant HT propre, s’ajoute au CA du chantier. */
function ExtraWorkForm({ project, step, nextPosition, onDone }: { project: Project; step: PaymentStep | null; nextPosition: number; onDone: () => void }) {
  const { insert, update, remove, toast } = useData()
  const [label, setLabel] = useState(step?.label ?? 'Travaux supplémentaires')
  const [amount, setAmount] = useState<number | ''>(step ? Number(step.amount_ht) || 0 : '')
  const [vat, setVat] = useState<number>(Number(step?.vat_rate ?? project.vat_rate))
  const [due, setDue] = useState<string>(step?.due_date ?? todayIso())
  const [mode, setMode] = useAmountMode('ts', 'ht')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const patch = { label: label.trim() || 'Travaux supplémentaires', amount_ht: Number(amount) || 0, vat_rate: vat, due_date: due || null }
    try {
      if (step) await update('payment_steps', step.id, patch)
      else await insert('payment_steps', { id: uid(), project_id: project.id, kind: 'ts', position: nextPosition, percent: 0, status: 'a_appeler', paid_date: null, paid_amount: null, method: null, ...patch })
      toast(step ? 'Facture TS mise à jour' : 'Facture TS ajoutée')
      onDone()
    } catch { /* */ }
  }

  async function del() {
    if (!step) return
    if (!confirm(`Supprimer la facture TS « ${step.label} »${step.status === 'encaissee' ? ' (déjà encaissée)' : ''} ?`)) return
    await remove('payment_steps', step.id)
    toast('Facture TS supprimée')
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Libellé"><Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. TS n°1 — prises supplémentaires cuisine" required /></Field>
      <Field label="Montant">
        <AmountInput mode={mode} onModeChange={setMode} withSwitch vat={vat} baseHT={Number(project.amount_ht) || 0} pctLabel="du devis"
          ht={amount} onChange={(v) => setAmount(v ? round2(v.ht) : '')} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="TVA"><Select value={vat} onChange={(e) => setVat(Number(e.target.value))}>{VAT_RATES.map((r) => <option key={r} value={r}>{String(r).replace('.', ',')} %</option>)}</Select></Field>
        <Field label="Échéance"><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      </div>
      <p className="text-xs text-muted">Le montant s’ajoute au facturé du chantier (marge, reste à encaisser, tableau de bord). L’échéancier du devis n’est pas modifié.</p>
      <Button type="submit" className="w-full">{step ? 'Enregistrer' : 'Ajouter la facture TS'}</Button>
      {step && <Button type="button" variant="danger" className="w-full" onClick={del}><Trash2 size={14} /> Supprimer</Button>}
    </form>
  )
}
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

function ScheduleEditor({ project, steps, onDone, insert, update, remove }: {
  project: Project; steps: PaymentStep[]; onDone: () => void
  insert: ReturnType<typeof useData>['insert']; update: ReturnType<typeof useData>['update']; remove: ReturnType<typeof useData>['remove']
}) {
  type Row = { id: string; label: string; percent: number | ''; due_date: string | null; isNew?: boolean; locked: boolean }
  const [rows, setRows] = useState<Row[]>(steps.map((s) => ({ id: s.id, label: s.label, percent: Number(s.percent), due_date: s.due_date, locked: s.status === 'encaissee' })))
  const [mode, setMode] = useAmountMode('schedule', 'pct')
  const total = roundPct(rows.reduce((s, r) => s + (Number(r.percent) || 0), 0))
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const baseHT = Number(project.amount_ht) || 0
  const vat = Number(project.vat_rate) || 0
  const totalTTC = ttc(baseHT, vat)
  const ok = Math.abs(total - 100) < 0.005
  const rest = roundPct(100 - total)

  async function save() {
    const keep = new Set(rows.map((r) => r.id))
    for (const s of steps) if (!keep.has(s.id)) await remove('payment_steps', s.id)
    for (const [i, r] of rows.entries()) {
      const row = { position: i, label: r.label, percent: roundPct(Number(r.percent) || 0), due_date: r.due_date || null }
      if (r.isNew) await insert('payment_steps', { id: r.id, project_id: project.id, kind: 'acompte', ...row, status: 'a_appeler', paid_date: null, paid_amount: null, method: null })
      else await update('payment_steps', r.id, row)
    }
    onDone()
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-muted">Saisir les montants en</div>
        <ModeSwitch value={mode} onChange={setMode} className="w-40" />
      </div>
      <div className="text-xs text-muted">Devis : {money2(baseHT)} HT · {money2(totalTTC)} TTC (TVA {String(vat).replace('.', ',')} %)</div>
      {rows.map((r, i) => (
        <div key={r.id} className="rounded-xl border border-line p-3 space-y-2">
          <div className="flex gap-2">
            <Input value={r.label} onChange={(e) => set(i, { label: e.target.value })} className="flex-1" />
            {!r.locked && <Button variant="ghost" size="sm" className="!h-11" onClick={() => setRows((x) => x.filter((_, k) => k !== i))} aria-label="Supprimer"><Trash2 size={16} /></Button>}
          </div>
          <div className="grid grid-cols-[1fr_9.5rem] gap-2 items-start">
            <AmountInput mode={mode} vat={vat} baseHT={baseHT} ht={r.percent === '' ? '' : (baseHT * r.percent) / 100}
              onChange={(v) => set(i, { percent: v ? roundPct(v.pct) : '' })} />
            <Input type="date" value={r.due_date ?? ''} onChange={(e) => set(i, { due_date: e.target.value || null })} aria-label="Échéance" />
          </div>
        </div>
      ))}
      <Button variant="secondary" className="w-full" onClick={() => setRows((r) => [...r, { id: uid(), label: 'Acompte', percent: Math.max(0, rest), due_date: null, isNew: true, locked: false }])}><Plus size={16} /> Ajouter une étape</Button>
      <div className={cx('text-sm text-center tabular', ok ? 'text-ok' : 'text-warn')}>
        Total : {pct(total, 2)} · {money2(totalTTC * total / 100)} TTC
        {!ok && <span className="block text-xs">{rest > 0 ? 'Reste à répartir' : 'Dépassement'} : {pct(Math.abs(rest), 2)} · {money2(Math.abs(baseHT * rest / 100))} HT · {money2(Math.abs(totalTTC * rest / 100))} TTC</span>}
      </div>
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
  const [scEdit, setScEdit] = useState<Subcontract | 'new' | null>(null)
  const [payFor, setPayFor] = useState<string | null>(null)
  const contracts = db.subcontracts.filter((c) => c.project_id === project.id).sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const scName = (id: string | null | undefined) => contracts.find((c) => c.id === id)?.name
  const all = db.expenses.filter((e) => e.project_id === project.id).sort((a, b) => b.date.localeCompare(a.date))
  const list = all.filter((e) => cat === 'all' || e.category === cat)
  const f = projectFinance(project, db.payment_steps, db.expenses, todayIso(), db.subcontracts)
  const unpaid = round2(all.filter((e) => !e.paid).reduce((s, e) => s + ttc(Number(e.amount_ht), Number(e.vat_rate)), 0))

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Fournitures HT" value={money(f.materialsHT)} />
        <Kpi label="Sous-traitance HT" value={money(f.subcontractHT)} sub={contracts.length ? `Engagé · reste ${money(f.subcontractRestHT)}` : undefined} />
        <Kpi label="Total HT" value={money(f.costHT)} sub={unpaid ? `${money(unpaid)} TTC à régler` : undefined} />
      </div>

      <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setScEdit('new')}><Plus size={16} /> Sous-traitant</Button>}>Sous-traitance</SectionTitle>
      {contracts.length === 0 ? (
        <Card><Empty icon={<HardHat size={22} />} title="Aucun contrat de sous-traitance" text="Saisissez le budget de chaque sous-traitant, puis ses paiements au fil du chantier : le reste à payer se met à jour à chaque étape."
          action={<Button onClick={() => setScEdit('new')}><Plus size={16} /> Ajouter un sous-traitant</Button>} /></Card>
      ) : (
        <div className="space-y-3">
          <SubcontractTotals contracts={contracts} expenses={db.expenses} />
          {contracts.map((c) => <SubcontractCard key={c.id} contract={c} expenses={db.expenses} onEdit={() => setScEdit(c)} onPay={() => setPayFor(c.id)} onEditPayment={setEditing} onViewReceipt={setViewing} />)}
          <button type="button" onClick={() => setScEdit('new')} className="w-full h-14 rounded-2xl border-2 border-dashed border-line text-sm font-medium text-ink-2 hover:border-ink hover:text-ink inline-flex items-center justify-center gap-2 transition"><Plus size={18} /> Ajouter un autre sous-traitant</button>
        </div>
      )}
      <Sheet open={!!scEdit} onClose={() => setScEdit(null)} title={scEdit === 'new' ? 'Nouveau sous-traitant' : 'Sous-traitant'}>
        {scEdit && <SubcontractForm key={scEdit === 'new' ? 'new' : scEdit.id} project={project} contract={scEdit === 'new' ? null : scEdit} onDone={() => setScEdit(null)} />}
      </Sheet>
      <Sheet open={!!payFor} onClose={() => setPayFor(null)} title={`Paiement · ${scName(payFor) ?? ''}`}>
        {payFor && <ExpenseForm projectId={project.id} subcontractId={payFor} onDone={() => setPayFor(null)} />}
      </Sheet>

      <SectionTitle>Toutes les dépenses</SectionTitle>
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {[{ id: 'all', label: 'Tout' }, ...EXPENSE_CATEGORIES].map((c) => (
            <button key={c.id} onClick={() => setCat(c.id as typeof cat)} className={cx('h-8 px-3 rounded-full text-sm whitespace-nowrap border', cat === c.id ? 'bg-ink text-accent border-ink' : 'bg-white border-line')}>{c.label}</button>
          ))}
        </div>
        <Button size="sm" onClick={() => setAdding(true)}><Plus size={16} /> Dépense</Button>
      </div>
      {list.length === 0 ? <Card><Empty icon={<Receipt size={22} />} title="Aucune dépense" text="Ajoutez vos achats et factures de sous-traitants, avec la photo du justificatif." action={<Button onClick={() => setAdding(true)}><Camera size={18} /> Ajouter une dépense</Button>} /></Card> : (
        <Card className="divide-y divide-line">
          {list.map((e) => (
            <div key={e.id} className="p-4 flex items-start gap-3">
              <button onClick={() => e.receipt_path && setViewing(e)} className={cx('w-10 h-10 rounded-xl grid place-items-center shrink-0', e.receipt_path ? 'bg-ink text-white' : 'bg-soft text-muted')} aria-label="Justificatif" title={e.receipt_path ? 'Voir le justificatif' : 'Pas de justificatif'}>
                <Receipt size={18} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{e.supplier || (e.category === 'sous_traitance' ? 'Sous-traitant' : 'Fournisseur')}</div>
                <div className="text-xs text-muted truncate">{[dateFr(e.date), e.description, e.lot].filter(Boolean).join(' · ')}</div>
                <div className="flex gap-1.5 mt-1">
                  <span className="text-[11px] rounded-full border border-line px-2 py-px">{e.category === 'sous_traitance' ? 'Sous-traitance' : 'Fournitures'}</span>
                  {scName(e.subcontract_id) && <span className="text-[11px] rounded-full bg-soft px-2 py-px">Paiement contrat</span>}
                  {!e.paid && <span className="text-[11px] rounded-full bg-amber-50 text-warn px-2 py-px">À régler</span>}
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
      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Modifier la dépense">{editing && <ExpenseForm expense={editing} onDone={() => setEditing(null)} />}</Sheet>
      <DocViewer doc={viewing && receiptDoc(viewing)} onClose={() => setViewing(null)} />
    </div>
  )
}

// ============================================================ Sous-traitance
function SubcontractTotals({ contracts, expenses }: { contracts: Subcontract[]; expenses: Expense[] }) {
  const st = contracts.map((c) => subcontractStatus(c, expenses))
  const sum = (k: 'budgetHT' | 'budgetTTC' | 'paidHT' | 'paidTTC') => round2(st.reduce((s, x) => s + x[k], 0))
  const restHT = round2(st.reduce((s, x) => s + Math.max(0, x.restHT), 0))
  const restTTC = round2(st.reduce((s, x) => s + Math.max(0, x.restTTC), 0))
  const budget = sum('budgetHT')
  return (
    <Card className="p-4">
      <div className="grid grid-cols-3 gap-3 text-sm">
        <div><div className="text-xs text-muted">Budget total</div><div className="font-semibold tabular text-[17px]">{money(budget)}</div><div className="text-[11px] text-muted tabular">{money(sum('budgetTTC'))} TTC</div></div>
        <div><div className="text-xs text-muted">Payé</div><div className="font-semibold tabular text-[17px] text-ok">{money(sum('paidHT'))}</div><div className="text-[11px] text-muted tabular">{money(sum('paidTTC'))} TTC</div></div>
        <div><div className="text-xs text-muted">Reste à payer</div><div className="font-semibold tabular text-[17px]">{money(restHT)}</div><div className="text-[11px] text-muted tabular">{money(restTTC)} TTC</div></div>
      </div>
      <Progress value={budget ? (sum('paidHT') / budget) * 100 : 0} tone="ok" className="mt-3" />
      <div className="text-[11px] text-muted mt-1">Montants HT · {pct(budget ? (sum('paidHT') / budget) * 100 : 0, 0)} payé</div>
    </Card>
  )
}

function SubcontractCard({ contract: c, expenses, onEdit, onPay, onEditPayment, onViewReceipt }: {
  contract: Subcontract; expenses: Expense[]; onEdit: () => void; onPay: () => void; onEditPayment: (e: Expense) => void; onViewReceipt: (e: Expense) => void
}) {
  const s = subcontractStatus(c, expenses)
  const over = s.restHT < 0
  let cumul = 0
  return (
    <Card className="overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <button onClick={onEdit} className="min-w-0 text-left">
            <div className="font-semibold truncate">{c.name}</div>
            <div className="text-xs text-muted truncate">{[c.description, c.lot].filter(Boolean).join(' · ') || 'Sous-traitance'}</div>
          </button>
          <div className="text-right shrink-0">
            <div className="text-xs text-muted">Reste à payer</div>
            <div className={cx('font-semibold tabular text-[17px]', over ? 'text-bad' : s.restHT === 0 ? 'text-ok' : '')}>{over ? `Dépassé de ${money2(-s.restHT)}` : money2(s.restHT)}</div>
            <div className="text-[11px] text-muted tabular">{money2(s.restTTC)} TTC</div>
          </div>
        </div>
        <Progress value={Math.min(100, s.paidPct)} tone={over ? 'bad' : 'ok'} className="mt-3" />
        <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted mt-1 tabular [&>span]:whitespace-nowrap">
          <span>Payé {money2(s.paidHT)} HT · {pct(s.paidPct, 0)}</span>
          <span>Budget {money2(s.budgetHT)} HT{Number(c.vat_rate) === 0 ? ' · autoliquidation' : ''}</span>
        </div>
      </div>
      {s.payments.length > 0 && (
        <div className="border-t border-line divide-y divide-line bg-panel/50">
          {s.payments.map((e) => {
            cumul = round2(cumul + Number(e.amount_ht))
            return (
              <div key={e.id} className="px-4 py-2.5 flex items-center gap-3 text-sm">
                <button onClick={() => e.receipt_path && onViewReceipt(e)} className={cx('w-8 h-8 rounded-lg grid place-items-center shrink-0', e.receipt_path ? 'bg-ink text-white' : 'bg-soft text-muted')} aria-label="Facture" title={e.receipt_path ? 'Voir la facture' : 'Pas de facture jointe'}><Receipt size={15} /></button>
                <button onClick={() => onEditPayment(e)} className="min-w-0 flex-1 text-left">
                  <div className="truncate">{e.description || 'Paiement'}</div>
                  <div className="text-[11px] text-muted">{dateFr(e.date)}{!e.paid ? ' · à régler' : ''}</div>
                </button>
                <div className="text-right shrink-0 tabular">
                  <div className="font-medium">{money2(Number(e.amount_ht))}</div>
                  <div className="text-[11px] text-muted">reste {money2(round2(s.budgetHT - cumul))}</div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div className="border-t border-line p-3 flex gap-2">
        <Button size="sm" onClick={onPay}><Plus size={14} /> Paiement</Button>
        <Button size="sm" variant="ghost" onClick={onEdit}><Pencil size={14} /> Modifier</Button>
      </div>
    </Card>
  )
}

function SubcontractForm({ project, contract, onDone }: { project: Project; contract: Subcontract | null; onDone: () => void }) {
  const { db, insert, update, remove, toast } = useData()
  const [name, setName] = useState(contract?.name ?? '')
  const [description, setDescription] = useState(contract?.description ?? '')
  const [amount, setAmount] = useState<number | ''>(contract ? Number(contract.amount_ht) : '')
  const [vat, setVat] = useState<number>(contract ? Number(contract.vat_rate) : 0)
  const [lot, setLot] = useState(contract?.lot ?? '')
  const [mode, setMode] = useAmountMode('subcontract', 'ht')
  const lots = db.quote_lots.filter((l) => l.project_id === project.id).sort((a, b) => a.position - b.position)
  const suppliers = useMemo(() => [...new Set([...db.subcontracts.map((c) => c.name), ...db.expenses.filter((e) => e.category === 'sous_traitance').map((e) => e.supplier)].filter(Boolean) as string[])].sort(), [db.subcontracts, db.expenses])
  const paid = contract ? subcontractStatus(contract, db.expenses) : null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const row = { name: name.trim(), description: description.trim() || null, amount_ht: Number(amount) || 0, vat_rate: vat, lot: lot || null }
    try {
      if (contract) await update('subcontracts', contract.id, row)
      else await insert('subcontracts', { id: uid(), project_id: project.id, ...row })
      toast(contract ? 'Sous-traitant mis à jour' : 'Sous-traitant ajouté')
      onDone()
    } catch { /* */ }
  }
  async function del() {
    if (!contract) return
    const n = paid?.payments.length ?? 0
    if (!confirm(`Supprimer le contrat « ${contract.name} » ?${n ? `\n\nSes ${n} paiement${n > 1 ? 's' : ''} rest${n > 1 ? 'ent' : 'e'} dans les dépenses (non rattaché${n > 1 ? 's' : ''}).` : ''}`)) return
    await remove('subcontracts', contract.id)
    toast('Contrat supprimé')
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Sous-traitant">
        <Input list="sc-names" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Élec Pro" required autoFocus={!contract} />
        <datalist id="sc-names">{suppliers.map((x) => <option key={x} value={x} />)}</datalist>
      </Field>
      <Field label="Travaux confiés"><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex. Électricité complète, tableau, VMC" /></Field>
      <Field label="Budget du contrat">
        <AmountInput mode={mode} onModeChange={setMode} withSwitch vat={vat} baseHT={Number(project.amount_ht) || 0} pctLabel="du devis"
          ht={amount} onChange={(v) => setAmount(v ? round2(v.ht) : '')} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="TVA"><Select value={vat} onChange={(e) => setVat(Number(e.target.value))}>{VAT_RATES.map((r) => <option key={r} value={r}>{r === 0 ? '0 % (autoliquidation)' : `${String(r).replace('.', ',')} %`}</option>)}</Select></Field>
        <Field label="Lot du devis">
          <Select value={lot} onChange={(e) => setLot(e.target.value)}>
            <option value="">—</option>
            {lots.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
          </Select>
        </Field>
      </div>
      {paid && paid.payments.length > 0 && <p className="text-xs text-muted">Déjà payé : {money2(paid.paidHT)} HT en {paid.payments.length} paiement{paid.payments.length > 1 ? 's' : ''}.</p>}
      <Button type="submit" className="w-full">{contract ? 'Enregistrer' : 'Ajouter le sous-traitant'}</Button>
      {contract && <Button type="button" variant="danger" className="w-full" onClick={del}><Trash2 size={14} /> Supprimer le contrat</Button>}
    </form>
  )
}

// ============================================================ Documents
const fileName = (p: string | null) => (p?.split('/').pop() ?? 'justificatif').replace(/^\d+_/, '')

/** Justificatif de dépense présenté comme un document (aperçu seulement). */
function receiptDoc(e: Expense): DocumentItem {
  const name = fileName(e.receipt_path)
  return { id: 'r-' + e.id, project_id: e.project_id, category: 'autre', name: `${e.supplier || (e.category === 'sous_traitance' ? 'Sous-traitant' : 'Fournisseur')} · ${name}`, kind: 'file', storage_path: e.receipt_path, url: null, mime: /\.pdf$/i.test(name) ? 'application/pdf' : null, size: null, created_at: e.date }
}

const docOrder = (d: DocumentItem) => DOC_CATEGORIES.findIndex((c) => c.id === d.category)
const catLabel = (d: DocumentItem) => DOC_CATEGORIES.find((c) => c.id === d.category)?.label ?? ''

/** Synthèse : tous les documents du chantier en vignettes, devis en premier. */
function DocsGlance({ project, onShowAll }: { project: Project; onShowAll: () => void }) {
  const { db } = useData()
  const [viewing, setViewing] = useState<DocumentItem | null>(null)
  const [adding, setAdding] = useState(false)
  const docs = db.documents.filter((d) => d.project_id === project.id)
    .sort((a, b) => docOrder(a) - docOrder(b) || (b.created_at ?? '').localeCompare(a.created_at ?? ''))
  const receipts = db.expenses.filter((e) => e.project_id === project.id && e.receipt_path).length
  const shown = docs.slice(0, 8)
  return (
    <>
      <SectionTitle action={<div className="flex items-center gap-3">
        <button onClick={() => setAdding(true)} className="text-sm inline-flex items-center gap-1 text-muted hover:text-ink"><Plus size={14} /> Ajouter</button>
        {(docs.length > shown.length || receipts > 0) && <button onClick={onShowAll} className="text-sm font-medium hover:underline">Tout voir ({docs.length + receipts})</button>}
      </div>}>Documents</SectionTitle>
      {docs.length === 0 ? (
        <button onClick={() => setAdding(true)} className="w-full text-sm text-muted rounded-2xl border border-dashed border-line p-4 text-center hover:text-ink">Aucun document · ajouter le devis, les plans, le planning…</button>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {shown.map((d) => <DocTile key={d.id} doc={d} label={d.name.replace(/\.pdf$/i, '')} sub={catLabel(d)} onOpen={() => setViewing(d)} />)}
        </div>
      )}
      <DocViewer doc={viewing} onClose={() => setViewing(null)} />
      <Sheet open={adding} onClose={() => setAdding(false)} title="Ajouter un document">{adding && <DocumentForm projectId={project.id} defaultCategory={docs.some((d) => d.category === 'devis') ? 'autre' : 'devis'} onDone={() => setAdding(false)} />}</Sheet>
    </>
  )
}

function Documents({ project }: { project: Project }) {
  const { db, remove, toast } = useData()
  const [adding, setAdding] = useState<null | DocumentItem['category']>(null)
  const [viewing, setViewing] = useState<DocumentItem | null>(null)
  const docs = useMemo(() => db.documents.filter((d) => d.project_id === project.id)
    .sort((a, b) => docOrder(a) - docOrder(b) || (b.created_at ?? '').localeCompare(a.created_at ?? '')), [db.documents, project.id])
  const receipts = db.expenses.filter((e) => e.project_id === project.id && e.receipt_path).sort((a, b) => b.date.localeCompare(a.date))
  const isReceipt = (d: DocumentItem | null) => !!d?.id.startsWith('r-')

  async function del(d: DocumentItem) {
    if (!confirm(`Supprimer « ${d.name} » ?`)) return
    if (d.storage_path) backend.removeFile(d.storage_path).catch(() => {})
    await remove('documents', d.id)
    setViewing(null)
    toast('Document supprimé')
  }

  return (
    <div>
      <SectionTitle action={<Button size="sm" onClick={() => setAdding(docs.some((d) => d.category === 'devis') ? 'autre' : 'devis')}><FileUp size={16} /> Ajouter</Button>}>Documents du chantier <span className="font-normal">({docs.length})</span></SectionTitle>
      {docs.length === 0 ? <Card><Empty icon={<FolderOpen size={22} />} title="Aucun document" text="Devis, plans, planning, photos : tout se retrouve ici, consultable sans téléchargement." /></Card> : (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {docs.map((d) => <DocTile key={d.id} doc={d} label={d.name.replace(/\.pdf$/i, '')} sub={catLabel(d)} onOpen={() => setViewing(d)} />)}
        </div>
      )}
      {receipts.length > 0 && (
        <div>
          <SectionTitle>Factures de dépenses <span className="font-normal">({receipts.length})</span></SectionTitle>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {receipts.map((e) => { const d = receiptDoc(e); return <DocTile key={d.id} doc={d} receipt label={e.supplier || (e.category === 'sous_traitance' ? 'Sous-traitant' : 'Fournisseur')} sub={`${dateFr(e.date)} · ${money(Number(e.amount_ht))} HT`} onOpen={() => setViewing(d)} /> })}
          </div>
        </div>
      )}
      <Sheet open={!!adding} onClose={() => setAdding(null)} title="Ajouter un document">{adding && <DocumentForm projectId={project.id} defaultCategory={adding} onDone={() => setAdding(null)} />}</Sheet>
      <DocViewer doc={viewing} onClose={() => setViewing(null)} onDelete={viewing && !isReceipt(viewing) ? () => del(viewing) : undefined} />
    </div>
  )
}
