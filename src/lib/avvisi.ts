import type { Booking } from '../types'
import type { Struttura } from '../store/struttura'
import { addDays } from './dates'
import { daComunicare, statoArrivo } from './alloggiati/giornata'

// Avvisi del centro di controllo: tutto ciò che richiede un'azione.

export type IconaAvviso = 'questura' | 'documento' | 'soldi' | 'attesa' | 'prezzo' | 'tabelle' | 'azienda' | 'cin' | 'ok'

export type Tono = 'critico' | 'attenzione' | 'info' | 'ok'

export type Sezione = 'albergo' | 'adempimenti' | 'soldi'

export interface Avviso {
  id: string
  sezione: Sezione
  tono: Tono
  icona: IconaAvviso
  titolo: string
  testo: string
  /** Pagina a cui porta il pulsante. */
  to?: string
  azione?: string
}

interface Ingressi {
  bookings: Booking[]
  struttura: Struttura
  today: string
  tabellePronte: boolean
}

const plurale = (n: number, uno: string, molti: string) => `${n} ${n === 1 ? uno : molti}`

export function calcolaAvvisi({ bookings, struttura, today, tabellePronte }: Ingressi): Avviso[] {
  const out: Avviso[] = []
  const albergo = struttura.moduli.albergo

  if (albergo) {
    const ieri = daComunicare(bookings, addDays(today, -1))
    const oggi = daComunicare(bookings, today)
    if (ieri > 0) {
      out.push({
        id: 'schedine-ieri', sezione: 'adempimenti', tono: 'critico', icona: 'questura',
        titolo: `${plurale(ieri, 'schedina in ritardo', 'schedine in ritardo')}`,
        testo: 'Arrivi di ieri non ancora comunicati alla Questura: il termine è di 24 ore.',
        to: '/adempimenti', azione: 'Comunica ora',
      })
    }
    if (oggi > 0) {
      out.push({
        id: 'schedine-oggi', sezione: 'adempimenti', tono: 'attenzione', icona: 'questura',
        titolo: `${plurale(oggi, 'arrivo', 'arrivi')} da comunicare alla Questura`,
        testo: 'Alloggiati Web: comunicazione entro 24 ore dall’arrivo.',
        to: '/adempimenti', azione: 'Apri adempimenti',
      })
    }

    const senzaOspiti = bookings.filter((b) => b.checkIn === today && statoArrivo(b).stato === 'senza_ospiti')
    if (senzaOspiti.length > 0) {
      out.push({
        id: 'senza-ospiti', sezione: 'adempimenti', tono: 'attenzione', icona: 'documento',
        titolo: `${plurale(senzaOspiti.length, 'arrivo di oggi', 'arrivi di oggi')} senza ospiti registrati`,
        testo: senzaOspiti.map((b) => b.guestName).slice(0, 3).join(', '),
        to: senzaOspiti.length === 1 ? `/albergo/checkin/${senzaOspiti[0].id}` : '/adempimenti',
        azione: 'Registra ospiti',
      })
    }

    const saldi = bookings.filter((b) => b.checkOut === today && (b.prezzo ?? 0) - (b.incassato ?? 0) > 0)
    if (saldi.length > 0) {
      const tot = saldi.reduce((s, b) => s + (b.prezzo ?? 0) - (b.incassato ?? 0), 0)
      out.push({
        id: 'saldi', sezione: 'soldi', tono: 'attenzione', icona: 'soldi',
        titolo: `${plurale(saldi.length, 'partenza', 'partenze')} oggi con saldo da incassare`,
        testo: `${saldi.map((b) => b.guestName).slice(0, 3).join(', ')} · ${Math.round(tot)} € in totale`,
        to: '/albergo/prenotazioni', azione: 'Vedi prenotazioni',
      })
    }

    const daConfermare = bookings.filter((b) => b.checkOut > today && b.status !== 'confermata')
    if (daConfermare.length > 0) {
      out.push({
        id: 'da-confermare', sezione: 'albergo', tono: 'info', icona: 'attesa',
        titolo: `${plurale(daConfermare.length, 'prenotazione', 'prenotazioni')} non confermate`,
        testo: 'Opzioni, richieste in attesa o da confermare: libera la camera o chiudi l’accordo.',
        to: '/albergo/prenotazioni', azione: 'Vedi prenotazioni',
      })
    }

    const senzaPrezzo = bookings.filter((b) => b.checkOut > today && b.prezzo == null)
    if (senzaPrezzo.length > 0) {
      out.push({
        id: 'senza-prezzo', sezione: 'soldi', tono: 'info', icona: 'prezzo',
        titolo: `${plurale(senzaPrezzo.length, 'prenotazione', 'prenotazioni')} senza prezzo`,
        testo: 'Senza prezzo fatturato e incassi non sono completi. Aprila dalla camera e inseriscilo.',
      })
    }

    if (!tabellePronte) {
      out.push({
        id: 'tabelle', sezione: 'adempimenti', tono: 'attenzione', icona: 'tabelle',
        titolo: 'Mancano le tabelle ufficiali Alloggiati',
        testo: 'Comuni, Stati e tipi di documento servono per registrare gli ospiti.',
        to: '/impostazioni', azione: 'Importa tabelle',
      })
    }
  }

  if (!struttura.partitaIva) {
    out.push({
      id: 'piva', sezione: 'adempimenti', tono: 'info', icona: 'azienda',
      titolo: 'Partita IVA non indicata',
      testo: 'Serve per fatture e corrispettivi.',
      to: '/impostazioni', azione: 'Completa i dati',
    })
  }
  if (albergo && !struttura.cin) {
    out.push({
      id: 'cin', sezione: 'adempimenti', tono: 'info', icona: 'cin',
      titolo: 'Codice CIN non indicato',
      testo: 'Il codice identificativo nazionale è obbligatorio per gli annunci e all’ingresso della struttura.',
      to: '/impostazioni', azione: 'Inserisci il CIN',
    })
  }

  if (out.every((a) => a.tono === 'info')) {
    out.unshift({
      id: 'ok', sezione: 'albergo', tono: 'ok', icona: 'ok',
      titolo: 'Nessuna azione urgente',
      testo: 'Adempimenti e arrivi di oggi sono in regola.',
    })
  }

  const ordine: Record<Tono, number> = { critico: 0, attenzione: 1, info: 2, ok: 3 }
  return out.sort((a, b) => ordine[a.tono] - ordine[b.tono])
}
