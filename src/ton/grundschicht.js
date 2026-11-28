// ZWECK: Grundschicht der Brücke / Gefechtszentrale (R28, Toningenieur): tiefes Reaktor-/Rumpfbrummen mit langsamer
//        Schwebung, Lüftungsrauschen, ferne Trafo-Summen, tiefer Puls bei Alarm Rot, und die seltenen Hintergrund-
//        Ereignisse (Rumpf-Knarzer, Relais-Klicks, Zischen bei Schaden, Funk-Fetzen ohne Sprache, Flak-Bummern durch
//        den Rumpf, Röhren-Ticken beim Flackern, Abschalt-Heulen und Anlauf-Surren beim Stromausfall).
// LIEFERT: erstelleGrundschicht({ ctx, ziel, rauschen, rnd, K }) → { setzeAlarm(stufe, t), stromAus(t), stromAn(t),
//          get strom, flackern(staerke, t), takt(dt, t, lage), zaehler, knoten (Zahl), entsorge() }
// REGEL: ALLE Knoten entstehen hier EINMAL beim Aufbau. Danach nur noch AudioParam-Planung (setValueAtTime, Rampen)
//        — takt() je Bild legt nie Knoten an. „Einzelereignisse“ der Grundschicht sind dauernd laufende Ketten mit
//        Lautstärke 0, die eine Hüllkurve kurz aufmacht (Trigger-Stimmen).
// WARUM Trigger-Stimmen statt neuer Knoten: die Grundschicht feuert aus aktualisiere() heraus (Flak bis 6,5/s);
//        neue Knoten dort wären Müll je Bild und verstießen gegen die Leistungsregel. Kosten: ~50 dauernde Knoten,
//        die meisten bei Pegel 0 (Web Audio rechnet sie trotzdem — gemessen im Test als feste Zahl).
// WARUM Planung nur an Kanten (Alarm-Wechsel, Strom aus/an): setTargetAtTime je Bild füllt die Zeitleiste des
//        Browsers mit Ereignissen; einmal je Wechsel reicht.
import { zwischen, mische, huelle, huelleNeu, halte, richtePanner, setzeOrt } from './werkzeug.js';

