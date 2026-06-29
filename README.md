# Gestionale Albergo-Ristorante

Applicazione **mobile-first** (PWA) per la gestione di una struttura che è
insieme **albergo** e **ristorante**: prenotazioni, incassi e magazzino.

> Progetto in sviluppo incrementale. Al momento è implementata la sezione
> **Albergo** (Fasi 1–2); la sezione **Ristorante** è predisposta ma vuota.

## Stato di avanzamento

| Fase | Contenuto | Stato |
|------|-----------|-------|
| 1 | Struttura app, menu hamburger, scelta Ristorante/Albergo | ✅ Fatto |
| 2 | Prenotazioni: vista lista-per-giorno + nuova prenotazione | ✅ Fatto |
| 3 | Gestione Incassi (spese ricorrenti + entrate/uscite) | ⏳ In corso |
| 4 | Magazzino Virtuale (barcode/foto, acquisti ricorrenti) | ⬜ Da fare |
| 5 | Integrazione WhatsApp (lettura prenotazioni + conferma manuale) | ⬜ Da fare |

## Funzionalità attuali (Albergo)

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

Build di produzione:

```bash
npm run build
npm run preview
```

## Struttura del progetto

```
src/
  data/units.ts             # le 17 unità (camere + appartamenti)
  lib/dates.ts              # utility per le date
  types.ts                  # modello Booking + stati
  store/bookings.tsx        # store prenotazioni (Context + localStorage)
  layouts/AlbergoLayout.tsx # menu hamburger + struttura sezione Albergo
  components/               # componenti riutilizzabili (es. form prenotazione)
  pages/                    # Home, Ristorante, e pagine Albergo
```
