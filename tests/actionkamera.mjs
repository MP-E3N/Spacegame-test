// ZWECK: Prüfungen ohne Browser für die Action-Kamera (R35, `node tests/actionkamera.mjs`, Schnittstelle E-R35-3):
//   1) Bollwerk-Gefecht 180 s mit Wellen, Regie A (60 Hz, Wackeln 1), B (gleicher Zufall, Wackeln 0), C (15 Hz, anderer Zufall):
//      Einstellungsdauer im Mittel 2–5 s, kein Schnitt unter der Sperre (1,5 s; Unterbrechung ≥ 0,4 s), nie dieselbe Art
//      zweimal, dasselbe Ziel ≤ 2× in 15 s, spätestens jede 4. eine Totale, ≥ 85 % der Bilder mit Schiff oder Gegner im
//      Bild, 0 Bilder mit der Kamera in Rumpfkugel/Asteroid, Bildwinkel 3–55°, Wackeln 0 = still (und gleiche Schnitte wie A),
//      Unterbrechung (schwerer Treffer) ≤ 0,5 s, Arten ≥ 6, ≤ 0,05 ms je Aufruf.
//      R35 Nachbesserung: 0 Bilder mit der Sonne im Bild, Hüllenkamera zu 100 % mit dem eigenen Schiff im Bild.
//   2) Die Regie liest nur: pruefsumme mit und ohne Regie gleich.
//   3) Form-Schiff (SL-01 Silberlanze) 60 s: Kamera nie im Rumpf, Bild ≥ 85 %.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { erstelleActionKamera, KINO } from '../src/grafik/actionkamera.js';
import { formZuSchiff } from '../src/sim/form/bauteile.js';
import { SONNE_RICHTUNG } from '../src/grafik/weltraum.js';
import { formId } from '../src/sim/form/form.js';
import { BEISPIEL_SCHIFFE } from '../src/sim/form/beispiele.js';

