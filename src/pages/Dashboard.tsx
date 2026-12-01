import { useMemo, useState, type ReactNode } from 'react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { useTabelle } from '../store/tabelle'
import { camereOf, appartamentiOf, type Unit } from '../data/units'
import { formatShort, todayISO } from '../lib/dates'
import { roomDay, ROOM_STATUS_META, type RoomDay, type RoomStatus } from '../lib/roomStatus'
import { calcolaAvvisi } from '../lib/avvisi'
import { euro, intervallo, percento, periodoOggi, statistiche, type Periodo } from '../lib/periodo'
import Riepilogo from '../components/centro/Riepilogo'
import PeriodoBar from '../components/centro/PeriodoBar'
import RoomPanel from '../components/centro/RoomPanel'
import DatiPeriodo from '../components/centro/DatiPeriodo'
import Moduli from '../components/centro/Moduli'
import NuovaPrenotazione from '../components/NuovaPrenotazione'

/** "Camera 12" → "12", "Appartamento B" → "B". */
function shortLabel(u: Unit): string {
  const last = u.label.trim().split(/\s+/).pop()
  return last && last.length <= 4 ? last : u.label.slice(0, 3)
}

const LEGEND: RoomStatus[] = ['libera', 'arrivo', 'occupata', 'partenza', 'cambio']

/** Centro di controllo: la prima schermata, con tutto lo stato della struttura. */
export default function Dashboard() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const { pronte } = useTabelle()
  const today = todayISO()
  const [periodo, setPeriodo] = useState<Periodo>(periodoOggi('giorno'))
  const [aperta, setAperta] = useState<{ unitId: string; giorno: string } | null>(null)
  const [nuova, setNuova] = useState(false)

  // La mappa mostra il giorno scelto; per mese e anno mostra oggi.
  const giornoMappa = periodo.vista === 'giorno' ? periodo.ref : today
  const { da, a } = intervallo(periodo)
  const stat = useMemo(() => statistiche(bookings, struttura.units, da, a), [bookings, struttura.units, da, a])
  const avvisi = useMemo(
    () => calcolaAvvisi({ bookings, struttura, today, tabellePronte: pronte }),
    [bookings, struttura, today, pronte],
  )
  const days = useMemo(() => {
    const m = new Map<string, RoomDay>()
    for (const u of struttura.units) m.set(u.id, roomDay(bookings, u.id, giornoMappa))
    return m
  }, [bookings, struttura.units, giornoMappa])

  const unitaAperta = aperta ? struttura.units.find((u) => u.id === aperta.unitId) : undefined
  const camere = camereOf(struttura.units)
  const appartamenti = appartamentiOf(struttura.units)
  const periodoLabel = { giorno: 'del giorno', mese: 'del mese', anno: 'dell’anno' }[periodo.vista]

  function nuovaUnita(type: Unit['type']) {
    const n = struttura.units.filter((u) => u.type === type).length + 1
    const id = (type === 'camera' ? 'cam-' : 'app-') + Math.random().toString(36).slice(2, 8)
    const unit: Unit = { id, label: type === 'camera' ? `Camera ${n}` : `Appartamento ${n}`, type, postiLetto: type === 'camera' ? 2 : 4 }
    update({ units: [...struttura.units, unit] })
    setAperta({ unitId: id, giorno: giornoMappa })
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] px-3 sm:px-5 py-4 pb-12 space-y-4">
      <Riepilogo avvisi={avvisi} bookings={bookings} units={struttura.units} struttura={struttura} today={today} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodoBar periodo={periodo} onChange={setPeriodo} />
        {struttura.moduli.albergo && (
          <button onClick={() => setNuova(true)} className="px-4 py-2 rounded-xl font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm">
            + Nuova prenotazione
          </button>
        )}
      </div>

      {/* Numeri chiave del periodo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
        <Kpi etichetta="Occupazione" valore={percento(stat.occupazione)} sotto={`${stat.notti} notti su ${stat.capacita}`} accento />
        <Kpi etichetta="Arrivi" valore={stat.arrivi} sotto={periodoLabel} />
        <Kpi etichetta="Partenze" valore={stat.partenze} sotto={periodoLabel} />
        <Kpi etichetta="Notti vendute" valore={stat.notti} sotto={`${struttura.units.length} unità`} />
        <Kpi etichetta="Fatturato" valore={euro(stat.fatturato)} sotto={periodoLabel} />
        <Kpi etichetta="Incassato" valore={euro(stat.incassato)} sotto="già in cassa" />
        <Kpi etichetta="Da incassare" valore={euro(stat.daIncassare)} sotto="saldi aperti" allarme={stat.daIncassare > 0} />
        <Kpi etichetta="Prezzo medio" valore={euro(stat.prezzoMedio)} sotto="a notte" />
      </div>
      {stat.senzaPrezzo > 0 && (
        <p className="text-xs text-slate-500 -mt-2">{stat.senzaPrezzo} prenotazioni del periodo non hanno il prezzo: fatturato e incassi sono parziali.</p>
      )}

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Mappa delle unità */}
        {struttura.moduli.albergo && (
          <section className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h2 className="text-lg font-extrabold text-slate-900">Mappa delle camere</h2>
              <span className="text-sm text-slate-500">{formatShort(giornoMappa)}</span>
            </div>

            <Gruppo titolo={`Camere (${camere.length})`} units={camere} days={days} onSelect={(u) => setAperta({ unitId: u.id, giorno: giornoMappa })} onAggiungi={() => nuovaUnita('camera')} />
            <Gruppo titolo={`Appartamenti (${appartamenti.length})`} units={appartamenti} days={days} onSelect={(u) => setAperta({ unitId: u.id, giorno: giornoMappa })} onAggiungi={() => nuovaUnita('appartamento')} />

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
              {LEGEND.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <span className={`w-2.5 h-2.5 rounded-full ${ROOM_STATUS_META[s].dot}`} />
                  {ROOM_STATUS_META[s].label}
                </span>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-400">Tocca una camera per modificare ospiti, prenotazioni e dati.</p>
          </section>
        )}

        <div className="lg:col-span-5">
          <Moduli stat={stat} bookings={bookings} units={struttura.units} />
        </div>
      </div>

      <DatiPeriodo
        periodo={periodo}
        stat={stat}
        units={struttura.units}
        bookings={bookings}
        onPeriodo={setPeriodo}
        onSelect={(u, giorno) => setAperta({ unitId: u.id, giorno: giorno ?? giornoMappa })}
      />

      {unitaAperta && aperta && <RoomPanel key={unitaAperta.id} unit={unitaAperta} day={aperta.giorno} onClose={() => setAperta(null)} />}
      {nuova && <NuovaPrenotazione defaultDate={giornoMappa} onClose={() => setNuova(false)} />}
    </div>
  )
}

