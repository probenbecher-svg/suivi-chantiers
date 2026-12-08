import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Link2, Loader2 } from 'lucide-react'
import { useData } from '../data/DataContext'
import { dateFr, money, money2, todayIso, uid } from '../lib/format'
import { fetchSheetRows, parseSheetUrl, parseSupplyRows, readSupplyFile, supplierFromLink, supplyTotal, type SupplyList } from '../lib/supplyList'
import type { Project } from '../lib/types'
import { VAT_RATES } from '../lib/types'
import { Button, Field, Input, Pill, Segmented, Select, cx } from './ui'

/** Source enregistrée sur les dépenses importées, pour pouvoir remplacer la liste plus tard. */
export const sheetSource = (url: string) => { const r = parseSheetUrl(url); return r && !r.published ? `sheet:${r.id}${r.gid ? ':' + r.gid : ''}` : r ? `pub:${r.id}${r.gid ? ':' + r.gid : ''}` : null }
export const sourceUrl = (source: string | null | undefined) => {
  const m = source?.match(/^(sheet|pub):([\w-]+)(?::(\d+))?$/)
  if (!m) return null
  return m[1] === 'pub'
    ? `https://docs.google.com/spreadsheets/d/e/${m[2]}/pubhtml${m[3] ? `?gid=${m[3]}` : ''}`
    : `https://docs.google.com/spreadsheets/d/${m[2]}/edit${m[3] ? `#gid=${m[3]}` : ''}`
}

