// ZWECK: Prüfstand für den Ton ohne Browser (R30, Toningenieur; Nutzer: „hört sich wie ein Glockenspiel an“): ein
//        AudioContext-Ersatz, der den Knotengraph samt aller Planungen (AudioParam-Zeitleisten, connect/disconnect mit
//        Zeitpunkt) aufzeichnet und danach Sample für Sample (mono) AUSRECHNET — damit tests/ton.mjs Spitzenpegel,
//        Länge, Bandenergie und Tonanteil („klingt es wie eine Glocke?“) messen kann, statt zu raten.
// LIEFERT: PruefKontext (wie AudioContext: createGain/Oscillator/BufferSource/BiquadFilter/WaveShaper/Convolver/
//          DynamicsCompressor/Panner/Analyser/Buffer, currentTime, listener, vergeht(s)) ·
//          rechne(ctx, knoten, sekunden, abgriffe = []) → { aus: Float32Array, abgriff: Float32Array[] } ·
//          spitzeDb(x) · laenge(x, sr, db) · bandAnteil(x, sr, fu, fo) · tonanteil(x, sr) · obertoene(x, sr)
// REGEL: nur für Tests/Konsole — das Spiel importiert diese Datei nicht (Vite packt sie nicht ein).
//        NÄHERUNGEN (ehrlich): mono; Panner = nur Abstandsdämpfung (kein HRTF); Begrenzer = einfaches Modell des
//        Browser-Kompressors (Schwelle/Knie/Verhältnis, 6 ms Vorschau, automatische Aufholverstärkung ^0,6) → die
//        Ausgangsspitze ist eine SCHÄTZUNG. Hall exakt (FFT-Faltung, Normierung nach Web-Audio-Spezifikation).
//        Rampe direkt nach setTarget beginnt hier am Start des setTarget (Browser unterschiedlich) — Rezepte meiden das.
// WARUM zwei Durchläufe beim Hall: Faltung je Sample wäre ~60 000 Multiplikationen; Hall-Eingang hängt nicht vom
//        Hall-Ausgang ab → erst Eingang sammeln, per FFT falten, dann mit fertigem Hall noch einmal rechnen.

const ZWEI_PI = Math.PI * 2;

