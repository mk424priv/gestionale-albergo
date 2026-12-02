import type { Ospite } from './lib/alloggiati/types'

// Stato di una prenotazione.
export type BookingStatus =
  | 'confermata'
  | 'opzione'
  | 'in_attesa'
  | 'da_confermare' // letta da WhatsApp, in attesa di conferma manuale (Fase 5)

export interface Booking {
  id: string
  unitId: string
  guestName: string
  checkIn: string // 'YYYY-MM-DD' (notte di arrivo, inclusa)
  checkOut: string // 'YYYY-MM-DD' (giorno di partenza, escluso dalle notti)
  phone?: string
  email?: string
  notes?: string
  status: BookingStatus
  /** Prezzo totale del soggiorno in euro. */
  prezzo?: number
  /** Quanto è già stato incassato (caparra o saldo), in euro. */
  incassato?: number
  /** Ospiti registrati al check-in (dati per Alloggiati Web, ISTAT, soggiorno). */
  ospiti?: Ospite[]
  /** Stato della comunicazione alla Questura. */
  alloggiati?: AlloggiatiInvio
  /** Quando è stata inserita la prenotazione (ISO): serve al registro delle ultime prenotazioni. */
  creataIl?: string
  /** Ricevuta emessa per il soggiorno. */
  ricevuta?: { numero: number; anno: number; data: string; totale: number }
}

export interface AlloggiatiInvio {
  /** 'file' = file .txt caricato a mano sul portale; 'servizio' = invio dal server. */
  modo: 'file' | 'servizio'
  /** Data e ora dell'invio, ISO. */
  inviatoIl: string
  /** Numero di protocollo della ricevuta, se annotato. */
  protocollo?: string
}

export const STATUS_META: Record<
  BookingStatus,
  { label: string; dot: string; chip: string }
> = {
  confermata: {
    label: 'Confermata',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  opzione: {
    label: 'Opzione',
    dot: 'bg-sky-500',
    chip: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  in_attesa: {
    label: 'In attesa',
    dot: 'bg-amber-500',
    chip: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  da_confermare: {
    label: 'Da confermare',
    dot: 'bg-fuchsia-500',
    chip: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  },
}
