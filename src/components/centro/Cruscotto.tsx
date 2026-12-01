import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Booking } from '../../types'
import type { Unit } from '../../data/units'
import type { Avviso } from '../../lib/avvisi'
import { addDays, formatShort, nights } from '../../lib/dates'
import { euro, intervallo, percento, statistiche, type Periodo } from '../../lib/periodo'
import { statoArrivo, STATO_SCHEDINE_LABEL } from '../../lib/alloggiati/giornata'
import Pannello from './Pannello'
import PeriodoBar from './PeriodoBar'
import DatiPeriodo from './DatiPeriodo'

type Quale = 'andamento' | 'movimenti' | 'saldi' | 'questura' | 'ristorante' | 'avvisi'

/**
 * Icone-widget del centro di controllo: ognuna mostra un numero vivo e al clic
 * apre il suo dettaglio. Sul telefono restano su una riga sola.
 */
export default function Cruscotto({ units, bookings, day, today, avvisi, ristorante, onSelect }: {
  units: Unit[]
  bookings: Booking[]
  day: string
  today: string
  avvisi: Avviso[]
  ristorante: boolean
  onSelect: (u: Unit, giorno?: string) => void
}) {
  const [aperto, setAperto] = useState<Quale | null>(null)

  const giorno = statistiche(bookings, units, day, addDays(day, 1))
  const meseP: Periodo = { vista: 'mese', ref: day }
  const { da, a } = intervallo(meseP)
  const mese = statistiche(bookings, units, da, a)
  const arrivi = bookings.filter((b) => b.checkIn === day)
  const partenze = bookings.filter((b) => b.checkOut === day)
  const saldi = bookings
    .map((b) => ({ b, saldo: (b.prezzo ?? 0) - (b.incassato ?? 0) }))
    .filter((x) => x.saldo > 0)
    .sort((x, y) => x.b.checkOut.localeCompare(y.b.checkOut))
  const totSaldi = saldi.reduce((s, x) => s + x.saldo, 0)
  const questura = bookings
    .filter((b) => b.checkIn === today || b.checkIn === addDays(today, -1))
    .map(statoArrivo)
  const daInviare = questura.filter((q) => q.stato !== 'inviata').length
  const urgenti = avvisi.filter((x) => x.tono === 'critico' || x.tono === 'attenzione').length
  const promemoria = avvisi.filter((x) => x.tono !== 'ok').length
  const nome = (id: string) => units.find((u) => u.id === id)?.label ?? '—'
  const apri = (u: string, g?: string) => {
    const unit = units.find((x) => x.id === u)
    if (unit) { setAperto(null); onSelect(unit, g) }
  }

  return (
    <>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        <Widget icona="📊" valore={percento(giorno.occupazione)} etichetta="occupate" barra={giorno.occupazione} onClick={() => setAperto('andamento')} />
        <Widget icona="🛬" valore={<>{arrivi.length}<span className="text-slate-300 mx-0.5">/</span>{partenze.length}</>} etichetta="arrivi/partenze" onClick={() => setAperto('movimenti')} />
        <Widget icona="💶" valore={compatto(mese.fatturato)} etichetta="fatturato mese" onClick={() => setAperto('andamento')} />
        <Widget icona="👛" valore={compatto(totSaldi)} etichetta="da incassare" tono={totSaldi > 0 ? 'giallo' : undefined} onClick={() => setAperto('saldi')} />
        <Widget icona="🛂" valore={daInviare} etichetta="Questura" tono={daInviare > 0 ? 'rosso' : 'verde'} onClick={() => setAperto('questura')} />
        <Widget icona="🍽️" valore={ristorante ? '—' : 'off'} etichetta="ristorante" spento onClick={() => setAperto('ristorante')} />
        <Widget icona="🔔" valore={promemoria} etichetta="avvisi" tono={urgenti > 0 ? 'rosso' : undefined} onClick={() => setAperto('avvisi')} />
      </div>

      {aperto === 'andamento' && (
        <Andamento units={units} bookings={bookings} day={day} onClose={() => setAperto(null)} onSelect={(u, g) => apri(u.id, g)} />
      )}

      {aperto === 'movimenti' && (
        <Pannello icona="🛬" titolo="Arrivi e partenze" sotto={formatShort(day)} onClose={() => setAperto(null)}>
          <Lista titolo={`Arrivi · ${arrivi.length}`} vuoto="Nessun arrivo.">
            {arrivi.map((b) => {
              const s = statoArrivo(b)
              return (
                <Riga key={b.id} onClick={() => apri(b.unitId, day)} titolo={b.guestName}
                  sotto={`${nome(b.unitId)} · ${nights(b.checkIn, b.checkOut)} notti · ${STATO_SCHEDINE_LABEL[s.stato]}`}
                  destra={<Link to={`/albergo/checkin/${b.id}`} onClick={(e) => e.stopPropagation()} className="text-xs font-semibold text-teal-700">Ospiti ›</Link>} />
              )
            })}
          </Lista>
          <Lista titolo={`Partenze · ${partenze.length}`} vuoto="Nessuna partenza.">
            {partenze.map((b) => {
              const saldo = (b.prezzo ?? 0) - (b.incassato ?? 0)
              return <Riga key={b.id} onClick={() => apri(b.unitId, day)} titolo={b.guestName} sotto={nome(b.unitId)}
                destra={saldo > 0 ? <span className="text-xs font-bold text-amber-700">{euro(saldo)}</span> : <span className="text-xs text-emerald-700">saldato</span>} />
            })}
          </Lista>
        </Pannello>
      )}

      {aperto === 'saldi' && (
        <Pannello icona="👛" titolo="Da incassare" sotto={`${euro(totSaldi)} su ${saldi.length} prenotazioni`} onClose={() => setAperto(null)}>
          <Lista titolo="Per data di partenza" vuoto="Nessun saldo aperto.">
            {saldi.map(({ b, saldo }) => (
              <Riga key={b.id} onClick={() => apri(b.unitId, b.checkIn > today ? b.checkIn : today)} titolo={b.guestName}
                sotto={`${nome(b.unitId)} · parte ${formatShort(b.checkOut)}${b.checkOut < today ? ' (già partito)' : ''}`}
                destra={<span className="num text-sm text-amber-700">{euro(saldo)}</span>} />
            ))}
          </Lista>
        </Pannello>
      )}

      {aperto === 'questura' && (
        <Pannello icona="🛂" titolo="Questura (Alloggiati Web)" sotto="Arrivi di ieri e di oggi: comunicazione entro 24 ore" onClose={() => setAperto(null)}>
          <Lista titolo={`Da comunicare · ${daInviare}`} vuoto="Tutto comunicato.">
            {questura.map((q) => (
              <Riga key={q.booking.id} onClick={() => apri(q.booking.unitId, q.booking.checkIn)} titolo={q.booking.guestName}
                sotto={`${nome(q.booking.unitId)} · arrivo ${formatShort(q.booking.checkIn)}`}
                destra={<span className={`text-xs font-semibold ${q.stato === 'inviata' ? 'text-emerald-700' : q.stato === 'pronta' ? 'text-teal-700' : 'text-rose-700'}`}>{STATO_SCHEDINE_LABEL[q.stato]}</span>} />
            ))}
          </Lista>
          <Link to="/adempimenti" className="block text-center py-3 rounded-xl font-semibold text-white bg-teal-600 hover:bg-teal-700">Apri gli adempimenti</Link>
        </Pannello>
      )}

      {aperto === 'ristorante' && (
        <Pannello icona="🍽️" titolo="Ristorante" onClose={() => setAperto(null)}>
          <p className="text-sm text-slate-600">
            Coperti, cassa, allergeni e controlli HACCP del giorno compariranno qui quando costruiremo il modulo ristorante.
          </p>
          <Link to="/ristorante" className="block text-center py-3 rounded-xl font-semibold text-teal-700 bg-teal-50 border border-teal-200">Vai al ristorante</Link>
        </Pannello>
      )}

      {aperto === 'avvisi' && (
        <Pannello icona="🔔" titolo="Avvisi" sotto={urgenti > 0 ? `${urgenti} urgenti` : 'Nessuna urgenza'} onClose={() => setAperto(null)}>
          <ul className="space-y-2">
            {avvisi.map((x) => (
              <li key={x.id} className={`rounded-2xl border p-3 bg-white ${x.tono === 'critico' ? 'border-rose-300' : x.tono === 'attenzione' ? 'border-amber-300' : 'border-slate-200'}`}>
                <p className="font-semibold text-slate-900">{x.icona} {x.titolo}</p>
                <p className="text-sm text-slate-500 mt-0.5">{x.testo}</p>
                {x.to && <Link to={x.to} className="inline-block mt-1.5 text-sm font-semibold text-teal-700">{x.azione ?? 'Apri'} ›</Link>}
              </li>
            ))}
          </ul>
        </Pannello>
      )}
    </>
  )
}

