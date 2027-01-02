**Domanda di fondo.** Che cosa succede tra le persone quando si aggiunge una sola regola a un
gioco?

## 7.1 Perché il tavolo è un buon laboratorio

In un gioco digitale le regole stanno nel codice. In un gioco da tavolo stanno su un foglio, e
chi gioca deve applicarle. Questo le rende visibili, discutibili e soprattutto modificabili: per
cambiare una regola basta una frase.

È la differenza tra un motore sigillato e uno sul banco dell'officina. Il secondo si può smontare,
si può cambiare un pezzo e si può riaccendere per sentire se gira meglio.

Nel modulo 3 abbiamo letto un gioco come un designer. Nel modulo 4 ne abbiamo progettato uno. Qui
facciamo un passo in mezzo, più piccolo e più controllato: prendiamo un gioco che funziona, cambiamo
una cosa sola e guardiamo che cosa succede.

## 7.2 Elementi e reazioni

Un gioco da tavolo si può scrivere come una formula. Il gioco dell'oca è un percorso, un dado, i
turni e un traguardo. UNO è un mazzo, i turni, la gestione della mano e l'abbinamento della carta.
La [Chimica dei giochi da tavolo](https://play.proftecnologia.it/chimica-dei-giochi-da-tavolo)
raccoglie queste formule e mostra quali elementi compaiono spesso insieme.

La formula però non basta a spiegare un gioco. Il comportamento interessante nasce dall'incontro tra
gli elementi: lo chiamiamo **reazione**. È lo stesso passaggio che il modello MDA descrive tra
meccaniche e dinamiche (modulo 1): noi scriviamo le prime, le seconde emergono al tavolo.

| Elementi | Reazione che ci aspettiamo |
|---|---|
| Riserva comune + votazione | Il gruppo prova a darsi un limite |
| Accordi + scelta simultanea | Quello che si promette e quello che si fa possono non coincidere |
| Cooperativo + comunicazione limitata | Il problema non è la mossa giusta, è farla capire |
| Dado + spingi la fortuna | Fermarsi diventa una decisione |

Le reazioni non hanno tutte lo stesso grado di certezza. Alcune relazioni tra meccaniche sono
descritte nei manuali, altre le abbiamo viste in più giochi, altre sono solo ipotesi nostre.
L'[Alchimia da tavolo](https://play.proftecnologia.it/alchimia-da-tavolo) lo dichiara accanto a ogni
combinazione: ipotizzata, osservata, ricorrente o documentata.

!!! question "Che idea di apprendimento c'è dietro?"

    Chi smonta e rimonta un sistema lo capisce meglio di chi lo usa e basta. Lo studente che cambia una
    regola deve prevedere, controllare e correggersi. È un piccolo esperimento, con le persone al
    posto degli strumenti di misura.

## 7.3 Un gioco per provare: «Il pozzo del paese»

È un gioco originale, scritto per questo modulo. Ha due soli elementi: una riserva comune e una
scelta nascosta. Si gioca in 3, 4 o 5 persone, con 25 gettoni, un foglio e una matita.

1. Si mettono nel pozzo 5 gettoni a testa. Così è pieno, e non può contenerne di più.
2. Al «tre» ognuno mostra quanti gettoni vuole: 0, 1, 2 o 3.
3. Se la somma supera i gettoni nel pozzo, il pozzo si secca: nessuno prende niente e la partita
   finisce. Finisce anche se lo si svuota.
4. Altrimenti si tolgono i gettoni e si segna quanti ne ha presi ognuno.
5. Piove: si aggiunge metà dei gettoni rimasti, arrotondando per difetto.
6. Si gioca per 8 giri. Ce la fa chi arriva ad almeno 12 gettoni: possono riuscirci tutti, qualcuno
   o nessuno.

Prima di portare un gioco al tavolo conviene fare i conti. Qui sono semplici.

| Se tutti… | Che cosa succede |
|---|---|
| prendono sempre 3 | il pozzo si svuota al secondo giro |
| prendono sempre 2 | si secca al quarto giro in tre persone, al quinto in quattro o cinque |
| prendono sempre 1 | dura 8 giri, ma nessuno arriva a 12 |
| alternano 1 e 2, e all'ultimo giro prendono 3 | dura 8 giri e tutti arrivano a 12 |

Il gioco quindi si può vincere tutti insieme, ma bisogna coordinarsi. In silenzio è difficile, e la
tensione sta lì.

!!! example "Esempio — Il legame con il ciclo dell'acqua"

    MC-AMB-2-05, Il ciclo artificiale dell'acqua. Il pozzo si ricarica con la pioggia, e se il prelievo
    supera la ricarica il livello scende. Il modello è molto semplificato: nel gioco piove a ogni giro e
    in proporzione all'acqua rimasta, in una falda vera no. Chiedere alla classe di trovare queste
    differenze è già una buona domanda per il debriefing.

## 7.4 Una regola in più, un'ipotesi

Adesso si aggiunge **un solo** elemento. Due proposte pronte:

- **Parola.** Prima di ogni giro si parla per 30 secondi. Le promesse non obbligano nessuno.
- **Voto.** Prima di ogni giro si vota il massimo che si può prendere: 1, 2 o 3. Vince il numero più
  votato, in parità il più basso. Nessuno può superarlo.

Prima di giocare si scrive l'ipotesi, con la stessa forma del modulo 4: *se aggiungo…, mi aspetto
che…, lo vedo da…*. «Se aggiungo il voto, mi aspetto che il pozzo duri di più: lo vedo dal numero di
giri». «Il gioco diventa più bello» invece non è un'ipotesi utile, perché non dice che cosa contare.

Perché una regola sola? Se ne aggiungiamo due e il pozzo dura di più, non sappiamo quale ha
funzionato. È il principio di ogni prova tecnica: si varia un parametro e si tengono fermi gli altri.

??? abstract "Approfondimento — Un esperimento vero sulla stessa domanda"

    La domanda del pozzo ha una storia scientifica. Ostrom, Walker e Gardner (1992) hanno studiato in
    laboratorio gruppi che prelevano da una risorsa comune, confrontando tre condizioni: sola
    comunicazione, sole sanzioni, comunicazione e sanzioni insieme. È il precedente dello schema che usiamo
    qui, cioè stesso gioco e una condizione che cambia. Non è una prova che il nostro gioco funzioni
    in classe: quello va verificato.

## 7.5 Il confronto onesto

Giocate prima in silenzio, poi con il voto. Il pozzo dura di più. È merito del voto?

Non si sa. La seconda volta il gruppo conosce già il gioco. Per separare le due cause almeno in
parte, **metà dei tavoli comincia dal silenzio e metà dal voto**, poi si scambiano.

Resta il problema dei numeri piccoli, lo stesso del modulo 6. Se in tre tavoli su tre il voto fa
durare di più il pozzo, l'intervallo di confidenza al 95% va dal 44% al 100%: un buon indizio, non
una dimostrazione. Il [Laboratorio del bilanciamento](https://play.proftecnologia.it/laboratorio-bilanciamento)
fa questo conto per i vostri numeri e dice quante partite servirebbero.

| Possiamo scrivere | Non possiamo scrivere |
|---|---|
| «In tre tavoli su tre, con il voto il pozzo è durato di più» | «Il voto salva sempre il pozzo» |
| «Due tavoli hanno votato 3 al primo giro e si sono corretti al secondo» | «Gli studenti hanno capito la sostenibilità» |
| «L'ipotesi è confermata in questa prova, da ripetere» | «Il gioco è bilanciato» |

Il registro tiene insieme tutto: ipotesi, che cosa si è osservato, esito (confermata, smentita, non
si capisce ancora) e prossima modifica. Nel [Canvas](https://play.proftecnologia.it/game-design/progetta)
ha la stessa forma, e se arrivate dall'Alchimia l'ipotesi è già scritta.

## 7.6 Un laboratorio aperto a tutti

Cambiare una regola serve anche a togliere una barriera. Il principio è quello del modulo 4: la sfida
resta, cambia la strada.

| Barriera | Alternativa per tutti | Che cosa osserviamo comunque |
|---|---|---|
| Mostrare le dita nello stesso istante | Bigliettini coperti da 0 a 3 | La scelta fatta senza conoscere quella degli altri |
| Dimezzare in fretta | La pagina del corso alla LIM fa i conti | La lettura di quanta acqua resta |
| Parlare davanti al tavolo | Una proposta scritta, o una carta da indicare | L'accordo proposto |

La tabella è una proposta di progetto, non un risultato di ricerca.

Un'altra attenzione riguarda i patti traditi. Chi promette 1 e prende 3 sta usando una regola del
gioco. Si dice prima di cominciare, e nel debriefing si parla della regola, mai della persona.

## Riflessione finale

Aggiungere meccaniche è facile, e spesso peggiora il gioco. La domanda da tenere è un'altra: qual è la
regola più piccola che cambia davvero quello che le persone fanno? Quindi il docente che sperimenta
non cerca la combinazione più ricca. Cerca quella che sa spiegare.

## Portare in classe

- Giocate «Il pozzo del paese» in due versioni, con i tavoli divisi in due ordini diversi.
- Nel debriefing chiedete: a quale giro è cambiato qualcosa? Quale regola vi ha fatto scegliere così?
  Dove c'è un pozzo di tutti, fuori dal gioco?
- Fate inventare a ogni tavolo una sola regola nuova, con la sua ipotesi, e scambiatevi i giochi.

!!! success "In sintesi"

    1. Un gioco da tavolo ha le regole in vista: si può cambiare con una frase.
    2. Le reazioni nascono dall'incontro tra gli elementi, e non tutte sono ugualmente certe.
    3. Si aggiunge un elemento alla volta, con un'ipotesi scritta prima di giocare.
    4. L'ordine delle partite conta: metà dei tavoli comincia dalla versione nuova.
    5. Poche partite danno un indizio. L'esito può anche essere «non si capisce ancora».
