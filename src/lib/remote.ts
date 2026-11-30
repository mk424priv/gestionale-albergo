import type { SupabaseClient } from '@supabase/supabase-js'
import type { Booking, BookingStatus } from '../types'
import type { Ospite, TipoAlloggiato } from './alloggiati/types'
import type { Unit } from '../data/units'
import type { Struttura } from '../store/struttura'

// Traduzione tra il modello dell'app e le tabelle del database.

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

interface PrenotazioneRow {
  id: string
  unita_id: string
  guest_name: string
  check_in: string
  check_out: string
  phone: string | null
  email: string | null
  notes: string | null
  status: BookingStatus
  ospiti: OspiteRow[]
}

interface InvioRow {
  inviato_il: string
  protocollo: string | null
  prenotazioni: string[]
}

function errore(e: { message: string } | null): void {
  if (e) throw new Error(e.message)
}

// --- Ospiti ---------------------------------------------------------------

function ospiteDaRiga(r: OspiteRow): Ospite {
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

function ospiteInRiga(o: Ospite, i: number, strutturaId: string, prenotazioneId: string) {
  return {
    id: o.id,
    struttura_id: strutturaId,
    prenotazione_id: prenotazioneId,
    tipo: o.tipo,
    cognome: o.cognome,
    nome: o.nome,
    sesso: o.sesso,
    data_nascita: o.dataNascita || null,
    stato_nascita: o.statoNascita || null,
    comune_nascita: o.comuneNascita ?? null,
    provincia_nascita: o.provinciaNascita ?? null,
    cittadinanza: o.cittadinanza || null,
    doc_tipo: o.documento?.tipo || null,
    doc_numero: o.documento?.numero || null,
    doc_luogo_rilascio: o.documento?.luogoRilascio || null,
    ordine: i,
  }
}

// --- Struttura e unità --------------------------------------------------------

export async function caricaStruttura(db: SupabaseClient, id: string): Promise<Struttura> {
  const [s, u] = await Promise.all([
    db.from('strutture').select('*').eq('id', id).single(),
    db.from('unita').select('*').eq('struttura_id', id).order('ordine'),
  ])
  errore(s.error)
  errore(u.error)
  const r = s.data!
  return {
    id: r.id,
    nome: r.nome,
    ragioneSociale: r.ragione_sociale ?? undefined,
    partitaIva: r.partita_iva ?? undefined,
    indirizzo: r.indirizzo ?? undefined,
    comune: r.comune ?? undefined,
    provincia: r.provincia ?? undefined,
    regione: r.regione ?? undefined,
    cin: r.cin ?? undefined,
    moduli: r.moduli,
    units: (u.data ?? []).map(
      (x): Unit => ({ id: x.id, label: x.label, type: x.tipo, postiLetto: x.posti_letto }),
    ),
  }
}

export async function salvaStruttura(db: SupabaseClient, s: Struttura): Promise<void> {
  const { error: e1 } = await db
    .from('strutture')
    .update({
      nome: s.nome,
      ragione_sociale: s.ragioneSociale ?? null,
      partita_iva: s.partitaIva ?? null,
      indirizzo: s.indirizzo ?? null,
      comune: s.comune ?? null,
      provincia: s.provincia ?? null,
      regione: s.regione ?? null,
      cin: s.cin ?? null,
      moduli: s.moduli,
    })
    .eq('id', s.id)
  errore(e1)
  await salvaUnita(db, s.id, s.units)
}

export async function salvaUnita(db: SupabaseClient, strutturaId: string, units: Unit[]): Promise<void> {
  const rows = units.map((u, i) => ({
    struttura_id: strutturaId,
    id: u.id,
    label: u.label,
    tipo: u.type,
    posti_letto: u.postiLetto,
    ordine: i,
  }))
  if (rows.length) {
    const { error } = await db.from('unita').upsert(rows)
    errore(error)
  }
  // Elimina quelle tolte dall'elenco.
  const { data: esistenti, error: e2 } = await db.from('unita').select('id').eq('struttura_id', strutturaId)
  errore(e2)
  const tenute = new Set(units.map((u) => u.id))
  const daTogliere = (esistenti ?? []).map((x) => x.id as string).filter((id) => !tenute.has(id))
  if (daTogliere.length) {
    const { error } = await db.from('unita').delete().eq('struttura_id', strutturaId).in('id', daTogliere)
    errore(error)
  }
}

// --- Prenotazioni ------------------------------------------------------------------

export async function caricaPrenotazioni(db: SupabaseClient, strutturaId: string): Promise<Booking[]> {
  const [p, inv] = await Promise.all([
    db.from('prenotazioni').select('*, ospiti(*)').eq('struttura_id', strutturaId).order('check_in'),
    db.from('alloggiati_invii').select('inviato_il, protocollo, prenotazioni, modo').eq('struttura_id', strutturaId),
  ])
  errore(p.error)
  errore(inv.error)

  const invio = new Map<string, Booking['alloggiati']>()
  for (const i of (inv.data ?? []) as (InvioRow & { modo: 'file' | 'servizio' })[]) {
    for (const id of i.prenotazioni) {
      invio.set(id, { modo: i.modo, inviatoIl: i.inviato_il, protocollo: i.protocollo ?? undefined })
    }
  }

  return ((p.data ?? []) as PrenotazioneRow[]).map((r) => {
    const ospiti = [...r.ospiti].sort((a, b) => a.ordine - b.ordine).map(ospiteDaRiga)
    return {
      id: r.id,
      unitId: r.unita_id,
      guestName: r.guest_name,
      checkIn: r.check_in,
      checkOut: r.check_out,
      phone: r.phone ?? undefined,
      email: r.email ?? undefined,
      notes: r.notes ?? undefined,
      status: r.status,
      ospiti: ospiti.length ? ospiti : undefined,
      alloggiati: invio.get(r.id),
    }
  })
}

function prenotazioneInRiga(b: Booking, strutturaId: string) {
  return {
    id: b.id,
    struttura_id: strutturaId,
    unita_id: b.unitId,
    guest_name: b.guestName,
    check_in: b.checkIn,
    check_out: b.checkOut,
    phone: b.phone ?? null,
    email: b.email ?? null,
    notes: b.notes ?? null,
    status: b.status,
  }
}

export async function inserisciPrenotazione(db: SupabaseClient, strutturaId: string, b: Booking): Promise<void> {
  const { error } = await db.from('prenotazioni').insert(prenotazioneInRiga(b, strutturaId))
  errore(error)
}

export async function eliminaPrenotazione(db: SupabaseClient, id: string): Promise<void> {
  const { error } = await db.from('prenotazioni').delete().eq('id', id)
  errore(error)
}

/** Applica a una prenotazione esistente solo i campi presenti in `patch`. */
export async function aggiornaPrenotazione(
  db: SupabaseClient,
  strutturaId: string,
  b: Booking,
  patch: Partial<Omit<Booking, 'id'>>,
): Promise<void> {
  const { ospiti, alloggiati, ...base } = patch
  if (Object.keys(base).length) {
    const { id: _id, struttura_id: _s, ...campi } = prenotazioneInRiga({ ...b, ...base }, strutturaId)
    void _id
    void _s
    const { error } = await db.from('prenotazioni').update(campi).eq('id', b.id)
    errore(error)
  }

  if ('ospiti' in patch) {
    const { error: e1 } = await db.from('ospiti').delete().eq('prenotazione_id', b.id)
    errore(e1)
    if (ospiti?.length) {
      const { error } = await db
        .from('ospiti')
        .insert(ospiti.map((o, i) => ospiteInRiga(o, i, strutturaId, b.id)))
      errore(error)
    }
  }

  if ('alloggiati' in patch) {
    if (alloggiati) {
      const { error } = await db.from('alloggiati_invii').insert({
        struttura_id: strutturaId,
        data_arrivo: b.checkIn,
        modo: alloggiati.modo,
        inviato_il: alloggiati.inviatoIl,
        schedine: b.ospiti?.length ?? 0,
        protocollo: alloggiati.protocollo ?? null,
        prenotazioni: [b.id],
      })
      errore(error)
    } else {
      // Annulla la segnalazione di invio: toglie la prenotazione dagli invii da file.
      const { data, error } = await db
        .from('alloggiati_invii')
        .select('id, prenotazioni')
        .eq('struttura_id', strutturaId)
        .eq('modo', 'file')
        .contains('prenotazioni', [b.id])
      errore(error)
      for (const inv of data ?? []) {
        const resto = (inv.prenotazioni as string[]).filter((x) => x !== b.id)
        const { error: e2 } = resto.length
          ? await db.from('alloggiati_invii').update({ prenotazioni: resto }).eq('id', inv.id)
          : await db.from('alloggiati_invii').delete().eq('id', inv.id)
        errore(e2)
      }
    }
  }
}