// ------------------------------------------------------------------ AudioParam mit Zeitleiste
class PParam {
  constructor(ctx, v) { this.ctx = ctx; this.std = v; this.ev = []; this.ein = []; this.k = -1; this.schmutzig = false; }
  #pruef(v, t) {
    if (!Number.isFinite(v) || !Number.isFinite(t)) throw new TypeError(`nicht endlich: ${v} @ ${t}`);
    if (t < 0) throw new RangeError('Zeit < 0');
  }
  #neu(e) {
    e.ruf = this.ctx.currentTime;
    let i = this.ev.length;
    while (i > 0 && this.ev[i - 1].t > e.t) i--;   // gleiche Zeit: Reihenfolge des Aufrufs (Spezifikation)
    this.ev.splice(i, 0, e); this.schmutzig = true;
    return this;
  }
  get value() { return this.ev.length ? this.wertZu(this.ctx.currentTime) : this.std; }
  set value(v) {
    if (!Number.isFinite(v)) throw new TypeError('value nicht endlich');
    if (!this.ev.length) this.std = v; else this.#neu({ art: 'set', t: this.ctx.currentTime, v });
  }
  setValueAtTime(v, t) { this.#pruef(v, t); return this.#neu({ art: 'set', t, v }); }
  linearRampToValueAtTime(v, t) { this.#pruef(v, t); return this.#neu({ art: 'lin', t, v }); }
  exponentialRampToValueAtTime(v, t) { this.#pruef(v, t); if (v <= 0) throw new RangeError('exponentialRamp auf ≤ 0'); return this.#neu({ art: 'exp', t, v }); }
  setTargetAtTime(v, t, k) { this.#pruef(v, t); if (!(k >= 0)) throw new RangeError('Zeitkonstante < 0'); return this.#neu({ art: 'ziel', t, v, k: Math.max(k, 1e-6) }); }
  cancelScheduledValues(t) { this.#pruef(0, t); this.ev = this.ev.filter((e) => e.t < t); this.schmutzig = true; return this; }

  /** Endwerte je Ereignis vorrechnen (einmal nach jeder Änderung). */
  vorbereiten() {
    const ev = this.ev;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.art !== 'ziel') { e.end = e.v; continue; }
      if (i === 0) { e.end = this.std; continue; }
      const p = ev[i - 1];
      e.end = p.art === 'ziel' ? p.v + (p.end - p.v) * Math.exp(-(e.t - p.t) / p.k) : p.end;
    }
    this.schmutzig = false; this.k = -1;
  }
  #segment(k, t) {
    const ev = this.ev, nx = k + 1 < ev.length ? ev[k + 1] : null;
    if (nx && (nx.art === 'lin' || nx.art === 'exp')) {
      const t0 = k < 0 ? nx.ruf : ev[k].t, v0 = k < 0 ? this.std : ev[k].end, d = nx.t - t0;
      if (d <= 0) return nx.v;
      const f = Math.max(0, Math.min(1, (t - t0) / d));
      if (nx.art === 'lin') return v0 + (nx.v - v0) * f;
      return v0 * nx.v > 0 ? v0 * Math.pow(nx.v / v0, f) : v0;
    }
    if (k < 0) return this.std;
    const e = ev[k];
    return e.art === 'ziel' ? e.v + (e.end - e.v) * Math.exp(-(t - e.t) / e.k) : e.end;
  }
  /** Wert zu einer beliebigen Zeit (für den value-Getter beim Planen — wie im Browser der aktuelle Wert). */
  wertZu(t) {
    if (this.schmutzig) this.vorbereiten();
    let k = -1; while (k + 1 < this.ev.length && this.ev[k + 1].t <= t) k++;
    return this.#segment(k, t);
  }
  /** Beim Rechnen: Zeit läuft nur vorwärts → Zeiger statt Suche. */
  bei(t) {
    if (!this.ev.length) return this.std;
    while (this.k + 1 < this.ev.length && this.ev[this.k + 1].t <= t) this.k++;
    return this.#segment(this.k, t);
  }
  wert(i, t) {
    let v = this.bei(t);
    for (const k of this.ein) if (t >= k.an && t < k.ab) v += k.von.wert(i, t);
    return v;
  }
}

// ------------------------------------------------------------------ Knoten
class PKnoten {
  constructor(ctx, art) { this.ctx = ctx; this.art = art; this.aus = []; this.ein = []; this.getrennt = false; this.ci = -1; this.cv = 0; ctx.alle.push(this); ctx.erzeugt++; }
  connect(z) {
    if (!(z instanceof PKnoten) && !(z instanceof PParam)) throw new TypeError('connect: kein Knoten/Param');
    const kante = { von: this, an: this.ctx.currentTime, ab: Infinity };
    this.aus.push(kante); z.ein.push(kante); this.getrennt = false;
    return z instanceof PKnoten ? z : undefined;
  }
  disconnect() { const t = this.ctx.currentTime; for (const k of this.aus) if (k.ab === Infinity) k.ab = t; this.getrennt = true; }
  params() { return []; }
  zuruecksetzen() { this.ci = -1; }
  eingang(i, t) { let s = 0; for (const k of this.ein) if (t >= k.an && t < k.ab) s += k.von.wert(i, t); return s; }
  wert(i, t) { if (this.ci === i) return this.cv; this.ci = i; this.cv = this.rechne(i, t); return this.cv; }
  rechne(i, t) { return this.eingang(i, t); }
}
class PGain extends PKnoten {
  constructor(ctx) { super(ctx, 'gain'); this.gain = new PParam(ctx, 1); }
  params() { return [this.gain]; }
  rechne(i, t) {
    const g = this.gain;
    if (!g.ev.length && !g.ein.length && g.std === 0) return 0; // fest stumm → Eingänge gar nicht rechnen
    const v = g.wert(i, t);
    return v === 0 ? 0 : this.eingang(i, t) * v;
  }
}
class PQuelle extends PKnoten {
  constructor(ctx, art) { super(ctx, art); this.gestartet = null; this.stopZeit = null; this.onended = null; ctx.quellen.push(this); }
  start(t = 0, off = 0) {
    if (this.gestartet !== null) throw new Error('InvalidStateError: start doppelt');
    if (!Number.isFinite(t) || !Number.isFinite(off) || off < 0) throw new RangeError('start: Zeit/Versatz');
    this.gestartet = t; this.versatz = off;
  }
  stop(t = 0) { if (this.gestartet === null) throw new Error('InvalidStateError: stop vor start'); if (!Number.isFinite(t)) throw new RangeError('stop'); this.stopZeit = t; }
  laeuft(t) { return this.gestartet !== null && t >= this.gestartet && (this.stopZeit === null || t < this.stopZeit); }
}
/** PolyBLEP: glättet die Sprünge von Rechteck/Sägezahn (wie die bandbegrenzten Browser-Wellen, ohne Aliasing-Müll). */
const blep = (p, d) => {
  if (p < d) { p /= d; return p + p - p * p - 1; }
  if (p > 1 - d) { p = (p - 1) / d; return p * p + p + p + 1; }
  return 0;
};
class POsc extends PQuelle {
  constructor(ctx) { super(ctx, 'osc'); this.type = 'sine'; this.frequency = new PParam(ctx, 440); this.detune = new PParam(ctx, 0); this.ph = 0; }
  params() { return [this.frequency, this.detune]; }
  zuruecksetzen() { super.zuruecksetzen(); this.ph = 0; }
  rechne(i, t) {
    if (!this.laeuft(t)) return 0;
    const sr = this.ctx.sampleRate, dt = this.detune.wert(i, t);
    const f = Math.min(sr / 2, Math.abs(this.frequency.wert(i, t) * (dt ? Math.pow(2, dt / 1200) : 1)));
    const d = f / sr, p = this.ph;
    this.ph = (p + d) % 1;
    switch (this.type) {
      case 'square': return (p < 0.5 ? 1 : -1) + blep(p, d) - blep((p + 0.5) % 1, d);
      case 'sawtooth': { const q = (p + 0.5) % 1; return 2 * q - 1 - blep(q, d); }
      case 'triangle': return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
      default: return Math.sin(ZWEI_PI * p);
    }
  }
}
class PPuffer extends PQuelle {
  constructor(ctx) { super(ctx, 'puffer'); this.buffer = null; this.loop = false; this.playbackRate = new PParam(ctx, 1); }
  rechne(i, t) {
    if (!this.laeuft(t) || !this.buffer) return 0;
    const d = this.buffer.getChannelData(0), n = d.length;
    let pos = Math.floor((t - this.gestartet + this.versatz) * this.ctx.sampleRate);
    if (this.loop) pos %= n; else if (pos >= n) return 0;
    return d[pos];
  }
}
class PFilter extends PKnoten {
  constructor(ctx) { super(ctx, 'filter'); this.type = 'lowpass'; this.frequency = new PParam(ctx, 350); this.Q = new PParam(ctx, 1); this.gain = new PParam(ctx, 0); this.detune = new PParam(ctx, 0); }
  params() { return [this.frequency, this.Q, this.gain, this.detune]; }
  zuruecksetzen() { super.zuruecksetzen(); this.x1 = this.x2 = this.y1 = this.y2 = 0; this.alt = null; }
  #koeff(f, q, g) {
    const sr = this.ctx.sampleRate, w = ZWEI_PI * Math.max(1, Math.min(sr / 2 - 1, f)) / sr, c = Math.cos(w), s = Math.sin(w);
    let b0, b1, b2, a0, a1, a2;
    if (this.type === 'lowpass' || this.type === 'highpass') {
      const al = s / (2 * Math.pow(10, q / 20)); // WARUM dB: Web Audio deutet Q bei Tief-/Hochpass als Resonanz in dB
      if (this.type === 'lowpass') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
      a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
    } else {
      const al = s / (2 * Math.max(1e-4, q));
      if (this.type === 'bandpass') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (this.type === 'notch') { b0 = 1; b1 = -2 * c; b2 = 1; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
      else if (this.type === 'peaking') { const A = Math.pow(10, g / 40); b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
      else { b0 = 1; b1 = 0; b2 = 0; a0 = 1; a1 = 0; a2 = 0; } // übrige Arten: durchlassen (Näherung)
    }
    this.k = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  rechne(i, t) {
    const x = this.eingang(i, t), f = this.frequency.wert(i, t), q = this.Q.wert(i, t), g = this.gain.wert(i, t);
    if (!this.alt || this.alt[0] !== f || this.alt[1] !== q || this.alt[2] !== g) { this.#koeff(f, q, g); this.alt = [f, q, g]; }
    const [b0, b1, b2, a1, a2] = this.k;
    const y = b0 * x + b1 * this.x1 + b2 * this.x2 - a1 * this.y1 - a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}
class PFormer extends PKnoten {
  constructor(ctx) { super(ctx, 'former'); this.curve = null; this.oversample = 'none'; }
  rechne(i, t) {
    const x = this.eingang(i, t), c = this.curve;
    if (!c) return x;
    const n = c.length, v = (n - 1) / 2 * (x + 1);
    if (v <= 0) return c[0];
    if (v >= n - 1) return c[n - 1];
    const k = Math.floor(v), f = v - k;
    return c[k] * (1 - f) + c[k + 1] * f;
  }
}
class PPanner extends PKnoten {
  constructor(ctx) { super(ctx, 'panner'); this.positionX = new PParam(ctx, 0); this.positionY = new PParam(ctx, 0); this.positionZ = new PParam(ctx, 0); this.refDistance = 1; this.maxDistance = 10000; this.rolloffFactor = 1; this.distanceModel = 'inverse'; this.panningModel = 'equalpower'; }
  rechne(i, t) {
    const h = this.ctx.listener;
    const d = Math.hypot(this.positionX.std - h.positionX.std, this.positionY.std - h.positionY.std, this.positionZ.std - h.positionZ.std);
    const r = this.refDistance, g = r / (r + this.rolloffFactor * (Math.max(Math.min(d, this.maxDistance), r) - r));
    return this.eingang(i, t) * g;
  }
}
class PHall extends PKnoten {
  constructor(ctx) { super(ctx, 'hall'); this.buffer = null; this.normalize = true; this.sammel = null; this.fertig = null; }
  rechne(i, t) {
    if (this.fertig) { this.eingang(i, t); return i < this.fertig.length ? this.fertig[i] : 0; }
    if (this.sammel) this.sammel[i] = this.eingang(i, t);
    return 0;
  }
}
class PBegrenzer extends PKnoten {
  constructor(ctx) { super(ctx, 'begrenzer'); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) this[k] = new PParam(ctx, 0); this.reduction = 0; }
  zuruecksetzen() { super.zuruecksetzen(); const n = Math.max(1, Math.round(0.006 * this.ctx.sampleRate)); this.verz = new Float64Array(n); this.vi = 0; this.huelle = 0; }
  #kurve(x) { // statische Kennlinie in dB mit weichem Knie
    const T = this.threshold.std, K = Math.max(0, this.knee.std), R = Math.max(1, this.ratio.std);
    if (x < T - K / 2) return x;
    if (x > T + K / 2 || K === 0) return T + (x - T) / R;
    const u = x - T + K / 2; return x + (1 / R - 1) * u * u / (2 * K);
  }
  rechne(i, t) {
    const x = this.eingang(i, t), sr = this.ctx.sampleRate;
    const ca = Math.exp(-1 / (Math.max(1e-4, this.attack.std) * sr)), cr = Math.exp(-1 / (Math.max(1e-3, this.release.std) * sr));
    const a = Math.abs(x);
    this.huelle = a > this.huelle ? ca * this.huelle + (1 - ca) * a : cr * this.huelle + (1 - cr) * a;
    const eDb = 20 * Math.log10(Math.max(this.huelle, 1e-9));
    const aufhol = -0.6 * this.#kurve(0);
    const gDb = this.#kurve(eDb) - eDb + aufhol;
    const alt = this.verz[this.vi]; this.verz[this.vi] = x; this.vi = (this.vi + 1) % this.verz.length;
    return alt * Math.pow(10, gDb / 20);
  }
}
class PPufferDaten {
  constructor(k, n, sr) { if (!(n > 0) || !(k > 0)) throw new RangeError('Puffer'); this.numberOfChannels = k; this.length = n; this.sampleRate = sr; this.duration = n / sr; this.d = Array.from({ length: k }, () => new Float32Array(n)); }
  getChannelData(i) { return this.d[i]; }
}

// ------------------------------------------------------------------ Kontext
export class PruefKontext {
  constructor({ sampleRate = 32000 } = {}) {
    this.currentTime = 0; this.sampleRate = sampleRate; this.state = 'suspended';
    this.alle = []; this.quellen = []; this.erzeugt = 0;
    this.destination = new PKnoten(this, 'ziel');
    const P = (v = 0) => new PParam(this, v);
    this.listener = { positionX: P(), positionY: P(), positionZ: P(), forwardX: P(), forwardY: P(), forwardZ: P(-1), upX: P(), upY: P(1), upZ: P() };
  }
  resume() { if (this.state !== 'closed') this.state = 'running'; return Promise.resolve(); }
  suspend() { if (this.state !== 'closed') this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { return new PGain(this); }
  createOscillator() { return new POsc(this); }
  createBufferSource() { return new PPuffer(this); }
  createBiquadFilter() { return new PFilter(this); }
  createWaveShaper() { return new PFormer(this); }
  createConvolver() { return new PHall(this); }
  createDynamicsCompressor() { return new PBegrenzer(this); }
  createPanner() { return new PPanner(this); }
  createAnalyser() { const n = new PKnoten(this, 'analyse'); n.fftSize = 2048; n.getFloatTimeDomainData = (a) => a.fill(0); return n; }
  createBuffer(k, n, sr) { return new PPufferDaten(k, n, sr); }
  vergeht(s) {
    this.currentTime += s;
    for (const q of this.quellen) if (q.stopZeit !== null && q.stopZeit <= this.currentTime && !q.gemeldet) { q.gemeldet = true; q.onended?.(); }
  }
}

// ------------------------------------------------------------------ Rechnen
/** Rechnet `knoten` von Zeit 0 bis `sekunden`. abgriffe: weitere Knoten, deren Signal im selben Lauf mitgeschrieben wird. */
export function rechne(ctx, knoten, sekunden, abgriffe = []) {
  const sr = ctx.sampleRate, n = Math.ceil(sekunden * sr);
  const halls = ctx.alle.filter((k) => k.art === 'hall');
  const lauf = () => {
    for (const k of ctx.alle) { k.zuruecksetzen(); for (const p of k.params()) p.vorbereiten(); }
    const aus = new Float32Array(n), ab = abgriffe.map(() => new Float32Array(n));
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      aus[i] = knoten.wert(i, t);
      for (let j = 0; j < abgriffe.length; j++) ab[j][i] = abgriffe[j].wert(i, t);
    }
    return { aus, abgriff: ab };
  };
  for (const h of halls) { h.fertig = null; h.sammel = new Float64Array(n); }
  if (!halls.length) return lauf();
  lauf();
  for (const h of halls) { h.fertig = h.buffer ? falte(h.sammel, h.buffer) : new Float64Array(n); h.sammel = null; }
  const r = lauf();
  for (const h of halls) h.fertig = null;
  return r;
}

/** Normierung des ConvolverNode (Web-Audio-Spezifikation, normalize = true). */
function hallNorm(buf) {
  let p = 0;
  for (let k = 0; k < buf.numberOfChannels; k++) { const d = buf.getChannelData(k); for (let i = 0; i < d.length; i++) p += d[i] * d[i]; }
  p = Math.sqrt(p / (buf.numberOfChannels * buf.length));
  if (!Number.isFinite(p) || p < 0.000125) p = 0.000125;
  return (1 / p) * 0.00125 * (44100 / buf.sampleRate);
}
function falte(x, buf) {
  const ir = buf.getChannelData(0), s = hallNorm(buf), n = x.length;
  let N = 1; while (N < n + ir.length) N <<= 1;
  const ar = new Float64Array(N), ai = new Float64Array(N), br = new Float64Array(N), bi = new Float64Array(N);
  ar.set(x); for (let i = 0; i < ir.length; i++) br[i] = ir[i] * s;
  fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < N; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; }
  fft(ar, ai, true);
  return ar.subarray(0, n);
}
/** FFT (radix 2, an Ort und Stelle). */
function fft(re, im, invers) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = (invers ? 2 : -2) * Math.PI / len, wr = Math.cos(w), wi = Math.sin(w);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const a = i + j, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (invers) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// ------------------------------------------------------------------ Auswertung
export const spitzeDb = (x) => { let m = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; } return m > 0 ? 20 * Math.log10(m) : -Infinity; };

/** Hörbare Länge: letzte 10-ms-Stelle, deren Effektivwert höchstens `db` unter dem lautesten 10-ms-Stück liegt. */
export function laenge(x, sr, db = -40) {
  const w = Math.round(sr * 0.01), rms = [];
  for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let j = i; j < i + w; j++) s += x[j] * x[j]; rms.push(Math.sqrt(s / w)); }
  const m = Math.max(...rms), g = m * Math.pow(10, db / 20);
  let l = 0; for (let i = 0; i < rms.length; i++) if (rms[i] > g) l = i;
  return (l + 1) * 0.01;
}

