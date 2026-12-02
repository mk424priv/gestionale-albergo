import { useEffect, useMemo, useRef, useState } from 'react'
import { useStruttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { euro, intervallo, percento, statistiche, type Periodo } from '../lib/periodo'
import PeriodoBar from '../components/centro/PeriodoBar'
import DatiPeriodo from '../components/centro/DatiPeriodo'
import RoomPanel from '../components/centro/RoomPanel'

/** Andamento: fatturato, incassi e occupazione del periodo scelto, con i grafici completi. */
export default function Andamento() {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const units = struttura.units
  const [periodo, setPeriodo] = useState<Periodo>({ vista: 'mese', ref: todayISO() })
  const [camera, setCamera] = useState<{ unitId: string; giorno: string } | null>(null)
  const { da, a } = intervallo(periodo)
  const s = statistiche(bookings, units, da, a)

  // Occupazione giorno per giorno nel periodo (per l'anno: mese per mese).
  const serie = useMemo(() => {
    if (periodo.vista === 'anno') {
      return Array.from({ length: 12 }, (_, m) => {
        const y = fromISO(da).getFullYear()
        const inizio = `${y}-${String(m + 1).padStart(2, '0')}-01`
        const fine = m === 11 ? `${y + 1}-01-01` : `${y}-${String(m + 2).padStart(2, '0')}-01`
        return { etichetta: fromISO(inizio).toLocaleDateString('it-IT', { month: 'short' }), valore: statistiche(bookings, units, inizio, fine).occupazione }
      })
    }
    const out: { etichetta: string; valore: number }[] = []
    const fine = periodo.vista === 'giorno' ? addDays(da, 14) : a
    const inizio = periodo.vista === 'giorno' ? addDays(da, -6) : da
    for (let g = inizio; g < fine; g = addDays(g, 1)) {
      out.push({ etichetta: fromISO(g).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }), valore: statistiche(bookings, units, g, addDays(g, 1)).occupazione })
    }
    return out
  }, [periodo.vista, da, a, bookings, units])

  const unita = camera ? units.find((u) => u.id === camera.unitId) : undefined

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-3 sm:py-4 flex flex-col gap-3">
      <PeriodoBar periodo={periodo} onChange={setPeriodo} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Numero e="Fatturato" v={euro(s.fatturato)} />
        <Numero e="Incassato" v={euro(s.incassato)} />
        <Numero e="Da incassare" v={euro(s.daIncassare)} />
        <Numero e="Occupazione" v={percento(s.occupazione)} />
        <Numero e="Notti vendute" v={String(s.notti)} />
        <Numero e="Prezzo medio" v={euro(s.prezzoMedio)} />
      </div>
      {s.senzaPrezzo > 0 && <p className="text-xs text-stone-500">{s.senzaPrezzo} prenotazioni senza prezzo: i totali sono parziali.</p>}

      <section className="rounded-3xl bg-superficie border border-sabbia p-4 sm:p-5">
        <h2 className="text-lg text-marca">Occupazione {periodo.vista === 'anno' ? 'mese per mese' : 'giorno per giorno'}</h2>
        <p className="text-xs text-stone-500 mb-3">Percentuale di camere occupate. Passa sul grafico per leggere il valore.</p>
        <GraficoOccupazione serie={serie} />
      </section>

      <DatiPeriodo periodo={periodo} stat={s} units={units} bookings={bookings} onPeriodo={setPeriodo}
        onSelect={(u, g) => setCamera({ unitId: u.id, giorno: g ?? da })} />

      {unita && camera && <RoomPanel key={unita.id + camera.giorno} unit={unita} day={camera.giorno} onClose={() => setCamera(null)} />}
    </div>
  )
}

function Numero({ e, v }: { e: string; v: string }) {
  return (
    <div className="rounded-2xl bg-superficie border border-sabbia p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{e}</p>
      <p className="num text-xl text-ink">{v}</p>
    </div>
  )
}

/** Linea singola su un solo asse, griglia leggera, mirino e valore al passaggio. */
function GraficoOccupazione({ serie }: { serie: { etichetta: string; valore: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  // Larghezza reale in pixel: le scritte restano della stessa misura su ogni schermo.
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(720)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = 220, L = 36, R = 8, T = 8, B = 24
  const n = serie.length
  const x = (i: number) => L + (n < 2 ? 0 : (i / (n - 1)) * (W - L - R))
  const y = (v: number) => T + (1 - v) * (H - T - B)
  const punti = serie.map((p, i) => `${x(i)},${y(p.valore)}`).join(' ')
  const passo = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 80))))
  return (
    <div ref={box} className="relative" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img"
        aria-label={`Occupazione: media ${percento(serie.reduce((s, p) => s + p.valore, 0) / Math.max(n, 1))}`}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))))
        }}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--color-sabbia)" strokeWidth="1" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-stone-500)">{percento(v)}</text>
          </g>
        ))}
        {serie.map((p, i) => i % passo === 0 && (
          <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--color-stone-500)">{p.etichetta}</text>
        ))}
        <polygon points={`${x(0)},${y(0)} ${punti} ${x(n - 1)},${y(0)}`} fill="var(--color-notte-100)" opacity="0.55" />
        <polyline points={punti} fill="none" stroke="var(--color-notte-700)" strokeWidth="2" strokeLinejoin="round" />
        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--color-ambra)" strokeWidth="1.5" />
            <circle cx={x(hover)} cy={y(serie[hover].valore)} r="5" fill="var(--color-ambra)" stroke="white" strokeWidth="2" />
          </>
        )}
      </svg>
      {hover != null && (
        <div className="absolute top-0 -translate-x-1/2 px-2 py-1 rounded-lg bg-notte-700 text-white text-xs font-bold whitespace-nowrap pointer-events-none"
          style={{ left: `${(x(hover) / W) * 100}%` }}>
          {serie[hover].etichetta} · {percento(serie[hover].valore)}
        </div>
      )}
    </div>
  )
}
