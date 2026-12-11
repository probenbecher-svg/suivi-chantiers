import { useMemo, useRef, useState } from 'react'
import { Camera, Link2, Paperclip, Upload } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend } from '../data/backend'
import { compressImage } from '../lib/files'
import { round2, stepAmount, subcontractStatus, ttc } from '../lib/calc'
import { AmountInput, useAmountMode } from './AmountInput'
import { money2, pct, todayIso, uid } from '../lib/format'
import { googleEmbed } from '../lib/google'
import type { DocCategory, Expense, ExpenseCategory, PaymentStep, Project, ProjectStatus } from '../lib/types'
import { ACTIVE_STATUSES, DOC_CATEGORIES, EXPENSE_CATEGORIES, STATUSES, VAT_RATES } from '../lib/types'
import { Button, cx, Field, Input, MoneyInput, Select, Textarea } from './ui'

// ------------------------------------------------------------ Sélecteur de chantier
export function ProjectPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { db } = useData()
  const sorted = useMemo(() => [...db.projects].sort((a, b) =>
    Number(ACTIVE_STATUSES.includes(b.status)) - Number(ACTIVE_STATUSES.includes(a.status)) || a.name.localeCompare(b.name)), [db.projects])
  return (
    <Field label="Chantier">
      <Select value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Choisir un chantier…</option>
        {sorted.map((p) => <option key={p.id} value={p.id}>{p.name}{p.client_name ? ` — ${p.client_name}` : ''}</option>)}
      </Select>
    </Field>
  )
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div className="grid gap-1 p-1 bg-soft rounded-xl" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button type="button" key={o.id} onClick={() => onChange(o.id)}
          className={cx('h-9 rounded-lg text-sm font-medium transition', value === o.id ? 'bg-white shadow-sm' : 'text-muted')}>{o.label}</button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------ Dépense
