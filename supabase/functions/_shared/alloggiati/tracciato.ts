// Generazione del file .txt da caricare a mano sul portale Alloggiati Web
// (funzione "Invio file"). Formato del manuale ufficiale per le strutture
// alberghiere: una riga per alloggiato, 168 caratteri a lunghezza fissa,
// righe separate da CR+LF, al massimo 1000 righe per file.
//
// Campo                       Lunghezza
// Tipo alloggiato                    2
// Data di arrivo (gg/mm/aaaa)       10
// Giorni di permanenza               2
// Cognome                           50
// Nome                              30
// Sesso (1 = M, 2 = F)               1
// Data di nascita (gg/mm/aaaa)      10
// Comune di nascita (codice)         9   vuoto se nato all'estero
// Provincia di nascita (sigla)       2   vuoto se nato all'estero
// Stato di nascita (codice)          9
// Cittadinanza (codice)              9
// Tipo documento (codice)            5   vuoto per familiari e membri gruppo
// Numero documento                  20   vuoto per familiari e membri gruppo
// Luogo rilascio documento           9   vuoto per familiari e membri gruppo
//                                  ---
//                                  168

import {
  CODICE_ITALIA,
  TIPO_ALLOGGIATO,
  richiedeDocumento,
  type Ospite,
} from './types.ts'

export const LUNGHEZZA_RIGA = 168
export const MAX_RIGHE = 1000
/** Il portale accetta al massimo 30 giorni di permanenza per schedina. */
export const MAX_GIORNI = 30

export interface SchedinaInput {
  ospite: Ospite
  dataArrivo: string // 'YYYY-MM-DD'
  giorni: number
}

export class TracciatoError extends Error {
  readonly ospiteId?: string
  constructor(message: string, ospiteId?: string) {
    super(message)
    this.ospiteId = ospiteId
  }
}

/** Testo a lunghezza fissa: senza ritorni a capo, troncato o riempito di spazi. */
function campo(value: string | undefined, len: number): string {
  const v = (value ?? '').replace(/[\r\n\t]+/g, ' ').trim()
  return v.slice(0, len).padEnd(len, ' ')
}

function dataIt(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) throw new TracciatoError(`Data non valida: ${iso}`)
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** Controlla che l'ospite abbia tutti i dati obbligatori. Restituisce gli errori in italiano. */
export function validaOspite(o: Ospite): string[] {
  const err: string[] = []
  if (!o.cognome.trim()) err.push('Cognome mancante')
  if (!o.nome.trim()) err.push('Nome mancante')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.dataNascita)) err.push('Data di nascita mancante')
  if (!o.statoNascita) err.push('Stato di nascita mancante')
  if (o.statoNascita === CODICE_ITALIA) {
    if (!o.comuneNascita) err.push('Comune di nascita mancante')
    if (!o.provinciaNascita) err.push('Provincia di nascita mancante')
  }
  if (!o.cittadinanza) err.push('Cittadinanza mancante')
  if (richiedeDocumento(o.tipo)) {
    if (!o.documento?.tipo) err.push('Tipo di documento mancante')
    if (!o.documento?.numero.trim()) err.push('Numero di documento mancante')
    if (!o.documento?.luogoRilascio) err.push('Luogo di rilascio del documento mancante')
  }
  return err
}

/** Una riga del tracciato (168 caratteri, senza CR+LF). */
export function rigaSchedina({ ospite: o, dataArrivo, giorni }: SchedinaInput): string {
  const errori = validaOspite(o)
  if (errori.length) {
    throw new TracciatoError(`${o.cognome} ${o.nome}: ${errori.join(', ')}`, o.id)
  }
  if (!Number.isInteger(giorni) || giorni < 1 || giorni > MAX_GIORNI) {
    throw new TracciatoError(
      `${o.cognome} ${o.nome}: i giorni di permanenza devono essere tra 1 e ${MAX_GIORNI}`,
      o.id,
    )
  }

  const italiano = o.statoNascita === CODICE_ITALIA
  const doc = richiedeDocumento(o.tipo) ? o.documento : undefined

  const riga =
    campo(TIPO_ALLOGGIATO[o.tipo], 2) +
    campo(dataIt(dataArrivo), 10) +
    campo(String(giorni).padStart(2, '0'), 2) +
    campo(o.cognome, 50) +
    campo(o.nome, 30) +
    campo(o.sesso === 'M' ? '1' : '2', 1) +
    campo(dataIt(o.dataNascita), 10) +
    campo(italiano ? o.comuneNascita : '', 9) +
    campo(italiano ? o.provinciaNascita?.toUpperCase() : '', 2) +
    campo(o.statoNascita, 9) +
    campo(o.cittadinanza, 9) +
    campo(doc?.tipo, 5) +
    campo(doc?.numero, 20) +
    campo(doc?.luogoRilascio, 9)

  if (riga.length !== LUNGHEZZA_RIGA) {
    // Non dovrebbe mai succedere: ogni campo ha lunghezza fissa.
    throw new TracciatoError(`Riga di ${riga.length} caratteri invece di ${LUNGHEZZA_RIGA}`, o.id)
  }
  return riga
}

/**
 * Ordina le schedine come richiede il portale: ogni familiare o membro di
 * gruppo deve seguire il proprio capofamiglia o capogruppo. Qui ci si limita
 * a mettere, per ogni prenotazione, il capo davanti agli altri ospiti.
 */
export function ordinaPerCapo(ospiti: Ospite[]): Ospite[] {
  const capi = ospiti.filter((o) => o.tipo !== 'familiare' && o.tipo !== 'membro_gruppo')
  const altri = ospiti.filter((o) => o.tipo === 'familiare' || o.tipo === 'membro_gruppo')
  return [...capi, ...altri]
}

/** Contenuto completo del file: righe separate da CR+LF, nessun a capo finale. */
export function fileTracciato(schedine: SchedinaInput[]): string {
  if (schedine.length === 0) throw new TracciatoError('Nessuna schedina da inviare')
  if (schedine.length > MAX_RIGHE) {
    throw new TracciatoError(`Troppe schedine: il portale accetta al massimo ${MAX_RIGHE} righe per file`)
  }
  return schedine.map(rigaSchedina).join('\r\n')
}

/** Controlla la composizione degli ospiti di una stessa prenotazione. */
export function validaGruppo(ospiti: Ospite[]): string[] {
  const err: string[] = []
  const capiFam = ospiti.filter((o) => o.tipo === 'capo_famiglia').length
  const capiGr = ospiti.filter((o) => o.tipo === 'capo_gruppo').length
  const fam = ospiti.filter((o) => o.tipo === 'familiare').length
  const membri = ospiti.filter((o) => o.tipo === 'membro_gruppo').length
  if (fam > 0 && capiFam !== 1) err.push('I familiari richiedono un capofamiglia')
  if (membri > 0 && capiGr !== 1) err.push('I membri del gruppo richiedono un capogruppo')
  if (capiFam > 1) err.push('Più di un capofamiglia nella stessa prenotazione')
  if (capiGr > 1) err.push('Più di un capogruppo nella stessa prenotazione')
  return err
}
