import { useState, type ReactNode } from 'react'
import {
  ArrowLeftRight, BadgeCheck, BedDouble, Bell, Building2, CircleCheck, ClipboardList, CreditCard,
  FileText, Hourglass, IdCard, Sparkles, Tag, TrendingUp, UtensilsCrossed, Wallet, type LucideIcon,
} from 'lucide-react'
import type { IconaAvviso } from '../../lib/avvisi'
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

export type Quale = 'andamento' | 'movimenti' | 'saldi' | 'questura' | 'pulizie' | 'ristorante' | 'avvisi'

export const ICONE_AVVISO: Record<IconaAvviso, LucideIcon> = {
  questura: FileText, documento: IdCard, soldi: Wallet, attesa: Hourglass, prezzo: Tag,
  tabelle: ClipboardList, azienda: Building2, cin: BadgeCheck, ok: CircleCheck,
}

/**
 * Icone-widget del centro di controllo: ognuna mostra un numero vivo e al clic
 * apre il suo dettaglio. Sul telefono restano su una riga sola.
 */
export default function Cruscotto({ units, bookings, day, today, avvisi, ristorante, onSelect, aperto: apertoEsterno, onAperto, soloPannelli }: {
  units: Unit[]
  bookings: Booking[]
  day: string
  today: string
  avvisi: Avviso[]
  ristorante: boolean
  onSelect: (u: Unit, giorno?: string) => void
  /** Pannello aperto, quando lo decide il genitore (centro di controllo). */
  aperto?: Quale | null
  onAperto?: (q: Quale | null) => void
  /** Solo i pannelli di dettaglio, senza la fila di indicatori. */
  soloPannelli?: boolean
}) {
  const [apertoInterno, setApertoInterno] = useState<Quale | null>(null)
  const aperto = apertoEsterno !== undefined ? apertoEsterno : apertoInterno
  const setAperto = (q: Quale | null) => (onAperto ? onAperto(q) : setApertoInterno(q))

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
  const nomeMese = new Date(day + 'T12:00:00').toLocaleDateString('it-IT', { month: 'long' })
  const occupateOggi = units.filter((u) => bookings.some((b) => b.unitId === u.id && b.checkIn <= day && day < b.checkOut)).length
  const nome = (id: string) => units.find((u) => u.id === id)?.label ?? '—'
  const apri = (u: string, g?: string) => {
    const unit = units.find((x) => x.id === u)
    if (unit) { setAperto(null); onSelect(unit, g) }
  }

  return (
    <>
      {!soloPannelli && <div className="shrink-0 grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2.5">
        <Widget icona={BedDouble} etichetta="Occupazione" valore={percento(giorno.occupazione)} sotto={`${occupateOggi} su ${units.length} stanotte`} colore="notte" onClick={() => setAperto('andamento')} />
        <Widget icona={ArrowLeftRight} etichetta="Arrivi/partenze" breve="Arrivi/part." valore={`${arrivi.length} · ${partenze.length}`} sotto="nel giorno" colore="verde" onClick={() => setAperto('movimenti')} />
        <Widget icona={TrendingUp} etichetta="Fatturato" valore={euroK(mese.fatturato)} sotto={`in ${nomeMese}`} colore="notte" onClick={() => setAperto('andamento')} />
        <Widget icona={CreditCard} etichetta="Da incassare" valore={euroK(totSaldi)} sotto={saldi.length === 1 ? '1 saldo' : `${saldi.length} saldi`} colore="ambra" acceso={totSaldi > 0} onClick={() => setAperto('saldi')} />
        <Widget icona={FileText} etichetta="Questura" valore={daInviare} sotto={daInviare === 0 ? 'tutto inviato' : 'da inviare'} colore="rosso" acceso={daInviare > 0} onClick={() => setAperto('questura')} />
        <Widget icona={Sparkles} etichetta="Pulizie" valore={partenze.length} sotto="da preparare" colore="neutro" onClick={() => setAperto('pulizie')} />
        <Widget icona={UtensilsCrossed} etichetta="Ristorante" valore={ristorante ? '–' : 'Spento'} sotto={ristorante ? 'in arrivo' : 'non attivo'} colore="viola" onClick={() => setAperto('ristorante')} />
        <Widget icona={Bell} etichetta="Avvisi" valore={promemoria} sotto={urgenti > 0 ? `${urgenti} urgenti` : 'nessuna urgenza'} colore="rosso" acceso={urgenti > 0} onClick={() => setAperto('avvisi')} />
      </div>}

      {aperto === 'andamento' && (
        <Andamento units={units} bookings={bookings} day={day} onClose={() => setAperto(null)} onSelect={(u, g) => apri(u.id, g)} />
      )}

      {aperto === 'movimenti' && (
        <Pannello icona={ArrowLeftRight} titolo="Arrivi e partenze" sotto={formatShort(day)} onClose={() => setAperto(null)}>
          <Lista titolo={`Arrivi · ${arrivi.length}`} vuoto="Nessun arrivo.">
            {arrivi.map((b) => {
              const s = statoArrivo(b)
              return (
                <Riga key={b.id} onClick={() => apri(b.unitId, day)} titolo={b.guestName}
                  sotto={`${nome(b.unitId)} · ${nights(b.checkIn, b.checkOut)} notti · ${STATO_SCHEDINE_LABEL[s.stato]}`}
                  destra={<Link to={`/albergo/checkin/${b.id}`} onClick={(e) => e.stopPropagation()} className="text-xs font-semibold text-marca">Registra ospiti</Link>} />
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
        <Pannello icona={CreditCard} titolo="Da incassare" sotto={`${euro(totSaldi)} su ${saldi.length} prenotazioni`} onClose={() => setAperto(null)}>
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
        <Pannello icona={FileText} titolo="Questura (Alloggiati Web)" sotto="Arrivi di ieri e di oggi: comunicazione entro 24 ore" onClose={() => setAperto(null)}>
          <Lista titolo={`Da comunicare · ${daInviare}`} vuoto="Tutto comunicato.">
            {questura.map((q) => (
              <Riga key={q.booking.id} onClick={() => apri(q.booking.unitId, q.booking.checkIn)} titolo={q.booking.guestName}
                sotto={`${nome(q.booking.unitId)} · arrivo ${formatShort(q.booking.checkIn)}`}
                destra={<span className={`text-xs font-semibold ${q.stato === 'inviata' ? 'text-emerald-700' : q.stato === 'pronta' ? 'text-marca' : 'text-rose-700'}`}>{STATO_SCHEDINE_LABEL[q.stato]}</span>} />
            ))}
          </Lista>
          <Link to="/adempimenti" className="block text-center py-3 rounded-xl font-semibold text-white bg-notte-600 hover:bg-notte-700">Apri gli adempimenti</Link>
        </Pannello>
      )}

      {aperto === 'pulizie' && (
        <Pannello icona={Sparkles} titolo="Pulizie" sotto={`Camere da preparare dopo le partenze del ${formatShort(day)}`} onClose={() => setAperto(null)}>
          <Lista titolo={`Da pulire · ${partenze.length}`} vuoto="Nessuna partenza: niente cambi camera.">
            {partenze.map((b) => {
              const riarrivo = bookings.some((x) => x.unitId === b.unitId && x.checkIn === day)
              return <Riga key={b.id} onClick={() => apri(b.unitId, day)} titolo={nome(b.unitId)} sotto={`Parte ${b.guestName}`}
                destra={riarrivo ? <span className="text-xs font-bold text-(--h-8a4b07)">Arriva un ospite oggi</span> : <span className="text-xs text-stone-500">Nessun arrivo</span>} />
            })}
          </Lista>
          <p className="text-xs text-stone-500">Per ora una camera è da pulire nel giorno della partenza. La spunta "pulita" arriverà con il modulo pulizie.</p>
        </Pannello>
      )}

      {aperto === 'ristorante' && (
        <Pannello icona={UtensilsCrossed} titolo="Ristorante" onClose={() => setAperto(null)}>
          <p className="text-sm text-stone-600">
            Coperti, cassa, allergeni e controlli HACCP del giorno compariranno qui quando costruiremo il modulo ristorante.
          </p>
          <Link to="/ristorante" className="block text-center py-3 rounded-xl font-semibold text-marca bg-notte-50 border border-notte-200">Vai al ristorante</Link>
        </Pannello>
      )}

      {aperto === 'avvisi' && (
        <Pannello icona={Bell} titolo="Avvisi" sotto={urgenti > 0 ? `${urgenti} urgenti` : 'Nessuna urgenza'} onClose={() => setAperto(null)}>
          <ul className="space-y-2">
            {avvisi.map((x) => (
              <li key={x.id} className={`rounded-2xl border p-3 bg-superficie ${x.tono === 'critico' ? 'border-rose-300' : x.tono === 'attenzione' ? 'border-amber-300' : 'border-stone-200'}`}>
                <p className="font-semibold text-stone-900 flex items-center gap-2">{(() => { const I = ICONE_AVVISO[x.icona]; return <I size={18} className="shrink-0 text-marca" aria-hidden /> })()}{x.titolo}</p>
                <p className="text-sm text-stone-500 mt-0.5">{x.testo}</p>
                {x.to && <Link to={x.to} className="inline-block mt-1.5 text-sm font-semibold text-marca">{x.azione ?? 'Apri'}</Link>}
              </li>
            ))}
          </ul>
        </Pannello>
      )}
    </>
  )
}

/** 1.234 € → "1.234 €", 12.500 € → "12,5k €" quando lo spazio è poco. */
function euroK(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace('.', ',')}k €`
  return `${Math.round(n).toLocaleString('it-IT')} €`
}

const COLORI = {
  notte: { icona: 'bg-(--h-dce6f3) text-marca', barra: 'bg-notte-700', valore: 'text-ink' },
  verde: { icona: 'bg-(--h-d8efe0) text-(--h-1e6b43)', barra: 'bg-(--h-2f9e62)', valore: 'text-ink' },
  ambra: { icona: 'bg-(--h-fbe7c6) text-(--h-8a4b07)', barra: 'bg-ambra', valore: 'text-(--h-8a4b07)' },
  rosso: { icona: 'bg-(--h-fbe2df) text-(--h-a3291c)', barra: 'bg-(--h-c2410c)', valore: 'text-(--h-a3291c)' },
  neutro: { icona: 'bg-(--h-f1ece4) text-(--h-5b5040)', barra: 'bg-(--h-cbbfae)', valore: 'text-ink' },
  viola: { icona: 'bg-(--h-ebe1f5) text-(--h-5b3a86)', barra: 'bg-(--h-7c5bb0)', valore: 'text-ink' },
}

function Widget({ icona: Icona, etichetta, breve, valore, sotto, colore, acceso = true, onClick }: {
  icona: LucideIcon; etichetta: string; breve?: string; valore: ReactNode; sotto: string
  colore: keyof typeof COLORI; acceso?: boolean; onClick: () => void
}) {
  const c = acceso ? COLORI[colore] : COLORI.neutro
  return (
    <button onClick={onClick}
      className="relative min-w-0 overflow-hidden text-left rounded-xl xl:rounded-2xl bg-superficie border border-(--h-ede3d3) shadow-[0_1px_2px_rgba(60,40,10,0.05)] px-2 pt-1.5 pb-2 xl:px-3 xl:py-3 flex items-center gap-2.5 hover:shadow-md hover:-translate-y-px transition">
      <span className={`hidden xl:flex w-9 h-9 shrink-0 rounded-xl items-center justify-center ${c.icona}`}>
        <Icona size={20} strokeWidth={2} aria-hidden />
      </span>
      <span className="min-w-0 flex flex-col">
        <span className="text-[10.5px] xl:text-xs font-semibold text-stone-500 truncate">
          <span className="xl:hidden">{breve ?? etichetta}</span>
          <span className="hidden xl:inline">{etichetta}</span>
        </span>
        <span className={`num text-[17px] xl:text-[21px] leading-tight whitespace-nowrap ${acceso ? c.valore : 'text-ink'}`}>{valore}</span>
        <span className="hidden xl:block text-[11.5px] text-stone-500 truncate">{sotto}</span>
      </span>
      <span className={`xl:hidden absolute left-0 right-0 top-0 h-[3px] ${c.barra}`} />
    </button>
  )
}

function Lista({ titolo, vuoto, children }: { titolo: string; vuoto: string; children: ReactNode }) {
  const vuota = Array.isArray(children) && children.length === 0
  return (
    <section>
      <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">{titolo}</h3>
      {vuota ? <p className="text-sm text-stone-500">{vuoto}</p> : <ul className="space-y-2">{children}</ul>}
    </section>
  )
}

function Riga({ titolo, sotto, destra, onClick }: { titolo: string; sotto: string; destra?: ReactNode; onClick: () => void }) {
  return (
    <li onClick={onClick} className="rounded-2xl bg-superficie border border-stone-200 p-3 flex items-center gap-3 cursor-pointer hover:border-notte-300">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-stone-900 truncate">{titolo}</span>
        <span className="block text-xs text-stone-500 truncate">{sotto}</span>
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
    <Pannello icona={TrendingUp} titolo="Fatturato e occupazione" largo onClose={onClose}>
      <PeriodoBar periodo={periodo} onChange={setPeriodo} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Numero e="Fatturato" v={euro(s.fatturato)} />
        <Numero e="Incassato" v={euro(s.incassato)} />
        <Numero e="Da incassare" v={euro(s.daIncassare)} />
        <Numero e="Occupazione" v={percento(s.occupazione)} />
        <Numero e="Notti vendute" v={s.notti} />
        <Numero e="Prezzo medio" v={euro(s.prezzoMedio)} />
      </div>
      {s.senzaPrezzo > 0 && <p className="text-xs text-stone-500">{s.senzaPrezzo} prenotazioni senza prezzo: i totali sono parziali.</p>}
      <DatiPeriodo periodo={periodo} stat={s} units={units} bookings={bookings} onPeriodo={setPeriodo} onSelect={onSelect} />
    </Pannello>
  )
}

function Numero({ e, v }: { e: string; v: ReactNode }) {
  return (
    <div className="rounded-2xl bg-superficie border border-stone-200 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{e}</p>
      <p className="num text-xl text-stone-900">{v}</p>
    </div>
  )
}
