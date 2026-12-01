import { describe, expect, it } from 'vitest'
import type { Booking } from '../types'
import type { Unit } from '../data/units'
import { intervallo, nottiNel, spostaPeriodo, statistiche } from './periodo'

const units: Unit[] = [
  { id: 'a', label: 'Camera 1', type: 'camera', postiLetto: 2 },
  { id: 'b', label: 'Camera 2', type: 'camera', postiLetto: 2 },
]
const b = (o: Partial<Booking>): Booking => ({
  id: 'x', unitId: 'a', guestName: 'T', checkIn: '2026-12-30', checkOut: '2027-01-03', status: 'confermata', ...o,
})

describe('periodo', () => {
  it('calcola gli intervalli', () => {
    expect(intervallo({ vista: 'mese', ref: '2026-12-15' })).toEqual({ da: '2026-12-01', a: '2027-01-01' })
    expect(intervallo({ vista: 'anno', ref: '2026-12-15' })).toEqual({ da: '2026-01-01', a: '2027-01-01' })
    expect(intervallo({ vista: 'giorno', ref: '2026-12-31' })).toEqual({ da: '2026-12-31', a: '2027-01-01' })
  })
  it('sposta il periodo', () => {
    expect(spostaPeriodo({ vista: 'mese', ref: '2026-12-15' }, 1).ref).toBe('2027-01-01')
    expect(spostaPeriodo({ vista: 'anno', ref: '2026-12-15' }, -1).ref).toBe('2025-01-01')
  })
  it('conta le notti dentro il periodo', () => {
    expect(nottiNel(b({}), '2026-12-01', '2027-01-01')).toBe(2)
    expect(nottiNel(b({}), '2027-01-01', '2027-02-01')).toBe(2)
    expect(nottiNel(b({}), '2026-11-01', '2026-12-01')).toBe(0)
  })
  it('divide fatturato e incassato tra i periodi', () => {
    const bk = [b({ prezzo: 400, incassato: 100 })]
    const dic = statistiche(bk, units, '2026-12-01', '2027-01-01')
    expect(dic.fatturato).toBe(200)
    expect(dic.incassato).toBe(50)
    expect(dic.daIncassare).toBe(150)
    expect(dic.notti).toBe(2)
    expect(dic.capacita).toBe(62)
    expect(dic.arrivi).toBe(1)
    expect(dic.prezzoMedio).toBe(100)
  })
  it('segnala le prenotazioni senza prezzo', () => {
    expect(statistiche([b({})], units, '2026-12-01', '2027-01-01').senzaPrezzo).toBe(1)
  })
})
