// ZWECK: Prüfungen ohne Browser für den Ton (Runde 28, `node tests/ton.mjs`) gegen die Schnittstelle J (Protokoll R28)
//        mit einer strengen AudioContext-Attrappe: erstelleTon läuft, jedes Ereignis baut ≤ MAX_KNOTEN Knoten und räumt
//        auf, Stimmen-Deckel bei 50 Treffern in 1 s, aktualisiere legt keine Knoten an, stumm/Lautstärke wirken auf den
//        Hauptbus, verdeckter Tab staut nichts auf, Hörer, Grundschicht nur in der Brücke, Strom aus/an, Alarm nur beim
//        Wechsel, entsorge. R30: Bauplan-Prüfungen (Alarm = Rechteck/Sägezahn + Waveshaper, Treffer = Rauschen +
//        Tiefpuls, kein Sinus > 250 Hz) und Prüfstand (pruefstand.js rechnet echte Samples: Tonanteil, Obertöne,
//        Länge, Spitzenpegel je Ereignis und im Gefecht). --wav <ordner> schreibt die Klänge als WAV zum Vorhören.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
// WARUM streng: die Attrappe wirft wie ein Browser (exponentialRamp auf ≤ 0, nicht-endliche Werte, start() doppelt,
//        stop() vor start()) — so fallen Fehler auf, die man sonst erst beim Hören (oder nie) bemerkt.
import { erstelleTon, KLANG } from '../src/ton/ton.js';
import { MAX_KNOTEN, REZEPTE } from '../src/ton/rezepte.js';
import { PruefKontext, rechne, spitzeDb, laenge, bandAnteil, tonanteil, obertoene } from '../src/ton/pruefstand.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};

