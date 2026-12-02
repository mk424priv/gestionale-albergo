import { useState } from 'react'
import { Download, Info } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { formatShort, todayISO } from '../lib/dates'
import { euro, intervallo, type Periodo } from '../lib/periodo'
import { calcolaImposta, csvImposta, IMPOSTA_PREDEFINITA, type ConfigImposta } from '../lib/imposta'
import PeriodoBar from '../components/centro/PeriodoBar'

/** Imposta di soggiorno: regole del Comune, calcolo del periodo e riepilogo da scaricare. */
export default function Imposta() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const salvata = struttura.imposta ?? IMPOSTA_PREDEFINITA
  const [cfg, setCfg] = useState<ConfigImposta>(salvata)
  const [periodo, setPeriodo] = useState<Periodo>({ vista: 'mese', ref: todayISO() })
  const [salvato, setSalvato] = useState(false)
  const { da, a } = intervallo(periodo)
  const attiva = salvata.attiva && salvata.tariffa > 0
  const r = calcolaImposta(bookings, salvata, da, a)
  const stimate = r.righe.filter((x) => x.stimata).length
  const modificata = JSON.stringify(cfg) !== JSON.stringify(salvata)

  function salva(e: React.FormEvent) {
    e.preventDefault()
    update({ imposta: { ...cfg, attiva: cfg.tariffa > 0 && cfg.attiva } })
    setSalvato(true)
    setTimeout(() => setSalvato(false), 2500)
  }
  function scarica() {
    const blob = new Blob(['﻿' + csvImposta(r.righe, salvata)], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `imposta-soggiorno-${da}-${a}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const num = (k: keyof ConfigImposta, v: string) => setCfg({ ...cfg, [k]: Math.max(0, Number(v.replace(',', '.')) || 0) })

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-3 sm:py-4 grid gap-4 lg:grid-cols-[22rem_1fr] items-start">
      <form onSubmit={salva} className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5 space-y-3 lg:sticky lg:top-4">
        <h2 className="text-lg text-marca">Regole del tuo Comune</h2>
        <p className="text-sm text-stone-500">Le trovi nel regolamento comunale dell’imposta di soggiorno{struttura.comune ? ` di ${struttura.comune}` : ''}.</p>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-sabbia px-3 py-2.5">
          <span className="text-sm font-semibold">Calcola l’imposta</span>
          <input type="checkbox" className="w-6 h-6 accent-notte-600" checked={cfg.attiva} onChange={(e) => setCfg({ ...cfg, attiva: e.target.checked })} />
        </label>
        <Campo etichetta="Tariffa a persona per notte (€)" id="tariffa" valore={cfg.tariffa} onChange={(v) => num('tariffa', v)} passo="0.10" />
        <Campo etichetta="Notti tassate al massimo (0 = nessun limite)" id="maxNotti" valore={cfg.maxNotti} onChange={(v) => num('maxNotti', v)} />
        <Campo etichetta="Esenti i minori sotto i … anni (0 = nessuno)" id="eta" valore={cfg.etaEsenzione} onChange={(v) => num('etaEsenzione', v)} />
        {cfg.attiva && cfg.tariffa <= 0 && <p className="text-sm text-(--h-8a4b07)">Inserisci la tariffa per attivare il calcolo.</p>}
        <button type="submit" disabled={!modificata}
          className="w-full h-11 rounded-xl bg-notte-600 text-white font-bold disabled:opacity-50">
          {salvato ? 'Salvato' : 'Salva le regole'}
        </button>
        <p className="flex gap-2 text-xs text-stone-500">
          <Info size={15} className="shrink-0 mt-0.5" aria-hidden />
          <span>Il gestore incassa l’imposta, la versa al Comune alle scadenze del regolamento e presenta la dichiarazione annuale entro il 30 giugno dell’anno dopo. Esenzioni diverse dall’età (per esempio chi accompagna un malato) vanno tolte a mano.</span>
        </p>
      </form>

      <div className="space-y-3 min-w-0">
        <PeriodoBar periodo={periodo} onChange={setPeriodo} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Numero e="Imposta dovuta" v={attiva ? euro(r.totale) : '—'} />
          <Numero e="Pernottamenti tassati" v={attiva ? String(r.notti) : '—'} />
          <Numero e="Soggiorni" v={attiva ? String(r.righe.length) : '—'} />
          <Numero e="Da completare" v={attiva ? String(stimate) : '—'} />
        </div>

        <section className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h2 className="text-lg text-marca mr-auto">Soggiorni del periodo</h2>
            <button onClick={scarica} disabled={!attiva || r.righe.length === 0}
              className="h-10 px-4 rounded-full border border-sabbia text-sm font-bold text-marca flex items-center gap-2 hover:bg-notte-50 disabled:opacity-50">
              <Download size={16} aria-hidden /> Scarica il riepilogo (CSV)
            </button>
          </div>
          {!attiva ? (
            <p className="text-sm text-stone-500">Inserisci la tariffa del tuo Comune e attiva il calcolo: qui comparirà l’imposta di ogni soggiorno.</p>
          ) : r.righe.length === 0 ? (
            <p className="text-sm text-stone-500">Nessun soggiorno tassato in questo periodo.</p>
          ) : (
            <div className="overflow-x-auto -mx-1" tabIndex={0} aria-label="Tabella dell’imposta, scorre in orizzontale">
              <table className="w-full text-sm min-w-[36rem]">
                <thead>
                  <tr className="text-left text-xs text-stone-500">
                    <th className="px-2 py-1.5 font-semibold">Ospite</th>
                    <th className="px-2 py-1.5 font-semibold">Soggiorno</th>
                    <th className="px-2 py-1.5 font-semibold text-right">Notti</th>
                    <th className="px-2 py-1.5 font-semibold text-right">Persone</th>
                    <th className="px-2 py-1.5 font-semibold text-right">Esenti</th>
                    <th className="px-2 py-1.5 font-semibold text-right">Importo</th>
                  </tr>
                </thead>
                <tbody>
                  {r.righe.map((x) => (
                    <tr key={x.booking.id} className="border-t border-sabbia">
                      <td className="px-2 py-2 font-semibold">
                        {x.booking.guestName}
                        {x.stimata && <span className="ml-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-(--h-fbe7c6) text-(--h-8a4b07)">ospiti da registrare</span>}
                      </td>
                      <td className="px-2 py-2 text-stone-500 whitespace-nowrap">{formatShort(x.booking.checkIn)} → {formatShort(x.booking.checkOut)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{x.notti}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{x.persone}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{x.esenti}</td>
                      <td className="px-2 py-2 text-right tabular-nums font-bold">{euro(x.importo)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-sabbia font-bold">
                    <td className="px-2 py-2" colSpan={5}>Totale</td>
                    <td className="px-2 py-2 text-right tabular-nums">{euro(r.totale)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          {attiva && stimate > 0 && (
            <p className="mt-3 text-xs text-stone-500">Per i soggiorni senza ospiti registrati conto una persona: registra gli ospiti al check-in per il dato esatto.</p>
          )}
        </section>
      </div>
    </div>
  )
}

function Campo({ etichetta, id, valore, onChange, passo = '1' }: { etichetta: string; id: string; valore: number; onChange: (v: string) => void; passo?: string }) {
  return (
    <div>
      <label htmlFor={`imposta-${id}`} className="block text-sm font-semibold mb-1">{etichetta}</label>
      <input id={`imposta-${id}`} type="number" min="0" step={passo} inputMode="decimal" className="input" value={valore} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Numero({ e, v }: { e: string; v: string }) {
  return (
    <div className="rounded-2xl bg-superficie border border-sabbia p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{e}</p>
      <p className="num text-xl text-ink">{v}</p>
    </div>
  )
}