function Kpi({ etichetta, valore, sotto, accento, allarme }: { etichetta: string; valore: ReactNode; sotto: string; accento?: boolean; allarme?: boolean }) {
  return (
    <div className={`rounded-2xl border p-3 shadow-sm ${accento ? 'bg-gradient-to-br from-teal-600 to-cyan-700 border-transparent text-white' : allarme ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`}>
      <p className={`text-[11px] font-bold uppercase tracking-wider ${accento ? 'text-teal-100' : 'text-slate-400'}`}>{etichetta}</p>
      <p className={`num text-2xl leading-tight mt-0.5 ${accento ? 'text-white' : 'text-slate-900'}`}>{valore}</p>
      <p className={`text-xs mt-0.5 ${accento ? 'text-teal-100' : 'text-slate-500'}`}>{sotto}</p>
    </div>
  )
}

function Gruppo({ titolo, units, days, onSelect, onAggiungi }: {
  titolo: string; units: Unit[]; days: Map<string, RoomDay>; onSelect: (u: Unit) => void; onAggiungi: () => void
}) {
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{titolo}</h3>
      <div className="grid grid-cols-3 min-[420px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2">
        {units.map((u) => {
          const d = days.get(u.id)
          if (!d) return null
          const meta = ROOM_STATUS_META[d.status]
          const ospite = (d.current ?? d.leaving)?.guestName
          return (
            <button key={u.id} onClick={() => onSelect(u)} aria-label={`${u.label}: ${meta.label}`}
              className={`rounded-2xl border-2 p-2 text-left min-h-[4.75rem] flex flex-col justify-between hover:shadow-md active:scale-[0.97] transition ${meta.cell}`}>
              <span className="flex items-start justify-between">
                <span className="num text-2xl leading-none">{shortLabel(u)}</span>
                <span className="text-[10px] font-semibold opacity-70">🛏 {u.postiLetto}</span>
              </span>
              <span className="mt-1 block text-[11px] font-semibold leading-tight truncate">{ospite ?? meta.label}</span>
            </button>
          )
        })}
        <button onClick={onAggiungi} aria-label="Aggiungi" className="rounded-2xl border-2 border-dashed border-slate-300 text-slate-400 hover:text-teal-600 hover:border-teal-400 min-h-[4.75rem] text-2xl">+</button>
      </div>
    </div>
  )
}
