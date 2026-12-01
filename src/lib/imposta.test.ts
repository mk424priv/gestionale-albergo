import { describe, expect, it } from 'vitest'
import type { Booking } from '../types'
import { calcolaImposta, csvImposta, type ConfigImposta } from './imposta'

const cfg: ConfigImposta = { attiva: true, tariffa: 2, maxNotti: 5, etaEsenzione: 14 }
const ospite = (id: string, dataNascita: string) => ({ id, tipo: '16' as never, cognome: 'R', nome: id, sesso: 'M' as const, dataNascita, statoNascita: '100000100', cittadinanza: '100000100' })
const bk = (o: Partial<Booking>): Booking => ({ id: 'b', unitId: 'u', guestName: 'Rossi', checkIn: '2026-12-01', checkOut: '2026-12-04', status: 'confermata', ...o })

describe('imposta di soggiorno', () => {
  it('conta persone per notti, esclusi i minori esenti', () => {
    const r = calcolaImposta([bk({ ospiti: [ospite('a', '1980-01-01'), ospite('b', '2018-06-01')] })], cfg, '2026-12-01', '2027-01-01')
    expect(r.righe[0]).toMatchObject({ notti: 3, persone: 2, esenti: 1, importo: 6, stimata: false })
    expect(r.totale).toBe(6)
  })
  it('si ferma al numero massimo di notti', () => {
    const r = calcolaImposta([bk({ checkOut: '2026-12-11', ospiti: [ospite('a', '1980-01-01')] })], cfg, '2026-12-01', '2027-01-01')
    expect(r.righe[0].notti).toBe(5)
  })
  it('divide il soggiorno tra i mesi e stima senza ospiti', () => {
    const r = calcolaImposta([bk({ checkIn: '2026-11-29', checkOut: '2026-12-02' })], cfg, '2026-12-01', '2027-01-01')
    expect(r.righe[0]).toMatchObject({ notti: 1, persone: 1, stimata: true, importo: 2 })
  })
  it('ignora le opzioni e prepara il CSV', () => {
    const r = calcolaImposta([bk({ status: 'opzione' }), bk({ id: 'c', guestName: 'Neri; Bianchi' })], cfg, '2026-12-01', '2027-01-01')
    expect(r.righe).toHaveLength(1)
    expect(csvImposta(r.righe, cfg).split('\n')[1]).toBe('"Neri; Bianchi";2026-12-01;2026-12-04;3;1;0;2,00;6,00;Ospiti da registrare')
  })
})
