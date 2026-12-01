import type { LucideIcon } from 'lucide-react'

/** Pagina di una sezione non ancora costruita: dice cosa arriverà. */
export default function InPreparazione({ icona: Icona, titolo, testo }: { icona: LucideIcon; titolo: string; testo: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-8 gap-3 mt-16">
      <span className="w-16 h-16 rounded-2xl bg-notte-50 text-notte-700 flex items-center justify-center">
        <Icona size={30} strokeWidth={1.8} aria-hidden />
      </span>
      <h2 className="text-xl text-notte-700">{titolo}</h2>
      <p className="text-stone-500 max-w-sm">{testo}</p>
    </div>
  )
}
