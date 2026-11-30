import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { defaultUnits } from '../data/units'
import { salvaUnita } from '../lib/remote'

// Accesso e struttura corrente. Senza server configurato l'app lavora in
// "modalità locale": nessun login, dati sul dispositivo.

type Stato = 'carico' | 'login' | 'pronto' | 'errore'

interface AuthContextValue {
  modo: 'locale' | 'server'
  stato: Stato
  email?: string
  strutturaId?: string
  errore?: string
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Struttura dell'utente; alla prima volta ne crea una con le 14 camere e 3 appartamenti. */
async function risolviStruttura(): Promise<string> {
  const db = supabase!
  const { data, error } = await db.from('membri').select('struttura_id').limit(1)
  if (error) throw new Error(error.message)
  if (data?.length) return data[0].struttura_id as string

  const { data: id, error: e2 } = await db.rpc('crea_struttura', { nome: 'La mia struttura' })
  if (e2) throw new Error(e2.message)
  await salvaUnita(db, id as string, defaultUnits())
  return id as string
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [strutturaId, setStrutturaId] = useState<string>()
  const [errore, setErrore] = useState<string>()

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_ev, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!supabase || !userId) {
      setStrutturaId(undefined)
      return
    }
    let attivo = true
    risolviStruttura()
      .then((id) => attivo && (setErrore(undefined), setStrutturaId(id)))
      .catch((e) => attivo && setErrore(e instanceof Error ? e.message : String(e)))
    return () => {
      attivo = false
    }
  }, [userId])

  const value = useMemo<AuthContextValue>(() => {
    if (!supabase) {
      return { modo: 'locale', stato: 'pronto', signOut: async () => {} }
    }
    const stato: Stato =
      session === undefined ? 'carico' : !session ? 'login' : errore ? 'errore' : strutturaId ? 'pronto' : 'carico'
    return {
      modo: 'server',
      stato,
      email: session?.user.email ?? undefined,
      strutturaId,
      errore,
      signOut: async () => {
        await supabase!.auth.signOut()
      },
    }
  }, [session, strutturaId, errore])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve stare dentro <AuthProvider>')
  return ctx
}
