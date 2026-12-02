import { useState } from 'react'
import { Info, Plus, Trash2 } from 'lucide-react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { euro, percento } from '../lib/periodo'
import { occupazioneDel, prezzoSuggerito, TARIFFE_PREDEFINITE, type Stagione, type Tariffe as T } from '../lib/gestione'

/** Tariffe stagionali e prezzo suggerito per i prossimi giorni. */
export default function Tariffe() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const salvate = struttura.tariffe ?? TARIFFE_PREDEFINITE
  const [t, setT] = useState<T>(salvate)
  const [salvato, setSalvato] = useState(false)
  const modificate = JSON.stringify(t) !== JSON.stringify(salvate)
  const oggi = todayISO()
  const giorni = Array.from({ length: 14 }, (_, i) => addDays(oggi, i))

  const num = (v: string) => Math.max(0, Math.round(Number(v.replace(',', '.')) || 0))
  const setStagione = (id: string, p: Partial<Stagione>) => setT({ ...t, stagioni: t.stagioni.map((s) => (s.id === id ? { ...s, ...p } : s)) })
  const aggiungi = () => setT({ ...t, stagioni: [...t.stagioni, { id: crypto.randomUUID(), nome: 'Alta stagione', da: '07-01', a: '08-31', camera: Math.round(t.base.camera * 1.3), appartamento: Math.round(t.base.appartamento * 1.3) }] })
  function salva(e: React.FormEvent) {
    e.preventDefault()
    update({ tariffe: t })
    setSalvato(true)
    setTimeout(() => setSalvato(false), 2500)
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-3 sm:py-4 grid gap-4 lg:grid-cols-[26rem_1fr] items-start">
      <form onSubmit={salva} className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-lg text-marca">Tariffa base a notte</h2>
          <p className="text-sm text-stone-500">Vale nei giorni fuori dalle stagioni.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Euro id="base-camera" etichetta="Camera" v={t.base.camera} onChange={(v) => setT({ ...t, base: { ...t.base, camera: num(v) } })} />
          <Euro id="base-app" etichetta="Appartamento" v={t.base.appartamento} onChange={(v) => setT({ ...t, base: { ...t.base, appartamento: num(v) } })} />
        </div>

        <div className="space-y-2">
          <div className="flex items-center">
            <h2 className="text-lg text-marca mr-auto">Stagioni</h2>
            <button type="button" onClick={aggiungi} className="h-9 px-3 rounded-full border border-sabbia text-sm font-bold text-marca flex items-center gap-1.5 hover:bg-notte-50"><Plus size={16} aria-hidden /> Aggiungi stagione</button>
          </div>
          {t.stagioni.length === 0 && <p className="text-sm text-stone-500">Nessuna stagione: si usa sempre la tariffa base.</p>}
          {t.stagioni.map((s, i) => (
            <fieldset key={s.id} className="rounded-2xl border border-sabbia p-3 space-y-2">
              <legend className="sr-only">Stagione {i + 1}</legend>
              <div className="flex gap-2">
                <input aria-label="Nome della stagione" className="input" value={s.nome} onChange={(e) => setStagione(s.id, { nome: e.target.value })} />
                <button type="button" onClick={() => setT({ ...t, stagioni: t.stagioni.filter((x) => x.id !== s.id) })}
                  className="h-11 px-3 rounded-xl border border-sabbia text-sm font-semibold text-red-700 flex items-center gap-1.5 shrink-0"><Trash2 size={16} aria-hidden /> Togli</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Data id={`${s.id}-da`} etichetta="Dal" v={s.da} onChange={(v) => setStagione(s.id, { da: v })} />
                <Data id={`${s.id}-a`} etichetta="Al" v={s.a} onChange={(v) => setStagione(s.id, { a: v })} />
                <Euro id={`${s.id}-c`} etichetta="Camera" v={s.camera} onChange={(v) => setStagione(s.id, { camera: num(v) })} />
                <Euro id={`${s.id}-ap`} etichetta="Appartamento" v={s.appartamento} onChange={(v) => setStagione(s.id, { appartamento: num(v) })} />
              </div>
            </fieldset>
          ))}
        </div>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-sabbia px-3 py-2.5">
          <span className="text-sm">
            <span className="block font-semibold">Ritocchi automatici</span>
            <span className="block text-xs text-stone-500">Venerdì e sabato +10%, quasi pieno +15%, poca richiesta −10%</span>
          </span>
          <input type="checkbox" className="w-6 h-6 accent-notte-600 shrink-0" checked={t.ritocchi} onChange={(e) => setT({ ...t, ritocchi: e.target.checked })} />
        </label>
        <button type="submit" disabled={!modificate} className="w-full h-11 rounded-xl bg-notte-600 text-white font-bold disabled:opacity-50">{salvato ? 'Salvato' : 'Salva le tariffe'}</button>
      </form>

      <section className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5 min-w-0">
        <h2 className="text-lg text-marca">Prezzo suggerito nei prossimi 14 giorni</h2>
        <p className="text-sm text-stone-500 mb-3">Calcolato con le tariffe qui a sinistra e le prenotazioni già prese. Lo trovi anche quando crei una prenotazione.</p>
        <ul className="sm:hidden divide-y divide-sabbia">
          {giorni.map((g) => {
            const occ = occupazioneDel(bookings, struttura.units.length, g)
            const c = prezzoSuggerito(t, 'camera', g, occ)
            const ap = prezzoSuggerito(t, 'appartamento', g, occ)
            return (
              <li key={g} className="py-2 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold capitalize">{fromISO(g).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })} <span className="text-xs font-normal text-stone-500">· occupato {percento(occ)}</span></p>
                  <p className="text-xs text-stone-500 truncate">{c.motivo}</p>
                </div>
                <div className="text-right tabular-nums text-sm leading-tight">
                  <p><span className="text-xs text-stone-500">Camera </span><b>{euro(c.prezzo)}</b></p>
                  <p><span className="text-xs text-stone-500">App. </span><b>{euro(ap.prezzo)}</b></p>
                </div>
              </li>
            )
          })}
        </ul>
        <div className="hidden sm:block overflow-x-auto -mx-1" tabIndex={0} aria-label="Prezzi suggeriti, scorre in orizzontale">
          <table className="w-full text-sm min-w-[34rem]">
            <thead>
              <tr className="text-left text-xs text-stone-500">
                <th className="px-2 py-1.5 font-semibold">Giorno</th>
                <th className="px-2 py-1.5 font-semibold text-right">Occupazione</th>
                <th className="px-2 py-1.5 font-semibold text-right">Camera</th>
                <th className="px-2 py-1.5 font-semibold text-right">Appartamento</th>
                <th className="px-2 py-1.5 font-semibold">Perché</th>
              </tr>
            </thead>
            <tbody>
              {giorni.map((g) => {
                const occ = occupazioneDel(bookings, struttura.units.length, g)
                const c = prezzoSuggerito(t, 'camera', g, occ)
                const a = prezzoSuggerito(t, 'appartamento', g, occ)
                return (
                  <tr key={g} className="border-t border-sabbia">
                    <td className="px-2 py-2 font-semibold whitespace-nowrap capitalize">{fromISO(g).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{percento(occ)}</td>
                    <td className="px-2 py-2 text-right tabular-nums font-bold">{euro(c.prezzo)}</td>
                    <td className="px-2 py-2 text-right tabular-nums font-bold">{euro(a.prezzo)}</td>
                    <td className="px-2 py-2 text-xs text-stone-500">{c.motivo}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex gap-2 text-xs text-stone-500">
          <Info size={15} className="shrink-0 mt-0.5" aria-hidden />
          <span>Il prezzo è un suggerimento: decidi sempre tu. Se pubblichi i prezzi su Booking o altri portali, tienili allineati a quelli del tuo sito.</span>
        </p>
      </section>
    </div>
  )
}

function Euro({ id, etichetta, v, onChange }: { id: string; etichetta: string; v: number; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1">{etichetta} (€)</label>
      <input id={id} type="number" min="0" inputMode="numeric" className="input" value={v} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** Giorno e mese senza anno ('MM-GG'), perché la stagione si ripete ogni anno. */
function Data({ id, etichetta, v, onChange }: { id: string; etichetta: string; v: string; onChange: (v: string) => void }) {
  const [m, g] = v.split('-')
  return (
    <fieldset>
      <legend className="block text-sm font-semibold mb-1">{etichetta}</legend>
      <div className="flex gap-1.5">
        <select id={id} aria-label={`${etichetta}: giorno`} className="input" value={Number(g)} onChange={(e) => onChange(`${m}-${String(e.target.value).padStart(2, '0')}`)}>
          {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <select aria-label={`${etichetta}: mese`} className="input" value={Number(m)} onChange={(e) => onChange(`${String(e.target.value).padStart(2, '0')}-${g}`)}>
          {MESI.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
        </select>
      </div>
    </fieldset>
  )
}
