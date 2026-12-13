import { useState } from 'react'
import Layout from '../components/Layout'
import { sortedShops, useWeek } from '../components/ui'
import { useStore } from '../data/store'
import { saveSettings } from '../data/actions'
import { settingsOf, spentOf } from '../lib/plan'
import { euro, parseEuro } from '../lib/text'
import { addDays, fmt, parseYmd, weekLabel, ymd } from '../lib/dates'

export default function Budget() {
  const { db } = useStore()
  const { current } = useWeek()
  const s = settingsOf(db)
  const [edit, setEdit] = useState(false)
  const [val, setVal] = useState(s.budget ? String(s.budget) : '')
  const shops = sortedShops(db)

  const spent = spentOf(db, current)
  const pct = s.budget ? Math.min(100, (spent / s.budget) * 100) : 0
  const per = db.weeks[current]?.spend ?? {}

  // 8 dernières semaines (en cours incluse)
  const weeks = Array.from({ length: 8 }, (_, i) => ymd(addDays(parseYmd(current), -7 * i))).reverse()
  const totals = weeks.map((w) => spentOf(db, w))
  const filled = weeks.filter((_, i) => totals[i] > 0)
  const avg = filled.length ? totals.filter((t) => t > 0).reduce((a, b) => a + b, 0) / filled.length : 0
  const maxW = Math.max(s.budget || 0, ...totals, 1)
  const avgShop = shops.map((sh) => {
    const v = filled.map((w) => db.weeks[w]?.spend?.[sh.id] ?? 0)
    return { ...sh, v: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
  }).filter((x) => x.v > 0)
  const maxS = Math.max(...avgShop.map((x) => x.v), 1)
  const maxC = Math.max(...Object.values(per), 1)

  return (
    <Layout>
      <div className="bar"><h2>Budget</h2></div>
      <div className="kpis">
        <div className="kpi big">
          <span>Cette semaine ({weekLabel(current)})</span>
          <b>{euro(spent)}</b>
          {s.budget > 0 ? <>
            <div className={'meter' + (spent > s.budget ? ' over' : '')}><i style={{ width: pct + '%' }} /></div>
            <span>{spent > s.budget ? `${euro(spent - s.budget)} au-dessus` : `Reste ${euro(s.budget - spent)}`} sur {euro(s.budget, true)}</span>
          </> : <span>Aucun budget fixé</span>}
        </div>
        <div className="kpi">
          <span>Budget hebdomadaire</span>
          {edit ? (
            <form onSubmit={(e) => { e.preventDefault(); saveSettings(db, { budget: parseEuro(val) }); setEdit(false) }} style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <input autoFocus inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} placeholder="ex. 180" aria-label="Budget en euros" />
              <button className="btn p">OK</button>
            </form>
          ) : <><b>{s.budget ? euro(s.budget, true) : '—'}</b><button className="link" onClick={() => setEdit(true)}>Modifier</button></>}
        </div>
        <div className="kpi"><span>Moyenne par semaine</span><b>{avg ? euro(avg, true) : '—'}</b><span>{filled.length} semaine{filled.length > 1 ? 's' : ''} renseignée{filled.length > 1 ? 's' : ''}</span></div>
      </div>

      <div className="sec">
        <h2>Par commerçant, cette semaine</h2>
        {Object.keys(per).length ? (
          <div className="bars">
            {shops.filter((sh) => per[sh.id]).map((sh) => (
              <div className="brow" key={sh.id} style={{ ['--c' as string]: sh.color }}>
                <span>{sh.name}</span><span className="tr"><i style={{ width: (per[sh.id] / maxC) * 100 + '%' }} /></span><b>{euro(per[sh.id])}</b>
              </div>
            ))}
          </div>
        ) : <p className="note">Saisissez le montant « Payé » de chaque commerçant dans la liste de courses.</p>}
      </div>

      <div className="sec">
        <h2>8 dernières semaines</h2>
        <div className="bars">
          {weeks.map((w, i) => (
            <div className="brow" key={w} style={{ ['--c' as string]: s.budget && totals[i] > s.budget ? 'var(--acc)' : 'var(--g)' }}>
              <span>{fmt(w, { day: 'numeric', month: 'short' })}</span>
              <span className="tr"><i style={{ width: (totals[i] / maxW) * 100 + '%' }} /></span>
              <b>{totals[i] ? euro(totals[i], true) : '—'}</b>
            </div>
          ))}
        </div>
        {s.budget > 0 && <p className="note">En rouge : semaines au-dessus du budget de {euro(s.budget, true)}.</p>}
      </div>

      {avgShop.length > 0 && (
        <div className="sec">
          <h2>Moyenne par commerçant</h2>
          <div className="bars">
            {avgShop.map((x) => (
              <div className="brow" key={x.id} style={{ ['--c' as string]: x.color }}>
                <span>{x.name}</span><span className="tr"><i style={{ width: (x.v / maxS) * 100 + '%' }} /></span><b>{euro(x.v, true)}</b>
              </div>
            ))}
          </div>
        </div>
      )}
    </Layout>
  )
}
