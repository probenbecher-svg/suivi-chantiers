import { useState } from 'react'
import { Download, KeyRound, LogOut, Plus, Trash2 } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend, supabase } from '../data/backend'
import { pct, todayIso } from '../lib/format'
import type { ScheduleTemplateStep } from '../lib/types'
import { Button, Card, Field, Input, MoneyInput, SectionTitle, cx } from '../components/ui'

export default function SettingsPage() {
  const { db, saveSettings, toast } = useData()
  const [threshold, setThreshold] = useState<number | ''>(db.settings.margin_threshold)
  const [schedule, setSchedule] = useState<(Omit<ScheduleTemplateStep, 'percent'> & { percent: number | '' })[]>(db.settings.default_schedule)
  const total = schedule.reduce((s, r) => s + (Number(r.percent) || 0), 0)

  async function save() {
    await saveSettings({ margin_threshold: Number(threshold) || 0, default_schedule: schedule.map((s) => ({ label: s.label, percent: Number(s.percent) || 0 })) })
    toast('Réglages enregistrés')
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `chantiers-sauvegarde-${todayIso()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold tracking-tight mb-4">Réglages</h1>

      <SectionTitle>Rentabilité</SectionTitle>
      <Card className="p-4">
        <Field label="Seuil d’alerte de marge brute (%)" hint="Un chantier dont la marge passe sous ce seuil est signalé sur le tableau de bord.">
          <MoneyInput value={threshold} onChange={setThreshold} />
        </Field>
      </Card>

      <SectionTitle>Échéancier par défaut</SectionTitle>
      <Card className="p-4 space-y-2">
        {schedule.map((s, i) => (
          <div key={i} className="flex gap-2">
            <Input value={s.label} onChange={(e) => setSchedule((x) => x.map((r, k) => (k === i ? { ...r, label: e.target.value } : r)))} className="flex-1" />
            <MoneyInput value={s.percent} onChange={(n) => setSchedule((x) => x.map((r, k) => (k === i ? { ...r, percent: n } : r)))} className="!w-20 text-right" aria-label="Pourcentage" />
            <Button variant="ghost" className="!px-2" onClick={() => setSchedule((x) => x.filter((_, k) => k !== i))} aria-label="Supprimer"><Trash2 size={16} /></Button>
          </div>
        ))}
        <div className="flex items-center justify-between pt-1">
          <Button variant="secondary" size="sm" onClick={() => setSchedule((x) => [...x, { label: 'Acompte', percent: Math.max(0, 100 - total) }])}><Plus size={14} /> Étape</Button>
          <span className={cx('text-sm tabular', total === 100 ? 'text-ok' : 'text-warn')}>Total {pct(total, 2)}</span>
        </div>
      </Card>
      <Button className="w-full mt-4" onClick={save}>Enregistrer les réglages</Button>

      <SectionTitle>Données</SectionTitle>
      <Card className="p-4 space-y-3 text-sm">
        <div>
          {backend.mode === 'demo'
            ? <p><b>Mode démo</b> : les données restent sur cet appareil (navigateur). Connectez Supabase pour la synchronisation en temps réel entre téléphone et ordinateur — voir le guide d’installation (README).</p>
            : <p><b>Connecté à Supabase</b> : synchronisation en temps réel sur tous vos appareils.</p>}
        </div>
        <Button variant="secondary" size="sm" onClick={exportJson}><Download size={14} /> Exporter une sauvegarde (JSON)</Button>
        {supabase && <ChangePassword />}
        {supabase && <div><Button variant="secondary" size="sm" onClick={() => supabase!.auth.signOut()}><LogOut size={14} /> Se déconnecter</Button></div>}
      </Card>
      <p className="text-center text-xs text-muted mt-8">Strukktura · Suivi de chantiers · v{__APP_VERSION__}</p>
    </div>
  )
}

function ChangePassword() {
  const { toast } = useData()
  const [open, setOpen] = useState(false)
  const [pwd, setPwd] = useState('')
  if (!open) return <div><Button variant="secondary" size="sm" onClick={() => setOpen(true)}><KeyRound size={14} /> Changer le mot de passe</Button></div>
  return (
    <form className="flex gap-2" onSubmit={async (e) => {
      e.preventDefault()
      if (pwd.length < 8) return toast('8 caractères minimum')
      const { error } = await supabase!.auth.updateUser({ password: pwd })
      toast(error ? 'Erreur : ' + error.message : 'Mot de passe modifié')
      if (!error) { setOpen(false); setPwd('') }
    }}>
      <Input type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={pwd} onChange={(e) => setPwd(e.target.value)} className="flex-1" />
      <Button type="submit" size="md">OK</Button>
    </form>
  )
}
