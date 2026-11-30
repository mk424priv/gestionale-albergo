import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { defaultUnits, type Unit } from '../data/units'
import { supabase } from '../lib/supabase'
import { caricaStruttura, salvaStruttura } from '../lib/remote'
import { useAuth } from './auth'

// Dati di una struttura cliente. Il gestionale è pensato per essere venduto
// ad altre strutture: tutto ciò che è specifico di un albergo sta qui, non nel
// codice. Per ora una sola struttura salvata sul dispositivo; con il server
// ogni record porterà l'id della struttura.

export interface Moduli {
  albergo: boolean
  ristorante: boolean
}

export interface Struttura {
  id: string
  nome: string
  ragioneSociale?: string
  partitaIva?: string
  indirizzo?: string
  comune?: string
  provincia?: string // sigla, es. 'RM'
  regione?: string
  /** Codice identificativo nazionale (art. 13-ter DL 145/2023). */
  cin?: string
  moduli: Moduli
  units: Unit[]
}

const STORAGE_KEY = 'gestionale.struttura.v1'

function defaultStruttura(): Struttura {
  return {
    id: 'str_default',
    nome: 'La mia struttura',
    moduli: { albergo: true, ristorante: true },
    units: defaultUnits(),
  }
}

function load(): Struttura {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultStruttura()
    const parsed = JSON.parse(raw) as Partial<Struttura>
    // Unisce con i default così i campi aggiunti in versioni successive
    // non restano indefiniti.
    const base = defaultStruttura()
    return {
      ...base,
      ...parsed,
      moduli: { ...base.moduli, ...parsed.moduli },
      units: parsed.units?.length ? parsed.units : base.units,
    }
  } catch {
    return defaultStruttura()
  }
}

interface StrutturaContextValue {
  struttura: Struttura
  update: (patch: Partial<Omit<Struttura, 'id'>>) => void
  unitById: (id: string) => Unit | undefined
}

const StrutturaContext = createContext<StrutturaContextValue | null>(null)

export function StrutturaProvider({ children }: { children: ReactNode }) {
  const { modo, strutturaId } = useAuth()
  const remoto = modo === 'server'
  const [struttura, setStruttura] = useState<Struttura>(() => (remoto ? defaultStruttura() : load()))
  const [pronta, setPronta] = useState(!remoto)
  const [erroreServer, setErroreServer] = useState<string>()

  useEffect(() => {
    if (!remoto || !supabase || !strutturaId) return
    caricaStruttura(supabase, strutturaId)
      .then((s) => (setStruttura(s), setPronta(true)))
      .catch((e) => setErroreServer(e instanceof Error ? e.message : String(e)))
  }, [remoto, strutturaId])

  useEffect(() => {
    if (!remoto) localStorage.setItem(STORAGE_KEY, JSON.stringify(struttura))
  }, [remoto, struttura])

  const value = useMemo<StrutturaContextValue>(() => {
    const map = new Map(struttura.units.map((u) => [u.id, u]))
    return {
      struttura,
      update: (patch) => {
        const next = { ...struttura, ...patch }
        setStruttura(next)
        if (remoto && supabase) {
          salvaStruttura(supabase, next).catch((e) =>
            setErroreServer(e instanceof Error ? e.message : String(e)),
          )
        }
      },
      unitById: (id) => map.get(id),
    }
  }, [struttura, remoto])

  if (erroreServer) {
    return <p className="p-6 text-center text-red-600">Errore del server: {erroreServer}</p>
  }
  if (!pronta) return <p className="p-6 text-center text-slate-400">Carico la struttura…</p>

  return (
    <StrutturaContext.Provider value={value}>
      {children}
    </StrutturaContext.Provider>
  )
}

export function useStruttura(): StrutturaContextValue {
  const ctx = useContext(StrutturaContext)
  if (!ctx) throw new Error('useStruttura deve stare dentro <StrutturaProvider>')
  return ctx
}
