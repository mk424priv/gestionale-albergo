import { etichettaPeriodo, periodoOggi, spostaPeriodo, type Periodo, type Vista } from '../../lib/periodo'
import { fromISO, toISO } from '../../lib/dates'

const VISTE: { v: Vista; label: string }[] = [
  { v: 'giorno', label: 'Giorno' },
  { v: 'mese', label: 'Mese' },
  { v: 'anno', label: 'Anno' },
]

/** Selettore del periodo: giorno, mese o anno, con frecce e scelta diretta. */
export default function PeriodoBar({ periodo, onChange }: { periodo: Periodo; onChange: (p: Periodo) => void }) {
  const d = fromISO(periodo.ref)
  const mese = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  const eOggi = toISO(new Date()) === periodo.ref && periodo.vista === 'giorno'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-xl bg-stone-200/70 p-1" role="tablist">
        {VISTE.map(({ v, label }) => (
          <button key={v} role="tab" aria-selected={periodo.vista === v}
            onClick={() => onChange({ vista: v, ref: periodo.ref })}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-sm font-semibold ${periodo.vista === v ? 'bg-superficie text-marca shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="inline-flex items-center gap-1 rounded-xl bg-superficie border border-stone-200 px-1 py-1">
        <button onClick={() => onChange(spostaPeriodo(periodo, -1))} aria-label="Periodo precedente" className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m15 6-6 6 6 6" /></svg>
        </button>
        <span className="px-1 sm:px-2 min-w-[7.5rem] sm:min-w-[9rem] text-center text-sm font-bold text-stone-800 capitalize">{etichettaPeriodo(periodo)}</span>
        <button onClick={() => onChange(spostaPeriodo(periodo, 1))} aria-label="Periodo successivo" className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>

      {/* Sul telefono bastano le frecce: il selettore della data compare dal tablet in su. */}
      <span className="hidden sm:contents">
      {periodo.vista === 'giorno' && (
        <input type="date" aria-label="Scegli il giorno" value={periodo.ref} onChange={(e) => e.target.value && onChange({ ...periodo, ref: e.target.value })} className="input !w-auto !py-1.5" />
      )}
      {periodo.vista === 'mese' && (
        <input type="month" aria-label="Scegli il mese" value={mese} onChange={(e) => e.target.value && onChange({ ...periodo, ref: `${e.target.value}-01` })} className="input !w-auto !py-1.5" />
      )}
      {periodo.vista === 'anno' && (
        <input type="number" aria-label="Scegli l'anno" min={2000} max={2100} value={d.getFullYear()}
          onChange={(e) => e.target.value.length === 4 && onChange({ ...periodo, ref: `${e.target.value}-01-01` })} className="input !w-24 !py-1.5" />
      )}
      </span>

      {!eOggi && (
        <button onClick={() => onChange(periodoOggi(periodo.vista))} className="px-3 py-1.5 rounded-xl text-sm font-semibold text-marca hover:bg-notte-50">
          Oggi
        </button>
      )}
    </div>
  )
}
