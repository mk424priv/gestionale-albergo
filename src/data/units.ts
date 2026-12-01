// Modello delle unità (camere e appartamenti) di una struttura.
// Le unità non sono più fisse nel codice: ogni struttura le configura
// nelle Impostazioni. Qui restano il tipo e l'elenco di partenza.

export type UnitType = 'camera' | 'appartamento'

export interface Unit {
  id: string
  label: string
  type: UnitType
  /** Posti letto: servono per occupazione, ISTAT e imposta di soggiorno. */
  postiLetto: number
  /** Piano dell'edificio: 0 = piano terra. Serve per la mappa del centro di controllo. */
  piano?: number
}

/** Configurazione iniziale: 14 camere + 3 appartamenti. */
export function defaultUnits(): Unit[] {
  const camere: Unit[] = Array.from({ length: 14 }, (_, i) => ({
    id: `cam-${i + 1}`,
    label: `Camera ${i + 1}`,
    type: 'camera',
    postiLetto: 2,
    piano: i < 7 ? 1 : 2,
  }))
  const appartamenti: Unit[] = ['A', 'B', 'C'].map((x) => ({
    id: `app-${x}`,
    label: `Appartamento ${x}`,
    type: 'appartamento',
    postiLetto: 4,
    piano: 0,
  }))
  return [...camere, ...appartamenti]
}

export function camereOf(units: Unit[]): Unit[] {
  return units.filter((u) => u.type === 'camera')
}

export function appartamentiOf(units: Unit[]): Unit[] {
  return units.filter((u) => u.type === 'appartamento')
}

/**
 * Piano di un'unità. Le unità salvate prima che esistessero i piani non ce
 * l'hanno: le camere si dividono a metà tra primo e secondo piano, gli
 * appartamenti vanno al piano terra.
 */
export function pianoDi(u: Unit, units: Unit[]): number {
  if (u.piano != null) return u.piano
  if (u.type === 'appartamento') return 0
  const camere = camereOf(units)
  return camere.indexOf(u) < Math.ceil(camere.length / 2) ? 1 : 2
}

export interface Piano {
  piano: number
  units: Unit[]
}

/** Unità raggruppate per piano, dal più alto al piano terra (come l'edificio). */
export function perPiano(units: Unit[]): Piano[] {
  const m = new Map<number, Unit[]>()
  for (const u of units) {
    const p = pianoDi(u, units)
    m.set(p, [...(m.get(p) ?? []), u])
  }
  return [...m.entries()].sort((a, b) => b[0] - a[0]).map(([piano, units]) => ({ piano, units }))
}

export function nomePiano(p: number): string {
  if (p === 0) return 'Piano terra'
  if (p < 0) return `Seminterrato ${-p}`
  return `${p}° piano`
}
