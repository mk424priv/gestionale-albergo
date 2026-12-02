import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBookings } from '../store/bookings'
import { useStruttura } from '../store/struttura'
import { addDays, formatLong, todayISO } from '../lib/dates'
import {
  STATO_SCHEDINE_LABEL,
  arriviAlloggiati,
  schedinePronte,
  type StatoSchedine,
} from '../lib/alloggiati/giornata'
import { fileTracciato } from '../lib/alloggiati/tracciato'

const CHIP: Record<StatoSchedine, string> = {
  inviata: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pronta: 'bg-sky-50 text-sky-700 border-sky-200',
  incompleta: 'bg-amber-50 text-amber-700 border-amber-200',
  senza_ospiti: 'bg-rose-50 text-rose-700 border-rose-200',
}

export default function Adempimenti() {
  const today = todayISO()
  const [day, setDay] = useState(today)
  const { bookings, updateBooking } = useBookings()
  const { unitById } = useStruttura()
  const [scaricato, setScaricato] = useState<string[] | null>(null)
  const [protocollo, setProtocollo] = useState('')
  const [errore, setErrore] = useState('')

  const arrivi = useMemo(() => arriviAlloggiati(bookings, day), [bookings, day])
  const pronte = useMemo(() => schedinePronte(arrivi), [arrivi])
  const prenotazioniPronte = arrivi.filter((a) => a.stato === 'pronta').map((a) => a.booking.id)
  const ieri = addDays(today, -1)
  const fuoriFinestra = day !== today && day !== ieri

  function scarica() {
    setErrore('')
    try {
      const txt = fileTracciato(pronte)
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `alloggiati_${day.replaceAll('-', '')}.txt`
      a.click()
      URL.revokeObjectURL(url)
      setScaricato(prenotazioniPronte)
    } catch (e) {
      setErrore(e instanceof Error ? e.message : String(e))
    }
  }

  function segnaInviate() {
    const inviatoIl = new Date().toISOString()
    for (const id of scaricato ?? []) {
      updateBooking(id, {
        alloggiati: { modo: 'file', inviatoIl, protocollo: protocollo.trim() || undefined },
      })
    }
    setScaricato(null)
    setProtocollo('')
  }

  return (
    <div className="p-4 pb-10 max-w-md mx-auto space-y-4">
      <section>
        <h2 className="font-bold text-stone-800">Schedine Alloggiati Web</h2>
        <p className="text-sm text-stone-500">
          Da inviare alla Questura entro 24 ore dall'arrivo, entro 6 ore se il soggiorno dura meno di un giorno.
        </p>
      </section>

      <div className="flex gap-2">
        {[
          { d: today, l: 'Oggi' },
          { d: ieri, l: 'Ieri' },
        ].map(({ d, l }) => (
          <button key={d} onClick={() => setDay(d)} className={`flex-1 py-2 rounded-xl border text-sm font-medium ${day === d ? 'bg-notte-50 text-marca border-notte-300' : 'bg-superficie text-stone-500 border-stone-200'}`}>
            {l}
          </button>
        ))}
        <input type="date" aria-label="Scegli il giorno degli arrivi" className="input !w-auto" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </div>
      <p className="text-sm font-semibold text-stone-600">Arrivi di {formatLong(day).toLowerCase()}</p>

      {fuoriFinestra && (
        <p className="text-xs rounded-xl border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2">
          Il portale accetta solo arrivi di oggi o di ieri. Per date diverse contatta la Questura.
        </p>
      )}

      {arrivi.length === 0 ? (
        <p className="text-sm text-stone-500 italic">Nessun arrivo in questa data.</p>
      ) : (
        <div className="space-y-2">
          {arrivi.map(({ booking: b, stato, problemi }) => (
            <div key={b.id} className="rounded-2xl bg-superficie border border-stone-200 p-3">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-stone-800 truncate">{b.guestName}</p>
                <span className={`ml-auto shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full border ${CHIP[stato]}`}>
                  {STATO_SCHEDINE_LABEL[stato]}
                </span>
              </div>
              <p className="text-xs text-stone-500">
                {unitById(b.unitId)?.label} · {b.ospiti?.length ?? 0} ospiti registrati
                {b.alloggiati?.protocollo && ` · protocollo ${b.alloggiati.protocollo}`}
              </p>
              {problemi.length > 0 && (
                <ul className="mt-1 text-xs text-amber-700 list-disc list-inside">
                  {problemi.slice(0, 4).map((p) => <li key={p}>{p}</li>)}
                  {problemi.length > 4 && <li>e altri {problemi.length - 4}</li>}
                </ul>
              )}
              <div className="mt-2 flex gap-3 text-sm">
                {stato !== 'inviata' && (
                  <Link to={`/albergo/checkin/${b.id}`} className="inline-flex items-center min-h-7 text-marca font-medium">
                    {stato === 'senza_ospiti' ? 'Registra ospiti' : 'Apri check-in'}
                  </Link>
                )}
                {stato === 'inviata' && (
                  <button onClick={() => updateBooking(b.id, { alloggiati: undefined })} className="text-stone-500">
                    Annulla segnalazione di invio
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {errore && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errore}</p>}

      {scaricato ? (
        <section className="rounded-2xl border border-sky-200 bg-sky-50 p-4 space-y-3">
          <p className="text-sm text-sky-900">
            File scaricato. Caricalo su <strong>alloggiatiweb.poliziadistato.it</strong> con "Invio file",
            poi scarica la ricevuta PDF e conservala: il portale la tiene solo 30 giorni.
          </p>
          <label className="block">
            <span className="block text-xs font-semibold text-stone-500 mb-1">Numero di protocollo della ricevuta (facoltativo)</span>
            <input className="input" value={protocollo} onChange={(e) => setProtocollo(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <button onClick={() => setScaricato(null)} className="flex-1 py-2.5 rounded-xl font-semibold text-stone-600 bg-superficie border border-stone-200">
              Non ancora
            </button>
            <button onClick={segnaInviate} className="flex-1 py-2.5 rounded-xl font-semibold text-white bg-notte-600 active:bg-notte-700">
              Segna come inviate
            </button>
          </div>
        </section>
      ) : (
        <button
          onClick={scarica}
          disabled={pronte.length === 0}
          className="w-full py-3 rounded-xl font-semibold text-white bg-notte-600 active:bg-notte-700 disabled:bg-stone-300"
        >
          Scarica file .txt ({pronte.length} {pronte.length === 1 ? 'schedina' : 'schedine'})
        </button>
      )}

      <p className="text-xs text-stone-500">
        L'invio automatico, senza passare dal portale, arriverà con il server.
      </p>
    </div>
  )
}
