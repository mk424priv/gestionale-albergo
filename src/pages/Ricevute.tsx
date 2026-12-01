import { useState } from 'react'
import { FileText, Info, Printer } from 'lucide-react'
import { useStruttura, type Struttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import type { Booking } from '../types'
import { formatShort, nights, todayISO } from '../lib/dates'
import { euro, intervallo, type Periodo } from '../lib/periodo'
import { calcolaImposta } from '../lib/imposta'
import { prossimoNumero, scorporo } from '../lib/gestione'
import PeriodoBar from '../components/centro/PeriodoBar'

/**
 * Ricevute: numerazione annuale, intestazione della struttura e stampa in PDF.
 * È un documento di cortesia: quello fiscale resta la fattura elettronica (SDI)
 * o lo scontrino del registratore telematico.
 */
export default function Ricevute() {
  const { struttura } = useStruttura()
  const { bookings, updateBooking } = useBookings()
  const [periodo, setPeriodo] = useState<Periodo>({ vista: 'mese', ref: todayISO() })
  const { da, a } = intervallo(periodo)
  const lista = bookings
    .filter((b) => b.status !== 'opzione' && b.checkOut > da && b.checkOut <= a && b.checkOut <= todayISO())
    .sort((x, y) => x.checkOut.localeCompare(y.checkOut))
  const emesse = lista.filter((b) => b.ricevuta).length
  const intestazione = !!(struttura.ragioneSociale && struttura.partitaIva)

  function emetti(b: Booking) {
    const oggi = todayISO()
    const anno = Number(oggi.slice(0, 4))
    const ricevuta = { numero: prossimoNumero(bookings, anno), anno, data: oggi, totale: b.prezzo ?? 0 }
    updateBooking(b.id, { ricevuta })
    stampa({ ...b, ricevuta }, struttura)
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-3 sm:py-4 space-y-3">
      <PeriodoBar periodo={periodo} onChange={setPeriodo} />
      {!intestazione && (
        <p className="rounded-2xl border border-(--h-f2d7a6) bg-(--h-fff8ec) px-4 py-3 text-sm text-(--h-8a4b07)">
          Mancano ragione sociale o partita IVA: inseriscile in Impostazioni, compariranno nell’intestazione della ricevuta.
        </p>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Numero e="Partenze" v={String(lista.length)} />
        <Numero e="Emesse" v={String(emesse)} />
        <Numero e="Da emettere" v={String(lista.length - emesse)} />
      </div>

      <section className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5">
        <h2 className="text-lg text-marca mb-3">Soggiorni conclusi</h2>
        {lista.length === 0 ? (
          <p className="text-sm text-stone-500">Nessuna partenza in questo periodo.</p>
        ) : (
          <>
          <ul className="sm:hidden space-y-2">
            {lista.map((b) => (
              <li key={b.id} className="rounded-2xl border border-sabbia p-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{b.guestName} <span className="font-bold tabular-nums">· {b.prezzo != null ? euro(b.prezzo) : '—'}</span></p>
                  <p className="text-xs text-stone-500 truncate">{formatShort(b.checkIn)} → {formatShort(b.checkOut)} · {b.ricevuta ? `n. ${b.ricevuta.numero}/${b.ricevuta.anno}` : 'da emettere'}</p>
                </div>
                {b.ricevuta ? (
                  <button onClick={() => stampa(b, struttura)} className="h-10 px-3 rounded-full border border-sabbia text-xs font-bold text-marca inline-flex items-center gap-1.5"><Printer size={15} aria-hidden /> Stampa</button>
                ) : (
                  <button onClick={() => emetti(b)} disabled={b.prezzo == null} className="h-10 px-3 rounded-full bg-notte-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"><FileText size={15} aria-hidden /> Emetti</button>
                )}
              </li>
            ))}
          </ul>
          <div className="hidden sm:block overflow-x-auto -mx-1" tabIndex={0} aria-label="Ricevute, scorre in orizzontale">
            <table className="w-full text-sm min-w-[38rem]">
              <thead>
                <tr className="text-left text-xs text-stone-500">
                  <th className="px-2 py-1.5 font-semibold">Ospite</th>
                  <th className="px-2 py-1.5 font-semibold">Soggiorno</th>
                  <th className="px-2 py-1.5 font-semibold text-right">Importo</th>
                  <th className="px-2 py-1.5 font-semibold">Ricevuta</th>
                  <th className="px-2 py-1.5"><span className="sr-only">Azioni</span></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((b) => (
                  <tr key={b.id} className="border-t border-sabbia">
                    <td className="px-2 py-2 font-semibold">{b.guestName}</td>
                    <td className="px-2 py-2 text-stone-500 whitespace-nowrap">{formatShort(b.checkIn)} → {formatShort(b.checkOut)}</td>
                    <td className="px-2 py-2 text-right tabular-nums font-bold">{b.prezzo != null ? euro(b.prezzo) : '—'}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{b.ricevuta ? `n. ${b.ricevuta.numero}/${b.ricevuta.anno} del ${formatShort(b.ricevuta.data)}` : <span className="text-stone-500">da emettere</span>}</td>
                    <td className="px-2 py-2 text-right">
                      {b.ricevuta ? (
                        <button onClick={() => stampa(b, struttura)} className="h-9 px-3 rounded-full border border-sabbia text-xs font-bold text-marca inline-flex items-center gap-1.5 hover:bg-notte-50"><Printer size={15} aria-hidden /> Stampa</button>
                      ) : (
                        <button onClick={() => emetti(b)} disabled={b.prezzo == null}
                          title={b.prezzo == null ? 'Inserisci prima il prezzo del soggiorno' : undefined}
                          className="h-9 px-3 rounded-full bg-notte-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"><FileText size={15} aria-hidden /> Emetti</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        <p className="mt-3 flex gap-2 text-xs text-stone-500">
          <Info size={15} className="shrink-0 mt-0.5" aria-hidden />
          <span>
            Questa è una ricevuta di cortesia. Il documento fiscale valido è la fattura elettronica inviata allo SDI oppure lo scontrino del registratore telematico:
            l’invio allo SDI arriverà collegando un intermediario accreditato. L’imposta di soggiorno è fuori campo IVA.
          </span>
        </p>
      </section>
    </div>
  )
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** Apre la ricevuta in una finestra da stampare o salvare in PDF. */
function stampa(b: Booking, s: Struttura) {
  const r = b.ricevuta!
  const { imponibile, iva } = scorporo(r.totale)
  const imposta = s.imposta?.attiva ? calcolaImposta([b], s.imposta, b.checkIn, b.checkOut).totale : 0
  const n = nights(b.checkIn, b.checkOut)
  const unita = s.units.find((u) => u.id === b.unitId)?.label ?? ''
  const intest = [s.ragioneSociale || s.nome, s.indirizzo, [s.comune, s.provincia && `(${s.provincia})`].filter(Boolean).join(' '), s.partitaIva && `P. IVA ${s.partitaIva}`, s.cin && `CIN ${s.cin}`]
    .filter(Boolean).map((x) => esc(String(x))).join('<br>')
  const riga = (e: string, v: string, forte = false) => `<tr${forte ? ' class="t"' : ''}><td>${e}</td><td class="n">${v}</td></tr>`
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Ricevuta ${r.numero}-${r.anno}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#1c2433;max-width:640px;margin:40px auto;padding:0 24px}
h1{font-size:22px;margin:0 0 4px}.s{color:#5b6578}header{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #1c2433;padding-bottom:16px;margin-bottom:20px}
table{width:100%;border-collapse:collapse;margin:16px 0}td{padding:8px 0;border-bottom:1px solid #e4e0d8}.n{text-align:right;font-variant-numeric:tabular-nums}
.t td{font-weight:700;border-top:2px solid #1c2433;border-bottom:none}small{color:#5b6578;display:block;margin-top:24px}
@media print{body{margin:0 auto}button{display:none}}</style></head><body>
<header><div><h1>${esc(s.nome)}</h1><div class="s">${intest}</div></div>
<div style="text-align:right"><strong>Ricevuta n. ${r.numero}/${r.anno}</strong><br><span class="s">del ${formatShort(r.data)}</span></div></header>
<p><span class="s">Cliente</span><br><strong>${esc(b.guestName)}</strong></p>
<p><span class="s">Soggiorno</span><br>${esc(unita)}, dal ${formatShort(b.checkIn)} al ${formatShort(b.checkOut)} (${n} ${n === 1 ? 'notte' : 'notti'})</p>
<table>${riga('Imponibile', euro(imponibile))}${riga('IVA 10%', euro(iva))}${riga('Totale soggiorno', euro(r.totale), true)}
${imposta > 0 ? riga('Imposta di soggiorno (fuori campo IVA)', euro(imposta)) + riga('Totale da pagare', euro(r.totale + imposta), true) : ''}</table>
<small>Documento di cortesia, non valido ai fini fiscali. Il documento fiscale è la fattura elettronica o lo scontrino del registratore telematico.</small>
<p><button onclick="print()">Stampa o salva in PDF</button></p></body></html>`
  const w = window.open('', '_blank')
  if (!w) return
  w.document.write(html)
  w.document.close()
  w.focus()
  w.print()
}

function Numero({ e, v }: { e: string; v: string }) {
  return (
    <div className="rounded-2xl bg-superficie border border-sabbia p-3 min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 truncate">{e}</p>
      <p className="num text-xl text-ink">{v}</p>
    </div>
  )
}
