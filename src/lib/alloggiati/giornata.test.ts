import { describe, expect, it } from 'vitest'
import { arriviAlloggiati, schedinePronte } from './giornata'
import { CODICE_ITALIA, type Ospite } from './types'
import type { Booking } from '../../types'

const ospite = (id: string, tipo: Ospite['tipo']): Ospite => ({
  id, tipo, cognome: 'Bianchi', nome: id, sesso: 'F', dataNascita: '1990-01-01',
  statoNascita: '100000216', cittadinanza: CODICE_ITALIA,
  documento: tipo === 'familiare' ? undefined : { tipo: 'PASOR', numero: 'P1', luogoRilascio: '100000216' },
})

const base = { unitId: 'cam-1', guestName: 'x', status: 'confermata' as const }

describe('arriviAlloggiati', () => {
  const bookings: Booking[] = [
    { ...base, id: 'a', checkIn: '2026-12-10', checkOut: '2026-12-13', ospiti: [ospite('f', 'familiare'), ospite('c', 'capo_famiglia')] },
    { ...base, id: 'b', checkIn: '2026-12-10', checkOut: '2026-12-11' },
    { ...base, id: 'c', checkIn: '2026-12-10', checkOut: '2027-02-10', ospiti: [ospite('s', 'ospite_singolo')] },
    { ...base, id: 'd', checkIn: '2026-12-10', checkOut: '2026-12-11', ospiti: [ospite('s', 'ospite_singolo')], alloggiati: { modo: 'file', inviatoIl: '2026-12-10T10:00:00Z' } },
    { ...base, id: 'e', checkIn: '2026-12-09', checkOut: '2026-12-11', ospiti: [ospite('s', 'ospite_singolo')] },
  ]

  it('classifica gli arrivi del giorno', () => {
    const r = arriviAlloggiati(bookings, '2026-12-10')
    expect(r.map((a) => [a.booking.id, a.stato])).toEqual([
      ['a', 'pronta'], ['b', 'senza_ospiti'], ['c', 'pronta'], ['d', 'inviata'],
    ])
  })

  it('mette il capo prima dei familiari e limita i giorni a 30', () => {
    const s = schedinePronte(arriviAlloggiati(bookings, '2026-12-10'))
    expect(s.map((x) => x.ospite.id)).toEqual(['c', 'f', 's'])
    expect(s.map((x) => x.giorni)).toEqual([3, 3, 30])
  })
})
