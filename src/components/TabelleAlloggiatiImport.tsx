import { useState } from 'react'
import { useTabelle } from '../store/tabelle'
import { parseDocumenti, parseLuoghi, type Luogo } from '../lib/alloggiati/tabelle'
import { todayISO } from '../lib/dates'

/** Importa le tabelle ufficiali scaricate dal portale Alloggiati Web. */
export default function TabelleAlloggiatiImport() {
  const { tabelle, setLuoghi, setDocumenti } = useTabelle()
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function importLuoghi(files: FileList | null) {
    if (!files?.length) return
    setErr('')
    try {
      // Comuni e Stati possono arrivare in uno o due file: si uniscono.
      const comuni = new Map<string, Luogo>()
      const stati = new Map<string, Luogo>()
      for (const f of Array.from(files)) {
        const r = parseLuoghi(await f.text(), todayISO())
        r.comuni.forEach((l) => comuni.set(l.codice, l))
        r.stati.forEach((l) => stati.set(l.codice, l))
      }
      if (comuni.size === 0 && stati.size === 0) throw new Error('Nessun luogo trovato nel file.')
      setLuoghi(
        comuni.size ? [...comuni.values()] : tabelle.comuni,
        stati.size ? [...stati.values()] : tabelle.stati,
      )
      setMsg(`Importati ${comuni.size} Comuni e ${stati.size} Stati.`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  async function importDocumenti(files: FileList | null) {
    if (!files?.length) return
    setErr('')
    try {
      const docs = parseDocumenti(await files[0].text())
      if (docs.length === 0) throw new Error('Nessun documento trovato nel file.')
      setDocumenti(docs)
      setMsg(`Importati ${docs.length} tipi di documento.`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-stone-600">Tabelle Alloggiati Web</h2>
      <p className="text-xs text-stone-500">
        Scarica dal portale Alloggiati Web (Supporto tecnico, Tabelle) i file dei luoghi
        (Comuni e Stati) e dei tipi di documento, e caricali qui. Servono per il check-in.
      </p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Count n={tabelle.comuni.length} label="Comuni" />
        <Count n={tabelle.stati.length} label="Stati" />
        <Count n={tabelle.documenti.length} label="Documenti" />
      </div>
      <FileButton label="Carica Comuni e Stati" multiple onFiles={importLuoghi} />
      <FileButton label="Carica tipi di documento" onFiles={importDocumenti} />
      {msg && !err && <p className="text-sm text-emerald-600">{msg}</p>}
      {err && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{err}</p>}
    </section>
  )
}

function Count({ n, label }: { n: number; label: string }) {
  return (
    <div className={`rounded-xl border py-2 ${n ? 'border-stone-200 bg-superficie' : 'border-amber-200 bg-amber-50'}`}>
      <p className="font-bold text-stone-800">{n}</p>
      <p className="text-[11px] text-stone-500">{label}</p>
    </div>
  )
}

function FileButton({ label, multiple, onFiles }: { label: string; multiple?: boolean; onFiles: (f: FileList | null) => void }) {
  return (
    <label className="block w-full text-center py-2.5 rounded-xl border border-stone-200 bg-superficie text-sm font-medium text-stone-600 active:bg-stone-100 cursor-pointer">
      {label}
      <input
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          onFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}
