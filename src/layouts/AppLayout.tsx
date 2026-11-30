import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useStruttura } from '../store/struttura'
import { useAuth } from '../store/auth'
import { camereOf, appartamentiOf } from '../data/units'

interface MenuItem {
  to: string
  label: string
  icon: string
  modulo?: 'albergo' | 'ristorante'
}

interface MenuGroup {
  title?: string
  items: MenuItem[]
}

const MENU: MenuGroup[] = [
  { items: [{ to: '/', label: 'Dashboard', icon: '🧭' }] },
  {
    title: 'Albergo',
    items: [
      { to: '/albergo/prenotazioni', label: 'Prenotazioni', icon: '📅', modulo: 'albergo' },
      { to: '/albergo/incassi', label: 'Gestione Incassi', icon: '💶', modulo: 'albergo' },
      { to: '/albergo/magazzino', label: 'Magazzino Virtuale', icon: '📦', modulo: 'albergo' },
      { to: '/adempimenti', label: 'Adempimenti (Alloggiati)', icon: '🛂', modulo: 'albergo' },
    ],
  },
  {
    title: 'Ristorante',
    items: [{ to: '/ristorante', label: 'Ristorante', icon: '🍽️', modulo: 'ristorante' }],
  },
  { items: [{ to: '/impostazioni', label: 'Impostazioni struttura', icon: '⚙️' }] },
]

const TITLES: Record<string, string> = {
  '/albergo/prenotazioni': 'Prenotazioni',
  '/albergo/incassi': 'Gestione Incassi',
  '/albergo/magazzino': 'Magazzino Virtuale',
  '/ristorante': 'Ristorante',
  '/impostazioni': 'Impostazioni struttura',
  '/adempimenti': 'Adempimenti',
}

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const { struttura } = useStruttura()
  const { modo, email, signOut } = useAuth()
  const title =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/albergo/checkin/') ? 'Check-in ospiti' : struttura.nome)

  const nCamere = camereOf(struttura.units).length
  const nApp = appartamentiOf(struttura.units).length

  return (
    <div className="min-h-full flex flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-3 px-3 h-14 bg-gradient-to-r from-teal-600 to-cyan-700 text-white shadow">
        <button
          onClick={() => setOpen(true)}
          aria-label="Apri menu"
          className="p-2 rounded-lg active:bg-white/20"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <h1 className="font-semibold text-lg truncate">{title}</h1>
      </header>

      {/* Drawer + backdrop */}
      <div
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className="absolute inset-0 bg-black/40"
          onClick={() => setOpen(false)}
        />
        <nav
          className={`absolute top-0 left-0 h-full w-72 max-w-[80%] bg-white shadow-2xl flex flex-col transition-transform duration-200 ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="px-5 py-5 bg-gradient-to-br from-teal-600 to-cyan-700 text-white">
            <p className="text-2xl">🏨</p>
            <p className="font-bold text-lg mt-1 truncate">{struttura.nome}</p>
            <p className="text-teal-50/80 text-sm">
              {nCamere} camere · {nApp} appartamenti
            </p>
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            {MENU.map((group, gi) => {
              const items = group.items.filter(
                (i) => !i.modulo || struttura.moduli[i.modulo],
              )
              if (items.length === 0) return null
              return (
                <div key={gi} className={gi > 0 ? 'border-t border-slate-100 pt-1 mt-1' : ''}>
                  {group.title && (
                    <p className="px-5 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      {group.title}
                    </p>
                  )}
                  {items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-5 py-3 text-[15px] ${
                          isActive
                            ? 'bg-teal-50 text-teal-700 font-semibold border-r-4 border-teal-600'
                            : 'text-slate-700 active:bg-slate-100'
                        }`
                      }
                    >
                      <span className="text-xl">{item.icon}</span>
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              )
            })}
          </div>
          {modo === 'server' && (
            <button
              onClick={signOut}
              className="flex items-center gap-3 px-5 py-4 text-slate-500 border-t border-slate-100 active:bg-slate-100 text-left"
            >
              <span className="text-xl">🚪</span>
              <span className="min-w-0">
                Esci
                <span className="block text-xs text-slate-400 truncate">{email}</span>
              </span>
            </button>
          )}
        </nav>
      </div>

      {/* Page content */}
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
