import { useState } from 'react'
import { Link } from 'react-router-dom'
import { pianoDi, type Unit, type UnitType } from '../../data/units'
import { useStruttura } from '../../store/struttura'
import { useBookings } from '../../store/bookings'
import { STATUS_META, type Booking } from '../../types'
import { formatShort, nights, todayISO } from '../../lib/dates'
import { roomDay, ROOM_STATUS_META } from '../../lib/roomStatus'
import { euro } from '../../lib/periodo'
import NuovaPrenotazione from '../NuovaPrenotazione'

/** Pannello di una camera: ospiti, prenotazioni, dati e modifica/eliminazione. */
export default function RoomPanel({ unit, day, onClose }: { unit: Unit; day: string; onClose: () => void }) {
  const { struttura, update } = useStruttura()
  const { bookings, removeBooking } = useBookings()
  const [form, setForm] = useState<{ booking?: Booking } | null>(null)
  const [confermaPren, setConfermaPren] = useState<string | null>(null)
  const [confermaCamera, setConfermaCamera] = useState(false)
  const [nome, setNome] = useState(unit.label)
  const [tipo, setTipo] = useState<UnitType>(unit.type)
  const [posti, setPosti] = useState(String(unit.postiLetto))
  const pianoAttuale = pianoDi(unit, struttura.units)
  const [piano, setPiano] = useState(String(pianoAttuale))
  const [errore, setErrore] = useState('')

  const del = roomDay(bookings, unit.id, day)
  const meta = ROOM_STATUS_META[del.status]
  const sue = bookings.filter((b) => b.unitId === unit.id).sort((a, b) => b.checkIn.localeCompare(a.checkIn))
  const oggi = todayISO()
  const prossime = sue.filter((b) => b.checkOut >= oggi).reverse()
  const passate = sue.filter((b) => b.checkOut < oggi)
  const modificato = nome !== unit.label || tipo !== unit.type || Number(posti) !== unit.postiLetto || Number(piano) !== pianoAttuale

  function salvaCamera() {
    if (!nome.trim()) return setErrore('La camera deve avere un nome.')
    if (!(Number(posti) >= 1)) return setErrore('Serve almeno un posto letto.')
    if (!Number.isInteger(Number(piano))) return setErrore('Il piano deve essere un numero intero (0 = piano terra).')
    setErrore('')
    update({
      units: struttura.units.map((u) =>
        u.id === unit.id ? { ...u, label: nome.trim(), type: tipo, postiLetto: Math.round(Number(posti)), piano: Number(piano) } : u,
      ),
    })
  }

  function eliminaCamera() {
    sue.forEach((b) => removeBooking(b.id))
    update({ units: struttura.units.filter((u) => u.id !== unit.id) })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative w-full sm:w-[30rem] max-h-[92vh] sm:max-h-none bg-slate-50 rounded-t-3xl sm:rounded-none shadow-2xl flex flex-col">
        <header className="px-5 pt-5 pb-4 bg-white rounded-t-3xl sm:rounded-none border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-extrabold text-slate-900">{unit.label}</h2>
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.cell}`}>{meta.label}</span>
            <button onClick={onClose} aria-label="Chiudi" className="ml-auto p-2 -mr-2 rounded-lg text-slate-400 hover:bg-slate-100">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {unit.type === 'camera' ? 'Camera' : 'Appartamento'} · {unit.postiLetto} posti letto · {formatShort(day)}
          </p>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <button
            onClick={() => setForm({})}
            className="w-full py-3 rounded-xl font-semibold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-700 shadow-sm"
          >
            + Nuova prenotazione in {unit.label}
          </button>

          <Sezione titolo="Prenotazioni" n={prossime.length}>
            {prossime.length === 0 && <p className="text-sm text-slate-500">Nessuna prenotazione in programma.</p>}
            {prossime.map((b) => (
              <Riga key={b.id} b={b} conferma={confermaPren === b.id}
                onModifica={() => setForm({ booking: b })}
                onElimina={() => (confermaPren === b.id ? (removeBooking(b.id), setConfermaPren(null)) : setConfermaPren(b.id))}
                onAnnulla={() => setConfermaPren(null)} />
            ))}
          </Sezione>

          {passate.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer text-sm font-semibold text-slate-500 select-none">Passate ({passate.length})</summary>
              <div className="mt-2 space-y-2">
                {passate.slice(0, 20).map((b) => (
                  <Riga key={b.id} b={b} conferma={confermaPren === b.id}
                    onModifica={() => setForm({ booking: b })}
                    onElimina={() => (confermaPren === b.id ? (removeBooking(b.id), setConfermaPren(null)) : setConfermaPren(b.id))}
                    onAnnulla={() => setConfermaPren(null)} />
                ))}
              </div>
            </details>
          )}

          <Sezione titolo="Dati della camera">
            <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-3">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2">
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-500 mb-1">Nome</span>
                  <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} />
                </label>
                <label className="block w-24">
                  <span className="block text-xs font-semibold text-slate-500 mb-1">Posti letto</span>
                  <input className="input text-center" type="number" min={1} max={50} value={posti} onChange={(e) => setPosti(e.target.value)} />
                </label>
                <label className="block w-20">
                  <span className="block text-xs font-semibold text-slate-500 mb-1" title="0 = piano terra">Piano</span>
                  <input className="input text-center" type="number" min={-3} max={30} value={piano} onChange={(e) => setPiano(e.target.value)} />
                </label>
              </div>
              <div className="flex gap-2">
                {(['camera', 'appartamento'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTipo(t)}
                    className={`flex-1 py-2 rounded-xl border text-sm font-medium ${tipo === t ? 'bg-teal-50 text-teal-700 border-teal-300' : 'bg-white text-slate-500 border-slate-200'}`}>
                    {t === 'camera' ? 'Camera' : 'Appartamento'}
                  </button>
                ))}
              </div>
              {errore && <p className="text-sm text-red-600">{errore}</p>}
              {modificato && (
                <button onClick={salvaCamera} className="w-full py-2.5 rounded-xl font-semibold text-teal-700 bg-teal-50 border border-teal-200">
                  Salva modifiche
                </button>
              )}
            </div>

            {!confermaCamera ? (
              <button onClick={() => setConfermaCamera(true)} className="mt-2 text-sm font-medium text-rose-600 hover:underline">
                Elimina {unit.label}
              </button>
            ) : (
              <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                Eliminare <b>{unit.label}</b>
                {sue.length > 0 && <> e le sue {sue.length} prenotazioni</>}? Non si può annullare.
                <div className="mt-2 flex gap-2">
                  <button onClick={eliminaCamera} className="flex-1 py-2 rounded-lg font-semibold text-white bg-rose-600">Sì, elimina</button>
                  <button onClick={() => setConfermaCamera(false)} className="flex-1 py-2 rounded-lg font-semibold text-slate-600 bg-white border border-slate-200">Annulla</button>
                </div>
              </div>
            )}
          </Sezione>
        </div>
      </aside>

      {form && <NuovaPrenotazione defaultDate={day} unitId={unit.id} booking={form.booking} onClose={() => setForm(null)} />}
    </div>
  )
}

function Sezione({ titolo, n, children }: { titolo: string; n?: number; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
        {titolo}{n ? ` · ${n}` : ''}
      </h3>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function Riga({ b, conferma, onModifica, onElimina, onAnnulla }: {
  b: Booking; conferma: boolean; onModifica: () => void; onElimina: () => void; onAnnulla: () => void
}) {
  const st = STATUS_META[b.status]
  const saldo = (b.prezzo ?? 0) - (b.incassato ?? 0)
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 truncate">{b.guestName}</p>
          <p className="text-xs text-slate-500">
            {formatShort(b.checkIn)} → {formatShort(b.checkOut)} · {nights(b.checkIn, b.checkOut)} notti
          </p>
        </div>
        <span className={`ml-auto shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full border ${st.chip}`}>{st.label}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {b.prezzo != null ? <>{euro(b.prezzo)} · {saldo > 0 ? <span className="text-amber-700 font-medium">da incassare {euro(saldo)}</span> : 'saldato'}</> : <span className="text-slate-400">Prezzo non indicato</span>}
        {b.phone && <> · <a href={`tel:${b.phone}`} className="text-teal-600">📞 {b.phone}</a></>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        <button onClick={onModifica} className="px-3 py-1.5 rounded-lg font-medium text-slate-700 bg-slate-100 hover:bg-slate-200">Modifica</button>
        <Link to={`/albergo/checkin/${b.id}`} className="px-3 py-1.5 rounded-lg font-medium text-teal-700 bg-teal-50 hover:bg-teal-100">
          Ospiti{b.ospiti?.length ? ` (${b.ospiti.length})` : ''}
        </Link>
        {conferma ? (
          <>
            <button onClick={onElimina} className="px-3 py-1.5 rounded-lg font-semibold text-white bg-rose-600">Conferma eliminazione</button>
            <button onClick={onAnnulla} className="px-3 py-1.5 rounded-lg text-slate-500">Annulla</button>
          </>
        ) : (
          <button onClick={onElimina} className="px-3 py-1.5 rounded-lg font-medium text-rose-600 hover:bg-rose-50">Elimina</button>
        )}
      </div>
    </div>
  )
}
