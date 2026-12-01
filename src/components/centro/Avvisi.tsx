import { Link } from 'react-router-dom'
import type { Avviso, Tono } from '../../lib/avvisi'

const STILE: Record<Tono, { box: string; btn: string }> = {
  critico: { box: 'bg-rose-50 border-rose-200', btn: 'bg-rose-600 text-white hover:bg-rose-700' },
  attenzione: { box: 'bg-amber-50 border-amber-200', btn: 'bg-amber-500 text-white hover:bg-amber-600' },
  info: { box: 'bg-sky-50 border-sky-200', btn: 'bg-sky-600 text-white hover:bg-sky-700' },
  ok: { box: 'bg-emerald-50 border-emerald-200', btn: 'bg-emerald-600 text-white' },
}

/** Banner con tutto ciò che richiede un'azione; i promemoria stanno in un riquadro compatto. */
export default function Avvisi({ avvisi }: { avvisi: Avviso[] }) {
  const grandi = avvisi.filter((a) => a.tono !== 'info')
  const promemoria = avvisi.filter((a) => a.tono === 'info')
  const largo = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches

  return (
    <section aria-label="Avvisi" className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 items-start">
      {grandi.map((a) => {
        const st = STILE[a.tono]
        return (
          <div key={a.id} className={`rounded-2xl border p-3.5 flex gap-3 items-start ${st.box}`}>
            <span className="text-2xl leading-none mt-0.5">{a.icona}</span>
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-slate-900 leading-snug">{a.titolo}</p>
              <p className="text-sm text-slate-600 mt-0.5 leading-snug">{a.testo}</p>
              {a.to && (
                <Link to={a.to} className={`inline-block mt-2 px-3 py-1.5 rounded-lg text-sm font-semibold ${st.btn}`}>
                  {a.azione ?? 'Apri'}
                </Link>
              )}
            </div>
          </div>
        )
      })}

      {promemoria.length > 0 && (
        <details open={largo} className={`rounded-2xl border p-3.5 ${STILE.info.box}`}>
          <summary className="cursor-pointer select-none font-display font-bold text-slate-900">
            ℹ️ Promemoria ({promemoria.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {promemoria.map((a) => (
              <li key={a.id} className="flex items-start gap-2 text-sm">
                <span>{a.icona}</span>
                <span className="min-w-0 flex-1 text-slate-700 leading-snug">
                  <b className="text-slate-900">{a.titolo}.</b> {a.testo}
                </span>
                {a.to && <Link to={a.to} className="shrink-0 font-semibold text-sky-700 hover:underline">{a.azione ?? 'Apri'}</Link>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
