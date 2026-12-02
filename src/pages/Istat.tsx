import { useState } from 'react'
import { Download, Info } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { fromISO, todayISO } from '../lib/dates'
import { intervallo, type Periodo } from '../lib/periodo'
import { movimentoIstat, type GiornoIstat } from '../lib/gestione'
import PeriodoBar from '../components/centro/PeriodoBar'

/** ISTAT: movimento giornaliero dei clienti del mese, da riportare sul portale della Regione. */
export default function Istat() {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const [periodo, setPeriodo] = useState<Periodo>({ vista: 'mese', ref: todayISO() })
  const { da, a } = intervallo(periodo)
  const righe = movimentoIstat(bookings, da, a)
  const tot = righe.reduce((s, r) => ({
    ai: s.ai + r.arriviItaliani, as: s.as + r.arriviStranieri, pi: s.pi + r.presenzeItaliani, ps: s.ps + r.presenzeStranieri, st: s.st + r.stimati,
  }), { ai: 0, as: 0, pi: 0, ps: 0, st: 0 })
  const letti = struttura.units.reduce((s, u) => s + u.postiLetto, 0)

  function scarica() {
    const testa = 'Giorno;Arrivi italiani;Arrivi stranieri;Presenze italiani;Presenze stranieri;Partenze;Camere occupate;Camere disponibili;Letti disponibili'
    const corpo = righe.map((r: GiornoIstat) => [r.giorno, r.arriviItaliani, r.arriviStranieri, r.presenzeItaliani, r.presenzeStranieri, r.partenze, r.camereOccupate, struttura.units.length, letti].join(';'))
    const blob = new Blob(['﻿' + [testa, ...corpo].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `istat-movimento-${da}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-3 sm:py-4 space-y-3">
      <PeriodoBar periodo={periodo} onChange={setPeriodo} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Numero e="Arrivi italiani" v={tot.ai} />
        <Numero e="Arrivi stranieri" v={tot.as} />
        <Numero e="Presenze italiani" v={tot.pi} />
        <Numero e="Presenze stranieri" v={tot.ps} />
      </div>

      <section className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className="text-lg text-marca mr-auto">Movimento giorno per giorno</h2>
          <button onClick={scarica} className="h-10 px-4 rounded-full border border-sabbia text-sm font-bold text-marca flex items-center gap-2 hover:bg-notte-50">
            <Download size={16} aria-hidden /> Scarica (CSV)
          </button>
        </div>
        <div className="overflow-x-auto -mx-1 max-h-[60vh]" tabIndex={0} aria-label="Movimento ISTAT, scorre in orizzontale e in verticale">
          <table className="w-full text-sm min-w-[40rem]">
            <thead className="sticky top-0 bg-superficie">
              <tr className="text-right text-xs text-stone-500">
                <th className="px-2 py-1.5 font-semibold text-left">Giorno</th>
                <th className="px-2 py-1.5 font-semibold">Arrivi IT</th>
                <th className="px-2 py-1.5 font-semibold">Arrivi estero</th>
                <th className="px-2 py-1.5 font-semibold">Presenze IT</th>
                <th className="px-2 py-1.5 font-semibold">Presenze estero</th>
                <th className="px-2 py-1.5 font-semibold">Partenze</th>
                <th className="px-2 py-1.5 font-semibold">Camere occupate</th>
              </tr>
            </thead>
            <tbody>
              {righe.map((r) => (
                <tr key={r.giorno} className="border-t border-sabbia text-right tabular-nums">
                  <td className="px-2 py-1.5 text-left font-semibold whitespace-nowrap capitalize">
                    {fromISO(r.giorno).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' })}
                    {r.stimati > 0 && <span className="ml-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-(--h-fbe7c6) text-(--h-8a4b07)">{r.stimati} da completare</span>}
                  </td>
                  <td className="px-2 py-1.5">{r.arriviItaliani}</td>
                  <td className="px-2 py-1.5">{r.arriviStranieri}</td>
                  <td className="px-2 py-1.5">{r.presenzeItaliani}</td>
                  <td className="px-2 py-1.5">{r.presenzeStranieri}</td>
                  <td className="px-2 py-1.5">{r.partenze}</td>
                  <td className="px-2 py-1.5">{r.camereOccupate}/{struttura.units.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 space-y-1.5 text-xs text-stone-500">
          {tot.st > 0 && <p>Per i soggiorni senza ospiti registrati conto una persona italiana: registra gli ospiti al check-in per il dato esatto.</p>}
          <p className="flex gap-2">
            <Info size={15} className="shrink-0 mt-0.5" aria-hidden />
            <span>
              La rilevazione ISTAT è obbligatoria: i dati vanno inseriti ogni mese sul portale statistico della tua Regione, di solito entro i primi giorni del mese dopo.
              L’ISTAT chiede la residenza degli ospiti (Comune o Stato), non la cittadinanza: per ora il conteggio usa la cittadinanza registrata al check-in.
            </span>
          </p>
        </div>
      </section>
    </div>
  )
}

function Numero({ e, v }: { e: string; v: number }) {
  return (
    <div className="rounded-2xl bg-superficie border border-sabbia p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{e}</p>
      <p className="num text-xl text-ink">{v}</p>
    </div>
  )
}
