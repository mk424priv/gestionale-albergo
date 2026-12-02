import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, GanttChart, LayoutGrid, History } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import type { Unit } from '../data/units'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { ROOM_STATUS_META, type RoomStatus } from '../lib/roomStatus'
import MappaPiani from '../components/centro/MappaPiani'
import RoomPanel from '../components/centro/RoomPanel'
import Pannello from '../components/centro/Pannello'
import LogPrenotazioni from '../components/LogPrenotazioni'
import Planning from './Planning'
import type { Booking } from '../types'

const LEGENDA: RoomStatus[] = ['libera', 'arrivo', 'occupata', 'partenza', 'cambio']

type Vista = 'mappa' | 'planning'

/**
 * Camere: un solo modulo con due viste sugli stessi dati. "Mappa" mostra un
 * giorno camera per camera; "Planning" mostra più settimane, camere in righe.
 * A destra (su PC) il registro delle ultime prenotazioni.
 */
export default function Camere() {
  const [params, setParams] = useSearchParams()
  const vista: Vista = params.get('vista') === 'planning' ? 'planning' : 'mappa'
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const [aperta, setAperta] = useState<{ unitId: string; giorno: string } | null>(null)
  const [log, setLog] = useState(false)
  const today = todayISO()
  const unitaAperta = aperta ? struttura.units.find((u) => u.id === aperta.unitId) : undefined
  const apri = (b: Booking) => { setLog(false); setAperta({ unitId: b.unitId, giorno: b.checkIn < today && today < b.checkOut ? today : b.checkIn }) }

  const interruttore = (
    <div className="inline-flex shrink-0 rounded-full bg-stone-200/70 p-1" role="radiogroup" aria-label="Vista delle camere">
      {([['mappa', 'Mappa', LayoutGrid], ['planning', 'Planning', GanttChart]] as const).map(([v, nome, Icona]) => (
        <button key={v} role="radio" aria-checked={vista === v} onClick={() => setParams(v === 'planning' ? { vista: 'planning' } : {}, { replace: true })}
          className={`h-8 px-3 rounded-full text-sm font-bold flex items-center gap-1.5 ${vista === v ? 'bg-superficie text-marca shadow-sm' : 'text-stone-500'}`}>
          <Icona size={16} aria-hidden />{nome}
        </button>
      ))}
    </div>
  )
  const bottoneLog = (
    <button onClick={() => setLog(true)} className="lg:hidden h-10 px-3 shrink-0 rounded-full border border-sabbia bg-superficie text-sm font-bold text-marca flex items-center gap-1.5">
      <History size={16} aria-hidden /> Ultime
    </button>
  )

  return (
    <div className="h-full w-full mx-auto max-w-[1800px] flex">
      <div className="flex-1 min-w-0 h-full">
        {vista === 'planning'
          ? <Planning interruttore={<>{interruttore}{bottoneLog}</>} />
          : <Mappa interruttore={interruttore} bottoneLog={bottoneLog} />}
      </div>
      <aside aria-label="Ultime prenotazioni" className="hidden lg:flex w-[19rem] shrink-0 flex-col pr-5 py-3.5">
        <h2 className="text-base text-marca px-1">Ultime prenotazioni</h2>
        <p className="text-xs text-stone-500 px-1 mb-2">Dalla più recente. Tocca per aprirla.</p>
        <div className="flex-1 min-h-0"><LogPrenotazioni bookings={bookings} units={struttura.units} n={9} onApri={apri} /></div>
      </aside>
      {log && (
        <Pannello icona={History} titolo="Ultime prenotazioni" sotto="Dalla più recente" onClose={() => setLog(false)}>
          <LogPrenotazioni bookings={bookings} units={struttura.units} n={8} onApri={apri} />
        </Pannello>
      )}
      {unitaAperta && aperta && <RoomPanel key={unitaAperta.id + aperta.giorno} unit={unitaAperta} day={aperta.giorno} onClose={() => setAperta(null)} />}
    </div>
  )
}

