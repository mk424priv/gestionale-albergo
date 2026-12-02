import { Plus } from 'lucide-react'
import type { Booking } from '../../types'
import { nomePiano, perPiano, type Unit } from '../../data/units'
import { addDays, fromISO } from '../../lib/dates'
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

const cognomeNome = (n: string) => {
  const t = n.trim().split(/\s+/)
  return t.length > 1 ? `${t[t.length - 1]} ${t.slice(0, -1).join(' ')}` : n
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
  const prossimo = bookings
    .filter((x) => x.unitId === u.id && x.checkIn > day)
    .sort((x, y) => x.checkIn.localeCompare(y.checkIn))[0]

  const etichette: Etichetta[] = []
  if (daPagare > 0) etichette.push({ testo: `Saldo ${euro0(daPagare)}`, breve: `Saldo ${euro0(daPagare)}`, tono: 'giallo' })
  if (schedina === 'manca') etichette.push({ testo: 'Questura da inviare', breve: 'Questura', tono: 'rosso' })
  if (schedina === 'ok') etichette.push({ testo: 'Questura inviata', breve: 'Questura ok', tono: 'verde' })
  if (via) etichette.push({ testo: 'Da pulire', breve: 'Da pulire', tono: 'neutro' })
  if (b && b.status === 'opzione') etichette.push({ testo: 'Opzione', breve: 'Opzione', tono: 'blu' })
  if (b && (b.status === 'in_attesa' || b.status === 'da_confermare')) etichette.push({ testo: 'Da confermare', breve: 'Da confermare', tono: 'giallo' })

  const nomeB = b ? cognomeNome(b.guestName) : via ? cognomeNome(via.guestName) : ''
  const proxTesto = prossimo ? `${cognomeNome(prossimo.guestName)}` : ''
  const proxDate = prossimo ? `dal ${giorno(prossimo.checkIn)} al ${giorno(prossimo.checkOut)}` : ''
  const stato = d.status === 'libera' ? '' : meta.label
  const classi = `camera ${d.status}`

  if (compatta) {
    const e = etichette[0]
    return (
      <button onClick={onClick} aria-label={`${u.label}: ${meta.label}${b ? ', ' + b.guestName : ''}`}
        className={`${classi} min-h-0 min-w-0 overflow-hidden rounded-xl border px-1.5 py-1 text-left flex flex-col gap-px ${meta.cell}`}>
        <span className="shrink-0 flex items-baseline gap-1">
          <span className="num text-[19px] text-marca leading-tight">{numero(u)}</span>
          {stato && <span className={`ml-auto text-[9px] font-extrabold uppercase px-1 rounded ${meta.pill}`}>{stato}</span>}
        </span>
        {(b || via) && <span className="shrink-0 text-[11.5px] font-bold truncate text-ink">{nomeB}</span>}
        {b && <span className="shrink-0 text-[10px] t-mu text-stone-500 truncate">{giorno(b.checkIn)} → {giorno(b.checkOut)}</span>}
        {!b && via && <span className="shrink-0 text-[10px] t-mu text-stone-500 truncate">parte oggi</span>}
        {e && <span className={`shrink-0 self-start max-w-full truncate text-[9.5px] font-bold px-1 rounded ${TONI[e.tono]}`}>{e.breve}</span>}
        <span className="flex-1" />
        {prossimo && <span className="shrink-0 text-[9.5px] t-mu text-stone-500 truncate">Poi <b className="text-ink">{cognomeNome(prossimo.guestName).split(' ')[0]}</b> {giorno(prossimo.checkIn)}</span>}
      </button>
    )
  }

  return (
    <button onClick={onClick} aria-label={`${u.label}: ${meta.label}${b ? ', ' + b.guestName : ''}`}
      className={`${classi} min-h-0 min-w-0 overflow-hidden rounded-2xl border px-3 py-2 text-left flex flex-col gap-0.5 hover:shadow-md hover:-translate-y-px transition ${meta.cell}`}>
      <span className="shrink-0 flex items-center gap-1.5">
        <span className="num text-[24px] text-marca leading-tight">{numero(u)}</span>
        {stato && <span className={`ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${meta.pill}`}>{stato}</span>}
      </span>
      {via && b && <span className="shrink-0 text-xs t-mu text-stone-500 truncate">Parte: {cognomeNome(via.guestName)}</span>}
      {(b || via) && <span className="shrink-0 text-sm font-bold truncate text-ink" title={b?.guestName ?? via?.guestName}>{nomeB}</span>}
      {b && <span className="shrink-0 text-xs t-mu text-stone-500 truncate">Arrivo {b.checkIn === day ? 'oggi' : giorno(b.checkIn)} · fino al {giorno(b.checkOut)}</span>}
      {!b && via && <span className="shrink-0 text-xs t-mu text-stone-500 truncate">Parte oggi</span>}
      {etichette.length > 0 && (
        <span className="shrink-0 flex flex-wrap gap-1 overflow-hidden max-h-[2.6rem] mt-0.5">
          {etichette.map((e) => (
            <span key={e.testo} className={`text-[11px] font-bold px-1.5 py-px rounded-full whitespace-nowrap ${TONI[e.tono]}`}>{e.testo}</span>
          ))}
        </span>
      )}
      <span className="flex-1 min-h-0" />
      {prossimo && (
        <span className="shrink-0 border-t border-sabbia pt-1 text-[11.5px] leading-tight t-mu text-stone-500 min-w-0">
          <span className="block truncate">Prossimo: <b className="text-ink">{proxTesto}</b></span>
          <span className="block truncate">{proxDate}</span>
        </span>
      )}
    </button>
  )
}
