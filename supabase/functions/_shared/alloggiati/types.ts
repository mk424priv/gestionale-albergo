// Modello dei dati richiesti dalla Polizia di Stato per le schedine
// Alloggiati Web (art. 109 TULPS). I codici (Comuni, Stati, documenti)
// vengono dalle tabelle ufficiali del portale.

/** Codici ufficiali del tipo alloggiato. */
export const TIPO_ALLOGGIATO = {
  ospite_singolo: '16',
  capo_famiglia: '17',
  capo_gruppo: '18',
  familiare: '19',
  membro_gruppo: '20',
} as const

export type TipoAlloggiato = keyof typeof TIPO_ALLOGGIATO

export const TIPO_ALLOGGIATO_LABEL: Record<TipoAlloggiato, string> = {
  ospite_singolo: 'Ospite singolo',
  capo_famiglia: 'Capofamiglia',
  capo_gruppo: 'Capogruppo',
  familiare: 'Familiare',
  membro_gruppo: 'Membro del gruppo',
}

/** I tipi che devono indicare un documento d'identità. */
export function richiedeDocumento(t: TipoAlloggiato): boolean {
  return t === 'ospite_singolo' || t === 'capo_famiglia' || t === 'capo_gruppo'
}

/** Codice dello Stato "ITALIA" nella tabella ufficiale degli Stati. */
export const CODICE_ITALIA = '100000100'

export interface Ospite {
  id: string
  tipo: TipoAlloggiato
  cognome: string
  nome: string
  sesso: 'M' | 'F'
  dataNascita: string // 'YYYY-MM-DD'
  /** Stato di nascita (codice). Per i nati in Italia è CODICE_ITALIA. */
  statoNascita: string
  /** Comune di nascita (codice), solo per i nati in Italia. */
  comuneNascita?: string
  /** Sigla della provincia di nascita, solo per i nati in Italia. */
  provinciaNascita?: string
  /** Cittadinanza (codice Stato). */
  cittadinanza: string
  /** Solo per ospite singolo, capofamiglia e capogruppo. */
  documento?: {
    tipo: string // codice tabella documenti
    numero: string
    /** Luogo di rilascio: codice Comune italiano o codice Stato estero. */
    luogoRilascio: string
  }
}
