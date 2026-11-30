import { describe, expect, it } from 'vitest'
import {
  LUNGHEZZA_RIGA,
  fileTracciato,
  ordinaPerCapo,
  rigaSchedina,
  validaGruppo,
  validaOspite,
} from './tracciato'
import { CODICE_ITALIA, type Ospite } from './types'

const capo: Ospite = {
  id: 'o1',
  tipo: 'capo_famiglia',
  cognome: 'Rossi',
  nome: 'Marco',
  sesso: 'M',
  dataNascita: '1980-05-17',
  statoNascita: CODICE_ITALIA,
  comuneNascita: '412058091',
  provinciaNascita: 'rm',
  cittadinanza: CODICE_ITALIA,
  documento: { tipo: 'IDENT', numero: 'CA12345AB', luogoRilascio: '412058091' },
}

const figlia: Ospite = {
  id: 'o2',
  tipo: 'familiare',
  cognome: 'Rossi',
  nome: 'Giulia',
  sesso: 'F',
  dataNascita: '2015-01-02',
  statoNascita: '100000216',
  cittadinanza: CODICE_ITALIA,
  // il documento di un familiare non va trasmesso, anche se presente
  documento: { tipo: 'PASOR', numero: 'X1', luogoRilascio: '100000216' },
}

/** Spezza una riga nei 14 campi del tracciato. */
function campi(r: string) {
  const lens = [2, 10, 2, 50, 30, 1, 10, 9, 2, 9, 9, 5, 20, 9]
  let i = 0
  return lens.map((l) => {
    const v = r.slice(i, i + l)
    i += l
    return v
  })
}

describe('rigaSchedina', () => {
  it('produce 168 caratteri con i campi nelle posizioni del manuale', () => {
    const r = rigaSchedina({ ospite: capo, dataArrivo: '2026-12-10', giorni: 3 })
    expect(r).toHaveLength(LUNGHEZZA_RIGA)
    const f = campi(r)
    expect(f[0]).toBe('17')
    expect(f[1]).toBe('10/12/2026')
    expect(f[2]).toBe('03')
    expect(f[3].trimEnd()).toBe('Rossi')
    expect(f[3]).toHaveLength(50)
    expect(f[4].trimEnd()).toBe('Marco')
    expect(f[5]).toBe('1')
    expect(f[6]).toBe('17/05/1980')
    expect(f[7]).toBe('412058091')
    expect(f[8]).toBe('RM')
    expect(f[9]).toBe(CODICE_ITALIA)
    expect(f[10]).toBe(CODICE_ITALIA)
    expect(f[11]).toBe('IDENT')
    expect(f[12].trimEnd()).toBe('CA12345AB')
    expect(f[13]).toBe('412058091')
  })

  it('lascia vuoti comune e provincia per i nati all’estero e il documento per i familiari', () => {
    const r = rigaSchedina({ ospite: figlia, dataArrivo: '2026-12-10', giorni: 3 })
    expect(r).toHaveLength(LUNGHEZZA_RIGA)
    const f = campi(r)
    expect(f[0]).toBe('19')
    expect(f[5]).toBe('2')
    expect(f[7]).toBe(' '.repeat(9))
    expect(f[8]).toBe('  ')
    expect(f[9]).toBe('100000216')
    expect(f[11] + f[12] + f[13]).toBe(' '.repeat(34))
  })

  it('tronca i campi troppo lunghi', () => {
    const r = rigaSchedina({
      ospite: { ...capo, cognome: 'X'.repeat(80) },
      dataArrivo: '2026-12-10',
      giorni: 1,
    })
    expect(r).toHaveLength(LUNGHEZZA_RIGA)
  })

  it('rifiuta più di 30 giorni', () => {
    expect(() => rigaSchedina({ ospite: capo, dataArrivo: '2026-12-10', giorni: 31 })).toThrow(/tra 1 e 30/)
  })

  it('rifiuta un ospite senza documento quando è obbligatorio', () => {
    expect(() =>
      rigaSchedina({ ospite: { ...capo, documento: undefined }, dataArrivo: '2026-12-10', giorni: 2 }),
    ).toThrow(/documento/)
  })
})

describe('validaOspite', () => {
  it('chiede comune e provincia per i nati in Italia', () => {
    const e = validaOspite({ ...capo, comuneNascita: undefined, provinciaNascita: undefined })
    expect(e).toContain('Comune di nascita mancante')
    expect(e).toContain('Provincia di nascita mancante')
  })
})

describe('fileTracciato', () => {
  it('separa le righe con CR+LF senza a capo finale', () => {
    const txt = fileTracciato([
      { ospite: capo, dataArrivo: '2026-12-10', giorni: 3 },
      { ospite: figlia, dataArrivo: '2026-12-10', giorni: 3 },
    ])
    expect(txt.split('\r\n')).toHaveLength(2)
    expect(txt.endsWith('\r\n')).toBe(false)
    expect(txt).toHaveLength(168 * 2 + 2)
  })
})

describe('gruppi', () => {
  it('mette il capofamiglia prima dei familiari', () => {
    expect(ordinaPerCapo([figlia, capo]).map((o) => o.id)).toEqual(['o1', 'o2'])
  })

  it('segnala familiari senza capofamiglia', () => {
    expect(validaGruppo([figlia])).toContain('I familiari richiedono un capofamiglia')
    expect(validaGruppo([capo, figlia])).toEqual([])
  })
})