export function ExpenseForm({ projectId, expense, onDone, pickProject, subcontractId }: { projectId?: string; expense?: Expense; onDone: () => void; pickProject?: boolean; subcontractId?: string }) {
  const { db, insert, update, toast } = useData()
  const preset = db.subcontracts.find((c) => c.id === (expense?.subcontract_id ?? subcontractId))
  const [pid, setPid] = useState(expense?.project_id ?? preset?.project_id ?? projectId ?? '')
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? (preset ? 'sous_traitance' : 'fournitures'))
  const [scId, setScId] = useState(preset?.id ?? '')
  const [supplier, setSupplier] = useState(expense?.supplier ?? preset?.name ?? '')
  const [description, setDescription] = useState(expense?.description ?? '')
  const [date, setDate] = useState(expense?.date ?? todayIso())
  const [mode, setMode] = useState<'ht' | 'ttc'>('ht')
  const [amount, setAmount] = useState<number | ''>(expense ? Number(expense.amount_ht) : '')
  const [vat, setVat] = useState(expense ? Number(expense.vat_rate) : preset ? Number(preset.vat_rate) : 20)
  const [lot, setLot] = useState(expense?.lot ?? preset?.lot ?? '')
  const contracts = db.subcontracts.filter((c) => c.project_id === pid)
  const contract = category === 'sous_traitance' ? contracts.find((c) => c.id === scId) : undefined
  // Reste à payer avant ce paiement (sans compter sa valeur actuelle en cas de modification).
  const before = contract && subcontractStatus(contract, db.expenses.filter((e) => e.id !== expense?.id))
  function pickContract(id: string) {
    setScId(id)
    const c = contracts.find((x) => x.id === id)
    if (c) { setSupplier(c.name); setVat(Number(c.vat_rate)); setLot(c.lot ?? '') }
  }
  const [paid, setPaid] = useState(expense?.paid ?? true)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const camRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const lots = db.quote_lots.filter((l) => l.project_id === pid).sort((a, b) => a.position - b.position)
  const suppliers = useMemo(() => [...new Set(db.expenses.map((e) => e.supplier).filter(Boolean) as string[])].sort(), [db.expenses])
  const ht = amount === '' ? 0 : mode === 'ht' ? amount : Math.round((amount / (1 + vat / 100)) * 100) / 100

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!pid || amount === '') return
    setBusy(true)
    try {
      let receipt_path = expense?.receipt_path ?? null
      if (file) {
        const { blob, name } = await compressImage(file)
        receipt_path = await backend.uploadFile(pid, blob, name)
        if (expense?.receipt_path) backend.removeFile(expense.receipt_path).catch(() => {})
      }
      const link = contract?.id ?? null
      const row = { project_id: pid, category, supplier: supplier || null, description: description || null, date, amount_ht: ht, vat_rate: vat, lot: lot || null, paid, receipt_path,
        // La colonne n’est envoyée que si elle sert (compatibilité avant migration).
        ...(link || expense?.subcontract_id ? { subcontract_id: link } : {}) }
      if (expense) await update('expenses', expense.id, row)
      else await insert('expenses', { id: uid(), ...row })
      toast(expense ? 'Dépense modifiée' : 'Dépense ajoutée')
      onDone()
    } catch { /* toast déjà affiché */ } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {pickProject && <ProjectPicker value={pid} onChange={(v) => { setPid(v); setLot(''); setScId('') }} />}
      <Segmented value={category} onChange={setCategory} options={EXPENSE_CATEGORIES.map((c) => ({ id: c.id, label: c.id === 'fournitures' ? 'Fournitures' : 'Sous-traitance' }))} />
      {category === 'sous_traitance' && contracts.length > 0 && (
        <Field label="Contrat de sous-traitance" hint={before ? `Budget ${money2(before.budgetHT)} HT · déjà payé ${money2(before.paidHT)} HT · reste ${money2(before.restHT)} HT (${money2(before.restTTC)} TTC)` : 'Rattachez le paiement à un sous-traitant pour suivre son reste à payer.'}>
          <Select value={scId} onChange={(e) => pickContract(e.target.value)}>
            <option value="">— Paiement non rattaché</option>
            {contracts.map((c) => <option key={c.id} value={c.id}>{c.name} — budget {money2(Number(c.amount_ht))} HT</option>)}
          </Select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={category === 'sous_traitance' ? 'Sous-traitant' : 'Fournisseur'}>
          <Input list="suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder={category === 'sous_traitance' ? 'Ex. Élec Pro' : 'Ex. Point P'} />
          <datalist id="suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
      </div>
      <Field label={contract ? 'Étape' : 'Description'}><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={contract ? 'Ex. Acompte 30 %, Situation n°2, Solde' : 'Ex. Placo BA13 hydrofuge ×20'} /></Field>
      <div className="grid grid-cols-[1fr_auto] gap-3 items-end">
        <Field label={`Montant ${mode.toUpperCase()}`} hint={amount !== '' ? `HT ${money2(ht)} · TTC ${money2(ttc(ht, vat))}${before ? ` · reste ensuite ${money2(round2(before.restHT - ht))} HT` : ''}` : undefined}>
          <MoneyInput value={amount} onChange={setAmount} placeholder="0,00" required autoFocus={!pickProject} />
        </Field>
        <div className="pb-[22px] w-32"><Segmented value={mode} onChange={setMode} options={[{ id: 'ht', label: 'HT' }, { id: 'ttc', label: 'TTC' }]} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="TVA"><Select value={vat} onChange={(e) => setVat(Number(e.target.value))}>{VAT_RATES.map((r) => <option key={r} value={r}>{String(r).replace('.', ',')} %</option>)}</Select></Field>
        <Field label="Lot du devis">
          <Select value={lot} onChange={(e) => setLot(e.target.value)}>
            <option value="">—</option>
            {lots.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
          </Select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="w-4 h-4 accent-black" /> Déjà réglée</label>

      <div>
        <div className="text-xs font-medium text-muted mb-1">Facture / ticket</div>
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" onClick={() => camRef.current?.click()}><Camera size={18} /> Photo</Button>
          <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}><Paperclip size={18} /> Fichier</Button>
        </div>
        {(file || expense?.receipt_path) && <div className="text-xs text-muted mt-1.5 truncate">📎 {file ? file.name : 'Justificatif joint'}</div>}
      </div>

      <Button type="submit" className="w-full" disabled={busy || !pid || amount === ''}>{busy ? 'Enregistrement…' : expense ? 'Enregistrer' : 'Ajouter la dépense'}</Button>
    </form>
  )
}

