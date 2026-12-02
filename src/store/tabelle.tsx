import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Luogo, Tabelle, TipoDocumento } from '../lib/alloggiati/tabelle'

// Tabelle ufficiali Alloggiati Web salvate sul dispositivo.

const STORAGE_KEY = 'gestionale.tabelleAlloggiati.v1'

const EMPTY: Tabelle = { comuni: [], stati: [], documenti: [] }

function load(): Tabelle {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Tabelle) } : EMPTY
  } catch {
    return EMPTY
  }
}

interface TabelleContextValue {
  tabelle: Tabelle
  pronte: boolean
  setLuoghi: (comuni: Luogo[], stati: Luogo[]) => void
  setDocumenti: (documenti: TipoDocumento[]) => void
  nomeLuogo: (codice?: string) => string | undefined
  nomeDocumento: (codice?: string) => string | undefined
}

const TabelleContext = createContext<TabelleContextValue | null>(null)

export function TabelleProvider({ children }: { children: ReactNode }) {
  const [tabelle, setTabelle] = useState<Tabelle>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tabelle))
    } catch {
      // spazio esaurito: le tabelle restano in memoria per questa sessione
    }
  }, [tabelle])

  const value = useMemo<TabelleContextValue>(() => {
    const luoghi = new Map<string, Luogo>()
    for (const l of tabelle.comuni) luoghi.set(l.codice, l)
    for (const l of tabelle.stati) luoghi.set(l.codice, l)
    const docs = new Map(tabelle.documenti.map((d) => [d.codice, d]))
    const now = () => new Date().toISOString()
    return {
      tabelle,
      pronte:
        tabelle.comuni.length > 0 && tabelle.stati.length > 0 && tabelle.documenti.length > 0,
      setLuoghi: (comuni, stati) =>
        setTabelle((t) => ({ ...t, comuni, stati, aggiornateIl: now() })),
      setDocumenti: (documenti) =>
        setTabelle((t) => ({ ...t, documenti, aggiornateIl: now() })),
      nomeLuogo: (c) => {
        if (!c) return undefined
        const l = luoghi.get(c)
        return l ? (l.provincia ? `${l.descrizione} (${l.provincia})` : l.descrizione) : c
      },
      nomeDocumento: (c) => (c ? (docs.get(c)?.descrizione ?? c) : undefined),
    }
  }, [tabelle])

  return <TabelleContext.Provider value={value}>{children}</TabelleContext.Provider>
}

export function useTabelle(): TabelleContextValue {
  const ctx = useContext(TabelleContext)
  if (!ctx) throw new Error('useTabelle deve stare dentro <TabelleProvider>')
  return ctx
}
