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
//   9) R43: ohne Gefahr 0, Gefahr +x → Zündorte auf +x
//   10–15) R46 Korridore (Nutzer: „Jeder Korridor soll sich über die Zeit aufbauen UND wieder abbauen … weich übergehen“):
//      10 Aufbau einer Gefahr je 0,25 s + wachsende Front · 11 zweite Gefahr baut eigenständig auf, erste bleibt voll ·
//      12 Abbau zündet weiter, Front zieht sich zurück, danach 0 · 13 90°-Sprung → Schwenk ≤ 90 °/s · 14 Aufbau-Regler
//      0,5/1,5/3 s + Klemmen · 15 Bündelung, Trennung, volle Plätze, Ausschalten, Lesefeld ohne Allokation.
//      MESS=1 gibt die Messreihen als JSON aus.
//   Seit R46 zählen 4) mit EINER Gefahr (voller Korridor = proSekunde) und 5) erst nach dem Aufbau; 7) hat Gefahren.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { erstelleFlak, FLAK, FLAK_BLASE, SORTE_BLASE } from '../src/sim/waffen/flak.js';
import { SCHIFFSDATEN, rumpfSperre } from '../src/sim/schiffe/index.js';
import { pruefeBefehl } from '../src/netz/stationsbefehle.js';
import { erstelleGefecht } from '../src/sim/gefecht.js';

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
  // R46: EINE Gefahr (ein voller Korridor + Rundum-Rest = genau proSekunde); erst den Aufbau abwarten, dann zählen
  const ring = gefahrRing().slice(0, 1);
  for (let i = 0; i < Math.ceil(FB.aufbau.standard / DT) + 1; i++) f.schritt(DT, [], ring);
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
    if (i <= FB.aufbau.standard / DT) continue; // R46: erst nach dem Aufbau zählen (vorher wächst die Front noch)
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
    // R46 (HANDOFF R43): Gefahren-Ring, sonst zündet die Blase hier nie (seit R43 nur bei Gefahr); die Ziele haben
    // 1e12 HP — sie sind nur Gefahr, die Türme schießen nicht auf sie (Befehle kommen aus bahnBefehl)
    flak.schritt(DT, b, mitBlase ? gefahrRing(pos) : []);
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
  zeile('R43 ohne Gefahr: gezündet · Korridore', '0 · 0', `${f.blase.gezuendet} · ${f.blase.korridore}`, f.blase.gezuendet === 0 && f.blase.korridore === 0);
  const g = { id: 1, pos: { x: 1500, y: 0, z: 0 }, vel: { x: -150, y: 0, z: 0 }, r: 6, hp: 1e12, hpMax: 1e12, aktiv: true };
  let plus = 0, alle = 0;
  for (let i = 0; i < 600; i++) {
    g.pos.x = Math.max(1200, 1500 - i * 150 * DT);
    f.schritt(DT, [], [g]);
    for (const d of f.ereignisse.detonationen) if (d.art === 'blase') { alle++; if (d.pos.x > 0) plus++; }
  }
  zeile('R43 Gefahr +x vor der Blase: Anteil Zündorte auf +x', '≥ 90 %', f1(100 * plus / Math.max(1, alle)) + ' % von ' + alle, alle > 50 && plus / alle >= 0.9);
}

// ---------- 10–15) R46 Korridore: Aufbau/Abbau je Korridor, wachsende Front, weicher Schwenk ----------
// Ohne Rahmen (Schiffs-Lokal = Welt, Mitte 0). Gefahren stehen still in 1500 m (kein Vorhalt → Richtung exakt).
const R46 = 250, VOLL = R46; // Radius der Messungen
const gefahrBei = (id, x, y, z) => ({ id, pos: { x: x * 1500, y: y * 1500, z: z * 1500 }, vel: { x: 0, y: 0, z: 0 }, r: 6, hp: 1e12, hpMax: 1e12, aktiv: true });
/** Läuft `fenster` 0,25-s-Fenster; je Fenster: Zündungen gesamt und je Achse (nächste von `achsen`), größter
 *  Rumpfabstand je Achse, Korridor-Schnappschuss (Kopie) am Fensterende. */