// ------------------------------------------------------------------ Attrappe
class Param {
  // verlauf: jeder gesetzte/geplante Wert (R30: Startfrequenz und „fällt die Tonhöhe?“ prüfbar)
  constructor(ctx, v) { this.ctx = ctx; this.v = v; this.verlauf = []; this.expRunter = 0; }
  get value() { return this.v; }
  set value(x) { this.v = x; this.verlauf.push(x); }
  #pruef(v, t) {
    if (!Number.isFinite(v) || !Number.isFinite(t)) throw new TypeError(`nicht endlich: ${v} @ ${t}`);
    if (t < 0) throw new RangeError('Zeit < 0');
    this.ctx.planung++;
  }
  setValueAtTime(v, t) { this.#pruef(v, t); this.value = v; return this; }
  linearRampToValueAtTime(v, t) { this.#pruef(v, t); this.value = v; return this; }
  exponentialRampToValueAtTime(v, t) { this.#pruef(v, t); if (v <= 0) throw new RangeError('exponentialRamp auf ≤ 0'); if (v < this.v) this.expRunter++; this.value = v; return this; }
  setTargetAtTime(v, t, k) { this.#pruef(v, t); if (!(k >= 0)) throw new RangeError('Zeitkonstante < 0'); this.value = v; return this; }
  cancelScheduledValues(t) { this.#pruef(0, t); return this; }
}
class Knoten {
  constructor(ctx, art) { this.ctx = ctx; this.art = art; this.ziele = new Set(); this.getrennt = false; ctx.alle.push(this); ctx.erzeugt++; }
  connect(z) {
    if (!(z instanceof Knoten) && !(z instanceof Param)) throw new TypeError('connect: kein Knoten/Param');
    this.ziele.add(z); this.getrennt = false; return z instanceof Knoten ? z : undefined;
  }
  disconnect() { this.ziele.clear(); this.getrennt = true; }
}
class Quelle extends Knoten {
  constructor(ctx, art) { super(ctx, art); this.gestartet = null; this.stopZeit = null; this.onended = null; ctx.quellen.push(this); }
  start(t = 0, off = 0) {
    if (this.gestartet !== null) throw new Error('InvalidStateError: start doppelt');
    if (!Number.isFinite(t) || !Number.isFinite(off) || off < 0) throw new RangeError('start: Zeit/Versatz');
    this.gestartet = t;
  }
  stop(t = 0) { if (this.gestartet === null) throw new Error('InvalidStateError: stop vor start'); if (!Number.isFinite(t)) throw new RangeError('stop'); this.stopZeit = t; }
}
class Puffer {
  constructor(k, n, sr) { if (!(n > 0) || !(k > 0)) throw new RangeError('Puffer'); this.numberOfChannels = k; this.length = n; this.sampleRate = sr; this.duration = n / sr; this.d = Array.from({ length: k }, () => new Float32Array(n)); }
  getChannelData(i) { return this.d[i]; }
}
class Attrappe {
  constructor() {
    this.currentTime = 0; this.sampleRate = 48000; this.state = 'suspended';
    this.alle = []; this.quellen = []; this.erzeugt = 0; this.planung = 0;
    this.destination = new Knoten(this, 'ziel');
    const P = () => new Param(this, 0);
    this.listener = { positionX: P(), positionY: P(), positionZ: P(), forwardX: P(), forwardY: P(), forwardZ: P(), upX: P(), upY: P(), upZ: P() };
  }
  resume() { if (this.state !== 'closed') this.state = 'running'; return Promise.resolve(); }
  suspend() { if (this.state !== 'closed') this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { const n = new Knoten(this, 'gain'); n.gain = new Param(this, 1); return n; }
  createOscillator() { const n = new Quelle(this, 'osc'); n.type = 'sine'; n.frequency = new Param(this, 440); n.detune = new Param(this, 0); return n; }
  createBufferSource() { const n = new Quelle(this, 'puffer'); n.buffer = null; n.loop = false; n.playbackRate = new Param(this, 1); return n; }
  createBiquadFilter() { const n = new Knoten(this, 'filter'); n.type = 'lowpass'; n.frequency = new Param(this, 350); n.Q = new Param(this, 1); n.gain = new Param(this, 0); return n; }
  createConvolver() { const n = new Knoten(this, 'hall'); n.buffer = null; n.normalize = true; return n; }
  createDynamicsCompressor() { const n = new Knoten(this, 'begrenzer'); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param(this, 0); return n; }
  createPanner() { const n = new Knoten(this, 'panner'); n.positionX = new Param(this, 0); n.positionY = new Param(this, 0); n.positionZ = new Param(this, 0); return n; }
  createWaveShaper() { const n = new Knoten(this, 'former'); n.curve = null; return n; }
  createAnalyser() { const n = new Knoten(this, 'analyse'); n.fftSize = 2048; n.getFloatTimeDomainData = (a) => a.fill(0); return n; }
  createBuffer(k, n, sr) { return new Puffer(k, n, sr); }
  /** Zeit vorrücken; Quellen, deren Stopp-Zeit erreicht ist, melden onended (wie im Browser, einmal). */
  vergeht(s) {
    this.currentTime += s;
    for (const q of this.quellen) if (q.stopZeit !== null && q.stopZeit <= this.currentTime && !q.gemeldet) { q.gemeldet = true; q.onended?.(); }
  }
}
let letzteAttrappe = null;
function Kontext() { letzteAttrappe = new Attrappe(); return letzteAttrappe; }

const DT = 1 / 60;
const lauf = (ton, ctx, sek, lage) => { for (let i = 0; i < Math.round(sek / DT); i++) { ctx.vergeht(DT); ton.aktualisiere(DT, lage); } };
const ROT = { flakRate: 1, alarm: 'rot', schaden: 1, stromAus: false };
const RUHE = { flakRate: 0, alarm: 'gruen', schaden: 0, stromAus: false };

// ------------------------------------------------------------------ Prüfstand (R30): echte Samples, mono
// WARUM: „klingt wie ein Glockenspiel“ lässt sich messen — Tonanteil (Energie in scharfen Teiltönen), Obertöne,
// Bandenergie, Länge. Spitzen am Ausgang über ein Modell des Browser-Begrenzers (Schätzung, siehe pruefstand.js).
// `node tests/ton.mjs --wav <ordner>` schreibt die gerechneten Klänge zusätzlich als WAV (zum Vorhören ohne Spiel).
const WAV = (() => { const i = process.argv.indexOf('--wav'); return i > 0 ? (process.argv[i + 1] || 'ton-wav') : null; })();
function schreibeWav(name, x, sr) {
  mkdirSync(WAV, { recursive: true });
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  writeFileSync(join(WAV, name + '.wav'), b);
}
/** Ein Ton mit Prüfstand-Kontext; drehbuch: [[zeit s, (ton) => …], …]; danach bis `sek` rechnen. */
async function pruefLauf(drehbuch, sek, { bruecke = false, lage = RUHE } = {}) {
  const ctx = new PruefKontext();
  const ton = erstelleTon({ AudioKontext: function () { return ctx; }, dokument: null });
  await ton.start(); ton.inBruecke(bruecke);
  const stimmen = [], alle = () => Object.values(ton.test.stimmen).flat();
  let z = 0;
  for (let i = 0; i < Math.round(sek / DT); i++) {
    for (const [tz, f] of drehbuch) if (tz >= z && tz < z + DT) { const vor = alle(); f(ton); for (const s of alle()) if (!vor.includes(s)) stimmen.push(s); }
    ctx.vergeht(DT); z += DT; ton.aktualisiere(DT, lage);
  }
  const r = rechne(ctx, ctx.destination, sek, [ton.test.master, ...stimmen.map((s) => s.aus)]);
  return { ctx, ton, aus: r.aus, vor: r.abgriff[0], trocken: r.abgriff.slice(1), sr: ctx.sampleRate };
}
async function pruefstand() {
  const t0 = performance.now(), sr = new PruefKontext().sampleRate;
  const faelle = [['knopf', 1], ['schalter', 1], ['posten', 1], ['aufstehen', 1], ['schritt', 1], ['wegpunkt', 1], ['prio', 1], ['meldung', 1],
    ['treffer', 0.25], ['treffer', 0.55], ['treffer', 1], ['alarm', 1], ['alarm', 2]];
  const m = {};
  let maxAus = -Infinity, maxVor = -Infinity, wo = '';
  for (const [name, st] of faelle) {
    const r = await pruefLauf([[0.05, (t) => t.ereignis(name, st)]], 4.5);
    const x = r.trocken[0], k = `${name}(${st})`;
    let e = 0; for (const v of x) e += v * v;
    m[k] = { e, laenge: laenge(x, sr), ton: tonanteil(x, sr), ober: obertoene(x, sr), tief: bandAnteil(x, sr, 0, 120, 0, 0.3),
             krach: bandAnteil(x, sr, 1500, 8000, 0, 0.3), riesel: bandAnteil(x, sr, 1500, 8000, 0.25, 2), aus: spitzeDb(r.aus), vor: spitzeDb(r.vor) };
    if (m[k].aus > maxAus) { maxAus = m[k].aus; wo = k; }
    maxVor = Math.max(maxVor, m[k].vor);
    if (WAV) schreibeWav(k.replace(/[()]/g, '_'), r.aus, sr);
  }
  const f2 = (x) => x.toFixed(2), db = (x) => x.toFixed(1) + ' dB';
  zeile('Prüfstand: Tonanteil je Klang (Info)', 'Glocke ≈ 0,9', Object.entries(m).map(([k, v]) => `${k.replace(/\(1\)$/, '')} ${f2(v.ton)}`).join(' · '), true, false);
  const T = ['treffer(0.25)', 'treffer(0.55)', 'treffer(1)'].map((k) => m[k]);
  zeile('Treffer: Tonanteil (alt R29: 0,71–0,73)', '≤ 0,15', T.map((v) => f2(v.ton)).join(' / '), T.every((v) => v.ton <= 0.15));
  zeile('Treffer: Tiefpuls (Anteil < 120 Hz in 0,3 s)', '≥ 0,3', T.map((v) => f2(v.tief)).join(' / '), T.every((v) => v.tief >= 0.3));
  zeile('Treffer: Krachen (Anteil 1,5–8 kHz in 0,3 s)', '≥ 0,03', T.map((v) => f2(v.krach)).join(' / '), T.every((v) => v.krach >= 0.03));
  zeile('Treffer: Länge (−40 dB) wächst mit Stärke', 'leicht < mittel < schwer', T.map((v) => f2(v.laenge) + ' s').join(' < '), T[0].laenge < T[1].laenge && T[1].laenge < T[2].laenge);
  const rie = T.map((v) => v.riesel * v.e);
  zeile('Treffer: Rieseln (1,5–8 kHz nach 0,25 s) wächst', 'leicht < mittel < schwer', rie.map((e) => (10 * Math.log10(e + 1e-12)).toFixed(1) + ' dB').join(' < '), rie[0] < rie[1] && rie[1] < rie[2]);
  const mech = ['schalter(1)', 'aufstehen(1)', 'schritt(1)'];
  zeile('Mechanik (Schalter/Aufstehen/Schritt): Tonanteil', '≤ 0,15', mech.map((k) => f2(m[k].ton)).join(' / '), mech.every((k) => m[k].ton <= 0.15));
  const el = ['knopf(1)', 'wegpunkt(1)', 'prio(1)', 'meldung(1)'];
  zeile('Pult-Summer: kurz statt klingend (Länge −40 dB)', '≤ 0,35 s', el.map((k) => f2(m[k].laenge)).join(' / '), el.every((k) => m[k].laenge <= 0.35));
  zeile('Alarm Gelb/Rot: Obertöne (alt R29: 4 / 10)', '≥ 12', `${m['alarm(1)'].ober} / ${m['alarm(2)'].ober}`, m['alarm(1)'].ober >= 12 && m['alarm(2)'].ober >= 12);
  zeile('Alarm Gelb/Rot: Länge', '≥ 1,5 / 2,5–4,5 s', `${f2(m['alarm(1)'].laenge)} / ${f2(m['alarm(2)'].laenge)} s`, m['alarm(1)'].laenge >= 1.5 && m['alarm(2)'].laenge >= 2.5 && m['alarm(2)'].laenge <= 4.5);
  zeile('Spitze je Ereignis vor Begrenzer (max)', 'Info', db(maxVor), true, false);
  zeile('Spitze je Ereignis am Ausgang (Schätzung, max)', '< −1 dBFS', `${db(maxAus)} (${wo})`, maxAus < -1);

  // Ducking wächst mit der Stärke (Wert 0,1 s nach dem Treffer, wie der Browser ihn meldet)
  const duck = [];
  for (const st of [0.15, 0.5, 1]) {
    const r = await pruefLauf([[0.05, (t) => t.ereignis('treffer', st)]], 0.2);
    r.ctx.currentTime = 0.17; duck.push(r.ton.test.duck.gain.value);
  }
  zeile('Ducking 0,1 s nach Treffer 0,15 / 0,5 / 1', '1 > … > ≈ 0,3', duck.map(f2).join(' / '), duck[0] > 0.99 && duck[1] < duck[0] && duck[2] < duck[1] && duck[2] < 0.4);

  // Gefecht: Grundschicht (Rot, Flak, Schaden) + Alarm Rot + vier Treffer + Bedienung zugleich
  const g = await pruefLauf([[0.1, (t) => t.ereignis('alarm', 2)], [0.6, (t) => t.ereignis('treffer', 1)], [0.62, (t) => t.ereignis('knopf')],
    [1.1, (t) => t.ereignis('treffer', 0.8, { x: 3, y: 2, z: 1 })], [1.4, (t) => t.ereignis('treffer', 1)], [1.9, (t) => t.ereignis('treffer', 0.55)]], 4,
    { bruecke: true, lage: { flakRate: 1, alarm: 'rot', schaden: 1, stromAus: false } });
  if (WAV) schreibeWav('gefecht', g.aus, sr);
  zeile('Gefecht (Grund+Alarm+4 Treffer): Spitze vor Begrenzer', 'Info', db(spitzeDb(g.vor)), true, false);
  zeile('Gefecht: Spitze am Ausgang (Schätzung)', '< −1 dBFS', db(spitzeDb(g.aus)), spitzeDb(g.aus) < -1);
  // Wie oft greift die Sicherung? (Anteil der Samples über dem Knie — soll selten sein, sonst klingt es gequetscht)
  const knie = KLANG.mix.sicherung.knie; let ueber = 0; for (const v of g.aus) if (Math.abs(v) > knie) ueber++;
  zeile('Gefecht: Samples im Knie der Sicherung', '≤ 1 %', (ueber / g.aus.length * 100).toFixed(2) + ' %', ueber / g.aus.length <= 0.01);
  zeile('Prüfstand-Rechenzeit', '≤ 40 s', ((performance.now() - t0) / 1000).toFixed(1) + ' s' + (WAV ? ` · WAV → ${WAV}` : ''), performance.now() - t0 < 40000, false);
}

let ausnahme = null;
try {
  // ---------------------------------------------------------------- A: ohne start
  const ton = erstelleTon({ AudioKontext: Kontext, dokument: null });
  const vorStart = ton.ereignis('knopf') === false && !ton.an && letzteAttrappe === null;
  ton.aktualisiere(DT, ROT); ton.inBruecke(true); ton.setzeLautstaerke(0.7); ton.stumm(false);
  zeile('vor start(): still, kein AudioContext', 'ja', vorStart && letzteAttrappe === null ? 'ja' : 'nein', vorStart && letzteAttrappe === null);

  // ---------------------------------------------------------------- B: start
  const ok = await ton.start();
  const ctx = letzteAttrappe;
  zeile('start(): Kontext läuft, an', 'running/true', `${ctx.state}/${ton.an}`, ok && ctx.state === 'running' && ton.an);
  const fest = ctx.erzeugt;
  zeile('feste Knoten (Mischung + Grundschicht)', '≤ 110', `${fest} (Grundschicht ${ton.messe().grundKnoten})`, fest <= 110);
  const ohneNaN = ctx.alle.every((n) => !n.gain || Number.isFinite(n.gain.value));
  zeile('Pegel nach Aufbau endlich', 'ja', ohneNaN ? 'ja' : 'nein', ohneNaN);
  zeile('Lautstärke vor start übernommen', (0.7 * KLANG.mix.gesamt).toFixed(3), ton.test.master.gain.value.toFixed(3), Math.abs(ton.test.master.gain.value - 0.7 * KLANG.mix.gesamt) < 1e-9);
  ton.setzeLautstaerke(1);

  // ---------------------------------------------------------------- C: jedes Ereignis
  const faelle = [
    ['knopf', 1], ['schalter', 1], ['posten', 1], ['aufstehen', 1], ['schritt', 1], ['wegpunkt', 1], ['prio', 1], ['meldung', 1],
    ['treffer', 0.2], ['treffer', 1], ['flackern', 0.8], ['stromausfall', 1.2], ['stromAn', 1], ['alarm', 2], ['alarm', 1], ['alarm', 0],
  ];
  const bau = {};
  let maxK = 0, schlimmster = '', allesWeg = true, offenNach = '', maxDauer = { bedienung: 0, ereignis: 0, alarm: 0 };
  for (const mitOrt of [false, true]) {
    for (const [name, s] of faelle) {
      const vor = ctx.alle.length;
      const ort = mitOrt ? { x: 1.5, y: 1.1, z: 2.4 } : null;
      ton.ereignis(name, s, ort);
      const neu = ctx.alle.slice(vor), n = neu.length;
      if (!mitOrt) bau[`${name}(${s})`] = neu;
      if (n > maxK) { maxK = n; schlimmster = `${name}(${s})${mitOrt ? '+ort' : ''}`; }
      for (const b in ton.test.stimmen) for (const st of ton.test.stimmen[b]) if (st.knoten[0] === neu[0]) maxDauer[b] = Math.max(maxDauer[b], st.ende - ctx.currentTime);
      lauf(ton, ctx, 5, RUHE);
      const rest = neu.filter((k) => !k.getrennt).length + neu.filter((k) => k.gestartet !== undefined && k.stopZeit === null).length;
      if (rest) { allesWeg = false; offenNach += `${name}:${rest} `; }
    }
  }
  zeile('Knoten je Ereignis (max)', `≤ ${MAX_KNOTEN}`, `${maxK} (${schlimmster})`, maxK <= MAX_KNOTEN);
  zeile('nach 5 s alles getrennt + gestoppt', 'ja', allesWeg ? 'ja' : offenNach, allesWeg);
  zeile('Stimmen nach dem Durchlauf', '0', Object.values(ton.messe().stimmen).join('/'), ton.messe().knoten === 0);
  zeile('Dauer Bedienklang (max)', '≤ 0,6 s', maxDauer.bedienung.toFixed(2) + ' s', maxDauer.bedienung <= 0.6);
  zeile('Dauer Treffer (max)', '≤ 3 s', maxDauer.ereignis.toFixed(2) + ' s', maxDauer.ereignis <= 3);
  zeile('Dauer Alarm Rot', '≤ 4,5 s', maxDauer.alarm.toFixed(2) + ' s', maxDauer.alarm <= 4.5 && maxDauer.alarm > 2);
  // R30 Bauplan-Prüfungen (Nutzer: „Glockenspiel“ → echter Alarm, echte Einschläge)
  const oscs = (k) => k.filter((x) => x.art === 'osc'), hat = (k, art) => k.filter((x) => x.art === art).length;
  for (const a of ['alarm(1)', 'alarm(2)']) {
    const k = bau[a], typen = new Set(oscs(k).map((o) => o.type));
    const ok = (typen.has('sawtooth') || typen.has('square')) && hat(k, 'former') > 0;
    zeile(`${a === 'alarm(1)' ? 'Alarm Gelb' : 'Alarm Rot'}: Rechteck/Sägezahn + Waveshaper`, 'ja', `${[...typen].join('+')} · ${hat(k, 'former')} Former`, ok);
  }
  for (const a of ['treffer(0.2)', 'treffer(1)']) {
    const k = bau[a], tief = oscs(k).filter((o) => o.type === 'sine' && o.frequency.verlauf[0] <= 160 && o.frequency.expRunter > 0);
    zeile(`${a}: Rauschen + Tiefpuls (Sinus ≤ 160 Hz, fällt)`, '≥ 2 Rauschen · ≥ 1 Puls', `${hat(k, 'puffer')} Rauschen · ${tief.length} Puls`, hat(k, 'puffer') >= 2 && tief.length >= 1);
  }
  // WARUM diese Regel: Sinus/Dreieck über 250 Hz mit Hüllkurve = Glocke. Tiefe Sinus-„Tocks“ (Taster, Schritt, Druckstoß) bleiben erlaubt.
  const glocken = [];
  for (const [a, k] of Object.entries(bau)) for (const o of oscs(k)) if ((o.type === 'sine' || o.type === 'triangle') && Math.max(...o.frequency.verlauf) > 250) glocken.push(`${a}:${o.type} ${Math.round(Math.max(...o.frequency.verlauf))} Hz`);
  zeile('kein Sinus/Dreieck > 250 Hz in Ereignis-Klängen', '0', glocken.length ? glocken.join(', ') : '0', glocken.length === 0);
  const unbekannt = ton.ereignis('gibtsnicht') === false;
  zeile('unbekanntes Ereignis', 'false, kein Fehler', unbekannt ? 'false' : 'true', unbekannt);
  const jedesRezept = Object.keys(REZEPTE).every((r) => ton.messe().zaehler.je[r] > 0);
  zeile('jedes Rezept mindestens einmal gebaut', 'ja', jedesRezept ? 'ja' : Object.keys(REZEPTE).filter((r) => !ton.messe().zaehler.je[r]).join(','), jedesRezept);

  // ---------------------------------------------------------------- D: Stimmen-Deckel
  let maxAktiv = 0, maxListe = 0, maxLebend = 0;
  const z0 = { ...ton.messe().zaehler };
  const r = (() => { let s = 7; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();
  for (let i = 0; i < 50; i++) {
    ton.ereignis('treffer', 0.2 + r() * 0.8, i % 3 ? null : { x: -4, y: 2, z: 1 });
    const liste = ton.test.stimmen.ereignis;
    maxAktiv = Math.max(maxAktiv, liste.filter((s) => s.aktiv).length);
    maxListe = Math.max(maxListe, liste.length);
    maxLebend = Math.max(maxLebend, ton.messe().knoten);
    ctx.vergeht(0.02); ton.aktualisiere(0.02, ROT);
  }
  const zd = ton.messe().zaehler;
  zeile('50 Treffer in 1 s: aktive Stimmen (max)', `≤ ${KLANG.mix.deckel.ereignis}`, maxAktiv, maxAktiv <= KLANG.mix.deckel.ereignis);
  zeile('50 Treffer in 1 s: Stimmen inkl. Abblenden (max)', `< ${KLANG.mix.deckel.ereignis * 2}`, maxListe, maxListe < KLANG.mix.deckel.ereignis * 2);
  zeile('50 Treffer in 1 s: lebende Ereignis-Knoten (max)', `≤ ${KLANG.mix.deckel.ereignis * 2 * MAX_KNOTEN}`, maxLebend, maxLebend <= KLANG.mix.deckel.ereignis * 2 * MAX_KNOTEN);
  zeile('  davon gebaut / verworfen / abgeblendet', 'Info', `${zd.gebaut - z0.gebaut} / ${zd.verworfen - z0.verworfen} / ${zd.abgeblendet - z0.abgeblendet}`, true, false);
  lauf(ton, ctx, 4, RUHE);
  zeile('nach dem Beschuss alles aufgeräumt', '0 Knoten', ton.messe().knoten, ton.messe().knoten === 0);
  // 200 Schritte in 2 s (Bedienungs-Bus)
  let maxB = 0;
  for (let i = 0; i < 200; i++) { ton.ereignis('schritt', 0.8); maxB = Math.max(maxB, ton.test.stimmen.bedienung.filter((s) => s.aktiv).length); ctx.vergeht(0.01); ton.aktualisiere(0.01, RUHE); }
  zeile('200 Schritte in 2 s: aktive Bedien-Stimmen (max)', `≤ ${KLANG.mix.deckel.bedienung}`, maxB, maxB <= KLANG.mix.deckel.bedienung);
  lauf(ton, ctx, 2, RUHE);

  // ---------------------------------------------------------------- E: aktualisiere legt keine Knoten an
  ton.inBruecke(true);
  const vorAkt = ctx.erzeugt, planVor = ctx.planung, gz0 = { ...ton.messe().grundZaehler };
  const szenen = [RUHE, ROT, { ...ROT, stromAus: true }, { flakRate: 0.5, alarm: 'gelb', schaden: 0.4, stromAus: false }, RUHE, undefined, {}];
  let bilder = 0;
  for (let w = 0; w < 4; w++) for (const L of szenen) { for (let i = 0; i < 300; i++) { ctx.vergeht(DT); ton.aktualisiere(DT, L); bilder++; } }
  const neuAkt = ctx.erzeugt - vorAkt, planJe = (ctx.planung - planVor) / bilder;
  zeile(`aktualisiere ${bilder} Bilder (Lagen wechseln)`, '0 neue Knoten', neuAkt, neuAkt === 0);
  zeile('Planungs-Aufrufe je Bild (Mittel)', '≤ 20', planJe.toFixed(1), planJe <= 20, false);
  const gz = ton.messe().grundZaehler, d = (k) => gz[k] - gz0[k];
  zeile('Grundschicht feuerte (Flak/Knarz/Relais/Funk/Zisch)', '> 0 je Art', `${d('flak')}/${d('knarz')}/${d('relais')}/${d('funk')}/${d('zisch')}`,
    d('flak') > 0 && d('knarz') > 0 && d('relais') > 0 && d('funk') > 0 && d('zisch') > 0);
  zeile('Strom aus/an über die Lage', '≥ 4 / ≥ 4', `${d('stromAus')} / ${d('stromAn')}`, d('stromAus') >= 4 && d('stromAn') >= 4);
  // Flak-Rate: 10 s Rate 1 → ~proS Schläge/s
  let f0 = ton.messe().grundZaehler.flak;
  lauf(ton, ctx, 10, { ...RUHE, flakRate: 1 });
  const proS = (ton.messe().grundZaehler.flak - f0) / 10;
  zeile('Flak-Bummern bei flakRate 1', `≈ ${KLANG.grund.flak.proS}/s`, proS.toFixed(1) + '/s', Math.abs(proS - KLANG.grund.flak.proS) < 1.5);
  f0 = ton.messe().grundZaehler.flak;
  lauf(ton, ctx, 5, RUHE);
  zeile('Flak still bei flakRate 0', '0', ton.messe().grundZaehler.flak - f0, ton.messe().grundZaehler.flak === f0);

  // ---------------------------------------------------------------- I: nur in der Brücke
  ton.inBruecke(false);
  const gAus = { ...ton.messe().grundZaehler };
  lauf(ton, ctx, 60, ROT);
  const gNach = ton.messe().grundZaehler;
  const still = ['flak', 'knarz', 'relais', 'funk', 'zisch'].every((k) => gNach[k] === gAus[k]);
  zeile('außerhalb der Brücke: Grundschicht-Ereignisse', '0 in 60 s', still ? '0' : 'feuert', still);
  ton.inBruecke(true);

  // ---------------------------------------------------------------- J: Strom
  lauf(ton, ctx, 1, RUHE);
  ton.ereignis('stromausfall', 1.5);
  lauf(ton, ctx, 1.0, RUHE);
  const ausNach1 = !ton.test.grund.strom;
  lauf(ton, ctx, 1.0, RUHE);
  zeile('stromausfall(1,5) ohne Lage: aus nach 1 s, an nach 2 s', 'aus/an', `${ausNach1 ? 'aus' : 'an'}/${ton.test.grund.strom ? 'an' : 'aus'}`, ausNach1 && ton.test.grund.strom);
  lauf(ton, ctx, 0.5, { ...RUHE, stromAus: true });
  ton.ereignis('stromAn');
  lauf(ton, ctx, 0.5, { ...RUHE, stromAus: true });
  const bleibtAus = !ton.test.grund.strom;
  lauf(ton, ctx, 0.2, RUHE);
  zeile('stromAn während Lage noch aus → Lage gewinnt', 'aus, dann an', `${bleibtAus ? 'aus' : 'an'}, ${ton.test.grund.strom ? 'an' : 'aus'}`, bleibtAus && ton.test.grund.strom);

  // ---------------------------------------------------------------- K: Alarm nur beim Wechsel
  const a1 = ton.ereignis('alarm', 2), a2 = ton.ereignis('alarm', 2);
  const nAlarm = ton.test.stimmen.alarm.filter((s) => s.aktiv).length;
  ton.ereignis('alarm', 1);
  const nAlarm2 = ton.test.stimmen.alarm.filter((s) => s.aktiv).length;
  zeile('Alarm Rot zweimal → einmal Ton; Wechsel ersetzt', 'true,false · 1 · 1', `${a1},${a2} · ${nAlarm} · ${nAlarm2}`, a1 && !a2 && nAlarm === 1 && nAlarm2 === 1);
  const neu2 = erstelleTon({ AudioKontext: Kontext, dokument: null }); await neu2.start();
  const gruenStart = neu2.ereignis('alarm', 0);
  zeile('Spielbeginn Alarm Grün', 'still (false)', gruenStart, gruenStart === false);
  neu2.entsorge();
  lauf(ton, ctx, 5, RUHE);

  // ---------------------------------------------------------------- F: stumm / Lautstärke
  ton.stumm(true);
  const mStumm = ton.test.master.gain.value;
  const vorStumm = ctx.erzeugt, eStumm = ton.ereignis('treffer', 1);
  zeile('stumm(true): Hauptbus 0, an = false', '0 / false', `${mStumm} / ${ton.an}`, mStumm === 0 && !ton.an);
  zeile('stumm: Ereignis baut nichts', '0 Knoten', ctx.erzeugt - vorStumm, ctx.erzeugt === vorStumm && eStumm === false);
  ton.stumm(false); ton.setzeLautstaerke(0.5);
  zeile('stumm(false) + Lautstärke 0,5 → Hauptbus', (0.5 * KLANG.mix.gesamt).toFixed(3), ton.test.master.gain.value.toFixed(3), Math.abs(ton.test.master.gain.value - 0.5 * KLANG.mix.gesamt) < 1e-9);
  ton.setzeLautstaerke(7);
  zeile('Lautstärke geklemmt (7 → 1)', KLANG.mix.gesamt.toFixed(3), ton.test.master.gain.value.toFixed(3), Math.abs(ton.test.master.gain.value - KLANG.mix.gesamt) < 1e-9);
  ton.setzeLautstaerke(NaN);
  zeile('Lautstärke NaN → 0 (kein Absturz)', '0', ton.test.master.gain.value, ton.test.master.gain.value === 0);
  ton.setzeLautstaerke(1);

  // ---------------------------------------------------------------- G: verdeckter Tab
  const dok = { hidden: false, l: null, addEventListener(n, f) { this.l = f; }, removeEventListener() { this.l = null; } };
  const tonV = erstelleTon({ AudioKontext: Kontext, dokument: dok }); await tonV.start();
  const cV = letzteAttrappe;
  tonV.inBruecke(true);
  dok.hidden = true; dok.l();
  const vorV = cV.erzeugt;
  let annahme = 0;
  for (let i = 0; i < 100; i++) { if (tonV.ereignis('treffer', 1)) annahme++; tonV.ereignis('knopf'); tonV.aktualisiere(DT, ROT); }
  zeile('verdeckter Tab: Kontext pausiert, nichts gebaut', 'suspended · 0', `${cV.state} · ${cV.erzeugt - vorV}`, cV.state === 'suspended' && cV.erzeugt === vorV && annahme === 0);
  dok.hidden = false; dok.l();
  await Promise.resolve();
  const nachV = cV.erzeugt; tonV.ereignis('knopf');
  zeile('wieder sichtbar: läuft, ein Klick = ein Klang', 'running · > 0', `${cV.state} · ${cV.erzeugt - nachV}`, cV.state === 'running' && cV.erzeugt > nachV && tonV.messe().stimmen.bedienung === 1);
  tonV.entsorge();
  zeile('entsorge: Lauscher weg, Kontext zu, alles getrennt', 'ja', `${dok.l === null}, ${cV.state}, ${cV.alle.filter((k) => k !== cV.destination && !k.getrennt).length} offen`,
    dok.l === null && cV.state === 'closed' && cV.alle.every((k) => k === cV.destination || k.getrennt));

  // ---------------------------------------------------------------- H: Hörer
  ton.setzeHoerer({ x: 0.5, y: 1.7, z: -1 }, { x: 0, y: -0.2, z: 1 });
  const h = ctx.listener;
  const hOk = h.positionX.value === 0.5 && h.positionY.value === 1.7 && h.positionZ.value === -1 && h.forwardZ.value === 1 && h.upY.value === 1;
  zeile('setzeHoerer(pos, vor, oben)', 'Listener übernimmt', hOk ? 'ja' : 'nein', hOk);
  const pan = ctx.alle.filter((k) => k.art === 'panner');
  const panOk = pan.length > 0 && pan.every((p) => p.panningModel === 'HRTF' && p.refDistance === KLANG.raum.ref);
  zeile('räumliche Quellen (PannerNode HRTF)', 'ja', `${pan.length} Panner`, panOk);

  // ---------------------------------------------------------------- Neu aufbauen (Stellen an KLANG)
  const vorNeu = ctx.erzeugt;
  ton.neuAufbauen();
  lauf(ton, ctx, 2, ROT);
  zeile('neuAufbauen(): Grundschicht neu, alte getrennt', 'ja', `${ctx.erzeugt - vorNeu} neu`, ctx.erzeugt - vorNeu === ton.messe().grundKnoten);

  // ---------------------------------------------------------------- Hörprobe (Drehbuch mit Ersatz-Uhr)
  const uhren = [];
  const { starteHoerprobe } = await import('../src/ton/hoerprobe.js');
  const meldungen = [];
  const hp = starteHoerprobe(ton, { zeitgeber: (f, ms) => uhren.push({ f, ms }), stopper: null, melde: (x) => meldungen.push(x) });
  uhren.sort((a, b) => a.ms - b.ms);
  let jetztMs = 0, maxHp = 0, vorHp = ton.messe().grundZaehler;
  const vorHpKopie = { ...vorHp };
  for (const u of uhren) {
    const sek = (u.ms - jetztMs) / 1000; jetztMs = u.ms;
    lauf(ton, ctx, sek, RUHE); u.f();
    maxHp = Math.max(maxHp, ton.messe().knoten);
  }
  lauf(ton, ctx, 4, RUHE);
  const ghp = ton.messe().grundZaehler;
  zeile('Hörprobe: Drehbuch läuft durch', `${hp.schritte} Schritte, ~${hp.dauer} s`, `${uhren.length} ausgeführt, ${meldungen.length} Meldungen`,
    uhren.length === hp.schritte && ton.lageVorgabe === null && ghp.stromAus > vorHpKopie.stromAus && ghp.flak > vorHpKopie.flak);
  zeile('Hörprobe: lebende Ereignis-Knoten (max)', '≤ 200', maxHp, maxHp <= 200);
  const erste = meldungen.slice(0, 7).join('\n');
  zeile('Hörprobe: zuerst Alarm Gelb, Rot, Treffer leicht/mittel/schwer', 'diese Reihenfolge',
    /Alarm Gelb.*Alarm Rot.*Treffer leicht.*Treffer mittel.*Treffer schwer/s.test(erste) ? 'ja' : erste, /Alarm Gelb.*Alarm Rot.*Treffer leicht.*Treffer mittel.*Treffer schwer/s.test(erste));
  ton.entsorge();

  // ---------------------------------------------------------------- L: Prüfstand — Samples wirklich ausrechnen (R30)
  await pruefstand();
} catch (e) {
  ausnahme = e;
}
if (ausnahme) zeile('Ausnahme (Attrappe wirft wie ein Browser)', 'keine', `${ausnahme.message}\n${ausnahme.stack?.split('\n').slice(1, 4).join('\n')}`, false);

const b = [22, 52, 14, 32].map((x, i) => Math.max(x, ...zeilen.map((z) => [z.ziel, z.groesse, z.ok, z.wert][[1, 0, 2, 3][i]].length)));
console.log('Ton (R28/R30) — Attrappen-Prüfung + Prüfstand\n');
for (const z of zeilen) console.log(`${z.groesse.padEnd(54)} | ${z.ziel.padEnd(24)} | ${z.wert.padEnd(30)} | ${z.ok}`);
console.log(harte ? `\n${harte} FEHLER` : '\nalles ok');
process.exit(harte ? 1 : 0);
