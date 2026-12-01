/**
 * Copia dei dati: finché il gestionale salva tutto nel browser, l'unica
 * protezione contro la perdita dei dati è un file di copia scaricato.
 */

const PREFISSO = 'gestionale.'
const ULTIMA = 'gestionale.ultimaCopia'
// Preferenze del singolo dispositivo: non viaggiano nella copia.
const ESCLUSE = new Set([ULTIMA, 'gestionale.tema'])

export interface FileCopia {
  app: 'gestionale-albergo'
  versione: 1
  creatoIl: string
  dati: Record<string, unknown>
}

export function creaCopia(storage: Storage = localStorage, ora = new Date()): FileCopia {
  const dati: Record<string, unknown> = {}
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (!k || !k.startsWith(PREFISSO) || ESCLUSE.has(k)) continue
    const v = storage.getItem(k)
    if (v == null) continue
    try {
      dati[k] = JSON.parse(v)
    } catch {
      dati[k] = v
    }
  }
  return { app: 'gestionale-albergo', versione: 1, creatoIl: ora.toISOString(), dati }
}

/** Controlla un file di copia; restituisce il messaggio d'errore o i dati validi. */
export function leggiCopia(testo: string): { errore: string } | { copia: FileCopia } {
  let o: unknown
  try {
    o = JSON.parse(testo)
  } catch {
    return { errore: 'Il file non è una copia del gestionale (formato non leggibile).' }
  }
  const c = o as Partial<FileCopia>
  if (!c || c.app !== 'gestionale-albergo' || c.versione !== 1 || typeof c.dati !== 'object' || !c.dati) {
    return { errore: 'Il file non è una copia di questo gestionale.' }
  }
  const chiavi = Object.keys(c.dati)
  if (chiavi.length === 0 || chiavi.some((k) => !k.startsWith(PREFISSO))) {
    return { errore: 'La copia è vuota o contiene dati sconosciuti.' }
  }
  return { copia: c as FileCopia }
}

/** Sostituisce i dati del gestionale con quelli della copia. */
export function ripristina(copia: FileCopia, storage: Storage = localStorage) {
  const vecchie: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k && k.startsWith(PREFISSO) && !ESCLUSE.has(k)) vecchie.push(k)
  }
  vecchie.forEach((k) => storage.removeItem(k))
  for (const [k, v] of Object.entries(copia.dati)) storage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
}

export function segnaCopia(storage: Storage = localStorage, ora = new Date()) {
  storage.setItem(ULTIMA, ora.toISOString())
}

export function ultimaCopia(storage: Storage = localStorage): string | null {
  try {
    return storage.getItem(ULTIMA)
  } catch {
    return null
  }
}

/** Scarica il file di copia sul dispositivo. */
export function scaricaCopia() {
  const c = creaCopia()
  const blob = new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `gestionale-copia-${c.creatoIl.slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  segnaCopia()
}
