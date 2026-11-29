import type { Booking } from '../types'

/**
 * Stato di un'unità in un dato giorno, come appare sulla mappa della dashboard.
 * - libera: nessun ospite quella notte e nessuna partenza
 * - occupata: ospite presente, arrivato nei giorni precedenti
 * - arrivo: ospite in arrivo quel giorno, unità libera prima
 * - partenza: ospite in partenza quel giorno, nessun nuovo arrivo
 * - cambio: partenza e nuovo arrivo nello stesso giorno
 */
export type RoomStatus = 'libera' | 'occupata' | 'arrivo' | 'partenza' | 'cambio'

export interface RoomDay {
  status: RoomStatus
  /** Prenotazione che occupa la notte del giorno (se c'è). */
  current?: Booking
  /** Prenotazione che lascia l'unità quel giorno (se c'è). */
  leaving?: Booking
}

export function roomDay(bookings: Booking[], unitId: string, day: string): RoomDay {
  const own = bookings.filter((b) => b.unitId === unitId)
  const current = own.find((b) => b.checkIn <= day && day < b.checkOut)
  const leaving = own.find((b) => b.checkOut === day)

  let status: RoomStatus
  if (current && leaving) status = 'cambio'
  else if (current) status = current.checkIn === day ? 'arrivo' : 'occupata'
  else if (leaving) status = 'partenza'
  else status = 'libera'

  return { status, current, leaving }
}

export const ROOM_STATUS_META: Record<
  RoomStatus,
  { label: string; cell: string; dot: string }
> = {
  libera: {
    label: 'Libera',
    cell: 'bg-white border-slate-200 text-slate-500',
    dot: 'bg-slate-300',
  },
  occupata: {
    label: 'Occupata',
    cell: 'bg-rose-50 border-rose-200 text-rose-700',
    dot: 'bg-rose-500',
  },
  arrivo: {
    label: 'In arrivo',
    cell: 'bg-emerald-50 border-emerald-300 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  partenza: {
    label: 'In partenza',
    cell: 'bg-amber-50 border-amber-300 text-amber-700',
    dot: 'bg-amber-500',
  },
  cambio: {
    label: 'Cambio',
    cell: 'bg-violet-50 border-violet-300 text-violet-700',
    dot: 'bg-violet-500',
  },
}
