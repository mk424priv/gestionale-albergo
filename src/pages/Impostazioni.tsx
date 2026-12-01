import { useState, type ReactNode } from 'react'
import { useStruttura, type Struttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import type { Unit, UnitType } from '../data/units'
import { Trash2 } from 'lucide-react'
import CopiaDati, { SceltaTemaSezione } from '../components/CopiaDati'
import TabelleAlloggiatiImport from '../components/TabelleAlloggiatiImport'

// Regioni e province autonome: decidono il portale ISTAT da usare.
const REGIONI = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
  'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
  'Molise', 'Piemonte', 'Provincia autonoma di Bolzano',
  'Provincia autonoma di Trento', 'Puglia', 'Sardegna', 'Sicilia',
  'Toscana', 'Umbria', "Valle d'Aosta", 'Veneto',
]

function newUnitId(type: UnitType): string {
  return (type === 'camera' ? 'cam-' : 'app-') + Math.random().toString(36).slice(2, 8)
}

export default function Impostazioni() {
  const { struttura, update } = useStruttura()
  const { bookings } = useBookings()
  const [draft, setDraft] = useState<Struttura>(struttura)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  function set<K extends keyof Struttura>(key: K, value: Struttura[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
    setSaved(false)
  }

  function setUnit(id: string, patch: Partial<Unit>) {
    set('units', draft.units.map((u) => (u.id === id ? { ...u, ...patch } : u)))
  }

  function addUnit(type: UnitType) {
    const n = draft.units.filter((u) => u.type === type).length + 1
    const label = type === 'camera' ? `Camera ${n}` : `Appartamento ${n}`
    set('units', [
      ...draft.units,
      { id: newUnitId(type), label, type, postiLetto: type === 'camera' ? 2 : 4 },
    ])
  }

  function removeUnit(id: string) {
    if (bookings.some((b) => b.unitId === id)) {
      setError('Questa unità ha delle prenotazioni: spostale o cancellale prima di eliminarla.')
      return
    }
    setError('')
    set('units', draft.units.filter((u) => u.id !== id))
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.nome.trim()) return setError('Inserisci il nome della struttura.')
    if (draft.units.some((u) => !u.label.trim())) return setError('Ogni unità deve avere un nome.')
    if (draft.units.some((u) => !(u.postiLetto >= 1))) return setError('Ogni unità deve avere almeno un posto letto.')
    if (draft.partitaIva && !/^\d{11}$/.test(draft.partitaIva)) {
      return setError('La partita IVA deve avere 11 cifre.')
    }
    if (draft.provincia && !/^[A-Z]{2}$/.test(draft.provincia)) {
      return setError('La provincia va indicata con la sigla di 2 lettere, es. RM.')
    }
    setError('')
    const { id: _id, ...rest } = draft
    void _id
    update({ ...rest, nome: rest.nome.trim() })
    setSaved(true)
  }

  return (
    <form onSubmit={save} className="p-4 pb-28 max-w-md mx-auto space-y-6">
      <Section title="Dati della struttura">
        <Field label="Nome della struttura">
          <input className="input" value={draft.nome} onChange={(e) => set('nome', e.target.value)} />
        </Field>
        <Field label="Ragione sociale">
          <input className="input" value={draft.ragioneSociale ?? ''} onChange={(e) => set('ragioneSociale', e.target.value || undefined)} />
        </Field>
        <Field label="Partita IVA">
          <input className="input" inputMode="numeric" maxLength={11} value={draft.partitaIva ?? ''} onChange={(e) => set('partitaIva', e.target.value.replace(/\D/g, '') || undefined)} />
        </Field>
        <Field label="Indirizzo">
          <input className="input" value={draft.indirizzo ?? ''} onChange={(e) => set('indirizzo', e.target.value || undefined)} />
        </Field>
        <div className="grid grid-cols-[1fr_5rem] gap-3">
          <Field label="Comune">
            <input className="input" value={draft.comune ?? ''} onChange={(e) => set('comune', e.target.value || undefined)} />
          </Field>
          <Field label="Provincia">
            <input className="input uppercase" maxLength={2} placeholder="RM" value={draft.provincia ?? ''} onChange={(e) => set('provincia', e.target.value.toUpperCase() || undefined)} />
          </Field>
        </div>
        <Field label="Regione">
          <select className="input" value={draft.regione ?? ''} onChange={(e) => set('regione', e.target.value || undefined)}>
            <option value="">— Scegli —</option>
            {REGIONI.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="CIN (codice identificativo nazionale)">
          <input className="input uppercase" placeholder="IT…" value={draft.cin ?? ''} onChange={(e) => set('cin', e.target.value.toUpperCase().trim() || undefined)} />
        </Field>
        <p className="text-xs text-stone-500">
          Comune e Regione servono per l'imposta di soggiorno e per il portale ISTAT.
        </p>
      </Section>

      <Section title="Attività">
        <Toggle label="Albergo" checked={draft.moduli.albergo} onChange={(v) => set('moduli', { ...draft.moduli, albergo: v })} />
        <Toggle label="Ristorante" checked={draft.moduli.ristorante} onChange={(v) => set('moduli', { ...draft.moduli, ristorante: v })} />
      </Section>

      {draft.moduli.albergo && (
        <Section title={`Camere e appartamenti (${draft.units.length})`}>
          <div className="space-y-2">
            {draft.units.map((u) => (
              <div key={u.id} className="grid grid-cols-[1fr_5.5rem_3rem_auto] gap-2 items-center">
                <input aria-label="Nome unità" className="input !py-2" value={u.label} onChange={(e) => setUnit(u.id, { label: e.target.value })} />
                <select aria-label="Tipo" className="input !py-2 !px-2 text-sm" value={u.type} onChange={(e) => setUnit(u.id, { type: e.target.value as UnitType })}>
                  <option value="camera">Camera</option>
                  <option value="appartamento">Appart.</option>
                </select>
                <input aria-label="Posti letto" title="Posti letto" type="number" min={1} max={20} className="input !py-2 !px-2 text-center" value={u.postiLetto} onChange={(e) => setUnit(u.id, { postiLetto: Number(e.target.value) })} />
                <button type="button" onClick={() => removeUnit(u.id)} aria-label={`Elimina ${u.label}`} className="p-2 rounded-lg text-stone-500 hover:text-red-700 active:bg-stone-100" title="Elimina">
                  <Trash2 size={18} aria-hidden />
                </button>
              </div>
            ))}
          </div>
          <p className="text-xs text-stone-500">L'ultima colonna è il numero di posti letto.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => addUnit('camera')} className="flex-1 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-600 active:bg-stone-100">+ Camera</button>
            <button type="button" onClick={() => addUnit('appartamento')} className="flex-1 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-600 active:bg-stone-100">+ Appartamento</button>
          </div>
        </Section>
      )}

      {draft.moduli.albergo && <TabelleAlloggiatiImport />}

      <SceltaTemaSezione />
      <CopiaDati />

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>
      )}

      <div className="sticky bottom-0 z-10 bg-superficie border-t border-stone-100 px-5 py-4">
        <div className="max-w-md mx-auto flex items-center gap-3">
          {saved && <span className="text-sm text-emerald-600">Salvato</span>}
          <button type="submit" className="ml-auto px-8 py-3 rounded-xl font-semibold text-white bg-notte-600 active:bg-notte-700">
            Salva
          </button>
        </div>
      </div>
    </form>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-stone-600">{title}</h2>
      {children}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-stone-500 mb-1">{label}</span>
      {children}
    </label>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between rounded-xl border border-stone-200 bg-superficie px-4 py-3">
      <span className="text-stone-700">{label}</span>
      <input type="checkbox" className="w-6 h-6 accent-notte-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}
