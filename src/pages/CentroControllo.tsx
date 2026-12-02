import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BedDouble, Bot, ClipboardCheck, Landmark, Package, Settings,
  Sparkles, UserRound, UtensilsCrossed, Wallet, BarChart3, Tags, Receipt, Bell, ArrowRight, type LucideIcon,
} from 'lucide-react'
import { useStruttura, type Struttura } from '../store/struttura'
import { useBookings } from '../store/bookings'
import { useTabelle } from '../store/tabelle'
import type { Booking } from '../types'
import { addDays, fromISO, todayISO } from '../lib/dates'
import { calcolaAvvisi } from '../lib/avvisi'
import { calcolaModuli, tutteLeNotifiche, urgenti, type IdModulo, type Modulo, type Notifica } from '../lib/moduli'
import { euro, intervallo, percento, statistiche } from '../lib/periodo'
import { roomDay, ROOM_STATUS_META } from '../lib/roomStatus'
import { ultimaCopia } from '../lib/copia'
import { useMedia } from '../lib/useMedia'
import Cruscotto, { type Quale } from '../components/centro/Cruscotto'
import RoomPanel from '../components/centro/RoomPanel'
import Pannello from '../components/centro/Pannello'
import LogPrenotazioni from '../components/LogPrenotazioni'
import { occupazioneDel, prezzoSuggerito, statoPulizie, TARIFFE_PREDEFINITE } from '../lib/gestione'

const ICONE: Record<IdModulo, LucideIcon> = {
  camere: BedDouble, ospiti: UserRound,
  adempimenti: ClipboardCheck, imposta: Landmark, istat: BarChart3, finanza: Wallet, pulizie: Sparkles,
  ristorante: UtensilsCrossed, magazzino: Package, impostazioni: Settings, agente: Bot,
  tariffe: Tags, ricevute: Receipt,
}

// Cornice 4-3-4-3 intorno al pannello: un solo accesso per ogni funzione.
// Planning e prenotazioni stanno dentro Camere; incassi e andamento dentro Finanza.
// Camere e Finanza non hanno un riquadro: si aprono dai numeri del pannello centrale.
const SOPRA: IdModulo[] = ['pulizie', 'ospiti', 'ricevute', 'tariffe']
const DESTRA: IdModulo[] = ['istat', 'impostazioni']
const SOTTO: IdModulo[] = ['ristorante', 'magazzino', 'agente']
const SINISTRA: IdModulo[] = ['adempimenti', 'imposta']

// Telefono: gli altri moduli in una griglia 4 x 3 senza scorrere.
const TELEFONO: IdModulo[] = ['adempimenti', 'pulizie', 'imposta', 'istat',
  'ricevute', 'tariffe', 'ospiti', 'ristorante', 'magazzino', 'agente', 'impostazioni']
const LARGHI: IdModulo[] = ['adempimenti']
const NOME_BREVE: Partial<Record<IdModulo, string>> = { imposta: 'Imposta' }
// Sul telefono il dettaglio sotto il nome deve stare in una riga.
const SOTTO_BREVE: Partial<Record<IdModulo, string>> = {
  pulizie: 'da pulire', istat: 'questo mese', tariffe: 'suggerite',
  ospiti: 'in casa',  camere: 'occupate', ricevute: 'da emettere',
}

// Moduli senza una pagina propria: aprono un pannello di dettaglio.
const PANNELLO: Partial<Record<IdModulo, Quale>> = {}

const DESCRIZIONE: Partial<Record<IdModulo, { breve: string; punti: string[]; lunga: string }>> = {
  ospiti: { breve: 'Anagrafica di chi ha soggiornato da te.', punti: ['Storico dei soggiorni', 'Consensi privacy'],
    lunga: 'Anagrafica degli ospiti: storico dei soggiorni, preferenze, consensi privacy e marketing.' },
  istat: { breve: 'Movimento dei clienti per la Regione.', punti: ['Arrivi, presenze, provenienza', 'Invio al portale regionale'],
    lunga: 'Arrivi e presenze per provenienza, pronti per il portale statistico della Regione.' },
  ristorante: { breve: 'coperti, cassa, allergeni e HACCP', punti: [], lunga: 'Coperti, cassa, menù con allergeni e registri HACCP.' },
  magazzino: { breve: 'scorte, codici a barre e acquisti', punti: [], lunga: 'Prodotti con codice a barre o foto, scorte e acquisti ricorrenti.' },
  agente: { breve: 'controlli, avvisi e telefonate', punti: [],
    lunga: 'Un assistente che controlla tutto il gestionale, ti avvisa delle scadenze e risponde o telefona per la struttura. Dirà sempre agli ospiti che è un sistema automatico, come chiede la legge europea sull’intelligenza artificiale.' },
}


/**
 * Centro di controllo: un pannello centrale fisso con i numeri del giorno e
 * tutte le notifiche; intorno, come una cornice, tutti i moduli del gestionale.
 */
