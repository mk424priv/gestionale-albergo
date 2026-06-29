// Le 17 unità della struttura: 14 camere + 3 appartamenti.
// Questo elenco è la fonte unica usata dal calendario prenotazioni (Fase 2).

export type UnitType = 'camera' | 'appartamento'

export interface Unit {
  id: string
  label: string
  type: UnitType
}

export const CAMERE: Unit[] = Array.from({ length: 14 }, (_, i) => ({
  id: `cam-${i + 1}`,
  label: `Camera ${i + 1}`,
  type: 'camera' as const,
}))

export const APPARTAMENTI: Unit[] = ['A', 'B', 'C'].map((x) => ({
  id: `app-${x}`,
  label: `Appartamento ${x}`,
  type: 'appartamento' as const,
}))

export const UNITS: Unit[] = [...CAMERE, ...APPARTAMENTI]

const UNIT_MAP: Record<string, Unit> = Object.fromEntries(
  UNITS.map((u) => [u.id, u]),
)

export function unitById(id: string): Unit | undefined {
  return UNIT_MAP[id]
}
