// Utility per lavorare con date in formato 'YYYY-MM-DD' (senza orari/fusi).

const WEEKDAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const MONTHS = [
  'gen', 'feb', 'mar', 'apr', 'mag', 'giu',
  'lug', 'ago', 'set', 'ott', 'nov', 'dic',
]
const MONTHS_FULL = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
]

export function todayISO(): string {
  const d = new Date()
  return toISO(d)
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

/** Differenza in notti tra due date ISO (checkOut - checkIn). */
export function nights(checkIn: string, checkOut: string): number {
  const a = fromISO(checkIn).getTime()
  const b = fromISO(checkOut).getTime()
  return Math.round((b - a) / 86400000)
}

/** Es. "lun 29 giu" */
export function formatShort(iso: string): string {
  const d = fromISO(iso)
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

/** Es. "Lunedì 29 giugno 2026" */
export function formatLong(iso: string): string {
  const d = fromISO(iso)
  const wd = WEEKDAYS[d.getDay()]
  const cap = wd.charAt(0).toUpperCase() + wd.slice(1)
  // estende l'abbreviazione al nome intero del giorno
  const full = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'][d.getDay()]
  void cap
  return `${full} ${d.getDate()} ${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`
}