export default function CentroControllo() {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const { pronte } = useTabelle()
  const navigate = useNavigate()
  const today = todayISO()
  const cornice = useMedia('(min-width: 1180px) and (min-height: 660px)')
  const [pannello, setPannello] = useState<Quale | null>(null)
  const [info, setInfo] = useState<Modulo | null>(null)
  const [camera, setCamera] = useState<{ unitId: string; giorno: string } | null>(null)
  const [tutte, setTutte] = useState(false)

  const copia = ultimaCopia()
  const moduli = useMemo(() => calcolaModuli({ bookings, struttura, today, tabellePronte: pronte, ultimaCopia: copia }), [bookings, struttura, today, pronte, copia])
  const avvisi = useMemo(() => calcolaAvvisi({ bookings, struttura, today, tabellePronte: pronte }), [bookings, struttura, today, pronte])
  const contenuti = useContenuti(struttura, bookings, today, pronte)
  const feed = tutteLeNotifiche(moduli)
  const byId = (id: IdModulo) => moduli.find((m) => m.id === id)!

  function apriModulo(m: Modulo) {
    if (m.stato === 'in_arrivo' && !m.to) return setInfo(m)
    const q = PANNELLO[m.id]
    if (q) return setPannello(q)
    if (m.to) navigate(m.to)
  }
  function apriNotifica(n: Notifica) {
    if (n.to) return navigate(n.to)
    const q = PANNELLO[n.modulo]
    if (q) setPannello(q)
  }

  const apriPrenotazione = (b: Booking) => setCamera({ unitId: b.unitId, giorno: b.checkIn < today && today < b.checkOut ? today : b.checkIn })
  const hub = <Hub moduli={moduli} feed={feed} today={today} onNotifica={apriNotifica} onPrenotazione={apriPrenotazione} />
  const unitaCamera = camera ? struttura.units.find((u) => u.id === camera.unitId) : undefined
  const posto = (id: IdModulo, col: number, row: number, verticale?: boolean) => (
    <div key={id} className="min-h-0 min-w-0" style={{ gridColumn: col, gridRow: row }}>
      <Tile m={byId(id)} verticale={verticale} onClick={() => apriModulo(byId(id))}>{verticale ? contenuti[id] : contenuti.piccoli[id]}</Tile>
    </div>
  )

  return (
    <div className="cc-sfondo h-full w-full">
      <div className="h-full w-full mx-auto max-w-[1800px] px-2.5 sm:px-5 py-2 sm:py-3.5 overflow-hidden">
        {cornice ? (
          <div className="h-full w-full grid gap-3 grid-cols-[minmax(13rem,15rem)_repeat(4,minmax(0,1fr))_minmax(13rem,15rem)] grid-rows-[5.6rem_minmax(0,1fr)_5.6rem]">
            {SOPRA.map((id, i) => posto(id, i + 2, 1))}
            <div className="min-h-0 min-w-0 grid gap-3" style={{ gridColumn: '2 / 6', gridRow: 3, gridTemplateColumns: `repeat(${SOTTO.length}, minmax(0,1fr))` }}>
              {SOTTO.map((id) => <Tile key={id} m={byId(id)} onClick={() => apriModulo(byId(id))}>{contenuti.piccoli[id]}</Tile>)}
            </div>
            <div className="min-h-0 min-w-0 grid grid-rows-2 gap-3" style={{ gridColumn: 1, gridRow: '1 / 4' }}>
              {SINISTRA.map((id) => <Tile key={id} m={byId(id)} verticale onClick={() => apriModulo(byId(id))}>{contenuti[id]}</Tile>)}
            </div>
            <div className="min-h-0 min-w-0 grid grid-rows-2 gap-3" style={{ gridColumn: 6, gridRow: '1 / 4' }}>
              {DESTRA.map((id) => <Tile key={id} m={byId(id)} verticale onClick={() => apriModulo(byId(id))}>{contenuti[id]}</Tile>)}
            </div>
            <div className="col-start-2 col-end-6 row-start-2 row-end-3 min-h-0">{hub}</div>
          </div>
        ) : (
          <div className="h-full flex flex-col gap-2">
            <HubMini feed={feed} today={today} onNotifica={apriNotifica} onTutte={() => setTutte(true)} onPrenotazione={apriPrenotazione} />
            <nav aria-label="Moduli" className="flex-1 min-h-0 grid grid-flow-row-dense grid-cols-4 grid-rows-3 sm:grid-cols-6 sm:grid-rows-2 gap-1.5 sm:gap-2 pt-1.5">
              {TELEFONO.map((id) => (
                <Mini key={id} m={byId(id)} largo={LARGHI.includes(id)} onClick={() => apriModulo(byId(id))}>{contenuti.piccoli[id]}</Mini>
              ))}
            </nav>
          </div>
        )}
      </div>

      <Cruscotto units={struttura.units} bookings={bookings} day={today} today={today} avvisi={avvisi}
        ristorante={struttura.moduli.ristorante} soloPannelli aperto={pannello} onAperto={setPannello}
        onSelect={(u, g) => setCamera({ unitId: u.id, giorno: g ?? today })} />

      {tutte && (
        <Pannello icona={Bell} titolo="Notifiche" sotto={`${feed.length} in tutto, dalla più urgente`} onClose={() => setTutte(false)}>
          <ul className="space-y-2">
            {feed.map((x) => (
              <li key={x.id}>
                <button onClick={() => { setTutte(false); apriNotifica(x) }}
                  className="w-full text-left rounded-2xl bg-superficie border border-sabbia px-3.5 py-3 grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-0.5 items-center hover:bg-notte-50">
                  <span className={`row-span-2 w-2.5 h-2.5 rounded-full ${TONO_PUNTO[x.tono]}`} aria-hidden />
                  <span className="font-bold text-sm text-ink">{x.titolo}</span>
                  <span className="row-span-2 text-xs font-bold text-marca whitespace-nowrap">{x.azione ?? 'Apri'}</span>
                  <span className="text-xs text-stone-500">{x.testo} · {moduli.find((m) => m.id === x.modulo)?.nome}<span className="sr-only">. {TONO_NOME[x.tono]}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </Pannello>
      )}
      {info && (
        <Pannello icona={ICONE[info.id]} titolo={info.nome} sotto="Modulo in arrivo" onClose={() => setInfo(null)}>
          <p className="text-stone-600">{DESCRIZIONE[info.id]?.lunga ?? 'Questa funzione arriverà nelle prossime versioni.'}</p>
          <p className="text-sm text-stone-500">Quando sarà pronta, le sue notifiche compariranno da sole nel centro di controllo.</p>
        </Pannello>
      )}
      {unitaCamera && camera && <RoomPanel key={unitaCamera.id + camera.giorno} unit={unitaCamera} day={camera.giorno} onClose={() => setCamera(null)} />}
    </div>
  )
}

/** Dati vivi mostrati dentro i riquadri della cornice. */
type Contenuti = Partial<Record<IdModulo, ReactNode>> & { piccoli: Partial<Record<IdModulo, ReactNode>> }
function useContenuti(struttura: Struttura, bs: Booking[], oggi: string, tabelle: boolean): Contenuti {
  return useMemo(() => {
    const units = struttura.units
    const nome = (id: string) => units.find((u) => u.id === id)?.label.replace(/^Camera /, '') ?? ''
    const settimana = Array.from({ length: 7 }, (_, i) => addDays(oggi, i))
    const passati = Array.from({ length: 7 }, (_, i) => addDays(oggi, i - 6))
    const ieri = addDays(oggi, -1)
    const schedine = bs.filter((b) => (b.checkIn === oggi || b.checkIn === ieri) && !b.alloggiati)
      .sort((x, y) => x.checkIn.localeCompare(y.checkIn))
    const aperti = bs.filter((b) => (b.prezzo ?? 0) > 0 && (b.prezzo ?? 0) > (b.incassato ?? 0))
    const dovuto = aperti.reduce((s, b) => s + (b.prezzo ?? 0), 0)
    const preso = aperti.reduce((s, b) => s + (b.incassato ?? 0), 0)
    const pulizie = statoPulizie(units, bs, struttura.pulite ?? {}, oggi)
    const libere = pulizie.filter((c) => c.stato !== 'occupata')
    const pronte = libere.filter((c) => c.stato === 'pronta').length
    const t = struttura.tariffe ?? TARIFFE_PREDEFINITE
    const occ = (g: string) => occupazioneDel(bs, units.length, g)
    const venerdi = settimana.find((g) => fromISO(g).getDay() === 5) ?? settimana[6]
    const senzaRicevuta = bs.filter((b) => b.status !== 'opzione' && b.checkOut <= oggi && !b.ricevuta && b.prezzo != null)
      .sort((x, y) => y.checkOut.localeCompare(x.checkOut))
    const voce = (ok: boolean, testo: string, stato: string) => ({ ok, testo, stato })
    const adempimenti = [
      voce(!!struttura.partitaIva, 'Partita IVA', struttura.partitaIva ? 'ok' : 'manca'),
      voce(!!struttura.cin, 'Codice CIN', struttura.cin ? 'ok' : 'manca'),
      voce(tabelle, 'Tabelle Alloggiati', tabelle ? 'ok' : 'mancano'),
      voce(!!struttura.comune, 'Comune', struttura.comune ? 'ok' : 'manca'),
    ].sort((x, y) => Number(x.ok) - Number(y.ok))
    const fatt = passati.map((g) => statistiche(bs, units, g, addDays(g, 1)).fatturato)
    const stati = units.map((u) => roomDay(bs, u.id, oggi).status)
    const cfg = struttura.imposta

    const striscia = (
      <span className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${Math.max(units.length, 1)}, minmax(0,1fr))` }}>
        {stati.map((s, i) => <i key={i} className={`h-2 rounded-[2px] ${s === 'libera' ? 'bg-stone-200' : ROOM_STATUS_META[s].dot}`} />)}
      </span>
    )
    const piccoli: Partial<Record<IdModulo, ReactNode>> = {
      camere: striscia,
      finanza: <Barre valori={fatt} oggi={6} compatte />,
      pulizie: <Progresso v={libere.length ? pronte / libere.length : 1} ambra />,
      adempimenti: schedine.length
        ? <Righe mini righe={schedine.slice(0, 2).map((b) => ({ tono: b.checkIn === ieri ? 'c' : 'a', testo: `${b.guestName} · ${nome(b.unitId)}`, valore: b.checkIn === ieri ? 'ieri' : 'oggi' }))} />
        : undefined,
    }

    return {
      piccoli,
      camere: (
        <span className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${Math.max(units.length, 1)}, minmax(0,1fr))` }}>
          {stati.map((s, i) => <i key={i} className={`h-2.5 rounded-[3px] ${s === 'libera' ? 'bg-stone-200' : ROOM_STATUS_META[s].dot}`} />)}
        </span>
      ),
      finanza: (
        <span className="flex items-center gap-3 w-full">
          <span className="flex-1 min-w-0"><Barre valori={fatt} oggi={6} compatte /></span>
          <span className="w-[38%] shrink-0"><Progresso v={dovuto ? preso / dovuto : 1} /></span>
        </span>
      ),
      pulizie: <Progresso v={libere.length ? pronte / libere.length : 1} ambra />,
      ricevute: senzaRicevuta.length
        ? <Righe righe={senzaRicevuta.slice(0, 3).map((b) => ({ tono: 'a', testo: b.guestName, valore: euro(b.prezzo ?? 0) }))} />
        : <Righe righe={[{ tono: 'ok', testo: 'Tutte emesse', valore: '' }]} />,
      tariffe: <Righe righe={[
        { tono: 'n', testo: 'Camera stanotte', valore: euro(prezzoSuggerito(t, 'camera', oggi, occ(oggi)).prezzo) },
        { tono: 'n', testo: 'Camera venerdì', valore: euro(prezzoSuggerito(t, 'camera', venerdi, occ(venerdi)).prezzo) },
        { tono: 'n', testo: 'Appartamento stanotte', valore: euro(prezzoSuggerito(t, 'appartamento', oggi, occ(oggi)).prezzo) },
      ]} />,
      adempimenti: <Righe righe={[
        ...(schedine.length
          ? schedine.slice(0, 3).map((b): { tono: TonoRiga; testo: string; valore: string } => ({ tono: b.checkIn === ieri ? 'c' : 'a', testo: `${b.guestName} · ${nome(b.unitId)}`, valore: b.checkIn === ieri ? 'ieri' : 'oggi' }))
          : [{ tono: 'ok' as TonoRiga, testo: 'Schedine Questura', valore: 'comunicate' }]),
        ...adempimenti.map((v) => ({ tono: (v.ok ? 'ok' : 'a') as TonoRiga, testo: v.testo, valore: v.stato })),
      ].slice(0, 5)} />,
      imposta: cfg?.attiva
        ? <Righe righe={[{ tono: 'n', testo: `${euro(cfg.tariffa)} a persona per notte`, valore: '' }, { tono: 'n', testo: cfg.maxNotti ? `fino a ${cfg.maxNotti} notti` : 'senza limite di notti', valore: '' }]} />
        : <Righe righe={[{ tono: 'a', testo: 'Tariffa del Comune', valore: 'manca' }, { tono: 'n', testo: 'Esenzioni e notti massime', valore: '' }]} />,
    }
  }, [struttura, bs, oggi, tabelle])
}

