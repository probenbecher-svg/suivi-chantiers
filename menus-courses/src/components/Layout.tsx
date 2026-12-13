import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { CalendarDays, ShoppingBasket, BookOpen, Archive, Wallet, Settings as Gear } from 'lucide-react'
import { useStore } from '../data/store'
import { DataLists, Toaster } from './ui'

const SYNC: Record<string, [string, boolean]> = {
  demo: ['Démo', true],
  loading: ['Connexion…', true],
  ok: ['Synchro', false],
  pending: ['Envoi…', false],
  offline: ['Hors ligne', true],
}

const TITLE: Record<string, string> = {
  demo: 'Mode démo : données sur cet appareil uniquement',
  loading: 'Connexion en cours',
  ok: 'Synchronisé avec le foyer',
  pending: 'Envoi des modifications',
  offline: 'Hors connexion : les modifications sont gardées sur le téléphone et seront envoyées au retour du réseau',
}

export default function Layout({ children, head }: { children: ReactNode; head?: ReactNode }) {
  const { db, status } = useStore()
  const open = Object.values(db.items).filter((i) => !i.done).length
  const [txt, warn] = SYNC[status]
  return (
    <div className="app">
      <header className="top">
        <div className="wrap">
          <div className="row1">
            <h1><Link to="/">Menus et courses</Link></h1>
            <span className={'sync' + (warn ? ' warn' : '')} title={TITLE[status]}><i />{txt}</span>
            <Link to="/reglages" className="hbtn" aria-label="Réglages"><Gear size={20} /></Link>
          </div>
          {head}
        </div>
      </header>
      <main className="wrap">{children}</main>
      <nav className="tabs" aria-label="Navigation">
        <NavLink to="/" end><CalendarDays size={22} />Menus</NavLink>
        <NavLink to="/courses"><ShoppingBasket size={22} /><span>Courses{open > 0 && <span className="bd">{open}</span>}</span></NavLink>
        <NavLink to="/recettes"><BookOpen size={22} />Recettes</NavLink>
        <NavLink to="/placard"><Archive size={22} />Placard</NavLink>
        <NavLink to="/budget"><Wallet size={22} />Budget</NavLink>
      </nav>
      <DataLists db={db} />
      <Toaster />
    </div>
  )
}
