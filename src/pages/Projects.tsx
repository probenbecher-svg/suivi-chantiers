import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileUp, Plus, Search } from 'lucide-react'
import { useData } from '../data/DataContext'
import { projectFinance } from '../lib/calc'
import { todayIso } from '../lib/format'
import { ACTIVE_STATUSES, STATUSES, type ProjectStatus } from '../lib/types'
import ProjectCard from '../components/ProjectCard'
import { Button, Card, Empty, Input, cx } from '../components/ui'

type Filter = 'actifs' | 'tous' | ProjectStatus

export default function Projects() {
  const { db } = useData()
  const [filter, setFilter] = useState<Filter>('actifs')
  const [q, setQ] = useState('')
  const today = todayIso()
  const list = useMemo(() => db.projects
    .filter((p) => filter === 'tous' || (filter === 'actifs' ? ACTIVE_STATUSES.includes(p.status) : p.status === filter))
    .filter((p) => !q || `${p.name} ${p.client_name} ${p.address} ${p.quote_number}`.toLowerCase().includes(q.toLowerCase())),
  [db.projects, filter, q])
  const count = (f: Filter) => db.projects.filter((p) => f === 'tous' || (f === 'actifs' ? ACTIVE_STATUSES.includes(p.status) : p.status === f)).length

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Chantiers</h1>
        <div className="flex gap-2">
          <Link to="/chantiers/nouveau?import=1"><Button variant="secondary" size="sm"><FileUp size={16} /> Importer un devis</Button></Link>
          <Link to="/chantiers/nouveau"><Button size="sm"><Plus size={16} /> Nouveau</Button></Link>
        </div>
      </div>
      <div className="relative mb-3">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un chantier, un client…" className="pl-10" />
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-4 px-4 mb-3">
        {([{ id: 'actifs', label: 'Actifs' }, { id: 'tous', label: 'Tous' }, ...STATUSES] as { id: Filter; label: string }[]).map((s) => (
          <button key={s.id} onClick={() => setFilter(s.id)}
            className={cx('h-8 px-3 rounded-full text-sm whitespace-nowrap border transition', filter === s.id ? 'bg-ink text-white border-ink' : 'bg-white border-line')}>
            {s.label} <span className="opacity-60">{count(s.id)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? <Card><Empty title="Aucun chantier" text={db.projects.length ? 'Aucun résultat pour ce filtre.' : 'Commencez par importer un devis Costructor.'} /></Card> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {list.map((p) => <ProjectCard key={p.id} project={p} f={projectFinance(p, db.payment_steps, db.expenses, today)} threshold={db.settings.margin_threshold} />)}
        </div>
      )}
    </div>
  )
}