/* ---------- Riquadri della cornice ---------- */

function Tile({ m, verticale, onClick, children }: { m: Modulo; verticale?: boolean; onClick: () => void; children?: ReactNode }) {
  const Icona = ICONE[m.id]
  const n = m.notifiche.length
  const urgente = m.notifiche.some((x) => x.tono === 'critico' || x.tono === 'attenzione')
  const spento = m.stato !== 'attivo'
  const stato = m.stato === 'in_arrivo' ? 'In arrivo' : m.stato === 'spento' ? 'Non attivo' : ''
  const sotto = spento ? (DESCRIZIONE[m.id]?.breve ?? m.sotto) : m.sotto
  const aria = `${m.nome}${m.valore && !spento ? `: ${m.valore} ${m.sotto}` : ''}${n ? `, ${n} notifiche` : ''}${stato ? `, ${stato}` : ''}`
  const cls = `cc-tile text-left w-full h-full ${spento ? 'spento' : ''} ${urgente ? 'vivo' : ''}`
  const badge = n > 0 && <span className={`cc-badge ${urgente ? 'u' : ''}`}>{n}</span>
  const pill = stato && verticale
    ? <span className="ml-auto shrink-0 text-[10.5px] font-extrabold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">{stato}</span>
    : null

  if (verticale) {
    return (
      <button onClick={onClick} aria-label={aria} className={`${cls} flex flex-col gap-1.5 px-3.5 py-3`}>
        <span className="flex items-center gap-2.5 w-full">
          <span className="cc-ic w-9 h-9"><Icona size={19} strokeWidth={1.9} aria-hidden /></span>
          <span className="text-[13.5px] font-bold text-marca truncate">{m.nome}</span>
          {pill}
        </span>
        {m.valore && !spento
          ? <span className="flex items-baseline gap-2 min-w-0 w-full"><span className="cc-num text-[28px] text-ink shrink-0">{m.valore}</span><span className="text-[11.5px] text-stone-500 truncate">{m.sotto}</span></span>
          : <span className="text-[11.5px] leading-snug text-stone-500">{sotto}</span>}
        <span className={`flex-1 min-h-0 w-full flex flex-col overflow-hidden justify-start pt-0.5`}>{children}</span>
        {badge}
      </button>
    )
  }
  return (
    <button onClick={onClick} aria-label={aria} className={`${cls} flex items-center gap-3 px-3.5 py-2`}>
      <span className="cc-ic w-10 h-10"><Icona size={20} strokeWidth={1.9} aria-hidden /></span>
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="flex items-center gap-2"><span className="text-[13.5px] font-bold text-marca truncate">{m.nome}</span>{pill}</span>
        <span className="flex items-baseline gap-2 min-w-0">
          {m.valore && !spento && <span className="cc-num text-[23px] text-ink shrink-0">{m.valore}</span>}
          <span className="text-[11.5px] text-stone-500 truncate">{stato ? `${stato} · ${sotto}` : sotto}</span>
        </span>
        {children && !spento && <span className="mt-1 block">{children}</span>}
      </span>
      {badge}
    </button>
  )
}

