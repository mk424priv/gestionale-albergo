import { useEffect, useSyncExternalStore } from 'react'

/** Tema scelto: "auto" segue il telefono o il computer. */
export type SceltaTema = 'auto' | 'chiaro' | 'scuro'

const CHIAVE = 'gestionale.tema'
const scuroSistema = () => window.matchMedia('(prefers-color-scheme: dark)').matches
const ascoltatori = new Set<() => void>()

function leggi(): SceltaTema {
  try {
    const v = localStorage.getItem(CHIAVE)
    return v === 'chiaro' || v === 'scuro' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

/** Tema effettivo, dopo aver risolto "auto". */
export function temaAttivo(scelta: SceltaTema = leggi()): 'chiaro' | 'scuro' {
  return scelta === 'auto' ? (scuroSistema() ? 'scuro' : 'chiaro') : scelta
}

/** Applica il tema alla pagina (attributo data-theme su <html>). */
export function applicaTema(scelta: SceltaTema = leggi()) {
  const t = temaAttivo(scelta)
  document.documentElement.dataset.theme = t === 'scuro' ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'scuro' ? '#0e1828' : '#1f3a5f')
}

export function scegliTema(scelta: SceltaTema) {
  try {
    if (scelta === 'auto') localStorage.removeItem(CHIAVE)
    else localStorage.setItem(CHIAVE, scelta)
  } catch {
    /* senza memoria locale il tema vale fino alla chiusura */
  }
  applicaTema(scelta)
  ascoltatori.forEach((f) => f())
}

export function useTema() {
  const scelta = useSyncExternalStore(
    (cb) => {
      ascoltatori.add(cb)
      return () => ascoltatori.delete(cb)
    },
    leggi,
    () => 'auto' as SceltaTema,
  )
  // Con "auto" il tema cambia insieme a quello del sistema.
  useEffect(() => {
    if (scelta !== 'auto') return
    const m = window.matchMedia('(prefers-color-scheme: dark)')
    const f = () => {
      applicaTema('auto')
      ascoltatori.forEach((g) => g())
    }
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [scelta])
  return { scelta, attivo: temaAttivo(scelta), scegli: scegliTema }
}
