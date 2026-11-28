# Sestine Filtrate

App web per generare sestine del SuperEnalotto (6 numeri da 1 a 90) che passano i filtri scelti.
Funziona nel browser e si installa sul telefono come app (PWA). Le estrazioni si aggiornano da sole ogni giorno.

**Importante.** Nessun filtro aumenta la probabilita' di vincere: ogni sestina ha la stessa probabilita' di uscire.
I filtri servono solo a ridurre il numero di sestine tra cui scegliere. Gioca solo quello che puoi permetterti di perdere.

## Messa in linea (una volta sola)

1. Crea un repository su GitHub (ad esempio `sestine-filtrate`) e carica tutti questi file, comprese le cartelle nascoste `.github`.
2. **Settings > Pages**: Source = *Deploy from a branch*, Branch = `main`, cartella `/ (root)`. Dopo un minuto l'app e' su `https://TUONOME.github.io/sestine-filtrate/`.
3. **Settings > Actions > General > Workflow permissions**: scegli *Read and write permissions* e salva.
4. **Actions > Aggiorna estrazioni > Run workflow**: lascia 45 giorni e premi il pulsante. Riempie lo storico.
5. Da quel momento il controllo gira ogni sera e ogni mattina. Se GitHub sospende l'automazione dopo molto tempo di inattivita', riattivala dalla scheda Actions.

## Usarla sul telefono

- **Come app, senza APK:** apri l'indirizzo in Chrome su Android e scegli *Aggiungi a schermata Home*.
- **Come APK:** vai su <https://www.pwabuilder.com>, incolla l'indirizzo dell'app, scegli Android e scarica il pacchetto. Sul telefono abilita l'installazione da fonti sconosciute e installa il file `.apk`. Per uso personale basta la firma di prova che PWABuilder prepara.
- **APK con i file dentro (Capacitor):** `npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android`, poi `npx cap init`, imposta `webDir` sulla cartella dell'app, `npx cap add android`, `npx cap sync` e apri `android/` con Android Studio per costruire l'APK. In questo caso `data/draws.json` va letto dall'indirizzo di GitHub Pages: cambia in `app.js` il percorso di `fetch` con l'indirizzo completo.

## Aggiornamento delle estrazioni

`scripts/update_draws.py` legge le pagine giornaliere di sisal.it (quelle con il testo "combinazione vincente del concorso numero ... : a, b, c, d, e, f") e aggiorna `data/draws.json`.

- Lo script usa solo Python standard, fa poche richieste distanziate di un secondo e funziona una volta al giorno.
- Non e' stato provato contro il sito dal vivo dall'ambiente in cui e' stato scritto: il lettore e' stato provato su testi reali di pagine Sisal (`python scripts/test_parse.py`). Se il sito cambia formato, il workflow fallisce e ti arriva la notifica di GitHub.
- Controlla i termini d'uso del sito della fonte prima di usarlo in modo continuativo. Se preferisci un'altra fonte, modifica `URL` e `PATTERN` nello script.
- **Aggiungere un'estrazione a mano, anche da telefono:** *Actions > Aggiorna estrazioni > Run workflow*, compila data (`2026-11-26`) e sei numeri.
- L'app permette anche di inserire a mano le estrazioni: restano salvate solo su quel telefono.

## Struttura

| File | A cosa serve |
|---|---|
| `index.html`, `app.js` | l'app |
| `filters.js` | **tutti i filtri**, senza codice della pagina |
| `data/draws.json` | storico delle estrazioni |
| `scripts/update_draws.py` | aggiorna lo storico |
| `tests/check-filters.js` | controllo automatico dei filtri |
| `manifest.webmanifest`, `sw.js`, `icons/` | installazione come app e uso senza rete |

## Aggiungere un filtro

1. Apri `filters.js`. Se il filtro ha bisogno di una nuova misura sulla sestina, aggiungila in `metrics()`.
2. Aggiungi un oggetto a `FILTERS` (i campi sono spiegati nel commento sopra la lista). Se vuoi che parta spento, metti `off: true`.
3. Esegui `node tests/check-filters.js`. Il controllo verifica che:
   - l'identificativo sia unico e la descrizione ci sia;
   - le soglie rientrino nei limiti e la misura sia sempre un numero;
   - con la soglia predefinita il filtro non tolga piu' del 95% delle sestine, ne' tutte;
   - con i filtri attivi di default restino almeno l'1% delle sestine.
4. Apri una pull request: lo stesso controllo gira in automatico (`tests.yml`).

Il controllo non giudica se un filtro "funziona" nel prevedere l'estrazione: in un'estrazione equa non esiste un filtro che lo faccia.

## Licenza

MIT. Sostituisci `<il tuo nome>` nel file `LICENSE`.
