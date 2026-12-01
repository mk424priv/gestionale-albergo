import type { Booking } from '../types'
import type { Struttura } from '../store/struttura'
import { addDays } from './dates'
import { calcolaAvvisi, type Tono } from './avvisi'
import { daComunicare } from './alloggiati/giornata'
import { euro, intervallo, percento, statistiche } from './periodo'
import { calcolaImposta } from './imposta'
import { statoPulizie } from './gestione'

/**
 * Registro unico dei moduli del gestionale. Ogni modulo dichiara qui il suo
 * numero chiave e le sue notifiche: il centro di controllo le mostra tutte, e
 * un modulo nuovo compare in home semplicemente aggiungendolo a questa lista.
 */

export type IdModulo =
  | 'camere' | 'prenotazioni' | 'ospiti' | 'questura' | 'adempimenti' | 'imposta' | 'istat'
  | 'incassi' | 'pulizie' | 'ristorante' | 'magazzino' | 'andamento' | 'impostazioni' | 'agente'
  | 'planning' | 'tariffe' | 'ricevute'

export type StatoModulo = 'attivo' | 'in_arrivo' | 'spento'

export interface Notifica {
  id: string
  modulo: IdModulo
  tono: Tono
  titolo: string
  testo: string
  /** Pagina a cui porta il pulsante della notifica. */
  to?: string
  azione?: string
}

export interface Modulo {
  id: IdModulo
  nome: string
  stato: StatoModulo
  /** Numero chiave mostrato sull'icona. */
  valore: string
  /** Cosa misura il numero, in poche parole. */
  sotto: string
  /** Pagina del modulo; senza pagina si apre il pannello di dettaglio. */
  to?: string
  notifiche: Notifica[]
}

interface Ingressi {
  bookings: Booking[]
  struttura: Struttura
  today: string
  tabellePronte: boolean
  /** Data dell'ultima copia dei dati scaricata (ISO), se c'è. */
  ultimaCopia?: string | null
}

// A quale modulo appartiene ogni avviso calcolato in avvisi.ts.
const MODULO_DELL_AVVISO: Record<string, IdModulo> = {
  'schedine-ieri': 'questura',
  'schedine-oggi': 'questura',
  'senza-ospiti': 'questura',
  tabelle: 'questura',
  saldi: 'incassi',
  'da-confermare': 'prenotazioni',
  'senza-prezzo': 'prenotazioni',
  piva: 'adempimenti',
  cin: 'adempimenti',
}

const PESO: Record<Tono, number> = { critico: 0, attenzione: 1, info: 2, ok: 3 }

const plurale = (n: number, uno: string, molti: string) => `${n} ${n === 1 ? uno : molti}`
const elenco = (bs: Booking[]) => bs.map((b) => b.guestName).join(', ')

