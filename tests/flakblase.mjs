// ZWECK: Messungen der Explosions-Blase (R42, Test-Schalter) ohne Browser (`node tests/flakblase.mjs`) — nur die Sim.
//   1) aus = bitgleich: Bollwerk unter Volllast ohne setzeBlase = mit setzeBlase({ an: false, … }) je Schritt; Neustart = frisch
//   2) Teilbefehl/Klemmen: setzeBlase({ radius }) lässt an/dichte stehen, NaN → Standard, außerhalb → Grenze
//   3) Bandvolumen der Waffe gegen eigene Stichprobe (LCG, nicht die Tabelle) ±5 %
//   4) Rate: Explosionen/s (gezündet + gedeckelt + verworfen) = Dichte × Volumen ±5 %, gedeckelt-Anteil ausgewiesen
//   5) Zündorte im fahrenden, drehenden Rahmen: 100 % im Band [innen, R], Drittel ≈ Volumenanteil
//   6) Schaden: Jäger (r 6) und Raketen (r 3) im Band > 0, außerhalb (Rumpfabstand ≥ R + 82 + r) = 0, nur gegebene Ziele
//   7) Vorrat: Bollwerk alle Türme Dauerfeuer + Blase R 400 / Dichte 4 — splitter.ueberschrieben mit = ohne Blase,
//      Detonationen je Schritt ≤ FLAK.vorratEreignisse, lebende Turm-Splitter unverändert, Blasen-Wolken ≤ Deckel × Dauer
//   8) Kosten ms/Schritt Blase an − aus bei R 400 / Dichte 4 mit 150 Zielen in der Blase (Ziel ≤ 0,5 ms)
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { erstelleFlak, FLAK, FLAK_BLASE, SORTE_BLASE } from '../src/sim/waffen/flak.js';
import { SCHIFFSDATEN, rumpfSperre } from '../src/sim/schiffe/index.js';

const DT = 1 / 60, t0 = performance.now();
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert, ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const f1 = (x, n = 1) => x.toFixed(n);
const FB = FLAK_BLASE, INNEN = FB.innen;

const BW = SCHIFFSDATEN.bollwerk, KUGELN = BW.kugeln, TUERME = BW.tuerme;
const rumpf = (l) => rumpfSperre(l, BW.teile);
const schiffOpt = (hindernisse) => ({ hindernisse, rumpf, kugeln: KUGELN });
const rumpfAbstand = (x, y, z) => { let h = Infinity; for (const k of KUGELN) h = Math.min(h, Math.hypot(x - k.x, y - k.y, z - k.z) - k.r); return h; };
// R43: Blase zündet nur bei Gefahr ≤ 2 km — Ring aus 6 Gefahren (±x/±y/±z, 1800 m um p) für die alten Messungen
const gefahrRing = (p = { x: 0, y: 0, z: 0 }) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([a, b, c], id) =>
  ({ id: 9000 + id, pos: { x: p.x + a * 1800, y: p.y + b * 1800, z: p.z + c * 1800 }, vel: { x: 0, y: 0, z: 0 }, r: 3, hp: 1e12, hpMax: 1e12, aktiv: true }));
const nurBlase = (startwert = 77) => erstelleFlak({ startwert, lafetten: [], schiff: schiffOpt([]) });

/** Stetige Bahn über das Schussfeld (wie tests/schrot.mjs), punkt 300 m vor dem Turm (Schiffs-Lokal). */
function bahnBefehl(l, b, schritt, phase = 0) {
  const t = schritt * DT, g = l.gier[0] + 0.8 * t + phase;
  const lo = l.nick[0] + 0.05, hi = 1.4, p = ((t + phase * 2) / 6.5) % 2, n = lo + (hi - lo) * (p < 1 ? p : 2 - p);
  let x = Math.sin(g) * Math.cos(n), y = Math.sin(n); const z = Math.cos(g) * Math.cos(n);
  if (l.oben === false) { x = -x; y = -y; }
  b.punkt.x = l.x + x * 300; b.punkt.y = l.y + y * 300; b.punkt.z = l.z + z * 300;
}
const befehleVoll = () => TUERME.map(() => ({ zielId: null, punkt: { x: 0, y: 0, z: 1000 }, feuer: true, toleranz: 0.05 }));
/** Fahrendes, drehendes Schiff (100 m/s, 0,1 rad/s um Y): Rahmen des Schritts i. */
function rahmenSchritt(flak, i, pos, q) {
  pos.z = 100 * i * DT; const w = 0.1 * i * DT; q.y = Math.sin(w / 2); q.w = Math.cos(w / 2);
  flak.setzeRahmen({ pos, rot: q, vel: { x: 0, y: 0, z: 100 } });
}

