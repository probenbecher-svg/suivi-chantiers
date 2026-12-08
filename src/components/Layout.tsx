import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { FileStack, FolderKanban, LayoutDashboard, Plus, Settings } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend } from '../data/backend'
import { cx } from './ui'
import QuickAdd from './QuickAdd'

const NAV = [
  { to: '/', label: 'Tableau de bord', short: 'Accueil', icon: LayoutDashboard, end: true },
  { to: '/chantiers', label: 'Chantiers', short: 'Chantiers', icon: FolderKanban },
  { to: '/import', label: 'Importer des devis', short: 'Import', icon: FileStack },
  { to: '/reglages', label: 'Réglages', short: 'Réglages', icon: Settings },
]

export default function Layout({ children }: { children: ReactNode }) {
  const { toastMsg, error, db } = useData()
  const [quick, setQuick] = useState(false)
  const loc = useLocation()
  const currentProject = loc.pathname.match(/^\/chantiers\/([0-9a-f-]{36})/)?.[1]
  // Raccourci « N » : ajout rapide (hors champs de saisie).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return
      e.preventDefault(); setQuick(true)
    }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [])
  const activeCount = db.projects.filter((p) => ['signe', 'en_cours', 'reception', 'levee_reserves'].includes(p.status)).length

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Barre latérale (ordinateur) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-panel px-3 py-4">
        <NavLink to="/" className="flex items-center gap-2.5 px-2 h-10">
          <img src="/logo.png" alt="" className="h-7 w-7" />
          <span className="font-semibold tracking-[0.18em] text-[13px]">STRUKKTURA</span>
        </NavLink>
        <button onClick={() => setQuick(true)} className="mt-5 h-10 rounded-xl bg-ink text-white text-sm font-medium flex items-center justify-center gap-1.5 shadow-[0_1px_0_rgb(255_255_255/0.12)_inset,0_1px_2px_rgb(0_0_0/0.2)] hover:bg-ink-2 transition">
          <Plus size={16} /> Ajouter
          <kbd className="ml-1 text-[10px] font-medium text-white/50 border border-white/20 rounded px-1">N</kbd>
        </button>
        <nav className="mt-5 space-y-0.5">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex items-center gap-2.5 h-9 px-2.5 rounded-lg text-sm transition', isActive ? 'bg-white text-ink font-medium shadow-card' : 'text-ink-2/80 hover:bg-black/[.04] hover:text-ink')}>
              <n.icon size={17} strokeWidth={1.8} />
              <span className="flex-1">{n.label}</span>
              {n.to === '/chantiers' && activeCount > 0 && <span className="text-[11px] tabular text-muted">{activeCount}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-2 text-[11px] text-faint flex items-center justify-between">
          <span>Suivi de chantiers · v{__APP_VERSION__}</span>
          {backend.mode === 'demo' && <span className="uppercase tracking-wider text-ink border border-ink/30 rounded-full px-1.5 py-px">Démo</span>}
        </div>
      </aside>

      {/* En-tête (téléphone / tablette) */}
      <header className="lg:hidden sticky top-0 z-40 bg-soft/80 backdrop-blur-xl border-b border-black/[.04]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto h-14 px-4 flex items-center gap-3">
          <NavLink to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Strukktura" className="h-7 w-7" />
            <span className="font-semibold tracking-[0.18em] text-[13px]">STRUKKTURA</span>
          </NavLink>
          <nav className="hidden sm:flex items-center gap-1 ml-6">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('px-3 h-9 rounded-lg text-sm grid place-items-center transition', isActive ? 'bg-white shadow-card font-medium' : 'text-ink-2/80 hover:bg-black/[.04]')}>
                {n.short}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {backend.mode === 'demo' && <span className="text-[10px] uppercase tracking-wider border border-ink/30 rounded-full px-2 py-0.5">Démo</span>}
            <button onClick={() => setQuick(true)} className="hidden sm:inline-flex h-9 px-3 rounded-lg bg-ink text-white text-sm items-center gap-1.5"><Plus size={16} /> Ajouter</button>
          </div>
        </div>
      </header>

      {error && <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 mt-4"><div className="rounded-xl bg-red-50 text-bad text-sm p-3">Connexion à la base impossible : {error}</div></div>}

      <main key={loc.pathname} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 lg:pt-10 pb-28 sm:pb-12 animate-rise">{children}</main>

      {/* Barre d’onglets (téléphone) */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/85 backdrop-blur-xl border-t border-black/[.06] safe-bottom">
        <div className="grid grid-cols-5 h-16">
          {NAV.slice(0, 2).map((n) => <Tab key={n.to} {...n} />)}
          <button onClick={() => setQuick(true)} className="grid place-items-center" aria-label="Ajouter">
            <span className="w-12 h-12 rounded-2xl bg-ink text-white grid place-items-center shadow-[0_8px_20px_-6px_rgb(0_0_0/0.5)] active:scale-95 transition"><Plus size={24} /></span>
          </button>
          {NAV.slice(2).map((n) => <Tab key={n.to} {...n} />)}
        </div>
      </nav>

      <QuickAdd open={quick} onClose={() => setQuick(false)} defaultProjectId={currentProject} />

      {toastMsg && (
        <div className="fixed z-[60] left-1/2 -translate-x-1/2 lg:ml-32 bottom-24 sm:bottom-6 bg-ink text-white text-sm rounded-xl px-4 py-2.5 shadow-lg max-w-[90vw] animate-rise">{toastMsg}</div>
      )}
    </div>
  )
}

function Tab({ to, short, icon: Icon, end }: (typeof NAV)[number]) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-0.5 text-[11px] transition', isActive ? 'text-ink font-medium' : 'text-faint')}>
      <Icon size={22} strokeWidth={1.8} />
      {short}
    </NavLink>
  )
}
