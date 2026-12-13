import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, History, Check, AlertTriangle } from 'lucide-react'
import Layout from '../components/Layout'
import WeekNav from '../components/WeekNav'
import RecipeEditor from '../components/RecipeEditor'
import { Stepper, toast, useWeek } from '../components/ui'
import { useStore, __getDB } from '../data/store'
import { generateList, mealFromText, setMeal } from '../data/actions'
import { balanceOf, checksOf, portionsOf, settingsOf, slotsFor } from '../lib/plan'
import { DAY_NAMES, fmt, parseYmd, weekDates, ymd } from '../lib/dates'
import { SLOT_KEYS, SLOT_LABEL, type DB, type Meal, type SlotKey } from '../lib/types'

const num = (n: number) => String(n).replace('.', ',')

function MealSlot({ db, week, date, slot, house, onCreate, onEdit }: {
  db: DB; week: string; date: string; slot: SlotKey; house: number
  onCreate: (name: string) => void; onEdit: (id: string) => void
}) {
  const meal: Meal | undefined = db.weeks[week]?.days?.[date]?.[slot]
  const [text, setText] = useState(meal?.t ?? '')
  const focused = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => { if (!focused.current) setText(meal?.t ?? '') }, [meal?.t])
  const commit = (t: string) => {
    clearTimeout(timer.current)
    const cur = __getDB()
    const prev = cur.weeks[week]?.days?.[date]?.[slot]
    if ((prev?.t ?? '') === t && (prev?.r ?? '') === (mealFromText(cur, t).r ?? '')) return
    setMeal(cur, week, date, slot, t.trim() ? mealFromText(cur, t, prev) : null)
  }
  const r = meal?.r ? db.recipes[meal.r] : undefined
  const src = r?.source?.author || (r?.source?.kind === 'instagram' ? 'Instagram' : r?.source?.kind === 'youtube' ? 'YouTube' : '')
  return (
    <div className="slot">
      <span>{SLOT_LABEL[slot]}</span>
      <div>
        <input list="dl-rec" value={text} placeholder="Plat…" aria-label={`${fmt(date, { weekday: 'long' })} ${SLOT_LABEL[slot]}`}
          onFocus={() => { focused.current = true }}
          onBlur={() => { focused.current = false; commit(text) }}
          onChange={(e) => { setText(e.target.value); clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => commit(v), 700) }} />
        {meal?.t && (r ? (
          <div className="hint ok">
            <button type="button" className="link" style={{ color: 'inherit' }} onClick={() => onEdit(meal.r!)}>✓ Recette{src ? ' · ' + src : ''}</button>
            <Stepper value={meal.p ?? house} label={(n) => `${num(n)} part${n > 1 ? 's' : ''}`}
              onChange={(n) => setMeal(__getDB(), week, date, slot, { ...meal, p: n === house ? undefined : n })} />
          </div>
        ) : (
          <div className="hint"><button type="button" className="link" onClick={() => onCreate(meal.t)}>Créer la recette « {meal.t} »</button></div>
        ))}
      </div>
    </div>
  )
}

export default function Menus() {
  const { db } = useStore()
  const { week } = useWeek()
  const nav = useNavigate()
  const s = settingsOf(db)
  const house = portionsOf(s)
  const today = ymd(new Date())
  const [extra, setExtra] = useState<Set<string>>(new Set())
  const [editor, setEditor] = useState<{ id?: string; name?: string } | null>(null)
  const b = balanceOf(db, week)
  const checks = checksOf(b)

  function gen() {
    const { count, skipped } = generateList(db, week)
    if (!count) return toast(b.linked ? 'Tout est déjà au placard.' : 'Aucun plat relié à une recette cette semaine.')
    toast(`${count} article${count > 1 ? 's' : ''} dans la liste` + (skipped.length ? ` · ${skipped.length} déjà au placard` : ''))
    nav('/courses')
  }

  return (
    <Layout head={<WeekNav />}>
      <div className="bar">
        <h2>Menus de la semaine</h2>
        <Link className="btn sm" to="/idees"><Sparkles size={16} /> Idées healthy</Link>
        <Link className="btn sm" to="/historique"><History size={16} /> Semaines passées</Link>
      </div>
      <div className="days">
        {weekDates(week).map((date) => {
          const planned = slotsFor(s, date)
          const has = db.weeks[week]?.days?.[date] ?? {}
          const shown = SLOT_KEYS.filter((k) => planned.includes(k) || has[k] || extra.has(date + k))
          const missing = SLOT_KEYS.filter((k) => !shown.includes(k))
          return (
            <div key={date} className={'day' + (date === today ? ' today' : date < today ? ' past' : '')}>
              <h3>{DAY_NAMES[parseYmd(date).getDay()]}<small>{fmt(date, { day: 'numeric', month: 'long' })}</small></h3>
              {shown.map((k) => (
                <MealSlot key={k} db={db} week={week} date={date} slot={k} house={house}
                  onCreate={(name) => setEditor({ name })} onEdit={(id) => setEditor({ id })} />
              ))}
              {missing.map((k) => (
                <button key={k} type="button" className="link add-slot" style={{ color: 'var(--mute)', marginRight: 12 }}
                  onClick={() => setExtra((x) => new Set(x).add(date + k))}>+ {SLOT_LABEL[k]}</button>
              ))}
            </div>
          )
        })}
      </div>

      <div className="sec card">
        <div className="bar" style={{ marginBottom: 8 }}>
          <h2 style={{ fontSize: 20 }}>Équilibre de la semaine</h2>
          <Link className="btn sm" to="/idees">Idées pour compléter</Link>
        </div>
        {b.linked === 0 ? <p className="note" style={{ marginTop: 0 }}>Reliez vos plats à des recettes étiquetées (poisson, légumineuses…) pour voir l'équilibre de la semaine.</p> : (
          <div className="balance">
            {checks.map((c) => (
              <div key={c.key} className={'chk' + (c.ok ? ' ok' : '')}>
                <i>{c.ok ? <Check size={14} /> : <AlertTriangle size={13} />}</i>{c.label}<b>{c.value}</b>
              </div>
            ))}
          </div>
        )}
        {b.meals > b.linked && <p className="note">{b.meals - b.linked} plat{b.meals - b.linked > 1 ? 's' : ''} sans recette ne {b.meals - b.linked > 1 ? 'sont' : 'est'} pas pris en compte.</p>}
        <p className="note">Repères Santé publique France (mangerbouger.fr), plus une protéine à chaque repas pour la récupération sportive.</p>
      </div>

      <div className="cta">
        <p><b>{b.meals} repas prévus</b><br />{b.linked} relié{b.linked > 1 ? 's' : ''} à une recette, pour {num(house)} portions par repas (modifiable plat par plat). Le placard est déduit.</p>
        <button className="btn p" onClick={gen}>Mettre à jour la liste de courses</button>
      </div>
      {editor && <RecipeEditor db={db} id={editor.id} name={editor.name} onClose={() => setEditor(null)} />}
    </Layout>
  )
}
