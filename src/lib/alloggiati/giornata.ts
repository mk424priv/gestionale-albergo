import type { Booking } from '../../types'
import { nights } from '../dates'
import { MAX_GIORNI, ordinaPerCapo, validaGruppo, validaOspite, type SchedinaInput } from './tracciato'

export type StatoSchedine = 'inviata' | 'pronta' | 'incompleta' | 'senza_ospiti'

export interface ArrivoAlloggiati {
  booking: Booking
  stato: StatoSchedine
  problemi: string[]
}

export const STATO_SCHEDINE_LABEL: Record<StatoSchedine, string> = {
  inviata: 'Inviata',
  pronta: 'Pronta da inviare',
  incompleta: 'Dati incompleti',
  senza_ospiti: 'Ospiti da registrare',
}

export function statoArrivo(b: Booking): ArrivoAlloggiati {
  if (b.alloggiati) return { booking: b, stato: 'inviata', problemi: [] }
  const ospiti = b.ospiti ?? []
  if (ospiti.length === 0) return { booking: b, stato: 'senza_ospiti', problemi: [] }
  const problemi = [
    ...validaGruppo(ospiti),
    ...ospiti.flatMap((o) =>
      validaOspite(o).map((e) => `${o.cognome || o.nome || 'Ospite'}: ${e.toLowerCase()}`),
    ),
  ]
  return { booking: b, stato: problemi.length ? 'incompleta' : 'pronta', problemi }
}

/** Arrivi del giorno con lo stato delle schedine. */
export function arriviAlloggiati(bookings: Booking[], day: string): ArrivoAlloggiati[] {
  return bookings.filter((b) => b.checkIn === day).map(statoArrivo)
}

/** Schedine pronte per il file, nell'ordine richiesto (capo prima dei suoi). */
export function schedinePronte(arrivi: ArrivoAlloggiati[]): SchedinaInput[] {
  return arrivi
    .filter((a) => a.stato === 'pronta')
    .flatMap(({ booking: b }) => {
      const giorni = Math.min(Math.max(nights(b.checkIn, b.checkOut), 1), MAX_GIORNI)
      return ordinaPerCapo(b.ospiti ?? []).map((ospite) => ({ ospite, dataArrivo: b.checkIn, giorni }))
    })
}

/** Numero di prenotazioni arrivate in un giorno e non ancora comunicate. */
export function daComunicare(bookings: Booking[], day: string): number {
  return bookings.filter((b) => b.checkIn === day && !b.alloggiati).length
}
