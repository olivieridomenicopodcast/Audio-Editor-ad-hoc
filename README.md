# Audio Editor ad hoc

Editor audio essenziale per il telefono (PWA), pensato per montare al volo e poi rifinire su Pro Tools.

**Funzioni:** taglio sul playhead · magnete (ripple + snap, come Shuffle/Slip) · fade con gli angoli della clip · crossfade · marcatori · accorcia le pause lunghe · annulla/ripristina · più progetti aperti a piacere · sincronizzazione dei progetti su GitHub (Push/Pull) · export WAV (16/24/32 bit), MP3 (128–320 kbps) o clip separate in zip.

Si apre da: https://olivieridomenicopodcast.github.io/Audio-Editor-ad-hoc/ (GitHub Pages da `main`).

Prova della logica: `node scripts/prova-modello.mjs`.

L'audio esce **identico** a come entra (WAV letti e scritti campione per campione, nessun effetto né ricampionamento): verificato con `node scripts/prova-neutro.cjs`.

L'export MP3 usa [lamejs](https://github.com/zhuker/lamejs), un port JavaScript di [LAME](https://lame.sourceforge.net) (LGPL-3.0), incluso senza modifiche in `vendor/`. L'MP3 è compresso: per un audio identico all'originale usa il WAV.