const DT = 1 / 60, EPS = 1e-6;
const SAAT = +(process.env.SAAT ?? 0); // andere Zufallsfolgen probieren: SAAT=1 node tests/actionkamera.mjs
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
/** Fester Zufall (mulberry32) — WARUM: A und B müssen dieselben Entscheidungen treffen */
function rng(saat) {
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const FLAK = { feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const steuer = (t) => ({ hebel: 0.6, gieren: 0.5 * Math.sin(t / 9), nicken: 0.2 * Math.sin(t / 13) });

/** Messer je Regie: Schnitte, Bild-Anteil, Kamera im Rumpf/Asteroid, Bildwinkel, Wackeln, Zeit. */
function messer(g, regie, name) {
  const kugeln = g.daten.kugeln, feld = g.welt.feld;
  const v = new THREE.Vector3(), p = new THREE.Vector3();
  const m = { name, bilder: 0, imBild: 0, drin: 0, fovMin: Infinity, fovMax: -Infinity, wackelMax: 0, verdeckt: 0, zeit: 0, aufrufe: 0,
    schnitte: [], arten: new Set(), unschaerfeMax: 0, sonne: 0, sonneMinGrad: Infinity, rumpfBilder: 0, rumpfMitSchiff: 0,
    rumpfOhne: new Set() };
  const sd = new THREE.Vector3();
  let nr = 0, vorAlter = 0, vorArt = '', vorZiel = -1;
  return {
    m,
    schritt(dt, t, lage) {
      const a = performance.now(); regie.aktualisiere(dt, lage); m.zeit += performance.now() - a; m.aufrufe++;
      const e = regie.einstellung, k = regie.kamera;
      if (e.nr !== nr) {
        if (nr > 0) m.schnitte.push({ t, dauerVor: vorAlter + dt, grund: e.grund, art: e.art, vorArt, ziel: e.ziel });
        else m.schnitte.push({ t, dauerVor: NaN, grund: 'start', art: e.art, vorArt: '', ziel: e.ziel });
        nr = e.nr; m.arten.add(e.art);
      }
      vorAlter = e.alter; vorArt = e.art; vorZiel = e.ziel;
      m.bilder++;
      m.fovMin = Math.min(m.fovMin, k.fov); m.fovMax = Math.max(m.fovMax, k.fov);
      m.wackelMax = Math.max(m.wackelMax, e.wackel); m.unschaerfeMax = Math.max(m.unschaerfeMax, regie.unschaerfe);
      if (e.verdeckt) m.verdeckt++;
      // Kamera im Rumpf (Kugelradius, ohne Rand) oder Asteroid (umschließend: r · größte/mittlere Halbachse)?
      const z = g.schiff.z, c = k.position;
      let innen = false;
      for (const q of kugeln) { v.set(q.x, q.y, q.z).applyQuaternion(z.rot).add(z.pos); if (v.distanceTo(c) < q.r) innen = true; }
      for (const s of feld) {
        const mittel = (s.skala[0] + s.skala[1] + s.skala[2]) / 3, gr = Math.max(...s.skala);
        if (Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z) < s.r * gr / mittel) innen = true;
      }
      if (innen) m.drin++;
      // Schiff (eine Rumpfkugelmitte) oder Gegner (aktiv, ≤ 5 km) im Bild?
      let sicht = false;
      const im = (w) => { p.copy(w).applyMatrix4(k.matrixWorldInverse); if (p.z >= 0) return false; p.applyMatrix4(k.projectionMatrix); return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1; };
      for (const q of kugeln) { v.set(q.x, q.y, q.z).applyQuaternion(z.rot).add(z.pos); if (im(v)) { sicht = true; break; } }
      const schiffImBild = sicht;
      if (!sicht) for (const zi of g.angreifer.ziele) if (zi.aktiv && v.set(zi.pos.x, zi.pos.y, zi.pos.z).distanceTo(z.pos) < 5000 && im(v)) { sicht = true; break; }
      if (sicht) m.imBild++;
      // Hüllenkamera: eigenes Schiff im Bild (ohne die Bilder des Reißschwenks — der reißt absichtlich weg)
      if (e.art === 'rumpf' && !e.reiss) { m.rumpfBilder++; if (schiffImBild) m.rumpfMitSchiff++; else m.rumpfOhne.add(e.nr); }
      // Sonne im Bild? (Richtung im Kamerarahmen innerhalb des Bildausschnitts) + kleinster Abstand zum Bildrand-Kegel
      sd.copy(SONNE_RICHTUNG).transformDirection(k.matrixWorldInverse);
      const tv = Math.tan(k.fov * Math.PI / 360), th = tv * k.aspect;
      if (sd.z < 0 && Math.abs(sd.x / -sd.z) <= th && Math.abs(sd.y / -sd.z) <= tv) m.sonne++;
      m.sonneMinGrad = Math.min(m.sonneMinGrad, (Math.acos(Math.max(-1, Math.min(1, -sd.z))) - Math.atan(Math.hypot(tv, th))) * 180 / Math.PI);
    },
  };
}
/** R35 Nachbesserung (Befund Browser: Hüllenkamera blickte in die Sonne, Schiff nicht im Bild) */
function zeilenSonneRumpf(pre, m) {
  zeile(pre + 'Bilder mit Sonne im Bild', '0', m.sonne + ' (kleinster Abstand zum Bildrand ' + m.sonneMinGrad.toFixed(1) + '°)', m.sonne === 0);
  const anteil = m.rumpfBilder ? m.rumpfMitSchiff / m.rumpfBilder : 1;
  zeile(pre + 'Rumpf-Einstellung mit Schiff im Bild (Bilder ohne Reißschwenk)', '100 %',
    (anteil * 100).toFixed(1) + ' % von ' + m.rumpfBilder + (m.rumpfOhne.size ? ', Einstellungen ohne: ' + [...m.rumpfOhne].join(' ') : ''), anteil === 1);
}
function auswerten(m, { hz, mitTreffer }) {
  const S = m.schnitte.filter((s) => s.grund !== 'start');
  const dauern = S.map((s) => s.dauerVor);
  const mittel = dauern.reduce((a, b) => a + b, 0) / Math.max(1, dauern.length);
  const tol = 1 / hz + EPS;
  const zuKurz = S.filter((s) => s.dauerVor < (s.grund === 'unterbrechen' ? KINO.sperreHart : KINO.sperre) - EPS).length;
  const doppelt = S.filter((s) => s.art === s.vorArt).length;
  let ohneTotale = 0, lauf = 0;
  // WARUM Unterbrechungen nicht mitzählen: ein schwerer Treffer darf die Folge jederzeit durchbrechen (Regie-Regel ≥ 80)
  for (const s of m.schnitte) { if (s.art === 'totale') lauf = 0; else if (s.grund !== 'unterbrechen') { lauf++; ohneTotale = Math.max(ohneTotale, lauf); } }
  let zielZuOft = 0;
  for (const s of m.schnitte) if (s.ziel >= 0 && m.schnitte.filter((o) => o.ziel === s.ziel && o.t <= s.t && s.t - o.t < KINO.zielFenster).length > KINO.zielMax) zielZuOft++;
  const pre = `[${m.name}] `;
  zeile(pre + 'Schnitte', '≥ 20', S.length, S.length >= 20);
  zeile(pre + 'Einstellungsdauer Mittel / min / max (s)', 'Mittel 2–5', `${mittel.toFixed(2)} / ${Math.min(...dauern).toFixed(2)} / ${Math.max(...dauern).toFixed(2)}`, mittel >= 2 && mittel <= 5);
  zeile(pre + 'Schnitte unter der Sperre (1,5 s; Unterbrechung 0,4 s)', '0', zuKurz, zuKurz === 0);
  zeile(pre + 'gleiche Art zweimal hintereinander', '0', doppelt, doppelt === 0);
  zeile(pre + 'längste Folge ohne Totale', '≤ 3', ohneTotale, ohneTotale <= KINO.totaleJede - 1);
  zeile(pre + 'dasselbe Ziel > 2× in 15 s', '0', zielZuOft, zielZuOft === 0);
  zeile(pre + 'Bilder mit Schiff oder Gegner im Bild', '≥ 85 %', (m.imBild / m.bilder * 100).toFixed(1) + ' %', m.imBild / m.bilder >= 0.85);
  zeile(pre + 'Bilder mit Kamera im Rumpf/Asteroiden', '0', m.drin, m.drin === 0);
  zeilenSonneRumpf(pre, m);
  zeile(pre + 'Bildwinkel min / max (°)', '3–55', `${m.fovMin.toFixed(2)} / ${m.fovMax.toFixed(2)}`, m.fovMin >= 3 - EPS && m.fovMax <= 55 + EPS);
  zeile(pre + 'verdeckte Bilder', '≤ 3 %', (m.verdeckt / m.bilder * 100).toFixed(1) + ' %', m.verdeckt / m.bilder <= 0.03, false);
  zeile(pre + 'Zeit je Aufruf (ms)', '≤ 0,05', (m.zeit / m.aufrufe).toFixed(4), m.zeit / m.aufrufe <= 0.05);
  const verteilung = {}; for (const s of m.schnitte) verteilung[s.art] = (verteilung[s.art] ?? 0) + 1;
  zeile(pre + 'Arten (Anzahl)', '≥ 6 Arten', Object.entries(verteilung).map(([k, n]) => k + ' ' + n).join(', '), m.arten.size >= 6, !!mitTreffer);
  const gruende = {}; for (const s of S) gruende[s.grund] = (gruende[s.grund] ?? 0) + 1;
  zeile(pre + 'Schnitt-Gründe', '(Info)', Object.entries(gruende).map(([k, n]) => k + ' ' + n).join(', '), true);
  return { tol };
}

// ---------- 1) Bollwerk, 180 s ----------
{
  const g = erstelleGefecht();
  const A = erstelleActionKamera({ gefecht: g, laenge: 255, zufall: rng(7 + SAAT) });
  const B = erstelleActionKamera({ gefecht: g, laenge: 255, zufall: rng(7 + SAAT) }); B.setzeWackeln(0);
  const C = erstelleActionKamera({ gefecht: g, laenge: 255, zufall: rng(99 + SAAT) });
  const mA = messer(g, A, 'A 60 Hz'), mB = messer(g, B, 'B ohne Wackeln'), mC = messer(g, C, 'C 15 Hz');
  const pos = new THREE.Vector3(), rot = new THREE.Quaternion();
  const T = 180, N = Math.round(T / DT), TREFFER_T = 100;
  let unterbrechNach = null, unterbrechVorher = '';
  for (let i = 0; i < N; i++) {
    const t = (i + 1) * DT;
    g.schritt(DT, steuer(t), FLAK);
    // Lage wie in der Außenansicht (interpoliert, alpha = 1 am Schritt)
    g.schiff.lage(1, pos, rot);
    const lage = { pos, rot, alpha: 1, hz: 60 };
    if (i === Math.round(TREFFER_T / DT)) { unterbrechVorher = A.einstellung.art; A.ereignis('treffer', 1); B.ereignis('treffer', 1); C.ereignis('treffer', 1); }
    mA.schritt(DT, t, lage); mB.schritt(DT, t, lage);
    if (i % 4 === 3) mC.schritt(4 * DT, t, { pos, rot, alpha: 1, hz: 15 });
    if (unterbrechNach === null && t > TREFFER_T && A.einstellung.grund === 'unterbrechen' && A.einstellung.alter < 1) unterbrechNach = t - TREFFER_T;
  }
  auswerten(mA.m, { hz: 60, mitTreffer: true });
  auswerten(mC.m, { hz: 15, mitTreffer: true });
  zeile('[B ohne Wackeln] größter Wackelwinkel (rad)', '0', mB.m.wackelMax, mB.m.wackelMax === 0);
  zeile('[A 60 Hz] größter Wackelwinkel (°)', '> 0, ≤ 4', (mA.m.wackelMax * 180 / Math.PI).toFixed(2), mA.m.wackelMax > 0 && mA.m.wackelMax <= 4 * Math.PI / 180);
  const gleich = mA.m.schnitte.length === mB.m.schnitte.length && mA.m.schnitte.every((s, k) => s.art === mB.m.schnitte[k].art && Math.abs(s.t - mB.m.schnitte[k].t) < EPS);
  zeile('Wackeln ändert keine Schnitte (A = B)', 'ja', gleich ? 'ja' : 'nein', gleich);
  zeile('Unterbrechung nach schwerem Treffer (s, vorher ' + unterbrechVorher + ')', '≤ 0,5', unterbrechNach === null ? (unterbrechVorher === 'crash' ? 'lief schon crash' : 'keine') : unterbrechNach.toFixed(3),
    unterbrechVorher === 'crash' || (unterbrechNach !== null && unterbrechNach <= 0.5 + EPS));
  zeile('Unschärfe (Fokus-Ersatz) max', '0..1, > 0', mA.m.unschaerfeMax.toFixed(2), mA.m.unschaerfeMax > 0 && mA.m.unschaerfeMax <= 1);
  zeile('Gefecht: Abschüsse / Treffer am Schiff', '(Info)', g.zaehler.abschuesse + ' / ' + g.zaehler.trefferAmSchiff, true);
  zeile('Name der Einstellung (Beispiel)', 'Text', A.name, typeof A.name === 'string' && A.name.length > 3);

  // ---------- 2) liest nur: pruefsumme ohne Regie gleich ----------
  const g2 = erstelleGefecht();
  for (let i = 0; i < N; i++) g2.schritt(DT, steuer((i + 1) * DT), FLAK);
  zeile('pruefsumme mit / ohne Regie', 'gleich', g.pruefsumme() === g2.pruefsumme() ? 'gleich' : g.pruefsumme() + ' ≠ ' + g2.pruefsumme(), g.pruefsumme() === g2.pruefsumme());
}

// ---------- 3) Form-Schiff ----------
{
  const roh = BEISPIEL_SCHIFFE.find((f) => f.name === 'SL-01 Silberlanze') ?? BEISPIEL_SCHIFFE[0];
  const daten = formZuSchiff(structuredClone(roh));
  const g = erstelleGefecht({ typ: formId(daten.name), daten, werte: daten.werte });
  const R = erstelleActionKamera({ gefecht: g, laenge: daten.laenge, zufall: rng(3 + SAAT) });
  const mR = messer(g, R, 'Form ' + daten.name);
  for (let i = 0; i < 60 / DT; i++) { g.schritt(DT, steuer(i * DT), FLAK); mR.schritt(DT, i * DT, null); }
  const m = mR.m;
  zeile(`[${m.name}] Bilder mit Kamera im Rumpf/Asteroiden`, '0', m.drin, m.drin === 0);
  zeilenSonneRumpf(`[${m.name}] `, m);
  zeile(`[${m.name}] Bilder mit Schiff oder Gegner im Bild`, '≥ 85 %', (m.imBild / m.bilder * 100).toFixed(1) + ' %', m.imBild / m.bilder >= 0.85);
  zeile(`[${m.name}] Bildwinkel min / max (°)`, '3–55', `${m.fovMin.toFixed(2)} / ${m.fovMax.toFixed(2)}`, m.fovMin >= 3 - EPS && m.fovMax <= 55 + EPS);
}

const b = [0, 0, 0, 0];
for (const z of zeilen) { b[0] = Math.max(b[0], z.groesse.length); b[1] = Math.max(b[1], z.ziel.length); b[2] = Math.max(b[2], Math.min(70, z.wert.length)); }
console.log('Action-Kamera (R35)');
for (const z of zeilen) console.log(z.groesse.padEnd(b[0]) + ' | ' + z.ziel.padEnd(b[1]) + ' | ' + z.wert.padEnd(b[2]) + ' | ' + z.ok);
console.log(harte ? `${harte} FEHLER` : 'alles ok');
process.exit(harte ? 1 : 0);
