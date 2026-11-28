// ZWECK: Bausteine für den synthetischen Ton (R28, Toningenieur): fester Zufall, Rauschpuffer (weiß/rosa/braun),
//        Impulsantwort eines kleinen Metallraums, Hüllkurven-Helfer, Panner-Einrichtung.
// LIEFERT: zufall(saat) → () => 0..1 · zwischen(rnd, [a, b]) · erzeugeRauschen(ctx, sekunden, rnd) → { weiss, rosa, braun }
//          · erzeugeHall(ctx, K, rnd) → AudioBuffer · huelle(param, t, a, h, r, spitze) → Ende · halte(param, t)
//          · richtePanner(p, K, ort) · setzeOrt(p, ort)
// REGEL: Keine Tondateien — alles aus Zahlen. Zufall nur aus dem eigenen Generator (reproduzierbar, Math.random
//        bleibt außen vor). Rampen nie auf exakt 0 mit exponentialRamp (wirft RangeError) → setTargetAtTime.

/** Kleiner fester Zufall (mulberry32): gleiche Saat → gleiche Klangfolge. */
export function zufall(saat = 28) {
  let s = saat >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const zwischen = (rnd, b) => b[0] + rnd() * (b[1] - b[0]);
export const mische = (b, x) => b[0] + (b[1] - b[0]) * Math.max(0, Math.min(1, x));

/** Drei Rauschpuffer, je `sekunden` lang (Schleife). WARUM drei Farben: weiß = Klicks/Zischen, rosa = Lüftung/Funk,
 *  braun = Einschläge/Rumpf (viel Tiefe, wenig Höhe). */
export function erzeugeRauschen(ctx, sekunden, rnd) {
  const n = Math.max(1, Math.floor(ctx.sampleRate * sekunden));
  const mach = () => ctx.createBuffer(1, n, ctx.sampleRate);
  const weiss = mach(), rosa = mach(), braun = mach();
  const w = weiss.getChannelData(0), p = rosa.getChannelData(0), b = braun.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0;
  for (let i = 0; i < n; i++) {
    const x = rnd() * 2 - 1;
    w[i] = x * 0.9;
    // Rosa nach Paul Kellet (Näherung −3 dB/Oktave)
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11; b6 = x * 0.115926;
    // Braun: aufintegriert mit Leck (sonst driftet es weg)
    br = (br + 0.02 * x) / 1.02; b[i] = br * 3.2;
  }
  // Nahtstelle der Schleife weich machen (sonst Knacks alle `sekunden`)
  const naht = Math.min(256, n >> 2);
  for (const d of [w, p, b]) for (let i = 0; i < naht; i++) { const f = i / naht; d[i] = d[i] * f + d[n - naht + i] * (1 - f); }
  return { weiss, rosa, braun, sekunden };
}

/** Impulsantwort „kleiner gepanzerter Raum“: abklingendes Rauschen (früh dichter) + einige Metall-Moden (Spanten,
 *  Platten). Stereo leicht verschieden → Breite. */
export function erzeugeHall(ctx, K, rnd) {
  const sr = ctx.sampleRate, n = Math.max(1, Math.floor(sr * K.dauer));
  const buf = ctx.createBuffer(2, n, sr);
  for (let k = 0; k < 2; k++) {
    const d = buf.getChannelData(k);
    const phase = K.moden.map(() => rnd() * Math.PI * 2);
    let tp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, abkl = Math.exp(-t / K.abkling);
      const roh = rnd() * 2 - 1;
      tp += (roh - tp) * (K.hell + (1 - K.hell) * Math.exp(-t / 0.08)); // Höhen klingen schneller ab
      let m = 0;
      for (let j = 0; j < K.moden.length; j++) m += Math.sin(2 * Math.PI * K.moden[j][0] * (1 + k * 0.004) * t + phase[j]) * K.moden[j][1];
      d[i] = (tp * 0.8 + m * 0.12 * Math.exp(-t / (K.abkling * 1.6)) * (rnd() * 0.5 + 0.5)) * abkl * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
    }
  }
  return buf;
}

/** Hält den aktuellen Wert und löscht spätere Planung (Ersatz für cancelAndHoldAtTime, das Firefox nicht kennt). */
export function halte(param, t) {
  const v = param.value;
  param.cancelScheduledValues(t);
  param.setValueAtTime(Number.isFinite(v) ? v : 0, t);
}

/** Hüllkurve: Anstieg a (linear), Halten h, Abklingen r (≈ 2 % nach r). Liefert die Endzeit. */
export function huelle(param, t, a, h, r, spitze) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(spitze, t + Math.max(0.001, a));
  if (h > 0) param.setValueAtTime(spitze, t + a + h);
  param.setTargetAtTime(0, t + a + h, Math.max(0.001, r / 4));
  return t + a + h + r;
}

/** Wie huelle, aber auf einem dauernd laufenden Knoten: erst sanft halten, dann neu planen (kein Knacks). */
export function huelleNeu(param, t, a, h, r, spitze) {
  halte(param, t);
  param.linearRampToValueAtTime(spitze, t + Math.max(0.003, a));
  if (h > 0) param.setValueAtTime(spitze, t + a + h);
  param.setTargetAtTime(0, t + a + h, Math.max(0.001, r / 4));
  return t + a + h + r;
}

export function setzeOrt(p, o) {
  if (p.positionX) { p.positionX.value = o.x; p.positionY.value = o.y; p.positionZ.value = o.z; }
  else p.setPosition?.(o.x, o.y, o.z);
}

export function richtePanner(p, K, ort) {
  p.panningModel = K.modell; p.distanceModel = K.abstandModell;
  p.refDistance = K.ref; p.maxDistance = K.max; p.rolloffFactor = K.abfall;
  if (ort) setzeOrt(p, ort);
  return p;
}