function fensterLauf(f, ziele, fenster, achsen = [[1, 0, 0]]) {
  const aus = [], W = 15; // 15 Schritte = 0,25 s
  for (let w = 0; w < fenster; w++) {
    const n = achsen.map(() => 0), hMax = achsen.map(() => 0);
    let alle = 0, hAlle = 0;
    for (let i = 0; i < W; i++) {
      f.schritt(DT, [], ziele);
      for (const d of f.ereignisse.detonationen) {
        if (d.art !== 'blase') continue;
        const l = Math.hypot(d.pos.x, d.pos.y, d.pos.z) || 1, h = rumpfAbstand(d.pos.x, d.pos.y, d.pos.z);
        let best = -2, a = 0;
        achsen.forEach(([x, y, z], k) => { const c = (d.pos.x * x + d.pos.y * y + d.pos.z * z) / l; if (c > best) { best = c; a = k; } });
        n[a]++; hMax[a] = Math.max(hMax[a], h); alle++; hAlle = Math.max(hAlle, h);
      }
    }
    aus.push({ n, hMax, alle, hAlle, korr: f.blase.korridore, K: f.blase.korridorListe.map((K) => ({ ...K })) });
  }
  return aus;
}
const winkel = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))) * 180 / Math.PI;
const VOLL_FENSTER = (f) => f.blase.proSekunde * 0.25; // Soll-Zündungen je Fenster mit EINEM vollen Korridor
const MESS = {}; // Zahlen für den Bericht

