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
}

/** Configurazione iniziale: 14 camere + 3 appartamenti. */
export function defaultUnits(): Unit[] {
  const camere: Unit[] = Array.from({ length: 14 }, (_, i) => ({
    id: `cam-${i + 1}`,
    label: `Camera ${i + 1}`,
    type: 'camera',
    postiLetto: 2,
  }))
  const appartamenti: Unit[] = ['A', 'B', 'C'].map((x) => ({
    id: `app-${x}`,
    label: `Appartamento ${x}`,
    type: 'appartamento',
    postiLetto: 4,
  }))
  return [...camere, ...appartamenti]
}

export function camereOf(units: Unit[]): Unit[] {
  return units.filter((u) => u.type === 'camera')
}

export function appartamentiOf(units: Unit[]): Unit[] {
  return units.filter((u) => u.type === 'appartamento')
}
