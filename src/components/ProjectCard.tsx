import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import type { Finance } from '../lib/calc'
import type { Project } from '../lib/types'
import { money, pct } from '../lib/format'
import { Card, Progress, StatusBadge, cx } from './ui'

export default function ProjectCard({ project, f, threshold }: { project: Project; f: Finance; threshold: number }) {
  const lowMargin = f.costHT > 0 && f.marginPct < threshold
  return (
    <Link to={`/chantiers/${project.id}`} className="block">
      <Card className="p-4 hover:border-ink transition h-full">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold truncate">{project.name}</div>
            <div className="text-sm text-muted truncate">{project.client_name || '—'}</div>
          </div>
          <StatusBadge status={project.status} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-sm tabular">
          <div><div className="text-[11px] text-muted">Facturé HT</div><div className="font-medium">{money(f.billedHT)}</div></div>
          <div><div className="text-[11px] text-muted">Coût HT</div><div className="font-medium">{money(f.costHT)}</div></div>
          <div>
            <div className="text-[11px] text-muted">Marge</div>
            <div className={cx('font-medium', f.costHT > 0 && (lowMargin ? 'text-bad' : 'text-ok'))}>{f.costHT > 0 ? pct(f.marginPct, 0) : '—'}</div>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <Row label="Avancement" value={pct(project.progress, 0)}><Progress value={project.progress} /></Row>
          <Row label="Encaissé" value={`${money(f.receivedTTC)} / ${money(f.billedTTC)}`}><Progress value={f.receivedPct} tone="ok" /></Row>
        </div>
        {(f.lateSteps.length > 0 || lowMargin) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {f.lateSteps.length > 0 && <span className="inline-flex items-center gap-1 text-xs rounded-full bg-red-50 text-bad px-2 py-0.5"><AlertTriangle size={12} /> {money(f.lateTTC)} en retard</span>}
            {lowMargin && <span className="inline-flex items-center gap-1 text-xs rounded-full bg-red-50 text-bad px-2 py-0.5"><AlertTriangle size={12} /> Marge &lt; {threshold} %</span>}
          </div>
        )}
      </Card>
    </Link>
  )
}

function Row({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] text-muted mb-1 tabular"><span>{label}</span><span>{value}</span></div>
      {children}
    </div>
  )
}
