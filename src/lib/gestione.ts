import type { Booking } from '../types'
import type { Unit } from '../data/units'
import { addDays, fromISO, nights } from './dates'

/* ------------------------------------------------------------------ */
/* Planning: spostare una prenotazione                                  */
/* ------------------------------------------------------------------ */

function sovrappone(bookings: Booking[], unitId: string, da: string, a: string, ignora: string) {
  return bookings.some((b) => b.id !== ignora && b.unitId === unitId && b.checkIn < a && da < b.checkOut)
}

/** Sposta una prenotazione su un'altra unità e/o di qualche giorno, se c'è posto. */
export function sposta(bookings: Booking[], id: string, unitId: string, giorni: number):
  { patch: Pick<Booking, 'unitId' | 'checkIn' | 'checkOut'> } | { errore: string } {
  const b = bookings.find((x) => x.id === id)
  if (!b) return { errore: 'Prenotazione non trovata.' }
  const checkIn = addDays(b.checkIn, giorni)
  const checkOut = addDays(b.checkOut, giorni)
  if (sovrappone(bookings, unitId, checkIn, checkOut, id)) return { errore: 'In quelle date l’unità è già occupata.' }
  return { patch: { unitId, checkIn, checkOut } }
}

/* ------------------------------------------------------------------ */
/* Pulizie                                                              */
/* ------------------------------------------------------------------ */

export type StatoPulizia = 'da_pulire' | 'pronta' | 'occupata'

export interface CameraPulizia {
  unit: Unit
  stato: StatoPulizia
  /** Chi è partito (se la camera è da pulire per una partenza). */
  partenza?: Booking
  /** Chi arriva oggi nella stessa camera: va pulita per prima. */
  arrivo?: Booking
}

/**
 * Una camera è da pulire se qualcuno è partito (oggi o prima) e non è stata
 * segnata pronta dopo quella partenza. `pulite` è unitId → data dell'ultima pulizia.
 */
export function statoPulizie(units: Unit[], bookings: Booking[], pulite: Record<string, string>, oggi: string): CameraPulizia[] {
  return units.map((unit) => {
    const sue = bookings.filter((b) => b.unitId === unit.id)
    const ultimaPartenza = sue.filter((b) => b.checkOut <= oggi).sort((x, y) => y.checkOut.localeCompare(x.checkOut))[0]
    const arrivo = sue.find((b) => b.checkIn === oggi)
    const dentro = sue.find((b) => b.checkIn < oggi && oggi < b.checkOut)
    if (dentro) return { unit, stato: 'occupata' as const }
    const sporca = ultimaPartenza && (pulite[unit.id] ?? '') < ultimaPartenza.checkOut
    return { unit, stato: sporca ? 'da_pulire' as const : 'pronta' as const, partenza: sporca ? ultimaPartenza : undefined, arrivo }
  }).sort((x, y) => ordine(x) - ordine(y))
}
const ordine = (c: CameraPulizia) => (c.stato === 'da_pulire' ? (c.arrivo ? 0 : 1) : c.stato === 'pronta' ? 2 : 3)

/* ------------------------------------------------------------------ */
/* Tariffe stagionali e prezzo suggerito                                */
/* ------------------------------------------------------------------ */

export interface Stagione {
  id: string
  nome: string
  /** Inizio e fine come 'MM-GG', estremi inclusi; può scavalcare l'anno (es. 12-20 → 01-06). */
  da: string
  a: string
  camera: number
  appartamento: number
}

export interface Tariffe {
  base: { camera: number; appartamento: number }
  stagioni: Stagione[]
  /** Ritocco del prezzo in base all'occupazione prevista (in %). */
  ritocchi: boolean
}

export const TARIFFE_PREDEFINITE: Tariffe = { base: { camera: 80, appartamento: 120 }, stagioni: [], ritocchi: true }

export function stagioneDi(t: Tariffe, giorno: string): Stagione | undefined {
  const md = giorno.slice(5)
  return t.stagioni.find((s) => (s.da <= s.a ? s.da <= md && md <= s.a : md >= s.da || md <= s.a))
}

/** Prezzo per notte suggerito: tariffa della stagione, ritoccata per occupazione e fine settimana. */
export function prezzoSuggerito(t: Tariffe, tipo: Unit['type'], giorno: string, occupazione: number): { prezzo: number; motivo: string } {
  const s = stagioneDi(t, giorno)
  const base = s ? s[tipo] : t.base[tipo]
  const motivi = [s ? `stagione ${s.nome}` : 'tariffa base']
  let k = 1
  if (t.ritocchi) {
    const g = fromISO(giorno).getDay()
    if (g === 5 || g === 6) { k += 0.1; motivi.push('fine settimana +10%') }
    if (occupazione >= 0.8) { k += 0.15; motivi.push('quasi pieno +15%') }
    else if (occupazione < 0.3) { k -= 0.1; motivi.push('poca richiesta −10%') }
  }
  return { prezzo: Math.round(base * k), motivo: motivi.join(', ') }
}

/** Totale suggerito per un soggiorno, notte per notte. */
export function totaleSuggerito(t: Tariffe, tipo: Unit['type'], checkIn: string, checkOut: string, occ: (g: string) => number): number {
  let tot = 0
  for (let g = checkIn; g < checkOut; g = addDays(g, 1)) tot += prezzoSuggerito(t, tipo, g, occ(g)).prezzo
  return tot
}

