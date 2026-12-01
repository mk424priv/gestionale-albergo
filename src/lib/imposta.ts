import type { Booking } from '../types'
import { addDays } from './dates'

/**
 * Imposta di soggiorno. Ogni Comune decide tariffa, numero massimo di notti
 * tassate ed esenzioni con un proprio regolamento: qui sono impostazioni.
 */
export interface ConfigImposta {
  attiva: boolean
  /** Euro per persona e per notte. */
  tariffa: number
  /** Notti consecutive tassate per soggiorno (dopo non si paga). 0 = nessun limite. */
  maxNotti: number
  /** Esenti i minori che non hanno ancora compiuto questi anni. 0 = nessuna esenzione. */
  etaEsenzione: number
}

export const IMPOSTA_PREDEFINITA: ConfigImposta = { attiva: false, tariffa: 0, maxNotti: 0, etaEsenzione: 0 }

export interface RigaImposta {
  booking: Booking
  /** Notti del soggiorno che cadono nel periodo e sono tassate. */
  notti: number
  persone: number
  esenti: number
  importo: number
  /** Vero se gli ospiti non sono registrati: si conta una persona e il dato è da completare. */
  stimata: boolean
}

function anni(nascita: string, al: string): number {
  const [ny, nm, nd] = nascita.split('-').map(Number)
  const [ay, am, ad] = al.split('-').map(Number)
  return ay - ny - (am < nm || (am === nm && ad < nd) ? 1 : 0)
}

/** Imposta dovuta per le notti comprese tra da (incluso) e a (escluso). */
export function calcolaImposta(bookings: Booking[], cfg: ConfigImposta, da: string, a: string): { righe: RigaImposta[]; totale: number; notti: number } {
  const righe: RigaImposta[] = []
  for (const b of bookings) {
    // Le opzioni non sono soggiorni certi: non generano imposta.
    if (b.status === 'opzione') continue
    let notti = 0
    let i = 0
    for (let g = b.checkIn; g < b.checkOut; g = addDays(g, 1), i++) {
      if (cfg.maxNotti > 0 && i >= cfg.maxNotti) break
      if (g >= da && g < a) notti++
    }
    if (notti === 0) continue
    const ospiti = b.ospiti ?? []
    const stimata = ospiti.length === 0
    const persone = stimata ? 1 : ospiti.length
    const esenti = stimata || cfg.etaEsenzione <= 0 ? 0
      : ospiti.filter((o) => o.dataNascita && anni(o.dataNascita, b.checkIn) < cfg.etaEsenzione).length
    const importo = Math.round((persone - esenti) * notti * cfg.tariffa * 100) / 100
    righe.push({ booking: b, notti, persone, esenti, importo, stimata })
  }
  righe.sort((x, y) => x.booking.checkIn.localeCompare(y.booking.checkIn))
  const totale = Math.round(righe.reduce((s, r) => s + r.importo, 0) * 100) / 100
  return { righe, totale, notti: righe.reduce((s, r) => s + (r.persone - r.esenti) * r.notti, 0) }
}

/** Riepilogo in CSV (separatore punto e virgola, come vuole Excel in italiano). */
export function csvImposta(righe: RigaImposta[], cfg: ConfigImposta): string {
  const testa = ['Ospite', 'Arrivo', 'Partenza', 'Notti tassate', 'Persone', 'Esenti', 'Tariffa', 'Importo', 'Nota']
  const cella = (v: string | number) => {
    const s = String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const num = (n: number) => n.toFixed(2).replace('.', ',')
  const corpo = righe.map((r) => [r.booking.guestName, r.booking.checkIn, r.booking.checkOut, r.notti, r.persone, r.esenti, num(cfg.tariffa), num(r.importo), r.stimata ? 'Ospiti da registrare' : ''].map(cella).join(';'))
  return [testa.join(';'), ...corpo].join('\n')
}
