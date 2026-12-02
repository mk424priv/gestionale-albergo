// Funzione server per Alloggiati Web.
//
// POST /functions/v1/alloggiati  con  Authorization: Bearer <token utente>
// Corpo JSON: { azione, struttura_id, ... }
//
//   credenziali  { utente, password, wskey }  solo titolare: verifica e salva nel Vault
//   verifica                                  prova l'accesso al servizio
//   invia        { data, prova? }             invia le schedine degli arrivi del giorno
//                                             (prova = true usa "Test": controlla senza acquisire)
//   ricevuta     { data }                     scarica la ricevuta PDF e la archivia
//   tabelle                                   solo titolare: aggiorna Comuni, Stati e documenti
//
// Le credenziali non arrivano mai al telefono: stanno nel Vault e le legge
// solo questa funzione con la chiave di servizio.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4'
import {
  AlloggiatiError,
  generaToken,
  inviaSchedine,
  ricevuta,
  tabella,
  testAutenticazione,
  type Sessione,
} from '../_shared/alloggiati/soap.ts'
import { MAX_GIORNI, ordinaPerCapo, rigaSchedina, TracciatoError } from '../_shared/alloggiati/tracciato.ts'
import { parseDocumenti, parseLuoghi } from '../_shared/alloggiati/tabelle.ts'
import type { Ospite, TipoAlloggiato } from '../_shared/alloggiati/types.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Ruolo = 'titolare' | 'reception' | 'cameriere' | 'commercialista'

/** Data di oggi in Italia, 'YYYY-MM-DD'. */
function oggiRoma(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date())
}

function addGiorni(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function notti(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000)
}

function isISO(d: unknown): d is string {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
}

async function sessione(admin: SupabaseClient, strutturaId: string): Promise<Sessione> {
  const { data, error } = await admin.rpc('alloggiati_leggi_credenziali', { s: strutturaId })
  if (error) throw error
  const c = data?.[0]
  if (!c) throw new HttpError(409, 'Credenziali Alloggiati Web non configurate per questa struttura.')
  return generaToken(c.utente, c.password, c.wskey)
}

interface OspiteRow {
  id: string
  tipo: TipoAlloggiato
  cognome: string
  nome: string
  sesso: 'M' | 'F'
  data_nascita: string | null
  stato_nascita: string | null
  comune_nascita: string | null
  provincia_nascita: string | null
  cittadinanza: string | null
  doc_tipo: string | null
  doc_numero: string | null
  doc_luogo_rilascio: string | null
  ordine: number
}

function daRiga(r: OspiteRow): Ospite {
  return {
    id: r.id,
    tipo: r.tipo,
    cognome: r.cognome,
    nome: r.nome,
    sesso: r.sesso,
    dataNascita: r.data_nascita ?? '',
    statoNascita: r.stato_nascita ?? '',
    comuneNascita: r.comune_nascita ?? undefined,
    provinciaNascita: r.provincia_nascita ?? undefined,
    cittadinanza: r.cittadinanza ?? '',
    documento: r.doc_tipo
      ? { tipo: r.doc_tipo, numero: r.doc_numero ?? '', luogoRilascio: r.doc_luogo_rilascio ?? '' }
      : undefined,
  }
}

async function invia(admin: SupabaseClient, userId: string, s: string, data: string, prova: boolean) {
  const oggi = oggiRoma()
  if (data !== oggi && data !== addGiorni(oggi, -1)) {
    throw new HttpError(422, 'Il servizio accetta solo arrivi di oggi o di ieri.')
  }

  const { data: prenotazioni, error } = await admin
    .from('prenotazioni')
    .select('id, guest_name, check_in, check_out, ospiti(*)')
    .eq('struttura_id', s)
    .eq('check_in', data)
  if (error) throw error

  const { data: invii } = await admin
    .from('alloggiati_invii')
    .select('prenotazioni')
    .eq('struttura_id', s)
    .eq('data_arrivo', data)
  const giaInviate = new Set((invii ?? []).flatMap((i) => i.prenotazioni as string[]))

  // Costruisce le righe; le prenotazioni con dati mancanti restano fuori.
  const righe: string[] = []
  const origine: { prenotazione: string; ospite: string }[] = []
  const scartate: { prenotazione: string; ospite: string; errore: string }[] = []
  for (const p of prenotazioni ?? []) {
    if (giaInviate.has(p.id)) continue
    const ospiti = ordinaPerCapo(
      (p.ospiti as OspiteRow[]).sort((a, b) => a.ordine - b.ordine).map(daRiga),
    )
    if (ospiti.length === 0) {
      scartate.push({ prenotazione: p.guest_name, ospite: '', errore: 'Nessun ospite registrato' })
      continue
    }
    const giorni = Math.min(Math.max(notti(p.check_in, p.check_out), 1), MAX_GIORNI)
    try {
      const nuove = ospiti.map((o) => rigaSchedina({ ospite: o, dataArrivo: p.check_in, giorni }))
      nuove.forEach((r, i) => {
        righe.push(r)
        origine.push({ prenotazione: p.id, ospite: ospiti[i].id })
      })
    } catch (e) {
      if (!(e instanceof TracciatoError)) throw e
      scartate.push({ prenotazione: p.guest_name, ospite: e.ospiteId ?? '', errore: e.message })
    }
  }

  if (righe.length === 0) {
    return { inviate: 0, schedineValide: 0, errori: [], scartate }
  }

  const sess = await sessione(admin, s)
  const esito = await inviaSchedine(sess, righe, prova ? 'Test' : 'Send')

  const errori = esito.dettaglio
    .map((d, i) => ({ ...origine[i], ...d }))
    .filter((d) => !d.esito)
  const conErrori = new Set(errori.map((e) => e.prenotazione))
  const accettate = [...new Set(origine.map((o) => o.prenotazione))].filter((id) => !conErrori.has(id))

  if (!prova) {
    const { error: insErr } = await admin.from('alloggiati_invii').insert({
      struttura_id: s,
      data_arrivo: data,
      modo: 'servizio',
      inviato_da: userId,
      schedine: righe.length,
      schedine_valide: esito.schedineValide,
      esito: errori.length ? 'parziale' : 'ok',
      errori: errori.length ? errori : null,
      prenotazioni: accettate,
    })
    if (insErr) throw insErr
  }

  return { prova, inviate: righe.length, schedineValide: esito.schedineValide, accettate, errori, scartate }
}

