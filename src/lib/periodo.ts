import type { Booking } from '../types'
import type { Unit } from '../data/units'
import { addDays, fromISO, nights, toISO, todayISO } from './dates'

// Periodo di analisi del centro di controllo: un giorno, un mese o un anno.

export type Vista = 'giorno' | 'mese' | 'anno'

export interface Periodo {
  vista: Vista
  /** Un giorno qualsiasi dentro il periodo, 'YYYY-MM-DD'. */
  ref: string
}

export function periodoOggi(vista: Vista = 'giorno'): Periodo {
  return { vista, ref: todayISO() }
}

/** Intervallo [da, a): `a` è il primo giorno dopo il periodo. */
export function intervallo(p: Periodo): { da: string; a: string } {
  const d = fromISO(p.ref)
  if (p.vista === 'giorno') return { da: p.ref, a: addDays(p.ref, 1) }
  if (p.vista === 'mese') {
    return { da: toISO(new Date(d.getFullYear(), d.getMonth(), 1)), a: toISO(new Date(d.getFullYear(), d.getMonth() + 1, 1)) }
  }
  return { da: toISO(new Date(d.getFullYear(), 0, 1)), a: toISO(new Date(d.getFullYear() + 1, 0, 1)) }
}

export function spostaPeriodo(p: Periodo, verso: 1 | -1): Periodo {
  const d = fromISO(p.ref)
  if (p.vista === 'giorno') return { ...p, ref: addDays(p.ref, verso) }
  if (p.vista === 'mese') return { ...p, ref: toISO(new Date(d.getFullYear(), d.getMonth() + verso, 1)) }
  return { ...p, ref: toISO(new Date(d.getFullYear() + verso, 0, 1)) }
}

export function etichettaPeriodo(p: Periodo): string {
  const d = fromISO(p.ref)
  if (p.vista === 'anno') return String(d.getFullYear())
  if (p.vista === 'mese') return d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
  return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** Notti di una prenotazione che cadono dentro [da, a). */
export function nottiNel(b: Booking, da: string, a: string): number {
  const inizio = b.checkIn > da ? b.checkIn : da
  const fine = b.checkOut < a ? b.checkOut : a
  return fine > inizio ? nights(inizio, fine) : 0
}

export interface StatUnita {
  unita: Unit
  notti: number
  arrivi: number
  partenze: number
  fatturato: number
  incassato: number
}

export interface Statistiche {
  perUnita: StatUnita[]
  notti: number
  /** Notti disponibili: unità × giorni del periodo. */
  capacita: number
  occupazione: number
  arrivi: number
  partenze: number
  fatturato: number
  incassato: number
  daIncassare: number
  /** Prezzo medio per notte venduta. */
  prezzoMedio: number
  /** Prenotazioni del periodo senza prezzo indicato. */
  senzaPrezzo: number
}

/**
 * Numeri del periodo. Fatturato e incassato di un soggiorno che a cavallo di
 * due periodi si dividono in proporzione alle notti di ciascuno.
 */
export function statistiche(bookings: Booking[], units: Unit[], da: string, a: string): Statistiche {
  const giorni = nights(da, a)
  const idx = new Map<string, StatUnita>(
    units.map((u) => [u.id, { unita: u, notti: 0, arrivi: 0, partenze: 0, fatturato: 0, incassato: 0 }]),
  )
  let senzaPrezzo = 0
  for (const b of bookings) {
    const s = idx.get(b.unitId)
    if (!s) continue
    const n = nottiNel(b, da, a)
    const tot = Math.max(nights(b.checkIn, b.checkOut), 1)
    if (b.checkIn >= da && b.checkIn < a) s.arrivi++
    if (b.checkOut >= da && b.checkOut < a) s.partenze++
    if (n === 0) continue
    s.notti += n
    if (b.prezzo == null) senzaPrezzo++
    s.fatturato += ((b.prezzo ?? 0) * n) / tot
    s.incassato += ((b.incassato ?? 0) * n) / tot
  }
  const perUnita = [...idx.values()]
  const somma = (f: (s: StatUnita) => number) => perUnita.reduce((acc, s) => acc + f(s), 0)
  const notti = somma((s) => s.notti)
  const capacita = units.length * giorni
  const fatturato = somma((s) => s.fatturato)
  const incassato = somma((s) => s.incassato)
  return {
    perUnita,
    notti,
    capacita,
    occupazione: capacita ? notti / capacita : 0,
    arrivi: somma((s) => s.arrivi),
    partenze: somma((s) => s.partenze),
    fatturato,
    incassato,
    daIncassare: Math.max(fatturato - incassato, 0),
    prezzoMedio: notti ? fatturato / notti : 0,
    senzaPrezzo,
  }
}

export const euro = (n: number) =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)

export const percento = (x: number) => `${Math.round(x * 100)}%`
