import { describe, expect, it } from 'vitest'
import { roomDay } from './roomStatus'
import type { Booking } from '../types'

const b = (id: string, unitId: string, checkIn: string, checkOut: string): Booking => ({
  id, unitId, guestName: id, checkIn, checkOut, status: 'confermata',
})

describe('roomDay', () => {
  const day = '2026-12-10'

  it('libera senza prenotazioni', () => {
    expect(roomDay([], 'cam-1', day).status).toBe('libera')
  })

  it('arrivo quando il check-in è oggi', () => {
    expect(roomDay([b('a', 'cam-1', day, '2026-12-12')], 'cam-1', day).status).toBe('arrivo')
  })

  it('occupata quando l’ospite è arrivato prima', () => {
    expect(roomDay([b('a', 'cam-1', '2026-12-08', '2026-12-12')], 'cam-1', day).status).toBe('occupata')
  })

  it('partenza quando il check-out è oggi e non arriva nessuno', () => {
    expect(roomDay([b('a', 'cam-1', '2026-12-08', day)], 'cam-1', day).status).toBe('partenza')
  })

  it('cambio con partenza e arrivo nello stesso giorno', () => {
    const r = roomDay(
      [b('out', 'cam-1', '2026-12-08', day), b('in', 'cam-1', day, '2026-12-11')],
      'cam-1',
      day,
    )
    expect(r.status).toBe('cambio')
    expect(r.leaving?.id).toBe('out')
    expect(r.current?.id).toBe('in')
  })

  it('ignora le altre unità', () => {
    expect(roomDay([b('a', 'cam-2', day, '2026-12-12')], 'cam-1', day).status).toBe('libera')
  })
})
