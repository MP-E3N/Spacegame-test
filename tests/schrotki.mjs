// ZWECK: Abnahme der Schrot-Turmsteuerung (Runde 41, `node tests/schrotki.mjs`, Besitzer KI-Beauftragter, E-R41-8).
//        Nutzer: „Das neue Geschütz zielt NICHT auf einzelne Ziele, sondern feuert dauernd und füllt den ganzen Raum der
//        Blase mit Flak … letzte Nahverteidigung“; feuert nur, wenn ein Gegner/eine Rakete in oder kurz vor der Blase ist.
//   A) Bitgleich: Bollwerk-Türme 0–20 geben mit 4 angehängten Schrot-Türmen exakt dieselben Befehle wie ohne
//      (Sperr-/Zielfeuer, gatlingModus, Schrot an/aus, Radius, Hand und Zuweisung auf einen Schrot-Turm)
//   B) R42 Zielen (ersetzt die R41-Bahn und das Verweilen): Wellen aus Raketen + Jägern — Feuer nur mit eigenem aktivem
//      Ziel, zielId = eigenes Ziel, Winkel Befehl ↔ Vorhaltpunkt und ↔ nächste Bedrohung, Befehlstempo ≤ Richttempo,
//      mehrere Ziele → mehrere Rohr-Ziele; Fächer-Ausschlag, Zielwechsel nach Abschuss, Vorab-Schwenk vor dem Rand
//   C) Feuer: ohne Bedrohung 0, Beginn am Rand (Jäger, Rakete, Radius 50/400, Klemmung, ohne kugeln), Nachlauf,
//      Feuer halt / Schrot aus / Typ aus, unabhängig von der Priorität
//   D) Rechenzeit (Schrot-Anteil je Takt) · E) Gleichlauf und zuruecksetzen()
// Plätze: die Schrot-Türme des Bollwerks (ids 21–24, Schiffbauer R41). Schiff steht im Ursprung
// (Schiffsrahmen = Welt). Ersatz-Turm: keiner — gemessen wird der BEFEHL (die KI entscheidet, die Waffe führt aus).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { performance } from 'node:perf_hooks';
import { erstelleTurmKi, TURMKI } from '../src/sim/ki/turmziel.js';
import { erstelleAngreifer } from '../src/sim/ki/angreifer.js';
import { SCHIFFSDATEN, rumpfSperre } from '../src/sim/schiffe/index.js';
import { erstelleFlak, WAFFEN_TYP, schrotRadiusWert } from '../src/sim/waffen/flak.js';
import { zufall } from '../src/sim/zufall.js';

const START = performance.now(), DT = 1 / 60, GRAD = Math.PI / 180, ST = WAFFEN_TYP.schrot, SK = TURMKI.schrot;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const L = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const umbruch = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));

// ---------- Aufbau: Bollwerk + 4 Schrot-Türme hinten angehängt ----------
// WARUM ALT = ohne Schrot: der Vergleich A braucht das Bollwerk von R40 (Schrot-Türme hängen hinten an, ids 21–24)
const B = SCHIFFSDATEN.bollwerk, KUG = B.kugeln, ALT = B.tuerme.filter((l) => l.typ !== 'schrot'), SCHROT = B.tuerme.filter((l) => l.typ === 'schrot');
const LAF = ALT.concat(SCHROT), NA = ALT.length, IS = SCHROT.map((l, k) => NA + k);
if (SCHROT.length !== 4 || B.tuerme.some((l, i) => l !== LAF[i])) throw new Error('Bollwerk: erwartet 21 alte + 4 Schrot-Türme am Ende');
const rumpf = (l) => rumpfSperre(l, B.teile);
const flakAlt = erstelleFlak({ lafetten: ALT, schiff: { hindernisse: ALT, rumpf } });
const flakNeu = erstelleFlak({ lafetten: LAF, schiff: { hindernisse: LAF, rumpf } });
const KZ = { ...TURMKI.killzone, ein: 900, aus: 1000 }, MITTE = { x: 0, y: 0, z: 0 };
// WARUM bei A die alte erreichbar-Funktion für 0–20: die Nachbar-Sperre der Waffe kennt die neuen Türme (das ist Sache
// der Waffe/des Schiffbauers) — hier wird nur die KI verglichen
const neuKi = (o = {}) => erstelleTurmKi({ startwert: 202, lafetten: LAF, mitte: MITTE, killzone: KZ, kugeln: KUG,
  erreichbar: flakNeu.erreichbar, ...o });
