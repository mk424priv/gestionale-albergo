import { useMemo, useState } from 'react'
import { Info, Search, X } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { formatShort, todayISO } from '../lib/dates'
import { euro } from '../lib/periodo'
import { anagrafica, type SchedaOspite } from '../lib/gestione'

/** Ospiti: anagrafica unica costruita dai soggiorni, con storico e consensi privacy. */
export default function Ospiti() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const [cerca, setCerca] = useState('')
  const [scelto, setScelto] = useState<string | null>(null)
  const schede = useMemo(() => anagrafica(bookings), [bookings])
  const q = cerca.trim().toLowerCase()
  const trovate = q ? schede.filter((s) => s.nome.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q) || s.telefono?.includes(q)) : schede
  const consensi = struttura.consensi ?? {}
  const sel = schede.find((s) => s.chiave === scelto) ?? null
  const ritorni = schede.filter((s) => s.soggiorni.length > 1).length

  const salvaConsenso = (chiave: string, v: { marketing: boolean; informativaIl?: string }) =>
    update({ consensi: { ...consensi, [chiave]: v } })

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-3 sm:py-4 grid gap-4 lg:grid-cols-[1fr_24rem] items-start">
      <section className="space-y-3 min-w-0">
        <div className="grid grid-cols-3 gap-2">
          <Numero e="Ospiti in anagrafica" v={String(schede.length)} />
          <Numero e="Tornati più volte" v={String(ritorni)} />
          <Numero e="Consenso marketing" v={String(Object.values(consensi).filter((c) => c.marketing).length)} />
        </div>
        <label className="relative block">
          <span className="sr-only">Cerca un ospite</span>
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" aria-hidden />
          <input className="input pl-10" placeholder="Cerca per nome, email o telefono" value={cerca} onChange={(e) => setCerca(e.target.value)} />
        </label>
        <div className="rounded-3xl bg-superficie border border-sabbia overflow-hidden">
          {trovate.length === 0 ? (
            <p className="p-5 text-sm text-stone-500">{schede.length === 0 ? 'Gli ospiti compariranno qui dopo le prime prenotazioni.' : 'Nessun ospite trovato.'}</p>
          ) : (
            <ul className="divide-y divide-sabbia">
              {trovate.slice(0, 200).map((s) => (
                <li key={s.chiave}>
                  <button onClick={() => setScelto(s.chiave)} aria-current={scelto === s.chiave}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-notte-50 ${scelto === s.chiave ? 'bg-notte-50' : ''}`}>
                    <span className="w-9 h-9 shrink-0 rounded-full bg-notte-100 text-marca font-bold flex items-center justify-center">{iniziali(s.nome)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold truncate">{s.nome}</span>
                      <span className="block text-xs text-stone-500 truncate">
                        {s.soggiorni.length} {s.soggiorni.length === 1 ? 'soggiorno' : 'soggiorni'} · {s.notti} notti · ultimo {formatShort(s.ultimo)}
                      </span>
                    </span>
                    {s.soggiorni.length > 1 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-(--h-fbe7c6) text-(--h-8a4b07)">Abituale</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <aside className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5 space-y-3 lg:sticky lg:top-4">
        {sel ? <Scheda s={sel} consenso={consensi[sel.chiave]} onConsenso={(v) => salvaConsenso(sel.chiave, v)} onClose={() => setScelto(null)} />
          : <p className="text-sm text-stone-500">Scegli un ospite per vedere i suoi soggiorni e i consensi privacy.</p>}
        <p className="flex gap-2 text-xs text-stone-500 border-t border-sabbia pt-3">
          <Info size={15} className="shrink-0 mt-0.5" aria-hidden />
          <span>
            GDPR: al check-in consegna l’informativa privacy e annota la data. Usa email e telefono per offerte solo con il consenso marketing scritto.
            I dati della schedina di Pubblica Sicurezza non vanno conservati oltre il necessario.
          </span>
        </p>
      </aside>
    </div>
  )
}

function Scheda({ s, consenso, onConsenso, onClose }: { s: SchedaOspite; consenso?: { marketing: boolean; informativaIl?: string }; onConsenso: (v: { marketing: boolean; informativaIl?: string }) => void; onClose: () => void }) {
  const c = consenso ?? { marketing: false }
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 mr-auto">
          <h2 className="text-lg text-marca truncate">{s.nome}</h2>
          <p className="text-sm text-stone-500">{[s.dataNascita && `nato/a il ${formatShort(s.dataNascita)}`, s.telefono, s.email].filter(Boolean).join(' · ') || 'Nessun contatto salvato'}</p>
        </div>
        <button onClick={onClose} className="h-9 px-2.5 rounded-xl text-sm font-semibold text-stone-500 flex items-center gap-1 hover:bg-notte-50"><X size={16} aria-hidden /> Chiudi</button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Numero e="Soggiorni" v={String(s.soggiorni.length)} />
        <Numero e="Notti" v={String(s.notti)} />
        <Numero e="Speso" v={euro(s.speso)} />
      </div>
      <div>
        <h3 className="text-sm font-bold text-stone-600 mb-1.5">Consensi</h3>
        <div className="space-y-2">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-sabbia px-3 py-2.5">
            <span className="text-sm font-semibold">Informativa privacy consegnata</span>
            <input type="checkbox" className="w-6 h-6 accent-notte-600" checked={!!c.informativaIl}
              onChange={(e) => onConsenso({ ...c, informativaIl: e.target.checked ? todayISO() : undefined })} />
          </label>
          {c.informativaIl && <p className="text-xs text-stone-500 -mt-1 px-1">Consegnata il {formatShort(c.informativaIl)}</p>}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-sabbia px-3 py-2.5">
            <span className="text-sm font-semibold">Consenso a ricevere offerte</span>
            <input type="checkbox" className="w-6 h-6 accent-notte-600" checked={c.marketing} onChange={(e) => onConsenso({ ...c, marketing: e.target.checked })} />
          </label>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-bold text-stone-600 mb-1.5">Storico dei soggiorni</h3>
        <ul className="space-y-1.5">
          {[...s.soggiorni].sort((x, y) => y.checkIn.localeCompare(x.checkIn)).map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 text-sm rounded-xl bg-notte-50 px-3 py-2">
              <span>{formatShort(b.checkIn)} → {formatShort(b.checkOut)}</span>
              <span className="font-semibold tabular-nums">{b.prezzo != null ? euro(b.prezzo) : '—'}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const iniziali = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')

function Numero({ e, v }: { e: string; v: string }) {
  return (
    <div className="rounded-2xl bg-superficie border border-sabbia p-3 min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 truncate">{e}</p>
      <p className="num text-xl text-ink truncate">{v}</p>
    </div>
  )
}
