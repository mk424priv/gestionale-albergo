import type { ReactNode } from 'react'

/** Finestra di dettaglio: da destra su PC, dal basso sul telefono. */
export default function Pannello({ titolo, icona, sotto, onClose, largo, children }: {
  titolo: string; icona?: string; sotto?: ReactNode; onClose: () => void; largo?: boolean; children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={onClose} />
      <aside className={`relative w-full ${largo ? 'sm:w-[min(56rem,92vw)]' : 'sm:w-[30rem]'} max-h-[92vh] sm:max-h-none bg-slate-50 rounded-t-3xl sm:rounded-none shadow-2xl flex flex-col`}>
        <header className="px-5 pt-5 pb-4 bg-white rounded-t-3xl sm:rounded-none border-b border-slate-100 flex items-start gap-3">
          {icona && <span className="text-3xl leading-none">{icona}</span>}
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-slate-900">{titolo}</h2>
            {sotto && <div className="text-sm text-slate-500 mt-0.5">{sotto}</div>}
          </div>
          <button onClick={onClose} aria-label="Chiudi" className="ml-auto p-2 -mr-2 rounded-lg text-slate-400 hover:bg-slate-100">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">{children}</div>
      </aside>
    </div>
  )
}
