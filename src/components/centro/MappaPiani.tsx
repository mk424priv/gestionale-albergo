import { Plus } from 'lucide-react'
import type { Booking } from '../../types'
import { nomePiano, perPiano, type Unit } from '../../data/units'
import { addDays, fromISO, nights } from '../../lib/dates'
import { roomDay, ROOM_STATUS_META, type RoomStatus } from '../../lib/roomStatus'
import { useMedia } from '../../lib/useMedia'

const OCCUPATE: RoomStatus[] = ['occupata', 'arrivo', 'cambio']

/**
 * Mappa dell'edificio per il giorno scelto: un piano per fascia, dal più alto
 * al piano terra. Ogni camera porta scritto lo stato, l'ospite, le date e le
 * etichette di quello che c'è da fare (saldo, Questura, pulizie). Riempie lo
 * spazio disponibile senza far scorrere la pagina.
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
  const tabletVerticale = useMedia('(max-width: 899px)')
  const colonne = telefono || tabletVerticale ? 4 : Math.min(larghezza, 8)

  return (
    <div className="h-full min-h-0 flex flex-col gap-1.5 sm:gap-2.5 sm:rounded-[20px] sm:bg-superficie sm:border sm:border-sabbia sm:px-4 sm:py-3">
      {piani.map(({ piano, units: us }) => {
        const righe = Math.ceil((us.length + 1) / colonne)
        const occupate = us.filter((u) => OCCUPATE.includes(roomDay(bookings, u.id, day).status)).length
        return (
          <section key={piano} className="min-h-0 flex flex-col gap-1 sm:gap-1.5" style={{ flex: `${righe} 1 0` }}>
            <h2 className="shrink-0 flex items-baseline gap-2.5 text-[12px] sm:text-base text-marca">
              <span className="font-sans sm:font-display font-bold sm:font-semibold">{nomePiano(piano)}</span>
              <span className="font-sans text-[11px] sm:text-xs font-medium text-stone-500">{occupate} occupate su {us.length}</span>
              <span className="hidden sm:block flex-1 h-px bg-sabbia self-center" />
            </h2>
            <div className="flex-1 min-h-0 grid gap-1.5 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${colonne}, minmax(0, 1fr))`, gridAutoRows: '1fr' }}>
              {us.map((u) => (
                <Camera key={u.id} u={u} bookings={bookings} day={day} compatta={telefono} onClick={() => onSelect(u)} />
              ))}
              <button onClick={() => onAggiungi(piano)} aria-label={`Aggiungi una camera: ${nomePiano(piano)}`}
                className="min-h-0 rounded-xl sm:rounded-2xl border-2 border-dashed border-sabbia text-stone-500 hover:text-marca hover:border-notte-300 flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-semibold">
                <Plus size={18} aria-hidden />
                <span>Aggiungi</span>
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

interface Etichetta { testo: string; breve: string; tono: 'giallo' | 'rosso' | 'verde' | 'neutro' | 'blu' }

const TONI: Record<Etichetta['tono'], string> = {
  giallo: 'bg-(--h-fbebcd) text-(--h-8a4b07)',
  rosso: 'bg-(--h-fbe2df) text-(--h-a3291c)',
  verde: 'bg-(--h-e3f3e8) text-(--h-1e6b43)',
  neutro: 'bg-(--h-f1ece4) text-(--h-5b5040)',
  blu: 'bg-(--h-dcebf7) text-(--h-1f4e79)',
}

const giorno = (iso: string) => fromISO(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })
const euro0 = (n: number) => `${Math.round(n).toLocaleString('it-IT')} €`

function Camera({ u, bookings, day, compatta, onClick }: { u: Unit; bookings: Booking[]; day: string; compatta: boolean; onClick: () => void }) {
  const d = roomDay(bookings, u.id, day)
  const meta = ROOM_STATUS_META[d.status]
  const b = d.current
  const via = d.leaving
  const saldo = (x?: Booking) => (x ? Math.max((x.prezzo ?? 0) - (x.incassato ?? 0), 0) : 0)
  const daPagare = saldo(b) + saldo(via)
  // Schedina Questura: va inviata per gli arrivi di oggi e di ieri.
  const schedina = b && (b.checkIn === day || b.checkIn === addDays(day, -1)) ? (b.alloggiati ? 'ok' : 'manca') : null
  const ospiti = b?.ospiti?.length ?? 0
  const notti = b ? nights(b.checkIn, b.checkOut) : 0

  const etichette: Etichetta[] = []
  if (daPagare > 0) etichette.push({ testo: `Saldo ${euro0(daPagare)}`, breve: `Saldo ${euro0(daPagare)}`, tono: 'giallo' })
  if (schedina === 'manca') etichette.push({ testo: 'Questura da inviare', breve: 'Questura', tono: 'rosso' })
  if (schedina === 'ok') etichette.push({ testo: 'Questura inviata', breve: 'Questura ok', tono: 'verde' })
  if (via) etichette.push({ testo: 'Da pulire', breve: 'Da pulire', tono: 'neutro' })
  if (b && b.status === 'opzione') etichette.push({ testo: 'Opzione', breve: 'Opzione', tono: 'blu' })
  if (b && (b.status === 'in_attesa' || b.status === 'da_confermare')) etichette.push({ testo: 'Da confermare', breve: 'Da confermare', tono: 'giallo' })

  const sotto = b
    ? `${giorno(b.checkIn)} → ${giorno(b.checkOut)} · ${ospiti > 0 ? `${ospiti} ${ospiti === 1 ? 'ospite' : 'ospiti'}` : `${notti} ${notti === 1 ? 'notte' : 'notti'}`}`
    : via ? `Parte oggi` : `${u.postiLetto} posti letto`

  if (compatta) {
    const cognome = (n: string) => n.trim().split(/\s+/).slice(-1)[0]
    const e = etichette[0]
    return (
      <button onClick={onClick} aria-label={`${u.label}: ${meta.label}${b ? ', ' + b.guestName : ''}`}
        className={`min-h-0 min-w-0 overflow-hidden rounded-xl border px-1.5 py-1 text-left flex flex-col gap-px ${meta.cell}`}>
        <span className="shrink-0 flex items-baseline gap-1">
          <span className="num text-[15px] text-marca leading-tight">{numero(u)}</span>
          <span className={`ml-auto text-[9px] font-extrabold uppercase px-1 rounded ${meta.pill}`}>{meta.label}</span>
        </span>
        <span className={`shrink-0 text-[11.5px] font-bold truncate ${b ? 'text-ink' : 'text-stone-500'}`}>
          {b ? cognome(b.guestName) : via ? cognome(via.guestName) : `${u.postiLetto} posti`}
        </span>
        <span className="shrink-0 text-[10px] text-stone-500 truncate">{b ? `fino al ${giorno(b.checkOut)}` : via ? 'parte oggi' : ''}</span>
        <span className="flex-1" />
        {e && <span className={`shrink-0 self-start max-w-full truncate text-[9.5px] font-bold px-1 rounded ${TONI[e.tono]}`}>{e.breve}</span>}
      </button>
    )
  }

  return (
    <button onClick={onClick} aria-label={`${u.label}: ${meta.label}${b ? ', ' + b.guestName : ''}`}
      className={`min-h-0 min-w-0 overflow-hidden rounded-2xl border px-3 py-2 text-left flex flex-col gap-0.5 hover:shadow-md hover:-translate-y-px transition ${meta.cell}`}>
      <span className="shrink-0 flex items-center gap-1.5">
        <span className="num text-[19px] text-marca leading-tight">{numero(u)}</span>
        <span className={`ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${meta.pill}`}>{meta.label}</span>
      </span>
      {via && b && <span className="shrink-0 text-xs text-stone-500 truncate" title={`Parte oggi: ${via.guestName}`}>Parte: {via.guestName}</span>}
      <span className={`shrink-0 text-sm font-bold truncate ${b || via ? 'text-ink' : 'text-stone-500'}`} title={b?.guestName ?? via?.guestName}>
        {b ? b.guestName : via ? via.guestName : 'Nessun ospite'}
      </span>
      <span className="shrink-0 text-xs text-stone-500 truncate">{sotto}</span>
      <span className="flex-1 min-h-0" />
      {etichette.length > 0 && (
        <span className="shrink-0 flex flex-wrap gap-1 overflow-hidden max-h-[2.6rem]">
          {etichette.map((e) => (
            <span key={e.testo} className={`text-[11px] font-bold px-1.5 py-px rounded-full whitespace-nowrap ${TONI[e.tono]}`}>{e.testo}</span>
          ))}
        </span>
      )}
    </button>
  )
}
