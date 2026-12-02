import { useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, BedDouble, Moon, Sun, CalendarDays, ChartLine, LayoutDashboard, Menu, Package, Plus, Settings,
  ShieldCheck, UtensilsCrossed, Wallet, X, GanttChart, Sparkles, UserRound, Tags, Receipt, BarChart3, Landmark, type LucideIcon,
} from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { useTabelle } from '../store/tabelle'
import { camereOf, appartamentiOf } from '../data/units'
import { calcolaAvvisi } from '../lib/avvisi'
import { todayISO } from '../lib/dates'
import NuovaPrenotazione from '../components/NuovaPrenotazione'
import { useTema } from '../lib/tema'

interface Voce {
  to: string
  label: string
  breve: string
  icon: LucideIcon
  modulo?: 'albergo' | 'ristorante'
  /** false: solo nel menu Altro e nel centro di controllo, non nella barra del PC. */
  barra?: boolean
  /** Nella barra del PC solo sugli schermi più larghi (è comunque nel centro di controllo). */
  larga?: boolean
}

const VOCI: Voce[] = [
  { to: '/', label: 'Centro di controllo', breve: 'Controllo', icon: LayoutDashboard },
  { to: '/camere', label: 'Camere', breve: 'Camere', icon: BedDouble, modulo: 'albergo' },
  { to: '/albergo/prenotazioni', label: 'Prenotazioni', breve: 'Prenotazioni', icon: CalendarDays, modulo: 'albergo' },
  { to: '/planning', label: 'Planning', breve: 'Planning', icon: GanttChart, modulo: 'albergo', larga: true },
  { to: '/pulizie', label: 'Pulizie', breve: 'Pulizie', icon: Sparkles, modulo: 'albergo', barra: false },
  { to: '/ospiti', label: 'Ospiti', breve: 'Ospiti', icon: UserRound, modulo: 'albergo', barra: false },
  { to: '/tariffe', label: 'Tariffe', breve: 'Tariffe', icon: Tags, modulo: 'albergo', barra: false },
  { to: '/ricevute', label: 'Ricevute', breve: 'Ricevute', icon: Receipt, modulo: 'albergo', barra: false },
  { to: '/imposta', label: 'Imposta di soggiorno', breve: 'Imposta', icon: Landmark, modulo: 'albergo', barra: false },
  { to: '/istat', label: 'ISTAT', breve: 'ISTAT', icon: BarChart3, modulo: 'albergo', barra: false },
  { to: '/albergo/incassi', label: 'Incassi', breve: 'Incassi', icon: Wallet, modulo: 'albergo', larga: true },
  { to: '/albergo/magazzino', label: 'Magazzino', breve: 'Magazzino', icon: Package, modulo: 'albergo', barra: false },
  { to: '/adempimenti', label: 'Adempimenti', breve: 'Adempimenti', icon: ShieldCheck, modulo: 'albergo' },
  { to: '/ristorante', label: 'Ristorante', breve: 'Ristorante', icon: UtensilsCrossed, modulo: 'ristorante', barra: false },
  { to: '/andamento', label: 'Andamento', breve: 'Andamento', icon: ChartLine, larga: true },
  { to: '/impostazioni', label: 'Impostazioni', breve: 'Impostazioni', icon: Settings },
]

const TITOLI: Record<string, string> = {
  '/camere': 'Camere',
  '/andamento': 'Andamento',
  '/imposta': 'Imposta di soggiorno',
  '/planning': 'Planning',
  '/pulizie': 'Pulizie',
  '/ospiti': 'Ospiti',
  '/tariffe': 'Tariffe stagionali',
  '/ricevute': 'Ricevute',
  '/istat': 'ISTAT, movimento clienti',
  '/albergo/prenotazioni': 'Prenotazioni',
  '/albergo/incassi': 'Incassi',
  '/albergo/magazzino': 'Magazzino',
  '/ristorante': 'Ristorante',
  '/impostazioni': 'Impostazioni struttura',
  '/adempimenti': 'Adempimenti',
}

/**
 * Cornice dell'app. Su PC: barra blu in alto con tutte le voci (icona e nome).
 * Su telefono e tablet: intestazione con Indietro e barra delle voci in basso.
 * Ogni pagina diversa dal centro di controllo ha il suo tasto Indietro.
 */
