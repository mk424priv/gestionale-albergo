import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { useTabelle } from '../store/tabelle'
import type { Unit } from '../data/units'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { calcolaAvvisi } from '../lib/avvisi'
import { ROOM_STATUS_META, type RoomStatus } from '../lib/roomStatus'
import MappaPiani from '../components/centro/MappaPiani'
import Cruscotto from '../components/centro/Cruscotto'
import RoomPanel from '../components/centro/RoomPanel'

const LEGENDA: RoomStatus[] = ['libera', 'arrivo', 'occupata', 'partenza', 'cambio']

function saluto(): string {
  const h = new Date().getHours()
  return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera'
}

/**
 * Centro di controllo: una sola schermata, senza scorrere. In alto il giorno e
 * gli indicatori; tutto il resto è la mappa delle camere per piano.
 */
export default function Dashboard() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const { pronte } = useTabelle()
  const today = todayISO()
  const [day, setDay] = useState(today)
  const [aperta, setAperta] = useState<{ unitId: string; giorno: string } | null>(null)

  const avvisi = useMemo(
    () => calcolaAvvisi({ bookings, struttura, today, tabellePronte: pronte }),
    [bookings, struttura, today, pronte],
  )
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

  const freccia = 'w-11 h-11 sm:w-10 sm:h-10 shrink-0 rounded-full border border-sabbia bg-white text-notte-700 flex items-center justify-center hover:bg-notte-50'

  return (
    <div className="h-full mx-auto w-full max-w-[1800px] px-2.5 sm:px-6 py-2 sm:py-4 flex flex-col gap-2 sm:gap-3.5 overflow-hidden">
      <div className="flex items-center gap-2 sm:gap-3">
        <p className="hidden xl:block font-display text-[26px] text-notte-700 mr-auto">{saluto()}, ecco la giornata</p>
        <button onClick={() => setDay(addDays(day, -1))} aria-label="Giorno precedente" className={freccia}>
          <ChevronLeft size={20} aria-hidden />
        </button>
        <label className="relative flex-1 xl:flex-none min-w-0 h-11 sm:h-10 px-4 rounded-full bg-white border border-sabbia flex items-center justify-center gap-2 text-notte-700 cursor-pointer hover:bg-notte-50">
          <CalendarDays size={17} className="shrink-0 hidden sm:block" aria-hidden />
          <span className="truncate text-sm font-bold">
            {quando && <span className="text-[#b45309]">{quando}, </span>}
            <span className="sm:hidden">{breve}</span>
            <span className="hidden sm:inline">{esteso}</span>
          </span>
          <input type="date" aria-label="Scegli il giorno" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
        </label>
        <button onClick={() => setDay(addDays(day, 1))} aria-label="Giorno successivo" className={freccia}>
          <ChevronRight size={20} aria-hidden />
        </button>
        {scarto !== 0 && (
          <button onClick={() => setDay(today)} className="h-10 px-3 shrink-0 rounded-full text-sm font-bold text-notte-700 bg-notte-50 hover:bg-notte-100">Oggi</button>
        )}
      </div>

      <Cruscotto units={struttura.units} bookings={bookings} day={day} today={today} avvisi={avvisi}
        ristorante={struttura.moduli.ristorante} onSelect={(u, g) => setAperta({ unitId: u.id, giorno: g ?? day })} />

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
