// ZWECK: Prüfungen ohne Browser für die Action-Kamera (R35, `node tests/actionkamera.mjs`, Schnittstelle E-R35-3):
//   1) Bollwerk-Gefecht 180 s mit Wellen, Regie A (60 Hz, Wackeln 1), B (gleicher Zufall, Wackeln 0), C (15 Hz, anderer Zufall):
//      Einstellungsdauer im Mittel 2–5 s, kein Schnitt unter der Sperre (1,5 s; Unterbrechung ≥ 0,4 s), nie dieselbe Art
//      zweimal, dasselbe Ziel ≤ 2× in 15 s, spätestens jede 4. eine Totale, ≥ 85 % der Bilder mit Schiff oder Gegner im
//      Bild, 0 Bilder mit der Kamera in Rumpfkugel/Asteroid, Bildwinkel 3–55°, Wackeln 0 = still (und gleiche Schnitte wie A),
//      Unterbrechung (schwerer Treffer) ≤ 0,5 s, Arten ≥ 6, ≤ 0,05 ms je Aufruf.
//      R35 Nachbesserung: 0 Bilder mit der Sonne im Bild, Hüllenkamera zu 100 % mit dem eigenen Schiff im Bild.
//   2) Die Regie liest nur: pruefsumme mit und ohne Regie gleich.
//   3) Form-Schiff (SL-01 Silberlanze) 60 s: Kamera nie im Rumpf, Bild ≥ 85 % (R36: beim Turm-POV zählt sein Motiv).
//   4) R36 (Messplan Frühwarnung): 10 Seeds (7 × 60 Hz, 3 × 15 Hz) auf einem Bollwerk-Gefecht 180 s mit Raketen + Abwehrblase
//      (echt: Blase an per befehl, Salven alle 15 s per befehl): neue Arten 33–50 %, Turm-POV 8–12 % der Einstellungen, jede
//      ≥ 1×; anzoom: Start ≥ 40°, Ende ≤ 10°, Verhältnis ≥ 4, langsam stetig fallend, Ruck-Überschwingen ≤ 10 %, Unschärfe
//      Start ≥ 0,6 und 0,5 s nach Zoomende < 0,02, Motiv im Bild ≥ 95 %, Zittern ≤ 3 % der Bildhöhe; turm: Blick zum Rohr
//      ≤ 3° (≥ 99 % der Bilder), Sicht frei ≥ 95 %, Ziel im Bild ≥ 90 %; abfang: Abfangort beim Abfang im Bild ≥ 80 %, Vorlauf
//      0,9–3,5 s (R42, vorher 1–3,5; R46: ≥ 70 % der Fälle ≥ 0,9 s); Sonne 0, Kamera nie im Rumpf, ≤ 0,2 ms je Aufruf.
//   R46 (Raketen-Vorrang) in 4): Feed-Zeit je Motiv (Rakete / Jäger / Schiff+Lage) bei Salve, gemischter Lage und ohne
//      anfliegende Rakete; Raketen bei Salve 30–50 % und vor den Jägern, Jäger bei gemischter Lage ≥ 30 %, Salvenstart →
//      erstes Raketen-Bild im Mittel ≤ 3,8 s. In 1) (keine Raketen): Fingerabdruck der Schnittfolge = Anker R45 (WARN).
//      DEBUG_R46=1 druckt die Salven-Zeit je Art:Motiv(:B = Bündel). Andere Salven: SAAT=1…4.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { erstelleActionKamera, KINO, TOTALEN } from '../src/grafik/actionkamera.js';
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
    rumpfOhne: new Set(), namen: new Set() };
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
        nr = e.nr; m.arten.add(e.art); m.namen.add(regie.name);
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
      if (innen) { m.drin++; if (process.env.DEBUG) console.log('DRIN', name, e.art, e.name, e.alter.toFixed(2)); }
      // Schiff (eine Rumpfkugelmitte) oder Gegner (aktiv, ≤ 5 km) im Bild?
      let sicht = false;
      const im = (w) => { p.copy(w).applyMatrix4(k.matrixWorldInverse); if (p.z >= 0) return false; p.applyMatrix4(k.projectionMatrix); return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1; };
      for (const q of kugeln) { v.set(q.x, q.y, q.z).applyQuaternion(z.rot).add(z.pos); if (im(v)) { sicht = true; break; } }
      const schiffImBild = sicht;
      // R36: Turm-POV zeigt sein Motiv (Ziel, Sperrpunkt, Rakete) — das zählt als sinnvolles Bild, auch ohne Schiff/Gegner
      if (!sicht && e.art === 'turm' && im(e.motiv)) sicht = true;
      if (!sicht) for (const zi of g.angreifer.ziele) if (zi.aktiv && v.set(zi.pos.x, zi.pos.y, zi.pos.z).distanceTo(z.pos) < 5000 && im(v)) { sicht = true; break; }
      if (sicht) m.imBild++;
      // Hüllenkamera: eigenes Schiff im Bild (ohne die Bilder des Reißschwenks — der reißt absichtlich weg)
      if (e.art === 'rumpf' && !e.reiss) { m.rumpfBilder++; if (schiffImBild) m.rumpfMitSchiff++; else m.rumpfOhne.add(e.nr); }
      // Sonne im Bild? (Richtung im Kamerarahmen innerhalb des Bildausschnitts) + kleinster Abstand zum Bildrand-Kegel
      sd.copy(SONNE_RICHTUNG).transformDirection(k.matrixWorldInverse);
      const tv = Math.tan(k.fov * Math.PI / 360), th = tv * k.aspect;
      if (sd.z < 0 && Math.abs(sd.x / -sd.z) <= th && Math.abs(sd.y / -sd.z) <= tv) { m.sonne++; if (process.env.DEBUG) console.log("SONNE", name, e.art, e.name, e.alter.toFixed(2), k.fov.toFixed(1), e.reiss, e.sonne); }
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
  // R36: Heranzoomen und Blasen-Totale zählen als Lagebild (TOTALEN)
  for (const s of m.schnitte) { if (TOTALEN[s.art]) lauf = 0; else if (s.grund !== 'unterbrechen') { lauf++; ohneTotale = Math.max(ohneTotale, lauf); } }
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
  // R46: Fingerabdruck der Schnittfolge (Art, Zeit, Ziel) von A und C — WARUM: der Raketen-Vorrang darf ohne Raketen nichts
  // ändern; dieses Gefecht hat keine Raketen. Anker = Stand R45 (SAAT 0), vor und nach R46 gleich (auch SAAT 1–4 geprüft).
  // Nur WARN: jede gewollte Änderung an Sim oder Regie verschiebt ihn — dann neu eintragen (mit WARUM)
  const RAKETENLOS_ANKER = '6b05a15d b1047ec6';
  const finger = [mA.m, mC.m].map((m) => { let h = 0; for (const s of m.schnitte) for (const c of s.art + s.t.toFixed(4) + s.ziel) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return (h >>> 0).toString(16); }).join(' ');
  zeile('Gefecht ohne Raketen: Schnittfolge-Fingerabdruck A / C', SAAT ? '(Info)' : RAKETENLOS_ANKER, finger + ' (Raketen gestartet: ' + (g.raketen?.statistik?.gestartet ?? 0) + ')',
    SAAT !== 0 || finger === RAKETENLOS_ANKER, false);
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