export default function AppLayout() {
  const [altro, setAltro] = useState(false)
  const [nuova, setNuova] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const { pronte } = useTabelle()
  const today = todayISO()
  const tema = useTema()
  const cambiaTema = () => tema.scegli(tema.attivo === 'scuro' ? 'chiaro' : 'scuro')
  const TemaIcona = tema.attivo === 'scuro' ? Moon : Sun
  const temaNome = tema.attivo === 'scuro' ? 'Tema scuro' : 'Tema chiaro'

  const home = location.pathname === '/'
  const titolo = TITOLI[location.pathname] ?? (location.pathname.startsWith('/albergo/checkin/') ? 'Registrazione ospiti' : 'Centro di controllo')
  const voci = VOCI.filter((v) => !v.modulo || struttura.moduli[v.modulo])
  const daFare = useMemo(
    () => calcolaAvvisi({ bookings, struttura, today, tabellePronte: pronte })
      .filter((a) => a.sezione === 'adempimenti' && (a.tono === 'critico' || a.tono === 'attenzione')).length,
    [bookings, struttura, today, pronte],
  )
  const badge = (to: string) => (to === '/adempimenti' && daFare > 0 ? daFare : 0)
  const nCamere = camereOf(struttura.units).length
  const nApp = appartamentiOf(struttura.units).length

  function indietro() {
    if (window.history.state && window.history.state.idx > 0) navigate(-1)
    else navigate('/')
  }

  return (
    <div className="h-dvh flex flex-col">
      {/* PC: barra in alto */}
      <header className="hidden xl:flex shrink-0 h-16 items-center gap-4 px-5 bg-(--barra) text-[#f8f3ea]">
        <Marchio nome={struttura.nome} />
        <nav aria-label="Menu principale" className="flex gap-1 min-w-0">
          {voci.filter((v) => v.barra !== false).map((v) => (
            <NavLink key={v.to} to={v.to} end
              className={({ isActive }) => `${v.larga ? 'hidden 2xl:flex' : 'flex'} items-center gap-1.5 px-2.5 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap transition ${
                isActive ? 'bg-crema text-marca' : 'text-white/80 hover:bg-white/10'}`}>
              <v.icon size={18} strokeWidth={1.9} aria-hidden />
              <span className="2xl:hidden">{v.breve}</span>
              <span className="hidden 2xl:inline">{v.label}</span>
              {badge(v.to) > 0 && <Contatore n={badge(v.to)} />}
            </NavLink>
          ))}
        </nav>
        <button onClick={cambiaTema} aria-label={`${temaNome}: passa al ${tema.attivo === 'scuro' ? 'chiaro' : 'scuro'}`}
          className="ml-auto shrink-0 h-9 px-3 rounded-full border border-white/20 text-white/85 text-[13px] font-semibold flex items-center gap-1.5 hover:bg-white/10">
          <TemaIcona size={16} aria-hidden />
          <span className="2xl:hidden">{tema.attivo === 'scuro' ? 'Scuro' : 'Chiaro'}</span>
          <span className="hidden 2xl:inline">{temaNome}</span>
        </button>
        <button onClick={() => setNuova(true)}
          className="shrink-0 h-10 px-4 rounded-full bg-ambra text-su-ambra font-extrabold text-sm flex items-center gap-2 hover:brightness-105">
          <Plus size={18} strokeWidth={2.4} aria-hidden />
          <span className="xl:hidden">Nuova</span>
          <span className="hidden xl:inline">Nuova prenotazione</span>
        </button>
      </header>

      {/* Telefono e tablet: intestazione */}
      <header className="xl:hidden shrink-0 h-14 flex items-center gap-2 px-2 bg-(--barra) text-[#f8f3ea]">
        {home ? (
          <>
            <span className="pl-2"><Marchio nome={struttura.nome} /></span>
            <button onClick={cambiaTema} aria-label={`${temaNome}: passa al ${tema.attivo === 'scuro' ? 'chiaro' : 'scuro'}`}
              className="ml-auto mr-1 h-10 px-3 rounded-full border border-white/20 text-white/85 text-xs font-semibold flex items-center gap-1.5">
              <TemaIcona size={16} aria-hidden />{temaNome}
            </button>
          </>
        ) : (
          <>
            <button onClick={indietro} className="h-10 px-2 rounded-xl flex items-center gap-1 text-sm font-semibold hover:bg-white/10">
              <ArrowLeft size={20} aria-hidden />
              Indietro
            </button>
            <h1 className="flex-1 text-center text-lg truncate pr-20">{titolo}</h1>
          </>
        )}
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col">
      {/* PC: titolo e Indietro nelle pagine interne */}
        {!home && (
          <div className="hidden xl:flex shrink-0 items-center gap-4 px-6 pt-4 max-w-6xl w-full mx-auto">
            <button onClick={indietro}
              className="h-10 px-4 rounded-full border border-sabbia bg-superficie text-marca text-sm font-semibold flex items-center gap-1.5 hover:bg-notte-50">
              <ArrowLeft size={18} aria-hidden />
              Indietro
            </button>
            <h1 className="text-2xl text-marca">{titolo}</h1>
          </div>
        )}
        <div className="flex-1 min-h-0">
          <Outlet />
        </div>
      </main>

      {/* Telefono e tablet: barra delle voci in basso */}
      <nav aria-label="Menu principale" className="xl:hidden shrink-0 grid grid-cols-5 bg-superficie border-t border-sabbia pb-[env(safe-area-inset-bottom)]">
        <VoceBassa to="/" icon={LayoutDashboard} label="Controllo" />
        <VoceBassa to="/albergo/prenotazioni" icon={CalendarDays} label="Prenotazioni" />
        <button onClick={() => setNuova(true)} className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10.5px] font-bold text-stone-500">
          <span className="w-10 h-10 rounded-xl bg-ambra text-su-ambra flex items-center justify-center shadow-sm">
            <Plus size={22} strokeWidth={2.4} aria-hidden />
          </span>
          Nuova
        </button>
        <VoceBassa to="/adempimenti" icon={ShieldCheck} label="Adempimenti" badge={daFare} />
        <button onClick={() => setAltro(true)} className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10.5px] font-bold text-stone-500">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center"><Menu size={22} aria-hidden /></span>
          Altro
        </button>
      </nav>

      {/* Telefono: pannello con tutte le voci */}
      {altro && (
        <div className="xl:hidden fixed inset-0 z-40 flex items-end">
          <div className="absolute inset-0 bg-notte-950/50" onClick={() => setAltro(false)} />
          <nav aria-label="Tutte le sezioni" className="relative w-full bg-crema rounded-t-3xl shadow-2xl pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-3 px-5 pt-5 pb-3">
              <div className="min-w-0">
                <p className="font-display text-xl text-marca truncate">{struttura.nome}</p>
                <p className="text-sm text-stone-500">{nCamere} camere · {nApp} appartamenti</p>
              </div>
              <button onClick={() => setAltro(false)} className="ml-auto h-10 px-3 rounded-xl flex items-center gap-1 text-sm font-semibold text-stone-500 hover:bg-sabbia/60">
                <X size={18} aria-hidden /> Chiudi
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 px-4 pb-5">
              {voci.map((v) => (
                <NavLink key={v.to} to={v.to} end onClick={() => setAltro(false)}
                  className={({ isActive }) => `relative flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-bold text-center ${
                    isActive ? 'bg-notte-700 border-notte-700 text-white' : 'bg-superficie border-sabbia text-marca'}`}>
                  <v.icon size={24} strokeWidth={1.8} aria-hidden />
                  {v.label}
                  {badge(v.to) > 0 && <span className="absolute top-1.5 right-1.5"><Contatore n={badge(v.to)} /></span>}
                </NavLink>
              ))}
            </div>
          </nav>
        </div>
      )}

      {nuova && <NuovaPrenotazione defaultDate={today} onClose={() => setNuova(false)} />}
    </div>
  )
}

