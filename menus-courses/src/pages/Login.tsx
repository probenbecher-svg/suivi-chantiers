import { useEffect, useState } from 'react'
import { supabase } from '../data/store'

export default function Login() {
  const [mode, setMode] = useState<'loading' | 'signin' | 'signup'>('loading')
  const [left, setLeft] = useState(2)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase!.rpc('accounts_count').then(({ data, error }) => {
      const n = !error && typeof data === 'number' ? data : 2
      setLeft(Math.max(0, 2 - n))
      setMode(n === 0 ? 'signup' : 'signin')
    })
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
      if (error) {
        setBusy(false)
        return setError(/already|registered/i.test(error.message) ? 'Ce compte existe déjà : connectez-vous.' : /complet|Database error/i.test(error.message) ? 'Le foyer a déjà ses 2 comptes.' : error.message)
      }
    }
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    if (error) setError(error.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect.' : error.message)
    setBusy(false)
  }

  return (
    <div className="login">
      <form onSubmit={submit}>
        <h1>Menus et courses</h1>
        <p style={{ margin: '0 0 8px', color: '#cfe3d5' }}>Les menus de la semaine et la liste de courses du foyer.</p>
        {mode === 'loading' ? <p>Chargement…</p> : <>
          {mode === 'signup' && <p style={{ margin: 0, background: 'rgba(255,255,255,.12)', padding: 12, borderRadius: 12, fontSize: 14 }}>
            Création d'un compte du foyer : {left} place{left > 1 ? 's' : ''} restante{left > 1 ? 's' : ''} (2 comptes au maximum, qui partagent les mêmes menus et listes).
          </p>}
          <label className="fld">E-mail<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="fld">Mot de passe<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {mode === 'signup' && <label className="fld">Confirmer le mot de passe<input type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required /></label>}
          {error && <p className="err">{error}</p>}
          <button className="btn p" disabled={busy}>{busy ? 'Patientez…' : mode === 'signup' ? 'Créer mon compte' : 'Se connecter'}</button>
          {left > 0 && <button type="button" className="alt" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(null) }}>
            {mode === 'signup' ? "J'ai déjà un compte" : 'Créer le compte de mon/ma conjoint(e)'}
          </button>}
        </>}
      </form>
    </div>
  )
}
