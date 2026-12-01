import type { Booking } from '../../types'
import { nomePiano, perPiano, type Unit } from '../../data/units'
import { addDays, formatShort, nights } from '../../lib/dates'
import { euro } from '../../lib/periodo'
import { roomDay, ROOM_STATUS_META } from '../../lib/roomStatus'
import { useMedia } from '../../lib/useMedia'

/**
 * Mappa 2D dell'edificio per il giorno scelto: un piano per riga, dal più alto
 * al piano terra. Ogni camera porta scritto tutto quello che serve sapere quel
 * giorno; il resto si apre con un clic. Riempie lo spazio disponibile senza
 * far scorrere la pagina.
 */
export default function MappaPiani({ units, bookings, day, onSelect, onAggiungi }: {
  units: Unit[]
  bookings: Booking[]
  day: string
  onSelect: (u: Unit) => void
  onAggiungi: (piano: number) => void
}) {
  const telefono = useMedia('(max-width: 639px)')
  const piani = perPiano(units)
  const larghezza = Math.max(...piani.map((p) => p.units.length + 1), 1)
  const colonne = telefono ? 4 : Math.min(larghezza, 9)

  return (
    <div className="h-full min-h-0 flex flex-col gap-1.5 sm:gap-2">
      {piani.map(({ piano, units: us }) => {
        const righe = Math.ceil((us.length + 1) / colonne)
        return (
          <section key={piano} className="min-h-0 flex flex-col sm:flex-row gap-1 sm:gap-2" style={{ flex: `${righe} 1 0` }}>
            <h3 className="shrink-0 sm:w-20 flex sm:flex-col items-center sm:items-start sm:justify-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
              {nomePiano(piano)}
            </h3>
            <div className="flex-1 min-h-0 grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${colonne}, minmax(0, 1fr))`, gridAutoRows: '1fr' }}>
              {us.map((u) => (
                <Camera key={u.id} u={u} bookings={bookings} day={day} onClick={() => onSelect(u)} />
              ))}
              <button onClick={() => onAggiungi(piano)} aria-label={`Aggiungi una camera al ${nomePiano(piano)}`} title="Aggiungi camera"
                className="rounded-xl border-2 border-dashed border-slate-200 text-slate-300 hover:text-teal-600 hover:border-teal-400 text-xl">
                +
              </button>
            </div>
          </section>
        )
      })}
    </div>
  )
}

function numero(u: Unit): string {
  const last = u.label.trim().split(/\s+/).pop()
  return last && last.length <= 4 ? last : u.label.slice(0, 3)
}

function Camera({ u, bookings, day, onClick }: { u: Unit; bookings: Booking[]; day: string; onClick: () => void }) {
  const d = roomDay(bookings, u.id, day)
  const meta = ROOM_STATUS_META[d.status]
  const b = d.current
  const via = d.leaving
  const saldo = (x?: Booking) => (x ? (x.prezzo ?? 0) - (x.incassato ?? 0) : 0)
  const daPagare = saldo(b) > 0 || saldo(via) > 0
  // Schedina Questura: va inviata per gli arrivi di oggi e di ieri.
  const schedina = b && (b.checkIn === day || b.checkIn === addDays(day, -1)) ? (b.alloggiati ? 'ok' : 'manca') : null
  const ospiti = b?.ospiti?.length ?? 0
  const notti = b ? nights(day, b.checkOut) : 0

  return (
    <button onClick={onClick} aria-label={`${u.label}: ${meta.label}${b ? ', ' + b.guestName : ''}`}
      className={`relative min-h-0 min-w-0 overflow-hidden rounded-xl border-2 px-1.5 py-1 sm:px-2 sm:py-1.5 text-left flex flex-col hover:shadow-md hover:-translate-y-px transition ${meta.cell}`}>
      <span className="flex items-baseline gap-1">
        <span className="num text-lg sm:text-2xl leading-none">{numero(u)}</span>
        {b && b.status !== 'confermata' && <span title="Non confermata" className="text-xs">⏳</span>}
        <span className="ml-auto text-[10px] font-semibold opacity-60" title={`${u.postiLetto} posti letto`}>{u.postiLetto}🛏</span>
      </span>

      <span className="mt-0.5 min-h-0 flex-1 flex flex-col justify-center text-[11px] sm:text-[13px] font-semibold leading-tight">
        {via && <span className="truncate opacity-75" title={`In partenza: ${via.guestName}`}>↗ {via.guestName}</span>}
        {b && <span className="truncate" title={b.guestName}>{via ? '↘ ' : ''}{b.guestName}</span>}
        {!b && !via && <span className="text-slate-300 font-medium">Libera</span>}
        {/* Su schermi grandi la camera ha spazio: date, stato e saldo scritti per esteso. */}
        {b && (
          <span className="hidden sm:block mt-1 text-[11px] font-medium opacity-75 truncate">
            {formatShort(b.checkIn)} → {formatShort(b.checkOut)}
          </span>
        )}
        {(b || via) && (
          <span className="hidden sm:block text-[11px] font-medium opacity-75 truncate">
            {meta.label}{daPagare ? ` · da incassare ${euro(saldo(b) + saldo(via))}` : ''}
          </span>
        )}
      </span>

      {(b || via) && (
        <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold leading-none">
          {b?.checkIn === day && <span title="Arriva oggi">🛬</span>}
          {via && <span title="Parte oggi">🛫</span>}
          {b && notti > 0 && <span title={`${notti} notti alla partenza`} className="opacity-80">🌙{notti}</span>}
          {ospiti > 0 && <span title={`${ospiti} ospiti registrati`} className="hidden sm:inline opacity-80">👥{ospiti}</span>}
          <span className="ml-auto flex gap-0.5">
            {daPagare && <span title="Saldo da incassare" className="px-1 rounded bg-amber-400 text-white">€</span>}
            {schedina === 'manca' && <span title="Schedina Questura da inviare" className="px-1 rounded bg-rose-600 text-white">Q</span>}
            {schedina === 'ok' && <span title="Schedina Questura inviata" className="px-1 rounded bg-emerald-600 text-white">Q✓</span>}
          </span>
        </span>
      )}
    </button>
  )
}