type TonoRiga = 'c' | 'a' | 'ok' | 'n'
const PUNTO: Record<TonoRiga, string> = { c: 'bg-[#ef5a2a]', a: 'bg-ambra', ok: 'bg-[#2f9e62]', n: 'bg-stone-300' }
function Righe({ righe, mini }: { righe: { tono: TonoRiga; testo: string; valore: string }[]; mini?: boolean }) {
  return (
    <span className={`block w-full ${mini ? 'cc-righe-mini' : ''}`}>
      {righe.map((r, i) => (
        <span key={i} className={`flex items-center leading-tight ${mini ? 'gap-1.5 py-[1px] text-[10px]' : 'cc-riga gap-2 py-[5px] text-[11.8px]'}`}>
          <i className={`${mini ? 'w-[5px] h-[5px]' : 'w-[7px] h-[7px]'} rounded-full shrink-0 ${PUNTO[r.tono]}`} aria-hidden />
          <b className={`${mini ? 'font-semibold' : 'font-bold'} text-ink truncate`}>{r.testo}</b>
          {r.valore && <span className="ml-auto shrink-0 text-stone-500">{r.valore}</span>}
        </span>
      ))}
    </span>
  )
}

function Barre({ valori, etichette, oggi, compatte }: { valori: number[]; etichette?: string[]; oggi?: number; compatte?: boolean }) {
  const max = Math.max(...valori, 1e-9)
  return (
    <span className={`flex items-end gap-1 w-full ${compatte ? 'h-3.5' : 'h-full min-h-10 max-h-28'}`}>
      {valori.map((v, i) => (
        <span key={i} className="flex-1 h-full flex flex-col items-center justify-end gap-0.5">
          <u className={`block w-full rounded-t-[4px] rounded-b-[2px] no-underline ${v === 0 ? 'bg-stone-200' : i === oggi ? 'bg-ambra' : 'bg-notte-600'}`}
            style={{ height: `${Math.max(v === 0 ? 12 : 18, (v / max) * 100)}%` }} />
          {etichette && <small className="text-[9.5px] font-bold text-stone-500">{etichette[i]}</small>}
        </span>
      ))}
    </span>
  )
}