export function calcolaModuli({ bookings, struttura, today, tabellePronte, ultimaCopia }: Ingressi): Modulo[] {
  const units = struttura.units
  const notifiche: Notifica[] = calcolaAvvisi({ bookings, struttura, today, tabellePronte })
    .filter((a) => MODULO_DELL_AVVISO[a.id])
    .map((a) => ({ id: a.id, modulo: MODULO_DELL_AVVISO[a.id], tono: a.tono, titolo: a.titolo, testo: a.testo, to: a.to, azione: a.azione }))

  const arrivi = bookings.filter((b) => b.checkIn === today)
  const partenze = bookings.filter((b) => b.checkOut === today)
  const presenti = bookings.filter((b) => b.checkIn <= today && today < b.checkOut)
  const occupate = new Set(presenti.map((b) => b.unitId)).size

  if (arrivi.length > 0) {
    notifiche.push({ id: 'arrivi-oggi', modulo: 'camere', tono: 'info', titolo: `${plurale(arrivi.length, 'arrivo', 'arrivi')} oggi`, testo: elenco(arrivi), to: '/camere', azione: 'Apri le camere' })
  }
  if (partenze.length > 0) {
    notifiche.push({ id: 'partenze-oggi', modulo: 'camere', tono: 'info', titolo: `${plurale(partenze.length, 'partenza', 'partenze')} oggi`, testo: elenco(partenze), to: '/camere', azione: 'Apri le camere' })
  }
  const daPulire = statoPulizie(units, bookings, struttura.pulite ?? {}, today).filter((c) => c.stato === 'da_pulire')
  const urgentiPulizie = daPulire.filter((c) => c.arrivo).length
  if (daPulire.length > 0) {
    notifiche.push({ id: 'pulizie-oggi', modulo: 'pulizie', tono: urgentiPulizie > 0 ? 'attenzione' : 'info', titolo: `${plurale(daPulire.length, 'camera', 'camere')} da pulire`, testo: urgentiPulizie > 0 ? `${plurale(urgentiPulizie, 'ha', 'hanno')} un arrivo oggi: puliscile per prime.` : 'Segnale come pronte quando sono pulite.', to: '/pulizie', azione: 'Apri la lista' })
  }
  const senzaRicevuta = bookings.filter((b) => b.status !== 'opzione' && b.checkOut <= today && b.checkOut > addDays(today, -7) && !b.ricevuta && b.prezzo != null).length
  if (senzaRicevuta > 0) {
    notifiche.push({ id: 'ricevute', modulo: 'ricevute', tono: 'info', titolo: `${plurale(senzaRicevuta, 'ricevuta', 'ricevute')} da emettere`, testo: 'Soggiorni conclusi negli ultimi 7 giorni senza ricevuta.', to: '/ricevute', azione: 'Emetti' })
  }

  const { da, a } = intervallo({ vista: 'mese', ref: today })
  const mese = statistiche(bookings, units, da, a)
  const nomeMese = new Date(today + 'T12:00:00').toLocaleDateString('it-IT', { month: 'long' })
  const saldi = bookings.reduce((s, b) => s + Math.max((b.prezzo ?? 0) - (b.incassato ?? 0), 0), 0)
  const schedine = daComunicare(bookings, today) + daComunicare(bookings, addDays(today, -1))
  const ospitiRegistrati = presenti.reduce((s, b) => s + (b.ospiti?.length ?? 0), 0)
  const prossimi7 = bookings.filter((b) => b.checkIn > today && b.checkIn <= addDays(today, 7)).length
  // Imposta di soggiorno del mese
  const cfg = struttura.imposta
  const imposta = cfg?.attiva ? calcolaImposta(bookings, cfg, da, a) : null
  if (!cfg?.attiva) {
    notifiche.push({ id: 'imposta-config', modulo: 'imposta', tono: 'attenzione', titolo: 'Imposta di soggiorno da impostare', testo: 'Inserisci tariffa ed esenzioni del tuo Comune: poi il calcolo è automatico.', to: '/imposta', azione: 'Imposta' })
  } else {
    const stimate = imposta!.righe.filter((r) => r.stimata).length
    if (stimate > 0) notifiche.push({ id: 'imposta-stimata', modulo: 'imposta', tono: 'info', titolo: `Imposta stimata per ${plurale(stimate, 'soggiorno', 'soggiorni')}`, testo: 'Mancano gli ospiti registrati: conto una persona finché non li inserisci.', to: '/imposta', azione: 'Vedi' })
  }

  // Copia dei dati: promemoria se manca o ha più di 7 giorni
  const giorniCopia = ultimaCopia ? Math.floor((new Date(today + 'T12:00:00').getTime() - new Date(ultimaCopia).getTime()) / 86400000) : null
  if (giorniCopia == null) {
    notifiche.push({ id: 'copia-dati', modulo: 'impostazioni', tono: 'attenzione', titolo: 'Nessuna copia dei dati', testo: 'I dati sono solo in questo browser: scarica una copia e conservala al sicuro.', to: '/impostazioni#copia', azione: 'Scarica copia' })
  } else if (giorniCopia > 7) {
    notifiche.push({ id: 'copia-dati', modulo: 'impostazioni', tono: 'attenzione', titolo: `Ultima copia dei dati ${giorniCopia} giorni fa`, testo: 'Scarica una copia aggiornata e conservala al sicuro.', to: '/impostazioni#copia', azione: 'Scarica copia' })
  }

  const albergo = struttura.moduli.albergo
  const ristorante = struttura.moduli.ristorante

  const base: Omit<Modulo, 'notifiche'>[] = [
    { id: 'camere', nome: 'Camere', stato: albergo ? 'attivo' : 'spento', valore: `${occupate}/${units.length}`, sotto: 'occupate stanotte', to: '/camere' },
    { id: 'prenotazioni', nome: 'Prenotazioni', stato: albergo ? 'attivo' : 'spento', valore: String(prossimi7), sotto: 'arrivi nei prossimi 7 giorni', to: '/albergo/prenotazioni' },
    { id: 'ospiti', nome: 'Ospiti', stato: 'attivo', valore: String(ospitiRegistrati), sotto: 'registrati in casa', to: '/ospiti' },
    { id: 'questura', nome: 'Questura', stato: albergo ? 'attivo' : 'spento', valore: String(schedine), sotto: schedine === 0 ? 'tutto comunicato' : 'schedine da inviare', to: '/adempimenti' },
    { id: 'adempimenti', nome: 'Adempimenti', stato: 'attivo', valore: '', sotto: 'P. IVA, CIN, scadenze', to: '/impostazioni' },
    { id: 'imposta', nome: 'Imposta di soggiorno', stato: albergo ? 'attivo' : 'spento', valore: imposta ? euro(imposta.totale) : '', sotto: imposta ? `dovuta per ${nomeMese}` : 'da impostare', to: '/imposta' },
    { id: 'istat', nome: 'ISTAT', stato: albergo ? 'attivo' : 'spento', valore: '', sotto: `movimento di ${nomeMese}`, to: '/istat' },
    { id: 'incassi', nome: 'Incassi', stato: albergo ? 'attivo' : 'spento', valore: euro(saldi), sotto: 'da incassare', to: '/albergo/incassi' },
    { id: 'pulizie', nome: 'Pulizie', stato: albergo ? 'attivo' : 'spento', valore: String(daPulire.length), sotto: 'camere da pulire', to: '/pulizie' },
    { id: 'planning', nome: 'Planning', stato: albergo ? 'attivo' : 'spento', valore: '', sotto: 'camere e date a colpo d’occhio', to: '/planning' },
    { id: 'tariffe', nome: 'Tariffe', stato: albergo ? 'attivo' : 'spento', valore: '', sotto: struttura.tariffe ? `${struttura.tariffe.stagioni.length} stagioni impostate` : 'prezzo suggerito', to: '/tariffe' },
    { id: 'ricevute', nome: 'Ricevute', stato: albergo ? 'attivo' : 'spento', valore: String(senzaRicevuta), sotto: 'da emettere', to: '/ricevute' },
    { id: 'ristorante', nome: 'Ristorante', stato: ristorante ? 'in_arrivo' : 'spento', valore: '', sotto: ristorante ? 'coperti, cassa, HACCP' : 'non attivo', to: '/ristorante' },
    { id: 'magazzino', nome: 'Magazzino', stato: 'in_arrivo', valore: '', sotto: 'scorte e acquisti', to: '/albergo/magazzino' },
    { id: 'andamento', nome: 'Andamento', stato: 'attivo', valore: euro(mese.fatturato), sotto: `fatturato di ${nomeMese} · ${percento(mese.occupazione)}`, to: '/andamento' },
    { id: 'impostazioni', nome: 'Impostazioni', stato: 'attivo', valore: '', sotto: giorniCopia == null ? 'nessuna copia dei dati' : giorniCopia === 0 ? 'copia dei dati di oggi' : `copia dei dati di ${plurale(giorniCopia, 'giorno', 'giorni')} fa`, to: '/impostazioni' },
    { id: 'agente', nome: 'Agente', stato: 'in_arrivo', valore: '', sotto: 'controlli, avvisi e telefonate' },
  ]

  return base.map((m) => ({
    ...m,
    notifiche: notifiche.filter((n) => n.modulo === m.id).sort((x, y) => PESO[x.tono] - PESO[y.tono]),
  }))
}

/** Tutte le notifiche di tutti i moduli, dalla più urgente. */
export function tutteLeNotifiche(moduli: Modulo[]): Notifica[] {
  return moduli.flatMap((m) => m.notifiche).sort((x, y) => PESO[x.tono] - PESO[y.tono])
}

export function urgenti(ns: Notifica[]): number {
  return ns.filter((n) => n.tono === 'critico' || n.tono === 'attenzione').length
}
