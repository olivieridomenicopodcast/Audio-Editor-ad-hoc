// Prova dell'export MP3: formato, frequenza, canali, bitrate, durata e somiglianza col suono originale.
// Serve un server locale sul repo (python3 -m http.server 8765), Playwright e ffmpeg/ffprobe (se mancano la prova si salta).
//   node scripts/prova-mp3.cjs
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
if (spawnSync('ffprobe', ['-version']).status !== 0) { console.log('ffprobe non trovato: prova MP3 saltata'); process.exit(0); }
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'mp3-'));
const SEC = 5;
function scriviWav(nome, sr, ch) {
  const n = sr * SEC, d = Buffer.alloc(n * ch * 2), mono = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const env = 0.5 + 0.4 * Math.sin(2 * Math.PI * 1.3 * i / sr);
    const l = env * (0.5 * Math.sin(2 * Math.PI * 220 * i / sr) + 0.3 * Math.sin(2 * Math.PI * 660 * i / sr));
    const r = env * (0.5 * Math.sin(2 * Math.PI * 330 * i / sr) + 0.3 * Math.sin(2 * Math.PI * 990 * i / sr));
    for (let c = 0; c < ch; c++) d.writeInt16LE(Math.round((c === 0 ? l : r) * 30000), (i * ch + c) * 2);
    mono[i] = ch === 1 ? l : (l + r) / 2;
  }
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(ch, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * ch * 2, 28); h.writeUInt16LE(ch * 2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  fs.writeFileSync(path.join(T, nome), Buffer.concat([h, d]));
  return mono;
}
const sonda = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels,bit_rate:format=duration', '-of', 'json', f]).toString());
/** somiglianza (correlazione normalizzata, migliore su un piccolo ritardo del codificatore) tra l'MP3 decodificato e l'originale */
function somiglianza(mp3, orig, sr) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', mp3, '-f', 's16le', '-ac', '1', '-ar', String(sr), '-'], { maxBuffer: 1 << 28 });
  const dec = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 2)); let best = 0;
  for (let lag = 0; lag <= 3000; lag += 1) {
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = sr; i < sr * 3; i += 5) { const x = orig[i] * 30000, y = dec[i + lag]; sxy += x * y; sxx += x * x; syy += y * y; }
    best = Math.max(best, sxy / Math.sqrt(sxx * syy));
  }
  return best;
}
let fallite = 0;
const verifica = (ok, msg) => { console.log((ok ? '  ok   ' : '  FALLITO ') + msg); if (!ok) fallite++; };

async function esporta(b, nomeFile, kbps) {
  const c = await b.newContext({ viewport: { width: 411, height: 844 }, acceptDownloads: true });
  const p = await c.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text()));
  await p.goto('http://localhost:8765/index.html?debug'); await p.waitForSelector('html[data-pronto]');
  await p.setInputFiles('#file', path.join(T, nomeFile)); await p.waitForTimeout(1200);
  await p.click('#esporta');
  await p.selectOption('#e-formato', 'mp3'); await p.selectOption('#e-kbps', String(kbps));
  const info = await p.textContent('#e-stima');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#e-vai')]);
  const out = path.join(T, 'out-' + nomeFile + '.mp3'); await dl.saveAs(out);
  return { p, out, nomeScaricato: dl.suggestedFilename(), info };
}

(async () => {
  const mS = scriviWav('stereo441.wav', 44100, 2), mM = scriviWav('mono48.wav', 48000, 1), m8 = scriviWav('voce8k.wav', 8000, 1);
  const b = await chromium.launch();

  console.log('Stereo 44,1 kHz a 192 kbps');
  let r = await esporta(b, 'stereo441.wav', 192); let s = sonda(r.out), st = s.streams[0];
  verifica(r.nomeScaricato.endsWith('.mp3'), `il file si chiama «${r.nomeScaricato}»`);
  verifica(st.codec_name === 'mp3' && st.sample_rate === '44100' && st.channels === 2, `mp3, ${st.sample_rate} Hz, ${st.channels} canali`);
  verifica(Math.abs(+st.bit_rate - 192000) < 4000, `bitrate ${st.bit_rate}`);
  verifica(Math.abs(+s.format.duration - SEC) < 0.1, `durata ${(+s.format.duration).toFixed(3)} s (attesa ${SEC})`);
  const sim = somiglianza(r.out, mS, 44100); verifica(sim > 0.98, `somiglianza con l'originale ${sim.toFixed(4)}`);
  verifica(/NON è identico/.test(r.info), 'la finestra avverte che l\'MP3 non è identico');
  verifica(!r.p.errs.length, 'nessun errore nella pagina ' + JSON.stringify(r.p.errs));

  console.log('Mono 48 kHz a 128 kbps');
  r = await esporta(b, 'mono48.wav', 128); s = sonda(r.out); st = s.streams[0];
  verifica(st.sample_rate === '48000' && st.channels === 1, `${st.sample_rate} Hz, ${st.channels} canale`);
  verifica(Math.abs(+st.bit_rate - 128000) < 4000, `bitrate ${st.bit_rate}`);
  const sim2 = somiglianza(r.out, mM, 48000); verifica(sim2 > 0.98, `somiglianza con l'originale ${sim2.toFixed(4)}`);

  console.log('Registrazione a 8 kHz (frequenza non supportata dall\'MP3: viene portata a 44,1 kHz)');
  r = await esporta(b, 'voce8k.wav', 128); s = sonda(r.out); st = s.streams[0];
  verifica(st.sample_rate === '44100' && Math.abs(+s.format.duration - SEC) < 0.15, `${st.sample_rate} Hz, durata ${(+s.format.duration).toFixed(3)} s`);
  verifica(!r.p.errs.length, 'nessun errore nella pagina ' + JSON.stringify(r.p.errs));

  console.log('Clip separate in zip: resta sempre WAV');
  const p = r.p; await p.click('#esporta'); await p.selectOption('#e-tipo', 'zip');
  verifica(await p.evaluate(() => document.querySelector('#e-formato').disabled && document.querySelector('#e-formato').value === 'wav'), 'con lo zip il formato è bloccato su WAV');
  await b.close(); fs.rmSync(T, { recursive: true, force: true });
  console.log(fallite ? `\n${fallite} prove FALLITE` : '\nTutte le prove dell\'MP3 passano.');
  process.exit(fallite ? 1 : 0);
})().catch((e) => { console.error('FALLITO', e); process.exit(1); });
