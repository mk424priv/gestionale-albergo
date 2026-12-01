import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BedDouble, Bot, CalendarDays, ChartLine, ClipboardCheck, FileText, Landmark, Package, Settings,
  Sparkles, UserRound, UtensilsCrossed, Wallet, BarChart3, type LucideIcon,
} from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { useTabelle } from '../store/tabelle'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { calcolaAvvisi } from '../lib/avvisi'
import { calcolaModuli, tutteLeNotifiche, urgenti, type IdModulo, type Modulo, type Notifica } from '../lib/moduli'
import { euro, intervallo, percento, statistiche } from '../lib/periodo'
import { useMedia } from '../lib/useMedia'
import Cruscotto, { type Quale } from '../components/centro/Cruscotto'
import RoomPanel from '../components/centro/RoomPanel'
import Pannello from '../components/centro/Pannello'

const ICONE: Record<IdModulo, LucideIcon> = {
  camere: BedDouble, prenotazioni: CalendarDays, ospiti: UserRound, questura: FileText,
  adempimenti: ClipboardCheck, imposta: Landmark, istat: BarChart3, incassi: Wallet, pulizie: Sparkles,
  ristorante: UtensilsCrossed, magazzino: Package, andamento: ChartLine, impostazioni: Settings,
}

// Moduli senza una pagina propria: aprono un pannello di dettaglio.
const PANNELLO: Partial<Record<IdModulo, Quale>> = { pulizie: 'pulizie' }

const DESCRIZIONE_IN_ARRIVO: Partial<Record<IdModulo, string>> = {
  ospiti: 'Anagrafica degli ospiti: storico dei soggiorni, preferenze, consensi privacy e marketing.',
  imposta: 'Calcolo dell’imposta di soggiorno per ospite e notte, esenzioni, versamenti al Comune e riepilogo per la dichiarazione annuale.',
  istat: 'Arrivi e presenze per provenienza, pronti per il portale statistico della Regione.',
  ristorante: 'Coperti, cassa, menù con allergeni e registri HACCP.',
  magazzino: 'Prodotti con codice a barre o foto, scorte e acquisti ricorrenti.',
}

/**
 * Centro di controllo: un pannello centrale fisso con i numeri del giorno e
 * tutte le notifiche, e intorno, a cerchio, tutti i moduli del gestionale.
 */
export default function CentroControllo() {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const { pronte } = useTabelle()
  const navigate = useNavigate()
  const today = todayISO()
  const cerchio = useMedia('(min-width: 1024px) and (min-height: 640px)')
  const [pannello, setPannello] = useState<Quale | null>(null)
  const [inArrivo, setInArrivo] = useState<Modulo | null>(null)
  const [camera, setCamera] = useState<{ unitId: string; giorno: string } | null>(null)

  const moduli = useMemo(() => calcolaModuli({ bookings, struttura, today, tabellePronte: pronte }), [bookings, struttura, today, pronte])
  const avvisi = useMemo(() => calcolaAvvisi({ bookings, struttura, today, tabellePronte: pronte }), [bookings, struttura, today, pronte])
  const feed = tutteLeNotifiche(moduli)

  function apriModulo(m: Modulo) {
    if (m.stato === 'in_arrivo' && !m.to) return setInArrivo(m)
    const q = PANNELLO[m.id]
    if (q) return setPannello(q)
    if (m.to) navigate(m.to)
  }
  function apriNotifica(n: Notifica) {
    if (n.to) return navigate(n.to)
    const q = PANNELLO[n.modulo]
    if (q) setPannello(q)
  }

  const hub = <Hub moduli={moduli} feed={feed} today={today} onNotifica={apriNotifica} />
  const unitaCamera = camera ? struttura.units.find((u) => u.id === camera.unitId) : undefined

  return (
    <div className="h-full w-full mx-auto max-w-[1800px] px-2.5 sm:px-5 py-2 sm:py-4 overflow-hidden">
      {cerchio ? (
        <div className="relative h-full w-full">
          <Collegamenti moduli={moduli} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(44%,44rem)] h-[50%] z-10">{hub}</div>
          {moduli.map((m, i) => {
            const { x, y } = posizione(i, moduli.length)
            return (
              <div key={m.id} className="absolute z-20 -translate-x-1/2 -translate-y-1/2 w-[clamp(9.5rem,13vw,11.5rem)]" style={{ left: `${x}%`, top: `${y}%` }}>
                <Satellite m={m} onClick={() => apriModulo(m)} />
              </div>
            )
          })}
        </div>
      ) : (
        <div className="h-full flex flex-col gap-2.5">
          <div className="flex-1 min-h-0">{hub}</div>
          <nav aria-label="Moduli" className="shrink-0 grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 gap-1.5 sm:gap-2">
            {moduli.map((m) => <Satellite key={m.id} m={m} compatto onClick={() => apriModulo(m)} />)}
          </nav>
        </div>
      )}

      <Cruscotto units={struttura.units} bookings={bookings} day={today} today={today} avvisi={avvisi}
        ristorante={struttura.moduli.ristorante} soloPannelli aperto={pannello} onAperto={setPannello}
        onSelect={(u, g) => setCamera({ unitId: u.id, giorno: g ?? today })} />

      {inArrivo && (
        <Pannello icona={ICONE[inArrivo.id]} titolo={inArrivo.nome} sotto="Modulo in arrivo" onClose={() => setInArrivo(null)}>
          <p className="text-stone-600">{DESCRIZIONE_IN_ARRIVO[inArrivo.id] ?? 'Questa funzione arriverà nelle prossime versioni.'}</p>
          <p className="text-sm text-stone-500">Quando sarà pronta, le sue notifiche compariranno da sole nel centro di controllo.</p>
        </Pannello>
      )}
      {unitaCamera && camera && <RoomPanel key={unitaCamera.id + camera.giorno} unit={unitaCamera} day={camera.giorno} onClose={() => setCamera(null)} />}
    </div>
  )
}