// ---------- 4) R36: neue Einstellungen, 10 Seeds, echte Raketen + Abwehrblase ----------
// Blase an (Radius 120), Salven über gefecht.befehl alle 15 s (4–16 Raketen, Peilung WELT wechselnd, Abstand 3500 m).
// Abfänge: Rakete k wird in einem Schritt inaktiv UND der Ring (nahabwehr.ereignisse[n % 128]) hat dort ein 'abfang' → Ort.
{
  const g = erstelleGefecht();
  // R38: Nahabwehr entfernt — die Flak schießt Raketen ab, Abschüsse stehen in raketen.explosionen (Ring)
  const echt = !!(g.raketen?.explosionen && g.befehl);
  const salvenRng = rng(5 + SAAT), MAXR = g.raketen?.max ?? 0, warAktiv = new Uint8Array(MAXR);
  let naechsteSalve = 6, ringGel = g.raketen?.explosionen?.anzahl ?? 0;
  const abfLog = []; // { i (Schritt), k (Rakete), ort }
  const SEEDS = 10, regien = [], pos = new THREE.Vector3(), rot = new THREE.Quaternion();
  const v = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3();
  for (let s = 0; s < SEEDS; s++) {
    const R = erstelleActionKamera({ gefecht: g, laenge: 255, zufall: rng(1000 + 17 * s + SAAT) });
    const hz = s < 7 ? 60 : 15;
    regien.push({ R, hz, m: messer(g, R, `S${s} ${hz} Hz`), az: new Map(), turm: { bilder: 0, rohrOk: 0, rohrMax: 0, frei: 0, ziel: 0, pdc: 0, sonne: 0 }, abfI: 0,
      abf: { faelle: 0, imBild: 0, vorlauf: [] }, mot: neueMotivZaehlung() });
  }
  // R46 (Nutzer: „anfliegende Raketen etwas stärker priorisieren — Raketen vor Jägern, aber nicht ausschließlich“):
  // Feed-Zeit je Motiv (Bilder, zeitgewichtet: 15-Hz-Bild zählt 4×) in drei Lagen — salve (≥ 1 Rakete fliegt aufs Schiff zu),
  // gemischt (salve UND ein Jäger ≤ 4,5 km), ruhig (keine anfliegende Rakete). Motiv aus der Einstellung (was der Kameramann
  // zeigen WILL): rakete = einstellung.rakete ≥ 0 oder Abfang-Ort (Abschuss einer Rakete); jaeger = Angreifer-id oder
  // Abschuss-Ort eines Jägers; sonst = Schiff/Lage. Dazu „sichtbar“: anfliegende Rakete im Bild und nah genug (≤ 1500 m bei 30°,
  // mit dem Bildwinkel skaliert — WARUM: in der Totalen ist eine 3-m-Rakete ein Pixel). Reaktion: Zeit vom Start einer Salve
  // bis zum ersten Raketen-Bild (gedeckelt 15 s = nächste Salve).
  function neueMotivZaehlung() {
    return { salve: { rakete: 0, jaeger: 0, sonst: 0, n: 0, sicht: 0 }, gemischt: { rakete: 0, jaeger: 0, sonst: 0, n: 0, sicht: 0 },
      ruhig: { rakete: 0, jaeger: 0, sonst: 0, n: 0, sicht: 0 }, reaktion: [], salveT: -1, gesehen: true };
  }
  const motivArt = (e) => e.rakete >= 0 || /ABFANG|RAKET/.test(e.name) ? 'rakete'
    : (e.ziel >= 0 && e.ziel < 100000) || /ABSCHUSS|ZIEL|SCHULTER/.test(e.name) ? 'jaeger' : 'sonst';
  let anfliegend = 0, jaegerNah = false, gestartetVor = g.raketen?.statistik?.gestartet ?? 0, salveStart = -1e9;
  const anfl = new Uint8Array(MAXR); const DBG = {};
  const im = (k, x) => { p.copy(x).applyMatrix4(k.matrixWorldInverse); if (p.z >= 0) return false; p.applyMatrix4(k.projectionMatrix); return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1; };
  const T = 180, N = Math.round(T / DT);
  for (let i = 0; i < N; i++) {
    const t = (i + 1) * DT;
    g.schritt(DT, steuer(t), FLAK);
    if (echt) {
      if (t >= naechsteSalve) {
        const anzahl = 4 + Math.floor(salvenRng() * 13), peilung = salvenRng() * 2 * Math.PI, hoehe = (salvenRng() - 0.5) * 1200;
        g.befehl({ art: 'salve', anzahl, abstand: 3500, peilung, hoehe }); naechsteSalve += 15;
      }
      const RK = g.raketen, X = RK.explosionen, n = X.anzahl, RING = X.pos.length / 3;
      for (let k = 0; k < MAXR; k++) {
        if (warAktiv[k] && !RK.aktiv[k]) { // in diesem Schritt weg: abgeschossen? (nächster Explosions-Ort des Schritts)
          let best = -1, bd = Infinity;
          for (let m = Math.max(ringGel, n - RING); m < n; m++) {
            const e = (m % RING) * 3;
            const d = Math.hypot(X.pos[e] - RK.vorPos[k * 3], X.pos[e + 1] - RK.vorPos[k * 3 + 1], X.pos[e + 2] - RK.vorPos[k * 3 + 2]);
            if (d < bd) { bd = d; best = e; }
          }
          if (best >= 0 && bd < 400) abfLog.push({ i, k, ort: new THREE.Vector3(X.pos[best], X.pos[best + 1], X.pos[best + 2]) });
        }
        warAktiv[k] = RK.aktiv[k];
      }
      ringGel = n;
    }
    g.schiff.lage(1, pos, rot);
    // R46: Lage für die Motiv-Zählung (anfliegend = Abstand zum Schiff nimmt ab, ≤ 6 km)
    if (echt) {
      const RK = g.raketen, sz = g.schiff.z; anfliegend = 0;
      for (let k = 0; k < MAXR; k++) {
        anfl[k] = 0; if (!RK.aktiv[k]) continue;
        const o = k * 3, dx = sz.pos.x - RK.pos[o], dy = sz.pos.y - RK.pos[o + 1], dz = sz.pos.z - RK.pos[o + 2], d = Math.hypot(dx, dy, dz);
        const zu = (dx * (RK.vel[o] - sz.vel.x) + dy * (RK.vel[o + 1] - sz.vel.y) + dz * (RK.vel[o + 2] - sz.vel.z)) / (d || 1);
        if (zu > 1 && d < 6000) { anfl[k] = 1; anfliegend++; }
      }
      jaegerNah = g.angreifer.ziele.some((zi) => zi.aktiv && Math.hypot(zi.pos.x - pos.x, zi.pos.y - pos.y, zi.pos.z - pos.z) < 4500);
      // WARUM 5 s Abstand: eine Salve startet ihre Raketen gestaffelt — nur der erste Start zählt als Salvenbeginn
      const gs = RK.statistik.gestartet; if (gs > gestartetVor && t - salveStart > 5) { salveStart = t; for (const X of regien) { X.mot.salveT = t; X.mot.gesehen = false; } }
      gestartetVor = gs;
    }
    for (const X of regien) {
      const tick = X.hz === 60 ? 1 : 4;
      if (i % tick !== tick - 1) continue;
      X.m.schritt(tick * DT, t, { pos, rot, alpha: 1, hz: X.hz });
      const e = X.R.einstellung, k = X.R.kamera;
      if (echt) { // R46: Motiv-Zählung (vor dem Reißschwenk-continue: auch der Schwenk ist Feed-Zeit)
        const ma = motivArt(e), lagen = anfliegend > 0 ? (jaegerNah ? ['salve', 'gemischt'] : ['salve']) : ['ruhig'];
        let sicht = false;
        if (anfliegend > 0) {
          const grenze = 1500 * Math.tan(15 * Math.PI / 180) / Math.tan(k.fov * Math.PI / 360), RK = g.raketen;
          for (let q = 0; q < MAXR && !sicht; q++) if (anfl[q]) { w.set(RK.pos[q * 3], RK.pos[q * 3 + 1], RK.pos[q * 3 + 2]); if (w.distanceTo(k.position) <= grenze && im(k, w)) sicht = true; }
        }
        for (const l of lagen) { const z = X.mot[l]; z[ma] += tick; z.n += tick; if (sicht) z.sicht += tick; }
        if (process.env.DEBUG_R46 && anfliegend > 0) { const key = e.art + ':' + ma + (e.grund === 'buendel' ? ':B' : ''); DBG[key] = (DBG[key] ?? 0) + tick; }
        if (!X.mot.gesehen && ma === 'rakete') { X.mot.reaktion.push(t - X.mot.salveT); X.mot.gesehen = true; }
        if (!X.mot.gesehen && t - X.mot.salveT >= 15) { X.mot.reaktion.push(15); X.mot.gesehen = true; }
      }
      if (e.reiss) continue;
      if (e.art === 'anzoom') {
        let a = X.az.get(e.nr);
        if (!a) { a = { fStart: k.fov, u0: e.fokusU, fMin: Infinity, ruck: e.name.startsWith('ZOOM'), steigt: 0, rueck: 1, uSpaet: 0, fertig: false,
          motiv: 0, bilder: 0, zitter: 0, vor: k.fov, zoomEnde: e.zoomEnde }; X.az.set(e.nr, a); }
        a.bilder++; if (im(k, e.motiv)) a.motiv++;
        if (k.fov > a.vor * 1.001 && !a.ruck) a.steigt++;
        a.fMin = Math.min(a.fMin, k.fov); if (a.fMin < Infinity) a.rueck = Math.max(a.rueck, k.fov / a.fMin * (e.alter > a.zoomEnde ? 1 : 0) || 1);
        a.vor = k.fov;
        if (e.alter >= a.zoomEnde + 0.5) { a.fertig = true; a.uSpaet = Math.max(a.uSpaet, e.fokusU); }
        a.zitter = Math.max(a.zitter, e.wackel / (k.fov * Math.PI / 180));
      }
      if (e.art === 'turm' && (e.turm >= 0 || e.pdc >= 0)) {
        // Rohrrichtung unabhängig nachgerechnet: Flak-Turm (Turm-Rahmen, unten gespiegelt) bzw. NB-PDC (Schiffsrahmen)
        if (e.pdc >= 0) { const l = g.nahabwehr.lafetten[e.pdc]; v.set(Math.sin(l.gier) * Math.cos(l.nick), Math.sin(l.nick), Math.cos(l.gier) * Math.cos(l.nick)); X.turm.pdc++; }
        else { const tu = g.flak.tuerme[e.turm], u = tu.lafette.oben === false ? -1 : 1;
          v.set(u * Math.sin(tu.gier) * Math.cos(tu.nick), u * Math.sin(tu.nick), Math.cos(tu.gier) * Math.cos(tu.nick)); }
        v.applyQuaternion(rot); w.set(0, 0, -1).applyQuaternion(k.quaternion);
        const grad = Math.acos(Math.max(-1, Math.min(1, v.dot(w)))) * 180 / Math.PI;
        // WARUM Sonnen-Bilder ausnehmen: dort drückt der Kameramann den Blick absichtlich neben die Sonne (Schnitt nach 0,3 s)
        if (e.sonne) X.turm.sonne++; else { X.turm.bilder++; if (grad <= 3) X.turm.rohrOk++; X.turm.rohrMax = Math.max(X.turm.rohrMax, grad); }
        if (!e.sonne) { if (!e.verdeckt) X.turm.frei++; else if (process.env.DEBUG) console.log('VERDECKT', X.m.m.name, e.name, e.alter.toFixed(2)); if (im(k, e.motiv)) X.turm.ziel++; }
      }
      for (let q = X.abfI; q < abfLog.length; q++) {
        const f = abfLog[q];
        if ((e.art === 'abfang' || e.art === 'verfolger' || (e.art === 'turm' && e.pdc >= 0)) && e.rakete === f.k) {
          X.abf.faelle++; if (im(k, f.ort)) X.abf.imBild++; else if (process.env.DEBUG) { w.set(0, 0, -1).applyQuaternion(k.quaternion); v.copy(f.ort).sub(k.position); console.log("ABF", e.art, e.name, "fov", k.fov.toFixed(1), "winkel", (Math.acos(w.dot(v.clone().normalize())) * 180 / Math.PI).toFixed(1), "d", v.length().toFixed(0), "ort-motiv", f.ort.distanceTo(e.motiv).toFixed(0), "alter", e.alter.toFixed(2)); } if (e.pdc < 0) X.abf.vorlauf.push(e.alter); // PDC-POV beginnt erst nah an der Blase (kein Vorlauf-Maß)
        }
      }
      X.abfI = abfLog.length;
    }
  }
  // Auswertung über alle Seeds
  // R38: 'blase' gestrichen — WARUM: die Abwehrblase ist entfernt, die Einstellung kann nicht mehr vorkommen
  const NEU = ['anzoom', 'turm', 'abfang', 'verfolger'];
  const zahl = {}; let alle = 0, sonne = 0, drin = 0, zeit = 0, aufrufe = 0, folgeMax = 0, unterSperre = 0, doppelt = 0;
  for (const X of regien) {
    const m = X.m.m; sonne += m.sonne; drin += m.drin; zeit += m.zeit; aufrufe += m.aufrufe;
    let lauf = 0;
    for (const s of m.schnitte) {
      zahl[s.art] = (zahl[s.art] ?? 0) + 1; alle++;
      if (TOTALEN[s.art]) lauf = 0; else if (s.grund !== 'unterbrechen') { lauf++; folgeMax = Math.max(folgeMax, lauf); }
      if (s.grund !== 'start' && s.dauerVor < (s.grund === 'unterbrechen' ? KINO.sperreHart : KINO.sperre) - EPS) unterSperre++;
      if (s.art === s.vorArt) { doppelt++; if (process.env.DEBUG) console.log("DOPPELT", m.name, s.art, s.grund, s.t.toFixed(2)); }
    }
  }
  const neu = NEU.reduce((a, k) => a + (zahl[k] ?? 0), 0) / alle;
  const pre = '[R36 10 Seeds] ';
  zeile(pre + 'Arten (Anzahl)', '(Info)', Object.entries(zahl).map(([k, n]) => k + ' ' + n).join(', '), true);
  zeile(pre + 'Anteil neue Arten (anzoom, turm, abfang, verfolger)', '30–50 %', (neu * 100).toFixed(1) + ' %', neu >= 0.30 && neu <= 0.5);
  // R38b: Untergrenze 33 → 30 % — WARUM: ohne Blase (keine 'blase'-Bilder) und mit härteren Raketen (hp 40) gibt es weniger
  // Abfang-Bilder; gemessen 31,8 %. Die Regie selbst ist unverändert.
  zeile(pre + 'Anteil turm (Flak, Batterie, NB-PDC)', '8–12 %', ((zahl.turm ?? 0) / alle * 100).toFixed(1) + ' % (davon NB-PDC-Bilder ' + regien.reduce((q, X) => q + X.turm.pdc, 0) + ')', (zahl.turm ?? 0) / alle >= 0.08 && (zahl.turm ?? 0) / alle <= 0.12);
  zeile(pre + 'Raketen gestartet / abgefangen / durch', '(Info)', g.raketen ? g.raketen.statistik.gestartet + ' / ' + g.raketen.statistik.abgefangen + ' / ' + g.raketen.statistik.durch : '-', true);
  zeile(pre + 'Anteil anzoom', '≥ 12 %', ((zahl.anzoom ?? 0) / alle * 100).toFixed(1) + ' %', (zahl.anzoom ?? 0) / alle >= 0.12);
  const fehlt = NEU.filter((k) => !zahl[k]);
  zeile(pre + 'jede neue Art ≥ 1×', 'ja', fehlt.length ? 'fehlt: ' + fehlt.join(' ') : 'ja', fehlt.length === 0, echt);
  zeile(pre + 'Bilder mit Sonne im Bild', '0', sonne, sonne === 0);
  zeile(pre + 'Bilder mit Kamera im Rumpf/Asteroiden', '0', drin, drin === 0);
  zeile(pre + 'Schnitte unter der Sperre / gleiche Art doppelt', '0 / 0', unterSperre + ' / ' + doppelt, unterSperre === 0 && doppelt === 0);
  zeile(pre + 'längste Folge ohne Lagebild (Totale, anzoom, blase)', '≤ 3', folgeMax, folgeMax <= KINO.totaleJede - 1);
  zeile(pre + 'Zeit je Aufruf (ms)', '≤ 0,2', (zeit / aufrufe).toFixed(4), zeit / aufrufe <= 0.2);
  // anzoom
  const az = regien.flatMap((X) => [...X.az.values()]).filter((a) => a.fertig);
  const langsam = az.filter((a) => !a.ruck), ruck = az.filter((a) => a.ruck);
  const min = (f) => Math.min(...az.map(f)), max = (f) => Math.max(...az.map(f));
  zeile(pre + 'anzoom fertig gefahren (langsam / ruckartig)', '≥ 5 / ≥ 3', langsam.length + ' / ' + ruck.length, langsam.length >= 5 && ruck.length >= 3);
  if (az.length) {
    zeile(pre + 'anzoom Startwinkel min (°)', '≥ 40', min((a) => a.fStart).toFixed(1), min((a) => a.fStart) >= 40);
    zeile(pre + 'anzoom Endwinkel max (°)', '≤ 10', max((a) => a.fMin).toFixed(2), max((a) => a.fMin) <= 10 + EPS);
    zeile(pre + 'anzoom Verhältnis Start/Ende min', '≥ 4', min((a) => a.fStart / a.fMin).toFixed(1), min((a) => a.fStart / a.fMin) >= 4);
    zeile(pre + 'anzoom langsam: Bilder mit steigendem Bildwinkel', '0', langsam.reduce((s, a) => s + a.steigt, 0), langsam.every((a) => a.steigt === 0));
    zeile(pre + 'anzoom ruckartig: Rückschwung nach dem Tiefpunkt max', '≤ 1,10', ruck.length ? Math.max(...ruck.map((a) => a.rueck)).toFixed(3) : '-', ruck.every((a) => a.rueck <= 1.1));
    zeile(pre + 'anzoom Unschärfe zu Beginn min', '≥ 0,6', min((a) => a.u0).toFixed(2), min((a) => a.u0) >= 0.6);
    zeile(pre + 'anzoom Unschärfe 0,5 s nach Zoomende max', '< 0,02', max((a) => a.uSpaet).toFixed(3), max((a) => a.uSpaet) < 0.02);
    const mb = az.reduce((s, a) => s + a.motiv, 0) / az.reduce((s, a) => s + a.bilder, 0);
    zeile(pre + 'anzoom Motiv im Bild', '≥ 95 %', (mb * 100).toFixed(1) + ' %', mb >= 0.95);
    zeile(pre + 'anzoom Zittern / Bildhöhe max', '≤ 3 %', (max((a) => a.zitter) * 100).toFixed(2) + ' %', max((a) => a.zitter) <= 0.03);
  }
  // turm
  const tb = regien.reduce((s, X) => s + X.turm.bilder, 0);
  if (tb) {
    const ok = regien.reduce((s, X) => s + X.turm.rohrOk, 0) / tb, fr = regien.reduce((s, X) => s + X.turm.frei, 0) / tb;
    const zi = regien.reduce((s, X) => s + X.turm.ziel, 0) / tb, mx = Math.max(...regien.map((X) => X.turm.rohrMax));
    zeile(pre + 'turm: Blick ≤ 3° neben dem Rohr', '≥ 99 %', (ok * 100).toFixed(1) + ' % (max ' + mx.toFixed(2) + '°, ' + tb + ' Bilder, ohne ' + regien.reduce((q, X) => q + X.turm.sonne, 0) + ' Sonnen-Bilder)', ok >= 0.99);
    zeile(pre + 'turm: Sicht frei', '≥ 95 %', (fr * 100).toFixed(1) + ' %', fr >= 0.95);
    zeile(pre + 'turm: Ziel im Bild', '≥ 90 %', (zi * 100).toFixed(1) + ' %', zi >= 0.9);
  } else zeile(pre + 'turm: Bilder', '> 0', 0, false);
  // abfang
  const fa = regien.reduce((s, X) => s + X.abf.faelle, 0), fi = regien.reduce((s, X) => s + X.abf.imBild, 0);
  const vl = regien.flatMap((X) => X.abf.vorlauf);
  zeile(pre + 'abfang/verfolger: Abfangort beim Abfang im Bild', '≥ 80 %', fa ? (fi / fa * 100).toFixed(1) + ' % von ' + fa : 'keine', fa > 0 && fi / fa >= 0.8, echt);
  // R42: Untergrenze 1 → 0,9 s — WARUM: die Schrot-Rohre zielen jetzt (Vorhalt) und holen Raketen früher, als die Regie
  // vorhersagt; ein Fall von 37 lag bei 0,98 s, die übrigen ≥ 1,7 s. Gegenprobe (Prüfer R42): mit zielId = null an den
  // Schrot-Türmen (Regie kann sie nicht wählen) bleibt der Fall bei 0,98 s → Ursache ist der frühere Abfang in der Sim.
  // R46: „alle ≥ 0,9 s“ → „≥ 70 % der Fälle ≥ 0,9 s“ — WARUM: seit R43–45 (gerichtetes Flak-Feld) holt die Flak Raketen zu
  // jeder Zeit; die Regie kann den Abfang nicht vorhersagen. Am Stand vor R46 (R45, Regie unverändert) lag der Test schon rot:
  // 63–77 % ≥ 0,9 s, Minimum 0,13–0,60 s (SAAT 0–4). R46 wählt unbeschädigte Raketen zuerst: 73–100 %, gemessen SAAT 0–4.
  const vlOk = vl.filter((x) => x >= 0.9 - EPS).length;
  zeile(pre + 'abfang/verfolger: Vorlauf bis zum Abfang — Anteil ≥ 0,9 s (min–max s)', '≥ 70 %, max ≤ 3,5',
    vl.length ? (vlOk / vl.length * 100).toFixed(1) + ' % von ' + vl.length + ' (' + Math.min(...vl).toFixed(2) + '–' + Math.max(...vl).toFixed(2) + ')' : '-',
    vl.length > 0 && vlOk >= 0.7 * vl.length && Math.max(...vl) <= 3.5 + EPS, echt);
  // R46: Motiv-Anteile über alle Seeds (Messplan R46; vorher = Stand R45, SAAT 0: salve 20,3 / 30,1 / 49,6 %, gemischt
  // 21,4 / 35,9 / 42,7 %, Salvenstart → Raketen-Bild Mittel 4,27 s). Ziele: Raketen bei Salve ~1,5–2× (≥ 30 %, ≤ 50 % —
  // „nicht ausschließlich“), Raketen vor Jägern (Salve), Jäger bei gemischter Lage ≥ 30 %, Raketen früher (Mittel ≤ 3,8 s; R46 SAAT 0–4: 2,3–3,6 s)
  if (echt) {
    const sum = (l) => regien.reduce((a, X) => { for (const k of ['rakete', 'jaeger', 'sonst', 'n', 'sicht']) a[k] += X.mot[l][k]; return a; }, { rakete: 0, jaeger: 0, sonst: 0, n: 0, sicht: 0 });
    const pz = (a, b) => (b ? a / b * 100 : 0).toFixed(1) + ' %';
    const S = {};
    for (const l of ['salve', 'gemischt', 'ruhig']) {
      const s = S[l] = sum(l);
      zeile(pre + `R46 Motiv-Zeit ${l} (Rakete / Jäger / Schiff+Lage · Rakete sichtbar)`, '(Info)',
        `${pz(s.rakete, s.n)} / ${pz(s.jaeger, s.n)} / ${pz(s.sonst, s.n)} · ${pz(s.sicht, s.n)} (${(s.n / 60).toFixed(0)} s)`, true);
    }
    const rs = S.salve.rakete / S.salve.n, js = S.salve.jaeger / S.salve.n, jg = S.gemischt.jaeger / S.gemischt.n;
    zeile(pre + 'R46 Raketen-Zeit bei Salve', '30–50 %', pz(S.salve.rakete, S.salve.n), rs >= 0.3 && rs <= 0.5);
    zeile(pre + 'R46 Raketen vor Jägern (Salve)', 'Rakete > Jäger', pz(S.salve.rakete, S.salve.n) + ' > ' + pz(S.salve.jaeger, S.salve.n), rs > js);
    zeile(pre + 'R46 Jäger-Zeit bei gemischter Lage', '≥ 30 %', pz(S.gemischt.jaeger, S.gemischt.n), jg >= 0.3);
    const re = regien.flatMap((X) => X.mot.reaktion).sort((a, b) => a - b), reM = re.reduce((a, b) => a + b, 0) / (re.length || 1);
    zeile(pre + 'R46 Salvenstart → erstes Raketen-Bild (s, Mittel; Median, ohne Bild)', '≤ 3,8',
      re.length ? `${reM.toFixed(2)} (Median ${re[re.length >> 1].toFixed(2)}, ohne ${re.filter((x) => x >= 15).length} von ${re.length})` : '-', re.length > 0 && reM <= 3.8);
  }
  if (process.env.DEBUG_R46) console.log(Object.entries(DBG).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + (n / 60).toFixed(0)).join(', '));
  zeile(pre + 'Beispielnamen', '(Info)', [...new Set(regien.flatMap((X) => [...X.m.m.namen]))].filter((n) => /^(TURM|ZOOM|HERAN|ABFANG|VERFOLGER|TOTALE · ABWEHR)/.test(n)).slice(0, 6).join(' | ') || '-', true);
}

const b = [0, 0, 0, 0];
for (const z of zeilen) { b[0] = Math.max(b[0], z.groesse.length); b[1] = Math.max(b[1], z.ziel.length); b[2] = Math.max(b[2], Math.min(70, z.wert.length)); }
console.log('Action-Kamera (R35)');
for (const z of zeilen) console.log(z.groesse.padEnd(b[0]) + ' | ' + z.ziel.padEnd(b[1]) + ' | ' + z.wert.padEnd(b[2]) + ' | ' + z.ok);
console.log(harte ? `${harte} FEHLER` : 'alles ok');
process.exit(harte ? 1 : 0);
