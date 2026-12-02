import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Booking } from '../types'
import { addDays, todayISO } from '../lib/dates'

const STORAGE_KEY = 'gestionale.bookings.v1'

// ID semplice senza dipendenze esterne.
function newId(): string {
  return 'bk_' + Math.random().toString(36).slice(2, 10)
}

// Prenotazioni di esempio, ancorate a "oggi" così la lista è sempre popolata.
function seed(): Booking[] {
  const t = todayISO()
  return [
    {
      id: newId(),
      unitId: 'cam-3',
      guestName: 'Marco Rossi',
      checkIn: t,
      checkOut: addDays(t, 3),
      phone: '+39 333 1234567',
      status: 'confermata',
      prezzo: 330,
      incassato: 100,
      notes: 'Arrivo previsto nel pomeriggio',
    },
    {
      id: newId(),
      unitId: 'cam-7',
      guestName: 'Anna Bianchi',
      checkIn: addDays(t, -2),
      checkOut: t,
      phone: '+39 340 9876543',
      status: 'confermata',
      prezzo: 240,
      incassato: 240,
    },
    {
      id: newId(),
      unitId: 'cam-10',
      guestName: 'Sara Neri',
      checkIn: t,
      checkOut: addDays(t, 2),
      status: 'in_attesa',
      notes: 'Da richiamare per caparra',
    },
    {
      id: newId(),
      unitId: 'app-A',
      guestName: 'Luca Verdi',
      checkIn: addDays(t, -1),
      checkOut: addDays(t, 5),
      phone: '+39 348 5550000',
      status: 'opzione',
    },
    {
      id: newId(),
      unitId: 'cam-1',
      guestName: 'Paolo Gialli',
      checkIn: addDays(t, 1),
      checkOut: addDays(t, 4),
      status: 'confermata',
      prezzo: 360,
      incassato: 0,
    },
  ]
}

function load(): Booking[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const s = seed()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
      return s
    }
    return JSON.parse(raw) as Booking[]
  } catch {
    return seed()
  }
}

interface BookingsContextValue {
  bookings: Booking[]
  addBooking: (b: Omit<Booking, 'id'>) => void
  removeBooking: (id: string) => void
  updateBooking: (id: string, patch: Partial<Omit<Booking, 'id'>>) => void
}

const BookingsContext = createContext<BookingsContextValue | null>(null)

export function BookingsProvider({ children }: { children: ReactNode }) {
  const [bookings, setBookings] = useState<Booking[]>(load)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings))
  }, [bookings])

  function addBooking(b: Omit<Booking, 'id'>) {
    setBookings((prev) => [...prev, { ...b, id: newId() }])
  }

  function removeBooking(id: string) {
    setBookings((prev) => prev.filter((b) => b.id !== id))
  }

  function updateBooking(id: string, patch: Partial<Omit<Booking, 'id'>>) {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)))
  }

  return (
    <BookingsContext.Provider value={{ bookings, addBooking, removeBooking, updateBooking }}>
      {children}
    </BookingsContext.Provider>
  )
}

export function useBookings(): BookingsContextValue {
  const ctx = useContext(BookingsContext)
  if (!ctx) throw new Error('useBookings deve stare dentro <BookingsProvider>')
  return ctx
}

// --- Selettori di dominio ---------------------------------------------------

/** Una prenotazione "occupa" la notte del giorno D se checkIn <= D < checkOut. */
export function isPresentOn(b: Booking, dayISO: string): boolean {
  return b.checkIn <= dayISO && dayISO < b.checkOut
}

export function checkInsOn(bookings: Booking[], dayISO: string): Booking[] {
  return bookings.filter((b) => b.checkIn === dayISO)
}

export function checkOutsOn(bookings: Booking[], dayISO: string): Booking[] {
  return bookings.filter((b) => b.checkOut === dayISO)
}

/** Presenti la notte del giorno (esclusi quelli che partono lo stesso giorno). */
export function presentOn(bookings: Booking[], dayISO: string): Booking[] {
  return bookings.filter((b) => isPresentOn(b, dayISO))
}

/** Verifica sovrapposizione su una stessa unità (per evitare doppie prenotazioni). */
export function hasOverlap(
  bookings: Booking[],
  unitId: string,
  checkIn: string,
  checkOut: string,
  ignoreId?: string,
): boolean {
  return bookings.some(
    (b) =>
      b.unitId === unitId &&
      b.id !== ignoreId &&
      checkIn < b.checkOut &&
      b.checkIn < checkOut,
  )
}
