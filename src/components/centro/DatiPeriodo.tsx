import { useMemo } from 'react'
import type { Unit } from '../../data/units'
import type { Booking } from '../../types'
import { addDays, fromISO, nights } from '../../lib/dates'
import { euro, intervallo, percento, statistiche, type Periodo, type Statistiche } from '../../lib/periodo'

const COLORE_STATO: Record<Booking['status'], string> = {
  confermata: 'bg-rose-400',
  opzione: 'bg-sky-400',
  in_attesa: 'bg-amber-400',
  da_confermare: 'bg-fuchsia-400',
}

/** Dati di tutte le camere nel periodo scelto: grafico del periodo e tabella per camera. */
export default function DatiPeriodo({ periodo, stat, units, bookings, onSelect, onPeriodo }: {
  periodo: Periodo
  stat: Statistiche
  units: Unit[]
  bookings: Booking[]
  onSelect: (u: Unit, giorno?: string) => void
  onPeriodo: (p: Periodo) => void
}) {
  return (
    <section className="rounded-3xl bg-superficie border border-stone-200 shadow-sm p-4 sm:p-5">
      <h2 className="text-lg font-extrabold text-stone-900">
        {periodo.vista === 'giorno' ? 'Camere nel giorno' : periodo.vista === 'mese' ? 'Calendario del mese' : 'Andamento dell’anno'}
      </h2>

      {periodo.vista === 'mese' && <Timeline periodo={periodo} units={units} bookings={bookings} onSelect={onSelect} />}
      {periodo.vista === 'anno' && <Mesi periodo={periodo} units={units} bookings={bookings} onPeriodo={onPeriodo} />}

      <h3 className="mt-5 mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">Dettaglio per camera</h3>
      <div className="overflow-x-auto -mx-1" tabIndex={0} aria-label="Dettaglio per camera, scorre in orizzontale">
        <table className="w-full text-sm min-w-[34rem]">
          <thead>
            <tr className="text-left text-xs text-stone-500">
              <th className="px-2 py-1.5 font-semibold">Unità</th>
              <th className="px-2 py-1.5 font-semibold text-right">Notti</th>
              <th className="px-2 py-1.5 font-semibold text-right">Occupaz.</th>
              <th className="px-2 py-1.5 font-semibold text-right">Arrivi</th>
              <th className="px-2 py-1.5 font-semibold text-right">Partenze</th>
              <th className="px-2 py-1.5 font-semibold text-right">Fatturato</th>
              <th className="px-2 py-1.5 font-semibold text-right">Incassato</th>
            </tr>
          </thead>
          <tbody>
            {stat.perUnita.map((s) => {
              const giorni = Math.max(stat.capacita / Math.max(units.length, 1), 1)
              return (
                <tr key={s.unita.id} onClick={() => onSelect(s.unita)} className="border-t border-stone-100 cursor-pointer hover:bg-notte-50/60">
                  <td className="px-2 py-2 font-semibold text-stone-800">{s.unita.label}</td>
                  <td className="px-2 py-2 text-right num font-semibold">{s.notti}</td>
                  <td className="px-2 py-2 text-right num font-semibold">{percento(s.notti / giorni)}</td>
                  <td className="px-2 py-2 text-right num font-semibold">{s.arrivi}</td>
                  <td className="px-2 py-2 text-right num font-semibold">{s.partenze}</td>
                  <td className="px-2 py-2 text-right num font-semibold">{euro(s.fatturato)}</td>
                  <td className="px-2 py-2 text-right num font-semibold">{euro(s.incassato)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-stone-200 bg-stone-50 font-bold">
              <td className="px-2 py-2">Totale</td>
              <td className="px-2 py-2 text-right num">{stat.notti}</td>
              <td className="px-2 py-2 text-right num">{percento(stat.occupazione)}</td>
              <td className="px-2 py-2 text-right num">{stat.arrivi}</td>
              <td className="px-2 py-2 text-right num">{stat.partenze}</td>
              <td className="px-2 py-2 text-right num">{euro(stat.fatturato)}</td>
              <td className="px-2 py-2 text-right num">{euro(stat.incassato)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

/** Righe = unità, colonne = giorni del mese; colorate dove c'è un ospite. */
function Timeline({ periodo, units, bookings, onSelect }: {
  periodo: Periodo; units: Unit[]; bookings: Booking[]; onSelect: (u: Unit, giorno?: string) => void
}) {
  const { da, a } = intervallo(periodo)
  const giorni = useMemo(() => Array.from({ length: nights(da, a) }, (_, i) => addDays(da, i)), [da, a])
  const perUnita = useMemo(() => {
    const m = new Map<string, Booking[]>()
    for (const b of bookings) m.set(b.unitId, [...(m.get(b.unitId) ?? []), b])
    return m
  }, [bookings])
  const colonne = { gridTemplateColumns: `6.5rem repeat(${giorni.length}, minmax(1.5rem, 1fr))` }

  return (
    <div className="mt-3 overflow-x-auto" tabIndex={0} aria-label="Calendario del mese, scorre in orizzontale">
      <div className="grid gap-px min-w-[44rem] text-[10px]" style={colonne}>
        <div />
        {giorni.map((g) => {
          const d = fromISO(g)
          const fest = d.getDay() === 0 || d.getDay() === 6
          return (
            <div key={g} className={`text-center py-0.5 num ${fest ? 'text-rose-700' : 'text-stone-500'}`}>
              {d.getDate()}
            </div>
          )
        })}
        {units.map((u) => (
          <Fragment key={u.id} u={u} giorni={giorni} bookings={perUnita.get(u.id) ?? []} onSelect={onSelect} />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-3 text-[11px] text-stone-500">
        <Chiave c="bg-rose-400" t="Confermata" /><Chiave c="bg-sky-400" t="Opzione" /><Chiave c="bg-amber-400" t="In attesa" /><Chiave c="bg-stone-100 border border-stone-200" t="Libera" />
      </p>
    </div>
  )
}

function Fragment({ u, giorni, bookings, onSelect }: { u: Unit; giorni: string[]; bookings: Booking[]; onSelect: (u: Unit, g?: string) => void }) {
  return (
    <>
      <button onClick={() => onSelect(u)} className="text-left text-xs font-semibold text-stone-700 truncate pr-1 hover:text-marca">{u.label}</button>
      {giorni.map((g) => {
        const b = bookings.find((x) => x.checkIn <= g && g < x.checkOut)
        return (
          <button key={g} onClick={() => onSelect(u, g)} title={b ? `${u.label} · ${b.guestName}` : `${u.label} · libera`}
            className={`h-6 rounded-[3px] ${b ? COLORE_STATO[b.status] : 'bg-stone-100 hover:bg-stone-200'}`} aria-label={`${u.label} ${g}${b ? ': ' + b.guestName : ''}`} />
        )
      })}
    </>
  )
}

function Chiave({ c, t }: { c: string; t: string }) {
  return <span className="inline-flex items-center gap-1"><span className={`w-3 h-3 rounded-sm ${c}`} />{t}</span>
}

/** Dodici barre: occupazione e fatturato di ogni mese; un clic apre il mese. */
function Mesi({ periodo, units, bookings, onPeriodo }: {
  periodo: Periodo; units: Unit[]; bookings: Booking[]; onPeriodo: (p: Periodo) => void
}) {
  const anno = fromISO(periodo.ref).getFullYear()
  const mesi = useMemo(
    () => Array.from({ length: 12 }, (_, m) => {
      const da = `${anno}-${String(m + 1).padStart(2, '0')}-01`
      const { a } = intervallo({ vista: 'mese', ref: da })
      return { da, s: statistiche(bookings, units, da, a), nome: fromISO(da).toLocaleDateString('it-IT', { month: 'short' }) }
    }),
    [anno, bookings, units],
  )
  const maxF = Math.max(...mesi.map((m) => m.s.fatturato), 1)

  return (
    <div className="mt-4 grid grid-cols-6 sm:grid-cols-12 gap-2">
      {mesi.map((m) => (
        <button key={m.da} onClick={() => onPeriodo({ vista: 'mese', ref: m.da })} className="group text-center">
          <div className="h-28 flex items-end justify-center gap-1">
            <div className="w-3.5 rounded-t bg-notte-500 group-hover:bg-notte-600" style={{ height: `${Math.max(m.s.occupazione * 100, 2)}%` }} title={`Occupazione ${percento(m.s.occupazione)}`} />
            <div className="w-3.5 rounded-t bg-amber-400 group-hover:bg-amber-500" style={{ height: `${Math.max((m.s.fatturato / maxF) * 100, 2)}%` }} title={`Fatturato ${euro(m.s.fatturato)}`} />
          </div>
          <p className="mt-1 text-xs font-semibold text-stone-600 capitalize">{m.nome}</p>
          <p className="text-[10px] num text-stone-500">{percento(m.s.occupazione)}</p>
        </button>
      ))}
      <p className="col-span-full flex gap-4 text-[11px] text-stone-500">
        <Chiave c="bg-notte-500" t="Occupazione" /><Chiave c="bg-amber-400" t="Fatturato (in proporzione al mese migliore)" />
      </p>
    </div>
  )
}
