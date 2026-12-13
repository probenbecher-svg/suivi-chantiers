import { useState } from 'react'
import Layout from '../components/Layout'
import WeekNav from '../components/WeekNav'
import { Modal, toast, useWeek } from '../components/ui'
import { useStore, __getDB } from '../data/store'
import { importIdea, setMeal } from '../data/actions'
import { balanceOf, checksOf, findRecipe, recipeHistory, settingsOf, slotsFor } from '../lib/plan'
import { IDEAS, type Idea } from '../lib/ideas'
import { DAY_NAMES, fmt, parseYmd, weekDates } from '../lib/dates'
import { SLOT_KEYS, SLOT_LABEL, TAG_LABEL, type SlotKey } from '../lib/types'

type Pick = { name: string; idea?: Idea; recipeId?: string }

/** Étiquettes recherchées pour combler un repère non atteint. */
const GAP_TAGS: Record<string, string[]> = {
  poisson: ['poisson', 'poisson-gras'],
  'poisson-gras': ['poisson-gras'],
  legumineuses: ['legumineuses'],
  'viande-rouge': ['volaille', 'poisson', 'legumineuses'],
  proteines: ['proteines'],
}
const FILTERS = ['proteines', 'poisson', 'legumineuses', 'vege', 'rapide', 'enfant']

export default function Idees() {
  const { db } = useStore()
  const { week } = useWeek()
  const [tag, setTag] = useState('')
  const [pick, setPick] = useState<Pick | null>(null)
  const s = settingsOf(db)
  const checks = checksOf(balanceOf(db, week))
  const gaps = checks.filter((c) => !c.ok)
  const { last } = recipeHistory(db)
  const mine = Object.entries(db.recipes).map(([id, r]) => ({ id, ...r }))
  const byOldest = (a: { id: string }, b: { id: string }) => (last[a.id] ?? '').localeCompare(last[b.id] ?? '')

  function place(date: string, slot: SlotKey) {
    if (!pick) return
    const cur = __getDB()
    const id = pick.recipeId ?? (pick.idea ? importIdea(cur, pick.idea) : findRecipe(cur, pick.name)?.id)
    setMeal(__getDB(), week, date, slot, { t: pick.name, r: id })
    toast(`${pick.name} : ${fmt(date, { weekday: 'long' })} ${SLOT_LABEL[slot].toLowerCase()}`)
    setPick(null)
  }

  const ideas = IDEAS.filter((i) => !tag || i.tags?.includes(tag))
  return (
    <Layout head={<WeekNav />}>
      <div className="bar"><h2>Idées healthy et sportives</h2></div>

      {gaps.length > 0 ? (
        <div className="card">
          <h3 style={{ fontSize: 19, marginBottom: 8 }}>Pour équilibrer cette semaine</h3>
          {gaps.map((g) => {
            const tags = GAP_TAGS[g.key] ?? []
            const fromMine = mine.filter((r) => r.tags?.some((t) => tags.includes(t))).sort(byOldest).slice(0, 3)
            const fromIdeas = IDEAS.filter((i) => i.tags?.some((t) => tags.includes(t)) && !findRecipe(db, i.name)).slice(0, 3)
            return (
              <div key={g.key} style={{ marginTop: 10 }}>
                <p style={{ margin: 0, fontWeight: 600 }}>{g.label} <span className="tag">{g.value}</span></p>
                <div className="chips" style={{ margin: '6px 0' }}>
                  {fromMine.map((r) => <button key={r.id} className="chip" onClick={() => setPick({ name: r.name, recipeId: r.id })}>{r.name}</button>)}
                  {fromIdeas.map((i) => <button key={i.id} className="chip dash" onClick={() => setPick({ name: i.name, idea: i })}>{i.name}</button>)}
                </div>
              </div>
            )
          })}
          <p className="note">Trait plein : vos recettes (les moins récemment cuisinées d'abord). Pointillés : idées de l'application.</p>
        </div>
      ) : (
        <div className="card"><p style={{ margin: 0 }}>Les repères de la semaine sont atteints, ou aucun plat n'est encore relié à une recette.</p></div>
      )}

      <div className="sec">
        <h2>Idées de plats</h2>
        <p className="note" style={{ marginTop: -6 }}>Pour 4 personnes, recalculées pour votre foyer. Riches en protéines, avec légumes et céréales complètes ; la plupart conviennent à un enfant de 3 ans.</p>
        <div className="chips" role="group" aria-label="Filtrer">
          <button className="chip" aria-pressed={!tag} onClick={() => setTag('')}>Toutes</button>
          {FILTERS.map((t) => <button key={t} className="chip" aria-pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)}>{TAG_LABEL[t]}</button>)}
        </div>
        <div className="cards">
          {ideas.map((i) => {
            const have = findRecipe(db, i.name)
            return (
              <div className="rc" key={i.id}>
                <span className="src">{i.time} min</span>
                <h3>{i.name}</h3>
                <p>{i.why}</p>
                <div className="tags">{i.tags?.map((t) => <span key={t} className="tag">{TAG_LABEL[t]}</span>)}</div>
                <p>{i.ings.map((g) => g.name).join(', ')}</p>
                <div className="acts">
                  <button className="btn sm p" onClick={() => setPick({ name: i.name, idea: i })}>Mettre au menu</button>
                  {have ? <span className="tag">Dans mes recettes</span> : <button className="btn sm" onClick={() => { importIdea(db, i); toast('Ajoutée à vos recettes') }}>Ajouter à mes recettes</button>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {pick && (
        <Modal title={`Placer « ${pick.name} »`} onClose={() => setPick(null)}>
          <div className="slots-pick">
            {weekDates(week).flatMap((date) => {
              const has = db.weeks[week]?.days?.[date] ?? {}
              const planned = slotsFor(s, date)
              return SLOT_KEYS.filter((k) => planned.includes(k) || has[k]).map((k) => (
                <button key={date + k} className="btn ghost" onClick={() => place(date, k)}>
                  {DAY_NAMES[parseYmd(date).getDay()]} {fmt(date, { day: 'numeric' })} · {SLOT_LABEL[k]}
                  <span style={{ marginLeft: 'auto', color: 'var(--mute)', fontWeight: 400 }}>{has[k]?.t ? 'remplace : ' + has[k]!.t : 'libre'}</span>
                </button>
              ))
            })}
          </div>
          <div className="acts"><button className="btn" onClick={() => setPick(null)}>Annuler</button></div>
        </Modal>
      )}
    </Layout>
  )
}
