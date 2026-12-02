import { describe, expect, it } from 'vitest'
import { busta, generaToken, inviaSchedine, ricevuta, valore, AlloggiatiError } from './soap.ts'

function fakeFetch(body: string, status = 200) {
  const calls: { headers: Record<string, string>; body: string }[] = []
  const f = (async (_url: string, init: RequestInit) => {
    calls.push({ headers: init.headers as Record<string, string>, body: String(init.body) })
    return new Response(body, { status })
  }) as unknown as typeof fetch
  return { f, calls }
}

const wrap = (inner: string) =>
  `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${inner}</soap:Body></soap:Envelope>`

describe('busta', () => {
  it('mette i parametri nel namespace del servizio ed esegue l’escape', () => {
    const x = busta('Send', [['Utente', 'a&b'], ['ElencoSchedine', ['r1', 'r<2']]])
    expect(x).toContain('<Send xmlns="AlloggiatiService"><Utente>a&amp;b</Utente>')
    expect(x).toContain('<ElencoSchedine><string>r1</string><string>r&lt;2</string></ElencoSchedine>')
  })
})

describe('valore', () => {
  it('ignora i prefissi di namespace', () => {
    expect(valore('<a:token>abc</a:token>', 'token')).toBe('abc')
  })
})

describe('generaToken', () => {
  it('legge il token e invia la SOAPAction giusta', async () => {
    const { f, calls } = fakeFetch(
      wrap('<GenerateTokenResponse xmlns="AlloggiatiService"><GenerateTokenResult><issued>2026-12-01T10:00:00</issued><expires>2026-12-01T11:00:00</expires><token>TOK</token></GenerateTokenResult><result><esito>true</esito></result></GenerateTokenResponse>'),
    )
    const s = await generaToken('U', 'P', 'K', f)
    expect(s).toEqual({ utente: 'U', token: 'TOK', scade: '2026-12-01T11:00:00' })
    expect(calls[0].headers.SOAPAction).toBe('"AlloggiatiService/GenerateToken"')
    expect(calls[0].body).toContain('<WsKey>K</WsKey>')
  })

  it('segnala credenziali errate', async () => {
    const { f } = fakeFetch(
      wrap('<GenerateTokenResponse xmlns="AlloggiatiService"><GenerateTokenResult /><result><esito>false</esito><ErroreCod>2</ErroreCod><ErroreDes>AUTENTICAZIONE_FALLITA</ErroreDes></result></GenerateTokenResponse>'),
    )
    await expect(generaToken('U', 'P', 'K', f)).rejects.toThrow(/AUTENTICAZIONE_FALLITA/)
  })
})

describe('inviaSchedine', () => {
  it('riporta schedine valide ed errori per riga', async () => {
    const { f } = fakeFetch(
      wrap(
        '<SendResponse xmlns="AlloggiatiService"><SendResult><esito>true</esito></SendResult><result><SchedineValide>1</SchedineValide><Dettaglio>' +
          '<EsitoOperazioneServizio><esito>true</esito></EsitoOperazioneServizio>' +
          '<EsitoOperazioneServizio><esito>false</esito><ErroreCod>12</ErroreCod><ErroreDes>SCHEDINA_CAMPO_NON_CORRETTO</ErroreDes><ErroreDettaglio>Data di Arrivo Errata</ErroreDettaglio></EsitoOperazioneServizio>' +
          '</Dettaglio></result></SendResponse>',
      ),
    )
    const r = await inviaSchedine({ utente: 'U', token: 'T' }, ['a', 'b'], 'Send', f)
    expect(r.schedineValide).toBe(1)
    expect(r.dettaglio).toHaveLength(2)
    expect(r.dettaglio[1]).toMatchObject({ esito: false, erroreCod: '12', erroreDettaglio: 'Data di Arrivo Errata' })
  })

  it('lancia un errore se il servizio rifiuta la chiamata', async () => {
    const { f } = fakeFetch(
      wrap('<SendResponse xmlns="AlloggiatiService"><SendResult><esito>false</esito><ErroreDes>TOKEN_NON_VALIDO</ErroreDes></SendResult></SendResponse>'),
    )
    await expect(inviaSchedine({ utente: 'U', token: 'T' }, ['a'], 'Send', f)).rejects.toBeInstanceOf(AlloggiatiError)
  })
})

describe('ricevuta', () => {
  it('restituisce il PDF in base64 senza spazi', async () => {
    const { f, calls } = fakeFetch(
      wrap('<RicevutaResponse xmlns="AlloggiatiService"><RicevutaResult><esito>true</esito></RicevutaResult><PDF>JVBE\nRi0x</PDF></RicevutaResponse>'),
    )
    expect(await ricevuta({ utente: 'U', token: 'T' }, '2026-11-29', f)).toBe('JVBERi0x')
    expect(calls[0].body).toContain('<Data>2026-11-29T00:00:00</Data>')
  })
})