/** 1.234 € → "1,2k€" quando lo spazio è poco. */
function compatto(n: number): string {
  if (n >= 10000) return `${Math.round(n / 1000)}k€`
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.', ',')}k€`
  return `${Math.round(n)}€`
}

function Widget({ icona, valore, etichetta, tono, spento, barra, onClick }: {
  icona: string; valore: ReactNode; etichetta: string; tono?: 'rosso' | 'giallo' | 'verde'; spento?: boolean; barra?: number; onClick: () => void
}) {
  const colore = tono === 'rosso' ? 'border-rose-300 bg-rose-50' : tono === 'giallo' ? 'border-amber-300 bg-amber-50' : tono === 'verde' ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white'
  return (
    <button onClick={onClick} title={etichetta}
      className={`relative overflow-hidden rounded-2xl border shadow-sm px-1 py-1.5 sm:px-3 sm:py-2 flex flex-col sm:flex-row items-center sm:gap-2.5 hover:shadow-md hover:-translate-y-px transition ${colore}`}>
      <span className="text-lg sm:text-2xl leading-none">{icona}</span>
      <span className="min-w-0 text-center sm:text-left">
        <span className={`block num text-sm sm:text-xl leading-tight ${spento ? 'text-slate-300' : 'text-slate-900'}`}>{valore}</span>
        <span className="hidden sm:block text-[11px] text-slate-500 leading-tight truncate">{etichetta}</span>
      </span>
      {tono === 'rosso' && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
      {barra != null && <span className="absolute bottom-0 left-0 h-1 bg-teal-500" style={{ width: `${Math.min(barra * 100, 100)}%` }} />}
    </button>
  )
}

function Lista({ titolo, vuoto, children }: { titolo: string; vuoto: string; children: ReactNode }) {
  const vuota = Array.isArray(children) && children.length === 0
  return (
    <section>
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">{titolo}</h3>
      {vuota ? <p className="text-sm text-slate-500">{vuoto}</p> : <ul className="space-y-2">{children}</ul>}
    </section>
  )
}

function Riga({ titolo, sotto, destra, onClick }: { titolo: string; sotto: string; destra?: ReactNode; onClick: () => void }) {
  return (
    <li onClick={onClick} className="rounded-2xl bg-white border border-slate-200 p-3 flex items-center gap-3 cursor-pointer hover:border-teal-300">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-900 truncate">{titolo}</span>
        <span className="block text-xs text-slate-500 truncate">{sotto}</span>
      </span>
      {destra}
    </li>
  )
}

/** Fatturato e occupazione per giorno, mese o anno, con il dettaglio di ogni camera. */
function Andamento({ units, bookings, day, onClose, onSelect }: {
  units: Unit[]; bookings: Booking[]; day: string; onClose: () => void; onSelect: (u: Unit, g?: string) => void
}) {
  const [periodo, setPeriodo] = useState<Periodo>({ vista: 'mese', ref: day })
  const { da, a } = intervallo(periodo)
  const s = statistiche(bookings, units, da, a)
  return (
    <Pannello icona="💶" titolo="Fatturato e occupazione" largo onClose={onClose}>
      <PeriodoBar periodo={periodo} onChange={setPeriodo} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Numero e="Fatturato" v={euro(s.fatturato)} />
        <Numero e="Incassato" v={euro(s.incassato)} />
        <Numero e="Da incassare" v={euro(s.daIncassare)} />
        <Numero e="Occupazione" v={percento(s.occupazione)} />
        <Numero e="Notti vendute" v={s.notti} />
        <Numero e="Prezzo medio" v={euro(s.prezzoMedio)} />
      </div>
      {s.senzaPrezzo > 0 && <p className="text-xs text-slate-500">{s.senzaPrezzo} prenotazioni senza prezzo: i totali sono parziali.</p>}
      <DatiPeriodo periodo={periodo} stat={s} units={units} bookings={bookings} onPeriodo={setPeriodo} onSelect={onSelect} />
    </Pannello>
  )
}

function Numero({ e, v }: { e: string; v: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{e}</p>
      <p className="num text-xl text-slate-900">{v}</p>
    </div>
  )
}