const SCHIFF = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, zerstoert: false };
const zapfen = (l) => { const s = l.oben === false ? -1 : 1; return { x: l.x, y: l.y + s * l.zapfen.y, z: l.z, s }; };
/** Rumpfabstand (nächste Kugel, Oberfläche) und Annäherung an diese Kugel. */
function rumpfAbstand(p, v) {
  let d = Infinity, an = 0;
  for (const k of KUG) {
    const ex = p.x - k.x, ey = p.y - k.y, ez = p.z - k.z, e = L(ex, ey, ez);
    if (e - k.r < d) { d = e - k.r; an = -(v.x * ex + v.y * ey + v.z * ez) / e; }
  }
  return { d, an };
}
const ziel = (id, art, p, v) => ({ id, aktiv: true, angriff: false, r: 6, hp: 100, hpMax: 100, art, panzer: 0, pos: { ...p }, vel: { ...v } });

// ---------- A) Bitgleichheit der alten Türme ----------
{
  const hash = () => { let h1 = 0x811c9dc5, h2 = 0x2545f491; const dv = new DataView(new ArrayBuffer(8));
    const m = (x) => { dv.setFloat64(0, +x); for (const o of [0, 4]) { const u = dv.getUint32(o); h1 = Math.imul(h1 ^ u, 16777619) >>> 0; h2 = (Math.imul(h2 ^ (u >>> 3), 2246822519) + u) >>> 0; } };
    return { m, wert: () => h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') }; };
  const varianten = [
    ['Sperrfeuer folgt', () => ({ modus: 'sperrfeuer', feuerFrei: true, folgen: true, v0: 1100 })],
    ['Zielfeuer + Priorität Rakete', () => ({ modus: 'zielfeuer', feuerFrei: true, folgen: true, prioritaet: 'rakete' })],
    ['gatlingModus Ziel, Zerleger Sperr', () => ({ modus: 'sperrfeuer', gatlingModus: 'zielfeuer', feuerFrei: true, folgen: true })],
  ];
  const zeigen = [];
  let alleGleich = true;
  for (const [name, bef] of varianten) {
    const kA = erstelleTurmKi({ startwert: 202, lafetten: ALT, mitte: MITTE, killzone: KZ, erreichbar: flakAlt.erreichbar });
    const kB = neuKi({ erreichbar: (i, g, n) => (i < NA ? flakAlt.erreichbar(i, g, n) : flakNeu.erreichbar(i, g, n)) });
    const ang = erstelleAngreifer({ startwert: 404 }), ev = { treffer: [], detonationen: [] };
    const hA = hash(), hB = hash();
    let abw = 0, schrotFeuer = 0;
    for (let k = 0; k < 3600; k++) {
      ang.schritt(DT, ev, SCHIFF, KUG);
      const a = bef(), b = bef();
      // Schrot-Felder und Störer nur bei B: an/aus alle 10 s, Radius wechselt, Hand + Zuweisung auf Schrot-Türme
      b.schrot = Math.floor(k / 600) % 2 === 0; b.schrotRadius = k % 1200 < 600 ? 400 : 100;
      if (k >= 1800) { b.manuell = IS[0]; b.zuweisung = { [IS[1]]: ang.ziele.find((z) => z.aktiv)?.id ?? -1 }; }
      const ba = kA.schritt(DT, a, ang.ziele, null), bb = kB.schritt(DT, b, ang.ziele, null);
      for (let i = 0; i < NA; i++) {
        for (const [h, x] of [[hA, ba[i]], [hB, bb[i]]]) {
          h.m(x.punkt.x); h.m(x.punkt.y); h.m(x.punkt.z); h.m(x.feuer ? 1 : 0); h.m(x.zielId ?? -1); h.m(x.toleranz);
          h.m(x.zuender); h.m(x.streuKugel); h.m(x.streuTiefe); h.m(x.leuchtspur ? 1 : 0); h.m(x.munition === 'panzer' ? 1 : 0);
        }
        if (ba[i].punkt.x !== bb[i].punkt.x || ba[i].feuer !== bb[i].feuer || ba[i].zielId !== bb[i].zielId) abw++;
      }
      for (const i of IS) if (bb[i].feuer) schrotFeuer++;
    }
    const gleich = hA.wert() === hB.wert() && abw === 0;
    alleGleich &&= gleich;
    zeigen.push(`${name}: ${gleich ? 'gleich' : `ANDERS (${abw})`}, Schrot-Feuer ${schrotFeuer}`);
  }
  zeile('A Türme 0–20 mit/ohne 4 Schrot-Türme (3 × 60 s, Schrot an/aus, Radius, Hand + Zuweisung auf Schrot)', 'gleich',
    zeigen.join(' · '), alleGleich);
}

// ---------- B) R42 Zielen: Vorhalt + Fächer, Verteilung, Zielwechsel, Vorab-Schwenk ----------
// WARUM neu (R42): die R41-Bahn über das ganze Schussfeld ist ersetzt — jedes Rohr folgt jetzt dem Vorhaltpunkt SEINES
// Ziels ± Fächer (TURMKI.schrot.faecher). Gemessen wird der BEFEHL vom Zapfen aus (wie die KI rechnet, ersatzM).
const BEF0 = { modus: 'sperrfeuer', feuerFrei: true, folgen: true };
const turmWinkel = (l, dx, dy, dz) => { const s = l.oben === false ? -1 : 1, d = L(dx, dy, dz); return [Math.atan2(s * dx, dz), Math.asin(s * dy / d)]; };
const winkel = (ax, ay, az, bx, by, bz) => Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by + az * bz) / ((L(ax, ay, az) * L(bx, by, bz)) || 1))));
/** Winkel Befehlsrichtung (Rohr i) ↔ Punkt p, vom Zapfen aus. */
const befehlWinkel = (i, b, p) => { const m = zapfen(LAF[i]); return winkel(b.punkt.x - m.x, b.punkt.y - m.y, b.punkt.z - m.z, p.x - m.x, p.y - m.y, p.z - m.z); };
const vorhaltPunkt = (ki, i) => ({ x: ki.schrot.vorhalt[3 * i], y: ki.schrot.vorhalt[3 * i + 1], z: ki.schrot.vorhalt[3 * i + 2] });
const quantil = (a, q) => { const s = Float64Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };
const mittelW = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
{
  // B1 Wellen: alle 1,5 s zwei Ziele aus zufälliger Richtung in 1500 m (abwechselnd Rakete 450 m/s / Jäger 170 m/s),
  // Kurs auf eine zufällige Rumpfkugel; am Rumpf (Abstand < 5 m) verschwinden sie. 40 s, Radius 250.
  const ki = neuKi(), rnd = zufall(4242), ziele = [], T = 2400;
  for (let j = 0; j < 16; j++) { const z = ziel(100 + j, 'boot', { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }); z.aktiv = false; ziele.push(z); }
  const wV = [], wPos = [], wNah = [], vor = IS.map(() => null);
  let feuer = 0, ohneZiel = 0, idFalsch = 0, maxG = 0, maxN = 0, mehrfach = 0, verteilt = 0, nr = 0;
  for (let k = 0; k < T; k++) {
    if (k % 90 === 0) for (let e = 0; e < 2; e++) {
      const z = ziele[nr++ % ziele.length], rak = (nr & 1) === 1, y = 2 * rnd() - 1, g = 2 * Math.PI * rnd(), c = Math.sqrt(1 - y * y);
      const kz = KUG[Math.floor(rnd() * KUG.length)], sp = rak ? 450 : 170;
      z.art = rak ? 'rakete' : 'boot'; z.r = rak ? 3 : 6; z.aktiv = true;
      z.pos.x = kz.x + 1500 * Math.sin(g) * c; z.pos.y = kz.y + 1500 * y; z.pos.z = kz.z + 1500 * Math.cos(g) * c;
      const dx = kz.x - z.pos.x, dy = kz.y - z.pos.y, dz = kz.z - z.pos.z, d = L(dx, dy, dz);
      z.vel.x = dx / d * sp; z.vel.y = dy / d * sp; z.vel.z = dz / d * sp;
    }
    for (const z of ziele) if (z.aktiv) {
      z.pos.x += z.vel.x * DT; z.pos.y += z.vel.y * DT; z.pos.z += z.vel.z * DT;
      if (rumpfAbstand(z.pos, z.vel).d < 5) z.aktiv = false;
    }
    const bb = ki.schritt(DT, { ...BEF0, schrotRadius: 250 }, ziele, null);
    const ids = new Set(); let mitZ = 0;
    IS.forEach((i, q) => {
      const b = bb[i], l = LAF[i], m = zapfen(l), zid = ki.schrot.ziel[i];
      const [g, n] = turmWinkel(l, b.punkt.x - m.x, b.punkt.y - m.y, b.punkt.z - m.z);
      if (vor[q]) { maxG = Math.max(maxG, Math.abs(umbruch(g - vor[q][0])) / DT); maxN = Math.max(maxN, Math.abs(n - vor[q][1]) / DT); }
      vor[q] = [g, n];
      if (zid >= 0) { mitZ++; ids.add(zid); }
      if (!b.feuer) return;
      feuer++;
      const z = ziele.find((x) => x.id === zid);
      if (zid < 0 || !z || !z.aktiv) { ohneZiel++; return; }
      if (b.zielId !== zid) idFalsch++;
      wV.push(befehlWinkel(i, b, vorhaltPunkt(ki, i)));
      wPos.push(befehlWinkel(i, b, z.pos));
      let best = Math.PI;
      for (const x of ziele) if (x.aktiv && L(x.pos.x - m.x, x.pos.y - m.y, x.pos.z - m.z) <= 1200) best = Math.min(best, befehlWinkel(i, b, x.pos));
      wNah.push(best);
    });
    if (mitZ >= 2 && ki.schrot.erreichbar >= 2) { mehrfach++; if (ids.size >= 2) verteilt++; }
  }
  const g12 = wV.filter((w) => w <= 12 * GRAD).length / (wV.length || 1), n20 = wNah.filter((w) => w < 20 * GRAD).length / (wNah.length || 1);
  zeile(`B1 Wellen 40 s (${nr} Ziele, R 250): Feuer-Takte · davon ohne eigenes aktives Ziel · zielId ≠ eigenes Ziel`, '> 0 · 0 · 0',
    `${feuer} · ${ohneZiel} · ${idFalsch}`, feuer > 0 && ohneZiel === 0 && idFalsch === 0);
  zeile('B1 Winkel Befehl ↔ Vorhaltpunkt beim Feuern: Mittel · Anteil ≤ 12°', '≤ 10° · ≥ 95 %', `${f1(mittelW(wV) / GRAD)}° · ${f1(100 * g12)} %`,
    mittelW(wV) <= 10 * GRAD && g12 >= 0.95);
  zeile('B1 Winkel Befehl ↔ nächste Bedrohung ≤ 1200 m beim Feuern (wie Messung PL, vorher 102°): Mittel · Anteil < 20°', '< 15° · ≥ 90 %',
    `${f1(mittelW(wNah) / GRAD)}° · ${f1(100 * n20)} %`, mittelW(wNah) < 15 * GRAD && n20 >= 0.9);
  zeile('B1 Winkel Befehl ↔ eigenes Ziel (heutige Lage, ohne Vorhalt) beim Feuern: Mittel · 95 %', 'Info',
    `${f1(mittelW(wPos) / GRAD)}° · ${f1(quantil(wPos, 0.95) / GRAD)}°`, true);
  const rg = ST.richtGeschw[0] / GRAD, rn = ST.richtGeschw[1] / GRAD;
  zeile('B1 Befehlstempo Gier · Nick (max, 4 Rohre, 40 s)', `≤ ${f1(rg)} · ≤ ${f1(rn)} °/s`, `${f1(maxG / GRAD)} · ${f1(maxN / GRAD)} °/s`,
    maxG <= ST.richtGeschw[0] + 1e-9 && maxN <= ST.richtGeschw[1] + 1e-9);
  // WARUM ≤ feuerWinkel: weiter als der Feuerwinkel darf der Fächer nicht ausschlagen, sonst schweigt das Rohr am Rand
  zeile('B1 ≥ 2 Rohre mit Ziel und ≥ 2 erreichbare Ziele → ≥ 2 verschiedene Ziele (Anteil der Takte)', '≥ 95 %',
    `${f1(100 * verteilt / (mehrfach || 1))} % von ${mehrfach}`, mehrfach > 60 && verteilt >= 0.95 * mehrfach);
}
{
  // B2 Fächer: ein Ziel steht 250 m an Backbord (obere Rohre erreichen es), 10 s — Ausschlag um den Vorhaltpunkt
  const ki = neuKi(), zi = [ziel(1, 'boot', { x: 250, y: 2, z: 0 }, { x: 0, y: 0, z: 0 })];
  const w = [];
  for (let k = 0; k < 600; k++) {
    const bb = ki.schritt(DT, BEF0, zi, null);
    if (k >= 180) for (const i of IS) if (ki.schrot.ziel[i] === 1) w.push(befehlWinkel(i, bb[i], vorhaltPunkt(ki, i)));
  }
  const mx = w.length ? Math.max(...w) : NaN, fw = SK.feuerWinkel / GRAD;
  zeile(`B2 Fächer um stehendes Ziel (${SK.faecher / GRAD}° Soll): größter · mittlerer Ausschlag`, `${f1(0.75 * SK.faecher / GRAD)}–${f1(fw)}° · > 2°`,
    `${f1(mx / GRAD)}° · ${f1(mittelW(w) / GRAD)}°`, w.length > 0 && mx >= 0.75 * SK.faecher && mx <= SK.feuerWinkel + 1e-9 && mittelW(w) > 2 * GRAD);
}
{
  // B3 Zielwechsel nach Abschuss: zwei Ziele stehen 250 m an Backbord, 60 m auseinander; nach 5 s verschwindet das Ziel
  // des ersten Rohrs mit Ziel → dieses Rohr nimmt das andere (neues Ziel, wieder Feuer)
  const ki = neuKi(), zi = [ziel(1, 'boot', { x: 250, y: 2, z: -30 }, { x: 0, y: 0, z: 0 }), ziel(2, 'boot', { x: 250, y: 2, z: 30 }, { x: 0, y: 0, z: 0 })];
  let rohr = -1, alt = -1, neuNach = -1, feuerNach = -1;
  for (let k = 0; k < 600; k++) {
    if (k === 300) { rohr = IS.find((i) => ki.schrot.ziel[i] >= 0) ?? -1; alt = rohr >= 0 ? ki.schrot.ziel[rohr] : -1; const z = zi.find((x) => x.id === alt); if (z) z.aktiv = false; }
    const bb = ki.schritt(DT, BEF0, zi, null);
    if (k >= 300 && rohr >= 0) {
      const zid = ki.schrot.ziel[rohr];
      if (neuNach < 0 && zid >= 0 && zid !== alt) neuNach = (k - 300 + 1) * DT;
      if (feuerNach < 0 && neuNach >= 0 && bb[rohr].feuer) feuerNach = (k - 300 + 1) * DT;
    }
  }
  zeile('B3 Zielwechsel nach Abschuss: neues Ziel nach · wieder Feuer nach', '≤ 0,5 s · ≤ 0,5 s',
    `${neuNach.toFixed(2)} s · ${feuerNach < 0 ? '–' : feuerNach.toFixed(2) + ' s'}`, rohr >= 0 && neuNach >= 0 && neuNach <= 0.5 && feuerNach >= 0 && feuerNach <= 0.5);
}
{
  // B4 Vorab-Schwenk: Jäger 170 m/s von Backbord aus 1500 m, R 250 — das Rohr hat das Ziel lange vor dem Rand und ist
  // am Rand schon ausgerichtet (Feuerbeginn am Rand prüft auch C)
  const ki = neuKi(), v = { x: -170, y: 0, z: 0 }, zi = [ziel(5, 'boot', { x: 1500, y: 0, z: 0 }, v)];
  let ersterZiel = -1, rand = -1, amRand = -1;
  for (let k = 0; k < 900 && rand < 0; k++) {
    const z = zi[0]; z.pos.x += v.x * DT;
    const { d, an } = rumpfAbstand(z.pos, v);
    const bb = ki.schritt(DT, BEF0, zi, null);
    if (ersterZiel < 0 && IS.some((i) => ki.schrot.ziel[i] === 5)) ersterZiel = k;
    if (d <= 250 + Math.max(SK.randMin, an * SK.randZeit)) {
      rand = k;
      const r = IS.filter((i) => ki.schrot.ziel[i] === 5);
      amRand = r.length ? Math.max(...r.map((i) => befehlWinkel(i, bb[i], vorhaltPunkt(ki, i)))) : NaN;
    }
  }
  const vorab = ersterZiel >= 0 && rand >= 0 ? (rand - ersterZiel) * DT : -1;
  zeile('B4 Vorab-Schwenk: Ziel zugeteilt vor dem Rand · größter Winkel Befehl ↔ Vorhalt am Rand', `≥ 1,5 s · ≤ ${f1(SK.feuerWinkel / GRAD)}°`,
    `${f1(vorab)} s · ${f1(amRand / GRAD)}°`, vorab >= 1.5 && amRand <= SK.feuerWinkel + 1e-9);
}

