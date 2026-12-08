import { useEffect, useState } from 'react'
import { supabase } from '../data/backend'
import { Button, Field, Input } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState<'loading' | 'signin' | 'signup'>('loading')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase!.rpc('has_account').then(({ data, error }) => setMode(!error && data === false ? 'signup' : 'signin'))
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (mode === 'signup') {
      if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.')
      if (password !== password2) return setError('Les deux mots de passe ne correspondent pas.')
    }
    setBusy(true)
    if (mode === 'signup') {
      const { error } = await supabase!.auth.signUp({ email, password })
      if (error) { setBusy(false); return setError(/already|fermées|Database error/i.test(error.message) ? 'Un compte existe déjà : connectez-vous.' : error.message) }
    }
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
        {mode === 'loading' ? <p className="text-center text-muted text-sm">Chargement…</p> : (
          <div className="space-y-4">
            {mode === 'signup' && (
              <div className="rounded-xl bg-neutral-50 p-3 text-sm">
                <b>Premier lancement</b> : créez votre compte. Ce sera le seul compte autorisé sur l’application.
              </div>
            )}
            <Field label="E-mail"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            <Field label="Mot de passe"><Input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
            {mode === 'signup' && <Field label="Confirmer le mot de passe"><Input type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required /></Field>}
            {error && <p className="text-sm text-bad">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Patientez…' : mode === 'signup' ? 'Créer mon compte' : 'Se connecter'}</Button>
            <button type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(null) }} className="w-full text-xs text-muted underline underline-offset-4">
              {mode === 'signup' ? 'J’ai déjà un compte' : 'Premier lancement ? Créer le compte'}
            </button>
          </div>
        )}
      </form>
    </div>
  )
}
