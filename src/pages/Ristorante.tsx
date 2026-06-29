import { useNavigate } from 'react-router-dom'

export default function Ristorante() {
  const navigate = useNavigate()

  return (
    <div className="min-h-full flex flex-col">
      <header className="flex items-center gap-3 px-4 h-14 bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow">
        <button
          onClick={() => navigate('/')}
          aria-label="Indietro"
          className="p-2 -ml-2 rounded-lg active:bg-white/20"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <h1 className="font-semibold text-lg">Ristorante</h1>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-3">
        <span className="text-6xl">🍽️</span>
        <h2 className="text-xl font-bold text-slate-700">Sezione in preparazione</h2>
        <p className="text-slate-500 max-w-xs">
          Questa parte è predisposta ma ancora vuota. La svilupperemo dopo aver
          completato la sezione Albergo.
        </p>
      </main>
    </div>
  )
}
