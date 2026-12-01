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
    cell: 'bg-superficie border-sabbia',
    pill: 'bg-(--h-ede6da) text-(--h-5b5040)',
    dot: 'bg-(--h-cbbfae)',
  },
  occupata: {
    label: 'Occupata',
    cell: 'bg-(--h-f4f7fb) border-(--h-c9d7ea)',
    pill: 'bg-(--h-dce6f3) text-marca',
    dot: 'bg-notte-700',
  },
  arrivo: {
    label: 'Arrivo',
    cell: 'bg-(--h-f3faf5) border-(--h-bfe3cc)',
    pill: 'bg-(--h-d8efe0) text-(--h-1e6b43)',
    dot: 'bg-(--h-2f9e62)',
  },
  partenza: {
    label: 'Partenza',
    cell: 'bg-(--h-fff8ec) border-(--h-f2d7a6)',
    pill: 'bg-(--h-fbe7c6) text-(--h-8a4b07)',
    dot: 'bg-ambra',
  },
  cambio: {
    label: 'Cambio',
    cell: 'bg-(--h-f9f5fc) border-(--h-dccdec)',
    pill: 'bg-(--h-ebe1f5) text-(--h-5b3a86)',
    dot: 'bg-(--h-7c5bb0)',
  },
}