// ---------- 1) aus = bitgleich ----------
function vollLauf(blaseAus, schritte = 900) {
  const flak = erstelleFlak({ startwert: 303, lafetten: TUERME, schiff: schiffOpt(TUERME) });
  const b = befehleVoll(), pos = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0, w: 1 };
  let h = '';
  for (let i = 0; i < schritte; i++) {
    rahmenSchritt(flak, i, pos, q);
    b.forEach((x, k) => bahnBefehl(TUERME[k], x, i, k * 0.7));
    if (blaseAus) flak.setzeBlase({ an: false, radius: 333, dichte: 2.5 });
    flak.schritt(DT, b, []);
    if (i % 60 === 59) h += flak.pruefsumme() + ',';
  }
  return { h, flak };
}
{
  const a = vollLauf(false), b = vollLauf(true);
  zeile('Bollwerk Volllast 900 Schritte: Prüfsummen ohne setzeBlase = mit setzeBlase({ an: false, radius 333, dichte 2,5 })', 'gleich, 0 Blasen-Explosionen',
    `${a.h === b.h ? 'gleich' : 'VERSCHIEDEN'} · ${b.flak.blase.gezuendet + b.flak.blase.gedeckelt + b.flak.blase.verworfen}`,
    a.h === b.h && b.flak.blase.gezuendet + b.flak.blase.gedeckelt + b.flak.blase.verworfen === 0);
}
{
  const lauf = (f) => { const pos = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0, w: 1 }; f.setzeBlase({ an: true, radius: 200, dichte: 2 });
    for (let i = 0; i < 300; i++) { rahmenSchritt(f, i, pos, q); f.schritt(DT, [], []); } return f.pruefsumme() + '/' + f.blase.gezuendet; };
  const f = nurBlase(), erst = lauf(f); f.zuruecksetzen();
  const standard = f.blase.an === false && f.blase.radius === FB.radius.standard && f.blase.dichte === FB.dichte.standard && f.blase.gezuendet === 0;
  const neu = lauf(f), frisch = lauf(nurBlase());
  zeile('Neustart (zuruecksetzen) = frisch: Blase aus/Standard/Zähler 0, danach gleiche Prüfsumme', 'ja · gleich',
    `${standard ? 'ja' : 'nein'} · ${neu === frisch && neu === erst ? 'gleich' : `VERSCHIEDEN ${erst} ${neu} ${frisch}`}`, standard && neu === frisch && neu === erst);
}

// ---------- 2) Teilbefehl / Klemmen ----------
{
  const f = nurBlase();
  f.setzeBlase({ an: true, radius: 300, dichte: 2 });
  f.setzeBlase({ radius: 120 });
  const a = f.blase.an === true && f.blase.dichte === 2 && f.blase.radius === 120;
  f.setzeBlase({ dichte: NaN }); const b = f.blase.dichte === FB.dichte.standard && f.blase.an;
  f.setzeBlase({ radius: 9999 }); const c = f.blase.radius === FB.radius.max;
  f.setzeBlase({ radius: -5, dichte: 99 }); const d = f.blase.radius === FB.radius.min && f.blase.dichte === FB.dichte.max;
  f.setzeBlase({ an: false }); const e = !f.blase.an && f.blase.radius === FB.radius.min;
  zeile('setzeBlase: nur radius → an/dichte bleiben · NaN → Standard · 9999 → max · −5/99 → min/max · nur an', 'alle ja',
    [a, b, c, d, e].map((x) => (x ? 'ja' : 'nein')).join(' · '), a && b && c && d && e);
}