/** Mittleres Leistungsspektrum (Welch, Hann, n = 4096, Sprung n/4) über [von, bis) s. */
function spektrum(x, sr, von = 0, bis = x.length / sr, n = 4096) {
  const a = Math.floor(von * sr), b = Math.min(x.length, Math.floor(bis * sr)), hop = n / 4;
  const P = new Float64Array(n / 2), re = new Float64Array(n), im = new Float64Array(n);
  let rahmen = 0;
  for (let s = a; s === a || s + n / 2 < b; s += hop) { // kurzer Klang: ein Rahmen mit Nullen aufgefüllt
    for (let i = 0; i < n; i++) { const v = s + i < b ? x[s + i] : 0; re[i] = v * (0.5 - 0.5 * Math.cos(ZWEI_PI * i / (n - 1))); im[i] = 0; }
    fft(re, im, false);
    for (let k = 0; k < n / 2; k++) P[k] += re[k] * re[k] + im[k] * im[k];
    rahmen++;
  }
  return { P, df: sr / n, rahmen };
}

/** Energieanteil im Band [fu, fo) Hz (0..1) über [von, bis) s. */
export function bandAnteil(x, sr, fu, fo, von, bis) {
  const { P, df } = spektrum(x, sr, von, bis);
  let ges = 0, im = 0;
  for (let k = 1; k < P.length; k++) { ges += P[k]; const f = k * df; if (f >= fu && f < fo) im += P[k]; }
  return ges > 0 ? im / ges : 0;
}

