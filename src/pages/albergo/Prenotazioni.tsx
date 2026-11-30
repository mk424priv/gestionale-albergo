import { useMemo, useState } from 'react'
import { useStruttura } from '../../store/struttura'
import type { Booking } from '../../types'
import { STATUS_META } from '../../types'
import {
  addDays,
  formatLong,
  formatShort,
  nights,
  todayISO,
} from '../../lib/dates'
import {
  useBookings,
  checkInsOn,
  checkOutsOn,
  presentOn,
} from '../../store/bookings'
import NuovaPrenotazione from '../../components/NuovaPrenotazione'
import { Link } from 'react-router-dom'

export default function Prenotazioni() {
  const { bookings } = useBookings()
  const { struttura } = useStruttura()
  const [day, setDay] = useState(todayISO())
  const [showForm, setShowForm] = useState(false)

  const arrivi = useMemo(() => checkInsOn(bookings, day), [bookings, day])
  const partenze = useMemo(() => checkOutsOn(bookings, day), [bookings, day])
  const presenti = useMemo(() => presentOn(bookings, day), [bookings, day])

  const occupate = presenti.length
  const libere = struttura.units.length - occupate

  return (
    <div className="pb-24">
      {/* Selettore data */}
      <div className="bg-white border-b border-slate-100 px-4 py-3 sticky top-14 z-20">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setDay(addDays(day, -1))}
            aria-label="Giorno precedente"
            className="p-2 rounded-lg text-slate-500 active:bg-slate-100"
          >
            <Chevron dir="left" />
          </button>

          <div className="text-center">
            <p className="font-semibold text-slate-800 leading-tight">
              {formatLong(day)}
            </p>
            {day !== todayISO() && (
              <button
                onClick={() => setDay(todayISO())}
                className="text-xs text-teal-600 font-medium"
              >
                Torna a oggi
              </button>
            )}
          </div>

          <button
            onClick={() => setDay(addDays(day, 1))}
            aria-label="Giorno successivo"
            className="p-2 rounded-lg text-slate-500 active:bg-slate-100"
          >
            <Chevron dir="right" />
          </button>
        </div>

        {/* Disponibilità */}
        <div className="mt-2 flex gap-2 text-sm">
          <span className="flex-1 text-center rounded-lg bg-emerald-50 text-emerald-700 py-1.5 font-medium">
            {libere} libere
          </span>
          <span className="flex-1 text-center rounded-lg bg-rose-50 text-rose-700 py-1.5 font-medium">
            {occupate} occupate
          </span>
        </div>
      </div>

      <div className="p-4 space-y-5 max-w-md mx-auto">
        <Section title="Arrivi (check-in)" icon="🔑" count={arrivi.length} empty="Nessun arrivo oggi">
          {arrivi.map((b) => (
            <BookingCard key={b.id} b={b} />
          ))}
        </Section>

        <Section title="Partenze (check-out)" icon="👋" count={partenze.length} empty="Nessuna partenza oggi">
          {partenze.map((b) => (
            <BookingCard key={b.id} b={b} variant="out" />
          ))}
        </Section>

        <Section title="Presenti in struttura" icon="🛎️" count={presenti.length} empty="Nessun ospite presente">
          {presenti.map((b) => (
            <BookingCard key={b.id} b={b} showRange />
          ))}
        </Section>
      </div>

      {/* FAB nuova prenotazione */}
      <button
        onClick={() => setShowForm(true)}
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 pl-4 pr-5 py-3.5 rounded-full bg-teal-600 text-white font-semibold shadow-lg shadow-teal-900/30 active:bg-teal-700"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nuova
      </button>

      {showForm && (
        <NuovaPrenotazione defaultDate={day} onClose={() => setShowForm(false)} />
      )}
    </div>
  )
}

function Section({
  title,
  icon,
  count,
  empty,
  children,
}: {
  title: string
  icon: string
  count: number
  empty: string
  children: React.ReactNode
}) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-600 mb-2">
        <span>{icon}</span>
        {title}
        <span className="ml-auto text-xs font-semibold text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">
          {count}
        </span>
      </h2>
      {count === 0 ? (
        <p className="text-sm text-slate-400 italic px-1">{empty}</p>
      ) : (
        <div className="space-y-2">{children}</div>
      )}
    </section>
  )
}

function BookingCard({
  b,
  variant,
  showRange,
}: {
  b: Booking
  variant?: 'out'
  showRange?: boolean
}) {
  const { unitById } = useStruttura()
  const unit = unitById(b.unitId)
  const isApt = unit?.type === 'appartamento'
  const meta = STATUS_META[b.status]

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-sm flex items-start gap-3">
      <div
        className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-lg ${
          isApt ? 'bg-amber-50' : 'bg-teal-50'
        }`}
      >
        {isApt ? '🏠' : '🛏️'}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-slate-800 truncate">{b.guestName}</p>
          <span className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${meta.chip}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
        </div>
        <p className="text-sm text-slate-500">{unit?.label}</p>

        {showRange && (
          <p className="text-xs text-slate-400 mt-0.5">
            {formatShort(b.checkIn)} → {formatShort(b.checkOut)} ·{' '}
            {nights(b.checkIn, b.checkOut)} notti
          </p>
        )}
        {variant === 'out' && (
          <p className="text-xs text-slate-400 mt-0.5">
            Arrivato il {formatShort(b.checkIn)}
          </p>
        )}

        {variant !== 'out' && (
          <Link
            to={`/albergo/checkin/${b.id}`}
            className="mr-3 inline-flex items-center gap-1 text-xs text-teal-600 font-medium mt-1"
          >
            🛂 Check-in ospiti{b.ospiti?.length ? ` (${b.ospiti.length})` : ''}
            {b.alloggiati ? ' · inviata' : ''}
          </Link>
        )}
        {b.phone && (
          <a
            href={`tel:${b.phone}`}
            className="inline-flex items-center gap-1 text-xs text-teal-600 font-medium mt-1"
          >
            📞 {b.phone}
          </a>
        )}
      </div>
    </div>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {dir === 'left' ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
    </svg>
  )
}