// ---------- 3) Bandvolumen gegen eigene Stichprobe ----------
/** Volumen und Drittel-Anteile des Bandes [INNEN, R] (LCG-Stichprobe im Kasten, NICHT die Tabelle der Waffe). */
function stichprobe(R, n = 300000) {
  let seed = 4711; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const k0 = [Infinity, Infinity, Infinity], k1 = [-Infinity, -Infinity, -Infinity];
  for (const k of KUGELN) [k.x, k.y, k.z].forEach((v, a) => { k0[a] = Math.min(k0[a], v - k.r - R); k1[a] = Math.max(k1[a], v + k.r + R); });
  const kasten = (k1[0] - k0[0]) * (k1[1] - k0[1]) * (k1[2] - k0[2]), d = [0, 0, 0];
  let drin = 0;
  for (let i = 0; i < n; i++) {
    const h = rumpfAbstand(k0[0] + (k1[0] - k0[0]) * rnd(), k0[1] + (k1[1] - k0[1]) * rnd(), k0[2] + (k1[2] - k0[2]) * rnd());
    if (h < INNEN || h > R) continue;
    drin++; d[Math.min(2, Math.floor((h - INNEN) / (R - INNEN) * 3))]++;
  }
  return { volumen: kasten * drin / n, drittel: d.map((v) => v / drin) };
}
const PROBE = {};
for (const R of [50, 250, 400]) {
  PROBE[R] = stichprobe(R);
  const f = nurBlase(); f.setzeBlase({ an: true, radius: R });
  const abw = f.blase.volumen / PROBE[R].volumen - 1;
  zeile(`R ${R}: Bandvolumen der Waffe | eigene Stichprobe`, '±5 %', `${f1(f.blase.volumen / 1e6)} | ${f1(PROBE[R].volumen / 1e6)} Mio m³ (${f1(100 * abw)} %)`, Math.abs(abw) <= 0.05);
}

// ---------- 4) Rate ----------
for (const R of [50, 250, 400]) for (const dichte of [0.1, 1, 4]) {
  const f = nurBlase(); f.setzeBlase({ an: true, radius: R, dichte });
  const soll = f.blase.proSekunde, sek = Math.max(10, 60 / soll), n = Math.round(sek / DT);
  const ring = gefahrRing();
  // R45: erst den Aufbau (FLAK_BLASE.gefahr.aufbau s) abwarten, dann zählen
  for (let i = 0; i < Math.ceil(FB.gefahr.aufbau / DT) + 1; i++) f.schritt(DT, [], ring);
  const b0 = { gezuendet: f.blase.gezuendet, gedeckelt: f.blase.gedeckelt, verworfen: f.blase.verworfen };
  for (let i = 0; i < n; i++) f.schritt(DT, [], ring);
  const B = { gezuendet: f.blase.gezuendet - b0.gezuendet, gedeckelt: f.blase.gedeckelt - b0.gedeckelt, verworfen: f.blase.verworfen - b0.verworfen };
  const alle = (B.gezuendet + B.gedeckelt + B.verworfen) / (n * DT), abw = alle / soll - 1;
  zeile(`R ${R} · Dichte ${dichte}: Explosionen/s (alle | gezündet) vs. Soll · gedeckelt · verworfen`, '±5 %',
    `${f1(alle)} | ${f1(B.gezuendet / (n * DT))} vs. ${f1(soll)} (${f1(100 * abw)} %) · ${f1(100 * B.gedeckelt / Math.max(1, B.gezuendet + B.gedeckelt))} % · ${B.verworfen}`,
    Math.abs(abw) <= 0.05);
}

