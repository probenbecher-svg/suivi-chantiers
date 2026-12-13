import { useState } from 'react'
import { ExternalLink, Plus } from 'lucide-react'
import Layout from '../components/Layout'
import RecipeEditor from '../components/RecipeEditor'
import { useStore } from '../data/store'
import { recipeHistory } from '../lib/plan'
import { norm, safeUrl } from '../lib/text'
import { fmt } from '../lib/dates'
import { SOURCE_LABEL, TAG_LABEL, TAGS, type Recipe } from '../lib/types'

export const sourceText = (r: Recipe) => {
  const s = r.source
  if (!s) return ''
  if (s.kind === 'livre') return [s.author, s.book, s.page && 'p. ' + s.page].filter(Boolean).join(' · ') || 'Livre'
  return [SOURCE_LABEL[s.kind], s.author].filter(Boolean).join(' · ')
}

export default function Recettes() {
  const { db } = useStore()
  const [q, setQ] = useState('')
  const [src, setSrc] = useState('')
  const [tag, setTag] = useState('')
  const [editor, setEditor] = useState<{ id?: string } | null>(null)
  const { last, count } = recipeHistory(db)

  const all = Object.entries(db.recipes).map(([id, r]) => ({ id, ...r }))
  const sources = [...new Set(all.map((r) => (r.source?.kind === 'livre' ? r.source.author : r.source ? SOURCE_LABEL[r.source.kind] : '') || '').filter(Boolean))].sort()
  const k = norm(q)
  const list = all
    .filter((r) => !k || norm(r.name).includes(k) || r.ings.some((g) => norm(g.name).includes(k)))
    .filter((r) => !src || (r.source?.kind === 'livre' ? r.source.author : r.source ? SOURCE_LABEL[r.source.kind] : '') === src)
    .filter((r) => !tag || r.tags?.includes(tag))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <Layout>
      <div className="bar">
        <h2>Recettes</h2>
        <button className="btn p" onClick={() => setEditor({})}><Plus size={18} /> Nouvelle recette</button>
      </div>
      <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un plat ou un ingrédient…" aria-label="Chercher" />
      {sources.length > 1 && (
        <div className="chips" role="group" aria-label="Source">
          <button className="chip" aria-pressed={!src} onClick={() => setSrc('')}>Toutes</button>
          {sources.map((s) => <button key={s} className="chip" aria-pressed={src === s} onClick={() => setSrc(src === s ? '' : s)}>{s}</button>)}
        </div>
      )}
      <div className="chips" role="group" aria-label="Étiquette">
        {TAGS.filter(([t]) => all.some((r) => r.tags?.includes(t))).map(([t, l]) => <button key={t} className="chip" aria-pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)}>{l}</button>)}
      </div>
      {list.length ? (
        <div className="cards">
          {list.map((r) => {
            const url = safeUrl(r.source?.url)
            return (
              <div key={r.id} className="rc">
                <span className="src">{sourceText(r)}</span>
                <h3>{r.name}</h3>
                <p>{r.ings.length} ingrédient{r.ings.length > 1 ? 's' : ''}{r.time ? ` · ${r.time} min` : ''}{r.servings ? ` · pour ${r.servings}` : ''}</p>
                {!!r.tags?.length && <div className="tags">{r.tags.map((t) => <span key={t} className="tag">{TAG_LABEL[t] ?? t}</span>)}</div>}
                <p>{last[r.id] ? `Au menu ${count[r.id]} fois · dernière : ${fmt(last[r.id], { day: 'numeric', month: 'short' })}` : 'Jamais encore au menu'}</p>
                <div className="acts">
                  <button className="btn sm" onClick={() => setEditor({ id: r.id })}>Voir / modifier</button>
                  {url && <a className="btn sm ghost" href={url} target="_blank" rel="noreferrer"><ExternalLink size={15} /> {r.source?.kind === 'youtube' ? 'Vidéo' : 'Publication'}</a>}
                </div>
              </div>
            )
          })}
        </div>
      ) : all.length ? <div className="empty"><p>Aucune recette ne correspond.</p></div> : (
        <div className="empty">
          <p>Aucune recette pour l'instant.</p>
          <p>Ajoutez vos plats d'Ottolenghi, Loulou Kitchen, Loubna ou d'Instagram/YouTube avec leurs ingrédients : il suffira ensuite de les écrire dans le semainier.</p>
        </div>
      )}
      {editor && <RecipeEditor db={db} id={editor.id} onClose={() => setEditor(null)} />}
    </Layout>
  )
}
