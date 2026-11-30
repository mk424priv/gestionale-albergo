import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nuovo, setNuovo] = useState(false)
  const [errore, setErrore] = useState('')
  const [info, setInfo] = useState('')
  const [attesa, setAttesa] = useState(false)

  async function invia(e: React.FormEvent) {
    e.preventDefault()
    setErrore('')
    setInfo('')
    if (password.length < 8) return setErrore('La password deve avere almeno 8 caratteri.')
    setAttesa(true)
    try {
      if (nuovo) {
        const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password })
        if (error) throw error
        if (!data.session) setInfo('Ti abbiamo scritto un’email: apri il link per confermare, poi accedi.')
      } else {
        const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err)
      setErrore(
        /invalid login/i.test(m)
          ? 'Email o password non corrette.'
          : /already registered/i.test(m)
            ? 'Esiste già un account con questa email: accedi.'
            : m,
      )
    } finally {
      setAttesa(false)
    }
  }

  return (
    <div className="min-h-full flex flex-col justify-center px-6 max-w-sm mx-auto">
      <div className="text-center mb-6">
        <p className="text-5xl">🏨</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-800">Gestionale</h1>
        <p className="text-slate-500 text-sm">{nuovo ? 'Crea il tuo account' : 'Accedi alla tua struttura'}</p>
      </div>

      <form onSubmit={invia} className="space-y-3">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-500 mb-1">Email</span>
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-500 mb-1">Password</span>
          <input className="input" type="password" autoComplete={nuovo ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {errore && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errore}</p>}
        {info && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">{info}</p>}
        <button disabled={attesa} className="w-full py-3 rounded-xl font-semibold text-white bg-teal-600 active:bg-teal-700 disabled:bg-slate-300">
          {nuovo ? 'Crea account' : 'Accedi'}
        </button>
      </form>

      <button onClick={() => { setNuovo(!nuovo); setErrore(''); setInfo('') }} className="mt-4 text-sm text-teal-600 font-medium">
        {nuovo ? 'Ho già un account' : 'Prima volta? Crea un account'}
      </button>
    </div>
  )
}
