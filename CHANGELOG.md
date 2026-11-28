# Cronologia delle modifiche

## Bandiere dei campionati

- Aggiunta la bandiera del Paese (o l’icona dell’area per le competizioni internazionali) nelle intestazioni di entrambe le colonne.
- Il nome dell’area rimane visibile quando l’immagine manca.

## Colonna destra senza partite in programma

- La colonna destra mostra gli incontri in corso e conclusi. Le partite non ancora iniziate restano fuori dal giro delle pagine.
- Titolo e conteggio descrivono l’elenco effettivamente mostrato.

## Avvisi gol nella fascia superiore

- Spostato l’avviso GOL! nella testata. La fascia mostra squadre, stemmi, punteggio e, se disponibile, marcatore e minuto.
- Le due colonne restano visibili durante l’avviso e continuano a ruotare.

## Pagine a rotazione più rapida

- Il cambio pagina avviene ogni 10 secondi a sinistra e ogni 20 secondi a destra. L’aggiornamento dei risultati resta a 10 secondi.

## Capienza fino a 20 dirette e 25 incontri

- Ridotte righe e intestazioni per arrivare a venti dirette a sinistra e venticinque incontri per pagina a destra, in base allo spazio disponibile.
- Le quattro dirette prioritarie restano visibili. Il cambio pagina resta a 15 secondi a sinistra e 40 a destra.

## Ancora più incontri sulle due metà

- Portato il limite a tredici dirette a sinistra e diciotto incontri per pagina a destra, in base allo spazio occupato dai campionati.
- Ridotta l’altezza di righe e intestazioni. Restano le quattro dirette prioritarie e i cambi pagina indipendenti.

## Più partite visibili a colpo d’occhio

- Righe e intestazioni più compatte per mostrare fino a dieci dirette e fino a quattordici partite per pagina.
- Le quattro dirette prioritarie restano visibili a sinistra. Le altre partite in corso ruotano negli spazi rimasti ogni 15 secondi, con un contatore dedicato.
- Il programma calcola lo spazio occupato dalle intestazioni prima di impaginare gli incontri. Punteggi e minuti restano in evidenza.
- La selezione delle dirette distingue le principali leghe senior dalle omonime competizioni giovanili.

## Testo più grande per la TV

- Ingranditi i nomi delle squadre, i punteggi e gli stati in entrambe le metà del tabellone.
- I nomi lunghi possono occupare due righe. Restano i limiti di sei dirette principali e otto incontri per pagina.

## Download pubblico senza accesso

- Il BAT clona e aggiorna DirettaTV tramite l’indirizzo HTTPS pubblico, senza richiedere credenziali.
- Riconosce le copie locali con indirizzi GitHub HTTPS e SSH. Se la cartella principale contiene altro, usa `direttatv-pubblico` e lascia la cartella esistente intatta.

## Download e aggiornamento da GitHub

- Aggiunto `Scarica-DirettaTV.bat`, che installa Git se manca, clona il repository privato e aggiorna le copie già scaricate con avanzamento diretto del ramo `main`.

## Schermo diviso

- A sinistra, fino a sei dirette principali fisse, con priorità ai campionati fissati sulla sorgente e alle competizioni principali.
- A destra, l’elenco completo con un massimo di otto partite per pagina e il numero di pagina in alto. La rotazione di 40 secondi interessa soltanto la metà destra.
- Dimensioni delle righe costanti anche nei giorni affollati. Verificato un giro di 150 pagine con 1.200 incontri distinti.
- Conservati l’aggiornamento ogni 10 secondi e gli avvisi gol con marcatore quando disponibile.

## Ordinamento per stato

- Introdotte le sezioni In corso, In programma e Concluse, in quest’ordine.
- Raggruppati gli incontri per stato, area e campionato. Ordinati per orario gli incontri in programma di ogni gruppo.
- Indicata con «segue» la prosecuzione dello stesso blocco su un’altra pagina. Verificato un ciclo con 252 incontri senza duplicati o omissioni.

## Gol, marcatori e logo

- Aggiunto un riquadro animato con zoom, stemmi, punteggio e squadra che ha segnato. Gli avvisi simultanei sono mostrati in sequenza, anche per partite di altre pagine.
- Aggiunti il nome del marcatore e il minuto, associati al punteggio esatto del gol nel dettaglio Diretta.it. Previsto un ricaricamento quando il dettaglio arriva in ritardo.
- Sostituito il titolo testuale con il logo SVG Diretta.it fornito dall’utente.

## Tabellone grafite e giallo

- Adottati il tema grafite e giallo, gli stemmi e punteggi più grandi.
- Passaggio dalla schermata unica a un massimo di tre pagine adattive, con rotazione ogni 40 secondi.
- Portato l’aggiornamento degli eventi a 10 secondi.
- Aggiunta l’apertura automatica dei campionati chiusi su Diretta.it per acquisire anche le partite caricate all’espansione.

## Avvio locale su Windows

- Evoluzione da istantanea HTML e snippet a server locale autonomo. La fase intermedia con estensione è stata sostituita da una finestra sorgente controllata dal programma.
- Migliorata la compatibilità della pagina con browser Chromium meno recenti.
- Aggiunto l’avvio di Chrome a schermo intero sul secondo monitor. Attivate le protezioni standard del browser e introdotto un profilo temporaneo per il tabellone, così Chrome non chiede di ripristinare la sessione precedente.

## Prototipo iniziale

- Estratti 115 incontri e 32 competizioni dall’HTML fornito.
- Creato il primo tabellone 16:9 con campionati, squadre, stemmi, orari, punteggi e stati. Passaggio iniziale dalla paginazione a una schermata unica su richiesta.

Le versioni precedenti all’importazione in GitHub sono riepilogate in questa cronologia.