/** Bins, die scharf über ihrer Umgebung stehen (Teiltöne). Umgebung = Mittel über ±40 Bins ohne ±4. */
function toene(P, df, fu, fo, faktor = 25) {
  const k0 = Math.max(1, Math.floor(fu / df)), k1 = Math.min(P.length - 1, Math.ceil(fo / df)), R = 40, X = 4;
  const praefix = new Float64Array(P.length + 1);
  for (let k = 0; k < P.length; k++) praefix[k + 1] = praefix[k] + P[k];
  const summe = (a, b) => praefix[Math.min(P.length, Math.max(0, b))] - praefix[Math.min(P.length, Math.max(0, a))];
  const ton = new Uint8Array(P.length);
  for (let k = k0; k <= k1; k++) {
    const um = summe(k - R, k - X) + summe(k + X + 1, k + R + 1), anz = Math.min(k, R - X) + Math.min(P.length - 1 - k, R - X);
    if (anz > 0 && P[k] > faktor * (um / anz)) ton[k] = 1;
  }
  return { ton, k0, k1 };
}

/** Tonanteil 0..1: wie viel der Energie (250 Hz–8 kHz) in scharfen Teiltönen steckt. Glocke ≈ 0,9, Rauschen ≈ 0. */
export function tonanteil(x, sr, fu = 250, fo = 8000) {
  const bis = laenge(x, sr, -50);
  const { P, df } = spektrum(x, sr, 0, bis);
  const { ton, k0, k1 } = toene(P, df, fu, fo);
  let ges = 0, t = 0;
  for (let k = k0; k <= k1; k++) { ges += P[k]; if (ton[k]) t += P[k]; }
  return ges > 0 ? t / ges : 0;
}

/** Zahl der Teiltöne (lokale Spitzen, scharf) im Bereich 80 Hz–8 kHz, die höchstens 40 dB unter dem stärksten liegen. */
export function obertoene(x, sr) {
  const { P, df } = spektrum(x, sr, 0, laenge(x, sr, -50));
  const { ton, k0, k1 } = toene(P, df, 80, 8000, 12);
  const spitzen = [];
  for (let k = k0; k <= k1; k++) if (ton[k] && P[k] >= P[k - 1] && P[k] >= P[k + 1]) spitzen.push(P[k]);
  if (!spitzen.length) return 0;
  const m = Math.max(...spitzen);
  return spitzen.filter((p) => p >= m * 1e-4).length;
}