function Mappa({ interruttore, bottoneLog }: { interruttore: ReactNode; bottoneLog: ReactNode }) {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const today = todayISO()
  const [day, setDay] = useState(today)
  const [aperta, setAperta] = useState<{ unitId: string; giorno: string } | null>(null)

  const unitaAperta = aperta ? struttura.units.find((u) => u.id === aperta.unitId) : undefined
  const d = fromISO(day)
  const scarto = Math.round((d.getTime() - fromISO(today).getTime()) / 86400000)
  const quando = scarto === 0 ? 'Oggi' : scarto === 1 ? 'Domani' : scarto === -1 ? 'Ieri' : null
  const esteso = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const breve = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })

  function aggiungi(piano: number) {
    const type: Unit['type'] = piano === 0 && struttura.units.some((u) => u.type === 'appartamento') ? 'appartamento' : 'camera'
    const n = struttura.units.filter((u) => u.type === type).length + 1
    const id = (type === 'camera' ? 'cam-' : 'app-') + Math.random().toString(36).slice(2, 8)
    const unit: Unit = { id, label: type === 'camera' ? `Camera ${n}` : `Appartamento ${n}`, type, postiLetto: type === 'camera' ? 2 : 4, piano }
    update({ units: [...struttura.units, unit] })
    setAperta({ unitId: id, giorno: day })
  }

  const freccia = 'w-11 h-11 sm:w-10 sm:h-10 shrink-0 rounded-full border border-sabbia bg-superficie text-marca flex items-center justify-center hover:bg-notte-50'

  return (
    <div className="h-full w-full px-2.5 sm:px-6 py-2 sm:py-4 flex flex-col gap-2 sm:gap-3.5 overflow-hidden">
      <div className="flex items-center gap-2 sm:hidden">{interruttore}<span className="ml-auto">{bottoneLog}</span></div>
      <div className="flex items-center gap-2 sm:gap-3">
        <span className="hidden sm:contents">{interruttore}</span>
        <button onClick={() => setDay(addDays(day, -1))} aria-label="Giorno precedente" className={freccia}>
          <ChevronLeft size={20} aria-hidden />
        </button>
        <label className="relative flex-1 sm:flex-none min-w-0 h-11 sm:h-10 px-4 rounded-full bg-superficie border border-sabbia flex items-center justify-center gap-2 text-marca cursor-pointer hover:bg-notte-50">
          <CalendarDays size={17} className="shrink-0 hidden sm:block" aria-hidden />
          <span className="truncate text-sm font-bold">
            {quando && <span className="text-(--h-b45309)">{quando}, </span>}
            <span className="sm:hidden">{breve}</span>
            <span className="hidden sm:inline">{esteso}</span>
          </span>
          <input type="date" aria-label="Scegli il giorno" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
        </label>
        <button onClick={() => setDay(addDays(day, 1))} aria-label="Giorno successivo" className={freccia}>
          <ChevronRight size={20} aria-hidden />
        </button>
        {scarto !== 0 && (
          <button onClick={() => setDay(today)} className="h-10 px-3 shrink-0 rounded-full text-sm font-bold text-marca bg-notte-50 hover:bg-notte-100">Oggi</button>
        )}
        <span className="hidden sm:block ml-auto">{bottoneLog}</span>
      </div>

      <div className="flex-1 min-h-0">
        <MappaPiani units={struttura.units} bookings={bookings} day={day}
          onSelect={(u) => setAperta({ unitId: u.id, giorno: day })} onAggiungi={aggiungi} />
      </div>

      <div className="hidden sm:flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
        {LEGENDA.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-full ${ROOM_STATUS_META[s].dot}`} />{ROOM_STATUS_META[s].label}</span>
        ))}
        <span className="ml-auto">Tocca una camera per vedere e modificare la prenotazione</span>
      </div>

      {unitaAperta && aperta && <RoomPanel key={unitaAperta.id + aperta.giorno} unit={unitaAperta} day={aperta.giorno} onClose={() => setAperta(null)} />}
    </div>
  )
}
