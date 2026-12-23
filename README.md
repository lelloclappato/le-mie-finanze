# Le Mie Finanze

App personale di finanza (conti correnti, entrate/uscite, debiti e crediti, pagamenti futuri, portafoglio investimenti) — pensata per uso **privato**, non pubblico.

Nata come [Claude Artifact](https://claude.ai) e portata in HTML/CSS/JS puro come **Progressive Web App (PWA)**, installabile sul telefono come un'app vera.

## Importante: dove vivono i tuoi dati

Tutti i dati che inserisci (conti, spese, debiti...) restano **solo nel browser del tuo telefono** (`localStorage`). Non vengono mai inviati a un server: questo repository contiene solo il codice dell'app vuota, mai le tue informazioni finanziarie.

Per lo stesso motivo: se disinstalli l'app o cancelli i dati del browser, i dati inseriti si perdono. Usa "Esporta backup (.json)" in fondo alla pagina: l'app te lo ricorda se l'ultimo backup ha più di 30 giorni. Il backup non contiene le chiavi API.

## Cosa fa

- **Entrate e uscite** per categoria, con periodi a scelta, import da CSV/Excel/PDF (anche export Trade Republic e Isybank) e controllo dei doppioni.
- **Giroconti e compravendita di titoli** restano fuori da entrate/uscite: aggiornano il saldo ma non contano come spese (categorie "Fuori dai totali", modificabili in "Gestisci categorie").
- **Mese per mese**: grafico degli ultimi 12 mesi, confronto delle categorie con il mese prima e **budget mensili** per categoria.
- **Patrimonio netto** (conti + portafogli + crediti − debiti) con **storico mensile** automatico e grafico.
- **Portafogli** con prezzo di carico (guadagno/perdita) e aggiornamento prezzi: crypto con CoinGecko, ETF europei con Alpha Vantage (ticker tipo `VWCE.DEX`), azioni USA con Twelve Data (convertite in euro).
- **Aspetto**: 4 temi (Verde, Blu notte, Scuro, Minimal) scelti in fondo alla pagina, sotto "Aspetto". Con "Auto" (l'opzione di default) l'app segue in automatico la modalità scura del telefono, anche dal vivo se la cambi mentre l'app è aperta.

## Pubblicare un aggiornamento

Basta caricare i file modificati su GitHub: dopo 1–2 minuti (il tempo che GitHub Pages pubblica) l'app sul telefono usa la nuova versione alla prima apertura con internet. Offline usa l'ultima versione salvata. Se modifichi `sw.js`, cambia anche il suo `CACHE_NAME` (es. `v4` → `v5`). Il numero di versione visibile in fondo alla pagina è `APP_VERSION` in `app.js`.

## Come installarla sul telefono

1. Apri l'URL di GitHub Pages di questo progetto nel browser del telefono (Safari su iPhone, Chrome su Android).
2. **iPhone (Safari):** tocca l'icona di condivisione (il quadrato con la freccia) → "Aggiungi a Home".
3. **Android (Chrome):** tocca il menu (⋮) → "Aggiungi a schermata Home" (o comparirà un banner automatico "Installa app").
4. L'app apparirà come icona sulla home, si aprirà a schermo intero senza barra del browser e funzionerà anche offline dopo il primo caricamento.

## Sviluppo locale

Non serve alcun build. Basta servire la cartella con un qualsiasi server statico (per il service worker serve un'origine `http://localhost` o HTTPS, non `file://`), ad esempio con l'estensione "Live Server" di VS Code, oppure con `npx serve` se hai Node installato.

## Telefono e computer: la sincronizzazione

In *Aspetto, backup e altro* c'è **Accedi con Google**: con lo stesso account sul telefono
e sul computer i dati restano uguali. Funziona così:

- i dati vanno in un file nella **cartella nascosta dell'app sul tuo Google Drive** (`appDataFolder`): non compare tra i file
  del Drive e l'app non può vedere nient'altro. Il permesso chiesto è solo `drive.appdata` (più `email`, per mostrare l'account);
- si sincronizza all'apertura, qualche secondo dopo ogni modifica, tornando sull'app e quando torna la connessione;
- l'accesso fatto dal browser dura **un'ora**: dopo, in cima alla pagina compare **Sincronizza** e basta un tocco. Intanto i dati restano
  salvati sul dispositivo, come sempre;
- ogni elemento (conto, movimento, debito, pagamento, posizione, categoria) ha la sua data di modifica: unendo due copie vince la più recente,
  e una cosa eliminata non "risorge" dall'altro dispositivo. La prima volta che un dispositivo con dati suoi si collega,
  l'app chiede se unirli a quelli dell'account o usare solo quelli dell'account;
- restano solo sul dispositivo: le chiavi API, il giorno dell'ultimo backup e la versione dei dati;
- i pagamenti futuri registrati in automatico hanno un id che dipende solo dal pagamento e dal giorno: se telefono e
  computer li registrano tutti e due, diventano un solo movimento. Il saldo di un conto modificato su due dispositivi
  mentre uno è senza connessione tiene l'ultima modifica.

Il codice è in `sincro/` (uguale in tutte le mie app: `registro.js` capisce cosa è cambiato e unisce le copie,
`google.js` fa l'accesso, `drive.js` legge e scrive il file, `sincro.js` mette insieme tutto) e in `sincronizzazione.js`
(cosa si sincronizza in questa app). L'ID client OAuth del progetto Google Cloud "Le mie app" è in `sincronizzazione.js`:
è pubblico. Il *client secret* non serve e non va mai messo nel codice.

## Interfaccia e animazioni (dalla v4.0)

- Quattro sezioni nella barra in basso (Riepilogo, Movimenti, Conti, Futuri) e il pulsante + per aggiungere un movimento da ovunque. L'elenco è in `VISTE` in `app.js`.
- Tutti i moduli si aprono in un pannello dal basso: `foglioAperto()` decide quale mostrare, `App.chiudiFoglio()` li chiude tutti. "Elimina" sta dentro il pannello della voce.
- Il giorno di un nuovo movimento parte da quello che si sta guardando: `dataDelPeriodo()`.
- Ciò che si trascina col dito usa `molla()` (in `app.js`), perché può essere fermato e invertito a metà. Numeri, barre, linee ed elenchi usano [Anime.js](https://animejs.com) 5.0.1 (licenza MIT), copiata in `librerie/` così funziona anche senza internet.
- Con "riduci movimento" attivo sul telefono, o se la libreria non si carica, l'app resta uguale ma ferma.
- Le date dei pagamenti si leggono con `giornoLocale()`: `new Date('2026-12-23')` in Italia è l'una di notte, e un pagamento in scadenza oggi veniva registrato il giorno dopo.

## Saldi dei conti (dalla v3.3)

Il saldo di un conto non è più un numero salvato che ogni operazione sposta: è sempre **saldo di partenza + entrate − uscite**
dei movimenti di quel conto. Prima, con telefono e computer sincronizzati, vinceva l'ultimo saldo salvato e i movimenti
aggiunti sull'altro dispositivo potevano non entrare nel saldo (a dicembre 2026 su Trade Republic mancavano così circa 1.090 €).
- **Giroconto** crea due movimenti "Giroconti" (fuori dai totali): uno in uscita e uno in entrata.
- **Modifica saldo** (tocca il saldo del conto) sposta solo il saldo di partenza: i movimenti restano.
- Al primo avvio della v3.3 il saldo di partenza viene ricavato dal saldo attuale: nessun numero cambia.
- Claude può allineare un conto al saldo vero dell'estratto conto con una voce "saldo" nella cassetta.

## La cassetta delle spese (scriverle a Claude in chat)

Scrivi a Claude, nel progetto Second Brain, una spesa come "12,50 Eurospin con Trade Republic": Claude la mette
in una "cassetta" e l'app la aggiunge da sola tra i movimenti (aggiornando il saldo del conto) la prossima volta
che la apri con internet. In cima alla pagina compare "Aggiunti da Claude" con l'elenco.

- La cassetta è il Worker Cloudflare **cassetta-finanza** (stesso account del ponte per Google), all'indirizzo
  `https://cassetta-finanza.debartologabriele2005-e41.workers.dev`. Il codice è in `cassetta/worker.js` e non contiene chiavi.
- Due chiavi segrete, impostate su Cloudflare: `CHIAVE_SCRIVI` (la usa Claude: può solo aggiungere spese) e
  `CHIAVE_LEGGI` (la usa l'app: si inserisce una volta in **Aspetto, backup e altro → Spese da Claude** e resta solo su quel dispositivo,
  fuori da backup e sincronizzazione). Sul secondo dispositivo non serve: i movimenti arrivano con la sincronizzazione.
- Ogni spesa ha un codice unico: se arriva due volte, o su due dispositivi insieme, non viene raddoppiata.
- L'app lascia nella cassetta solo i **nomi** dei conti e delle categorie (mai saldi o movimenti), così Claude usa quelli giusti.
  Una categoria che non esiste ancora viene creata.

Per pubblicarla la prima volta (Cloudflare → menu a sinistra):
1. **Storage e database → KV → Crea**: nome `cassetta-finanze`.
2. **Workers e Pages → Crea → Inizia con Hello World**: nome `cassetta-finanza` → Distribuisci → **Modifica codice** →
   incolla `cassetta/worker.js` → Distribuisci.
3. Nel Worker: **Impostazioni → Associazioni → Aggiungi → Spazio dei nomi KV**: nome variabile `CASSETTA`, spazio `cassetta-finanze`.
4. Nel Worker: **Impostazioni → Variabili e segreti → Aggiungi**, tipo *Segreto*: `CHIAVE_SCRIVI` e `CHIAVE_LEGGI`.

Oltre alle spese già fatte, Claude può mettere nella cassetta dei **pagamenti futuri** (per esempio una bolletta
arrivata per mail che si paga tra qualche giorno): l'app li aggiunge tra i Pagamenti futuri e il giorno della scadenza
li trasforma da soli in movimenti. Per non proporre doppioni, l'app lascia nella cassetta anche l'elenco dei pagamenti
futuri e i movimenti degli ultimi 60 giorni (data, importo, categoria, conto, nota).

**Controllo serale della posta**: ogni sera alle 21 un'attività programmata di Claude legge le mail degli ultimi giorni,
cerca bollette, fatture e ricevute e, se trova qualcosa di nuovo, manda una notifica con quello che ha letto e la proposta
(segnare la spesa o programmarla). Non scrive niente nella cassetta finché Gabriele non risponde di sì. Le mail già
controllate sono ricordate nella cassetta (`/visto`), così ognuna viene proposta una volta sola.

**Pagamenti con la carta, da soli**: sul telefono Android l'app MacroDroid legge le notifiche di Trade Republic e
ne manda il testo alla cassetta (`/notifica`). La cassetta ricava importo ed esercente e crea il movimento sul conto
Trade Republic; i bonifici e i pagamenti rifiutati vengono ignorati, e la stessa notifica arrivata due volte conta una volta.
L'app sceglie la categoria guardando come hai già classificato quell'esercente, poi le parole chiave; se non capisce
mette "Altro" con la scritta **Categoria da controllare**, e il controllo serale te li elenca. Puoi correggere
dall'app (tocca il movimento) o rispondendo alla notifica serale: la volta dopo quell'esercente va da solo nella categoria giusta.
Le ultime 40 notifiche ricevute restano visibili a Claude (`/elenco`, campo `notifiche`) per sistemare la lettura se Trade Republic cambia testo.

Il piano gratuito basta e avanza (100.000 letture e 1.000 scritture al giorno).