// 10) Kriterium 1: eine Gefahr → Aufbau über 1,5 s, Front wächst vom Rumpf nach außen
const fK = nurBlase(); fK.setzeBlase({ an: true, radius: R46, dichte: 1 });
const g1 = gefahrBei(1, 1, 0, 0), g2 = gefahrBei(2, 0, 1, 0), zieleK = [g1, g2]; g2.aktiv = false;
{
  const fw = fensterLauf(fK, zieleK, 12), voll = VOLL_FENSTER(fK);
  MESS.aufbau = fw.map((x) => x.alle);
  const steigt = fw.slice(0, 6).every((x, k) => k === 0 || x.alle >= fw[k - 1].alle - 3);
  const spaet = fw.slice(6).map((x) => x.alle / voll);
  const h05 = Math.max(fw[0].hAlle, fw[1].hAlle), hSpaet = Math.max(...fw.slice(6).map((x) => x.hAlle));
  zeile('R46 K1 Zündungen je 0,25 s (0–3 s) bei einer Gefahr, Soll voll ' + f1(voll), 'steigend 0 → voll in 1,5 s',
    MESS.aufbau.join(' '), fw[0].alle < 0.25 * voll && steigt && spaet.every((v) => v > 0.75 && v < 1.25));
  zeile('R46 K1 max. Rumpfabstand Zündorte 0–0,5 s · 1,5–3 s (Radius ' + R46 + ')', '≤ 0,5 R · ≥ 0,95 R',
    `${f1(h05)} · ${f1(hSpaet)} m`, h05 <= 0.5 * R46 && hSpaet >= 0.95 * R46);
  MESS.front = fw.slice(0, 7).map((x) => f1(x.K[0].front, 0)).join(' ');
  zeile('R46 K1 Front je 0,25 s · Stärke nach 1,5 s · Korridore', '→ R · 1 · 1', `${MESS.front} m · ${f1(fw[5].K[0].staerke, 3)} · ${fw[11].korr}`,
    Math.abs(fw[5].K[0].staerke - 1) < 1e-9 && fw[11].korr === 1 && Math.abs(fw[5].K[0].front - R46) < 1e-9);
}
// 11) Kriterium 2: zweite Gefahr aus +y, Korridor 1 voll → Korridor 2 baut eigenständig auf, Korridor 1 bleibt voll
{
  g2.aktiv = true;
  const fw = fensterLauf(fK, zieleK, 10, [[1, 0, 0], [0, 1, 0]]), voll = VOLL_FENSTER(fK);
  MESS.zwei = fw.map((x) => x.n.join('/'));
  const k1 = fw.map((x) => x.n[0] / voll), k2 = fw.map((x) => x.n[1]);
  const s1 = fw.map((x) => x.K[0].staerke), s2 = fw.map((x) => x.K[1].staerke);
  zeile('R46 K2 Zündungen je 0,25 s Korridor +x / +y nach Hinzukommen von +y', 'x voll, y 0 → voll (Mittel ab 1,5 s ≥ 85 %)',
    MESS.zwei.join(' '), k1.every((v) => v > 0.7 && v < 1.3) && k2[0] < 0.25 * voll && k2.slice(6).reduce((a, v) => a + v, 0) / 4 > 0.85 * voll);
  zeile('R46 K2 Stärke Korridor 1 (min) · Korridor 2 je 0,25 s · Korridore', '1 · 0 → 1 · 2',
    `${f1(Math.min(...s1), 3)} · ${s2.map((v) => f1(v, 2)).join(' ')} · ${fw[9].korr}`, Math.min(...s1) === 1 && s2[0] < 0.2 && s2[6] === 1 && fw[9].korr === 2);
}
// 12) Kriterium 3: Gefahren weg → Abbau über 1,5 s, Front zieht sich zurück, zündet dabei weiter, danach 0
{
  g1.aktiv = g2.aktiv = false;
  const fw = fensterLauf(fK, zieleK, 9);
  MESS.abbau = fw.map((x) => x.alle); MESS.abbauFront = fw.map((x) => f1(x.hAlle, 0));
  const zuendet = fw.slice(0, 5).every((x) => x.alle > 0), danach = fw.slice(6).every((x) => x.alle === 0 && x.korr === 0);
  const zurueck = fw.slice(0, 5).every((x, k) => k === 0 || x.hAlle <= fw[k - 1].hAlle + 1e-9);
  zeile('R46 K3 Zündungen je 0,25 s nach „Gefahr weg“ (2 Korridore)', '> 0 bis 1,25 s, ab 1,5 s 0', MESS.abbau.join(' '), zuendet && danach);
  zeile('R46 K3 max. Rumpfabstand je 0,25 s (Front zieht sich zurück) · Korridore am Ende', 'fallend · 0',
    `${MESS.abbauFront.join(' ')} m · ${fw[8].korr}`, zurueck && fw[8].korr === 0);
}
// 13) Kriterium 4: Gefahr springt um 90° → Achse schwenkt weich (≤ 90 °/s), derselbe Korridor bleibt voll
{
  const f = nurBlase(); f.setzeBlase({ an: true, radius: R46, dichte: 1 });
  const g = gefahrBei(1, 1, 0, 0);
  fensterLauf(f, [g], 8);
  g.pos.x = 0; g.pos.y = 1500; // Sprung +x → +y
  const fw = fensterLauf(f, [g], 8, [[1, 0, 0], [0, 1, 0]]);
  const ach = fw.map((x) => x.K[0]), w = ach.map((K) => winkel(K, { x: 1, y: 0, z: 0 }));
  const dw = w.map((v, k) => v - (k ? w[k - 1] : 0)), ok = dw.every((v) => v <= 22.5 + 1e-6);
  MESS.schwenk = w.map((v) => f1(v, 1));
  zeile('R46 K4 Achse nach 90°-Sprung: Winkel zu +x je 0,25 s', 'je ≤ 22,5°, 90° nach ~1 s', MESS.schwenk.join(' ') + '°',
    ok && Math.abs(w[3] - 90) < 1e-6 && w[2] < 90);
  zeile('R46 K4 während des Schwenks: Korridore · kleinste Stärke · Zündungen je 0,25 s', '1 · 1 · ~voll',
    `${Math.max(...fw.map((x) => x.korr))} · ${f1(Math.min(...ach.map((K) => K.staerke)), 3)} · ${fw.map((x) => x.alle).join(' ')}`,
    fw.every((x) => x.korr === 1) && Math.min(...ach.map((K) => K.staerke)) === 1 && fw.every((x) => x.alle > 0.7 * VOLL_FENSTER(f)));
}
// 14) Kriterium 5: Aufbau-Regler 0,5 s / 1,5 s / 3 s — Schritte bis voll und bis leer, Zündungen in den ersten 0,5 s
{
  const zeilenA = [];
  let ok = true;
  for (const a of [0.5, 1.5, 3]) {
    const f = nurBlase(); f.setzeBlase({ an: true, radius: R46, dichte: 1, aufbau: a });
    const g = gefahrBei(1, 1, 0, 0);
    let bisVoll = -1, erste = 0, bisLeer = -1;
    for (let i = 0; i < 300; i++) {
      f.schritt(DT, [], [g]);
      if (i < 30) erste += f.ereignisse.detonationen.length;
      if (bisVoll < 0 && f.blase.korridorListe[0].staerke === 1) bisVoll = i + 1;
    }
    g.aktiv = false;
    for (let i = 0; i < 300 && bisLeer < 0; i++) { f.schritt(DT, [], [g]); if (f.blase.korridore === 0) bisLeer = i + 1; }
    const soll = Math.round(a * 60);
    ok = ok && Math.abs(bisVoll - soll) <= 1 && Math.abs(bisLeer - soll) <= 1 && f.blase.aufbauZeit === a;
    zeilenA.push(`${a} s: ${bisVoll}/${bisLeer} Schritte, ${erste} in 0,5 s`);
  }
  MESS.regler = zeilenA;
  zeile('R46 K5 Aufbau-Regler: Schritte bis voll / bis leer (Soll 60 · aufbau) · Zündungen in den ersten 0,5 s', '±1 Schritt',
    zeilenA.join(' · '), ok);
  const f = nurBlase(); f.setzeBlase({ an: true, aufbau: 2 });
  const a1 = f.blase.aufbauZeit === 2; f.setzeBlase({ aufbau: NaN }); const a2 = f.blase.aufbauZeit === FB.aufbau.standard;
  f.setzeBlase({ aufbau: 99 }); const a3 = f.blase.aufbauZeit === FB.aufbau.max; f.setzeBlase({ aufbau: 0 }); const a4 = f.blase.aufbauZeit === FB.aufbau.min;
  f.setzeBlase({ radius: 100 }); const a5 = f.blase.aufbauZeit === FB.aufbau.min;
  zeile('R46 setzeBlase aufbau: 2 · NaN → Standard · 99 → max · 0 → min · nur radius lässt aufbau stehen', 'alle ja',
    [a1, a2, a3, a4, a5].map((x) => (x ? 'ja' : 'nein')).join(' · '), a1 && a2 && a3 && a4 && a5);
}
// 15) Bündelung, Trennung, volle Plätze, Ausschalten
{
  const f = nurBlase(); f.setzeBlase({ an: true, radius: R46, dichte: 1 });
  const c = Math.cos(20 * Math.PI / 180), s = Math.sin(20 * Math.PI / 180);
  const a = gefahrBei(1, 1, 0, 0), b = gefahrBei(2, c, s, 0);
  for (let i = 0; i < 120; i++) f.schritt(DT, [], [a, b]);
  const gebuendelt = f.blase.korridore;
  b.pos.x = 0; b.pos.y = 1500; // b läuft 90° weg → löst sich, eigener Korridor bei 0
  f.schritt(DT, [], [a, b]);
  const L = f.blase.korridorListe.filter((K) => K.aktiv), getrennt = L.length === 2 && L.some((K) => K.staerke === 1) && L.some((K) => K.staerke < 0.05);
  zeile('R46 zwei Gefahren 20° auseinander → Korridore · eine läuft 90° weg → neuer Korridor bei 0', '1 · ja',
    `${gebuendelt} · ${getrennt ? 'ja' : 'nein'}`, gebuendelt === 1 && getrennt);
  // Ikosaeder-Ecken: 12 Richtungen, je ≥ 63° auseinander (> Kegel 40°) → jede braucht einen eigenen Korridor
  const ph = (1 + Math.sqrt(5)) / 2, ecken = [];
  for (const a of [-1, 1]) for (const b of [-ph, ph]) ecken.push([0, a, b], [a, b, 0], [b, 0, a]);
  const viele = ecken.map(([x, y, z], k) => { const l = Math.hypot(x, y, z); return gefahrBei(10 + k, x / l, y / l, z / l); });
  const fv = nurBlase(); fv.setzeBlase({ an: true, radius: R46, dichte: 1 });
  for (let i = 0; i < 30; i++) fv.schritt(DT, [], viele);
  zeile('R46 12 Gefahren (Ikosaeder, ≥ 63° Abstand) → Korridore (max ' + FB.korridor.max + ') · korridorVoll > 0', `${FB.korridor.max} · ja`,
    `${fv.blase.korridore} · ${fv.blase.korridorVoll}`, fv.blase.korridore === FB.korridor.max && fv.blase.korridorVoll > 0);
  f.setzeBlase({ an: false }); const leer = f.blase.korridore === 0; f.setzeBlase({ an: true });
  b.aktiv = false; f.schritt(DT, [], [a, b]);
  zeile('R46 Ausschalten leert die Korridore · nach Wiedereinschalten Stärke 1 Schritt', '0 · 1/90',
    `${f.blase.korridore} → ${leer ? 0 : 'NICHT 0'} · ${f1(f.blase.korridorListe.find((K) => K.aktiv)?.staerke ?? -1, 4)}`,
    leer && Math.abs(f.blase.korridorListe.find((K) => K.aktiv).staerke - DT / FB.aufbau.standard) < 1e-12);
  // Lesefeld ohne Allokation: dieselben Objekte nach vielen Schritten
  const vor = fv.blase.korridorListe[0]; for (let i = 0; i < 60; i++) fv.schritt(DT, [], viele);
  zeile('R46 korridorListe: feste Länge, dieselben Objekte', `${FB.korridor.max} · ja`,
    `${fv.blase.korridorListe.length} · ${fv.blase.korridorListe[0] === vor ? 'ja' : 'nein'}`, fv.blase.korridorListe.length === FB.korridor.max && fv.blase.korridorListe[0] === vor);
}
// 16) R46 Weg des Reglers: Netz-Schema → Zentrale → Gefecht → flak.blase.aufbauZeit
{
  const ok = (b) => pruefeBefehl({ station: 'waffen', art: 'blase', ...b }).ok;
  const schema = ok({ aufbau: 2 }) && ok({ aufbau: FB.aufbau.min }) && ok({ aufbau: FB.aufbau.max }) && !ok({ aufbau: 0.4 }) && !ok({ aufbau: 3.1 })
    && !ok({ aufbau: NaN }) && !ok({ aufbau: '2' }) && ok({ an: true });
  const g = erstelleGefecht();
  const std = g.zentrale.zustand.waffen.blase.aufbau === FB.aufbau.standard;
  g.zentrale.befehl({ station: 'waffen', art: 'blase', an: true, aufbau: 2.5 });
  g.schritt(DT, {}, { modus: 'sperrfeuer', feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 });
  const weiter = g.zentrale.zustand.waffen.blase.aufbau === 2.5 && g.flak.blase.aufbauZeit === 2.5 && g.flak.blase.an;
  g.zuruecksetzen();
  const neu = g.zentrale.zustand.waffen.blase.aufbau === FB.aufbau.standard;
  zeile('R46 waffen.blase { aufbau }: Schema 0,5–3 (sonst abgewiesen) · Start 1,5 · Zentrale → flak.blase.aufbauZeit · Neustart 1,5', 'ja · ja · ja · ja',
    [schema, std, weiter, neu].map((x) => (x ? 'ja' : 'nein')).join(' · '), schema && std && weiter && neu);
}
if (process.env.MESS) console.log(JSON.stringify(MESS, null, 1));

const dauer = (performance.now() - t0) / 1000;
zeile('Dauer der ganzen Datei', '≤ 60 s', `${f1(dauer)} s`, dauer <= 60, false);
console.table(zeilen);
if (harte) { console.log(`flakblase.mjs: ${harte} FEHLER`); process.exit(1); }
console.log('flakblase.mjs: alles ok');
