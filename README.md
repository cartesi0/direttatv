# DirettaTV

Tabellone locale di risultati calcistici per Windows, pensato per una TV da 40 pollici o per un secondo monitor. La pagina si apre in Chrome a schermo intero e usa una finestra sorgente separata per leggere la home pubblica di Diretta.it.

## Avvio

1. Installa Python 3 e Google Chrome. Se disponibile, Edge viene usato come browser sorgente.
2. Scarica o clona il repository, quindi esegui `Avvia-tabellone.cmd` dalla cartella del progetto. Al primo avvio, lo script installa Playwright in un ambiente locale se manca.
3. Lascia aperta la finestra sorgente Diretta.it. Se il sito chiede il consenso ai cookie, puoi gestirlo lì.
4. Per fermare il programma, premi `Ctrl+C` nella finestra di avvio.

Il tabellone è disponibile su [127.0.0.1:17866](http://127.0.0.1:17866/). Chrome usa il secondo monitor quando è disponibile, altrimenti usa quello principale.

## Scaricare e aggiornare il programma

Metti [Scarica-DirettaTV.bat](Scarica-DirettaTV.bat) nella cartella scelta e fai doppio clic. Lo script crea la sottocartella `direttatv` o aggiorna una copia esistente sul ramo `main`. Se Git manca, lo installa tramite WinGet o apre l’installer ufficiale di Git per Windows. Il repository è pubblico e il download funziona senza accesso a GitHub. Se la cartella `direttatv` è occupata da un altro progetto, il BAT usa `direttatv-pubblico` e lascia intatta quella esistente.

Quando il download termina, apri `Avvia-tabellone.cmd` nella sottocartella. Per aggiornare in seguito, esegui di nuovo lo stesso BAT. In caso di modifiche locali incompatibili con l’aggiornamento, Git si ferma e mostra il motivo.

## Ordine e aggiornamenti

- **Dirette in corso, a sinistra.** Fino a venti partite visibili, intervallo incluso, raggruppate per campionato. Quattro incontri prioritari restano visibili, mentre gli altri girano ogni 10 secondi. La selezione dei quattro incontri fissi privilegia i campionati fissati su Diretta.it, poi Serie A, Serie B e le principali coppe europee, quindi le principali leghe inglese, spagnola, tedesca e francese. A parità di priorità vale l’ordine della sorgente.
- **In corso e concluse, a destra.** L’elenco mostra fino a venticinque partite per pagina, in base allo spazio occupato dalle intestazioni. L’indicatore «Pagina X / Y» è in alto e la pagina cambia ogni 20 secondi. Le partite in corso precedono quelle concluse. Gli incontri in programma compaiono al calcio d’inizio. Se un gruppo prosegue, la pagina successiva ripete l’intestazione con «segue».
- I punteggi delle due metà si aggiornano ogni 10 secondi. Le due metà ruotano in modo indipendente, a sinistra ogni 10 secondi e a destra ogni 20. Una partita in evidenza può comparire a sinistra e nella lista a destra. Le partite non si ripetono nella rotazione di destra finché l’elenco rimane invariato.
- Nei giorni affollati aumentano le pagine. Il numero di incontri su ogni pagina dipende anche da quanti campionati contiene. La dimensione dei punteggi resta costante.
- Quando il punteggio aumenta durante una partita, compare una fascia **GOL!** in alto con stemmi e nuovo punteggio. Le partite restano visibili e le due colonne continuano a ruotare. Il programma aggiunge marcatore e minuto se li trova nel dettaglio della partita con quel punteggio. Se il dettaglio tarda, lo ricarica una volta.
- Il programma apre le sezioni chiuse della home attraverso i normali controlli del sito. Se la sorgente si ferma, il tabellone mostra un avviso e conserva l’ultimo elenco ricevuto.

## Sorgente

- `server.py` avvia il server su localhost, i browser e la lettura del dettaglio dei gol.
- `leggi-diretta.js` legge il DOM della home. `leggi-marcatore.js` legge il dettaglio pubblico della partita.
- `src/` contiene JavaScript, CSS e il logo SVG.
- `index.html` è la pagina pronta da usare, generata a partire da `src/`. Dopo una modifica alla grafica o al comportamento del tabellone, rigenerala con `python tools/build.py`.
- [Cronologia delle modifiche](CHANGELOG.md).

DirettaTV dipende dall’elenco e dai dettagli che Diretta.it rende disponibili nel browser. Le intestazioni mostrano la bandiera o l’icona dell’area pubblicata da Diretta.it, quando disponibile. La disponibilità degli stemmi e dei marcatori varia per partita e campionato.

