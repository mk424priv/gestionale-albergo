// Tabelle ufficiali del portale Alloggiati Web: luoghi (Comuni italiani e
// Stati esteri) e tipi di documento. Si scaricano dal portale (sezione
// "Supporto tecnico" > "Tabelle") e si importano nelle Impostazioni.
// Con il server verranno scaricate in automatico dal servizio web.
//
// Il parser accetta file separati da ";" o "," con una riga di intestazione;
// riconosce le colonne dal nome (Codice, Descrizione, Provincia, Data fine
// validità), così regge piccole differenze tra le versioni dei file.

export interface Luogo {
  codice: string
  descrizione: string
  /** Sigla provincia per i Comuni; assente per gli Stati. */
  provincia?: string
  /** Comune o Stato non più esistente (utile per luoghi di nascita storici). */
  soppresso?: boolean
}

export interface TipoDocumento {
  codice: string
  descrizione: string
}

export interface Tabelle {
  comuni: Luogo[]
  stati: Luogo[]
  documenti: TipoDocumento[]
  aggiornateIl?: string
}

/** I codici degli Stati hanno 9 cifre e iniziano con 100. */
export function isCodiceStato(codice: string): boolean {
  return /^100\d{6}$/.test(codice)
}

function splitRiga(line: string, sep: string): string[] {
  // CSV semplice con eventuali virgolette.
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"'
        i++
      } else quoted = !quoted
    } else if (c === sep && !quoted) {
      out.push(cur)
      cur = ''
    } else cur += c
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

function parseCsv(text: string): { header: string[]; rows: string[][] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length === 0) return { header: [], rows: [] }
  const sep = (lines[0].match(/;/g)?.length ?? 0) >= (lines[0].match(/,/g)?.length ?? 0) ? ';' : ','
  const header = splitRiga(lines[0], sep).map((h) => h.toLowerCase())
  return { header, rows: lines.slice(1).map((l) => splitRiga(l, sep)) }
}

function col(header: string[], ...names: string[]): number {
  return header.findIndex((h) => names.some((n) => h.includes(n)))
}

/** Interpreta una data di fine validità (gg/mm/aaaa o aaaa-mm-gg). */
function scaduta(v: string | undefined, oggi: string): boolean {
  if (!v) return false
  let iso = v
  const it = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(v)
  if (it) iso = `${it[3]}-${it[2]}-${it[1]}`
  return /^\d{4}-\d{2}-\d{2}/.test(iso) && iso.slice(0, 10) < oggi
}

/** Comuni e Stati da un file di luoghi. Separa le due cose dal codice. */
export function parseLuoghi(text: string, oggi: string): { comuni: Luogo[]; stati: Luogo[] } {
  const { header, rows } = parseCsv(text)
  const iCod = col(header, 'codice')
  const iDes = col(header, 'descr', 'denomin', 'nome')
  const iProv = col(header, 'prov')
  const iFine = col(header, 'fine', 'scad')
  if (iCod < 0 || iDes < 0) {
    throw new Error('File non riconosciuto: servono le colonne Codice e Descrizione.')
  }
  const comuni: Luogo[] = []
  const stati: Luogo[] = []
  for (const r of rows) {
    const codice = r[iCod]
    const descrizione = r[iDes]
    if (!codice || !descrizione) continue
    const soppresso = scaduta(iFine >= 0 ? r[iFine] : undefined, oggi) || undefined
    if (isCodiceStato(codice)) {
      stati.push({ codice, descrizione, soppresso })
    } else {
      const provincia = iProv >= 0 ? r[iProv]?.toUpperCase() || undefined : undefined
      comuni.push({ codice, descrizione, provincia, soppresso })
    }
  }
  return { comuni, stati }
}

export function parseDocumenti(text: string): TipoDocumento[] {
  const { header, rows } = parseCsv(text)
  const iCod = col(header, 'codice')
  const iDes = col(header, 'descr')
  if (iCod < 0 || iDes < 0) {
    throw new Error('File non riconosciuto: servono le colonne Codice e Descrizione.')
  }
  return rows
    .filter((r) => r[iCod] && r[iDes])
    .map((r) => ({ codice: r[iCod], descrizione: r[iDes] }))
}

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Ricerca per nome: prima chi inizia con il testo, poi chi lo contiene; i soppressi in fondo. */
export function cercaLuoghi(luoghi: Luogo[], q: string, max = 12): Luogo[] {
  const n = norm(q.trim())
  if (n.length < 2) return []
  const starts: Luogo[] = []
  const contains: Luogo[] = []
  for (const l of luoghi) {
    const d = norm(l.descrizione)
    if (d.startsWith(n)) starts.push(l)
    else if (d.includes(n)) contains.push(l)
  }
  const byState = (a: Luogo, b: Luogo) => Number(!!a.soppresso) - Number(!!b.soppresso)
  return [...starts.sort(byState), ...contains.sort(byState)].slice(0, max)
}
