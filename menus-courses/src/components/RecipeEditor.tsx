import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { DB, Ing, Recipe, SourceKind } from '../lib/types'
import { AUTHORS, SOURCE_LABEL, TAGS } from '../lib/types'
import { findProduct, findRecipe, portionsOf, settingsOf } from '../lib/plan'
import { norm, safeUrl } from '../lib/text'
import { deleteRecipe, saveRecipe } from '../data/actions'
import { Modal, ShopSelect, toast } from './ui'

type Row = Ing & { shop: string }

export default function RecipeEditor({ db, id, name, onClose, onSaved }: { db: DB; id?: string | null; name?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const r = id ? db.recipes[id] : undefined
  const [f, setF] = useState(() => ({
    name: r?.name ?? name ?? '',
    servings: r?.servings ?? 4,
    time: r?.time ? String(r.time) : '',
    notes: r?.notes ?? '',
    kind: (r?.source?.kind ?? 'livre') as SourceKind,
    author: r?.source?.author ?? '',
    book: r?.source?.book ?? '',
    page: r?.source?.page ?? '',
    url: r?.source?.url ?? '',
    tags: new Set(r?.tags ?? []),
  }))
  const [rows, setRows] = useState<Row[]>(() => {
    const l = (r?.ings ?? []).map((g) => ({ ...g, shop: findProduct(db, g.name)?.shop ?? '' }))
    return l.length ? l : [{ name: '', q: '', u: '', shop: '' }]
  })
  const [confirmDel, setConfirmDel] = useState(false)
  const set = (patch: Partial<typeof f>) => setF((o) => ({ ...o, ...patch }))
  const setRow = (i: number, patch: Partial<Row>) => setRows((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const house = portionsOf(settingsOf(db))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const n = f.name.trim()
    if (!n) return toast('Donnez un nom au plat.')
    const dup = findRecipe(db, n)
    if (dup && dup.id !== id) return toast('Une recette porte déjà ce nom.')
    const ings = rows.filter((g) => g.name.trim()).map((g) => ({ name: g.name.trim(), q: (g.q ?? '').trim(), u: (g.u ?? '').trim() }))
    const shopOf: Record<string, string> = {}
    rows.forEach((g) => { if (g.shop) shopOf[norm(g.name)] = g.shop })
    const isLink = f.kind === 'instagram' || f.kind === 'youtube' || f.kind === 'web'
    const rec: Recipe = {
      name: n,
      servings: f.servings || 4,
      time: Number(f.time) || undefined,
      ings,
      notes: f.notes.trim(),
      tags: [...f.tags],
      source: {
        kind: f.kind,
        author: f.author.trim() || undefined,
        book: f.kind === 'livre' ? f.book.trim() || undefined : undefined,
        page: f.kind === 'livre' ? f.page.trim() || undefined : undefined,
        url: isLink ? f.url.trim() || undefined : undefined,
      },
    }
    const newId = saveRecipe(db, id ?? null, rec, shopOf)
    toast('Recette enregistrée')
    onSaved?.(newId)
    onClose()
  }

  const url = safeUrl(f.url)
  return (
    <Modal title={id ? 'Modifier la recette' : 'Nouvelle recette'} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="fld">Nom du plat<input value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus={!f.name} required /></label>
        <div className="two">
          <label className="fld">Recette prévue pour (personnes)<input inputMode="numeric" value={f.servings} onChange={(e) => set({ servings: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></label>
          <label className="fld">Temps (minutes)<input inputMode="numeric" value={f.time} onChange={(e) => set({ time: e.target.value.replace(/\D/g, '') })} placeholder="ex. 30" /></label>
        </div>
        <p className="note" style={{ marginTop: -6, marginBottom: 12 }}>Les quantités seront recalculées pour votre foyer ({String(house).replace('.', ',')} portions) ou le nombre choisi dans le menu.</p>

        <div className="fld">Source</div>
        <div className="chips" style={{ marginTop: -6 }}>
          {(Object.keys(SOURCE_LABEL) as SourceKind[]).map((k) => (
            <button type="button" key={k} className="chip" aria-pressed={f.kind === k} onClick={() => set({ kind: k })}>{SOURCE_LABEL[k]}</button>
          ))}
        </div>
        <div className="two">
          <label className="fld">{f.kind === 'livre' ? 'Auteur' : f.kind === 'perso' ? 'De qui (facultatif)' : 'Compte / chaîne'}
            <input list="dl-authors" value={f.author} onChange={(e) => set({ author: e.target.value })} placeholder={f.kind === 'livre' ? 'Ottolenghi, Loulou Kitchen, Loubna…' : '@compte'} />
          </label>
          {f.kind === 'livre' && <>
            <label className="fld">Livre<input value={f.book} onChange={(e) => set({ book: e.target.value })} placeholder="Titre du livre" /></label>
            <label className="fld">Page<input inputMode="numeric" value={f.page} onChange={(e) => set({ page: e.target.value })} /></label>
          </>}
          {(f.kind === 'instagram' || f.kind === 'youtube' || f.kind === 'web') && (
            <label className="fld">Lien de la publication ou vidéo<input type="url" value={f.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://…" /></label>
          )}
        </div>
        {url && <p style={{ marginTop: -4 }}><a className="btn sm ghost" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Ouvrir la {f.kind === 'youtube' ? 'vidéo' : 'publication'}</a></p>}
        <datalist id="dl-authors">{AUTHORS.map((a) => <option key={a} value={a} />)}</datalist>

        <div className="fld">Étiquettes (servent à équilibrer la semaine)</div>
        <div className="chips" style={{ marginTop: -6 }}>
          {TAGS.map(([k, l]) => (
            <button type="button" key={k} className="chip" aria-pressed={f.tags.has(k)} onClick={() => { const t = new Set(f.tags); if (t.has(k)) t.delete(k); else t.add(k); set({ tags: t }) }}>{l}</button>
          ))}
        </div>

        <div className="fld">Ingrédients</div>
        {rows.map((g, i) => (
          <div className="ing" key={i}>
            <input className="in" list="dl-prod" value={g.name} placeholder="Ingrédient" aria-label="Ingrédient"
              onChange={(e) => { const p = findProduct(db, e.target.value); setRow(i, { name: e.target.value, ...(p ? { shop: p.shop ?? '' } : {}) }) }} />
            <input value={g.q ?? ''} inputMode="decimal" placeholder="Qté" aria-label="Quantité" onChange={(e) => setRow(i, { q: e.target.value })} />
            <input value={g.u ?? ''} placeholder="g, pièce…" aria-label="Unité" onChange={(e) => setRow(i, { u: e.target.value })} />
            <ShopSelect className="is" db={db} value={g.shop} onChange={(v) => setRow(i, { shop: v })} />
            <button type="button" className="x" aria-label="Retirer l'ingrédient" onClick={() => setRows((l) => (l.length > 1 ? l.filter((_, k) => k !== i) : [{ name: '', q: '', u: '', shop: '' }]))}>×</button>
          </div>
        ))}
        <button type="button" className="btn sm" onClick={() => setRows((l) => [...l, { name: '', q: '', u: '', shop: '' }])}>+ Ingrédient</button>

        <label className="fld" style={{ marginTop: 14 }}>Notes (préparation, astuces, adaptation pour l'enfant)<textarea value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
        <div className="acts">
          <button className="btn p">Enregistrer</button>
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          {id && <button type="button" className="btn sp" onClick={() => { if (!confirmDel) return setConfirmDel(true); deleteRecipe(db, id); toast('Recette supprimée'); onClose() }}>{confirmDel ? 'Confirmer la suppression' : 'Supprimer'}</button>}
        </div>
      </form>
    </Modal>
  )
}
