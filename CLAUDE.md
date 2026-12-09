# Istruzioni per Claude Code – Audio Editor ad hoc

Rispondi in italiano. Proprietario: Niky (Domenico Olivieri).

- Git: Niky vuole che commit e push su `main` li faccia sempre Claude in autonomia, senza chiedere conferma. Non aprire pull request se non richiesto.
- Stessa identità visiva di DomePodcast Studio: colori e font **solo** da `assets/brand.css` (viola `#2E1976`, arancione `#EE8F4D`, giallo-arancio `#F4B162`, lilla `#A98BEE`; Staatliches per i titoli, Libre Baskerville per i testi). Nessun @import da internet.
- Tono dei testi: diretto e caldo, dai del tu.

## Roadmap del programma desktop («il mio Pro Tools personale»)
- **Fonte di verità:** il documento «Roadmap – il mio Pro Tools personale» (Claude Docs, privato di Niky): https://claude.ai/artifact/3zAYpUtVHXaW4HDpbqbK3R (id documento: `182d8e86-a58a-4bab-9a07-19a26d575664`). Contiene le tappe, la lista «Dove siamo» e le decisioni prese.
- **Quando Niky dice «iniziamo la prossima tappa»** (o simile): non fargli ricordare niente. Leggi il documento con gli strumenti dei Docs, trova la prima tappa non spuntata in «Dove siamo», spiega in due righe cosa farai, fallo, e **alla fine aggiorna il documento** (spunta la tappa, scrivi le decisioni prese e il prossimo passo) e lo stato qui sotto.
- Se in una sessione gli strumenti dei Docs non ci sono: dillo a Niky e usa lo stato qui sotto; non inventare lo stato delle tappe.
- **Stato (9 dicembre 2026):** roadmap scritta, nessuna tappa iniziata. Prossimo passo: **Tappa 0** (valutare SoundCraft e decidere la base). Decisioni prese: nessuna.
- Questo repository è la web app. Il programma desktop vivrà in un repository nuovo (da creare alla Tappa 1): quando esiste, copia lì questa sezione.

## Cos'è
PWA (si pubblica con GitHub Pages da `main`, cartella root) per **montare l'audio dal telefono** quando Niky è in giro: taglio, magnete (ripple + snap), crossfade, fade, marcatori, accorcia-pause, export WAV. Il lavoro vero (sonorizzazione, mix) lo fa poi su Pro Tools: l'app serve solo a risparmiare tempo sul montaggio. Non aggiungere effetti, mix o registrazione se Niky non li chiede.

## Struttura
- `index.html`, `app/app.css`, `sw.js`, `manifest.webmanifest`, `icons/`: la PWA.
- `app/modello.js`: logica di montaggio **pura** (clip, taglio, ripple, crossfade, fade, pause, annulla/ripristina). Nessun DOM, nessun audio: si prova in Node con `node scripts/prova-modello.mjs`.
- `app/audio.js`: Web Audio (decodifica, picchi, riproduzione, rendering offline, codifica WAV).
- `app/app.js`: timeline su canvas, gesti (pointer events), finestre, import/export.
- `app/idb.js`: progetti e file audio salvati sul telefono (IndexedDB: store `progetti`, `audio`, `progetto`=impostazioni). `app/zip.js`: zip senza compressione.
- `app/github.js`: sincronizzazione dei progetti con un repo GitHub (Push/Pull con token).
- `app/build.js`: numero di build (generato).

