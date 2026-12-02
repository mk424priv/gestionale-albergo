import { describe, expect, it } from 'vitest'
import type { Booking } from '../types'
import { defaultUnits } from '../data/units'
import { anagrafica, movimentoIstat, prezzoSuggerito, prossimoNumero, scorporo, sposta, statoPulizie, TARIFFE_PREDEFINITE, type Tariffe } from './gestione'

const bk = (o: Partial<Booking>): Booking => ({ id: 'b1', unitId: 'cam-1', guestName: 'Rossi', checkIn: '2026-12-01', checkOut: '2026-12-03', status: 'confermata', ...o })
const units = defaultUnits()

describe('planning', () => {
  it('sposta se c’è posto, rifiuta se occupato', () => {
    const bs = [bk({}), bk({ id: 'b2', unitId: 'cam-2', checkIn: '2026-12-02', checkOut: '2026-12-05' })]
    expect(sposta(bs, 'b1', 'cam-1', 2)).toEqual({ patch: { unitId: 'cam-1', checkIn: '2026-12-03', checkOut: '2026-12-05' } })
    expect(sposta(bs, 'b1', 'cam-2', 0)).toHaveProperty('errore')
    expect(sposta(bs, 'b1', 'cam-2', -2)).toHaveProperty('patch')
  })
})

describe('pulizie', () => {
  it('camera da pulire dopo la partenza, pronta dopo la spunta, prima chi ha un arrivo', () => {
    const bs = [bk({ unitId: 'cam-1', checkIn: '2026-11-28', checkOut: '2026-12-01' }), bk({ id: 'b2', unitId: 'cam-2', checkIn: '2026-11-29', checkOut: '2026-12-01' }), bk({ id: 'b3', unitId: 'cam-2', checkIn: '2026-12-01', checkOut: '2026-12-02' })]
    const s = statoPulizie(units, bs, {}, '2026-12-01')
    expect(s[0].unit.id).toBe('cam-2')
    expect(s.filter((c) => c.stato === 'da_pulire').map((c) => c.unit.id)).toEqual(['cam-2', 'cam-1'])
    const dopo = statoPulizie(units, bs, { 'cam-1': '2026-12-01' }, '2026-12-01')
    expect(dopo.find((c) => c.unit.id === 'cam-1')?.stato).toBe('pronta')
  })
})

describe('tariffe', () => {
  const t: Tariffe = { ...TARIFFE_PREDEFINITE, stagioni: [{ id: 's', nome: 'Natale', da: '12-20', a: '01-06', camera: 150, appartamento: 200 }] }
  it('usa la stagione anche a cavallo d’anno e ritocca il prezzo', () => {
    expect(prezzoSuggerito(t, 'camera', '2026-12-02', 0.5).prezzo).toBe(80)
    expect(prezzoSuggerito(t, 'camera', '2027-01-03', 0.5).prezzo).toBe(150)
    expect(prezzoSuggerito(t, 'camera', '2026-12-04', 0.9).prezzo).toBe(100) // venerdì e quasi pieno
    expect(prezzoSuggerito(t, 'camera', '2026-12-02', 0.1).prezzo).toBe(72)
  })
})

describe('ricevute', () => {
  it('numera per anno e scorpora l’IVA al 10%', () => {
    const bs = [bk({ ricevuta: { numero: 4, anno: 2026, data: '2026-11-30', totale: 110 } }), bk({ id: 'x', ricevuta: { numero: 9, anno: 2025, data: '2025-12-01', totale: 1 } })]
    expect(prossimoNumero(bs, 2026)).toBe(5)
    expect(prossimoNumero(bs, 2027)).toBe(1)
    expect(scorporo(110)).toEqual({ imponibile: 100, iva: 10 })
  })
})

describe('istat e ospiti', () => {
  const o = (nome: string, cittadinanza: string) => ({ id: nome, tipo: '16' as never, cognome: 'X', nome, sesso: 'M' as const, dataNascita: '1990-01-01', statoNascita: cittadinanza, cittadinanza })
  it('conta arrivi e presenze per provenienza', () => {
    const r = movimentoIstat([bk({ ospiti: [o('a', '100000100'), o('b', '100000216')] })], '2026-12-01', '2026-12-04')
    expect(r[0]).toMatchObject({ arriviItaliani: 1, arriviStranieri: 1, presenzeItaliani: 1, presenzeStranieri: 1, camereOccupate: 1 })
    expect(r[2]).toMatchObject({ partenze: 2, presenzeItaliani: 0 })
  })
  it('riunisce i soggiorni della stessa persona', () => {
    const a = anagrafica([bk({ guestName: 'Mario Rossi', prezzo: 100 }), bk({ id: 'b2', guestName: ' mario  rossi', checkIn: '2026-12-10', checkOut: '2026-12-11', prezzo: 50 })])
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ notti: 3, speso: 150, ultimo: '2026-12-10' })
  })
})
