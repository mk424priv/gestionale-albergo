import { useEffect, useRef, useState } from 'react'
import { Download, Monitor, Moon, ShieldAlert, Sun, Upload } from 'lucide-react'
import { leggiCopia, ripristina, scaricaCopia, ultimaCopia, type FileCopia } from '../lib/copia'
import { useTema, type SceltaTema } from '../lib/tema'

const TEMI: { v: SceltaTema; nome: string; icona: typeof Sun }[] = [
  { v: 'auto', nome: 'Automatico', icona: Monitor },
  { v: 'chiaro', nome: 'Chiaro', icona: Sun },
  { v: 'scuro', nome: 'Scuro', icona: Moon },
]

/** Scelta del tema: automatico (come il dispositivo), chiaro o scuro. */
export function SceltaTemaSezione() {
  const tema = useTema()
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-stone-600">Aspetto</h2>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
        {TEMI.map(({ v, nome, icona: Icona }) => (
          <button key={v} type="button" role="radio" aria-checked={tema.scelta === v} onClick={() => tema.scegli(v)}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-sm font-bold ${
              tema.scelta === v ? 'bg-notte-600 border-notte-600 text-white' : 'bg-superficie border-sabbia text-marca'}`}>
            <Icona size={20} aria-hidden />{nome}
          </button>
        ))}
      </div>
      <p className="text-xs text-stone-500">Automatico segue il tema del telefono o del computer.</p>
    </section>
  )
}

/** Copia dei dati: scarica un file con tutto e, se serve, ripristinalo. */
export default function CopiaDati() {
  const [ultima, setUltima] = useState(ultimaCopia())
  const [daRipristinare, setDaRipristinare] = useState<FileCopia | null>(null)
  const [errore, setErrore] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const sezione = useRef<HTMLElement>(null)

  // Arrivando da una notifica (/impostazioni#copia) la sezione si mostra subito.
  useEffect(() => {
    if (window.location.hash === '#copia') sezione.current?.scrollIntoView({ block: 'center' })
  }, [])

  async function scegliFile(f: File | undefined) {
    setErrore('')
    setDaRipristinare(null)
    if (!f) return
    const r = leggiCopia(await f.text())
    if ('errore' in r) setErrore(r.errore)
    else setDaRipristinare(r.copia)
    if (input.current) input.current.value = ''
  }

  const quando = ultima ? new Date(ultima).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null

  return (
    <section id="copia" ref={sezione} className="space-y-3 scroll-mt-4">
      <h2 className="text-sm font-bold text-stone-600">Copia dei dati</h2>
      <div className="rounded-2xl border border-sabbia bg-superficie p-4 space-y-3">
        <p className="text-sm">
          Per ora i dati restano solo in questo browser. Scarica una copia almeno una volta a settimana e conservala in un posto sicuro.
        </p>
        <p className="text-sm font-semibold text-marca">{quando ? `Ultima copia: ${quando}` : 'Non hai ancora scaricato nessuna copia.'}</p>
        <div className="grid sm:grid-cols-2 gap-2">
          <button type="button" onClick={() => { scaricaCopia(); setUltima(ultimaCopia()) }}
            className="h-11 rounded-xl bg-ambra text-su-ambra font-extrabold flex items-center justify-center gap-2">
            <Download size={18} aria-hidden /> Scarica copia
          </button>
          <button type="button" onClick={() => input.current?.click()}
            className="h-11 rounded-xl border border-sabbia text-marca font-bold flex items-center justify-center gap-2 hover:bg-notte-50">
            <Upload size={18} aria-hidden /> Ripristina da file
          </button>
          <input ref={input} type="file" accept="application/json,.json" className="hidden" aria-label="File di copia" onChange={(e) => scegliFile(e.target.files?.[0])} />
        </div>
        {errore && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errore}</p>}
        {daRipristinare && (
          <div className="rounded-xl border border-(--h-f2d7a6) bg-(--h-fff8ec) p-3 space-y-2">
            <p className="text-sm font-semibold text-(--h-8a4b07)">
              Copia del {new Date(daRipristinare.creatoIl).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.
              Ripristinandola, i dati attuali vengono sostituiti.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => { ripristina(daRipristinare); window.location.reload() }}
                className="h-10 px-4 rounded-xl bg-notte-600 text-white font-bold">Sostituisci i dati</button>
              <button type="button" onClick={() => setDaRipristinare(null)} className="h-10 px-4 rounded-xl border border-sabbia font-semibold">Annulla</button>
            </div>
          </div>
        )}
        <p className="flex gap-2 text-xs text-stone-500">
          <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden />
          <span>Il file contiene i dati personali degli ospiti: per il GDPR va tenuto protetto (per esempio in una cartella con password) e non va inviato a nessuno.</span>
        </p>
      </div>
    </section>
  )
}