function Progresso({ v, ambra }: { v: number; ambra?: boolean }) {
  return (
    <span className="block h-1.5 w-full rounded-full overflow-hidden bg-stone-200">
      <span className={`block h-full rounded-full ${ambra ? 'bg-ambra' : 'bg-notte-600'}`} style={{ width: `${Math.round(Math.min(Math.max(v, 0), 1) * 100)}%` }} />
    </span>
  )
}

/* ---------- Telefono ---------- */

/** Riquadro del telefono: icona e numero, nome intero, una riga di dettaglio come su PC. */
function Mini({ m, largo, onClick, children }: { m: Modulo; largo?: boolean; onClick: () => void; children?: ReactNode }) {
  const Icona = ICONE[m.id]
  const n = m.notifiche.length
  const urgente = m.notifiche.some((x) => x.tono === 'critico' || x.tono === 'attenzione')
  const spento = m.stato !== 'attivo'
  const stato = m.stato === 'in_arrivo' ? 'in arrivo' : m.stato === 'spento' ? 'non attivo' : ''
  const nome = NOME_BREVE[m.id] ?? m.nome
  const valore = !spento && m.valore ? m.valore : ''
  const sotto = largo ? m.sotto : SOTTO_BREVE[m.id] ?? (m.id === 'impostazioni' ? (n ? 'copia da fare' : 'copia fatta') : m.sotto)
  return (
    <button onClick={onClick}
      aria-label={`${m.nome}${valore ? `: ${valore} ${m.sotto}` : ''}${n ? `, ${n} notifiche` : ''}${stato ? `, ${stato}` : ''}`}
      className={`cc-tile cc-mini min-w-0 min-h-0 overflow-hidden text-left flex flex-col gap-0.5 px-1.5 min-[385px]:px-2 pt-1.5 pb-1.5 ${largo ? 'col-span-2' : ''} ${spento ? 'spento' : ''} ${urgente ? 'vivo' : ''}`}>
      <span className="relative shrink-0 flex items-center gap-1.5 min-w-0">
        <span className="cc-ic w-6 h-6 !rounded-lg"><Icona size={14} strokeWidth={2} aria-hidden /></span>
        {valore && <span className={`cc-num text-ink truncate ${valore.length > 4 && !largo ? 'text-[14px]' : 'text-[17px]'}`} style={{ fontWeight: 400 }}>{valore}</span>}
        {n > 0 && <span className={`cc-badge mini ${urgente ? 'u' : ''}`}>{n}</span>}
      </span>
      <span className="shrink-0 text-[10px] min-[385px]:text-[10.5px] font-extrabold text-marca truncate leading-tight tracking-[-0.01em]">
        {nome}{largo && !spento && <span className="font-semibold text-stone-500"> · {m.sotto}</span>}
      </span>
      <span className="cc-mini-dett mt-auto min-w-0 min-h-0 overflow-hidden flex flex-col gap-0.5">
        {!spento && children}
        {!(largo && children) && <span className="text-[9.5px] text-stone-500 truncate leading-tight">{stato || sotto}</span>}
      </span>
    </button>
  )
}

