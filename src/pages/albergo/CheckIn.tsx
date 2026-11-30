import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useBookings } from '../../store/bookings'
import { useStruttura } from '../../store/struttura'
import { useTabelle } from '../../store/tabelle'
import LuogoPicker from '../../components/LuogoPicker'
import { formatShort, nights } from '../../lib/dates'
import {
  CODICE_ITALIA,
  TIPO_ALLOGGIATO_LABEL,
  richiedeDocumento,
  type Ospite,
  type TipoAlloggiato,
} from '../../lib/alloggiati/types'
import { validaGruppo, validaOspite } from '../../lib/alloggiati/tracciato'

function newOspite(tipo: TipoAlloggiato, guestName?: string): Ospite {
  const [nome = '', ...rest] = (guestName ?? '').trim().split(/\s+/)
  return {
    id: 'os_' + Math.random().toString(36).slice(2, 10),
    tipo,
    cognome: rest.join(' '),
    nome,
    sesso: 'M',
    dataNascita: '',
    statoNascita: CODICE_ITALIA,
    cittadinanza: CODICE_ITALIA,
  }
}

const TIPI: TipoAlloggiato[] = ['ospite_singolo', 'capo_famiglia', 'capo_gruppo', 'familiare', 'membro_gruppo']

export default function CheckIn() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { bookings, updateBooking } = useBookings()
  const { unitById } = useStruttura()
  const { pronte } = useTabelle()
  const booking = bookings.find((b) => b.id === id)

  const [ospiti, setOspiti] = useState<Ospite[]>(
    () => booking?.ospiti ?? (booking ? [newOspite('ospite_singolo', booking.guestName)] : []),
  )
  const [saved, setSaved] = useState(false)

  const erroriGruppo = useMemo(() => validaGruppo(ospiti), [ospiti])

  if (!booking) {
    return (
      <div className="p-6 text-center text-slate-500">
        Prenotazione non trovata. <Link to="/albergo/prenotazioni" className="text-teal-600">Torna alle prenotazioni</Link>
      </div>
    )
  }

  function setOspite(oid: string, patch: Partial<Ospite>) {
    setOspiti((prev) => prev.map((o) => (o.id === oid ? { ...o, ...patch } : o)))
    setSaved(false)
  }

  function addOspite() {
    setOspiti((prev) => {
      // Con più ospiti il primo diventa capofamiglia, se era ospite singolo.
      const fixed = prev.map((o, i) => (i === 0 && o.tipo === 'ospite_singolo' ? { ...o, tipo: 'capo_famiglia' as const } : o))
      const capoGruppo = fixed.some((o) => o.tipo === 'capo_gruppo')
      return [...fixed, newOspite(capoGruppo ? 'membro_gruppo' : 'familiare')]
    })
    setSaved(false)
  }

  function removeOspite(oid: string) {
    setOspiti((prev) => prev.filter((o) => o.id !== oid))
    setSaved(false)
  }

  function save() {
    updateBooking(booking!.id, { ospiti })
    setSaved(true)
  }

  const completi = ospiti.every((o) => validaOspite(o).length === 0) && erroriGruppo.length === 0

  return (
    <div className="p-4 pb-28 max-w-md mx-auto space-y-4">
      <div>
        <p className="font-bold text-slate-800">{booking.guestName}</p>
        <p className="text-sm text-slate-500">
          {unitById(booking.unitId)?.label} · {formatShort(booking.checkIn)} → {formatShort(booking.checkOut)} ·{' '}
          {nights(booking.checkIn, booking.checkOut)} notti
        </p>
      </div>

      {!pronte && (
        <p className="text-sm rounded-xl border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2">
          Mancano le tabelle ufficiali di Comuni, Stati e documenti.{' '}
          <Link to="/impostazioni" className="font-semibold underline">Importale nelle Impostazioni</Link>{' '}
          per poter scegliere i luoghi.
        </p>
      )}

      {ospiti.map((o, i) => (
        <OspiteForm
          key={o.id}
          index={i}
          ospite={o}
          onChange={(p) => setOspite(o.id, p)}
          onRemove={ospiti.length > 1 ? () => removeOspite(o.id) : undefined}
        />
      ))}

      <button type="button" onClick={addOspite} className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 text-sm font-medium text-slate-600 active:bg-slate-100">
        + Aggiungi ospite
      </button>

      {erroriGruppo.length > 0 && (
        <ul className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 list-disc list-inside">
          {erroriGruppo.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}

      <p className="text-xs text-slate-500">
        I dati servono per la comunicazione obbligatoria alla Questura (art. 109 TULPS) e
        per le statistiche ISTAT. Non serve conservare copia del documento.
      </p>

      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100 px-5 py-4">
        <div className="max-w-md mx-auto flex items-center gap-3">
          <span className={`text-sm ${completi ? 'text-emerald-600' : 'text-amber-600'}`}>
            {saved ? 'Salvato ✓ · ' : ''}
            {completi ? 'Dati completi' : 'Dati incompleti'}
          </span>
          <button type="button" onClick={() => navigate(-1)} className="ml-auto px-4 py-3 rounded-xl font-semibold text-slate-600 bg-slate-100 active:bg-slate-200">
            Indietro
          </button>
          <button type="button" onClick={save} className="px-6 py-3 rounded-xl font-semibold text-white bg-teal-600 active:bg-teal-700">
            Salva
          </button>
        </div>
      </div>
    </div>
  )
}

function OspiteForm({
  index,
  ospite: o,
  onChange,
  onRemove,
}: {
  index: number
  ospite: Ospite
  onChange: (p: Partial<Ospite>) => void
  onRemove?: () => void
}) {
  const { tabelle, nomeLuogo } = useTabelle()
  const errori = validaOspite(o)
  const natoInItalia = o.statoNascita === CODICE_ITALIA
  const conDocumento = richiedeDocumento(o.tipo)
  const luoghiRilascio = useMemo(() => [...tabelle.comuni, ...tabelle.stati], [tabelle])

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <p className="font-semibold text-slate-700">Ospite {index + 1}</p>
        {errori.length === 0 ? (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">completo</span>
        ) : (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">{errori.length} dati mancanti</span>
        )}
        {onRemove && (
          <button type="button" onClick={onRemove} className="ml-auto text-xs text-slate-400 active:text-red-600">Rimuovi</button>
        )}
      </div>

      <Field label="Tipo">
        <select className="input" value={o.tipo} onChange={(e) => onChange({ tipo: e.target.value as TipoAlloggiato })}>
          {TIPI.map((t) => <option key={t} value={t}>{TIPO_ALLOGGIATO_LABEL[t]}</option>)}
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Cognome">
          <input className="input" value={o.cognome} onChange={(e) => onChange({ cognome: e.target.value })} />
        </Field>
        <Field label="Nome">
          <input className="input" value={o.nome} onChange={(e) => onChange({ nome: e.target.value })} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Sesso">
          <div className="flex gap-2">
            {(['M', 'F'] as const).map((s) => (
              <button key={s} type="button" onClick={() => onChange({ sesso: s })} className={`flex-1 py-2.5 rounded-xl border text-sm font-medium ${o.sesso === s ? 'bg-teal-50 text-teal-700 border-teal-300' : 'bg-white text-slate-500 border-slate-200'}`}>
                {s}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Data di nascita">
          <input type="date" className="input" value={o.dataNascita} onChange={(e) => onChange({ dataNascita: e.target.value })} />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input
          type="checkbox"
          className="w-4 h-4 accent-teal-600"
          checked={natoInItalia}
          onChange={(e) =>
            onChange(
              e.target.checked
                ? { statoNascita: CODICE_ITALIA }
                : { statoNascita: '', comuneNascita: undefined, provinciaNascita: undefined },
            )
          }
        />
        Nato in Italia
      </label>

      {natoInItalia ? (
        <Field label="Comune di nascita">
          <LuogoPicker
            luoghi={tabelle.comuni}
            value={o.comuneNascita}
            label={nomeLuogo(o.comuneNascita)}
            onChange={(l) => onChange({ comuneNascita: l?.codice, provinciaNascita: l?.provincia })}
          />
        </Field>
      ) : (
        <Field label="Stato di nascita">
          <LuogoPicker
            luoghi={tabelle.stati}
            value={o.statoNascita || undefined}
            label={nomeLuogo(o.statoNascita)}
            onChange={(l) => onChange({ statoNascita: l?.codice ?? '' })}
          />
        </Field>
      )}

      <Field label="Cittadinanza">
        <LuogoPicker
          luoghi={tabelle.stati}
          value={o.cittadinanza || undefined}
          label={nomeLuogo(o.cittadinanza)}
          onChange={(l) => onChange({ cittadinanza: l?.codice ?? '' })}
        />
      </Field>

      {conDocumento && (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          <p className="text-xs font-semibold text-slate-500">Documento d'identità</p>
          <Field label="Tipo di documento">
            <select
              className="input"
              value={o.documento?.tipo ?? ''}
              onChange={(e) => onChange({ documento: { numero: '', luogoRilascio: '', ...o.documento, tipo: e.target.value } })}
            >
              <option value="">— Scegli —</option>
              {tabelle.documenti.map((d) => <option key={d.codice} value={d.codice}>{d.descrizione}</option>)}
            </select>
          </Field>
          <Field label="Numero">
            <input
              className="input uppercase"
              value={o.documento?.numero ?? ''}
              onChange={(e) => onChange({ documento: { tipo: '', luogoRilascio: '', ...o.documento, numero: e.target.value.toUpperCase() } })}
            />
          </Field>
          <Field label="Rilasciato da (Comune italiano o Stato estero)">
            <LuogoPicker
              luoghi={luoghiRilascio}
              value={o.documento?.luogoRilascio || undefined}
              label={nomeLuogo(o.documento?.luogoRilascio)}
              onChange={(l) => onChange({ documento: { tipo: '', numero: '', ...o.documento, luogoRilascio: l?.codice ?? '' } })}
            />
          </Field>
        </div>
      )}

      {errori.length > 0 && (
        <p className="text-xs text-amber-700">Mancano: {errori.map((e) => e.replace(/ mancante$/, '').toLowerCase()).join(', ')}.</p>
      )}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-500 mb-1">{label}</span>
      {children}
    </label>
  )
}
