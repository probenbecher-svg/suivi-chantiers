import { X } from 'lucide-react'
import { createPortal } from 'react-dom'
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
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition duration-150 active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        size === 'sm' ? 'h-9 px-3 text-sm' : 'h-11 px-4 text-[15px]',
        variant === 'primary' && 'bg-accent text-ink font-semibold shadow-[0_1px_0_rgb(255_255_255/0.35)_inset,0_1px_2px_rgb(0_0_0/0.2)] hover:bg-accent-2 disabled:opacity-100 disabled:bg-line disabled:text-faint disabled:shadow-none',
        variant === 'secondary' && 'bg-white text-ink shadow-card hover:bg-panel',
        variant === 'ghost' && 'text-ink hover:bg-black/[.04]',
        variant === 'danger' && 'bg-white text-bad shadow-[0_0_0_1px_rgb(192_38_45/0.25)] hover:bg-red-50',
        className,
      )}
    />
  )
}

export function Card({ children, className, ...p }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('rounded-2xl bg-white shadow-card', className)}>{children}</div>
}

/** En-tête de page : titre, sous-titre, actions. */
export function PageHeader({ title, sub, actions, eyebrow }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div className="min-w-0">
        {eyebrow && <div className="text-xs font-medium text-muted mb-1">{eyebrow}</div>}
        <h1 className="text-[26px] sm:text-[30px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
        {sub && <p className="text-sm text-muted mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3 mt-10 first:mt-0">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{children}</h2>
      {action}
    </div>
  )
}

export function Kpi({ label, value, sub, tone, icon }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'ok' | 'warn' | 'bad'; icon?: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center gap-2 text-[13px] text-muted">
        {icon && <span className="w-6 h-6 rounded-lg bg-soft grid place-items-center text-ink-2 [&>svg]:w-3.5 [&>svg]:h-3.5">{icon}</span>}
        {label}
      </div>
      <div className={cx('mt-2 text-[22px] sm:text-[26px] leading-none font-semibold tabular tracking-[-0.02em]', tone === 'ok' && 'text-ok', tone === 'warn' && 'text-warn', tone === 'bad' && 'text-bad')}>{value}</div>
      {sub && <div className="mt-2 text-xs text-muted tabular">{sub}</div>}
    </Card>
  )
}

export function Progress({ value, tone = 'ink', className }: { value: number; tone?: 'ink' | 'ok' | 'warn' | 'bad'; className?: string }) {
  const v = Math.max(0, Math.min(100, value || 0))
  return (
    <div className={cx('h-1.5 rounded-full bg-black/[.06] overflow-hidden', className)}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', { ink: 'bg-ink', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone])} style={{ width: `${v}%` }} />
    </div>
  )
}

/** Pastille sobre : point de couleur + libellé. */
export function Pill({ children, tone = 'neutral', dot = true, className }: { children: ReactNode; tone?: 'neutral' | 'ink' | 'ok' | 'warn' | 'bad' | 'info' | 'violet'; dot?: boolean; className?: string }) {
  const t = {
    neutral: ['bg-black/[.04] text-ink-2', 'bg-faint'],
    ink: ['bg-ink text-white', 'bg-white'],
    ok: ['bg-emerald-50 text-emerald-800', 'bg-emerald-500'],
    warn: ['bg-amber-50 text-amber-800', 'bg-amber-500'],
    bad: ['bg-red-50 text-red-700', 'bg-red-500'],
    info: ['bg-sky-50 text-sky-800', 'bg-sky-500'],
    violet: ['bg-violet-50 text-violet-800', 'bg-violet-500'],
  }[tone]
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', t[0], className)}>
      {dot && <span className={cx('w-1.5 h-1.5 rounded-full', t[1])} />}
      {children}
    </span>
  )
}

const STATUS_TONE: Record<ProjectStatus, Parameters<typeof Pill>[0]['tone']> = {
  prospect: 'neutral', devis_envoye: 'info', signe: 'violet', en_cours: 'ok', reception: 'warn', levee_reserves: 'warn', cloture: 'neutral',
}
export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <Pill tone={STATUS_TONE[status]}>{statusLabel(status)}</Pill>
}

export function StepBadge({ status, late }: { status: StepStatus; late?: boolean }) {
  if (late) return <Pill tone="bad">En retard</Pill>
  const m = { a_appeler: ['À appeler', 'neutral'], appelee: ['Appelé', 'warn'], encaissee: ['Encaissé', 'ok'] } as const
  return <Pill tone={m[status][1]}>{m[status][0]}</Pill>
}

/** Initiales d’un chantier ou d’un client, en pastille. */
export function Monogram({ text, className }: { text: string; className?: string }) {
  const letters = text.replace(/^(M\.|Mme|Mr|SCI|SAS|SARL)\s+/i, '').split(/[\s\-–—/]+/).filter((w) => /^[A-Za-zÀ-ÿ0-9]/.test(w)).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '·'
  return <span className={cx('w-10 h-10 rounded-xl bg-gradient-to-br from-steel to-ink text-accent text-[13px] font-semibold tracking-wide grid place-items-center shrink-0', className)}>{letters}</span>
}

/** Sélecteur segmenté (onglets). */
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { id: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cx('inline-flex gap-1 p-1 rounded-xl bg-black/[.045] overflow-x-auto no-scrollbar', className)}>
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)}
          className={cx('h-8 px-3 rounded-lg text-sm font-medium whitespace-nowrap transition', value === o.id ? 'bg-ink text-accent shadow-card' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium text-ink-2 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  )
}
const inputCls = 'w-full h-11 rounded-xl bg-white px-3 outline-none shadow-[0_0_0_1px_rgb(0_0_0/0.1)] focus:shadow-[0_0_0_1px_rgb(11_11_12),0_0_0_4px_rgb(11_11_12/0.08)] transition placeholder:text-faint'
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
  // Rendue directement dans <body> : la fenêtre reste au-dessus de tout (barre d’onglets comprise),
  // quel que soit le conteneur (animations, transformations) dans lequel elle est déclarée.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px] animate-[fade_.2s_ease-out]" onClick={onClose} />
      <div className={cx('relative w-full bg-white rounded-t-3xl sm:rounded-3xl max-h-[92dvh] overflow-y-auto safe-bottom shadow-2xl animate-rise', wide ? 'sm:max-w-5xl' : 'sm:max-w-lg')}>
        <div className="sm:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-black/10" />
        <div className="sticky top-0 bg-white/90 backdrop-blur z-10 flex items-center justify-between px-5 pt-3 sm:pt-4 pb-3 border-b border-line">
          <h3 className="font-semibold tracking-[-0.01em]">{title}</h3>
          <button onClick={onClose} className="p-2 -mr-2 rounded-full hover:bg-black/[.05]" aria-label="Fermer"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  , document.body)
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-12 px-6">
      {icon && <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-soft shadow-card grid place-items-center text-ink-2">{icon}</div>}
      <div className="font-semibold tracking-[-0.01em]">{title}</div>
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