async function archiviaRicevuta(admin: SupabaseClient, s: string, data: string) {
  const oggi = oggiRoma()
  if (data >= oggi || data < addGiorni(oggi, -30)) {
    throw new HttpError(422, 'La ricevuta è disponibile per gli ultimi 30 giorni, escluso oggi.')
  }
  const sess = await sessione(admin, s)
  const b64 = await ricevuta(sess, data)
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const path = `${s}/alloggiati/${data}.pdf`
  const { error: upErr } = await admin.storage.from('ricevute').upload(path, bytes, {
    contentType: 'application/pdf',
    upsert: true,
  })
  if (upErr) throw upErr
  const { error } = await admin
    .from('alloggiati_ricevute')
    .upsert({ struttura_id: s, data, storage_path: path, scaricata_il: new Date().toISOString() })
  if (error) throw error
  return { path }
}

async function aggiornaTabelle(admin: SupabaseClient, s: string) {
  const sess = await sessione(admin, s)
  const oggi = oggiRoma()
  const { comuni, stati } = parseLuoghi(await tabella(sess, 'Luoghi'), oggi)
  const documenti = parseDocumenti(await tabella(sess, 'Tipi_Documento'))
  const luoghi = [...comuni, ...stati].map((l) => ({
    codice: l.codice,
    descrizione: l.descrizione,
    provincia: l.provincia ?? null,
    soppresso: !!l.soppresso,
  }))
  for (let i = 0; i < luoghi.length; i += 1000) {
    const { error } = await admin.from('luoghi').upsert(luoghi.slice(i, i + 1000))
    if (error) throw error
  }
  const { error } = await admin.from('tipi_documento').upsert(documenti)
  if (error) throw error
  return { comuni: comuni.length, stati: stati.length, documenti: documenti.length }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ errore: 'Metodo non consentito' }, 405)

  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    })

    const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    if (!jwt) throw new HttpError(401, 'Accesso richiesto')
    const { data: auth, error: authErr } = await admin.auth.getUser(jwt)
    if (authErr || !auth.user) throw new HttpError(401, 'Accesso richiesto')

    const body = await req.json().catch(() => ({}))
    const s = body.struttura_id
    if (typeof s !== 'string') throw new HttpError(400, 'struttura_id mancante')

    const { data: membro } = await admin
      .from('membri')
      .select('ruolo')
      .eq('struttura_id', s)
      .eq('user_id', auth.user.id)
      .maybeSingle()
    const ruolo = membro?.ruolo as Ruolo | undefined
    const richiede = (...ruoli: Ruolo[]) => {
      if (!ruolo || !ruoli.includes(ruolo)) throw new HttpError(403, 'Non hai i permessi per questa operazione')
    }

    switch (body.azione) {
      case 'credenziali': {
        richiede('titolare')
        const { utente, password, wskey } = body
        if (![utente, password, wskey].every((v) => typeof v === 'string' && v.trim())) {
          throw new HttpError(400, 'Servono utente, password e WSKey')
        }
        // Prima si verificano, poi si salvano.
        const sess = await generaToken(utente.trim(), password, wskey.trim())
        const esito = await testAutenticazione(sess)
        if (!esito.esito) throw new AlloggiatiError('Credenziali non valide', esito)
        const { error } = await admin.rpc('alloggiati_salva_credenziali', {
          s,
          p_utente: utente.trim(),
          p_password: password,
          p_wskey: wskey.trim(),
        })
        if (error) throw error
        return json({ ok: true })
      }
      case 'verifica': {
        richiede('titolare', 'reception')
        const esito = await testAutenticazione(await sessione(admin, s))
        return json({ ok: esito.esito, esito })
      }
      case 'invia': {
        richiede('titolare', 'reception')
        if (!isISO(body.data)) throw new HttpError(400, 'Data non valida')
        return json(await invia(admin, auth.user.id, s, body.data, body.prova === true))
      }
      case 'ricevuta': {
        richiede('titolare', 'reception')
        if (!isISO(body.data)) throw new HttpError(400, 'Data non valida')
        return json(await archiviaRicevuta(admin, s, body.data))
      }
      case 'tabelle': {
        richiede('titolare')
        return json(await aggiornaTabelle(admin, s))
      }
      default:
        throw new HttpError(400, 'Azione sconosciuta')
    }
  } catch (e) {
    if (e instanceof HttpError) return json({ errore: e.message }, e.status)
    if (e instanceof AlloggiatiError) return json({ errore: e.message, esito: e.esito }, 502)
    console.error(e)
    return json({ errore: 'Errore interno' }, 500)
  }
})
