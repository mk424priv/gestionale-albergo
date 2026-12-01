import { useMemo, useState } from 'react'
import { cercaLuoghi, type Luogo } from '../lib/alloggiati/tabelle'

interface Props {
  luoghi: Luogo[]
  value?: string // codice
  label?: string // descrizione da mostrare per il valore attuale
  placeholder?: string
  onChange: (l: Luogo | undefined) => void
}

/** Campo di ricerca su Comuni o Stati delle tabelle ufficiali. */
export default function LuogoPicker({ luoghi, value, label, placeholder, onChange }: Props) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const risultati = useMemo(() => cercaLuoghi(luoghi, q), [luoghi, q])

  if (value && !open) {
    return (
      <button
        type="button"
        onClick={() => {
          setQ('')
          setOpen(true)
        }}
        className="input text-left flex items-center justify-between"
      >
        <span className="truncate">{label ?? value}</span>
        <span className="text-xs text-marca font-medium shrink-0 ml-2">Cambia</span>
      </button>
    )
  }

  return (
    <div className="relative">
      <input
        className="input"
        autoFocus={open}
        value={q}
        placeholder={placeholder ?? 'Scrivi almeno 2 lettere…'}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && risultati.length > 0 && (
        <ul className="absolute z-10 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-stone-200 bg-superficie shadow-lg">
          {risultati.map((l) => (
            <li key={l.codice}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(l)
                  setOpen(false)
                  setQ('')
                }}
                className="w-full text-left px-3 py-2 text-sm active:bg-stone-100 hover:bg-stone-50"
              >
                {l.descrizione}
                {l.provincia && <span className="text-stone-500"> ({l.provincia})</span>}
                {l.soppresso && <span className="ml-1 text-[11px] text-amber-600">soppresso</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
