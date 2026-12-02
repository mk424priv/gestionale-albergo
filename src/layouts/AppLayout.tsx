import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Moon, Sun, LayoutDashboard, Plus } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { todayISO } from '../lib/dates'
import NuovaPrenotazione from '../components/NuovaPrenotazione'
import { useTema } from '../lib/tema'

const TITOLI: Record<string, string> = {
  '/camere': 'Camere',
  '/finanza': 'Finanza',
  '/imposta': 'Imposta di soggiorno',
  '/pulizie': 'Pulizie',
  '/ospiti': 'Ospiti',
  '/tariffe': 'Tariffe stagionali',
  '/ricevute': 'Ricevute',
  '/istat': 'ISTAT, movimento clienti',
  '/albergo/prenotazioni': 'Prenotazioni',
  '/albergo/magazzino': 'Magazzino',
  '/ristorante': 'Ristorante',
  '/impostazioni': 'Impostazioni struttura',
  '/adempimenti': 'Adempimenti',
}

/**
 * Cornice dell'app. Un solo accesso per ogni funzione: i moduli si aprono
 * dal centro di controllo, quindi la barra in alto tiene solo il marchio,
 * il ritorno al centro, il tema e "Nuova prenotazione". Ogni pagina interna
 * ha il suo tasto Indietro.
 */
export default function AppLayout() {
  const [nuova, setNuova] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { struttura } = useStruttura()
  const today = todayISO()
  const tema = useTema()
  const cambiaTema = () => tema.scegli(tema.attivo === 'scuro' ? 'chiaro' : 'scuro')
  const TemaIcona = tema.attivo === 'scuro' ? Moon : Sun
  const temaNome = tema.attivo === 'scuro' ? 'Tema scuro' : 'Tema chiaro'
  const temaAria = `${temaNome}: passa al ${tema.attivo === 'scuro' ? 'chiaro' : 'scuro'}`

  const home = location.pathname === '/'
  const titolo = TITOLI[location.pathname] ?? (location.pathname.startsWith('/albergo/checkin/') ? 'Registrazione ospiti' : 'Centro di controllo')

  function indietro() {
    if (window.history.state && window.history.state.idx > 0) navigate(-1)
    else navigate('/')
  }

  const bottoneNuova = (corto: boolean) => (
    <button onClick={() => setNuova(true)}
      className={`shrink-0 rounded-full bg-ambra text-su-ambra font-extrabold text-sm flex items-center gap-1.5 hover:brightness-105 ${corto ? 'h-10 px-3' : 'h-10 px-4'}`}>
      <Plus size={18} strokeWidth={2.4} aria-hidden />
      {corto ? 'Nuova' : 'Nuova prenotazione'}
    </button>
  )

  return (
    <div className="h-dvh flex flex-col">
      {/* PC: barra in alto */}
      <header className="hidden lg:flex shrink-0 h-16 items-center gap-4 px-5 bg-(--barra) text-[#f8f3ea]">
        <Link to="/" aria-label="Torna al centro di controllo"><Marchio nome={struttura.nome} /></Link>
        <NavLink to="/" end
          className={({ isActive }) => `flex items-center gap-1.5 px-3 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap transition ${
            isActive ? 'bg-crema text-marca' : 'text-white/80 hover:bg-white/10'}`}>
          <LayoutDashboard size={18} strokeWidth={1.9} aria-hidden />
          Centro di controllo
        </NavLink>
        <button onClick={cambiaTema} aria-label={temaAria}
          className="ml-auto shrink-0 h-9 px-3 rounded-full border border-white/20 text-white/85 text-[13px] font-semibold flex items-center gap-1.5 hover:bg-white/10">
          <TemaIcona size={16} aria-hidden />{temaNome}
        </button>
        {bottoneNuova(false)}
      </header>

      {/* Telefono e tablet: intestazione */}
      <header className="lg:hidden shrink-0 h-14 flex items-center gap-2 px-2 bg-(--barra) text-[#f8f3ea] pt-[env(safe-area-inset-top)] box-content">
        {home ? (
          <>
            <span className="pl-2 min-w-0"><Marchio nome={struttura.nome} /></span>
            <button onClick={cambiaTema} aria-label={temaAria}
              className="ml-auto h-10 px-3 rounded-full border border-white/20 text-white/85 text-xs font-semibold flex items-center gap-1.5">
              <TemaIcona size={16} aria-hidden />{tema.attivo === 'scuro' ? 'Scuro' : 'Chiaro'}
            </button>
            <span className="mr-1">{bottoneNuova(true)}</span>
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

      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col pb-[env(safe-area-inset-bottom)]">
        {/* PC: titolo e Indietro nelle pagine interne */}
        {!home && (
          <div className="hidden lg:flex shrink-0 items-center gap-4 px-6 pt-4 max-w-[1800px] w-full mx-auto">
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

