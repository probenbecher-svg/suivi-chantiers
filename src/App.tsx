import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './data/backend'
import { DataProvider } from './data/DataContext'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import ProjectNew from './pages/ProjectNew'
import ProjectDetail from './pages/ProjectDetail'
import SettingsPage from './pages/Settings'
import ImportQuotes from './pages/ImportQuotes'
import Login from './pages/Login'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (supabase && session === undefined) return <div className="min-h-dvh grid place-items-center"><img src="/logo.png" alt="" className="w-16 animate-pulse" /></div>
  if (supabase && !session) return <Login />

  return (
    <DataProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/chantiers" element={<Projects />} />
          <Route path="/chantiers/nouveau" element={<ProjectNew />} />
          <Route path="/chantiers/:id" element={<ProjectDetail />} />
          <Route path="/import" element={<ImportQuotes />} />
          <Route path="/reglages" element={<SettingsPage />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </Layout>
    </DataProvider>
  )
}
