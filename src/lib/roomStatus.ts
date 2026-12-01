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
  { label: string; cell: string; pill: string; dot: string }
> = {
  libera: {
    label: 'Libera',
    cell: 'bg-white border-sabbia',
    pill: 'bg-[#ede6da] text-[#5b5040]',
    dot: 'bg-[#cbbfae]',
  },
  occupata: {
    label: 'Occupata',
    cell: 'bg-[#f4f7fb] border-[#c9d7ea]',
    pill: 'bg-[#dce6f3] text-notte-700',
    dot: 'bg-notte-700',
  },
  arrivo: {
    label: 'Arrivo',
    cell: 'bg-[#f3faf5] border-[#bfe3cc]',
    pill: 'bg-[#d8efe0] text-[#1e6b43]',
    dot: 'bg-[#2f9e62]',
  },
  partenza: {
    label: 'Partenza',
    cell: 'bg-[#fff8ec] border-[#f2d7a6]',
    pill: 'bg-[#fbe7c6] text-[#8a4b07]',
    dot: 'bg-ambra',
  },
  cambio: {
    label: 'Cambio',
    cell: 'bg-[#f9f5fc] border-[#dccdec]',
    pill: 'bg-[#ebe1f5] text-[#5b3a86]',
    dot: 'bg-[#7c5bb0]',
  },
}
