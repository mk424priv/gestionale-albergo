import { useMemo, useState } from 'react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { useTabelle } from '../store/tabelle'
import { nomePiano, type Unit } from '../data/units'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { calcolaAvvisi } from '../lib/avvisi'
import { ROOM_STATUS_META, type RoomStatus } from '../lib/roomStatus'
import MappaPiani from '../components/centro/MappaPiani'
import Cruscotto from '../components/centro/Cruscotto'
import RoomPanel from '../components/centro/RoomPanel'
import NuovaPrenotazione from '../components/NuovaPrenotazione'

const LEGENDA: RoomStatus[] = ['libera', 'arrivo', 'occupata', 'partenza', 'cambio']

/**
 * Centro di controllo: una sola schermata, senza scorrere. In alto il giorno e
 * le icone-widget; tutto il resto è la mappa delle camere per piano.
 */
export default function Dashboard() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const { pronte } = useTabelle()
  const today = todayISO()
  const [day, setDay] = useState(today)
  const [aperta, setAperta] = useState<{ unitId: string; giorno: string } | null>(null)
  const [nuova, setNuova] = useState(false)
  const [legenda, setLegenda] = useState(false)

  const avvisi = useMemo(
    () => calcolaAvvisi({ bookings, struttura, today, tabellePronte: pronte }),
    [bookings, struttura, today, pronte],
  )
  const unitaAperta = aperta ? struttura.units.find((u) => u.id === aperta.unitId) : undefined
  const d = fromISO(day)
  const giornoSettimana = d.toLocaleDateString('it-IT', { weekday: 'long' })
  const data = d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
  const scarto = Math.round((d.getTime() - fromISO(today).getTime()) / 86400000)
  const quando = scarto === 0 ? 'Oggi' : scarto === 1 ? 'Domani' : scarto === -1 ? 'Ieri' : null

  function aggiungi(piano: number) {
    const type: Unit['type'] = piano === 0 && struttura.units.some((u) => u.type === 'appartamento') ? 'appartamento' : 'camera'
    const n = struttura.units.filter((u) => u.type === type).length + 1
    const id = (type === 'camera' ? 'cam-' : 'app-') + Math.random().toString(36).slice(2, 8)
    const unit: Unit = { id, label: type === 'camera' ? `Camera ${n}` : `Appartamento ${n}`, type, postiLetto: type === 'camera' ? 2 : 4, piano }
    update({ units: [...struttura.units, unit] })
    setAperta({ unitId: id, giorno: day })
  }

  return (
    <div className="h-[calc(100dvh-3.5rem)] mx-auto w-full max-w-[1800px] px-2 sm:px-4 py-2 sm:py-3 flex flex-col gap-2 sm:gap-3 overflow-hidden">
      {/* Giorno */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button onClick={() => setDay(addDays(day, -1))} aria-label="Giorno precedente" className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m15 6-6 6 6 6" /></svg>
        </button>
        <label className="relative min-w-0 flex-1 sm:flex-none sm:min-w-[17rem] cursor-pointer rounded-xl bg-white border border-slate-200 px-3 py-1 hover:bg-slate-50">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-teal-600 leading-tight">{quando ?? giornoSettimana}</span>
          <span className="hidden sm:block font-display font-extrabold text-slate-900 leading-tight truncate capitalize">{quando ? `${giornoSettimana} ${data}` : data}</span>
          <span className="sm:hidden block font-display font-extrabold text-slate-900 leading-tight truncate">{d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <input type="date" aria-label="Scegli il giorno" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
        </label>
        <button onClick={() => setDay(addDays(day, 1))} aria-label="Giorno successivo" className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m9 6 6 6-6 6" /></svg>
        </button>
        {scarto !== 0 && (
          <button onClick={() => setDay(today)} className="px-2.5 py-2 rounded-xl text-sm font-semibold text-teal-700 hover:bg-teal-50">Oggi</button>
        )}
        <button onClick={() => setLegenda(!legenda)} aria-label="Legenda" className="ml-auto p-2 rounded-xl text-slate-400 hover:bg-slate-100 font-bold w-9">?</button>
        <button onClick={() => setNuova(true)} className="px-3 sm:px-4 py-2 rounded-xl font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm">
          <span className="sm:hidden">+</span><span className="hidden sm:inline">+ Prenotazione</span>
        </button>
      </div>

      <Cruscotto units={struttura.units} bookings={bookings} day={day} today={today} avvisi={avvisi}
        ristorante={struttura.moduli.ristorante} onSelect={(u, g) => setAperta({ unitId: u.id, giorno: g ?? day })} />

      {legenda && (
        <div className="rounded-2xl bg-white border border-slate-200 p-3 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1.5">
          {LEGENDA.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5"><span className={`w-3 h-3 rounded border-2 ${ROOM_STATUS_META[s].cell}`} />{ROOM_STATUS_META[s].label}</span>
          ))}
          <span>🛬 arriva · 🛫 parte · 🌙 notti rimaste · 👥 ospiti registrati · ⏳ non confermata</span>
          <span><b className="px-1 rounded bg-amber-400 text-white">€</b> saldo da incassare · <b className="px-1 rounded bg-rose-600 text-white">Q</b> schedina Questura da inviare · <b className="px-1 rounded bg-emerald-600 text-white">Q✓</b> inviata</span>
          <span>↗ chi parte · ↘ chi arriva · {nomePiano(0)} in basso, come l’edificio</span>
        </div>
      )}

      <div className="flex-1 min-h-0">
        <MappaPiani units={struttura.units} bookings={bookings} day={day}
          onSelect={(u) => setAperta({ unitId: u.id, giorno: day })} onAggiungi={aggiungi} />
      </div>

      {unitaAperta && aperta && <RoomPanel key={unitaAperta.id + aperta.giorno} unit={unitaAperta} day={aperta.giorno} onClose={() => setAperta(null)} />}
      {nuova && <NuovaPrenotazione defaultDate={day} onClose={() => setNuova(false)} />}
    </div>
  )
}
