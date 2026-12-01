import { describe, expect, it } from 'vitest'
import type { Booking } from '../types'
import type { Struttura } from '../store/struttura'
import { defaultUnits } from '../data/units'
import { calcolaAvvisi } from './avvisi'

const struttura: Struttura = {
  id: 's', nome: 'H', partitaIva: '12345678901', cin: 'IT000', moduli: { albergo: true, ristorante: true }, units: defaultUnits(),
}
const bk = (o: Partial<Booking>): Booking => ({
  id: 'b1', unitId: 'cam-1', guestName: 'Rossi', checkIn: '2026-12-01', checkOut: '2026-12-03', status: 'confermata', prezzo: 100, incassato: 100, ...o,
})
const run = (bookings: Booking[], s = struttura, tabellePronte = true) =>
  calcolaAvvisi({ bookings, struttura: s, today: '2026-12-01', tabellePronte })

describe('avvisi', () => {
  it('senza nulla da fare mostra "tutto in regola"', () => {
    expect(run([]).map((a) => a.id)).toEqual(['ok'])
  })
  it('segnala schedine in ritardo come critico, prima di tutto', () => {
    const a = run([bk({ checkIn: '2026-11-30', checkOut: '2026-12-02' }), bk({ id: 'b2', unitId: 'cam-2' })])
    expect(a[0].id).toBe('schedine-ieri')
    expect(a[0].tono).toBe('critico')
    expect(a.map((x) => x.id)).toContain('senza-ospiti')
  })
  it('segnala il saldo delle partenze di oggi', () => {
    const a = run([bk({ checkIn: '2026-11-29', checkOut: '2026-12-01', incassato: 20, alloggiati: { modo: 'file', inviatoIl: 'x' } })])
    expect(a.map((x) => x.id)).toContain('saldi')
  })
  it('segnala dati della struttura mancanti e tabelle', () => {
    const a = run([], { ...struttura, partitaIva: undefined, cin: undefined }, false)
    expect(a.map((x) => x.id).sort()).toEqual(['cin', 'piva', 'tabelle'])
  })
})
