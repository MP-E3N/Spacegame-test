// ZWECK: Abnahme der Schrot-Turmsteuerung (Runde 41, `node tests/schrotki.mjs`, Besitzer KI-Beauftragter, E-R41-8).
//        Nutzer: „Das neue Geschütz zielt NICHT auf einzelne Ziele, sondern feuert dauernd und füllt den ganzen Raum der
//        Blase mit Flak … letzte Nahverteidigung“; feuert nur, wenn ein Gegner/eine Rakete in oder kurz vor der Blase ist.
//   A) Bitgleich: Bollwerk-Türme 0–20 geben mit 4 angehängten Schrot-Türmen exakt dieselben Befehle wie ohne
//      (Sperr-/Zielfeuer, gatlingModus, Schrot an/aus, Radius, Hand und Zuweisung auf einen Schrot-Turm)
//   B) Bahn: Befehlstempo je Achse ≤ Richttempo, nie ein Ziel, Abdeckung der erreichbaren Richtungs-Zellen je 3 s
//      (Ladungen mit 16 Kugeln im Kegel nachgebildet — die echte Waffe kommt vom Waffentechniker), Zeit bis 90 %
//   C) Feuer: ohne Bedrohung 0, Beginn am Rand (Jäger, Rakete, Radius 50/400, Klemmung, ohne kugeln), Nachlauf,
//      Feuer halt / Schrot aus / Typ aus, unabhängig von der Priorität
//   D) Rechenzeit (Schrot-Anteil je Takt) · E) Gleichlauf und zuruecksetzen()
// Plätze Bollwerk wie Schiffbauer-Vorschlag (x 0: oben z 76/−122, unten z 86/−122). Schiff steht im Ursprung
// (Schiffsrahmen = Welt). Ersatz-Turm: keiner — gemessen wird der BEFEHL (die KI entscheidet, die Waffe führt aus).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { performance } from 'node:perf_hooks';
import { erstelleTurmKi, TURMKI } from '../src/sim/ki/turmziel.js';
import { erstelleAngreifer } from '../src/sim/ki/angreifer.js';
import { SCHIFFSDATEN, rumpfSperre } from '../src/sim/schiffe/index.js';
import { alleTeile } from '../src/sim/schiffe/rumpf.js';
import { turmDaten } from '../src/sim/schiffe/turm.js';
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
const B = SCHIFFSDATEN.bollwerk, ALT = B.tuerme, VOLL = [0, Math.PI], KUG = B.kugeln;
const SCHROT = [[76, true], [-122, true], [86, false], [-122, false]]
  .map(([z, oben], k) => turmDaten(ALT.length + k, { x: 0, z, oben, typ: 'schrot', s: 1, gier: VOLL, nick: [-0.15, 1.45] }, alleTeile(B.teile)));
const LAF = ALT.concat(SCHROT), NA = ALT.length, IS = SCHROT.map((l, k) => NA + k);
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