function Marchio({ nome }: { nome: string }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0 shrink-0">
      <span className="w-9 h-9 shrink-0 rounded-full bg-ambra text-su-ambra flex items-center justify-center font-display text-lg">
        {(nome.trim()[0] ?? 'G').toUpperCase()}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-[17px] truncate max-w-[14rem]">{nome}</span>
        <span className="block text-xs text-white/70">Gestionale</span>
      </span>
    </div>
  )
}

function Contatore({ n }: { n: number }) {
  return (
    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-ambra text-su-ambra text-[11px] font-extrabold inline-flex items-center justify-center">
      {n}
    </span>
  )
}

function VoceBassa({ to, icon: Icon, label, badge = 0 }: { to: string; icon: LucideIcon; label: string; badge?: number }) {
  return (
    <NavLink to={to} end
      className={({ isActive }) => `relative flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10.5px] font-bold ${isActive ? 'text-marca' : 'text-stone-500'}`}>
      {({ isActive }) => (
        <>
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${isActive ? 'bg-notte-50' : ''}`}>
            <Icon size={22} strokeWidth={1.9} aria-hidden />
          </span>
          {label}
          {badge > 0 && <span className="absolute top-1 left-1/2 ml-2"><Contatore n={badge} /></span>}
        </>
      )}
    </NavLink>
  )
}
