import { describe, expect, it } from 'vitest'
import { cercaLuoghi, parseDocumenti, parseLuoghi } from './tabelle'

describe('parseLuoghi', () => {
  const csv = [
    'Codice;Descrizione;Provincia;DataFineVal',
    '412058091;ROMA;RM;',
    '403015146;MILANO;MI;',
    '401001999;VECCHIO COMUNE;TO;31/12/1990',
    '100000100;ITALIA;;',
    '100000216;FRANCIA;ES;',
  ].join('\r\n')

  it('separa Comuni e Stati dal codice', () => {
    const { comuni, stati } = parseLuoghi(csv, '2026-12-01')
    expect(comuni.map((c) => c.descrizione)).toEqual(['ROMA', 'MILANO', 'VECCHIO COMUNE'])
    expect(stati.map((s) => s.descrizione)).toEqual(['ITALIA', 'FRANCIA'])
    expect(comuni[0].provincia).toBe('RM')
  })

  it('segna i luoghi soppressi', () => {
    const { comuni } = parseLuoghi(csv, '2026-12-01')
    expect(comuni[2].soppresso).toBe(true)
    expect(comuni[0].soppresso).toBeUndefined()
  })

  it('accetta anche la virgola e le virgolette', () => {
    const { comuni } = parseLuoghi('codice,descrizione,provincia\n"412058091","ROMA","RM"', '2026-12-01')
    expect(comuni).toEqual([{ codice: '412058091', descrizione: 'ROMA', provincia: 'RM', soppresso: undefined }])
  })

  it('rifiuta file senza le colonne necessarie', () => {
    expect(() => parseLuoghi('a;b\n1;2', '2026-12-01')).toThrow(/Codice e Descrizione/)
  })
})

describe('parseDocumenti', () => {
  it('legge codice e descrizione', () => {
    expect(parseDocumenti('Codice;Descrizione\nIDENT;CARTA DI IDENTITA\'')).toEqual([
      { codice: 'IDENT', descrizione: "CARTA DI IDENTITA'" },
    ])
  })
})

describe('cercaLuoghi', () => {
  const luoghi = [
    { codice: '1', descrizione: 'FORLÌ' },
    { codice: '2', descrizione: 'SANTA MARIA A MONTE' },
    { codice: '3', descrizione: 'MONTE SAN SAVINO', soppresso: true },
    { codice: '4', descrizione: 'MONTEPULCIANO' },
  ]

  it('ignora accenti e maiuscole', () => {
    expect(cercaLuoghi(luoghi, 'forli').map((l) => l.codice)).toEqual(['1'])
  })

  it('mette prima chi inizia con il testo, i soppressi dopo', () => {
    expect(cercaLuoghi(luoghi, 'monte').map((l) => l.codice)).toEqual(['4', '3', '2'])
  })
})