export default function SupplyImport({ project, initialUrl, onDone }: { project: Project; initialUrl?: string; onDone: () => void }) {
  const { db, insert, remove, toast } = useData()
  const [url, setUrl] = useState(initialUrl ?? '')
  const [list, setList] = useState<SupplyList | null>(null)
  const [source, setSource] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [pricesAre, setPricesAre] = useState<'ttc' | 'ht'>('ttc')
  const [vat, setVat] = useState(20)
  const [lot, setLot] = useState('')
  const [paid, setPaid] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const lots = db.quote_lots.filter((l) => l.project_id === project.id).sort((a, b) => a.position - b.position)

  function load(l: SupplyList, src: string) {
    setList(l); setSource(src)
    setSelected(new Set(l.items.map((it, i) => (it.price !== null && it.price > 0 ? i : -1)).filter((i) => i >= 0)))
  }
  async function readLink(u = url) {
    setErr(null)
    if (!parseSheetUrl(u)) { setErr('Ce lien n’est pas reconnu comme un Google Sheet. Dans le Google Sheet, touchez « Partager » puis « Copier le lien », et collez-le ici.'); return }
    setBusy(true)
    try { load(parseSupplyRows(await fetchSheetRows(u)), sheetSource(u)!) }
    catch (e) { setErr((e as Error).message === 'PRIVATE' ? 'PRIVATE' : (e as Error).message) }
    finally { setBusy(false) }
  }
  async function readFile(f: File | undefined) {
    if (!f) return
    setBusy(true); setErr(null)
    try { load(parseSupplyRows(await readSupplyFile(f)), `file:${f.name.replace(/\.(xlsx|xls|csv|ods)$/i, '')}`) }
    catch (e) { setErr('Lecture du fichier impossible : ' + (e as Error).message) }
    finally { setBusy(false) }
  }
  useEffect(() => { if (initialUrl) readLink(initialUrl) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const existing = source ? db.expenses.filter((e) => e.project_id === project.id && e.source === source) : []
  const chosen = list ? list.items.filter((_, i) => selected.has(i)) : []
  const totalRaw = supplyTotal(chosen)
  const toHT = (v: number) => (pricesAre === 'ttc' ? Math.round((v / (1 + vat / 100)) * 100) / 100 : v)
  const totalHT = Math.round(chosen.reduce((s, i) => s + toHT(i.price ?? 0), 0) * 100) / 100
  const pending = list ? list.items.filter((i) => i.price === null) : []
  const allPriced = list ? supplyTotal(list.items) : 0

  async function doImport() {
    if (!source) return
    setBusy(true)
    try {
      // Mise à jour : on conserve ce qui a été saisi dans l’application (réglé, justificatif, lot, date).
      const before = new Map(existing.map((e) => [e.description ?? '', e]))
      for (const e of existing) await remove('expenses', e.id)
      for (const it of chosen) {
        const description = it.section ? `${it.name} (${it.section})` : it.name
        const prev = before.get(description)
        await insert('expenses', {
          id: uid(), project_id: project.id, category: 'fournitures', supplier: prev?.supplier ?? supplierFromLink(it.link),
          description, date: prev?.date ?? todayIso(),
          amount_ht: toHT(it.price ?? 0), vat_rate: vat, lot: lot || prev?.lot || null, paid: paid || !!prev?.paid, receipt_path: prev?.receipt_path ?? null, source,
        })
      }
      const link = sourceUrl(source)
      const ref = link && parseSheetUrl(link)
      if (link && ref && !db.documents.some((d) => d.project_id === project.id && d.url?.includes(ref.id)))
        await insert('documents', { id: uid(), project_id: project.id, category: 'autre', name: 'Liste des fournitures', kind: 'link', storage_path: null, url: url || link, mime: null, size: null })
      toast(`${chosen.length} fourniture${chosen.length > 1 ? 's' : ''} importée${chosen.length > 1 ? 's' : ''} · ${money(totalHT)} HT`)
      onDone()
    } finally { setBusy(false) }
  }

  if (!list)
    return (
      <div className="space-y-5">
        <div>
          <Field label="Lien du Google Sheet">
            <div className="flex gap-2">
              <Input value={url} onChange={(e) => { setUrl(e.target.value); setErr(null) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); readLink() } }} placeholder="https://docs.google.com/spreadsheets/d/…" inputMode="url" />
              <Button type="button" onClick={() => readLink()} disabled={busy || !url.trim()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />} Lire</Button>
            </div>
          </Field>
          {err === 'PRIVATE' ? (
            <div className="mt-3 text-sm rounded-xl bg-amber-50 text-amber-900 p-3 space-y-1.5">
              <div className="font-medium flex items-center gap-1.5"><AlertTriangle size={15} /> Ce Google Sheet n’est pas accessible par lien.</div>
              <div>Deux solutions :</div>
              <ol className="list-decimal pl-5 space-y-1 text-[13px]">
                <li>Dans le Google Sheet : <b>Partager</b> → Accès général : <b>« Tous les utilisateurs disposant du lien »</b> (lecteur), puis relancez « Lire ».</li>
                <li>Ou : <b>Fichier → Télécharger → Microsoft Excel (.xlsx)</b>, puis choisissez le fichier ci-dessous.</li>
              </ol>
            </div>
          ) : err && <p className="text-sm text-bad mt-2">{err}</p>}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />ou<span className="h-px flex-1 bg-line" /></div>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.ods,text/csv" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
          className="w-full rounded-2xl border border-dashed border-black/15 hover:border-ink/50 p-5 text-center transition">
          <FileSpreadsheet className="mx-auto" size={22} />
          <div className="font-medium mt-2 text-sm">Choisir un fichier Excel ou CSV</div>
          <div className="text-xs text-muted mt-0.5">Export du Google Sheet (Fichier → Télécharger)</div>
        </button>
      </div>
    )

  const diff = list.sheetTotal !== null ? Math.abs(list.sheetTotal - allPriced) : 0
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-ink text-white p-4">
        <div className="text-xs text-white/60">{chosen.length} article{chosen.length > 1 ? 's' : ''} sélectionné{chosen.length > 1 ? 's' : ''}</div>
        <div className="text-2xl font-semibold tabular tracking-tight mt-1">{money2(totalHT)} <span className="text-sm font-normal text-white/60">HT</span></div>
        <div className="text-xs text-white/60 tabular mt-1">{money2(totalRaw)} {pricesAre === 'ttc' ? 'TTC' : 'HT'} dans la liste{pending.length ? ` · ${pending.length} article${pending.length > 1 ? 's' : ''} à chiffrer` : ''}</div>
      </div>
      {list.sheetTotal !== null && (diff < 0.5
        ? <div className="text-xs flex items-center gap-1.5 text-ok"><CheckCircle2 size={14} /> Conforme au TOTAL du tableau ({money2(list.sheetTotal)}).</div>
        : <div className="text-xs rounded-lg bg-amber-50 text-warn p-2">Le TOTAL du tableau ({money2(list.sheetTotal)}) diffère de la somme des lignes lues ({money2(allPriced)}) : vérifiez la liste.</div>)}
      {list.warnings.map((w) => <div key={w} className="text-xs rounded-lg bg-amber-50 text-warn p-2">{w}</div>)}
      {existing.length > 0 && <div className="text-xs rounded-lg bg-sky-50 text-sky-900 p-2">Cette liste a déjà été importée ({existing.length} ligne{existing.length > 1 ? 's' : ''}) : elle sera remplacée par la version actuelle.</div>}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Les prix de la liste sont"><Segmented value={pricesAre} onChange={setPricesAre} options={[{ id: 'ttc', label: 'TTC' }, { id: 'ht', label: 'HT' }]} className="w-full [&>button]:flex-1" /></Field>
        <Field label="TVA"><Select value={vat} onChange={(e) => setVat(Number(e.target.value))} className="!h-10">{VAT_RATES.map((r) => <option key={r} value={r}>{String(r).replace('.', ',')} %</option>)}</Select></Field>
        {lots.length > 0 && <Field label="Lot (facultatif)"><Select value={lot} onChange={(e) => setLot(e.target.value)} className="!h-10"><option value="">Aucun</option>{lots.map((l) => <option key={l.id}>{l.name}</option>)}</Select></Field>}
        <label className="flex items-end gap-2 text-sm pb-2.5"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="w-4 h-4 accent-black" /> Déjà réglées</label>
      </div>

      <div className="rounded-xl shadow-card divide-y divide-line text-sm max-h-[40dvh] overflow-y-auto">
        {list.items.map((it, i) => {
          const ok = it.price !== null && it.price > 0
          return (
            <label key={i} className={cx('px-3 py-2 flex items-center gap-3', ok ? 'cursor-pointer' : 'opacity-60')}>
              <input type="checkbox" disabled={!ok} checked={selected.has(i)} className="w-4 h-4 accent-black"
                onChange={(e) => setSelected((s) => { const n = new Set(s); if (e.target.checked) n.add(i); else n.delete(i); return n })} />
              <span className="flex-1 min-w-0">
                <span className="block truncate">{it.name}</span>
                <span className="block text-xs text-muted truncate">{[it.section, supplierFromLink(it.link), it.status].filter(Boolean).join(' · ')}</span>
              </span>
              {ok ? <span className="tabular">{money2(it.price!)}</span> : <Pill tone="warn" dot={false}>{it.priceText || 'sans prix'}</Pill>}
            </label>
          )
        })}
      </div>
      <p className="text-xs text-muted">Chaque article devient une dépense « Fournitures » datée du {dateFr(todayIso())}{paid ? '' : ', marquée « À régler »'}. Les articles à chiffrer pourront être ajoutés en relançant l’import quand leur prix sera connu.</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => { setList(null); setErr(null) }}>Retour</Button>
        <Button className="flex-1" disabled={busy || !chosen.length} onClick={doImport}>{busy ? <Loader2 size={16} className="animate-spin" /> : null} {existing.length ? 'Mettre à jour' : 'Importer'} {chosen.length} fourniture{chosen.length > 1 ? 's' : ''}</Button>
      </div>
    </div>
  )
}
