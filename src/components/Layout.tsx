import { useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { FolderKanban, LayoutDashboard, Plus, Settings } from 'lucide-react'
import { useData } from '../data/DataContext'
import { backend } from '../data/backend'
import { cx } from './ui'
import QuickAdd from './QuickAdd'

const NAV = [
  { to: '/', label: 'Tableau de bord', short: 'Accueil', icon: LayoutDashboard, end: true },
  { to: '/chantiers', label: 'Chantiers', short: 'Chantiers', icon: FolderKanban },
  { to: '/reglages', label: 'Réglages', short: 'Réglages', icon: Settings },
]

export default function Layout({ children }: { children: ReactNode }) {
  const { toastMsg, error } = useData()
  const [quick, setQuick] = useState(false)
  const loc = useLocation()
  const currentProject = loc.pathname.match(/^\/chantiers\/([0-9a-f-]{36})/)?.[1]

  return (
    <div className="min-h-dvh pb-24 sm:pb-10">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-line" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto h-14 px-4 flex items-center gap-3">
          <NavLink to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Strukktura" className="h-7 w-7" />
            <span className="font-semibold tracking-[0.18em] text-sm">STRUKKTURA</span>
          </NavLink>
          <nav className="hidden sm:flex items-center gap-1 ml-6">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('px-3 h-9 rounded-lg text-sm grid place-items-center', isActive ? 'bg-ink text-white' : 'hover:bg-neutral-100')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {backend.mode === 'demo' && <span className="text-[11px] uppercase tracking-wider border border-ink rounded-full px-2 py-0.5">Démo</span>}
            <button onClick={() => setQuick(true)} className="hidden sm:inline-flex h-9 px-3 rounded-lg bg-ink text-white text-sm items-center gap-1.5"><Plus size={16} /> Ajouter</button>
          </div>
        </div>
      </header>

      {error && <div className="max-w-6xl mx-auto px-4 mt-4"><div className="rounded-xl bg-red-50 text-bad text-sm p-3">Connexion à la base impossible : {error}</div></div>}

      <main className="max-w-6xl mx-auto px-4 py-5">{children}</main>

      {/* Barre de navigation mobile */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line safe-bottom">
        <div className="grid grid-cols-4 h-16">
          {NAV.slice(0, 2).map((n) => <Tab key={n.to} {...n} />)}
          <button onClick={() => setQuick(true)} className="grid place-items-center" aria-label="Ajouter">
            <span className="w-12 h-12 rounded-2xl bg-ink text-white grid place-items-center shadow-lg"><Plus size={24} /></span>
          </button>
          <Tab {...NAV[2]} />
        </div>
      </nav>

      <QuickAdd open={quick} onClose={() => setQuick(false)} defaultProjectId={currentProject} />

      {toastMsg && (
        <div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-24 sm:bottom-6 bg-ink text-white text-sm rounded-xl px-4 py-2.5 shadow-lg max-w-[90vw]">{toastMsg}</div>
      )}
    </div>
  )
}

function Tab({ to, short, icon: Icon, end }: (typeof NAV)[number]) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-0.5 text-[11px]', isActive ? 'text-ink font-medium' : 'text-muted')}>
      <Icon size={22} strokeWidth={1.8} />
      {short}
    </NavLink>
  )
}
