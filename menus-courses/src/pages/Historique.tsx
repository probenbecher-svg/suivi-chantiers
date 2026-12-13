import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { Modal, toast, useWeek } from '../components/ui'
import { useStore } from '../data/store'
import { copyWeek, nextWeekId } from '../data/actions'
import { mealsOf, spentOf } from '../lib/plan'
import { DAY_NAMES, fmt, parseYmd, weekLabel } from '../lib/dates'
import { euro } from '../lib/text'
import { SLOT_LABEL } from '../lib/types'

export default function Historique() {
  const { db } = useStore()
  const { current, setWeek } = useWeek()
  const nav = useNavigate()
  const [reuse, setReuse] = useState<string | null>(null)
  const weeks = Object.keys(db.weeks).filter((w) => w < current && (mealsOf(db, w).length || spentOf(db, w))).sort().reverse()

  function doCopy(to: string) {
    if (!reuse) return
    copyWeek(db, reuse, to)
    setReuse(null)
    setWeek(to)
    toast('Menu recopié')
    nav('/')
  }

  return (
    <Layout>
      <div className="bar"><h2>Semaines passées</h2></div>
      {!weeks.length && <div className="empty"><p>Les semaines passées apparaîtront ici, avec leurs menus et leurs dépenses.</p></div>}
      <div className="cards">
        {weeks.map((w) => {
          const meals = mealsOf(db, w)
          const spent = spentOf(db, w)
          return (
            <div className="rc" key={w}>
              <span className="src">{weekLabel(w)}{spent ? ' · ' + euro(spent, true) : ''}</span>
              <div style={{ fontSize: 14 }}>
                {meals.map((m) => (
                  <div key={m.date + m.slot}><span style={{ color: 'var(--mute)' }}>{DAY_NAMES[parseYmd(m.date).getDay()].slice(0, 3)}. {SLOT_LABEL[m.slot].toLowerCase()}</span> {m.meal.t}</div>
                ))}
                {!meals.length && <span style={{ color: 'var(--mute)' }}>Pas de menu noté</span>}
              </div>
              <div className="acts">
                {meals.length > 0 && <button className="btn sm" onClick={() => setReuse(w)}>Réutiliser ce menu</button>}
                <button className="btn sm ghost" onClick={() => { setWeek(w); nav('/') }}>Ouvrir</button>
              </div>
            </div>
          )
        })}
      </div>
      {reuse && (
        <Modal title="Réutiliser ce menu" onClose={() => setReuse(null)}>
          <p>Les plats de la semaine du {weekLabel(reuse)} seront recopiés jour pour jour et remplaceront les menus déjà notés.</p>
          <div className="acts">
            <button className="btn p" onClick={() => doCopy(current)}>Cette semaine ({weekLabel(current)})</button>
            <button className="btn g" onClick={() => doCopy(nextWeekId(current))}>Semaine prochaine ({fmt(nextWeekId(current), { day: 'numeric', month: 'short' })})</button>
            <button className="btn" onClick={() => setReuse(null)}>Annuler</button>
          </div>
        </Modal>
      )}
    </Layout>
  )
}