/** Punto dell'ellisse per il modulo i di n, partendo dall'alto in senso orario (in % del contenitore). */
const RX = 42, RY = 44
function posizione(i: number, n: number) {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n
  return { x: 50 + RX * Math.cos(a), y: 50 + RY * Math.sin(a) }
}

function Collegamenti({ moduli }: { moduli: Modulo[] }) {
  return (
    <svg aria-hidden className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
      <ellipse cx="50" cy="50" rx={RX} ry={RY} fill="none" stroke="var(--color-sabbia)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {moduli.map((m, i) => {
        const { x, y } = posizione(i, moduli.length)
        const viva = m.notifiche.length > 0
        return (
          <line key={m.id} x1="50" y1="50" x2={x} y2={y} vectorEffect="non-scaling-stroke"
            stroke={viva ? 'var(--color-ambra)' : 'var(--color-sabbia)'} strokeWidth={viva ? 1.5 : 1}
            strokeDasharray={m.stato === 'in_arrivo' ? '3 4' : undefined} className={viva ? 'linea-viva' : ''} />
        )
      })}
    </svg>
  )
}

const TONO_PUNTO: Record<Notifica['tono'], string> = {
  critico: 'bg-[#c2410c] shadow-[0_0_10px_2px_rgba(194,65,12,0.45)]',
  attenzione: 'bg-ambra shadow-[0_0_10px_2px_rgba(233,162,59,0.55)]',
  info: 'bg-notte-500',
  ok: 'bg-[#2f9e62]',
}
const TONO_NOME: Record<Notifica['tono'], string> = { critico: 'Urgente', attenzione: 'Da fare', info: 'Informazione', ok: 'In regola' }

