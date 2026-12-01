import type { ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'

/** Finestra di dettaglio: da destra su PC, dal basso sul telefono. */
export default function Pannello({ titolo, icona: Icona, sotto, onClose, largo, children }: {
  titolo: string; icona?: LucideIcon; sotto?: ReactNode; onClose: () => void; largo?: boolean; children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
      <div className="absolute inset-0 bg-notte-950/45 backdrop-blur-[1px]" onClick={onClose} />
      <aside className={`relative w-full ${largo ? 'sm:w-[min(56rem,92vw)]' : 'sm:w-[30rem]'} max-h-[92vh] sm:max-h-none bg-crema rounded-t-3xl sm:rounded-none shadow-2xl flex flex-col`}>
        <header className="px-5 pt-5 pb-4 bg-white rounded-t-3xl sm:rounded-none border-b border-sabbia flex items-start gap-3">
          {Icona && (
            <span className="w-11 h-11 shrink-0 rounded-xl bg-notte-50 text-notte-700 flex items-center justify-center">
              <Icona size={22} aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-xl text-notte-700">{titolo}</h2>
            {sotto && <div className="text-sm text-stone-500 mt-0.5">{sotto}</div>}
          </div>
          <BottoneChiudi onClose={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">{children}</div>
      </aside>
    </div>
  )
}

export function BottoneChiudi({ onClose }: { onClose: () => void }) {
  return (
    <button onClick={onClose} className="ml-auto -mr-1 h-10 px-3 shrink-0 rounded-full border border-sabbia text-sm font-semibold text-notte-700 flex items-center gap-1 hover:bg-notte-50">
      <X size={18} aria-hidden /> Chiudi
    </button>
  )
}
