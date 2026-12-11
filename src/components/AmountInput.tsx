import { useEffect, useRef, useState } from 'react'
import { AMOUNT_MODES, fromMode, toMode, type AmountMode, type AmountValues } from '../lib/amount'
import { money2, pct } from '../lib/format'
import { cx, MoneyInput } from './ui'

/** Mode de saisie (%, HT, TTC) retenu sur cet appareil pour un écran donné. */
export function useAmountMode(key: string, fallback: AmountMode): [AmountMode, (m: AmountMode) => void] {
  const storageKey = `amount-mode:${key}`
  const [mode, setMode] = useState<AmountMode>(() => {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null
    return v === 'pct' || v === 'ht' || v === 'ttc' ? v : fallback
  })
  return [mode, (m) => { setMode(m); try { localStorage.setItem(storageKey, m) } catch { /* */ } }]
}

export function ModeSwitch({ value, onChange, className }: { value: AmountMode; onChange: (m: AmountMode) => void; className?: string }) {
  return (
    <div className={cx('grid grid-cols-3 gap-1 p-1 bg-soft rounded-xl', className)} role="radiogroup" aria-label="Saisir en">
      {AMOUNT_MODES.map((o) => (
        <button type="button" key={o.id} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={cx('h-9 px-2 rounded-lg text-sm font-medium transition', value === o.id ? 'bg-white shadow-sm' : 'text-muted')}>{o.label}</button>
      ))}
    </div>
  )
}

/**
 * Champ montant saisissable en %, HT ou TTC. `ht` est la valeur courante (HT) ;
 * `onChange` reçoit les trois valeurs, celle du mode saisi étant exactement celle tapée.
 * Le mode est contrôlé par le parent (un seul sélecteur pour plusieurs champs) ou affiché à côté du champ (`withSwitch`).
 */
export function AmountInput({ ht, vat, baseHT, mode, onModeChange, withSwitch, onChange, required, autoFocus, pctLabel = 'du total' }: {
  ht: number | ''
  vat: number
  baseHT: number
  mode: AmountMode
  onModeChange?: (m: AmountMode) => void
  withSwitch?: boolean
  onChange: (v: AmountValues | null) => void
  required?: boolean
  autoFocus?: boolean
  pctLabel?: string
}) {
  const htRef = useRef(ht)
  htRef.current = ht
  const [raw, setRaw] = useState<number | ''>(ht === '' ? '' : toMode(ht, mode, vat, baseHT))
  // Changement de mode, de TVA ou de base : on réaffiche le même montant dans la nouvelle unité.
  useEffect(() => {
    const h = htRef.current
    setRaw(h === '' ? '' : toMode(h, mode, vat, baseHT))
  }, [mode, vat, baseHT])

  const v = raw === '' ? null : fromMode(raw, mode, vat, baseHT)
  const others = v && [
    mode !== 'pct' && baseHT > 0 && `${pct(v.pct, 2)} ${pctLabel}`,
    mode !== 'ht' && `${money2(v.ht)} HT`,
    mode !== 'ttc' && `${money2(v.ttc)} TTC`,
  ].filter(Boolean).join(' · ')

  const input = (
    <div className="relative">
      <MoneyInput value={raw} required={required} autoFocus={autoFocus} placeholder="0,00" className="pr-12"
        onChange={(n) => { setRaw(n); onChange(n === '' ? null : fromMode(n, mode, vat, baseHT)) }} />
      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted pointer-events-none">{mode === 'pct' ? '%' : `€ ${mode.toUpperCase()}`}</span>
    </div>
  )
  return (
    <div>
      {withSwitch && onModeChange ? (
        <div className="grid grid-cols-[1fr_auto] gap-2 items-center">{input}<ModeSwitch value={mode} onChange={onModeChange} className="w-36" /></div>
      ) : input}
      {others && <div className="text-xs text-muted mt-1 tabular">{others}</div>}
    </div>
  )
}
