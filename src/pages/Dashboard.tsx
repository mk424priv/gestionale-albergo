import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useStruttura } from '../store/struttura'
import { useBookings, checkInsOn, checkOutsOn, presentOn } from '../store/bookings'
import { camereOf, appartamentiOf, type Unit } from '../data/units'
import { addDays, formatLong, formatShort, nights, todayISO } from '../lib/dates'
import { roomDay, ROOM_STATUS_META, type RoomDay, type RoomStatus } from '../lib/roomStatus'
import { STATUS_META } from '../types'
import { daComunicare } from '../lib/alloggiati/giornata'

/** "Camera 12" → "12", "Appartamento B" → "B". */
function shortLabel(u: Unit): string {
  const last = u.label.trim().split(/\s+/).pop()
  return last && last.length <= 4 ? last : u.label.slice(0, 3)
}

const LEGEND: RoomStatus[] = ['libera', 'arrivo', 'occupata', 'partenza', 'cambio']

export default function Dashboard() {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const today = todayISO()
  const [selected, setSelected] = useState<Unit | null>(null)

  const days = useMemo(() => {
    const m = new Map<string, RoomDay>()
    for (const u of struttura.units) m.set(u.id, roomDay(bookings, u.id, today))
    return m
  }, [bookings, struttura.units, today])

  const arrivi = checkInsOn(bookings, today).length
  const partenze = checkOutsOn(bookings, today).length
  const occupate = presentOn(bookings, today).length
  const schedine = daComunicare(bookings, today) + daComunicare(bookings, addDays(today, -1))
  const totale = struttura.units.length
  const occupazione = totale ? Math.round((occupate / totale) * 100) : 0

  const camere = camereOf(struttura.units)
  const appartamenti = appartamentiOf(struttura.units)

  return (
    <div className="pb-10 max-w-3xl mx-auto">
      {/* Intestazione del giorno */}
      <div className="px-4 pt-4">
        <p className="text-sm text-slate-500">{formatLong(today)}</p>
        <div className="mt-2 grid grid-cols-4 gap-2 text-center">
          <Kpi value={`${occupazione}%`} label="occupazione" />
          <Kpi value={occupate} label="occupate" />
          <Kpi value={arrivi} label="arrivi" />
          <Kpi value={partenze} label="partenze" />
        </div>
      </div>

      {/* Mappa delle unità */}
      {struttura.moduli.albergo && (
        <section className="mx-4 mt-4 rounded-2xl border-2 border-teal-500/60 bg-teal-50/40 p-3">
          <h2 className="font-bold text-slate-700">Camere oggi</h2>

          {camere.length > 0 && (
            <RoomGrid units={camere} days={days} onSelect={setSelected} />
          )}
          {appartamenti.length > 0 && (
            <>
              <p className="mt-3 mb-1 text-xs font-semibold text-slate-500">Appartamenti</p>
              <RoomGrid units={appartamenti} days={days} onSelect={setSelected} />
            </>
          )}

          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
            {LEGEND.map((s) => (
              <span key={s} className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <span className={`w-2 h-2 rounded-full ${ROOM_STATUS_META[s].dot}`} />
                {ROOM_STATUS_META[s].label}
              </span>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Tocca una camera per vedere l'ospite.
          </p>
        </section>
      )}

      {/* Riquadri */}
      <div className="px-4 mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Tile to="/albergo/incassi" icon="💶" title="Incassi e fatturato" lines={['Oggi, mese e anno', 'Occupazione e prezzo medio']} soon />
        {struttura.moduli.ristorante && (
          <Tile to="/ristorante" icon="🍽️" title="Ristorante" lines={['Coperti e incasso di oggi', 'Allergeni e HACCP']} soon />
        )}
        <Tile icon="🧾" title="Spese" lines={['Uscite del mese', 'Spese fisse in arrivo']} soon />
        <Tile icon="🏛️" title="Tasse e debiti" lines={['F24 nei prossimi 30 giorni', 'Proiezione a fine anno']} soon />
        <Tile
          to="/adempimenti"
          icon="🛂"
          title="Adempimenti"
          lines={[
            schedine === 0
              ? 'Schedine in regola'
              : `${schedine} ${schedine === 1 ? 'arrivo' : 'arrivi'} da comunicare alla Questura`,
            'Alloggiati Web, ISTAT, soggiorno',
          ]}
          alert={schedine > 0}
        />
        <Tile icon="📈" title="Prezzi suggeriti" lines={['Notti da alzare o scontare', 'Prossimi 60 giorni']} soon />
      </div>

      {selected && (
        <RoomSheet
          unit={selected}
          day={days.get(selected.id)!}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

function Kpi({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 py-2">
      <p className="text-lg font-bold text-slate-800 leading-tight">{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  )
}

function RoomGrid({
  units,
  days,
  onSelect,
}: {
  units: Unit[]
  days: Map<string, RoomDay>
  onSelect: (u: Unit) => void
}) {
  return (
    <div className="mt-2 grid grid-cols-7 gap-1.5">
      {units.map((u) => {
        const d = days.get(u.id)!
        const meta = ROOM_STATUS_META[d.status]
        return (
          <button
            key={u.id}
            onClick={() => onSelect(u)}
            aria-label={`${u.label}: ${meta.label}`}
            className={`aspect-square rounded-lg border-2 flex items-center justify-center text-sm font-bold active:scale-95 transition-transform ${meta.cell}`}
          >
            {shortLabel(u)}
          </button>
        )
      })}
    </div>
  )
}

function Tile({
  to,
  icon,
  title,
  lines,
  soon,
  alert,
}: {
  to?: string
  icon: string
  title: string
  lines: string[]
  soon?: boolean
  alert?: boolean
}) {
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className="text-lg">{icon}</span>
        <p className="font-semibold text-slate-800 text-sm leading-tight">{title}</p>
        {alert && <span className="ml-auto w-2.5 h-2.5 rounded-full bg-rose-500" />}
      </div>
      {lines.map((l) => (
        <p key={l} className="text-xs text-slate-500 mt-1 leading-snug">{l}</p>
      ))}
      {soon && (
        <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          In arrivo
        </p>
      )}
    </>
  )
  const cls = `block rounded-2xl bg-white border p-3 shadow-sm ${
    alert ? 'border-rose-200' : 'border-slate-200'
  } ${soon ? 'opacity-70' : ''}`
  return to ? (
    <Link to={to} className={`${cls} active:bg-slate-50`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function RoomSheet({
  unit,
  day,
  onClose,
}: {
  unit: Unit
  day: RoomDay
  onClose: () => void
}) {
  const meta = ROOM_STATUS_META[day.status]
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5">
        <div className="flex items-center gap-2">
          <h2 className="font-bold text-lg text-slate-800">{unit.label}</h2>
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${meta.cell}`}>
            {meta.label}
          </span>
          <button onClick={onClose} aria-label="Chiudi" className="ml-auto p-1.5 rounded-lg text-slate-400 active:bg-slate-100">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <p className="text-xs text-slate-500">{unit.postiLetto} posti letto</p>

        <div className="mt-4 space-y-3">
          {day.leaving && <GuestRow title="In partenza oggi" b={day.leaving} />}
          {day.current && (
            <GuestRow
              title={day.current.checkIn === todayISO() ? 'In arrivo oggi' : 'Ospite presente'}
              b={day.current}
            />
          )}
          {day.current?.checkIn === todayISO() && (
            <Link
              to={`/albergo/checkin/${day.current.id}`}
              className="block text-center py-2.5 rounded-xl font-semibold text-teal-700 bg-teal-50 border border-teal-200"
            >
              Check-in ospiti {day.current.ospiti?.length ? `(${day.current.ospiti.length})` : ''}
            </Link>
          )}
          {!day.current && !day.leaving && (
            <p className="text-sm text-slate-500">Nessun ospite oggi.</p>
          )}
        </div>

        <Link
          to="/albergo/prenotazioni"
          className="mt-5 block text-center py-3 rounded-xl font-semibold text-white bg-teal-600 active:bg-teal-700"
        >
          Vai alle prenotazioni
        </Link>
      </div>
    </div>
  )
}

function GuestRow({ title, b }: { title: string; b: NonNullable<RoomDay['current']> }) {
  const st = STATUS_META[b.status]
  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</p>
      <p className="font-semibold text-slate-800">{b.guestName}</p>
      <p className="text-xs text-slate-500">
        {formatShort(b.checkIn)} → {formatShort(b.checkOut)} · {nights(b.checkIn, b.checkOut)} notti · {st.label}
      </p>
      {b.phone && (
        <a href={`tel:${b.phone}`} className="text-xs text-teal-600 font-medium">📞 {b.phone}</a>
      )}
    </div>
  )
}
