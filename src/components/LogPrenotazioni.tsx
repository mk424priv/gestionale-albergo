import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { Booking, BookingStatus } from '../types'
import type { Unit } from '../data/units'
import { fromISO } from '../lib/dates'
import { euro } from '../lib/periodo'

/** Le ultime prenotazioni inserite, dalla più recente (senza data di inserimento: per data di arrivo). */
export function ultimePrenotazioni(bookings: Booking[], n: number): Booking[] {
  return [...bookings]
    .sort((x, y) => (y.creataIl ?? y.checkIn).localeCompare(x.creataIl ?? x.checkIn))
    .slice(0, n)
}

const PUNTO: Record<BookingStatus, string> = {
  confermata: 'bg-[#2f9e62]',
  opzione: 'bg-[#6f9bd6]',
  in_attesa: 'bg-ambra',
  da_confermare: 'bg-[#a77bd6]',
}
const STATO: Record<BookingStatus, string> = { confermata: 'Confermata', opzione: 'Opzione', in_attesa: 'In attesa', da_confermare: 'Da confermare' }

const giorno = (iso: string) => fromISO(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '')
function quando(iso?: string): string {
  if (!iso) return ''
  const ore = (Date.now() - new Date(iso).getTime()) / 3600000
  if (ore < 1) return 'ora'
  if (ore < 24) return `${Math.floor(ore)} h fa`
  const g = Math.floor(ore / 24)
  return g === 1 ? 'ieri' : `${g} giorni fa`
}

/**
 * Registro compatto delle ultime prenotazioni. Vive dentro il centro di
 * controllo (tono scuro) e dentro Camere (tono chiaro). Un clic apre la
 * prenotazione nella sua camera; "Tutte" porta all'elenco completo.
 */
export default function LogPrenotazioni({ bookings, units, n = 5, scuro, compatto, onApri }: {
  bookings: Booking[]; units: Unit[]; n?: number; scuro?: boolean; compatto?: boolean; onApri: (b: Booking) => void
}) {
  const righe = ultimePrenotazioni(bookings, n)
  const nome = (id: string) => (units.find((u) => u.id === id)?.label ?? '').replace(/^Camera /, 'Cam. ').replace(/^Appartamento /, 'App. ')
  const testo = scuro ? 'text-[#f4f6fa]' : 'text-ink'
  const tenue = scuro ? 'cc-tenue' : 'text-stone-500'
  return (
    <div className="flex flex-col min-h-0 h-full">
      <ul className="flex-1 min-h-0 overflow-y-auto space-y-1.5">
        {righe.length === 0 && <li className={`${tenue} text-sm px-1`}>Nessuna prenotazione ancora.</li>}
        {righe.map((b) => (
          <li key={b.id}>
            <button onClick={() => onApri(b)}
              className={`w-full text-left rounded-xl grid grid-cols-[auto_1fr_auto] gap-x-2.5 items-center ${compatto ? 'px-2.5 py-1.5' : 'px-3 py-2'} ${
                scuro ? 'cc-card' : 'bg-superficie border border-sabbia hover:bg-notte-50'}`}>
              <span className={`row-span-2 w-2 h-2 rounded-full ${PUNTO[b.status]}`} aria-hidden />
              <span className={`font-bold ${compatto ? 'text-[12.5px]' : 'text-[13px]'} ${testo} truncate`}>
                {b.guestName} <span className={`font-semibold ${tenue}`}>· {nome(b.unitId)}</span>
              </span>
              <span className={`text-[11.5px] font-bold ${testo} text-right whitespace-nowrap`}>{b.prezzo != null ? euro(b.prezzo) : 'senza prezzo'}</span>
              <span className={`${tenue} text-[11px] truncate`}>
                {giorno(b.checkIn)} → {giorno(b.checkOut)} · {STATO[b.status]}
              </span>
              <span className={`${tenue} text-[10.5px] text-right whitespace-nowrap`}>{quando(b.creataIl)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Link to="/albergo/prenotazioni"
        className={`shrink-0 mt-1.5 px-1 min-h-8 flex items-center justify-between text-[12px] font-bold ${scuro ? 'text-[#cfd8e6]' : 'text-marca'}`}>
        Elenco completo delle prenotazioni
        <span className={`inline-flex items-center gap-1 ${scuro ? 'text-[#f3c27a]' : ''}`}>{bookings.length} · Apri <ArrowRight size={14} aria-hidden /></span>
      </Link>
    </div>
  )
}