/** Pannello compatto del telefono: 4 numeri, le 2 notifiche più urgenti e "Vedi tutte". */
function HubMini({ feed, today, onNotifica, onTutte, onPrenotazione }: { feed: Notifica[]; today: string; onNotifica: (n: Notifica) => void; onTutte: () => void; onPrenotazione: (b: Booking) => void }) {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const [scheda, setScheda] = useState<'notifiche' | 'prenotazioni'>('notifiche')
  const units = struttura.units
  const d = useMemo(() => {
    const { da, a } = intervallo({ vista: 'mese', ref: today })
    const domani = addDays(today, 1)
    const aperti = bookings.filter((b) => (b.prezzo ?? 0) > (b.incassato ?? 0))
    return {
      mese: statistiche(bookings, units, da, a),
      occ: statistiche(bookings, units, today, domani).occupazione,
      presenti: new Set(bookings.filter((b) => b.checkIn <= today && today < b.checkOut).map((b) => b.unitId)).size,
      arrivi: bookings.filter((b) => b.checkIn === today).length,
      partenze: bookings.filter((b) => b.checkOut === today).length,
      arriviDomani: bookings.filter((b) => b.checkIn === domani).length,
      saldi: aperti.reduce((s, b) => s + (b.prezzo ?? 0) - (b.incassato ?? 0), 0),
      aperti: aperti.length,
    }
  }, [bookings, units, today])
  const nUrgenti = urgenti(feed)
  const meseLungo = fromISO(today).toLocaleDateString('it-IT', { month: 'long' })
  const giorno = fromISO(today).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <section aria-label="Situazione di oggi" className="cc-hub cc-hubmini shrink-0 !rounded-[20px] px-2.5 pt-2.5 pb-2">
      <header className="flex items-center gap-2 mb-2 px-0.5">
        <h1 className="text-base leading-tight text-white">Centro di controllo</h1>
        <span className="cc-tenue text-[11px] truncate">{giorno}</span>
        <span className={`cc-chip ml-auto shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full ${nUrgenti === 0 ? 'ok' : ''}`}>
          {nUrgenti > 0 ? `${nUrgenti} da fare` : 'Tutto in regola'}
        </span>
      </header>
      <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-1.5">
        <KpiMini e="Camere oggi" vai="Camere" to="/camere">
          <span className="flex items-center gap-1.5"><AnelloMini v={d.occ} /><span className="cc-num text-[21px] text-white">{d.presenti}<em className="not-italic text-[13px]">/{units.length}</em></span></span>
          <span className="cc-tenue text-[10px]">arrivi {d.arrivi} · partenze {d.partenze}</span>
        </KpiMini>
        <KpiMini e={`Mese di ${meseLungo}`} vai="Finanza" to="/finanza">
          <span className="flex justify-between text-[10.5px]"><span className="cc-tenue">Fatturato</span><b className="text-white font-bold">{euro(d.mese.fatturato)}</b></span>
          <span className="flex justify-between text-[10.5px]"><span className="cc-tenue">Incassato</span><b className="text-white font-bold">{euro(d.mese.incassato)}</b></span>
          <span className="flex justify-between text-[10.5px]"><span className="cc-tenue">Da incassare</span><b className="text-[#f3c27a] font-bold">{euro(Math.max(d.mese.fatturato - d.mese.incassato, 0))}</b></span>
        </KpiMini>
      </div>
      <div className="mt-2 flex items-center gap-1 rounded-full bg-white/[.06] p-0.5" role="tablist" aria-label="Elenco da mostrare">
        {(['notifiche', 'prenotazioni'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={scheda === k} onClick={() => setScheda(k)}
            className={`flex-1 h-7 rounded-full text-[11.5px] font-bold ${scheda === k ? 'bg-white/[.14] text-white' : 'cc-tenue'}`}>
            {k === 'notifiche' ? `Notifiche · ${feed.length}` : 'Ultime prenotazioni'}
          </button>
        ))}
      </div>
      {scheda === 'prenotazioni' ? (
        <div className="mt-1.5">
          <LogPrenotazioni bookings={bookings} units={units} n={2} scuro compatto onApri={onPrenotazione} />
        </div>
      ) : (<>
      <ul className="mt-1.5 space-y-1.5">
        {feed.length === 0 && <li className="cc-tenue text-sm px-1">Nessuna notifica: tutto in regola.</li>}
        {feed.slice(0, 2).map((x, i) => (
          <li key={x.id} className={i === 1 ? '[@media(max-height:700px)]:hidden' : ''}>
            <button onClick={() => onNotifica(x)} className={`cc-card ${x.tono === 'critico' ? 'urg' : ''} w-full text-left rounded-xl pl-2.5 pr-2 py-1.5 grid grid-cols-[auto_1fr_auto] gap-x-2 items-center`}>
              <span className={`row-span-2 w-2 h-2 rounded-full ${TONO_PUNTO[x.tono]}`} aria-hidden />
              <span className="font-bold text-[12.5px] text-[#f4f6fa] truncate">{x.titolo}</span>
              <span className="row-span-2 cc-azione text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">{x.azione ?? 'Apri'}</span>
              <span className="cc-tenue text-[10.5px] truncate">{x.testo}<span className="sr-only">. {TONO_NOME[x.tono]}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {feed.length > 2 && (
        <button onClick={onTutte} className="w-full mt-0.5 px-1 min-h-7 flex items-center justify-between text-[11.5px] font-bold text-[#cfd8e6]">
          Tutte le notifiche <span className="text-[#f3c27a]">{feed.length} · Vedi tutte</span>
        </button>
      )}
      </>)}
    </section>
  )
}

function KpiMini({ e, x, vai, to, children }: { e: string; x?: string; vai: string; to: string; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate(to)} aria-label={`${e}: apri ${vai}`} className="cc-kpi text-left min-w-0 px-2.5 py-1.5 flex flex-col gap-0.5 rounded-xl active:brightness-125">
      <span className="cc-tenue text-[9.5px] font-bold truncate">{e}</span>
      {children}
      {x && <span className="cc-tenue text-[9.5px] truncate [@media(max-height:700px)]:hidden">{x}</span>}
      <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#f3c27a]">{vai} <ArrowRight size={11} aria-hidden /></span>
    </button>
  )
}

function AnelloMini({ v }: { v: number }) {
  const r = 13, c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 34 34" className="w-7 h-7 shrink-0" role="img" aria-label={`Occupazione ${percento(v)}`}>
      <circle cx="17" cy="17" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
      <circle cx="17" cy="17" r={r} fill="none" stroke="#e9a23b" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${c * Math.min(v, 1)} ${c}`} transform="rotate(-90 17 17)" />
    </svg>
  )
}

/* ---------- Pannello centrale ---------- */

const TONO_PUNTO: Record<Notifica['tono'], string> = {
  critico: 'bg-[#ef5a2a] shadow-[0_0_10px_2px_rgba(239,90,42,0.55)]',
  attenzione: 'bg-ambra shadow-[0_0_10px_2px_rgba(233,162,59,0.55)]',
  info: 'bg-[#6f9bd6]',
  ok: 'bg-[#2f9e62]',
}
const TONO_NOME: Record<Notifica['tono'], string> = { critico: 'Urgente', attenzione: 'Da fare', info: 'Informazione', ok: 'In regola' }

function Hub({ moduli, feed, today, onNotifica, onPrenotazione }: { moduli: Modulo[]; feed: Notifica[]; today: string; onNotifica: (n: Notifica) => void; onPrenotazione: (b: Booking) => void }) {
  const { struttura } = useStruttura()
  const { bookings } = useBookings()
  const units = struttura.units
  const nomeModulo = (id: IdModulo) => moduli.find((m) => m.id === id)?.nome ?? ''

  const d = useMemo(() => {
    const giorni = Array.from({ length: 14 }, (_, i) => addDays(today, i - 6))
    const occ = giorni.map((g) => statistiche(bookings, units, g, addDays(g, 1)).occupazione)
    const { da, a } = intervallo({ vista: 'mese', ref: today })
    const giorniMese: string[] = []
    for (let g = da; g < a; g = addDays(g, 1)) giorniMese.push(g)
    let cumulato = 0
    const fatt = giorniMese.map((g) => (cumulato += statistiche(bookings, units, g, addDays(g, 1)).fatturato))
    const mese = statistiche(bookings, units, da, a)
    const presenti = new Set(bookings.filter((b) => b.checkIn <= today && today < b.checkOut).map((b) => b.unitId)).size
    const aperti = bookings.filter((b) => (b.prezzo ?? 0) > (b.incassato ?? 0))
    const saldi = aperti.reduce((s, b) => s + (b.prezzo ?? 0) - (b.incassato ?? 0), 0)
    const preso = aperti.reduce((s, b) => s + (b.incassato ?? 0), 0)
    const domani = addDays(today, 1)
    return {
      fatt, mese, presenti, saldi, preso, aperti: aperti.length,
      residuo: Math.max(mese.fatturato - mese.incassato, 0),
      precedenti: (() => { const p = statistiche(bookings, units, addDays(da, -730), da); return Math.max(p.fatturato - p.incassato, 0) })(),
      media: occ.reduce((s, x) => s + x, 0) / occ.length,
      oggiOcc: statistiche(bookings, units, today, domani).occupazione,
      arrivi: bookings.filter((b) => b.checkIn === today).length,
      partenze: bookings.filter((b) => b.checkOut === today).length,
      arriviDomani: bookings.filter((b) => b.checkIn === domani).length,
      partenzeDomani: bookings.filter((b) => b.checkOut === domani).length,
    }
  }, [bookings, units, today])

  const nUrgenti = urgenti(feed)
  const giorno = fromISO(today).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  const data = giorno.charAt(0).toUpperCase() + giorno.slice(1)
  const nomeMese = fromISO(today).toLocaleDateString('it-IT', { month: 'long' })

  return (
    <section aria-label="Situazione di oggi" className="cc-hub h-full flex flex-col">
      <header className="shrink-0 px-4 sm:px-6 pt-3.5 sm:pt-4 pb-2.5 flex items-center gap-3.5">
        <span className="relative w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#f3c27a] bg-[radial-gradient(circle_at_35%_30%,#2f5487,#132643)] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_0_26px_rgba(233,162,59,0.4)]">
          <Bot size={21} aria-hidden />
          <span className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full bg-ambra battito" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl leading-tight text-white">Centro di controllo</h1>
          <p className="cc-tenue text-xs truncate">{data} · agente in preparazione</p>
        </div>
        <span className={`cc-chip ml-auto shrink-0 text-xs font-extrabold px-3 py-1.5 rounded-full ${nUrgenti === 0 ? 'ok' : ''}`}>
          {nUrgenti > 0 ? `${nUrgenti} da fare` : 'Tutto in regola'}
        </span>
      </header>

      <div className="shrink-0 mx-3 sm:mx-5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-3">
        <Kpi etichetta="Camere oggi" vai="Camere" to="/camere">
          <span className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4">
            <Anello v={d.oggiOcc} />
            <span className="min-w-0">
              <span className="block cc-num text-[34px] text-white">{d.presenti}<em className="not-italic text-lg font-light">/{units.length}</em></span>
              <span className="block cc-tenue text-[11px] leading-tight">camere occupate stanotte<br />media 14 giorni {percento(d.media)}</span>
            </span>
            <span className="text-right border-l border-white/10 pl-4">
              <span className="block cc-tenue text-[11px] font-semibold">Arrivi · partenze</span>
              <span className="block cc-num text-[34px] text-white">{d.arrivi} · {d.partenze}</span>
              <span className="block cc-tenue text-[11px]">domani {d.arriviDomani} · {d.partenzeDomani}</span>
            </span>
          </span>
        </Kpi>
        <Kpi etichetta={`Mese di ${nomeMese}`} vai="Finanza" to="/finanza">
          <span className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] gap-x-5 items-center">
            <span className="flex flex-col">
              <Riga e="Fatturato del mese" v={euro(d.mese.fatturato)} />
              <Riga e="Già incassato" v={euro(d.mese.incassato)} />
              <Riga e="Ancora da incassare" v={euro(d.residuo)} ambra={d.residuo > 0} ultima />
              {d.precedenti > 0 && <span className="cc-tenue text-[11px] pt-1">più {euro(d.precedenti)} da mesi precedenti</span>}
            </span>
            <span className="hidden sm:block min-w-0">
              <Area valori={d.fatt} formato={euro} />
              <span className="flex gap-1 h-1.5 rounded-full overflow-hidden mt-2" aria-hidden>
                <i className="bg-[#6f9bd6]" style={{ flex: d.mese.incassato || 0.0001 }} />
                <i className="bg-[linear-gradient(90deg,#e9a23b,#f3c27a)]" style={{ flex: d.residuo || 0.0001 }} />
              </span>
              <span className="flex justify-between cc-tenue text-[10.5px] mt-1"><span>incassato</span><span>da incassare</span></span>
            </span>
          </span>
        </Kpi>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4 px-3 sm:px-5 pt-3 pb-3 sm:pb-4">
      <div className="min-h-0 flex flex-col">
        <h2 className="shrink-0 px-1 pb-2 font-sans text-[13px] font-extrabold text-white">
          Notifiche <span className="cc-tenue font-semibold text-xs ml-1.5">{feed.length} in tutto, dalla più urgente</span>
        </h2>
        <ul className="flex-1 min-h-0 overflow-y-auto grid gap-2 content-start pr-0.5 grid-cols-1">
          {feed.length === 0 && <li className="cc-tenue text-sm px-1">Nessuna notifica: tutto in regola.</li>}
          {feed.map((x) => (
            <li key={x.id} className="min-w-0">
              <button onClick={() => onNotifica(x)} className={`cc-card ${x.tono === 'critico' ? 'urg' : ''} w-full h-full text-left rounded-2xl pl-3.5 pr-3 py-2.5 grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-0.5 items-center`}>
                <span className={`row-span-2 self-start mt-1.5 w-2.5 h-2.5 rounded-full ${TONO_PUNTO[x.tono]}`} aria-hidden />
                <span className="font-bold text-[13.5px] text-[#f4f6fa] truncate">{x.titolo}</span>
                <span className="cc-tenue text-[11px] font-bold text-right">{nomeModulo(x.modulo)}</span>
                <span className="cc-tenue text-[11.8px] truncate">{x.testo}<span className="sr-only">. {TONO_NOME[x.tono]}</span></span>
                <span className="cc-azione justify-self-end text-[11.5px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">{x.azione ?? 'Apri'}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-h-0 flex flex-col">
        <h2 className="shrink-0 px-1 pb-2 font-sans text-[13px] font-extrabold text-white">
          Ultime prenotazioni <span className="cc-tenue font-semibold text-xs ml-1.5">dalla più recente</span>
        </h2>
        <div className="flex-1 min-h-0">
          <LogPrenotazioni bookings={bookings} units={units} n={6} scuro compatto onApri={onPrenotazione} />
        </div>
      </div>
      </div>
    </section>
  )
}

function Riga({ e, v, ambra, ultima }: { e: string; v: string; ambra?: boolean; ultima?: boolean }) {
  return (
    <span className={`flex items-baseline justify-between gap-3 py-1 ${ultima ? '' : 'border-b border-white/10'}`}>
      <span className="cc-tenue text-[12px] font-semibold">{e}</span>
      <span className={`cc-num text-[22px] ${ambra ? 'text-[#f3c27a]' : 'text-white'}`}>{v}</span>
    </span>
  )
}

/** Riquadro del pannello: è anche l'unico accesso al modulo che lo riguarda. */
function Kpi({ etichetta, vai, to, children }: { etichetta: string; vai: string; to: string; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate(to)} aria-label={`${etichetta}: apri ${vai}`}
      className="cc-kpi group text-left min-w-0 px-4 py-3 flex flex-col gap-1.5 rounded-2xl hover:brightness-125 transition">
      <span className="flex items-center gap-2 w-full">
        <span className="cc-tenue text-[11.5px] font-semibold truncate">{etichetta}</span>
        <span className="ml-auto shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-[#f3c27a] opacity-70 group-hover:opacity-100">
          {vai} <ArrowRight size={13} aria-hidden />
        </span>
      </span>
      {children}
    </button>
  )
}

function Anello({ v }: { v: number }) {
  const r = 30, c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 76 76" className="w-11 h-11 sm:w-[76px] sm:h-[76px] shrink-0" role="img" aria-label={`Occupazione ${percento(v)}`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="7" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="#e9a23b" strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${c * Math.min(v, 1)} ${c}`} transform="rotate(-90 38 38)" style={{ filter: 'drop-shadow(0 0 5px rgba(233,162,59,0.7))' }} />
      <text x="38" y="44" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="300">{percento(v)}</text>
    </svg>
  )
}

