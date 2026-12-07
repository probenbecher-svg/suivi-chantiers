import { X } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import type { ProjectStatus, StepStatus } from '../lib/types'
import { statusLabel } from '../lib/types'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' }
export function Button({ variant = 'primary', size = 'md', className, ...p }: BtnProps) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none',
        size === 'sm' ? 'h-9 px-3 text-sm' : 'h-11 px-4 text-[15px]',
        variant === 'primary' && 'bg-ink text-white hover:bg-neutral-800',
        variant === 'secondary' && 'bg-white text-ink border border-line hover:bg-neutral-50',
        variant === 'ghost' && 'text-ink hover:bg-neutral-100',
        variant === 'danger' && 'bg-white text-bad border border-red-200 hover:bg-red-50',
        className,
      )}
    />
  )
}

export function Card({ children, className, ...p }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('rounded-2xl bg-white border border-line', className)}>{children}</div>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3 mt-8 first:mt-0">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted">{children}</h2>
      {action}
    </div>
  )
}

export function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <Card className="p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={cx('mt-1 text-xl sm:text-2xl font-semibold tabular tracking-tight', tone === 'ok' && 'text-ok', tone === 'warn' && 'text-warn', tone === 'bad' && 'text-bad')}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted tabular">{sub}</div>}
    </Card>
  )
}

export function Progress({ value, tone = 'ink', className }: { value: number; tone?: 'ink' | 'ok' | 'warn' | 'bad'; className?: string }) {
  const v = Math.max(0, Math.min(100, value || 0))
  return (
    <div className={cx('h-1.5 rounded-full bg-neutral-200 overflow-hidden', className)}>
      <div className={cx('h-full rounded-full', { ink: 'bg-ink', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone])} style={{ width: `${v}%` }} />
    </div>
  )
}

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const dark = ['en_cours', 'reception', 'levee_reserves'].includes(status)
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
      dark ? 'bg-ink text-white' : status === 'cloture' ? 'bg-neutral-200 text-muted' : 'border border-ink text-ink')}>
      {statusLabel(status)}
    </span>
  )
}

export function StepBadge({ status, late }: { status: StepStatus; late?: boolean }) {
  if (late) return <span className="rounded-full bg-red-50 text-bad px-2.5 py-0.5 text-xs font-medium">En retard</span>
  const m = { a_appeler: ['À appeler', 'border border-line text-muted'], appelee: ['Appelé', 'bg-amber-50 text-warn'], encaissee: ['Encaissé', 'bg-green-50 text-ok'] }[status]
  return <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', m[1])}>{m[0]}</span>
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  )
}
const inputCls = 'w-full h-11 rounded-xl border border-line bg-white px-3 outline-none focus:border-ink transition'
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, 'appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-no-repeat bg-[right_12px_center] pr-8', p.className)} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(inputCls, 'h-auto min-h-20 py-2', p.className)} />

/** Feuille modale : en bas d'écran sur téléphone, centrée sur ordinateur. */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className={cx('relative w-full bg-white rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto safe-bottom', wide ? 'sm:max-w-5xl' : 'sm:max-w-lg')}>
        <div className="sticky top-0 bg-white/95 backdrop-blur z-10 flex items-center justify-between px-5 pt-4 pb-3 border-b border-line">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} className="p-2 -mr-2 rounded-full hover:bg-neutral-100" aria-label="Fermer"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-12 px-6">
      {icon && <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-neutral-100 grid place-items-center text-muted">{icon}</div>}
      <div className="font-medium">{title}</div>
      {text && <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Champ montant tolérant la virgule française (« 1 234,50 »). */
export const parseNum = (t: string): number | '' => {
  const raw = t.replace(/[\s\u00a0€]/g, '').replace(',', '.')
  if (raw === '' || raw === '-') return ''
  const n = Number(raw)
  return Number.isFinite(n) ? n : ''
}
export function MoneyInput({ value, onChange, ...p }: { value: number | ''; onChange: (n: number | '') => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [txt, setTxt] = useState(value === '' ? '' : String(value).replace('.', ','))
  useEffect(() => {
    if (parseNum(txt) !== value) setTxt(value === '' ? '' : String(value).replace('.', ','))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <Input
      {...p}
      inputMode="decimal"
      value={txt}
      onChange={(e) => {
        if (!/^-?[\d\s\u00a0]*[.,]?\d{0,2}$/.test(e.target.value)) return
        setTxt(e.target.value)
        onChange(parseNum(e.target.value))
      }}
    />
  )
}
