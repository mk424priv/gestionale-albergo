import { describe, expect, it } from 'vitest'
import type { Booking } from '../types'
import type { Struttura } from '../store/struttura'
import { defaultUnits } from '../data/units'
import { calcolaModuli, tutteLeNotifiche, urgenti } from './moduli'

const struttura: Struttura = {
  id: 's', nome: 'H', partitaIva: '12345678901', cin: 'IT000', moduli: { albergo: true, ristorante: false }, units: defaultUnits(),
}
const bk = (o: Partial<Booking>): Booking => ({
  id: 'b1', unitId: 'cam-1', guestName: 'Rossi', checkIn: '2026-12-01', checkOut: '2026-12-03', status: 'confermata', prezzo: 100, incassato: 100, ...o,
})
const run = (bookings: Booking[], s = struttura) =>
  calcolaModuli({ bookings, struttura: s, today: '2026-12-01', tabellePronte: true })

describe('moduli', () => {
  it('elenca tutti i moduli, anche quelli in arrivo', () => {
    const m = run([])
    expect(m).toHaveLength(13)
    expect(m.find((x) => x.id === 'imposta')?.stato).toBe('in_arrivo')
    expect(m.find((x) => x.id === 'ristorante')?.stato).toBe('spento')
  })
  it('assegna le notifiche al modulo giusto', () => {
    const m = run([bk({}), bk({ id: 'b2', unitId: 'cam-2', guestName: 'Neri', checkIn: '2026-11-28', checkOut: '2026-12-01', incassato: 40, alloggiati: { modo: 'file', inviatoIl: 'x' } })])
    const di = (id: string) => m.find((x) => x.id === id)!.notifiche.map((n) => n.id)
    expect(di('questura')).toContain('schedine-oggi')
    expect(di('incassi')).toContain('saldi')
    expect(di('pulizie')).toEqual(['pulizie-oggi'])
    expect(di('camere')).toEqual(['arrivi-oggi', 'partenze-oggi'])
  })
  it('ordina il feed dalla notifica più urgente', () => {
    const ns = tutteLeNotifiche(run([bk({ checkIn: '2026-11-30', checkOut: '2026-12-02' })]))
    expect(ns[0].tono).toBe('critico')
    expect(urgenti(ns)).toBeGreaterThan(0)
  })
  it('conta le camere occupate stanotte', () => {
    const m = run([bk({}), bk({ id: 'b2', unitId: 'cam-2' })])
    expect(m.find((x) => x.id === 'camere')?.valore).toBe(`2/${struttura.units.length}`)
  })
})
