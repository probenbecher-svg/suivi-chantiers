import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { startSync, supabase } from './data/store'
import { WeekProvider } from './components/ui'
import Menus from './pages/Menus'
import Courses from './pages/Courses'
import Recettes from './pages/Recettes'
import Placard from './pages/Placard'
import Budget from './pages/Budget'
import Idees from './pages/Idees'
import Historique from './pages/Historique'
import Reglages from './pages/Reglages'
import Login from './pages/Login'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => { if (session) void startSync() }, [session])

  if (supabase && session === undefined) return <div className="login"><p>Chargement…</p></div>
  if (supabase && !session) return <Login />

  return (
    <WeekProvider>
      <Routes>
        <Route path="/" element={<Menus />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/recettes" element={<Recettes />} />
        <Route path="/placard" element={<Placard />} />
        <Route path="/budget" element={<Budget />} />
        <Route path="/idees" element={<Idees />} />
        <Route path="/historique" element={<Historique />} />
        <Route path="/reglages" element={<Reglages />} />
        <Route path="*" element={<Menus />} />
      </Routes>
    </WeekProvider>
  )
}
