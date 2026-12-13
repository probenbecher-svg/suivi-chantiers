import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { DB } from '../lib/types'
import { settingsOf } from '../lib/plan'
import { weekId as weekIdOf } from '../lib/dates'
import { useStore } from '../data/store'

// ---------------------------------------------------------------- Notifications
type ToastFn = (t: string) => void
let showToast: ToastFn = () => {}
export const toast: ToastFn = (t) => showToast(t)
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    showToast = (t) => { setMsg(t); clearTimeout(timer); timer = setTimeout(() => setMsg(null), 2800) }
    return () => clearTimeout(timer)
  }, [])
  return msg ? <div className="toast" role="status">{msg}</div> : null
}

// ---------------------------------------------------------------- Fenêtre
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="dlg" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Petits contrôles
export function Stepper({ value, onChange, step = 0.5, min = 0.5, label }: { value: number; onChange: (n: number) => void; step?: number; min?: number; label: (n: number) => string }) {
  return (
    <span className="stepper">
      <button type="button" aria-label="Moins" onClick={() => onChange(Math.max(min, Math.round((value - step) * 10) / 10))}>−</button>
      <span>{label(value)}</span>
      <button type="button" aria-label="Plus" onClick={() => onChange(Math.round((value + step) * 10) / 10)}>+</button>
    </span>
  )
}

export const sortedShops = (db: DB) =>
  Object.entries(db.shops).map(([id, s]) => ({ id, ...s }))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(b.name))

export const shopLabel = (db: DB, id?: string) => {
  const s = id ? db.shops[id] : undefined
  return s ? (s.group ? s.group + ' · ' : '') + s.name : 'À classer'
}

export function ShopSelect({ db, value, onChange, className, label = 'Commerce' }: { db: DB; value: string; onChange: (v: string) => void; className?: string; label?: string }) {
  return (
    <select className={className} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
      <option value="">À classer</option>
      {sortedShops(db).map((s) => <option key={s.id} value={s.id}>{(s.group ? s.group + ' · ' : '') + s.name}</option>)}
    </select>
  )
}

/** Listes de suggestions partagées par les champs de saisie. */
export function DataLists({ db }: { db: DB }) {
  const groups = new Set(['Marché', ...Object.values(db.shops).map((s) => s.group).filter(Boolean) as string[]])
  return (
    <>
      <datalist id="dl-rec">{Object.values(db.recipes).map((r, i) => <option key={i} value={r.name} />)}</datalist>
      <datalist id="dl-prod">{Object.values(db.products).map((p, i) => <option key={i} value={p.name} />)}</datalist>
      <datalist id="dl-grp">{[...groups].map((g) => <option key={g} value={g} />)}</datalist>
    </>
  )
}

// ---------------------------------------------------------------- Semaine affichée
const WeekCtx = createContext<{ week: string; setWeek: (w: string) => void; current: string }>({ week: '', setWeek: () => {}, current: '' })
export function WeekProvider({ children }: { children: ReactNode }) {
  const { db } = useStore()
  const start = settingsOf(db).startDay
  const current = weekIdOf(new Date(), start)
  const [week, setWeek] = useState(current)
  useEffect(() => { setWeek(weekIdOf(new Date(), start)) }, [start])
  return <WeekCtx.Provider value={{ week, setWeek, current }}>{children}</WeekCtx.Provider>
}
export const useWeek = () => useContext(WeekCtx)