## Come funziona il montaggio
- Montaggio **non distruttivo**: una clip è un riferimento a un file (`src`, `off`, `dur`), l'audio originale non si tocca.
- Il **playhead è fisso al centro**, scorre la timeline (come BandLab). Taglio = porti il playhead nel punto e premi «Taglia».
- **Magnete** acceso: «Elimina» e il trim dei bordi chiudono il buco (le clip dopo scorrono a sinistra); spostando una clip o un bordo si aggancia a bordi di altre clip e playhead. Spento: tutto resta dov'è.
- **Il pulsante del magnete ha tre posizioni** (tocco breve): **Attacca** → **distanza a scelta** → **spento** → di nuovo Attacca. Lo stato è del progetto (`magnete` + `magneteDist`). **Pressione lunga** (mezzo secondo) = finestrella con la distanza, 0–1000 ms, passi di 5 ms, con tacche a 0 e a 150 (il cursore «scatta» entro ±7 ms); applicarla porta il magnete in modalità distanza. La distanza è una preferenza del **telefono** (`localStorage`, `aeah-dist-magnete`), di partenza **150 ms**; sul pulsante compare il numero solo in modalità distanza.
  - **Attacca** (o distanza a 0): ripple in diretta durante il trascinamento, clip attaccate del tutto.
  - **Distanza > 0**: un trim che ACCORCIA un bordo non sposta nulla mentre trascini; al rilascio `chiudiConDistanza` avvicina le clip dopo lasciando quello spazio (un solo passo di «annulla»). **«Elimina» fa lo stesso** (`elimina(..., distanza)`): il pezzo tolto è sostituito da uno spazio di quella durata. Se il pezzo tolto è più corto della distanza **non si sposta niente** (lo spazio resta più corto, non si allarga); gli spazi che c'erano già non si toccano mai; allungare un bordo resta un ripple in diretta. Lo spostamento a mano di una clip si aggancia ai bordi come prima.
