import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, FileUp, Plus, HardHat } from 'lucide-react'
import { useData } from '../data/DataContext'
import { marginAlert, portfolio, projectFinance, stepAmount } from '../lib/calc'
import { dateFr, money, pct, todayIso } from '../lib/format'
import { ACTIVE_STATUSES } from '../lib/types'
import ProjectCard from '../components/ProjectCard'
import { Button, Card, Empty, Kpi, SectionTitle } from '../components/ui'

export default function Dashboard() {
  const { db, loading } = useData()
  const today = todayIso()
  const threshold = db.settings.margin_threshold
  const totals = useMemo(() => portfolio(db.projects, db.payment_steps, db.expenses, today), [db, today])
  const active = db.projects.filter((p) => ACTIVE_STATUSES.includes(p.status))
  const pipeline = db.projects.filter((p) => p.status === 'prospect' || p.status === 'devis_envoye')
  const finances = new Map(db.projects.map((p) => [p.id, projectFinance(p, db.payment_steps, db.expenses, today)]))

  const alerts = useMemo(() => {
    const out: { key: string; projectId: string; text: string; detail: string }[] = []
    for (const p of active) {
      const f = finances.get(p.id)!
      for (const s of f.lateSteps)
        out.push({ key: s.id, projectId: p.id, text: `${p.name} — ${s.label} ${s.status === 'appelee' ? 'appelé et non payé' : 'non appelé'}`, detail: `${money(stepAmount(p, s))} TTC · échéance ${dateFr(s.due_date)}` })
      if (marginAlert(f, threshold))
        out.push({ key: p.id + 'm', projectId: p.id, text: `${p.name} — marge ${pct(f.marginPct)}`, detail: `Sous le seuil de ${threshold} % · coûts ${money(f.costHT)} pour ${money(f.billedHT)} HT` })
      if (f.scheduledPercent !== 100 && db.payment_steps.some((s) => s.project_id === p.id))
        out.push({ key: p.id + 's', projectId: p.id, text: `${p.name} — échéancier à ${pct(f.scheduledPercent, 0)}`, detail: 'Le total des acomptes devrait faire 100 %' })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, threshold, today])

  if (loading) return <p className="text-muted">Chargement…</p>

  if (db.projects.length === 0)
    return (
      <Card>
        <Empty icon={<HardHat size={22} />} title="Bienvenue" text="Créez votre premier chantier, ou importez directement un devis Costructor : client, montants, lots et dates sont repris automatiquement."
          action={<div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link to="/chantiers/nouveau?import=1"><Button><FileUp size={18} /> Importer un devis Costructor</Button></Link>
            <Link to="/chantiers/nouveau"><Button variant="secondary"><Plus size={18} /> Saisie manuelle</Button></Link>
          </div>} />
      </Card>
    )

  const marginTone = totals.costHT === 0 ? undefined : totals.marginPct < threshold ? 'bad' : 'ok'
  return (
    <div>
      <div className="flex items-end justify-between mb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Vue d’ensemble</h1>
          <p className="text-sm text-muted">{totals.count} chantier{totals.count > 1 ? 's' : ''} actif{totals.count > 1 ? 's' : ''} · {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Facturé HT (en cours)" value={money(totals.billedHT)} sub={`${money(totals.billedTTC)} TTC`} />
        <Kpi label="Coûts engagés HT" value={money(totals.costHT)} sub={`Fourn. ${money(totals.materialsHT)} · S-T ${money(totals.subcontractHT)}`} />
        <Kpi label="Marge brute" value={money(totals.marginHT)} sub={totals.costHT ? `${pct(totals.marginPct)} du facturé` : 'Aucune dépense saisie'} tone={marginTone} />
        <Kpi label="Reste à encaisser TTC" value={money(totals.remainingTTC)} sub={`Encaissé ${money(totals.receivedTTC)} (${pct(totals.receivedPct, 0)})`} />
      </div>
      {totals.lateTTC > 0 && (
        <div className="mt-3 rounded-2xl bg-red-50 text-bad p-4 flex items-center gap-3">
          <AlertTriangle size={20} className="shrink-0" />
          <div className="text-sm"><b>{money(totals.lateTTC)}</b> d’acomptes en retard sur {totals.lateSteps.length} échéance{totals.lateSteps.length > 1 ? 's' : ''}.</div>
        </div>
      )}

      {alerts.length > 0 && (
        <>
          <SectionTitle>À traiter</SectionTitle>
          <Card className="divide-y divide-line">
            {alerts.map((a) => (
              <Link key={a.key} to={`/chantiers/${a.projectId}`} className="flex items-center gap-3 p-4 hover:bg-neutral-50">
                <AlertTriangle size={18} className="text-bad shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{a.text}</div>
                  <div className="text-xs text-muted">{a.detail}</div>
                </div>
                <ArrowRight size={16} className="text-muted" />
              </Link>
            ))}
          </Card>
        </>
      )}

      <SectionTitle action={<Link to="/chantiers" className="text-sm underline underline-offset-4">Tous les chantiers</Link>}>Chantiers en cours</SectionTitle>
      {active.length === 0 ? <Card><Empty title="Aucun chantier actif" text="Passez un chantier au statut « Signé » ou « En cours » pour le voir ici." /></Card> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {active.map((p) => <ProjectCard key={p.id} project={p} f={finances.get(p.id)!} threshold={threshold} />)}
        </div>
      )}

      {active.length > 0 && (
        <>
          <SectionTitle>Rentabilité par chantier</SectionTitle>
          <Card className="p-4">
            <p className="text-xs text-muted mb-4">Part du montant facturé HT déjà consommée par les coûts (fournitures + sous-traitance). Le trait marque le seuil de marge de {threshold} %.</p>
            <div className="space-y-4">
              {active.map((p) => {
                const f = finances.get(p.id)!
                const over = f.costRatio > 100 - threshold
                return (
                  <Link to={`/chantiers/${p.id}`} key={p.id} className="block group" title={`${p.name} : coûts ${money(f.costHT)} / facturé ${money(f.billedHT)} HT — marge ${money(f.marginHT)}`}>
                    <div className="flex justify-between text-sm mb-1.5 tabular">
                      <span className="font-medium truncate group-hover:underline">{p.name}</span>
                      <span className="text-muted shrink-0 ml-3">{money(f.costHT)} / {money(f.billedHT)} · <span className={over ? 'text-bad font-medium' : 'text-ink font-medium'}>marge {f.billedHT ? pct(f.marginPct, 0) : '—'}</span></span>
                    </div>
                    <div className="relative h-2.5 rounded-full bg-neutral-200">
                      <div className={`absolute inset-y-0 left-0 rounded-full ${over ? 'bg-bad' : 'bg-ink'}`} style={{ width: `${Math.min(100, f.costRatio)}%` }} />
                      <div className="absolute -top-1 -bottom-1 w-0.5 bg-muted" style={{ left: `${100 - threshold}%` }} />
                    </div>
                  </Link>
                )
              })}
            </div>
          </Card>
        </>
      )}

      {pipeline.length > 0 && (
        <>
          <SectionTitle>En prospection</SectionTitle>
          <Card className="divide-y divide-line">
            {pipeline.map((p) => (
              <Link key={p.id} to={`/chantiers/${p.id}`} className="flex items-center justify-between p-4 hover:bg-neutral-50">
                <div><div className="text-sm font-medium">{p.name}</div><div className="text-xs text-muted">{p.status === 'prospect' ? 'Prospect' : 'Devis envoyé'} · {p.client_name || '—'}</div></div>
                <div className="text-sm font-medium tabular">{money(p.amount_ht)} HT</div>
              </Link>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}