function Hub({ moduli, feed, today, onNotifica }: { moduli: Modulo[]; feed: Notifica[]; today: string; onNotifica: (n: Notifica) => void }) {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const units = struttura.units
  const nomeModulo = (id: IdModulo) => moduli.find((m) => m.id === id)?.nome ?? ''

  const dati = useMemo(() => {
    const giorni = Array.from({ length: 14 }, (_, i) => addDays(today, i - 6))
    const occ = giorni.map((g) => statistiche(bookings, units, g, addDays(g, 1)).occupazione)
    const { da, a } = intervallo({ vista: 'mese', ref: today })
    const giorniMese: string[] = []
    for (let g = da; g < a; g = addDays(g, 1)) giorniMese.push(g)
    let cumulato = 0
    const fatt = giorniMese.map((g) => (cumulato += statistiche(bookings, units, g, addDays(g, 1)).fatturato))
    const mese = statistiche(bookings, units, da, a)
    const oggi = statistiche(bookings, units, today, addDays(today, 1))
    const saldi = bookings.reduce((s, b) => s + Math.max((b.prezzo ?? 0) - (b.incassato ?? 0), 0), 0)
    const aperti = bookings.filter((b) => (b.prezzo ?? 0) > (b.incassato ?? 0)).length
    return {
      occ, fatt, oggiIdx: 6, mese, oggi, saldi, aperti,
      arrivi: bookings.filter((b) => b.checkIn === today).length,
      partenze: bookings.filter((b) => b.checkOut === today).length,
      domani: bookings.filter((b) => b.checkIn === addDays(today, 1)).length,
    }
  }, [bookings, units, today])

  const nUrgenti = urgenti(feed)
  const giorno = fromISO(today).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  const data = giorno.charAt(0).toUpperCase() + giorno.slice(1)
  const nomeMese = fromISO(today).toLocaleDateString('it-IT', { month: 'long' })

  return (
    <section aria-label="Situazione di oggi" className="hub h-full rounded-[28px] bg-white border border-sabbia flex flex-col overflow-hidden">
      <header className="shrink-0 px-4 sm:px-5 pt-3.5 sm:pt-4 pb-2.5 flex items-center gap-3 border-b border-sabbia/70">
        <span className="relative w-10 h-10 shrink-0 rounded-full bg-notte-700 text-ambra flex items-center justify-center shadow-[0_0_18px_rgba(233,162,59,0.35)]">
          <Bot size={20} aria-hidden />
          <span className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full bg-ambra ring-2 ring-white battito" />
        </span>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl text-notte-700 leading-tight">Centro di controllo</h1>
          <p className="text-xs text-stone-500 truncate">{data} · agente in preparazione</p>
        </div>
        <span className={`ml-auto shrink-0 text-xs font-bold px-2.5 py-1 rounded-full ${nUrgenti > 0 ? 'bg-[#fbe7c6] text-[#8a4b07]' : 'bg-[#e3f3e8] text-[#1e6b43]'}`}>
          {nUrgenti > 0 ? `${nUrgenti} da fare` : 'Tutto in regola'}
        </span>
      </header>

      <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 divide-x divide-sabbia/70 border-b border-sabbia/70">
        <Numero etichetta="Occupazione stanotte" valore={percento(dati.oggi.occupazione)} sotto="ultimi 7 e prossimi 7 giorni">
          <Linea valori={dati.occ} segno={dati.oggiIdx} max={1} formato={percento} />
        </Numero>
        <Numero etichetta="Arrivi · partenze" valore={`${dati.arrivi} · ${dati.partenze}`} sotto={`domani ${dati.domani} ${dati.domani === 1 ? 'arrivo' : 'arrivi'}`} />
        <Numero etichetta={`Fatturato ${nomeMese}`} valore={euro(dati.mese.fatturato)} sotto={`incassato ${euro(dati.mese.incassato)}`}>
          <Linea valori={dati.fatt} formato={euro} />
        </Numero>
        <Numero etichetta="Da incassare" valore={euro(dati.saldi)} sotto={dati.aperti === 1 ? '1 saldo aperto' : `${dati.aperti} saldi aperti`} evidenza={dati.saldi > 0} />
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <h2 className="shrink-0 px-4 sm:px-5 pt-2.5 pb-1 font-sans text-[11px] font-bold uppercase tracking-wider text-stone-500">
          Notifiche · {feed.length}
        </h2>
        <ul className="flex-1 min-h-0 overflow-y-auto px-2 sm:px-3 pb-2">
          {feed.length === 0 && <li className="px-2 py-3 text-sm text-stone-500">Nessuna notifica: tutto in regola.</li>}
          {feed.map((n) => (
            <li key={n.id}>
              <button onClick={() => onNotifica(n)} className="w-full text-left flex items-start gap-3 px-2 py-2 rounded-xl hover:bg-notte-50">
                <span className={`mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full ${TONO_PUNTO[n.tono]}`} title={TONO_NOME[n.tono]} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="font-bold text-sm text-[#1c2433] truncate">{n.titolo}</span>
                    <span className="ml-auto shrink-0 text-[11px] font-semibold text-stone-500">{nomeModulo(n.modulo)}</span>
                  </span>
                  <span className="block text-xs text-stone-500 truncate">{n.testo}</span>
                </span>
                <span className="sr-only">{TONO_NOME[n.tono]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Numero({ etichetta, valore, sotto, evidenza, children }: { etichetta: string; valore: string; sotto: string; evidenza?: boolean; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 px-3 sm:px-4 py-2 sm:py-2.5 flex flex-col">
      <span className="text-[11px] font-semibold text-stone-500 truncate">{etichetta}</span>
      <span className={`num text-lg sm:text-xl leading-tight tabular-nums ${evidenza ? 'text-[#8a4b07]' : 'text-[#1c2433]'}`}>{valore}</span>
      {children}
      <span className="text-[10.5px] text-stone-500 truncate">{sotto}</span>
    </div>
  )
}

/** Piccolo grafico a linea di una sola serie, con il valore al passaggio del mouse. */
function Linea({ valori, segno, max, formato }: { valori: number[]; segno?: number; max?: number; formato: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  const top = Math.max(max ?? 0, ...valori, 1e-9)
  const W = 100, H = 24
  const px = (i: number) => (valori.length < 2 ? 0 : (i / (valori.length - 1)) * W)
  const py = (v: number) => H - 2 - (v / top) * (H - 4)
  const punti = valori.map((v, i) => `${px(i)},${py(v)}`).join(' ')
  const i = hover ?? segno
  return (
    <div className="relative h-6 my-0.5" onMouseLeave={() => setHover(null)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setHover(Math.max(0, Math.min(valori.length - 1, Math.round(((e.clientX - r.left) / r.width) * (valori.length - 1)))))
      }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full overflow-visible" aria-hidden>
        <polygon points={`0,${H} ${punti} ${W},${H}`} fill="var(--color-notte-100)" opacity="0.6" />
        <polyline points={punti} fill="none" stroke="var(--color-notte-700)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {i != null && <line x1={px(i)} x2={px(i)} y1="0" y2={H} stroke="var(--color-ambra)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover != null && (
        <span className="absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 rounded-md bg-notte-700 text-white text-[10.5px] font-bold whitespace-nowrap pointer-events-none" style={{ left: `${px(hover)}%` }}>
          {formato(valori[hover])}
        </span>
      )}
    </div>
  )
}

function Satellite({ m, compatto, onClick }: { m: Modulo; compatto?: boolean; onClick: () => void }) {
  const Icona = ICONE[m.id]
  const n = m.notifiche.length
  const urgente = m.notifiche.some((x) => x.tono === 'critico' || x.tono === 'attenzione')
  const spento = m.stato !== 'attivo'
  const etichettaStato = m.stato === 'in_arrivo' ? 'In arrivo' : m.stato === 'spento' ? 'Non attivo' : ''
  const aria = `${m.nome}${m.valore ? `: ${m.valore} ${m.sotto}` : ''}${n ? `, ${n} notifiche` : ''}${etichettaStato ? `, ${etichettaStato}` : ''}`

  const badge = n > 0 && (
    <span className={`absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-extrabold flex items-center justify-center ring-2 ring-crema ${
      urgente ? 'bg-ambra text-notte-700 shadow-[0_0_12px_3px_rgba(233,162,59,0.55)]' : 'bg-notte-700 text-white'}`}>{n}</span>
  )

  if (compatto) {
    return (
      <button onClick={onClick} aria-label={aria}
        className={`relative min-w-0 rounded-2xl border px-1.5 py-2 flex flex-col items-center gap-1 text-center ${
          spento ? 'border-dashed border-sabbia bg-white/60 text-stone-500' : 'border-sabbia bg-white text-notte-700'} ${urgente ? 'satellite-vivo' : ''}`}>
        <Icona size={20} strokeWidth={1.9} aria-hidden />
        <span className="w-full text-[10.5px] font-bold leading-tight truncate">{m.nome}</span>
        <span className="w-full text-[10px] text-stone-500 leading-tight truncate">{etichettaStato || m.valore || ' '}</span>
        {badge}
      </button>
    )
  }

  return (
    <button onClick={onClick} aria-label={aria}
      className={`relative w-full rounded-2xl border px-3 py-2.5 flex items-center gap-2.5 text-left transition hover:-translate-y-px hover:shadow-md ${
        spento ? 'border-dashed border-sabbia bg-crema/90' : 'border-sabbia bg-white'} ${urgente ? 'satellite-vivo' : ''}`}>
      <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${spento ? 'bg-sabbia/50 text-stone-500' : 'bg-notte-50 text-notte-700'}`}>
        <Icona size={20} strokeWidth={1.9} aria-hidden />
      </span>
      <span className="min-w-0 flex flex-col">
        <span className={`text-[13px] font-bold leading-tight truncate ${spento ? 'text-stone-500' : 'text-notte-700'}`}>{m.nome}</span>
        {m.valore && m.stato === 'attivo'
          ? <span className="num text-[15px] leading-tight text-[#1c2433] truncate">{m.valore}</span>
          : <span className="text-[11px] font-semibold text-stone-500 leading-tight">{etichettaStato || m.sotto}</span>}
        {m.valore && m.stato === 'attivo' && <span className="text-[10.5px] text-stone-500 leading-tight truncate">{m.sotto}</span>}
      </span>
      {badge}
    </button>
  )
}