- **Salto a inizio/fine della clip selezionata**: due pulsanti piccoli in basso a sinistra della timeline, di fianco al pulsante del fade sui tagli. Portano il cursore a `start` / `fine(clip)` della clip selezionata; senza clip selezionata sono disattivati.
- **Maniglie di trim** (rettangolini bianchi ai bordi della clip selezionata): il pulsante in basso a destra della timeline le porta in sequenza al centro → in basso → nascoste (preferenza in `localStorage`, `aeah-maniglie`). Il trim funziona solo dove la maniglia è visibile (al centro su tutta l'altezza del bordo, in basso solo nella fascia bassa, nascoste mai).
- **Fade**: angoli in alto della clip selezionata (sinistro = fade in, destro = fade out). Curva a potenza costante (seno/coseno).
- **Crossfade a X (come Audition)**: se due clip si sovrappongono (trascinandole a mano o con il trim dei bordi), nella zona in comune la prima sfuma via e la seconda entra, a potenza costante. Le dissolvenze sono **derivate dalla geometria** (`sovrapposizioni`, `fadeAutomatici` in `modello.js`): non si salvano, spariscono da sole se separi le clip. Una clip tutta dentro un'altra NON è un crossfade (suonano entrambe). Il pulsante «Crossfade» crea solo la sovrapposizione di N ms con la clip precedente.
- **Fade automatico sui tagli** (pulsante in basso a sinistra della timeline → finestrella con interruttore e durata 10–1000 ms, default 200 ms). Vale **solo per i tagli fatti da quando è acceso**: nel momento del taglio (`taglia`, trim dei bordi, `accorciaPause`) la durata in vigore viene **scritta sul bordo** della clip (`ftSx` = bordo sinistro, `ftDx` = destro, in secondi). I tagli vecchi (senza `ftSx/ftDx`) non cambiano mai, anche se poi si accende l'impostazione; cambiare la durata dopo non tocca i tagli già segnati. Il fade si vede/suona solo su un bordo tagliato dentro il file e **non continuo** con la clip vicina (`fadeVisibili` in `modello.js`): se tagli e lasci le metà attaccate non cambia nulla (niente buco di volume), compare quando si separano (es. tolto un respiro). Priorità su ogni bordo: crossfade a X > dissolvenza scelta a mano (>0) > fade sui tagli. Trascinare una maniglia fade a zero la porta a 1 ms (dissolvenza esplicita «nessuna»). L'impostazione (`fadeTaglio {attivo, ms, v2}`) è **del progetto** e viaggia col sync; i progetti nati prima restano spenti, i nuovi partono accesi a 200 ms. `v2` distingue il formato attuale da quello della build 14 (fade derivato per tutto il progetto): `migraFadeTaglio` scrive i segni sui bordi dei progetti «acceso» della build 14 così il loro suono non cambia.
- Su ogni taglio non continuo c'è un micro-declick di 3 ms (`DECLICK`) contro i click.
- Export: «un solo file» in **WAV** (16/24/32 bit) oppure **MP3** (128/192/256/320 kbps, `codificaMp3` in `audio.js`), oppure zip di clip separate (sempre WAV) + `posizioni.txt` (per ricomporle in Pro Tools). L'MP3 usa **lamejs 1.2.1 (LAME, LGPL-3.0)** in `vendor/lame.min.js`: file **non modificato**, caricato come file separato e **solo quando scegli MP3** (resta nella cache del service worker, quindi funziona offline); la finestra cita LAME (richiesto dalla licenza), la licenza sta in `vendor/LICENSE-lamejs.txt`. L'MP3 è compresso: NON è identico all'originale (la regola di neutralità vale per il WAV); frequenze diverse da 32/44,1/48 kHz vengono portate a 44,1 o 48 kHz. Max 2 canali. Prova: `node scripts/prova-mp3.cjs` (serve ffmpeg/ffprobe).

## Neutralità dell'audio (regola ferrea)
L'audio deve uscire **identico** a come entra: niente effetti, niente ricampionamenti nascosti, niente guadagni.
- I WAV (16/24/32 bit int, float32) si leggono con `leggiWav` in `app/audio.js`, **non** con `decodeAudioData` (Chrome converte i campioni con scale diverse tra positivi e negativi e può ricampionare). mp3/m4a/ecc. passano dal decodificatore del browser (sono già compressi: l'identità vale dal decodificato in poi).
- L'export **non usa il Web Audio**: `renderizzaDiretto` copia i campioni uno a uno alla frequenza del progetto (= quella del primo file). Dove non ci sono dissolvenze i campioni sono identici all'originale.
- Il micro-declick (3 ms) c'è solo sui bordi che hai tagliato tu; inizio/fine naturali dei file restano intatti.
- Codifica WAV: scala simmetrica ×32768 / ×8388608 (così la lettura→scrittura è esatta). Nessun dither.
- **Dopo ogni modifica a import/export/modello** esegui `node scripts/prova-neutro.cjs` (serve `python3 -m http.server 8765` nella cartella del repo): deve dire che le prove passano.

## Progetti multipli
- Un record per progetto in IndexedDB (`progetti`): clip, marcatori, sorgenti (nome, durata, canali, bytes), impostazioni. I file audio stanno nello store `audio`, **condivisi** tra progetti (la copia che l'app tiene per riaprirli; gli originali restano dove sono sul telefono).
- Si cambia progetto dal nome in alto a sinistra (elenco: apri, rinomina, duplica, elimina, nuovo). Aprendone uno si tiene in memoria solo l'audio che gli serve.
- Il vecchio formato (un solo progetto, chiave `corrente`) viene convertito al primo avvio.
- «aggiornato» cambia solo se cambiano clip, marcatori o nome (non per uno scorrimento): serve al sync.

## Sincronizzazione GitHub (scheda ⚙ Impostazioni)
- Sincronizza **solo i progetti** (`progetti/<id>.json` nel repo scelto), mai l'audio. Un solo commit per Push (API git data, come DomePodcast Studio).
- Push non sovrascrive un progetto che sul repo è più recente (lo segnala: fare prima Pull). Pull sostituisce solo se il remoto è più recente. I progetti cancellati qui si tolgono dal repo al Push successivo e il Pull non li riporta (`aeah-canc-v1`).
- Un progetto ripreso con Pull non ha l'audio: le clip risultano «file mancante» e l'export è bloccato finché non si reimportano i file **con lo stesso nome** (si ricollegano da soli).
- I dati arrivati dal repo si ripuliscono in `validaRegistro` prima di usarli.
- **Il token non va mai scritto nel repo, nei log o nei test**: sta solo in `localStorage` (`aeah-gh-v1`). Per provare il sync usa il finto server di `scripts/prova-sync.cjs` (l'indirizzo dell'API è il campo `api` di quella chiave).

## Numero di build
**Prima di OGNI commit** esegui: `sh scripts/aggiorna-build.sh && git add app/build.js`. Per l'app «build N» = numero di commit.

## Service worker (`sw.js`)
Stale-while-revalidate. Ogni file nuovo usato dall'app va aggiunto alla lista `FILE`.

## Verifiche prima di consegnare
`node scripts/prova-modello.mjs`, `node scripts/prova-neutro.cjs`, `node scripts/prova-sync.cjs`, `node scripts/prova-mp3.cjs` e una prova con Playwright (viewport da telefono, nessun errore in console; importa due WAV, taglia, elimina, crossfade, esporta).
