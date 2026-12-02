// Client SOAP minimale per il servizio web Alloggiati Web della Polizia di
// Stato (manuale WS_ALLOGGIATI rev. 01 del 24/01/2022). Usa SOAP 1.1 con
// SOAPAction "AlloggiatiService/<Metodo>", come nelle pagine di aiuto del
// servizio. Niente dipendenze: gira sia in Deno (Edge Functions) sia in Node.

export const ENDPOINT = 'https://alloggiatiweb.poliziadistato.it/service/service.asmx'
export const NS = 'AlloggiatiService'

export type Metodo = 'GenerateToken' | 'Authentication_Test' | 'Test' | 'Send' | 'Ricevuta' | 'Tabella'

export type TipoTabella = 'Luoghi' | 'Tipi_Documento' | 'Tipi_Alloggiato' | 'TipoErrore' | 'ListaAppartamenti'

/** Parametro: testo semplice oppure lista di stringhe (ElencoSchedine). */
export type Param = string | string[]

export function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function xmlUnescape(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
}

/** Busta SOAP 1.1 per un metodo, con i parametri nell'ordine dato. */
export function busta(metodo: Metodo, params: [string, Param][]): string {
  const body = params
    .map(([name, v]) =>
      Array.isArray(v)
        ? `<${name}>${v.map((s) => `<string>${xmlEscape(s)}</string>`).join('')}</${name}>`
        : `<${name}>${xmlEscape(v)}</${name}>`,
    )
    .join('')
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
    'xmlns:xsd="http://www.w3.org/2001/XMLSchema" ' +
    'xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">' +
    `<soap:Body><${metodo} xmlns="${NS}">${body}</${metodo}></soap:Body>` +
    '</soap:Envelope>'
  )
}

/** Tutti i contenuti testuali di un elemento (ignora prefissi di namespace). */
export function valori(xml: string, tag: string): string[] {
  const re = new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${tag}>|<(?:\\w+:)?${tag}(?:\\s[^>]*)?/>`, 'g')
  const out: string[] = []
  for (const m of xml.matchAll(re)) out.push(xmlUnescape(m[1] ?? ''))
  return out
}

export function valore(xml: string, tag: string): string | undefined {
  return valori(xml, tag)[0]
}

export interface Esito {
  esito: boolean
  erroreCod?: string
  erroreDes?: string
  erroreDettaglio?: string
}

function esitoDa(xml: string): Esito {
  return {
    esito: valore(xml, 'esito') === 'true',
    erroreCod: valore(xml, 'ErroreCod') || undefined,
    erroreDes: valore(xml, 'ErroreDes') || undefined,
    erroreDettaglio: valore(xml, 'ErroreDettaglio') || undefined,
  }
}

/** Esito generale contenuto in <MetodoResult>. */
export function esitoMetodo(xml: string, metodo: Metodo): Esito {
  return esitoDa(valore(xml, `${metodo}Result`) ?? '')
}

export interface EsitoSchedine {
  generale: Esito
  schedineValide: number
  /** Un esito per riga, nello stesso ordine delle schedine inviate. */
  dettaglio: Esito[]
}

export function parseEsitoSchedine(xml: string, metodo: 'Test' | 'Send'): EsitoSchedine {
  const result = valore(xml, 'result') ?? ''
  const dettaglio = valori(result, 'EsitoOperazioneServizio').map(esitoDa)
  return {
    generale: esitoMetodo(xml, metodo),
    schedineValide: Number(valore(result, 'SchedineValide') ?? 0),
    dettaglio,
  }
}

export class AlloggiatiError extends Error {
  readonly esito?: Esito
  constructor(message: string, esito?: Esito) {
    super(message)
    this.esito = esito
  }
}

function descrivi(e: Esito): string {
  return [e.erroreCod, e.erroreDes, e.erroreDettaglio].filter(Boolean).join(' · ') || 'errore sconosciuto'
}

/** Chiamata HTTP al servizio. `fetchImpl` permette di sostituirla nei test. */
export async function chiama(
  metodo: Metodo,
  params: [string, Param][],
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `"${NS}/${metodo}"`,
    },
    body: busta(metodo, params),
  })
  const text = await res.text()
  if (!res.ok) {
    const fault = valore(text, 'faultstring')
    throw new AlloggiatiError(`Alloggiati Web ha risposto ${res.status}${fault ? `: ${fault}` : ''}`)
  }
  return text
}

export interface Sessione {
  utente: string
  token: string
  scade?: string
}

export async function generaToken(
  utente: string,
  password: string,
  wskey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Sessione> {
  const xml = await chiama('GenerateToken', [['Utente', utente], ['Password', password], ['WsKey', wskey]], fetchImpl)
  const token = valore(xml, 'token')
  if (!token) {
    const e = esitoDa(valore(xml, 'result') ?? xml)
    throw new AlloggiatiError(`Accesso ad Alloggiati Web non riuscito: ${descrivi(e)}`, e)
  }
  return { utente, token, scade: valore(xml, 'expires') }
}

export async function testAutenticazione(s: Sessione, fetchImpl: typeof fetch = fetch): Promise<Esito> {
  const xml = await chiama('Authentication_Test', [['Utente', s.utente], ['token', s.token]], fetchImpl)
  return esitoMetodo(xml, 'Authentication_Test')
}

/** Test (verifica senza acquisire) o Send (acquisisce le sole schedine corrette). */
export async function inviaSchedine(
  s: Sessione,
  schedine: string[],
  metodo: 'Test' | 'Send',
  fetchImpl: typeof fetch = fetch,
): Promise<EsitoSchedine> {
  const xml = await chiama(metodo, [['Utente', s.utente], ['token', s.token], ['ElencoSchedine', schedine]], fetchImpl)
  const r = parseEsitoSchedine(xml, metodo)
  if (!r.generale.esito) {
    throw new AlloggiatiError(`Invio non eseguito: ${descrivi(r.generale)}`, r.generale)
  }
  return r
}

/** Ricevuta PDF di un giorno (ultimi 30 giorni, escluso oggi). Restituisce il PDF in base64. */
export async function ricevuta(s: Sessione, dataISO: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const xml = await chiama('Ricevuta', [['Utente', s.utente], ['token', s.token], ['Data', `${dataISO}T00:00:00`]], fetchImpl)
  const e = esitoMetodo(xml, 'Ricevuta')
  const pdf = valore(xml, 'PDF')?.replace(/\s+/g, '')
  if (!e.esito || !pdf) throw new AlloggiatiError(`Ricevuta non disponibile: ${descrivi(e)}`, e)
  return pdf
}

/** Una tabella ufficiale in formato CSV (separatore ";"). */
export async function tabella(s: Sessione, tipo: TipoTabella, fetchImpl: typeof fetch = fetch): Promise<string> {
  const xml = await chiama('Tabella', [['Utente', s.utente], ['token', s.token], ['tipo', tipo]], fetchImpl)
  const e = esitoMetodo(xml, 'Tabella')
  const csv = valore(xml, 'CSV')
  if (!e.esito || csv === undefined) throw new AlloggiatiError(`Tabella ${tipo} non disponibile: ${descrivi(e)}`, e)
  return csv
}
