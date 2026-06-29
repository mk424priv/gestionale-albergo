import { useNavigate } from 'react-router-dom'

export default function Home() {
  const navigate = useNavigate()

  return (
    <div className="min-h-full flex flex-col">
      <header className="px-6 pt-12 pb-6 text-center">
        <h1 className="text-2xl font-bold text-slate-800">Gestionale</h1>
        <p className="text-slate-500 mt-1">Scegli la sezione</p>
      </header>

      <main className="flex-1 px-5 pb-10 flex flex-col gap-5 justify-center max-w-md w-full mx-auto">
        {/* Ristorante */}
        <button
          onClick={() => navigate('/ristorante')}
          className="group relative overflow-hidden rounded-3xl p-7 text-left shadow-lg shadow-amber-900/10 bg-gradient-to-br from-amber-500 to-orange-600 active:scale-[0.98] transition-transform"
        >
          <span className="text-5xl">🍽️</span>
          <h2 className="mt-3 text-2xl font-bold text-white">Ristorante</h2>
          <p className="text-amber-50/90 mt-1 text-sm">Sezione in arrivo</p>
        </button>

        {/* Albergo */}
        <button
          onClick={() => navigate('/albergo')}
          className="group relative overflow-hidden rounded-3xl p-7 text-left shadow-lg shadow-teal-900/10 bg-gradient-to-br from-teal-600 to-cyan-700 active:scale-[0.98] transition-transform"
        >
          <span className="text-5xl">🏨</span>
          <h2 className="mt-3 text-2xl font-bold text-white">Albergo</h2>
          <p className="text-teal-50/90 mt-1 text-sm">
            Prenotazioni, incassi e magazzino
          </p>
        </button>
      </main>
    </div>
  )
}
