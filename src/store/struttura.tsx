import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { defaultUnits, type Unit } from '../data/units'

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
  /** Regole dell'imposta di soggiorno del Comune. */
  imposta?: ConfigImposta
  /** Tariffe stagionali per il prezzo suggerito. */
  tariffe?: Tariffe
  /** Pulizie: unitId → data dell'ultima volta che la camera è stata segnata pronta. */
  pulite?: Record<string, string>
  /** Consensi degli ospiti: chiave della scheda → consenso marketing e data dell'informativa. */
  consensi?: Record<string, { marketing: boolean; informativaIl?: string }>
}

import type { ConfigImposta } from '../lib/imposta'
import type { Tariffe } from '../lib/gestione'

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
  const [struttura, setStruttura] = useState<Struttura>(load)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(struttura))
  }, [struttura])

  const value = useMemo<StrutturaContextValue>(() => {
    const map = new Map(struttura.units.map((u) => [u.id, u]))
    return {
      struttura,
      update: (patch) => setStruttura((prev) => ({ ...prev, ...patch })),
      unitById: (id) => map.get(id),
    }
  }, [struttura])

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
