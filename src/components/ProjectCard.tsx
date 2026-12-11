import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarDays } from 'lucide-react'
import type { Finance } from '../lib/calc'
import type { Project } from '../lib/types'
import { dateFr, money, pct } from '../lib/format'
import { Card, Monogram, Pill, Progress, StatusBadge, cx } from './ui'

export default function ProjectCard({ project, f, threshold }: { project: Project; f: Finance; threshold: number }) {
  const lowMargin = f.costHT > 0 && f.marginPct < threshold
  return (
    <Link to={`/chantiers/${project.id}`} className="block group">
      <Card className="p-4 sm:p-5 h-full flex flex-col transition duration-200 group-hover:shadow-lift group-hover:-translate-y-0.5">
        <div className="flex items-start gap-3">
          <Monogram text={project.name} />
          <div className="min-w-0 flex-1">
            <div className="font-semibold tracking-[-0.01em] leading-snug line-clamp-2">{project.name}</div>
            <div className="text-sm text-muted truncate">{project.client_name || '—'}</div>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 tabular">
          <Metric label="Facturé HT" value={money(f.billedHT)} sub={`${money(f.billedTTC)} TTC${f.extrasHT ? ' · TS inclus' : ''}`} />
          <Metric label="Coûts HT" value={money(f.costHT)} />
          <Metric label="Marge" value={f.costHT > 0 ? pct(f.marginPct, 0) : '—'} className={cx(f.costHT > 0 && (lowMargin ? 'text-bad' : 'text-ok'))} />
        </div>

        <div className="mt-5 space-y-3">
          <Row label="Avancement" value={pct(project.progress, 0)}><Progress value={project.progress} /></Row>
          <Row label="Encaissé" value={`${money(f.receivedTTC)} / ${money(f.billedTTC)}`}><Progress value={f.receivedPct} tone="ok" /></Row>
        </div>

        <div className="mt-auto pt-4 flex flex-wrap items-center gap-1.5">
          {(project.start_date || project.end_date) && (
            <span className="inline-flex items-center gap-1 text-xs text-muted tabular mr-auto"><CalendarDays size={13} /> {dateFr(project.start_date)} → {dateFr(project.end_date)}</span>
          )}
          {f.lateSteps.length > 0 && <Pill tone="bad" dot={false}><AlertTriangle size={12} /> {money(f.lateTTC)} en retard</Pill>}
          {lowMargin && <Pill tone="bad" dot={false}><AlertTriangle size={12} /> Marge &lt; {threshold} %</Pill>}
        </div>
      </Card>
    </Link>
  )
}

const Metric = ({ label, value, className, sub }: { label: string; value: string; className?: string; sub?: string }) => (
  <div className="rounded-xl bg-soft px-2.5 py-2 min-w-0">
    <div className="text-[11px] text-muted">{label}</div>
    <div className={cx('text-sm font-semibold truncate', className)}>{value}</div>
    {sub && <div className="text-[10px] text-muted truncate">{sub}</div>}
  </div>
)

function Row({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] text-muted mb-1.5 tabular"><span>{label}</span><span>{value}</span></div>
      {children}
    </div>
  )
}
