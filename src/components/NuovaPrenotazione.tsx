import { useState, type ReactNode } from 'react'
import { camereOf, appartamentiOf } from '../data/units'
import { useStruttura } from '../store/struttura'
import type { Booking, BookingStatus } from '../types'
import { STATUS_META } from '../types'
import { addDays, nights } from '../lib/dates'
import { useBookings, hasOverlap } from '../store/bookings'
import { occupazioneDel, TARIFFE_PREDEFINITE, totaleSuggerito } from '../lib/gestione'

interface Props {
  defaultDate: string
  onClose: () => void
  /** Se presente, la finestra modifica questa prenotazione invece di crearne una. */
  booking?: Booking
  /** Unità già scelta (dalla camera cliccata in dashboard). */
  unitId?: string
}

const STATUSES: BookingStatus[] = ['confermata', 'opzione', 'in_attesa']

export default function NuovaPrenotazione({ defaultDate, onClose, booking, unitId: unitaIniziale }: Props) {
  const { bookings, addBooking, updateBooking } = useBookings()
  const { struttura } = useStruttura()
  const CAMERE = camereOf(struttura.units)
  const APPARTAMENTI = appartamentiOf(struttura.units)

  const [unitId, setUnitId] = useState(booking?.unitId ?? unitaIniziale ?? '')
  const [guestName, setGuestName] = useState(booking?.guestName ?? '')
  const [checkIn, setCheckIn] = useState(booking?.checkIn ?? defaultDate)
  const [checkOut, setCheckOut] = useState(booking?.checkOut ?? addDays(defaultDate, 1))
  const [phone, setPhone] = useState(booking?.phone ?? '')
  const [email, setEmail] = useState(booking?.email ?? '')
  const [notes, setNotes] = useState(booking?.notes ?? '')
  const [status, setStatus] = useState<BookingStatus>(booking?.status ?? 'confermata')
  const [prezzo, setPrezzo] = useState(booking?.prezzo != null ? String(booking.prezzo) : '')
  const [incassato, setIncassato] = useState(booking?.incassato != null ? String(booking.incassato) : '')
  const statuses = booking && !STATUSES.includes(booking.status) ? [...STATUSES, booking.status] : STATUSES
  const [error, setError] = useState('')

  const n = nights(checkIn, checkOut)
  const unita = struttura.units.find((u) => u.id === unitId)
  const suggerito = unita && n > 0 && n <= 60
    ? totaleSuggerito(struttura.tariffe ?? TARIFFE_PREDEFINITE, unita.type, checkIn, checkOut, (g) => occupazioneDel(bookings, struttura.units.length, g))
    : null

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!unitId) return setError('Seleziona un’unità.')
    if (!guestName.trim()) return setError('Inserisci il nome dell’ospite.')
    if (n <= 0) return setError('La data di check-out deve essere dopo il check-in.')
    if (hasOverlap(bookings, unitId, checkIn, checkOut, booking?.id)) {
      return setError('Quell’unità è già occupata in quelle date.')
    }

    const num = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')))
    const p = num(prezzo)
    const inc = num(incassato)
    if ((p != null && !(p >= 0)) || (inc != null && !(inc >= 0))) {
      return setError('Prezzo e importo incassato devono essere numeri positivi.')
    }

    const dati: Omit<Booking, 'id'> = {
      unitId,
      guestName: guestName.trim(),
      checkIn,
      checkOut,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      notes: notes.trim() || undefined,
      status,
      prezzo: p,
      incassato: inc,
    }
    if (booking) updateBooking(booking.id, dati)
    else addBooking(dati)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      <form
        onSubmit={submit}
        className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-superficie rounded-t-3xl sm:rounded-3xl shadow-2xl"
      >
        <div className="sticky top-0 bg-superficie px-5 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="font-bold text-lg text-stone-800">{booking ? 'Modifica prenotazione' : 'Nuova prenotazione'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="p-1.5 rounded-lg text-stone-500 active:bg-stone-100"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Unità */}
          <Field label="Unità">
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="input"
            >
              <option value="">— Scegli —</option>
              <optgroup label="Camere">
                {CAMERE.map((u) => (
                  <option key={u.id} value={u.id}>{u.label}</option>
                ))}
              </optgroup>
              <optgroup label="Appartamenti">
                {APPARTAMENTI.map((u) => (
                  <option key={u.id} value={u.id}>{u.label}</option>
                ))}
              </optgroup>
            </select>
          </Field>

          {/* Ospite */}
          <Field label="Ospite">
            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Nome e cognome"
              className="input"
            />
          </Field>

          {/* Date */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Check-in">
              <input
                type="date"
                value={checkIn}
                onChange={(e) => {
                  setCheckIn(e.target.value)
                  if (e.target.value >= checkOut) setCheckOut(addDays(e.target.value, 1))
                }}
                className="input"
              />
            </Field>
            <Field label="Check-out">
              <input
                type="date"
                value={checkOut}
                min={addDays(checkIn, 1)}
                onChange={(e) => setCheckOut(e.target.value)}
                className="input"
              />
            </Field>
          </div>
          {n > 0 && (
            <p className="text-xs text-stone-500 -mt-2">
              {n} {n === 1 ? 'notte' : 'notti'}
            </p>
          )}

          {/* Contatti */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Telefono">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+39…"
                className="input"
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="opzionale"
                className="input"
              />
            </Field>
          </div>

          {/* Importi */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Prezzo totale (€)">
              <input type="number" inputMode="decimal" min={0} step="0.01" value={prezzo} onChange={(e) => setPrezzo(e.target.value)} placeholder="es. 240" className="input" />
            </Field>
            <Field label="Già incassato (€)">
              <input type="number" inputMode="decimal" min={0} step="0.01" value={incassato} onChange={(e) => setIncassato(e.target.value)} placeholder="caparra o saldo" className="input" />
            </Field>
          </div>
          {suggerito != null && (
            <p className="-mt-1 text-sm text-stone-500 flex flex-wrap items-center gap-2">
              Prezzo suggerito per {n} {n === 1 ? 'notte' : 'notti'}: <strong className="text-marca">{suggerito.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}</strong>
              {String(suggerito) !== prezzo && (
                <button type="button" onClick={() => setPrezzo(String(suggerito))} className="h-8 px-3 rounded-full border border-sabbia text-xs font-bold text-marca hover:bg-notte-50">Usa questo prezzo</button>
              )}
            </p>
          )}

          {/* Note */}
          <Field label="Note">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Richieste particolari, orari…"
              className="input resize-none"
            />
          </Field>

          {/* Stato */}
          <Field label="Stato">
            <div className="flex gap-2">
              {statuses.map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`flex-1 py-2 rounded-xl border text-sm font-medium ${
                    status === s
                      ? STATUS_META[s].chip
                      : 'bg-superficie text-stone-500 border-stone-200'
                  }`}
                >
                  {STATUS_META[s].label}
                </button>
              ))}
            </div>
          </Field>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="sticky bottom-0 bg-superficie px-5 py-4 border-t border-stone-100 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl font-semibold text-stone-600 bg-stone-100 active:bg-stone-200"
          >
            Annulla
          </button>
          <button
            type="submit"
            className="flex-1 py-3 rounded-xl font-semibold text-white bg-notte-600 active:bg-notte-700"
          >
            Salva
          </button>
        </div>
      </form>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-stone-500 mb-1">{label}</span>
      {children}
    </label>
  )
}