// ------------------------------------------------------------ Encaissement d'une étape
export function StepPaidForm({ project, step, onDone }: { project: Project; step: PaymentStep; onDone: () => void }) {
  const { update, toast } = useData()
  const expected = stepAmount(project, step)
  const vat = Number(step.kind === 'ts' ? (step.vat_rate ?? project.vat_rate) : project.vat_rate) || 0
  const expectedHT = expected / (1 + vat / 100)
  const [amount, setAmount] = useState<number | ''>(step.paid_amount ?? expected)
  const [mode, setMode] = useAmountMode('paid', 'ttc')
  const [date, setDate] = useState(step.paid_date ?? todayIso())
  const [method, setMethod] = useState(step.method ?? 'Virement')
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await update('payment_steps', step.id, { status: 'encaissee', paid_amount: amount === '' ? expected : amount, paid_date: date, method })
      toast(`${step.label} encaissé`)
      onDone()
    } catch { /* */ }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl bg-panel p-3 text-sm">
        <div className="font-medium">{step.label}{step.kind === 'ts' ? ' · Travaux supplémentaires' : ` · ${pct(Number(step.percent), 2)}`}</div>
        <div className="text-muted">Montant prévu : {money2(expected)} TTC · {money2(round2(expectedHT))} HT</div>
      </div>
      <Field label="Montant reçu">
        <AmountInput mode={mode} onModeChange={setMode} withSwitch vat={vat} baseHT={expectedHT} pctLabel="du montant prévu"
          ht={amount === '' ? '' : Number(amount) / (1 + vat / 100)} onChange={(v) => setAmount(v ? round2(v.ttc) : '')} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date de réception"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
        <Field label="Mode"><Select value={method} onChange={(e) => setMethod(e.target.value)}>{['Virement', 'Chèque', 'Espèces', 'Carte', 'Autre'].map((m) => <option key={m}>{m}</option>)}</Select></Field>
      </div>
      <Button type="submit" className="w-full">Confirmer l'encaissement</Button>
    </form>
  )
}

/** Encaissement rapide depuis le bouton + : choisir chantier puis étape. */
export function QuickPaymentForm({ projectId, onDone }: { projectId?: string; onDone: () => void }) {
  const { db } = useData()
  const [pid, setPid] = useState(projectId ?? '')
  const [sid, setSid] = useState('')
  const project = db.projects.find((p) => p.id === pid)
  const steps = db.payment_steps.filter((s) => s.project_id === pid && s.status !== 'encaissee').sort((a, b) => Number(a.kind === 'ts') - Number(b.kind === 'ts') || a.position - b.position)
  const step = steps.find((s) => s.id === sid) ?? steps[0]
  return (
    <div className="space-y-4">
      <ProjectPicker value={pid} onChange={(v) => { setPid(v); setSid('') }} />
      {project && (steps.length === 0
        ? <p className="text-sm text-muted">Aucun acompte en attente sur ce chantier.</p>
        : <>
          <Field label="Acompte">
            <Select value={step?.id} onChange={(e) => setSid(e.target.value)}>
              {steps.map((s) => <option key={s.id} value={s.id}>{s.kind === 'ts' ? 'TS · ' : ''}{s.label} — {money2(stepAmount(project, s))}</option>)}
            </Select>
          </Field>
          {step && <StepPaidForm key={step.id} project={project} step={step} onDone={onDone} />}
        </>)}
    </div>
  )
}

