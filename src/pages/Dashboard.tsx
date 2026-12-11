import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, ArrowUpRight, Coins, FileStack, HardHat, Plus, Receipt, TrendingUp } from 'lucide-react'
import { useData } from '../data/DataContext'
import { marginAlert, portfolio, projectFinance, stepAmount, upcomingCollections } from '../lib/calc'
import { dateFr, money, pct, todayIso } from '../lib/format'
import { ACTIVE_STATUSES } from '../lib/types'
import ProjectCard from '../components/ProjectCard'
import { Button, Card, Empty, Kpi, Monogram, PageHeader, SectionTitle, cx } from '../components/ui'

export default function Dashboard() {
  const { db, loading } = useData()
  const today = todayIso()
  const threshold = db.settings.margin_threshold
  const totals = useMemo(() => portfolio(db.projects, db.payment_steps, db.expenses, today, db.subcontracts), [db, today])
  const active = db.projects.filter((p) => ACTIVE_STATUSES.includes(p.status))
  const pipeline = db.projects.filter((p) => p.status === 'prospect' || p.status === 'devis_envoye')
  const finances = new Map(db.projects.map((p) => [p.id, projectFinance(p, db.payment_steps, db.expenses, today, db.subcontracts)]))
  const collections = useMemo(() => upcomingCollections(db.projects, db.payment_steps, today, 6), [db, today])

  const alerts = useMemo(() => {
    const out: { key: string; projectId: string; name: string; text: string; detail: string }[] = []
    for (const p of active) {
      const f = finances.get(p.id)!
      for (const s of f.lateSteps)
        out.push({ key: s.id, projectId: p.id, name: p.name, text: `${s.label} ${s.status === 'appelee' ? 'appelé et non payé' : 'non appelé'}`, detail: `${money(stepAmount(p, s))} TTC · échéance ${dateFr(s.due_date)}` })
      if (marginAlert(f, threshold))
        out.push({ key: p.id + 'm', projectId: p.id, name: p.name, text: `Marge ${pct(f.marginPct)}`, detail: `Sous le seuil de ${threshold} % · coûts ${money(f.costHT)} pour ${money(f.billedHT)} HT` })
      if (f.scheduledPercent !== 100 && db.payment_steps.some((s) => s.project_id === p.id))
        out.push({ key: p.id + 's', projectId: p.id, name: p.name, text: `Échéancier à ${pct(f.scheduledPercent, 0)}`, detail: 'Le total des acomptes devrait faire 100 %' })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, threshold, today])

  if (loading) return <DashboardSkeleton />

  if (db.projects.length === 0)
    return (
      <Card className="mt-6">
        <Empty icon={<HardHat size={22} />} title="Bienvenue" text="Importez vos devis Bobby ou Costructor — plusieurs à la fois : client, montants, lots, dates et signature sont repris automatiquement."
          action={<div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link to="/import"><Button><FileStack size={18} /> Importer des devis</Button></Link>
            <Link to="/chantiers/nouveau"><Button variant="secondary"><Plus size={18} /> Saisie manuelle</Button></Link>
          </div>} />
      </Card>
    )

  const marginTone = totals.costHT === 0 ? undefined : totals.marginPct < threshold ? 'bad' : 'ok'
  const dateLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div>
      <PageHeader eyebrow={dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)} title="Tableau de bord"
        sub={`${totals.count} chantier${totals.count > 1 ? 's' : ''} actif${totals.count > 1 ? 's' : ''}${alerts.length ? ` · ${alerts.length} point${alerts.length > 1 ? 's' : ''} à traiter` : ' · tout est à jour'}`}
        actions={<Link to="/import" className="hidden sm:block"><Button variant="secondary" size="sm"><FileStack size={16} /> Importer des devis</Button></Link>} />

      <div className="grid lg:grid-cols-5 gap-3">
        {/* Carte principale : trésorerie à venir */}
        <div className="lg:col-span-3 rounded-2xl bg-ink text-white p-5 sm:p-6 relative overflow-hidden flex flex-col shadow-[0_24px_48px_-24px_rgb(0_0_0/0.6)]">
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-white/[.06] blur-2xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <div className="text-[13px] text-white/60">Reste à encaisser TTC</div>
              <div className="mt-2 text-[34px] sm:text-[40px] leading-none font-semibold tabular tracking-[-0.03em]">{money(totals.remainingTTC)}</div>
              <div className="mt-2 text-xs text-white/60 tabular">Encaissé {money(totals.receivedTTC)} sur {money(totals.billedTTC)} · {pct(totals.receivedPct, 0)}</div>
            </div>
            {totals.lateTTC > 0 && <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-red-500/15 text-red-300 text-xs font-medium px-2.5 py-1"><AlertTriangle size={13} /> {money(totals.lateTTC)} en retard</span>}
          </div>
          <div className="relative mt-5 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, totals.receivedPct)}%` }} /></div>
          <CollectionsChart data={collections} />
        </div>

        <div className="lg:col-span-2 grid grid-cols-2 lg:grid-cols-1 gap-3">
          <Kpi icon={<TrendingUp />} label="Marge brute HT" value={money(totals.marginHT)} sub={totals.costHT ? `${pct(totals.marginPct)} du facturé · seuil ${threshold} %` : 'Aucune dépense saisie'} tone={marginTone} />
          <Kpi icon={<Coins />} label="Facturé HT (en cours)" value={money(totals.billedHT)} sub={`${money(totals.billedTTC)} TTC`} />
          <div className="col-span-2 lg:col-span-1"><Kpi icon={<Receipt />} label="Coûts engagés HT" value={money(totals.costHT)} sub={`Fournitures ${money(totals.materialsHT)} · Sous-traitance ${money(totals.subcontractHT)}`} /></div>
        </div>
      </div>

      {alerts.length > 0 && (
        <>
          <SectionTitle>À traiter <span className="ml-1 text-xs font-medium text-white bg-bad rounded-full px-1.5 py-px tabular align-middle">{alerts.length}</span></SectionTitle>
          <Card className="divide-y divide-line overflow-hidden">
            {alerts.map((a) => (
              <Link key={a.key} to={`/chantiers/${a.projectId}`} className="group flex items-center gap-3 p-3.5 sm:px-4 hover:bg-panel transition">
                <span className="w-8 h-8 rounded-lg bg-red-50 text-bad grid place-items-center shrink-0"><AlertTriangle size={16} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm truncate"><span className="font-medium">{a.name}</span> <span className="text-muted">— {a.text}</span></div>
                  <div className="text-xs text-muted tabular">{a.detail}</div>
                </div>
                <ArrowRight size={16} className="text-faint group-hover:text-ink group-hover:translate-x-0.5 transition" />
              </Link>
            ))}
          </Card>
        </>
      )}

      <SectionTitle action={<Link to="/chantiers" className="text-sm text-muted hover:text-ink inline-flex items-center gap-1">Tous les chantiers <ArrowUpRight size={14} /></Link>}>Chantiers en cours</SectionTitle>
      {active.length === 0 ? <Card><Empty title="Aucun chantier actif" text="Passez un chantier au statut « Signé » ou « En cours » pour le voir ici." /></Card> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {active.map((p) => <ProjectCard key={p.id} project={p} f={finances.get(p.id)!} threshold={threshold} />)}
        </div>
      )}

      {active.length > 0 && (
        <>
          <SectionTitle>Rentabilité par chantier</SectionTitle>
          <Card className="p-4 sm:p-5">
            <p className="text-xs text-muted mb-5">Part du montant facturé HT consommée par les coûts. Le trait marque le seuil de marge de {threshold} %.</p>
            <div className="space-y-5">
              {active.map((p) => {
                const f = finances.get(p.id)!
                const over = f.costRatio > 100 - threshold
                return (
                  <Link to={`/chantiers/${p.id}`} key={p.id} className="block group" title={`${p.name} : coûts ${money(f.costHT)} / facturé ${money(f.billedHT)} HT — marge ${money(f.marginHT)}`}>
                    <div className="flex justify-between text-sm mb-2 tabular gap-3">
                      <span className="font-medium truncate group-hover:underline underline-offset-4">{p.name}</span>
                      <span className="text-muted shrink-0">{money(f.costHT)} / {money(f.billedHT)} · <span className={over ? 'text-bad font-medium' : 'text-ink font-medium'}>marge {f.billedHT ? pct(f.marginPct, 0) : '—'}</span></span>
                    </div>
                    <div className="relative h-2 rounded-full bg-black/[.06]">
                      <div className={cx('absolute inset-y-0 left-0 rounded-full transition-[width] duration-500', over ? 'bg-bad' : 'bg-ink')} style={{ width: `${Math.min(100, f.costRatio)}%` }} />
                      <div className="absolute -top-1 -bottom-1 w-0.5 rounded bg-faint" style={{ left: `${100 - threshold}%` }} />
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
          <Card className="divide-y divide-line overflow-hidden">
            {pipeline.map((p) => (
              <Link key={p.id} to={`/chantiers/${p.id}`} className="flex items-center gap-3 p-3.5 sm:px-4 hover:bg-panel transition">
                <Monogram text={p.name} className="!w-8 !h-8 !rounded-lg !text-[11px] !from-neutral-200 !to-neutral-300 !text-ink" />
                <div className="min-w-0 flex-1"><div className="text-sm font-medium truncate">{p.name}</div><div className="text-xs text-muted truncate">{p.status === 'prospect' ? 'Prospect' : 'Devis envoyé'} · {p.client_name || '—'}</div></div>
                <div className="text-right tabular"><div className="text-sm font-medium">{money(finances.get(p.id)?.billedHT ?? p.amount_ht)} <span className="text-xs text-muted font-normal">HT</span></div><div className="text-[11px] text-muted">{money(finances.get(p.id)?.billedTTC ?? 0)} TTC</div></div>
              </Link>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}

/** Barres mensuelles des encaissements attendus (une seule série, retards à part). */
function CollectionsChart({ data }: { data: ReturnType<typeof upcomingCollections> }) {
  const [hover, setHover] = useState<number | null>(null)
  const bars = data.buckets.filter((b, i) => i > 0 || b.amount > 0)
  const max = Math.max(1, ...bars.map((b) => b.amount))
  const total = bars.reduce((s, b) => s + b.amount, 0)
  if (total === 0 && !data.undated) return <p className="relative mt-auto pt-6 text-xs text-white/50">Aucun acompte en attente sur les prochains mois.</p>
  return (
    <div className="relative mt-auto pt-6">
      <div className="flex items-center justify-between text-[11px] text-white/50 mb-2">
        <span>Encaissements attendus · 6 mois</span>
        {(data.undated > 0 || data.later > 0) && <span className="tabular">{[data.later > 0 && `+ ${money(data.later)} au-delà`, data.undated > 0 && `+ ${money(data.undated)} sans date`].filter(Boolean).join(' · ')}</span>}
      </div>
      <div className="flex items-end gap-1.5 h-32" role="list" aria-label="Encaissements attendus par mois">
        {bars.map((b, i) => (
          <div key={b.key} role="listitem" aria-label={`${b.label} : ${money(b.amount)}`}
            className="relative flex-1 h-full flex flex-col justify-end items-center cursor-default"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
            {hover === i && (
              <div className="absolute bottom-full mb-1 z-10 whitespace-nowrap rounded-lg bg-white text-ink text-xs px-2 py-1 shadow-lg tabular">
                <b className="font-semibold">{money(b.amount)}</b> · {b.count} acompte{b.count > 1 ? 's' : ''}
              </div>
            )}
            <div className={cx('w-full max-w-10 rounded-t transition-all duration-500',
              b.late ? 'bg-red-400' : hover === i ? 'bg-white' : 'bg-white/70', b.amount === 0 && '!bg-white/10')}
              style={{ height: `${b.amount ? Math.max(4, (b.amount / max) * 100) : 3}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 mt-1.5">
        {bars.map((b) => <div key={b.key} className={cx('flex-1 text-center text-[10px]', b.late ? 'text-red-300 font-medium' : 'text-white/50 capitalize')}>{b.label}</div>)}
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-4 w-32 rounded bg-black/[.06] mb-3" />
      <div className="h-8 w-56 rounded-lg bg-black/[.06] mb-8" />
      <div className="grid lg:grid-cols-5 gap-3">
        <div className="lg:col-span-3 h-72 rounded-2xl bg-black/[.08]" />
        <div className="lg:col-span-2 grid gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-[88px] rounded-2xl bg-black/[.05]" />)}</div>
      </div>
    </div>
  )
}
