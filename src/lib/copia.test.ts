import { describe, expect, it } from 'vitest'
import { creaCopia, leggiCopia, ripristina } from './copia'

class Memoria implements Storage {
  m = new Map<string, string>()
  get length() { return this.m.size }
  clear() { this.m.clear() }
  getItem(k: string) { return this.m.get(k) ?? null }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  removeItem(k: string) { this.m.delete(k) }
  setItem(k: string, v: string) { this.m.set(k, v) }
}

describe('copia dei dati', () => {
  it('esporta solo i dati del gestionale e li ripristina', () => {
    const s = new Memoria()
    s.setItem('gestionale.bookings.v1', '[{"id":"b1"}]')
    s.setItem('gestionale.tema', 'scuro')
    s.setItem('altro', 'x')
    const c = creaCopia(s, new Date('2026-12-01T10:00:00Z'))
    expect(Object.keys(c.dati)).toEqual(['gestionale.bookings.v1'])
    const t = new Memoria()
    t.setItem('gestionale.bookings.v1', '[]')
    t.setItem('gestionale.tema', 'chiaro')
    const letta = leggiCopia(JSON.stringify(c))
    if (!('copia' in letta)) throw new Error(letta.errore)
    ripristina(letta.copia, t)
    expect(t.getItem('gestionale.bookings.v1')).toBe('[{"id":"b1"}]')
    expect(t.getItem('gestionale.tema')).toBe('chiaro')
  })
  it('rifiuta file estranei', () => {
    expect(leggiCopia('ciao')).toHaveProperty('errore')
    expect(leggiCopia('{"app":"altro","versione":1,"dati":{}}')).toHaveProperty('errore')
    expect(leggiCopia('{"app":"gestionale-albergo","versione":1,"dati":{"x":1}}')).toHaveProperty('errore')
  })
})