/** Area di una sola serie con sfumatura ambra e valore al passaggio del mouse. */
function Area({ valori, formato }: { valori: number[]; formato: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 100, H = 30
  const top = Math.max(...valori, 1e-9)
  const px = (i: number) => (valori.length < 2 ? 0 : (i / (valori.length - 1)) * W)
  const py = (v: number) => H - 2 - (v / top) * (H - 6)
  const linea = valori.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(2)} ${py(v).toFixed(2)}`).join(' ')
  return (
    <span className="relative block h-8 my-1" onMouseLeave={() => setHover(null)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setHover(Math.max(0, Math.min(valori.length - 1, Math.round(((e.clientX - r.left) / r.width) * (valori.length - 1)))))
      }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="cc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e9a23b" stopOpacity="0.5" />
            <stop offset="1" stopColor="#e9a23b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${linea} L${W} ${H} L0 ${H}Z`} fill="url(#cc-area)" />
        <path d={linea} fill="none" stroke="#f3c27a" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {hover != null && <line x1={px(hover)} x2={px(hover)} y1="0" y2={H} stroke="#fff" strokeOpacity="0.5" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      {hover != null && (
        <span className="absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 rounded-md bg-white text-[#13233c] text-[10.5px] font-bold whitespace-nowrap pointer-events-none" style={{ left: `${px(hover)}%` }}>
          {hover + 1} · {formato(valori[hover])}
        </span>
      )}
    </span>
  )
}