export function erstelleGrundschicht({ ctx, ziel, rauschen, rnd, K }) {
  const G = K.grund, alle = [], quellen = [];
  const merk = (n) => { alle.push(n); return n; };
  const gain = (v) => { const g = merk(ctx.createGain()); g.gain.value = v; return g; };
  const osc = (typ, f) => { const o = merk(ctx.createOscillator()); o.type = typ; o.frequency.value = f; quellen.push(o); return o; };
  const filter = (typ, f, q = 0.707) => { const b = merk(ctx.createBiquadFilter()); b.type = typ; b.frequency.value = f; b.Q.value = q; return b; };
  const schleife = (buf) => { const s = merk(ctx.createBufferSource()); s.buffer = buf; s.loop = true; quellen.push(s); return s; };
  const panner = () => merk(richtePanner(ctx.createPanner(), K.raum, { x: 0, y: 2, z: 0 }));
  const zufallsOrt = (o) => {
    const R = K.orte, w = Math.floor(rnd() * 3);
    o.x = w === 0 ? (rnd() < 0.5 ? R.raumX[0] : R.raumX[1]) : zwischen(rnd, R.raumX);
    o.y = w === 1 ? R.raumY[1] : zwischen(rnd, R.raumY);
    o.z = w === 2 ? (rnd() < 0.5 ? R.raumZ[0] : R.raumZ[1]) : zwischen(rnd, R.raumZ);
    return o;
  };
  const ort = { x: 0, y: 0, z: 0 };

  // ---- Rauschquellen (je eine Schleife, versetzt gestartet)
  const weissQ = schleife(rauschen.weiss), rosaQ = schleife(rauschen.rosa), braunQ = schleife(rauschen.braun);

  // ---- Reaktor-/Rumpfbrummen: zwei fast gleiche Sinus (Schwebung), Oberton, Tiefpass, „Atem“
  const B = G.brumm;
  const bOsc = [osc('sine', B.f), osc('sine', B.f + B.schwebung), osc('sine', B.f * B.ober), osc('triangle', B.f * B.dritte)];
  const bBasis = [B.f, B.f + B.schwebung, B.f * B.ober, B.f * B.dritte];
  const bMisch = [gain(0.5), gain(0.5), gain(B.oberPegel), gain(B.drittePegel)];
  const bTief = filter('lowpass', B.tief, 0.9);
  const brummPegel = gain(B.pegel), atem = gain(1), aussetzer = gain(1);
  bOsc.forEach((o, i) => o.connect(bMisch[i]).connect(bTief));
  bTief.connect(brummPegel).connect(atem).connect(aussetzer).connect(ziel);
  const atemLfo = osc('sine', B.atemHz), atemTiefe = gain(B.atemTiefe);
  atemLfo.connect(atemTiefe).connect(atem.gain);

  // ---- Lüftung: rosa Rauschen durch Bandpass, Mitte wiegt langsam
  const L = G.lueftung;
  const lBand = filter('bandpass', L.f, L.q), lTief = filter('lowpass', L.tief), lPegel = gain(L.pegel);
  rosaQ.connect(lBand).connect(lTief).connect(lPegel).connect(ziel);
  const lLfo = osc('sine', L.wiegeHz), lTiefe = gain(L.wiegeTiefe);
  lLfo.connect(lTiefe).connect(lBand.frequency);

  // ---- Trafo: ferne Netzbrumm-Summe, schwankt leicht
  const T = G.trafo;
  const tOsc = osc('sawtooth', T.f), tBand = filter('bandpass', T.band, T.q), tPegel = gain(T.pegel);
  const tOber = osc('sine', T.oberF), tOberG = gain(T.oberPegel), tSchwank = gain(1);
  tOsc.connect(tBand).connect(tPegel); tOber.connect(tOberG).connect(tPegel);
  tPegel.connect(tSchwank).connect(ziel);
  const tLfo = osc('sine', T.schwankHz), tLfoG = gain(T.schwankTiefe);
  tLfo.connect(tLfoG).connect(tSchwank.gain);

  // ---- Alarm-Puls (Rot): Sinus, Lautstärke = Mitte + LFO → 0..pegel
  const P = G.puls;
  const pOsc = osc('sine', P.f), pPegel = gain(0), pLfo = osc('sine', P.hz), pTiefe = gain(0);
  pOsc.connect(pPegel).connect(ziel); pLfo.connect(pTiefe).connect(pPegel.gain);

  // ---- Strom: Abschalt-Heulen, Anlauf-Surren, großer Schütz-Klack
  const S = G.strom;
  const heul = osc('sawtooth', S.heul[0]), heulTief = filter('lowpass', 900), heulPegel = gain(0);
  heul.connect(heulTief).connect(heulPegel).connect(ziel);
  const surr = osc('sawtooth', S.surr[0]), surrBand = filter('bandpass', S.surr[2], 4), surrPegel = gain(0);
  surr.connect(surrBand).connect(surrPegel).connect(ziel);
  const klackTief = filter('lowpass', 700), klackPegel = gain(0);
  braunQ.connect(klackTief).connect(klackPegel).connect(ziel);

  // ---- Rumpf-Knarzer (Reibung: Bandpass mit hoher Güte, ruckelnde Hüllkurve)
  const kBand = filter('bandpass', 180, G.knarz.q), kPegel = gain(0), kPan = panner();
  rosaQ.connect(kBand).connect(kPegel).connect(kPan).connect(ziel);
  // ---- Relais-Klick
  const rHoch = filter('highpass', G.relais.hoch), rPegel = gain(0), rPan = panner();
  weissQ.connect(rHoch).connect(rPegel).connect(rPan).connect(ziel);
  // ---- Zischen (Leck, nur bei Schaden)
  const zBand = filter('bandpass', G.zisch.f, 0.8), zPegel = gain(0), zPan = panner();
  weissQ.connect(zBand).connect(zPegel).connect(zPan).connect(ziel);
  // ---- Funk-Fetzen: gefiltertes Rauschen (leicht verzerrt), Piepser, Rauschsperre — keine Sprache
  const F = G.funk;
  const fBand = filter('bandpass', F.band, F.q), fForm = merk(ctx.createWaveShaper()), fPegel = gain(0), fPan = panner();
  const kurve = new Float32Array(257);
  for (let i = 0; i < 257; i++) { const x = i / 128 - 1; kurve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
  fForm.curve = kurve;
  rosaQ.connect(fBand).connect(fForm).connect(fPegel).connect(fPan).connect(ziel);
  const fPiep = osc('sine', F.piep), fPiepPegel = gain(0);
  fPiep.connect(fPiepPegel).connect(fPan);
  const fSperreHoch = filter('highpass', 2800), fSperre = gain(0);
  weissQ.connect(fSperreHoch).connect(fSperre).connect(fPan);
  setzeOrt(fPan, K.orte.lautsprecher);
  // ---- Flak durch den Rumpf: mehrere Trigger-Stimmen, gemeinsamer Tiefpass (Rumpf schluckt die Höhen)
  const A = G.flak;
  const flakTief = filter('lowpass', A.tief, 0.8), flakPegel = gain(A.pegel);
  flakTief.connect(flakPegel).connect(ziel);
  const rasselBand = filter('bandpass', 900, 3);
  weissQ.connect(rasselBand);
  const flak = [];
  for (let i = 0; i < A.stimmen; i++) {
    const o = osc('sine', A.f[0]), og = gain(0), ng = gain(0), rg = gain(0);
    o.connect(og).connect(flakTief); braunQ.connect(ng).connect(flakTief);
    rasselBand.connect(rg).connect(flakPegel);
    flak.push({ o, og, ng, rg });
  }
  // ---- Flackern: Röhren-Ticken + Summen aus der Decke
  const X = G.flackern;
  const xHoch = filter('highpass', 3000), xTick = gain(0), xPan = panner();
  weissQ.connect(xHoch).connect(xTick).connect(xPan).connect(ziel);
  const xSumm = osc('sawtooth', X.summ), xBand = filter('bandpass', X.summBand, 3), xSummPegel = gain(0);
  xSumm.connect(xBand).connect(xSummPegel).connect(xPan);

  const t0 = ctx.currentTime;
  quellen.forEach((q, i) => (q.buffer ? q.start(t0, (i * 0.77) % rauschen.sekunden) : q.start(t0)));

  // ------------------------------------------------------------ Zustand
  let strom = true, rot = false, flakNr = 0;
  const zaehler = { knarz: 0, relais: 0, zisch: 0, funk: 0, flak: 0, flackern: 0, stromAus: 0, stromAn: 0 };
  const uhr = { knarz: 9 + rnd() * 12, relais: 4 + rnd() * 8, zisch: 20, funk: 6 + rnd() * 10, flak: 0.1 };

  function setzeAlarm(stufe, t) {
    const neuRot = stufe === 'rot' || stufe === 2;
    if (neuRot === rot) return;
    rot = neuRot;
    const p = rot ? P.pegel / 2 : 0, tk = P.blende / 3;
    halte(pPegel.gain, t); pPegel.gain.setTargetAtTime(p, t, tk);
    halte(pTiefe.gain, t); pTiefe.gain.setTargetAtTime(p, t, tk);
    if (strom) { halte(brummPegel.gain, t); brummPegel.gain.setTargetAtTime(B.pegel * (rot ? B.rot : 1), t, 0.8); }
  }

  function stromAus(t) {
    if (!strom) return false;
    strom = false; zaehler.stromAus++;
    const tk = S.abfallS / 3;
    for (let i = 0; i < bOsc.length; i++) { halte(bOsc[i].frequency, t); bOsc[i].frequency.setTargetAtTime(bBasis[i] * S.tiefFaktor, t, tk); }
    halte(brummPegel.gain, t); brummPegel.gain.setTargetAtTime(B.pegel * S.rest, t, tk);
    halte(lPegel.gain, t); lPegel.gain.setTargetAtTime(L.pegel * 0.05, t, S.lueftungAusS / 3);
    halte(lBand.frequency, t); lBand.frequency.setTargetAtTime(L.f * 0.5, t, S.lueftungAusS / 3);
    halte(tPegel.gain, t); tPegel.gain.setTargetAtTime(0, t, 0.08);
    halte(pPegel.gain, t); pPegel.gain.setTargetAtTime(0, t, 0.3); halte(pTiefe.gain, t); pTiefe.gain.setTargetAtTime(0, t, 0.3);
    // Schütz fällt + Abschalt-Heulen nach unten
    huelleNeu(klackPegel.gain, t, 0.002, 0.02, 0.2, S.klackPegel);
    halte(heul.frequency, t); heul.frequency.setValueAtTime(S.heul[0], t);
    heul.frequency.exponentialRampToValueAtTime(S.heul[1], t + S.abfallS);
    huelleNeu(heulPegel.gain, t, 0.05, S.abfallS * 0.3, S.abfallS * 0.7, S.heulPegel);
    halte(surrPegel.gain, t); surrPegel.gain.setTargetAtTime(0, t, 0.05);
    return true;
  }

  function stromAn(t) {
    if (strom) return false;
    strom = true; zaehler.stromAn++;
    const an = S.anlaufS;
    huelleNeu(klackPegel.gain, t, 0.002, 0.015, 0.15, S.klackPegel * 0.8);
    // Anlauf-Surren: Motor/Umformer läuft hoch, schwingt sich ein
    halte(surr.frequency, t); surr.frequency.setValueAtTime(S.surr[0], t);
    surr.frequency.exponentialRampToValueAtTime(S.surr[1], t + an * 0.7);
    surr.frequency.setTargetAtTime(S.surr[2], t + an * 0.7, an * 0.15);
    huelleNeu(surrPegel.gain, t, an * 0.3, an * 0.4, an * 0.8, S.surrPegel);
    for (let i = 0; i < bOsc.length; i++) { halte(bOsc[i].frequency, t); bOsc[i].frequency.setTargetAtTime(bBasis[i], t + 0.1, an / 3); }
    halte(brummPegel.gain, t); brummPegel.gain.setTargetAtTime(B.pegel * (rot ? B.rot : 1), t + 0.1, an / 3);
    halte(lPegel.gain, t); lPegel.gain.setTargetAtTime(L.pegel, t + an * 0.3, an / 2);
    halte(lBand.frequency, t); lBand.frequency.setTargetAtTime(L.f, t + an * 0.3, an / 2);
    halte(tPegel.gain, t); tPegel.gain.setTargetAtTime(T.pegel, t + an * 0.5, 0.2);
    if (rot) {
      halte(pPegel.gain, t); pPegel.gain.setTargetAtTime(P.pegel / 2, t + an * 0.5, 0.5);
      halte(pTiefe.gain, t); pTiefe.gain.setTargetAtTime(P.pegel / 2, t + an * 0.5, 0.5);
    }
    halte(heulPegel.gain, t); heulPegel.gain.setTargetAtTime(0, t, 0.05);
    return true;
  }

  /** Röhren-Ticken + Summ-Fetzen, dazu setzt das Brummen kurz aus (Aussetzer). Dauer ~0,2–0,7 s. */
  function flackern(staerke, t) {
    zaehler.flackern++;
    zufallsOrt(ort); ort.y = K.orte.raumY[1] - 0.3; setzeOrt(xPan, ort); // Leuchten hängen unter der Decke
    const n = Math.round(mische(X.ticks, staerke) * (0.7 + rnd() * 0.6));
    halte(xTick.gain, t); halte(xSummPegel.gain, t); halte(aussetzer.gain, t);
    let z = t;
    for (let i = 0; i < n; i++) {
      const p = X.tickPegel * (0.4 + rnd() * 0.6) * (0.5 + staerke * 0.5);
      xTick.gain.setValueAtTime(p, z); xTick.gain.setTargetAtTime(0, z + 0.002, 0.002);
      const an = rnd() < 0.5;
      xSummPegel.gain.setValueAtTime(an ? X.summPegel * staerke : 0, z + 0.001);
      aussetzer.gain.setValueAtTime(an ? 1 : 1 - X.aussetzer * staerke, z + 0.001);
      z += 0.025 + rnd() * 0.07;
    }
    xSummPegel.gain.setTargetAtTime(0, z, 0.02);
    aussetzer.gain.setTargetAtTime(1, z, 0.05);
  }

  function knarz(t, schaden) {
    zaehler.knarz++;
    setzeOrt(kPan, zufallsOrt(ort));
    const C = G.knarz, d = zwischen(rnd, C.dauer), f = zwischen(rnd, C.f), p = C.pegel * (0.6 + 0.4 * rnd()) * (1 + schaden * 0.5);
    halte(kBand.frequency, t); kBand.frequency.setValueAtTime(f, t);
    kBand.frequency.exponentialRampToValueAtTime(f * C.fall, t + d);
    halte(kPegel.gain, t);
    // Stick-Slip: viele kleine Rucke statt einer glatten Hüllkurve
    let z = t; const ende = t + d;
    while (z < ende) {
      const h = Math.sin(Math.PI * (z - t) / d);
      kPegel.gain.linearRampToValueAtTime(p * h * (0.35 + 0.65 * rnd()), z + 0.012);
      z += 0.02 + rnd() * 0.06;
    }
    kPegel.gain.setTargetAtTime(0, ende, 0.05);
  }

  function relais(t) {
    zaehler.relais++;
    setzeOrt(rPan, zufallsOrt(ort));
    const p = G.relais.pegel * (0.6 + 0.4 * rnd());
    halte(rPegel.gain, t);
    rPegel.gain.setValueAtTime(p, t); rPegel.gain.setTargetAtTime(0, t + 0.001, 0.003);
    const t2 = t + 0.03 + rnd() * 0.08;    // Anker zieht, Kontakt prellt nach
    rPegel.gain.setValueAtTime(p * 0.6, t2); rPegel.gain.setTargetAtTime(0, t2 + 0.001, 0.002);
  }

  function zisch(t, schaden) {
    zaehler.zisch++;
    setzeOrt(zPan, zufallsOrt(ort));
    const Z = G.zisch, d = zwischen(rnd, Z.dauer);
    huelleNeu(zPegel.gain, t, 0.04, d * 0.5, d * 0.5, Z.pegel * (0.6 + schaden * 0.6));
  }

  function funk(t) {
    zaehler.funk++;
    const d = zwischen(rnd, F.dauer);
    halte(fPegel.gain, t); halte(fPiepPegel.gain, t); halte(fSperre.gain, t); halte(fBand.frequency, t);
    // Anfangs-Piep, Fetzen (Rauschen in Stücken, Mitte wackelt), Rauschsperre, zwei End-Pieps
    fPiepPegel.gain.setValueAtTime(F.piepPegel, t); fPiepPegel.gain.setValueAtTime(0, t + 0.06);
    let z = t + 0.09; const ende = t + 0.09 + d;
    while (z < ende) {
      const st = zwischen(rnd, F.stueck), lu = zwischen(rnd, F.luecke), p = F.pegel * (0.4 + 0.6 * rnd());
      fBand.frequency.setValueAtTime(F.band * (1 + F.wackel * (rnd() * 2 - 1)), z);
      fPegel.gain.linearRampToValueAtTime(p, z + 0.008);
      fPegel.gain.setValueAtTime(p * (0.6 + 0.4 * rnd()), z + st);
      fPegel.gain.linearRampToValueAtTime(0, z + st + 0.01);
      z += st + lu;
    }
    fSperre.gain.setValueAtTime(F.sperrePegel, z); fSperre.gain.setTargetAtTime(0, z + 0.05, 0.02);
    fPiepPegel.gain.setValueAtTime(F.piepPegel * 0.8, z + 0.12); fPiepPegel.gain.setValueAtTime(0, z + 0.16);
    fPiepPegel.gain.setValueAtTime(F.piepPegel * 0.8, z + 0.21); fPiepPegel.gain.setValueAtTime(0, z + 0.25);
  }

  function flakSchlag(t) {
    zaehler.flak++;
    const v = flak[flakNr]; flakNr = (flakNr + 1) % flak.length;
    const d = A.dauer * (0.85 + rnd() * 0.3), p = 0.7 + rnd() * 0.3;
    halte(v.o.frequency, t); v.o.frequency.setValueAtTime(A.f[0] * (0.9 + rnd() * 0.2), t);
    v.o.frequency.exponentialRampToValueAtTime(A.f[1], t + d);
    huelleNeu(v.og.gain, t, 0.004, 0.01, d, p);
    huelleNeu(v.ng.gain, t, 0.002, 0.0, d * 0.6, p * 0.8);
    huelleNeu(v.rg.gain, t + 0.01, 0.002, 0.0, 0.12, A.rasselPegel * p);
  }

  /** Je Bild: Uhren der Hintergrund-Ereignisse. Höchstens EIN Ereignis je Art und Aufruf (nach langer Pause keine Salve). */
  function takt(dt, t, lage) {
    const schaden = lage.schaden || 0;
    for (const k in uhr) uhr[k] -= dt;
    if (uhr.knarz <= 0) { knarz(t, schaden); uhr.knarz = mische(G.knarz.abstand, schaden) * (0.5 + rnd()); }
    if (uhr.relais <= 0) { if (strom) relais(t); uhr.relais = mische(G.relais.abstand, rot ? 1 : 0) * (0.4 + rnd() * 1.2); }
    if (uhr.zisch <= 0) {
      if (schaden >= G.zisch.ab) zisch(t, schaden);
      uhr.zisch = mische(G.zisch.abstand, (schaden - G.zisch.ab) / (1 - G.zisch.ab)) * (0.5 + rnd());
    }
    if (uhr.funk <= 0) { if (strom) funk(t); uhr.funk = mische(F.abstand, rot ? 1 : 0) * (0.5 + rnd()); }
    const rate = Math.max(0, Math.min(1, lage.flakRate || 0)) * A.proS;
    if (rate > 0.05) {
      if (uhr.flak <= 0) { flakSchlag(t + rnd() * 0.02); uhr.flak = (1 / rate) * (1 + A.streu * (rnd() * 2 - 1)); }
    } else uhr.flak = 0.05 + rnd() * 0.2;  // beim nächsten Feuerbeginn bald der erste Schlag
  }

  function entsorge() {
    const t = ctx.currentTime;
    for (const q of quellen) { try { q.stop(t); } catch { /* schon gestoppt */ } }
    for (const n of alle) n.disconnect();
  }

  return { setzeAlarm, stromAus, stromAn, flackern, takt, entsorge, zaehler, knoten: alle.length,
           get strom() { return strom; }, get rot() { return rot; } };
}
