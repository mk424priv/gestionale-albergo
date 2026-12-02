import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Move } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import type { Booking } from '../types'
import { addDays, fromISO, nights, todayISO } from '../lib/dates'
import { sposta } from '../lib/gestione'
import RoomPanel from '../components/centro/RoomPanel'
import NuovaPrenotazione from '../components/NuovaPrenotazione'
import { useMedia } from '../lib/useMedia'

const COLORE: Record<Booking['status'], string> = {
  confermata: 'bg-notte-600 text-white',
  opzione: 'bg-(--h-dce6f3) text-marca border border-dashed border-notte-300',
  in_attesa: 'bg-ambra text-su-ambra',
  da_confermare: 'bg-(--h-ebe1f5) text-(--h-5b3a86)',
}
const NOME_STATO: Record<Booking['status'], string> = { confermata: 'Confermata', opzione: 'Opzione', in_attesa: 'In attesa', da_confermare: 'Da confermare' }

interface Trascina { id: string; x0: number; y0: number; dx: number; dy: number; giorni: number; unitId: string }

/**
 * Planning (tableau): camere in righe, giorni in colonne. Le prenotazioni si
 * spostano trascinandole; un clic apre la camera, un clic su un giorno libero
 * crea una prenotazione.
 */
export default function Planning({ interruttore }: { interruttore?: ReactNode }) {
  const { struttura } = useStruttura()
  const { bookings, updateBooking } = useBookings()
  const oggi = todayISO()
  const [inizio, setInizio] = useState(addDays(oggi, -2))
  const [giorniVisti, setGiorniVisti] = useState(21)
  const [drag, setDrag] = useState<Trascina | null>(null)
  const [msg, setMsg] = useState('')
  const [camera, setCamera] = useState<{ unitId: string; giorno: string } | null>(null)
  const [nuova, setNuova] = useState<{ unitId: string; giorno: string } | null>(null)
  const griglia = useRef<HTMLDivElement>(null)
  const units = struttura.units
  const giorni = useMemo(() => Array.from({ length: giorniVisti }, (_, i) => addDays(inizio, i)), [inizio, giorniVisti])
  const fine = addDays(inizio, giorniVisti)
  const visibili = bookings.filter((b) => b.checkIn < fine && inizio < b.checkOut)

  function misure() {
    const el = griglia.current
    if (!el) return { col: 40, row: 44 }
    const cella = el.querySelector<HTMLElement>('[data-cella]')
    return { col: cella?.offsetWidth ?? 40, row: cella?.offsetHeight ?? 44 }
  }

  function inizia(e: React.PointerEvent, b: Booking) {
    if (e.button !== 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ id: b.id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, giorni: 0, unitId: b.unitId })
  }
  function muovi(e: React.PointerEvent) {
    if (!drag) return
    const { col, row } = misure()
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0
    const r0 = units.findIndex((u) => u.id === bookings.find((b) => b.id === drag.id)?.unitId)
    const r = Math.max(0, Math.min(units.length - 1, r0 + Math.round(dy / row)))
    setDrag({ ...drag, dx, dy, giorni: Math.round(dx / col), unitId: units[r].id })
  }
  function lascia(b: Booking) {
    if (!drag) return
    const mosso = Math.abs(drag.dx) > 4 || Math.abs(drag.dy) > 4
    const d = drag
    setDrag(null)
    if (!mosso) return setCamera({ unitId: b.unitId, giorno: b.checkIn < inizio ? inizio : b.checkIn })
    if (d.giorni === 0 && d.unitId === b.unitId) return
    const r = sposta(bookings, b.id, d.unitId, d.giorni)
    if ('errore' in r) { setMsg(r.errore); return }
    updateBooking(b.id, r.patch)
    const u = units.find((x) => x.id === r.patch.unitId)
    setMsg(`${b.guestName} spostato in ${u?.label ?? ''}, dal ${fromISO(r.patch.checkIn).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}.`)
  }

  const telefono = useMedia('(max-width: 639px)')
  const colonne = `${telefono ? '4.25rem' : 'minmax(7.5rem,9rem)'} repeat(${giorniVisti}, minmax(${telefono ? '2.4rem' : '2.6rem'},1fr))`
  const mese = fromISO(inizio).toLocaleDateString('it-IT', telefono ? { month: 'short', year: 'numeric' } : { month: 'long', year: 'numeric' })
  const breve = (l: string) => (telefono ? l.replace(/^Camera /, 'Cam. ').replace(/^Appartamento /, 'App. ') : l)

  return (
    <div className="h-full flex flex-col gap-2 sm:gap-3 mx-auto w-full max-w-[1800px] px-2.5 sm:px-5 py-2 sm:py-3.5">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {interruttore}
        <button onClick={() => setInizio(addDays(inizio, -7))} aria-label="Settimana precedente" className="w-10 h-10 shrink-0 rounded-full border border-sabbia bg-superficie text-marca flex items-center justify-center hover:bg-notte-50"><ChevronLeft size={20} aria-hidden /></button>
        <span className="h-10 px-3 sm:px-4 rounded-full bg-superficie border border-sabbia text-sm font-bold text-marca flex items-center capitalize whitespace-nowrap">{mese}</span>
        <button onClick={() => setInizio(addDays(inizio, 7))} aria-label="Settimana successiva" className="w-10 h-10 shrink-0 rounded-full border border-sabbia bg-superficie text-marca flex items-center justify-center hover:bg-notte-50"><ChevronRight size={20} aria-hidden /></button>
        <button onClick={() => setInizio(addDays(oggi, -2))} className="h-10 px-3 shrink-0 rounded-full text-sm font-bold text-marca bg-notte-50 hover:bg-notte-100">Oggi</button>
        <div className="ml-auto sm:ml-1 inline-flex shrink-0 rounded-full bg-stone-200/70 p-1" role="radiogroup" aria-label="Giorni visibili">
          {[14, 21, 31].map((n) => (
            <button key={n} role="radio" aria-checked={giorniVisti === n} onClick={() => setGiorniVisti(n)}
              aria-label={`${n} giorni`} className={`px-2.5 sm:px-3 py-1.5 rounded-full text-sm font-semibold ${giorniVisti === n ? 'bg-superficie text-marca shadow-sm' : 'text-stone-500'}`}>{n}<span className="hidden sm:inline"> giorni</span></button>
          ))}
        </div>
        <p className="ml-auto hidden 2xl:flex items-center gap-1.5 text-xs text-stone-500"><Move size={14} aria-hidden /> Trascina una prenotazione per cambiare camera o date</p>
      </div>
      <p role="status" className={msg ? 'text-sm font-semibold text-marca' : 'sr-only'}>{msg}</p>

      <div className="flex-1 min-h-0 overflow-auto rounded-2xl border border-sabbia bg-superficie" tabIndex={0} aria-label="Planning delle camere, scorre in orizzontale e in verticale">
        <div ref={griglia} className="relative grid min-w-max" style={{ gridTemplateColumns: colonne }}>
          <div className="sticky top-0 left-0 z-30 bg-superficie border-b border-r border-sabbia" />
          {giorni.map((g) => {
            const d = fromISO(g)
            const fest = d.getDay() === 0 || d.getDay() === 6
            return (
              <div key={g} className={`sticky top-0 z-20 border-b border-sabbia py-1.5 text-center ${g === oggi ? 'bg-(--h-fbe7c6)' : 'bg-superficie'}`}>
                <div className={`text-[10.5px] font-bold uppercase ${fest ? 'text-rose-700' : 'text-stone-500'}`}>{d.toLocaleDateString('it-IT', { weekday: 'short' }).slice(0, 3)}</div>
                <div className="num text-sm text-ink">{d.getDate()}</div>
              </div>
            )
          })}
          {units.map((u, r) => (
            <Riga key={u.id} riga={r + 2} label={breve(u.label)} giorni={giorni} oggi={oggi}
              occupato={(g) => visibili.some((b) => b.unitId === u.id && b.checkIn <= g && g <= b.checkOut)}
              onLibero={(g) => setNuova({ unitId: u.id, giorno: g })} />
          ))}
          {visibili.map((b) => {
            const r = units.findIndex((u) => u.id === b.unitId)
            if (r < 0) return null
            // Dal mezzo del giorno di arrivo al mezzo del giorno di partenza.
            const tagliaInizio = b.checkIn < inizio
            const tagliaFine = b.checkOut >= fine
            const da = tagliaInizio ? 0 : nights(inizio, b.checkIn)
            const a = tagliaFine ? giorniVisti : nights(inizio, b.checkOut) + 1
            const mezza = `calc(100% / ${a - da} / 2)`
            const attivo = drag?.id === b.id
            return (
              <button key={b.id} type="button"
                onPointerDown={(e) => inizia(e, b)} onPointerMove={muovi} onPointerUp={() => lascia(b)} onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCamera({ unitId: b.unitId, giorno: b.checkIn < inizio ? inizio : b.checkIn }) } }}
                aria-label={`${b.guestName}, ${units[r].label}, dal ${b.checkIn} al ${b.checkOut}, ${NOME_STATO[b.status]}`}
                className={`relative z-10 my-1.5 rounded-lg px-2 text-left text-xs font-bold truncate touch-none select-none cursor-grab shadow-sm ${COLORE[b.status]} ${attivo ? 'z-40 cursor-grabbing ring-2 ring-ambra shadow-lg' : ''}`}
                style={{
                  gridRow: r + 2, gridColumn: `${da + 2} / ${a + 2}`,
                  transform: attivo ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined,
                  marginLeft: tagliaInizio ? 0 : mezza, marginRight: tagliaFine ? 0 : mezza,
                }}>
                {b.guestName}
              </button>
            )
          })}
        </div>
      </div>

      <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] sm:text-xs text-stone-500">
        {(Object.keys(NOME_STATO) as Booking['status'][]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5"><span className={`w-3.5 h-3.5 rounded ${COLORE[s]}`} />{NOME_STATO[s]}</span>
        ))}
        <span className="ml-auto hidden sm:inline">Tocca un giorno libero per creare una prenotazione</span>
      </p>

      {camera && (() => { const u = units.find((x) => x.id === camera.unitId); return u ? <RoomPanel key={u.id + camera.giorno} unit={u} day={camera.giorno} onClose={() => setCamera(null)} /> : null })()}
      {nuova && <NuovaPrenotazione defaultDate={nuova.giorno} unitId={nuova.unitId} onClose={() => setNuova(null)} />}
    </div>
  )
}

function Riga({ riga, label, giorni, oggi, occupato, onLibero }: { riga: number; label: string; giorni: string[]; oggi: string; occupato: (g: string) => boolean; onLibero: (g: string) => void }) {
  return (
    <>
      <div className="sticky left-0 z-20 bg-superficie border-r border-b border-sabbia px-2 sm:px-3 flex items-center text-sm font-bold text-marca truncate" style={{ gridRow: riga, gridColumn: 1 }}>{label}</div>
      {giorni.map((g, i) => {
        const cls = `h-11 border-b border-r border-sabbia/60 ${g === oggi ? 'bg-(--h-fff8ec)' : ''}`
        const pos = { gridRow: riga, gridColumn: i + 2 }
        // Sotto una prenotazione la cella non è cliccabile: si apre la prenotazione.
        return occupato(g)
          ? <div key={g} data-cella className={cls} style={pos} />
          : <button key={g} type="button" data-cella onClick={() => onLibero(g)} aria-label={`${label}, ${g}: nuova prenotazione`} className={`${cls} hover:bg-notte-50`} style={pos} />
      })}
    </>
  )
}
