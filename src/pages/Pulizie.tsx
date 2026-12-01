import { useState } from 'react'
import { Check, Printer, RotateCcw } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { todayISO } from '../lib/dates'
import { statoPulizie, type CameraPulizia } from '../lib/gestione'

const ETICHETTA: Record<CameraPulizia['stato'], { nome: string; stile: string }> = {
  da_pulire: { nome: 'Da pulire', stile: 'bg-(--h-fbe7c6) text-(--h-8a4b07)' },
  pronta: { nome: 'Pronta', stile: 'bg-emerald-50 text-emerald-700' },
  occupata: { nome: 'Occupata', stile: 'bg-notte-50 text-marca' },
}

/**
 * Pulizie: lista per il personale. Le camere da pulire con un arrivo oggi
 * vengono prima; "Pronta" segna la camera pulita.
 */
export default function Pulizie() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const oggi = todayISO()
  const [tutte, setTutte] = useState(false)
  const pulite = struttura.pulite ?? {}
  const lista = statoPulizie(struttura.units, bookings, pulite, oggi)
  const daPulire = lista.filter((c) => c.stato === 'da_pulire')
  const visibili = tutte ? lista : daPulire

  const segna = (id: string, pronta: boolean) => {
    const p = { ...pulite }
    if (pronta) p[id] = oggi
    else delete p[id]
    update({ pulite: p })
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-3 sm:px-6 py-3 sm:py-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-lg text-marca">{daPulire.length === 0 ? 'Tutte le camere sono pronte' : `${daPulire.length} ${daPulire.length === 1 ? 'camera da pulire' : 'camere da pulire'}`}</h2>
          <p className="text-sm text-stone-500">{new Date(oggi + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}. Prima quelle con un arrivo oggi.</p>
        </div>
        <div className="inline-flex rounded-full bg-stone-200/70 p-1 print:hidden" role="radiogroup" aria-label="Camere da mostrare">
          {[false, true].map((v) => (
            <button key={String(v)} role="radio" aria-checked={tutte === v} onClick={() => setTutte(v)}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold ${tutte === v ? 'bg-superficie text-marca shadow-sm' : 'text-stone-500'}`}>{v ? 'Tutte' : 'Da pulire'}</button>
          ))}
        </div>
        <button onClick={() => window.print()} className="h-10 px-4 rounded-full border border-sabbia text-sm font-bold text-marca flex items-center gap-2 hover:bg-notte-50 print:hidden">
          <Printer size={16} aria-hidden /> Stampa la lista
        </button>
      </div>

      {visibili.length === 0 ? (
        <p className="rounded-2xl border border-sabbia bg-superficie p-5 text-sm text-stone-500">Nessuna camera da pulire. Le partenze di oggi compariranno qui.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {visibili.map((c) => (
            <li key={c.unit.id} className="rounded-2xl border border-sabbia bg-superficie p-3.5 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-marca truncate">{c.unit.label}</p>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${ETICHETTA[c.stato].stile}`}>{ETICHETTA[c.stato].nome}</span>
                </div>
                <p className="text-xs text-stone-500 truncate">
                  {c.arrivo ? `Arriva oggi: ${c.arrivo.guestName}` : c.partenza ? `Partito: ${c.partenza.guestName}` : c.unit.type === 'appartamento' ? 'Appartamento' : 'Camera'}
                  {` · ${c.unit.postiLetto} posti letto`}
                </p>
              </div>
              {c.stato === 'da_pulire' && (
                <button onClick={() => segna(c.unit.id, true)} className="h-11 px-4 rounded-xl bg-notte-600 text-white font-bold flex items-center gap-1.5 print:hidden">
                  <Check size={18} aria-hidden /> Pronta
                </button>
              )}
              {c.stato === 'pronta' && pulite[c.unit.id] === oggi && (
                <button onClick={() => segna(c.unit.id, false)} className="h-11 px-3 rounded-xl border border-sabbia text-sm font-semibold text-stone-600 flex items-center gap-1.5 print:hidden">
                  <RotateCcw size={16} aria-hidden /> Annulla
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