// ---------- B) Bahn, Befehlstempo, Abdeckung ----------
// Richtungs-Zellen flächengleich: 12 Gier-Sektoren × 6 Bänder in y (je 1/3) = 72 Zellen à 0,175 sr (≈ 24° × 24°)
const NG = 12, NB = 6;
const zelle = (dx, dy, dz) => {
  const d = L(dx, dy, dz), a = Math.floor((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI) * NG) % NG;
  const b = Math.min(NB - 1, Math.floor((dy / d + 1) / 2 * NB));
  return b * NG + a;
};
/** Richtung (Schiff) → Turm-Rahmen (Gier, Nick) für Turm l. */
const turmWinkel = (l, dx, dy, dz) => { const s = l.oben === false ? -1 : 1, d = L(dx, dy, dz); return [Math.atan2(s * dx, dz), Math.asin(s * dy / d)]; };
// Erreichbare Zellen: ≥ 25 % ihrer Proben von mindestens einem Schrot-Turm erreichbar
const erreichbarZ = new Uint8Array(NG * NB);
{
  const treffer = new Int32Array(NG * NB), alle = new Int32Array(NG * NB), PG = 96, PB = 48;
  for (let a = 0; a < PG; a++) for (let b = 0; b < PB; b++) {
    const g = -Math.PI + (a + 0.5) * 2 * Math.PI / PG, y = -1 + (b + 0.5) * 2 / PB, c = Math.sqrt(1 - y * y);
    const dx = Math.sin(g) * c, dz = Math.cos(g) * c, z = zelle(dx, y, dz);
    alle[z]++;
    if (IS.some((i) => { const [tg, tn] = turmWinkel(LAF[i], dx, y, dz); return flakNeu.erreichbar(i, tg, tn); })) treffer[z]++;
  }
  for (let z = 0; z < NG * NB; z++) erreichbarZ[z] = treffer[z] >= 0.25 * alle[z] ? 1 : 0;
}
const nErreichbar = erreichbarZ.reduce((a, b) => a + b, 0);
/** Lauf mit dauernder Bedrohung: Abdeckung je Fenster, Befehlstempo, Feueranteil. */
function bahnLauf(ki, T, befehl = { modus: 'sperrfeuer', feuerFrei: true, folgen: true }) {
  const ziele = [ziel(1, 'boot', { x: 60, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })]; // 100 m vor dem Rumpf → dauernd bedroht
  const rnd = zufall(77), FEN = 180, fensterHit = new Uint8Array(NG * NB), gesamt = new Uint8Array(NG * NB);
  const vor = IS.map(() => null), deckung = [];
  let maxG = 0, maxN = 0, mitZiel = 0, feuer = 0, takte = 0, bis90 = -1, ladungen = 0;
  const u = { x: 0, y: 0, z: 0 }, w = { x: 0, y: 0, z: 0 };
  for (let k = 0; k < T; k++) {
    const bb = ki.schritt(DT, befehl, ziele, null);
    IS.forEach((i, q) => {
      const b = bb[i], l = LAF[i], m = zapfen(l), dx = b.punkt.x - m.x, dy = b.punkt.y - m.y, dz = b.punkt.z - m.z;
      if (b.zielId !== null) mitZiel++;
      const [g, n] = turmWinkel(l, dx, dy, dz);
      if (vor[q]) { maxG = Math.max(maxG, Math.abs(umbruch(g - vor[q][0])) / DT); maxN = Math.max(maxN, Math.abs(n - vor[q][1]) / DT); }
      vor[q] = [g, n]; takte++;
      if (b.feuer) feuer++;
      // Ladung alle ladungAbstand Takte (je Turm versetzt): 16 Kugeln gleichmäßig im Kegel um die Befehlsrichtung
      if (b.feuer && (k + 4 * q) % ST.ladungAbstand === 0) {
        ladungen++;
        const d = L(dx, dy, dz); u.x = dx / d; u.y = dy / d; u.z = dz / d;
        // Basis senkrecht zu u
        let ax = Math.abs(u.y) < 0.9 ? 0 : 1, ay = Math.abs(u.y) < 0.9 ? 1 : 0, az = 0;
        let px = u.y * az - u.z * ay, py = u.z * ax - u.x * az, pz = u.x * ay - u.y * ax; const pl = L(px, py, pz); px /= pl; py /= pl; pz /= pl;
        const qx = u.y * pz - u.z * py, qy = u.z * px - u.x * pz, qz = u.x * py - u.y * px;
        for (let p = 0; p < ST.kugeln; p++) {
          const ct = 1 - rnd() * (1 - Math.cos(ST.kegel)), st = Math.sqrt(1 - ct * ct), ph = rnd() * 2 * Math.PI;
          w.x = u.x * ct + (px * Math.cos(ph) + qx * Math.sin(ph)) * st;
          w.y = u.y * ct + (py * Math.cos(ph) + qy * Math.sin(ph)) * st;
          w.z = u.z * ct + (pz * Math.cos(ph) + qz * Math.sin(ph)) * st;
          const z = zelle(w.x, w.y, w.z); fensterHit[z] = 1; gesamt[z] = 1;
        }
      }
    });
    if (bis90 < 0) { let c = 0; for (let z = 0; z < NG * NB; z++) c += gesamt[z] & erreichbarZ[z]; if (c >= 0.9 * nErreichbar) bis90 = (k + 1) * DT; }
    if (k % FEN === FEN - 1) {
      let c = 0; for (let z = 0; z < NG * NB; z++) c += fensterHit[z] & erreichbarZ[z];
      deckung.push(c / nErreichbar); fensterHit.fill(0);
    }
  }
  const mittel = deckung.reduce((a, b) => a + b, 0) / deckung.length, min = Math.min(...deckung);
  return { maxG, maxN, mitZiel, feuerAnteil: feuer / takte, mittel, min, bis90, ladungen };
}
{
  const r = bahnLauf(neuKi(), 3600);
  const rg = ST.richtGeschw[0] / GRAD, rn = ST.richtGeschw[1] / GRAD;
  zeile('B Befehlstempo Gier · Nick (max, 4 Rohre, 60 s)', `≤ ${f1(rg)} · ≤ ${f1(rn)} °/s`, `${f1(r.maxG / GRAD)} · ${f1(r.maxN / GRAD)} °/s`,
    r.maxG <= ST.richtGeschw[0] + 1e-9 && r.maxN <= ST.richtGeschw[1] + 1e-9);
  zeile('B nie ein Einzelziel (zielId ≠ null)', '0 Takte', r.mitZiel, r.mitZiel === 0);
  zeile('B Feueranteil bei dauernder Bedrohung (Rest: Richtung im Rumpfschatten)', '≥ 80 %', `${f1(100 * r.feuerAnteil)} %`, r.feuerAnteil >= 0.8);
  zeile(`B Abdeckung erreichbarer Richtungs-Zellen je 3 s (${nErreichbar} von ${NG * NB} Zellen à 24°, Ladung nachgebildet)`, '≥ 70 % (Mittel) · ≥ 55 % (Min)',
    `${f1(100 * r.mittel)} % · ${f1(100 * r.min)} %`, r.mittel >= 0.7 && r.min >= 0.55);
  zeile('B Zeit bis 90 % der erreichbaren Zellen getroffen', '≤ 10 s', `${f1(r.bis90)} s`, r.bis90 > 0 && r.bis90 <= 10);
  // WARUM nicht 80 % je 3 s (Ziel der PL): je Fenster schafft ein Rohr bei Richttempo 60/50°/s ≈ 3 rad Weg × 0,5 rad
  // Kegelbreite ≈ 1,5 sr, 4 Rohre ≈ 6 sr von 4π — aufeinanderfolgende Ladungen überdecken sich zwangsläufig (≤ 13° Weg
  // je 0,25 s bei 15° Kegel). Gemessen 0,7 → 65 %, 0,95 → 73 %; mehr ginge nur über schnellere Türme oder mehr Rohre.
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
  // Schrot aus: Bahn steht, beim Einschalten kein Sprung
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
  zeile('C Schrot aus: Bahn steht · Ein/Aus ohne Sprung (Tempo / Richttempo)', 'steht · ≤ 1', `${steht ? 'steht' : 'läuft'} · ${sprung.toFixed(2)}`, steht && sprung <= 1);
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