// ---------- 5) Zündorte im fahrenden, drehenden Rahmen ----------
for (const R of [50, 250, 400]) {
  const f = nurBlase(); f.setzeBlase({ an: true, radius: R, dichte: 4 });
  const pos = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0, w: 1 }, d3 = [0, 0, 0];
  let n = 0, drin = 0, minH = Infinity, maxH = -Infinity, sorteOk = true, velOk = true;
  // WARUM bis 5000 Zündorte: bei R 50 sind es nur ~13/s — die Drittel brauchen eine große Stichprobe
  for (let i = 0; n < 5000 && i < 200000; i++) {
    rahmenSchritt(f, i, pos, q);
    f.schritt(DT, [], gefahrRing(pos));
    for (const d of f.ereignisse.detonationen) {
      if (d.sorte !== SORTE_BLASE || d.art !== 'blase') { sorteOk = false; continue; }
      if (d.vel.z !== 100) velOk = false;
      const w = -0.1 * i * DT, c = Math.cos(w), s = Math.sin(w);
      const x = d.pos.x - pos.x, y = d.pos.y - pos.y, z = d.pos.z - pos.z;
      const h = rumpfAbstand(c * x + s * z, y, -s * x + c * z);
      n++; minH = Math.min(minH, h); maxH = Math.max(maxH, h);
      if (h >= INNEN - 1e-6 && h <= R + 1e-6) drin++;
      d3[Math.max(0, Math.min(2, Math.floor((h - INNEN) / (R - INNEN) * 3)))]++;
    }
  }
  zeile(`R ${R}: Zündorte im Band [${INNEN}, ${R}] im fahrenden/drehenden Rahmen · min/max · sorte/art/vel`, '100 % · ja',
    `${f1(100 * drin / n, 2)} % von ${n} · ${f1(minH, 2)} / ${f1(maxH, 2)} m · ${sorteOk && velOk ? 'ja' : 'nein'}`, n > 1000 && drin === n && sorteOk && velOk);
  const abw = Math.max(...d3.map((v, k) => Math.abs(v / n - PROBE[R].drittel[k])));
  zeile(`R ${R}: Drittel innen/mitte/außen Zündorte | Volumen`, '|Δ| ≤ 3 Pp.',
    `${d3.map((v) => f1(100 * v / n)).join('/')} | ${PROBE[R].drittel.map((v) => f1(100 * v)).join('/')} %`, abw <= 0.03);
}

// ---------- 6) Schaden innen/außen ----------
/** Ziel in Richtung (dx, dy, dz) ab der Schiffsmitte mit Rumpfabstand h (Strahlsuche, Schiffs-Lokal = Welt). */
function zielBei(id, dx, dy, dz, h, r) {
  const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
  let s = 0; while (rumpfAbstand(dx * s, dy * s, dz * s) < h) s += 0.5;
  return { id, aktiv: true, pos: { x: dx * s, y: dy * s, z: dz * s }, vel: { x: 0, y: 0, z: 0 }, r, panzer: 0 };
}
{
  const R = 250, RICHT = [[1, 0, 0], [-1, 0.3, 0], [0, 1, 0], [0, -1, 0.2], [0.3, 0.2, 1], [0.2, -0.3, -1]];
  const ziele = [];
  RICHT.forEach(([x, y, z], k) => {
    ziele.push(zielBei(100 + k, x, y, z, 140, 6), zielBei(200 + k, x, y, z, 140, 3));             // innen: Jäger, Rakete
    ziele.push(zielBei(300 + k, x, y, z, R + 82 + 6 + 1, 6), zielBei(400 + k, x, y, z, R + 82 + 3 + 1, 3)); // außen
  });
  const f = nurBlase(); f.setzeBlase({ an: true, radius: R, dichte: FB.dichte.standard });
  f.setzeRahmen({ pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 } });
  const schaden = new Map(); let fremd = 0;
  for (let i = 0; i < 1200; i++) {
    f.schritt(DT, [], ziele);
    for (const t of f.ereignisse.treffer) { if (!ziele.some((z) => z.id === t.zielId)) fremd++; schaden.set(t.zielId, (schaden.get(t.zielId) ?? 0) + t.schaden); }
  }
  const summe = (a, b) => { let s = 0, min = Infinity; for (let id = a; id < b; id++) { const v = schaden.get(id) ?? 0; s += v; min = Math.min(min, v); } return { s, min }; };
  const ji = summe(100, 106), ri = summe(200, 206), ja = summe(300, 306), ra = summe(400, 406);
  zeile('R 250 · Dichte 1, 20 s: Schaden Jäger innen (h 140) Σ · kleinster', '> 0 · jeder > 0', `${f1(ji.s)} HP · ${f1(ji.min)}`, ji.min > 0);
  zeile('R 250 · Dichte 1, 20 s: Schaden Raketen innen (h 140) Σ · kleinster', '> 0 · jede > 0', `${f1(ri.s)} HP · ${f1(ri.min)}`, ri.min > 0);
  zeile('R 250: Schaden außen (h ≥ R + 82 + r) Jäger · Raketen · Treffer an fremden Zielen (eigenes Schiff ist nie Ziel)', '0 · 0 · 0',
    `${f1(ja.s)} · ${f1(ra.s)} · ${fremd}`, ja.s === 0 && ra.s === 0 && fremd === 0);
}

