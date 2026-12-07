import { useState } from 'react'
import { supabase } from '../data/backend'
import { Button, Field, Input } from '../components/ui'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    if (error) setError(error.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect.' : error.message)
    setBusy(false)
  }

  return (
    <div className="min-h-dvh grid place-items-center p-6 bg-white">
      <form onSubmit={submit} className="w-full max-w-sm">
        <img src="/logo.png" alt="Strukktura" className="w-20 mx-auto" />
        <h1 className="text-center font-semibold tracking-[0.25em] mt-4">STRUKKTURA</h1>
        <p className="text-center text-sm text-muted mb-8">Suivi de chantiers</p>
        <div className="space-y-4">
          <Field label="E-mail"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Field label="Mot de passe"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
          {error && <p className="text-sm text-bad">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
        </div>
      </form>
    </div>
  )
}