/* ------------------------------------------------------------------ */
/* Ricevute                                                             */
/* ------------------------------------------------------------------ */

export interface Ricevuta {
  numero: number
  anno: number
  data: string
  /** Importo del soggiorno (IVA compresa). */
  totale: number
}

/** Prossimo numero della serie dell'anno: le ricevute si numerano da 1 ogni anno. */
export function prossimoNumero(bookings: Booking[], anno: number): number {
  return bookings.reduce((m, b) => (b.ricevuta?.anno === anno ? Math.max(m, b.ricevuta.numero) : m), 0) + 1
}

/** Scorporo dell'IVA dal totale (alloggio: aliquota 10%). */
export function scorporo(totale: number, aliquota = 10) {
  const imponibile = Math.round((totale / (1 + aliquota / 100)) * 100) / 100
  return { imponibile, iva: Math.round((totale - imponibile) * 100) / 100 }
}

/* ------------------------------------------------------------------ */
/* ISTAT: movimento dei clienti                                         */
/* ------------------------------------------------------------------ */

export interface GiornoIstat {
  giorno: string
  arriviItaliani: number
  arriviStranieri: number
  presenzeItaliani: number
  presenzeStranieri: number
  partenze: number
  camereOccupate: number
  /** Soggiorni senza ospiti registrati: contati come una persona italiana, da completare. */
  stimati: number
}

const ITALIA = '100000100'

/** Movimento giornaliero di un mese: arrivi e presenze per provenienza (cittadinanza). */
export function movimentoIstat(bookings: Booking[], da: string, a: string): GiornoIstat[] {
  const out: GiornoIstat[] = []
  const valide = bookings.filter((b) => b.status !== 'opzione')
  for (let g = da; g < a; g = addDays(g, 1)) {
    const r: GiornoIstat = { giorno: g, arriviItaliani: 0, arriviStranieri: 0, presenzeItaliani: 0, presenzeStranieri: 0, partenze: 0, camereOccupate: 0, stimati: 0 }
    const unita = new Set<string>()
    for (const b of valide) {
      const ospiti = b.ospiti?.length ? b.ospiti : null
      const it = ospiti ? ospiti.filter((o) => o.cittadinanza === ITALIA).length : 1
      const st = ospiti ? ospiti.length - it : 0
      if (b.checkIn <= g && g < b.checkOut) {
        r.presenzeItaliani += it; r.presenzeStranieri += st; unita.add(b.unitId)
        if (!ospiti) r.stimati++
      }
      if (b.checkIn === g) { r.arriviItaliani += it; r.arriviStranieri += st }
      if (b.checkOut === g) r.partenze += ospiti ? ospiti.length : 1
    }
    r.camereOccupate = unita.size
    out.push(r)
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Ospiti: anagrafica unica dai soggiorni                               */
/* ------------------------------------------------------------------ */

export interface SchedaOspite {
  chiave: string
  nome: string
  dataNascita?: string
  cittadinanza?: string
  telefono?: string
  email?: string
  soggiorni: Booking[]
  notti: number
  speso: number
  ultimo: string
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * Raggruppa per persona: chi è registrato al check-in con nome e data di
 * nascita, gli altri con il nome della prenotazione.
 */
export function anagrafica(bookings: Booking[]): SchedaOspite[] {
  const m = new Map<string, SchedaOspite>()
  const aggiungi = (chiave: string, nome: string, b: Booking, extra: Partial<SchedaOspite>, intestatario: boolean) => {
    const s = m.get(chiave) ?? { chiave, nome, soggiorni: [], notti: 0, speso: 0, ultimo: '' }
    if (!s.soggiorni.includes(b)) {
      s.soggiorni.push(b)
      s.notti += nights(b.checkIn, b.checkOut)
      if (intestatario) s.speso += b.prezzo ?? 0
      if (b.checkIn > s.ultimo) s.ultimo = b.checkIn
    }
    Object.assign(s, Object.fromEntries(Object.entries(extra).filter(([, v]) => v)))
    m.set(chiave, s)
  }
  for (const b of bookings) {
    const contatti = { telefono: b.phone, email: b.email }
    if (b.ospiti?.length) {
      b.ospiti.forEach((o, i) => {
        const nome = `${o.nome} ${o.cognome}`.trim()
        aggiungi(`${norm(nome)}|${o.dataNascita}`, nome, b, { dataNascita: o.dataNascita, cittadinanza: o.cittadinanza, ...(i === 0 ? contatti : {}) }, i === 0)
      })
    } else {
      aggiungi(`${norm(b.guestName)}|`, b.guestName.trim(), b, contatti, true)
    }
  }
  return [...m.values()].sort((x, y) => y.ultimo.localeCompare(x.ultimo))
}

/** Quota di unità occupate in una notte (0–1), senza contare le opzioni. */
export function occupazioneDel(bookings: Booking[], nUnita: number, giorno: string): number {
  if (nUnita === 0) return 0
  const u = new Set(bookings.filter((b) => b.status !== 'opzione' && b.checkIn <= giorno && giorno < b.checkOut).map((b) => b.unitId))
  return u.size / nUnita
}
