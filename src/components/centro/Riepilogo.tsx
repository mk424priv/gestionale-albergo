import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Booking } from '../../types'
import type { Unit } from '../../data/units'
import type { Struttura } from '../../store/struttura'
import type { Avviso, Sezione, Tono } from '../../lib/avvisi'
import { presentOn, checkInsOn, checkOutsOn } from '../../store/bookings'
import { euro, percento } from '../../lib/periodo'
import { formatLong } from '../../lib/dates'

const PUNTO: Record<Tono, string> = {
  critico: 'bg-rose-500',
  attenzione: 'bg-amber-500',
  info: 'bg-sky-500',
  ok: 'bg-emerald-500',
}

/** Un solo banner con lo stato di tutto: albergo, ristorante, adempimenti, soldi. */
export default function Riepilogo({ avvisi, bookings, units, struttura, today }: {
  avvisi: Avviso[]; bookings: Booking[]; units: Unit[]; struttura: Struttura; today: string
}) {
  const di = (s: Sezione) => avvisi.filter((a) => a.sezione === s && a.tono !== 'ok')
  const urgenti = avvisi.filter((a) => a.tono === 'critico' || a.tono === 'attenzione').length

  const occupate = presentOn(bookings, today).length
  const arrivi = checkInsOn(bookings, today).length
  const partenze = checkOutsOn(bookings, today).length
  const aperti = bookings
    .filter((b) => b.checkOut > today)
    .reduce((s, b) => s + Math.max((b.prezzo ?? 0) - (b.incassato ?? 0), 0), 0)
  const prossimi = bookings.filter((b) => b.checkOut > today)
  const previsto = prossimi.reduce((s, b) => s + (b.prezzo ?? 0), 0)

  return (
    <section aria-label="Riepilogo" className={`rounded-3xl border shadow-sm overflow-hidden bg-white ${urgenti > 0 ? 'border-amber-300' : 'border-emerald-300'}`}>
      <header className={`px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 ${urgenti > 0 ? 'bg-gradient-to-r from-amber-50 to-rose-50' : 'bg-emerald-50'}`}>
        <h2 className="text-lg font-extrabold text-slate-900">Riepilogo di oggi</h2>
        <span className="text-sm text-slate-500">{formatLong(today)}</span>
        <span className={`ml-auto inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1 rounded-full ${urgenti > 0 ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>
          {urgenti > 0 ? `${urgenti} ${urgenti === 1 ? 'azione da fare' : 'azioni da fare'}` : '✓ Tutto in regola'}
        </span>
      </header>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x xl:divide-x divide-slate-100">
        {struttura.moduli.albergo && (
          <Colonna titolo="Albergo" icona="🛏️" voci={di('albergo')}>
            <Dato valore={`${occupate}/${units.length}`} etichetta={`occupate · ${percento(units.length ? occupate / units.length : 0)}`} />
            <Dato valore={arrivi} etichetta="arrivi oggi" />
            <Dato valore={partenze} etichetta="partenze oggi" />
          </Colonna>
        )}

        {struttura.moduli.ristorante && (
          <Colonna titolo="Ristorante" icona="🍽️" voci={[]}>
            <Dato valore="—" etichetta="coperti oggi" spento />
            <Dato valore="—" etichetta="incasso oggi" spento />
            <p className="col-span-full text-xs text-slate-400">Allergeni, HACCP e cassa: modulo in arrivo, qui compariranno i dati.</p>
          </Colonna>
        )}

        <Colonna titolo="Adempimenti" icona="🛂" voci={di('adempimenti')} vuoto="Questura e dati struttura in regola." />

        <Colonna titolo="Soldi" icona="💶" voci={di('soldi')}>
          <Dato valore={euro(aperti)} etichetta="da incassare" avviso={aperti > 0} />
          <Dato valore={euro(previsto)} etichetta="soggiorni in programma" />
        </Colonna>
      </div>
    </section>
  )
}

function Colonna({ titolo, icona, voci, vuoto, children }: {
  titolo: string; icona: string; voci: Avviso[]; vuoto?: string; children?: ReactNode
}) {
  return (
    <div className="p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-display font-extrabold text-slate-900">
        <span>{icona}</span>{titolo}
        {voci.some((a) => a.tono !== 'info') && <span className="ml-auto text-xs font-bold text-rose-600">{voci.filter((a) => a.tono !== 'info').length}</span>}
      </h3>
      {children && <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">{children}</div>}
      <ul className="mt-3 space-y-2">
        {voci.length === 0 && vuoto && <li className="text-sm text-emerald-700">✓ {vuoto}</li>}
        {voci.map((a) => (
          <li key={a.id} className="flex items-start gap-2 text-sm leading-snug">
            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${PUNTO[a.tono]}`} />
            <span className="min-w-0 flex-1">
              <b className="text-slate-900">{a.titolo}</b>
              <span className="block text-xs text-slate-500">{a.testo}</span>
              {a.to && <Link to={a.to} className="text-xs font-semibold text-teal-700 hover:underline">{a.azione ?? 'Apri'} ›</Link>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Dato({ valore, etichetta, spento, avviso }: { valore: ReactNode; etichetta: string; spento?: boolean; avviso?: boolean }) {
  return (
    <div>
      <p className={`num text-xl leading-tight ${spento ? 'text-slate-300' : avviso ? 'text-amber-600' : 'text-slate-900'}`}>{valore}</p>
      <p className="text-[11px] text-slate-500 leading-tight">{etichetta}</p>
    </div>
  )
}