// ---------- 7) Vorrat unter Volllast ----------
function vorratLauf(mitBlase, schritte = 1800) {
  const flak = erstelleFlak({ startwert: 303, lafetten: TUERME, schiff: schiffOpt(TUERME) });
  const b = befehleVoll(), pos = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0, w: 1 };
  if (mitBlase) flak.setzeBlase({ an: true, radius: FB.radius.max, dichte: FB.dichte.max });
  let maxDet = 0, maxAktiv = 0, maxWolken = 0;
  for (let i = 0; i < schritte; i++) {
    rahmenSchritt(flak, i, pos, q);
    b.forEach((x, k) => bahnBefehl(TUERME[k], x, i, k * 0.7));
    flak.schritt(DT, b, []);
    maxDet = Math.max(maxDet, flak.ereignisse.detonationen.length); maxAktiv = Math.max(maxAktiv, flak.splitter.anzahlAktiv); maxWolken = Math.max(maxWolken, flak.blase.wolken);
  }
  return { flak, maxDet, maxAktiv, maxWolken };
}
{
  const ohne = vorratLauf(false), mit = vorratLauf(true), B = mit.flak.blase;
  zeile('Bollwerk alle Türme Dauerfeuer 30 s: splitter.ueberschrieben ohne | mit Blase R 400 / Dichte 4', 'mit = ohne',
    `${ohne.flak.splitter.ueberschrieben} | ${mit.flak.splitter.ueberschrieben}`, mit.flak.splitter.ueberschrieben === ohne.flak.splitter.ueberschrieben);
  const dauerW = FB.sorte.splitterDauer * FB.jeSchritt;
  zeile('… Spitzen: Detonationen je Schritt · lebende Turm-Splitter (von ' + mit.flak.splitter.max + ') · Blasen-Wolken (Ring ' + FB.ring + ')',
    `≤ ${FLAK.vorratEreignisse} · gleich · ≤ ${dauerW}`,
    `${ohne.maxDet} → ${mit.maxDet} · ${ohne.maxAktiv} → ${mit.maxAktiv} · ${mit.maxWolken}`,
    mit.maxDet <= FLAK.vorratEreignisse && mit.maxAktiv === ohne.maxAktiv && mit.maxWolken <= dauerW && mit.maxWolken <= FB.ring);
  zeile('… Blase: gezündet/s · gedeckelt-Anteil · verworfen', 'Deckel 480/s',
    `${f1(B.gezuendet / 30)} · ${f1(100 * B.gedeckelt / (B.gezuendet + B.gedeckelt))} % · ${B.verworfen}`, B.gezuendet / 30 <= FB.jeSchritt * 60 + 1);
}

