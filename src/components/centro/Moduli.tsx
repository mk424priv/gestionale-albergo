import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Booking } from '../../types'
import type { Unit } from '../../data/units'
import { formatShort, todayISO, addDays } from '../../lib/dates'
import { daComunicare } from '../../lib/alloggiati/giornata'
import { euro, percento, type Statistiche } from '../../lib/periodo'

/** Riquadri dei servizi: dati in tempo reale; un clic apre il dettaglio. */
export default function Moduli({ stat, bookings, units }: { stat: Statistiche; bookings: Booking[]; units: Unit[] }) {
  const oggi = todayISO()
  const nome = (id: string) => units.find((u) => u.id === id)?.label ?? '—'
  const prossimi = bookings.filter((b) => b.checkIn >= oggi).sort((a, b) => a.checkIn.localeCompare(b.checkIn)).slice(0, 4)
  const arriviOggi = bookings.filter((b) => b.checkIn === oggi).length
  const partenzeOggi = bookings.filter((b) => b.checkOut === oggi).length
  const inAttesa = bookings.filter((b) => b.checkOut > oggi && b.status !== 'confermata').length
  const schedine = daComunicare(bookings, oggi) + daComunicare(bookings, addDays(oggi, -1))
  const incassatoPct = stat.fatturato ? stat.incassato / stat.fatturato : 0

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      <Tile to="/albergo/prenotazioni" icona="📅" titolo="Prenotazioni" colore="from-teal-500 to-cyan-600">
        <p className="num text-2xl text-slate-900">{arriviOggi} <span className="text-sm font-semibold text-slate-400">{arriviOggi === 1 ? 'arrivo' : 'arrivi'}</span> · {partenzeOggi} <span className="text-sm font-semibold text-slate-400">{partenzeOggi === 1 ? 'partenza' : 'partenze'} oggi</span></p>
        <ul className="mt-2 space-y-1">
          {prossimi.length === 0 && <li className="text-sm text-slate-400">Nessun arrivo in programma</li>}
          {prossimi.map((b) => (
            <li key={b.id} className="flex justify-between gap-2 text-sm">
              <span className="truncate text-slate-700 font-medium">{b.guestName}</span>
              <span className="shrink-0 text-slate-400">{nome(b.unitId)} · {formatShort(b.checkIn)}</span>
            </li>
          ))}
        </ul>
        {inAttesa > 0 && <p className="mt-2 text-xs font-semibold text-amber-700">{inAttesa} da confermare</p>}
      </Tile>

      <Tile to="/albergo/incassi" icona="💶" titolo="Gestione incassi" colore="from-amber-500 to-orange-500">
        <p className="num text-2xl text-slate-900">{euro(stat.fatturato)} <span className="text-sm font-semibold text-slate-400">fatturato</span></p>
        <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${Math.min(incassatoPct * 100, 100)}%` }} /></div>
        <div className="mt-1.5 flex justify-between text-sm">
          <span className="text-emerald-700 font-semibold">Incassato {euro(stat.incassato)}</span>
          <span className={stat.daIncassare > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>Da incassare {euro(stat.daIncassare)}</span>
        </div>
        <p className="mt-1 text-xs text-slate-400">Prezzo medio a notte {euro(stat.prezzoMedio)} · occupazione {percento(stat.occupazione)}</p>
      </Tile>

      <Tile to="/albergo/magazzino" icona="📦" titolo="Magazzino virtuale" colore="from-violet-500 to-indigo-500">
        <p className="text-sm text-slate-500">Scorte di saponi, biancheria e materiali: il magazzino non è ancora attivo.</p>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">In arrivo</p>
      </Tile>

      <Tile to="/adempimenti" icona="🛂" titolo="Adempimenti" colore="from-rose-500 to-pink-500" allarme={schedine > 0}>
        <p className="num text-2xl text-slate-900">{schedine} <span className="text-sm font-semibold text-slate-400">{schedine === 1 ? 'arrivo da comunicare' : 'arrivi da comunicare'}</span></p>
        <p className="mt-1 text-sm text-slate-500">{schedine === 0 ? 'Alloggiati Web in regola.' : 'Questura (Alloggiati Web): entro 24 ore dall’arrivo.'}</p>
        <p className="mt-1 text-xs text-slate-400">ISTAT e imposta di soggiorno: in arrivo</p>
      </Tile>
    </div>
  )
}

function Tile({ to, icona, titolo, colore, allarme, children }: {
  to: string; icona: string; titolo: string; colore: string; allarme?: boolean; children: ReactNode
}) {
  return (
    <Link to={to} className={`group block rounded-3xl bg-white border shadow-sm p-4 hover:shadow-md transition-shadow ${allarme ? 'border-rose-300' : 'border-slate-200'}`}>
      <div className="flex items-center gap-2.5 mb-2.5">
        <span className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${colore} flex items-center justify-center text-xl shadow-sm`}>{icona}</span>
        <h3 className="font-display font-extrabold text-slate-900">{titolo}</h3>
        {allarme && <span className="ml-1 w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />}
        <span className="ml-auto text-slate-300 group-hover:text-teal-600">›</span>
      </div>
      {children}
    </Link>
  )
}
