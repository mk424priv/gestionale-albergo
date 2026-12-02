# Gestionale Albergo-Ristorante

Applicazione **mobile-first** (PWA) per la gestione di una struttura che è
insieme **albergo** e **ristorante**: prenotazioni, incassi e magazzino.

> Progetto in sviluppo incrementale. Al momento è implementata la sezione
> **Albergo** (Fasi 1–2); la sezione **Ristorante** è predisposta ma vuota.

## Stato di avanzamento

| Fase | Contenuto | Stato |
|------|-----------|-------|
| 1 | Struttura app, menu hamburger, scelta Ristorante/Albergo | ✅ Fatto |
| 1b | Dashboard con mappa camere, struttura configurabile (base multi-struttura) | ✅ Fatto |
| 1c | Check-in ospiti e schedine Alloggiati Web (file .txt) | ✅ Fatto |
| 1d | Invio automatico Alloggiati Web dal server, con ricevuta | ⬜ Da fare |
| 2 | Prenotazioni: vista lista-per-giorno + nuova prenotazione | ✅ Fatto |
| 3 | Gestione Incassi (spese ricorrenti + entrate/uscite) | ⏳ In corso |
| 4 | Magazzino Virtuale (barcode/foto, acquisti ricorrenti) | ⬜ Da fare |
| 5 | Integrazione WhatsApp (lettura prenotazioni + conferma manuale) | ⬜ Da fare |

## Funzionalità attuali

### Dashboard e impostazioni

- All'apertura si vede la **dashboard**: indicatori del giorno (occupazione,
  arrivi, partenze) e **mappa delle camere** colorata per stato (libera, in
  arrivo, occupata, in partenza, cambio). Toccando una camera si vede l'ospite.
- Sotto la mappa, i riquadri delle altre sezioni (incassi, ristorante, spese,
  tasse, adempimenti, prezzi); quelli non ancora sviluppati sono segnati
  "In arrivo".
- **Impostazioni struttura**: dati anagrafici e fiscali, Comune/Regione, CIN,
  attività (albergo/ristorante) e l'elenco di camere e appartamenti con i
  posti letto. Nulla è più fisso nel codice: il prodotto può essere usato da
  altre strutture.

### Check-in e Alloggiati Web (art. 109 TULPS)

- **Check-in ospiti** da ogni prenotazione: tipo alloggiato (ospite singolo,
  capofamiglia, capogruppo, familiare, membro del gruppo), dati anagrafici,
  luogo di nascita, cittadinanza e documento, con la ricerca su Comuni e Stati
  delle **tabelle ufficiali** del portale (da importare nelle Impostazioni).
- Pagina **Adempimenti**: arrivi di oggi e di ieri con lo stato delle
  schedine, e il **file .txt nel tracciato ufficiale** (168 caratteri per
  riga) da caricare sul portale con "Invio file". Dopo il caricamento si
  segnano come inviate, con il numero di protocollo della ricevuta.
- La dashboard avvisa quando ci sono arrivi non ancora comunicati.

### Albergo

- **17 unità** distinte: 14 camere + 3 appartamenti.
- **Prenotazioni** in vista *Lista per giorno*: arrivi (check-in), partenze
  (check-out), ospiti presenti, e riepilogo disponibilità (libere/occupate).
- **Nuova prenotazione** con form (unità, ospite, date, contatti, note, stato),
  validazione date e blocco delle doppie prenotazioni sulla stessa unità.
- Stati prenotazione: Confermata · Opzione · In attesa · Da confermare
  (quest'ultimo riservato alla futura lettura da WhatsApp).
- Dati salvati localmente (localStorage). In una fase successiva si passerà a
  **Supabase** per login multi-utente e sincronizzazione tra dispositivi.

## Stack tecnologico

- **React + TypeScript + Vite**
- **Tailwind CSS v4**
- **React Router**
- **vite-plugin-pwa** (app installabile sulla home)
- Persistenza dati: localStorage (→ Supabase in roadmap)

## Avvio in locale

```bash
npm install
npm run dev
```

L'app sarà disponibile su `http://localhost:5173`.

Test:

```bash
npm test
```

Build di produzione:

```bash
npm run build
npm run preview
```

## Struttura del progetto

```
src/
  data/units.ts             # modello unità + configurazione iniziale (14 + 3)
  lib/dates.ts              # utility per le date
  lib/roomStatus.ts         # stato di una camera in un giorno (mappa dashboard)
  lib/alloggiati/           # schedine Alloggiati Web: modello, tracciato .txt, tabelle
  types.ts                  # modello Booking + stati
  store/struttura.tsx       # dati della struttura configurabili (Context + localStorage)
  store/bookings.tsx        # store prenotazioni (Context + localStorage)
  store/tabelle.tsx         # tabelle ufficiali Alloggiati (Comuni, Stati, documenti)
  layouts/AppLayout.tsx     # menu hamburger comune a tutte le sezioni
  components/               # componenti riutilizzabili (es. form prenotazione)
  pages/                    # Dashboard, Impostazioni, Ristorante, pagine Albergo
```

## Server (Supabase)

La cartella `supabase/` contiene il server, pronto ma non ancora collegato
all'app (che per ora salva sul dispositivo):

- `migrations/` — schema multi-struttura: strutture, membri con ruoli
  (titolare, reception, cameriere, commercialista), unità, prenotazioni,
  ospiti, invii e ricevute Alloggiati, tabelle ufficiali. Ogni tabella è
  protetta da RLS: si vedono solo i dati della propria struttura, e i dati
  personali degli ospiti solo da titolare e reception.
- `functions/alloggiati/` — funzione server per Alloggiati Web (SOAP):
  salva e verifica le credenziali (utente, password, WSKey nel Vault, mai sul
  telefono), invia le schedine degli arrivi di oggi o di ieri, scarica e
  archivia la ricevuta PDF, aggiorna le tabelle di Comuni, Stati e documenti.
- `functions/_shared/alloggiati/` — tracciato a 168 caratteri, client SOAP e
  parser delle tabelle, usati sia dal server sia dall'app.

Messa in linea (una volta creato il progetto Supabase):

```bash
supabase link --project-ref <ref>
supabase db push
supabase functions deploy alloggiati
```