// ------------------------------------------------------------ Documents
export function DocumentForm({ projectId, onDone, defaultCategory = 'autre', pickProject }: { projectId?: string; onDone: () => void; defaultCategory?: DocCategory; pickProject?: boolean }) {
  const { insert, toast } = useData()
  const [pid, setPid] = useState(projectId ?? '')
  const [category, setCategory] = useState<DocCategory>(defaultCategory)
  const [tab, setTab] = useState<'file' | 'link'>('file')
  const [files, setFiles] = useState<File[]>([])
  const [link, setLink] = useState('')
  const [linkName, setLinkName] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!pid) return
    setBusy(true)
    try {
      if (tab === 'file') {
        for (const f of files) {
          const { blob, name } = f.type.startsWith('image/') ? await compressImage(f) : { blob: f, name: f.name }
          const path = await backend.uploadFile(pid, blob, name)
          await insert('documents', { id: uid(), project_id: pid, category, name: f.name, kind: 'file', storage_path: path, url: null, mime: blob.type || f.type, size: blob.size })
        }
        toast(files.length > 1 ? `${files.length} documents ajoutés` : 'Document ajouté')
      } else {
        const g = googleEmbed(link)
        await insert('documents', { id: uid(), project_id: pid, category, name: linkName || g.label, kind: 'link', storage_path: null, url: link.trim(), mime: g.kind, size: null })
        toast('Lien ajouté')
      }
      onDone()
    } catch { /* */ } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {pickProject && <ProjectPicker value={pid} onChange={setPid} />}
      <Field label="Catégorie">
        <Select value={category} onChange={(e) => setCategory(e.target.value as DocCategory)}>
          {DOC_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>
      <Segmented value={tab} onChange={setTab} options={[{ id: 'file', label: 'Fichier / photo' }, { id: 'link', label: 'Lien Google' }]} />
      {tab === 'file' ? (
        <div>
          <input ref={fileRef} type="file" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.xlsx,.xls,.csv,.ods,.docx,.doc,.skp,.dwg,.ifc,.zip" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
          <input ref={camRef} type="file" hidden accept="image/*" capture="environment" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={18} /> Choisir</Button>
            <Button type="button" variant="secondary" onClick={() => camRef.current?.click()}><Camera size={18} /> Photo</Button>
          </div>
          <p className="text-xs text-muted mt-2">PDF, JPG, Excel… Plusieurs fichiers possibles. Pour les 3D lourdes (SketchUp, IFC), préférez un lien Drive.</p>
          {files.length > 0 && <ul className="mt-2 text-sm space-y-1">{files.map((f) => <li key={f.name} className="truncate">📄 {f.name}</li>)}</ul>}
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="Lien Google Docs / Sheets / Drive" hint="Le fichier doit être partagé « Toute personne disposant du lien » ou avec votre compte Google pour l'aperçu.">
            <Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/…" required />
          </Field>
          <Field label="Nom affiché"><Input value={linkName} onChange={(e) => setLinkName(e.target.value)} placeholder={link ? googleEmbed(link).label : 'Ex. Planning Gantt'} /></Field>
        </div>
      )}
      <Button type="submit" className="w-full" disabled={busy || !pid || (tab === 'file' ? files.length === 0 : !link)}>
        {busy ? 'Envoi…' : tab === 'file' ? <><Upload size={18} /> Importer</> : <><Link2 size={18} /> Ajouter le lien</>}
      </Button>
    </form>
  )
}

// ------------------------------------------------------------ Fiche chantier
export type ProjectDraft = Omit<Project, 'id' | 'created_at' | 'updated_at'>
export const emptyProject = (): ProjectDraft => ({
  name: '', client_name: '', address: '', status: 'signe', quote_number: '', quote_date: null, start_date: null, end_date: null,
  amount_ht: 0, vat_rate: 10, progress: 0, notes: '',
})

export function ProjectFields({ value, onChange }: { value: ProjectDraft; onChange: (p: ProjectDraft) => void }) {
  const set = <K extends keyof ProjectDraft>(k: K, v: ProjectDraft[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="space-y-4">
      <Field label="Nom du chantier"><Input value={value.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex. Clichy — Appartement 2P" required /></Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Client"><Input value={value.client_name ?? ''} onChange={(e) => set('client_name', e.target.value)} /></Field>
        <Field label="Statut">
          <Select value={value.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Adresse du chantier"><Input value={value.address ?? ''} onChange={(e) => set('address', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant facturé HT"><MoneyInput value={value.amount_ht} onChange={(n) => set('amount_ht', n === '' ? 0 : n)} /></Field>
        <Field label="TVA du devis"><Select value={value.vat_rate} onChange={(e) => set('vat_rate', Number(e.target.value))}>{VAT_RATES.map((r) => <option key={r} value={r}>{String(r).replace('.', ',')} %</option>)}</Select></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="N° de devis"><Input value={value.quote_number ?? ''} onChange={(e) => set('quote_number', e.target.value)} /></Field>
        <Field label="Date du devis"><Input type="date" value={value.quote_date ?? ''} onChange={(e) => set('quote_date', e.target.value || null)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Début des travaux"><Input type="date" value={value.start_date ?? ''} onChange={(e) => set('start_date', e.target.value || null)} /></Field>
        <Field label="Fin prévue"><Input type="date" value={value.end_date ?? ''} onChange={(e) => set('end_date', e.target.value || null)} /></Field>
      </div>
      <Field label="Notes"><Textarea value={value.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></Field>
    </div>
  )
}