// ---------- C) Feuerbedingung ----------
const BEF = { modus: 'sperrfeuer', feuerFrei: true, folgen: true };
/** Ziel fliegt geradeaus; liefert ersten Takt mit Bedrohung (KI), mit Feuer (ein Schrot-Rohr) und erwarteten Takt. */
function anflug({ art = 'boot', p0, v, R, befehl = {}, ohneKugeln = false, T = 1200, aus = -1 }) {
  const ki = neuKi(ohneKugeln ? { kugeln: null } : {});
  const z = ziel(5, art, p0, v), ziele = [z];
  let erw = -1, bed = -1, feu = -1, ende = -1, letzteBedrohung = -1;
  for (let k = 0; k < T; k++) {
    z.pos.x += v.x * DT; z.pos.y += v.y * DT; z.pos.z += v.z * DT;
    if (k === aus) z.aktiv = false;
    if (z.aktiv && erw < 0) {
      const rr = schrotRadiusWert(R);
      let d, an;
      if (ohneKugeln) { const e = L(z.pos.x, z.pos.y, z.pos.z); d = e; an = -(v.x * z.pos.x + v.y * z.pos.y + v.z * z.pos.z) / e; } else ({ d, an } = rumpfAbstand(z.pos, v));
      if (d <= rr + Math.max(SK.randMin, an * SK.randZeit)) erw = k;
    }
    const bb = ki.schritt(DT, { ...BEF, schrotRadius: R, ...befehl }, ziele, null);
    if (ki.schrot.rest > 0 && bed < 0) bed = k;
    const f = IS.some((i) => bb[i].feuer);
    if (f && feu < 0) feu = k;
    if (ki.schrot.rest > 0) letzteBedrohung = k;
  }
  if (aus >= 0) ende = letzteBedrohung - aus;
  return { erw, bed, feu, ende };
}
{
  // leer / weit weg
  const ki = neuKi(); let n0 = 0;
  const leer = [ziel(1, 'boot', { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })]; leer[0].aktiv = false;
  for (let k = 0; k < 600; k++) { const bb = ki.schritt(DT, BEF, leer, null); for (const i of IS) n0 += bb[i].feuer ? 1 : 0; }
  const fern = [ziel(2, 'boot', { x: 2000, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })];
  for (let k = 0; k < 600; k++) { const bb = ki.schritt(DT, BEF, fern, null); for (const i of IS) n0 += bb[i].feuer ? 1 : 0; }
  zeile('C Feuer ohne Bedrohung (kein Ziel / Ziel steht 2000 m weit, je 10 s)', '0', n0, n0 === 0);
  // Anflüge: Beginn genau am Rand
  const faelle = [
    ['Jäger 170 m/s von Backbord, R 250', { p0: { x: 1500, y: 0, z: 0 }, v: { x: -170, y: 0, z: 0 }, R: 250 }],
    ['Rakete 450 m/s von vorn, R 250, Priorität Jäger', { art: 'rakete', p0: { x: 0, y: 30, z: 2500 }, v: { x: 0, y: 0, z: -450 }, R: 250, befehl: { prioritaet: 'jaeger' } }],
    ['Jäger von oben, R 50', { p0: { x: 0, y: 900, z: 0 }, v: { x: 0, y: -170, z: 0 }, R: 50 }],
    ['Jäger schräg, R 400', { p0: { x: 1200, y: 600, z: -800 }, v: { x: -110, y: -60, z: 80 }, R: 400 }],
    ['Klemmung R 10 → 50', { p0: { x: 0, y: -900, z: 0 }, v: { x: 0, y: 170, z: 0 }, R: 10 }],
    ['Klemmung R 1000 → 400', { p0: { x: -1500, y: 0, z: 0 }, v: { x: 170, y: 0, z: 0 }, R: 1000 }],
    ['Radius fehlt → 250', { p0: { x: 1500, y: 0, z: 0 }, v: { x: -170, y: 0, z: 0 }, R: undefined }],
    ['ohne kugeln: Abstand zur Mitte', { p0: { x: 1500, y: 0, z: 0 }, v: { x: -170, y: 0, z: 0 }, R: 250, ohneKugeln: true }],
  ];
  let schlechtB = 0, schlechtF = 0; const txt = [];
  for (const [name, o] of faelle) {
    const r = anflug(o);
    const dB = r.bed - r.erw, dF = r.feu - r.erw;
    if (r.erw < 0 || dB < 0 || dB > 1) schlechtB++;
    if (r.erw < 0 || dF < 0 || dF > 1) schlechtF++;
    txt.push(`${name}: ${dB}/${dF}`);
  }
  zeile('C Feuerbeginn nach Rand (Takte, Bedrohung/Feuer eines Rohrs) — 8 Anflüge', '0…1 / 0…1', txt.join(' · '), schlechtB === 0 && schlechtF === 0);
  const na = anflug({ p0: { x: 200, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, R: 250, aus: 300, T: 600 });
  zeile('C Nachlauf: letzter Takt mit Feuerfreigabe nach Verschwinden des Ziels (1 s = 60 Takte inkl. Takt 0)', `${SK.nachlauf * 60 - 1} ± 1 Takte`, na.ende, Math.abs(na.ende - (SK.nachlauf * 60 - 1)) <= 1);
  const still = [['Feuer halt', { feuerFrei: false }], ['Schrot aus', { schrot: false }], ['Typ aus (typen.schrot)', { typen: { schrot: false } }]].map(([name, b]) => {
    const r = anflug({ p0: { x: 300, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, R: 250, befehl: b, T: 300 });
    return `${name}: ${r.feu < 0 ? 0 : 'FEUER'}`;
  });
  zeile('C kein Feuer trotz Bedrohung bei', '0 / 0 / 0', still.join(' · '), still.every((s) => s.endsWith(': 0')));
  // Schrot aus: Rohr steht, beim Einschalten kein Sprung
  const ki2 = neuKi(), zi = [ziel(1, 'boot', { x: 60, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })];
  let sprung = 0, steht = true; const alt = IS.map(() => ({ x: 0, y: 0, z: 0 }));
  for (let k = 0; k < 900; k++) {
    const an = k < 300 || k >= 600;
    const bb = ki2.schritt(DT, { ...BEF, schrot: an }, zi, null);
    IS.forEach((i, q) => {
      const p = bb[i].punkt, l = LAF[i], m = zapfen(l), a = alt[q];
      if (k > 0) {
        const w1 = turmWinkel(l, a.x - m.x, a.y - m.y, a.z - m.z), w2 = turmWinkel(l, p.x - m.x, p.y - m.y, p.z - m.z);
        const r = Math.max(Math.abs(umbruch(w2[0] - w1[0])) / ST.richtGeschw[0], Math.abs(w2[1] - w1[1]) / ST.richtGeschw[1]) / DT;
        sprung = Math.max(sprung, r);
        if (!an && k > 300 && (p.x !== a.x || p.y !== a.y || p.z !== a.z)) steht = false;
      }
      a.x = p.x; a.y = p.y; a.z = p.z;
    });
  }
  zeile('C Schrot aus: Rohr steht · Ein/Aus ohne Sprung (Tempo / Richttempo)', 'steht · ≤ 1', `${steht ? 'steht' : 'läuft'} · ${sprung.toFixed(2)}`, steht && sprung <= 1);
}

// ---------- D) Rechenzeit ----------
{
  const lauf = (ki) => {
    const ang = erstelleAngreifer({ startwert: 404 }), ev = { treffer: [], detonationen: [] };
    // 64 Raketen-Plätze wie im Gefecht (stehen weit weg → Vorprüfung) + Angreifer
    const raketen = Array.from({ length: 64 }, (_, j) => ziel(1000 + j, 'rakete', { x: 1500 * Math.sin(j), y: 300, z: 1500 * Math.cos(j) }, { x: 0, y: 0, z: 0 }));
    let t = 0;
    for (let k = 0; k < 3600; k++) {
      ang.schritt(DT, ev, SCHIFF, KUG);
      const z = ang.ziele.concat(raketen);
      const t0 = performance.now(); ki.schritt(DT, BEF, z, null); t += performance.now() - t0;
    }
    return t / 3600 * 1000;
  };
  // WARUM abwechselnd je viermal und Minimum: Zeitmessung schwankt (JIT-Aufwärmen, andere Prozesse)
  let mit = Infinity, ohne = Infinity;
  for (let w = 0; w < 4; w++) {
    ohne = Math.min(ohne, lauf(erstelleTurmKi({ startwert: 202, lafetten: ALT, mitte: MITTE, killzone: KZ, erreichbar: flakAlt.erreichbar })));
    mit = Math.min(mit, lauf(neuKi()));
  }
  zeile('D Rechenzeit KI je Takt mit / ohne Schrot (Angreifer + 64 Raketen-Plätze) · Schrot-Anteil', '≤ 20 µs Anteil',
    `${f1(mit)} / ${f1(ohne)} µs · ${f1(mit - ohne)} µs`, mit - ohne <= 20);
}

// ---------- E) Gleichlauf ----------
{
  const lauf = (ki, T) => {
    const zi = [ziel(1, 'boot', { x: 900, y: 50, z: 0 }, { x: -120, y: 0, z: 10 })];
    let h = 0;
    for (let k = 0; k < T; k++) {
      zi[0].pos.x += zi[0].vel.x * DT; zi[0].pos.z += zi[0].vel.z * DT;
      const bb = ki.schritt(DT, BEF, zi, null);
      for (const i of IS) h = (Math.imul(h ^ Math.round(bb[i].punkt.x * 1e6), 16777619) + Math.round(bb[i].punkt.y * 1e6) + (bb[i].feuer ? 7 : 0)) >>> 0;
    }
    return h;
  };
  const a = lauf(neuKi(), 1200), b = lauf(neuKi(), 1200), c = neuKi(); lauf(c, 500); c.zuruecksetzen(); const cr = lauf(c, 1200);
  zeile('E Gleichlauf: zwei Läufe / nach zuruecksetzen()', 'gleich / gleich', `${a === b ? 'gleich' : 'anders'} / ${a === cr ? 'gleich' : 'anders'}`, a === b && a === cr);
}

const dauer = (performance.now() - START) / 1000;
zeile('Laufzeit tests/schrotki.mjs', '< 10 s', `${f1(dauer)} s`, dauer < 10);
console.table(zeilen);
console.log(harte ? `${harte} FEHLER` : 'Alle harten Prüfungen ok.');
process.exit(harte ? 1 : 0);