// ---------- 8) Kosten ----------
function kostenLauf(an, schritte = 1200) {
  const f = nurBlase(); f.setzeBlase({ an, radius: FB.radius.max, dichte: FB.dichte.max });
  // 150 Ziele auf Kreisbahnen durch die Blase (Rumpfabstand ~100–380 m), Rahmen fest
  const ziele = Array.from({ length: 150 }, (_, k) => ({ id: k, aktiv: true, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, r: k % 2 ? 3 : 6, panzer: 0, rr: 180 + (k % 7) * 40, w: 0.3 + (k % 5) * 0.1, p: k * 0.7 }));
  f.setzeRahmen({ pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 } });
  let ms = 0;
  for (let i = 0; i < schritte; i++) {
    for (const z of ziele) { const a = z.p + z.w * i * DT; z.pos.x = Math.cos(a) * z.rr; z.pos.y = Math.sin(a * 0.7) * 120; z.pos.z = Math.sin(a) * z.rr; }
    const s = performance.now(); f.schritt(DT, [], ziele); ms += performance.now() - s;
  }
  return { ms: ms / schritte, aktiv: f.blase.wolken };
}
{
  kostenLauf(true, 300); // Aufwärmen (JIT)
  const aus = kostenLauf(false), an = kostenLauf(true), d = an.ms - aus.ms;
  zeile('Kosten je Schritt R 400 / Dichte 4, 150 Ziele: aus · an · Differenz (lebende Wolken)', 'Differenz ≤ 0,5 ms',
    `${f1(aus.ms, 3)} · ${f1(an.ms, 3)} · ${f1(d, 3)} ms (${an.aktiv})`, d <= 0.5);
}

// ---------- 9) R43 Gefahrenrichtung: eine Gefahr auf +x fliegt an (bleibt vor der Blase) → Zündorte auf +x; ohne Gefahr 0 ----------
{
  const f = nurBlase(); f.setzeBlase({ an: true, radius: 250, dichte: 1 });
  for (let i = 0; i < 600; i++) f.schritt(DT, [], []);
  zeile('R43 ohne Gefahr: gezündet', '0', String(f.blase.gezuendet), f.blase.gezuendet === 0);
  const g = { id: 1, pos: { x: 1500, y: 0, z: 0 }, vel: { x: -150, y: 0, z: 0 }, r: 6, hp: 1e12, hpMax: 1e12, aktiv: true };
  let plus = 0, alle = 0;
  for (let i = 0; i < 600; i++) {
    g.pos.x = Math.max(1200, 1500 - i * 150 * DT);
    f.schritt(DT, [], [g]);
    for (const d of f.ereignisse.detonationen) if (d.art === 'blase') { alle++; if (d.pos.x > 0) plus++; }
  }
  // R45 Aufbau: in der ersten Sekunde deutlich weniger als in der dritten
  zeile('R43 Gefahr +x vor der Blase: Anteil Zündorte auf +x', '≥ 90 %', f1(100 * plus / Math.max(1, alle)) + ' % von ' + alle, alle > 50 && plus / alle >= 0.9);
}

// ---------- 10) R45 Aufbau + Quelle am Rumpf ----------
{
  const f = nurBlase(); f.setzeBlase({ an: true, radius: 250, dichte: 1 });
  const g = { id: 1, pos: { x: 1500, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, r: 6, hp: 1e12, hpMax: 1e12, aktiv: true };
  const jeSek = [0, 0, 0, 0]; let quelleOk = true;
  for (let i = 0; i < 240; i++) {
    f.schritt(DT, [], [g]);
    for (const d of f.ereignisse.detonationen) if (d.art === 'blase') {
      jeSek[Math.floor(i * DT)]++;
      const h = rumpfAbstand(d.quelle.x, d.quelle.y, d.quelle.z);
      if (Math.abs(h) > 0.5) quelleOk = false;
    }
  }
  zeile('R45 Aufbau: Explosionen in s 1 | 2 | 3 | 4 (steigend, s 4 voll)', 's1 < s2 < s3 ≤ s4', jeSek.join(' | '), jeSek[0] < jeSek[1] && jeSek[1] < jeSek[2] && jeSek[2] <= jeSek[3] + 5);
  zeile('R45 Quelle des Grafik-Geschosses auf der Rumpfoberfläche (±0,5 m)', 'ja', quelleOk ? 'ja' : 'nein', quelleOk);
}

const dauer = (performance.now() - t0) / 1000;
zeile('Dauer der ganzen Datei', '≤ 60 s', `${f1(dauer)} s`, dauer <= 60, false);
console.table(zeilen);
if (harte) { console.log(`flakblase.mjs: ${harte} FEHLER`); process.exit(1); }
console.log('flakblase.mjs: alles ok');
