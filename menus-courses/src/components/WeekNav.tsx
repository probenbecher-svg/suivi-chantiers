import { addDays, parseYmd, weekLabel, ymd } from '../lib/dates'
import { useWeek } from './ui'

export default function WeekNav() {
  const { week, setWeek, current } = useWeek()
  const move = (n: number) => setWeek(ymd(addDays(parseYmd(week), n * 7)))
  const rel = week === current ? 'Cette semaine' : week === ymd(addDays(parseYmd(current), 7)) ? 'Semaine prochaine' : week < current ? 'Semaine passée' : 'Plus tard'
  return (
    <div className="wk">
      <button className="hbtn" onClick={() => move(-1)} aria-label="Semaine précédente">‹</button>
      <b>{weekLabel(week)}<br /><small style={{ fontWeight: 400, fontSize: 13, opacity: .8 }}>{rel}</small></b>
      <button className="hbtn" onClick={() => move(1)} aria-label="Semaine suivante">›</button>
      {week !== current && <button className="hbtn now" onClick={() => setWeek(current)}>Revenir à cette semaine</button>}
    </div>
  )
}
