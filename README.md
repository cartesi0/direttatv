# DirettaTV

Tabellone locale di risultati calcistici per Windows, pensato per una TV da 40 pollici o per un secondo monitor. La pagina si apre in Chrome a schermo intero e usa una finestra sorgente separata per leggere la home pubblica di Diretta.it.

## Avvio

1. Installa Python 3 e Google Chrome. Se disponibile, Edge viene usato come browser sorgente.
2. Scarica o clona il repository, quindi esegui `Avvia-tabellone.cmd` dalla cartella del progetto. Al primo avvio, lo script installa Playwright in un ambiente locale se manca.
3. Lascia aperta la finestra sorgente Diretta.it. Se il sito chiede il consenso ai cookie, puoi gestirlo lì.
4. Per fermare il programma, premi `Ctrl+C` nella finestra di avvio.

Il tabellone è disponibile su [127.0.0.1:17866](http://127.0.0.1:17866/). Chrome usa il secondo monitor quando è disponibile, altrimenti usa quello principale.

## Ordine e aggiornamenti

- Le sezioni seguono l’ordine **In corso**, **In programma**, **Concluse**. L’intervallo rientra tra le partite in corso.
- Ogni sezione raggruppa le partite per campionato e area geografica. Dentro ciascun campionato, le partite in programma sono ordinate per orario. Un campionato può comparire in più sezioni e ogni partita occupa una sola riga.
- Il tabellone usa da una a tre pagine in base allo spazio. Quando un campionato prosegue sulla pagina successiva nello stesso stato, l’intestazione riporta «segue». La rotazione avviene ogni 40 secondi e l’elenco si aggiorna ogni 10 secondi.
- Quando il punteggio aumenta durante una partita, compare l’avviso **GOL!** con zoom, stemmi e nuovo punteggio. Il programma aggiunge marcatore e minuto se li trova nel dettaglio della partita con quel punteggio. Se il dettaglio tarda, lo ricarica una volta.
- Il programma apre le sezioni chiuse della home attraverso i normali controlli del sito. Se la sorgente si ferma, il tabellone mostra un avviso e conserva l’ultimo elenco ricevuto.

## Sorgente

- `server.py` avvia il server su localhost, i browser e la lettura del dettaglio dei gol.
- `leggi-diretta.js` legge il DOM della home. `leggi-marcatore.js` legge il dettaglio pubblico della partita.
- `src/` contiene JavaScript, CSS e il logo SVG.
- `index.html` è la pagina pronta da usare, generata a partire da `src/`. Dopo una modifica alla grafica o al comportamento del tabellone, rigenerala con `python tools/build.py`.
- [Cronologia delle modifiche](CHANGELOG.md).

DirettaTV dipende dall’elenco e dai dettagli che Diretta.it rende disponibili nel browser. La disponibilità degli stemmi e dei marcatori varia per partita e campionato.

