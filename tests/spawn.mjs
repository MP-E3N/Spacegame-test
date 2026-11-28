// ZWECK: Prüfungen ohne Browser für die Konsolen-Befehle des Gefechtstests (Runde 28, Schnittstelle I, `node tests/spawn.mjs`):
//   1) spawn: Ort (Abstand, Peilung WELT 0 = +Z im Uhrzeigersinn → Richtung (−sin p, 0, cos p), Höhe), erst nach dem
//      nächsten Schritt sichtbar, Rotten auf geraden Paaren, Gruppe gestreut, greifen danach an (Anlauf, Schüsse).
//   2) panzer: Art-Werte, Sammeln jenseits des Sammelrings, Angriff aus der Spawn-Richtung.
//   3) Plätze: anzahl über den freien Plätzen → teilweise + grund; voll → ok false; Antwort beim Annehmen = Wirkung.
//   4) wellen aus: keine neue Welle / keine Neustarts (Gefecht und Angreifer allein, alle sofort abgeschossen);
//      Gegenprobe mit Wellen an; wieder an → Wellen laufen weiter.
//   5) leeren: 0 aktiv, 0 Geschosse, Abschusszähler unverändert; mit Wellen an kommt nach der Pause die nächste.
//   6) Gleichlauf: zwei Läufe mit demselben Befehls-Drehbuch gleich; nach zuruecksetzen() gleich; andere Peilung anders;
//      abgewiesene Befehle ändern nichts (bitgleich zum Lauf ohne Befehle).
//   7) Eingabeprüfung (Gründe), Warteschlange voll.
//   8) Volllast 34 Schiffe: Rechenzeit, Mindestabstand, verworfene Geschosse.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { erstelleAngreifer, ANGREIFER, SPAWN } from '../src/sim/ki/angreifer.js';
import { performance } from 'node:perf_hooks';

const START = performance.now(), DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const GRAD = Math.PI / 180;
const STILL = { hebel: 0 };
const FB = (feuer = true) => ({ modus: 'sperrfeuer', feuerFrei: feuer, folgen: true, schirmAbstand: 800, v0: 1100 });
const schritte = (g, n, feuer = true, jeTakt = null) => { const b = FB(feuer); for (let k = 0; k < n; k++) { g.schritt(DT, STILL, b); jeTakt?.(g, k); } };
const SP0 = erstelleAngreifer().spawnGrenzen.ersterPlatz;
const spawnAktiv = (g) => g.angreifer.ziele.filter((z, i) => i >= SP0 && z.aktiv);
const aktiv = (g) => g.angreifer.ziele.filter((z) => z.aktiv).length;

// ---------- Fingerabdruck (wie tests/gefecht.mjs, streng: alle Plätze) ----------
function abdruck() {
  const dv = new DataView(new ArrayBuffer(8)); let h1 = 0x811c9dc5, h2 = 0x2545f491;
  const m = (x) => { dv.setFloat64(0, +x); for (const i of [0, 4]) { const u = dv.getUint32(i); h1 = Math.imul(h1 ^ u, 16777619) >>> 0; h2 = (Math.imul(h2 ^ (u >>> 3), 2246822519) + u) >>> 0; } };
  const v = (o) => { m(o.x); m(o.y); m(o.z); if ('w' in o) m(o.w); };
  return {
    zustand(g) {
      const z = g.schiff.z; v(z.pos); v(z.vel); v(z.rot); m(z.hp);
      for (const a of g.angreifer.ziele) { m(a.aktiv ? 1 : 0); v(a.pos); v(a.vel); m(a.hp); m(a.id); }
      for (const t of g.flak.tuerme) { m(t.gier); m(t.nick); }
      for (const k of Object.keys(g.zaehler).sort()) m(g.zaehler[k]);
      m(g.angreifer.geschosse.anzahlAktiv); m(g.pruefsumme());
    },
    wert: () => h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0'),
  };
}
/** Lauf mit Drehbuch { takt: [befehle] }, Fingerabdruck alle 30 Takte. */
function drehbuchLauf(g, T, buch, ab = 0) {
  const f = abdruck(), b = FB(true), antworten = [];
  for (let k = ab; k < ab + T; k++) {
    for (const c of buch[k] ?? []) antworten.push(g.befehl(c));
    g.schritt(DT, { hebel: k < 120 ? 1 : 0, gieren: Math.floor(k / 900) % 2 ? -0.4 : 0.4 }, b);
    if (k % 30 === 29) f.zustand(g);
  }
  return { fp: f.wert(), antworten, abschuesse: g.zaehler.abschuesse, gespawnt: g.angreifer.statistik.gespawnt };
}

// ---------- 1) spawn: Ort, Wirkung erst im Schritt, Rotten, Angriff ----------
{
  const g = erstelleGefecht();
  const a0 = g.befehl({ art: 'wellen', an: false });
  const r = g.befehl({ art: 'spawn', typ: 'boot', anzahl: 3, abstand: 1500, peilung: 90 * GRAD, hoehe: 0 });
  const vorher = spawnAktiv(g).length;
  const S0 = { ...g.schiff.z.pos };
  schritte(g, 1, false);
  const sp = spawnAktiv(g), S = g.schiff.z.pos;
  const rel = sp.map((z) => ({ x: z.pos.x - S.x, y: z.pos.y - S.y, z: z.pos.z - S.z }));
  const horiz = rel.map((p) => Math.hypot(p.x, p.z));
  const mx = rel.reduce((s, p) => s + p.x, 0) / rel.length, mz = rel.reduce((s, p) => s + p.z, 0) / rel.length, my = rel.reduce((s, p) => s + p.y, 0) / rel.length;
  const richtX = mx / Math.hypot(mx, mz);
  zeile('spawn 3 Boote 1500 m / 90°: Antwort | vor dem Schritt aktiv | nach 1 Schritt aktiv', 'ok 3 | 0 | 3',
    `${r.ok} ${r.anzahl} | ${vorher} | ${sp.length}`, a0.ok && r.ok && r.anzahl === 3 && !r.grund && vorher === 0 && sp.length === 3 && aktiv(g) === 3);
  zeile('… Ort: waagerechter Abstand | Richtung x (Peilung 90° → −X) | Höhe', '1490–1580 m | < −0,99 | |y| < 10 m',
    `${horiz.map((h) => f1(h)).join('/')} m | ${richtX.toFixed(4)} | ${f1(my)} m`, horiz.every((h) => h > 1490 && h < 1580) && richtX < -0.99 && Math.abs(my) < 10);
  void S0;
  // Rotte: erstes Paar geschlossen auf geraden Plätzen, Einzelner auf dem nächsten Paar; Gruppe gestreut, nicht übereinander
  const plaetze = g.angreifer.ziele.map((z, i) => (i >= SP0 && z.aktiv ? i : -1)).filter((i) => i >= 0);
  let eng = Infinity;
  for (let a = 0; a < rel.length; a++) for (let b = a + 1; b < rel.length; b++) eng = Math.min(eng, Math.hypot(rel[a].x - rel[b].x, rel[a].y - rel[b].y, rel[a].z - rel[b].z));
  zeile('… Plätze (Rotte = gerades Paar ab erstem Spawn-Platz) | engster Abstand in der Gruppe', `${SP0},${SP0 + 1},${SP0 + 2} | 30–120 m`,
    `${plaetze.join(',')} | ${f1(eng)} m`, plaetze.join(',') === `${SP0},${SP0 + 1},${SP0 + 2}` && SP0 % 2 === 0 && eng >= 30 && eng <= 120);
  // vier Himmelsrichtungen (Formel der Schnittstelle)
  const richt = [0, 90, 180, 270].map((p) => {
    const h = erstelleGefecht(); h.befehl({ art: 'wellen', an: false }); h.befehl({ art: 'spawn', typ: 'boot', anzahl: 1, abstand: 2000, peilung: p * GRAD });
    schritte(h, 1, false);
    const z = spawnAktiv(h)[0], Q = h.schiff.z.pos, dx = z.pos.x - Q.x, dz = z.pos.z - Q.z, d = Math.hypot(dx, dz);
    return { p, x: dx / d, z: dz / d, soll: { x: -Math.sin(p * GRAD), z: Math.cos(p * GRAD) } };
  });
  const rf = Math.max(...richt.map((q) => Math.hypot(q.x - q.soll.x, q.z - q.soll.z)));
  zeile('Peilung 0/90/180/270° → +Z / −X / −Z / +X (Einzelner mittig, Streuung ± 5 m)', 'Abweichung < 0,005',
    richt.map((q) => `${q.p}°:(${q.x.toFixed(2)},${q.z.toFixed(2)})`).join(' ') + ` · ${rf.toFixed(4)}`, rf < 0.005);
  // Angriff: direkt im Anlauf (innerhalb des Sammelrings 1800 + 250), Schüsse, Annäherung bis ins Feuerfenster
  const phase = sp.map((z) => z.phase).join('/');
  let ersterSchuss = -1, naechst = Infinity;
  const s0 = g.angreifer.statistik.schuesse;
  schritte(g, 30 * 60, false, (gg, k) => {
    if (ersterSchuss < 0 && gg.angreifer.statistik.schuesse > s0) ersterSchuss = (k + 1) * DT;
    for (const z of spawnAktiv(gg)) naechst = Math.min(naechst, Math.hypot(z.pos.x - gg.schiff.z.pos.x, z.pos.y - gg.schiff.z.pos.y, z.pos.z - gg.schiff.z.pos.z));
  });
  const St = g.angreifer.statistik;
  zeile('… greifen an (Flak aus, 30 s): Phase nach Spawn | erster Schuss nach | Läufe | Treffer am Schiff | engster Abstand',
    `anlauf | < 10 s | ≥ 3 | > 0 | ${ANGREIFER.mindest - 5}–700 m`,
    `${phase} | ${f1(ersterSchuss)} s | ${St.laeufe} | ${g.zaehler.trefferAmSchiff} | ${f1(naechst)} m`,
    phase === 'anlauf/anlauf/anlauf' && ersterSchuss > 0 && ersterSchuss < 10 && St.laeufe >= 3 && g.zaehler.trefferAmSchiff > 0 && naechst >= ANGREIFER.mindest - 5 && naechst < 700);
  zeile('… Wellen aus: Wellen-Plätze bleiben leer (30 s)', 'Welle 0, 0 aktiv auf 0…' + (SP0 - 1), `Welle ${g.angreifer.welle.nr}, ${g.angreifer.ziele.slice(0, SP0).filter((z) => z.aktiv).length}`,
    g.angreifer.welle.nr === 0 && g.angreifer.ziele.slice(0, SP0).every((z) => !z.aktiv));
}

// ---------- 2) panzer: Art, Sammeln jenseits des Rings, Höhe, Angriff ----------
{
  const g = erstelleGefecht();
  g.befehl({ art: 'wellen', an: false });
  const r = g.befehl({ art: 'spawn', typ: 'panzer', anzahl: 2, abstand: 3000, peilung: 180 * GRAD, hoehe: 500 });
  schritte(g, 1, false);
  const sp = spawnAktiv(g), S = g.schiff.z.pos;
  const ok1 = sp.length === 2 && sp.every((z) => z.art === 'panzer' && z.hp === ANGREIFER.panzer.hpMax && z.r === ANGREIFER.panzer.r && z.panzer === ANGREIFER.panzer.panzer && z.phase === 'sammeln');
  const dy = sp.map((z) => z.pos.y - S.y), dz = sp.map((z) => z.pos.z - S.z);
  zeile('spawn 2 Panzer 3000 m / 180° / +500 m: Art-Werte, Phase', 'panzer 900 HP r 16 · sammeln', sp.map((z) => `${z.art} ${z.hp} r${z.r} ${z.phase}`).join(' | '), r.ok && ok1);
  zeile('… Ort: Höhe | z (180° → −Z)', '495–505 m | −3010 … −2990', `${dy.map(f1).join('/')} | ${dz.map(f1).join('/')}`, dy.every((y) => y > 495 && y < 505) && dz.every((z) => z > -3010 && z < -2990));
  let anlauf = -1, schuss = -1, minZ = Infinity;
  schritte(g, 60 * 60, false, (gg, k) => {
    const q = spawnAktiv(gg);
    if (anlauf < 0 && q.some((z) => z.phase === 'anlauf')) { anlauf = (k + 1) * DT; for (const z of q) minZ = Math.min(minZ, z.pos.z - gg.schiff.z.pos.z); }
    if (schuss < 0 && gg.angreifer.statistik.schuesse > 0) schuss = (k + 1) * DT;
  });
  zeile('… Panzer greifen an (Flak aus, 60 s): Anlauf nach | Lage beim Anlauf (z, von hinten) | erster Schuss | Treffer',
    '< 25 s | z < −1000 | < 40 s | > 0', `${f1(anlauf)} s | ${f1(minZ)} | ${f1(schuss)} s | ${g.zaehler.trefferAmSchiff}`,
    anlauf > 0 && anlauf < 25 && minZ < -1000 && schuss > 0 && schuss < 40 && g.zaehler.trefferAmSchiff > 0);
}

// ---------- 3) Plätze: teilweise, voll, Antwort = Wirkung ----------
{
  const g = erstelleGefecht();
  g.befehl({ art: 'wellen', an: false });
  const a = [8, 8, 6].map((n, k) => g.befehl({ art: 'spawn', typ: k === 1 ? 'panzer' : 'boot', anzahl: n, abstand: 2000 + 500 * k, peilung: k * 2 }));
  const teil = g.befehl({ art: 'spawn', typ: 'boot', anzahl: 5, abstand: 1200, peilung: 1 });
  const voll = g.befehl({ art: 'spawn', typ: 'boot', anzahl: 1, abstand: 1200, peilung: 1 });
  schritte(g, 1, false);
  const n1 = spawnAktiv(g).length;
  zeile(`Plätze: 8+8+6 dann 5 (frei 2) dann 1 → Antworten | aktiv nach 1 Schritt (${SPAWN.plaetze} Spawn-Plätze)`,
    `ok×3 · ok 2 + grund · ok false + grund | ${SPAWN.plaetze}`,
    `${a.map((x) => x.ok).join('/')} · ${teil.ok} ${teil.anzahl} „${teil.grund}“ · ${voll.ok} „${voll.grund}“ | ${n1}`,
    a.every((x) => x.ok && !x.grund) && teil.ok && teil.anzahl === 2 && !!teil.grund && !voll.ok && !!voll.grund && n1 === SPAWN.plaetze && g.angreifer.statistik.gespawnt === SPAWN.plaetze);
  // leeren in der Schlange gibt die Plätze schon beim Annehmen frei
  const l = g.befehl({ art: 'leeren' }), nach = g.befehl({ art: 'spawn', typ: 'boot', anzahl: 8, abstand: 1200, peilung: 0 });
  schritte(g, 1, false);
  zeile('… leeren + spawn 8 in derselben Schlange → Antwort | aktiv', 'ok 8 | 8', `${l.ok} ${nach.ok} ${nach.anzahl} | ${spawnAktiv(g).length}`, l.ok && nach.ok && nach.anzahl === 8 && spawnAktiv(g).length === 8);
}

// ---------- 4) wellen aus ----------
{
  // a) Angreifer allein: Welle 1 läuft, dann Wellen aus, jeder Angreifer stirbt sofort (Flak-Treffer-Ereignis) → keine neue
  const sz = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, zerstoert: false };
  const toeten = (ang) => { const tr = []; for (const z of ang.ziele) if (z.aktiv) tr.push({ zielId: z.id, schaden: 1e6 }); return { treffer: tr, detonationen: [] }; };
  const probe = (aus) => {
    const ang = erstelleAngreifer({ startwert: 404 });
    let ev = { treffer: [], detonationen: [] }, maxNr = 0;
    for (let k = 0; k < 90 * 60; k++) {
      if (aus && k === 4 * 60) ang.setzeWellen(false);
      ang.schritt(DT, ev, sz, null);
      ev = k >= 4 * 60 + 30 ? toeten(ang) : ev; // erst nach dem Ausschalten abschießen (Welle 1 ist da)
      maxNr = Math.max(maxNr, ang.welle.nr);
    }
    return { nr: maxNr, aktiv: ang.ziele.filter((z) => z.aktiv).length, ab: ang.statistik.abschuesse, rest: ang.welle.rest, ang };
  };
  const aus = probe(true), an = probe(false);
  zeile('Wellen aus (Angreifer allein, Welle 1 da, alle sofort abgeschossen, 90 s): Welle · aktiv · Abschüsse · Gegenprobe Wellen an',
    '1 · 0 · 4 (keine Neustarts) · Welle ≥ 3', `${aus.nr} · ${aus.aktiv} · ${aus.ab} · ${an.nr}`, aus.nr === 1 && aus.aktiv === 0 && aus.ab === 4 && an.nr >= 3);
  // wieder an → Welle 1 ist zu Ende (Neustarts übrig) → Neustarts, dann Pause, dann Welle 2
  const A = aus.ang; A.setzeWellen(true);
  let ev = { treffer: [], detonationen: [] };
  for (let k = 0; k < 40 * 60; k++) { A.schritt(DT, ev, sz, null); ev = toeten(A); }
  zeile('… wieder an (40 s, weiter abgeschossen) → Wellen laufen weiter', 'Welle ≥ 2', `Welle ${A.welle.nr}, Abschüsse ${A.statistik.abschuesse}`, A.welle.nr >= 2 && A.statistik.abschuesse > 4);
  // b) Gefecht: Wellen aus vor dem ersten Takt → in 30 s keine Welle; gespawnte bleiben
  const g = erstelleGefecht();
  g.befehl({ art: 'wellen', an: false }); g.befehl({ art: 'spawn', typ: 'boot', anzahl: 2, abstand: 4000, peilung: 0 });
  schritte(g, 30 * 60, false);
  const h = erstelleGefecht(); schritte(h, 30 * 60, false);
  zeile('Gefecht: Wellen aus ab Takt 0 (30 s) → Welle · gespawnte aktiv · Gegenprobe ohne Befehl', '0 · 2 · Welle 1',
    `${g.angreifer.welle.nr} · ${spawnAktiv(g).length} · Welle ${h.angreifer.welle.nr}`, g.angreifer.welle.nr === 0 && spawnAktiv(g).length === 2 && h.angreifer.welle.nr === 1);
}

// ---------- 5) leeren ----------
{
  const g = erstelleGefecht();
  // WARUM erst 20 s ohne Flak: Welle 1 soll sicher noch laufen (nicht schon in der Wellenpause)
  schritte(g, 20 * 60, false);
  g.befehl({ art: 'spawn', typ: 'panzer', anzahl: 4, abstand: 900, peilung: 2 });
  schritte(g, 3 * 60, true);
  const vorAktiv = aktiv(g), vorGeschosse = g.angreifer.geschosse.anzahlAktiv, ab0 = g.zaehler.abschuesse, abA = g.angreifer.statistik.abschuesse, nr0 = g.angreifer.welle.nr;
  const r = g.befehl({ art: 'leeren' });
  schritte(g, 1, true);
  const nachAktiv = aktiv(g), nachGesch = g.angreifer.geschosse.anzahlAktiv, aktivBits = [...g.angreifer.geschosse.aktiv].filter(Boolean).length;
  zeile('leeren (Welle 1 + 4 Panzer, Flak 3 s an): vorher aktiv/Geschosse → nach 1 Schritt | Abschüsse gleich',
    '> 0 → 0 / 0 | gleich', `${vorAktiv}/${vorGeschosse} → ${nachAktiv}/${nachGesch} (${aktivBits} Bits) | ${ab0}=${g.zaehler.abschuesse}, ${abA}=${g.angreifer.statistik.abschuesse}`,
    r.ok && vorAktiv > 0 && nachAktiv === 0 && nachGesch === 0 && aktivBits === 0 && g.zaehler.abschuesse === ab0 && g.angreifer.statistik.abschuesse === abA);
  let neu = -1;
  schritte(g, 25 * 60, true, (gg, k) => { if (neu < 0 && gg.angreifer.welle.nr > nr0) neu = (k + 1) * DT; });
  zeile('… mit Wellen an: nächste Welle nach der Wellenpause', `≈ ${ANGREIFER.wellenPause} s`, `Welle ${nr0} → ${g.angreifer.welle.nr} nach ${f1(neu)} s`,
    neu > ANGREIFER.wellenPause - 0.2 && neu < ANGREIFER.wellenPause + 0.5);
}

// ---------- 6) Gleichlauf ----------
{
  const BUCH = {
    60: [{ art: 'spawn', typ: 'boot', anzahl: 4, abstand: 1500, peilung: 1.2, hoehe: -200 }],
    300: [{ art: 'spawn', typ: 'panzer', anzahl: 2, abstand: 2500, peilung: -2.0, hoehe: 300 }, { art: 'wellen', an: false }],
    900: [{ art: 'spawn', typ: 'boot', anzahl: 8, abstand: 3500, peilung: 3.0 }],
    1500: [{ art: 'leeren' }, { art: 'spawn', typ: 'boot', anzahl: 3, abstand: 800, peilung: 0.4 }],
    1800: [{ art: 'wellen', an: true }],
  };
  const T = 2700;
  const a = drehbuchLauf(erstelleGefecht(), T, BUCH), b = drehbuchLauf(erstelleGefecht(), T, BUCH);
  const c = erstelleGefecht(); drehbuchLauf(c, 700, BUCH); c.befehl({ art: 'spawn', typ: 'boot', anzahl: 2, abstand: 1000, peilung: 0 }); c.zuruecksetzen();
  const cr = drehbuchLauf(c, T, BUCH);
  const BUCH2 = { ...BUCH, 60: [{ ...BUCH[60][0], peilung: 1.2 + 1e-9 }] };
  const d = drehbuchLauf(erstelleGefecht(), T, BUCH2);
  zeile('Gleichlauf mit Drehbuch (spawn/wellen/leeren, 45 s, Flak an): zweimal | nach zuruecksetzen() (mit wartendem Befehl) | Peilung + 1e-9',
    'gleich | gleich | anders', `${a.fp === b.fp ? 'gleich' : 'ANDERS'} | ${a.fp === cr.fp ? 'gleich' : 'ANDERS'} | ${a.fp !== d.fp ? 'anders' : 'GLEICH'} (${a.fp}, ${a.gespawnt} gespawnt, ${a.abschuesse} Abschüsse)`,
    a.fp === b.fp && a.fp === cr.fp && a.fp !== d.fp && a.antworten.every((x) => x.ok) && a.gespawnt === 17);
  // abgewiesene Befehle ändern nichts
  const SCHLECHT = { 30: [{ art: 'spawn', typ: 'kreuzer', anzahl: 2, abstand: 1500, peilung: 0 }, { art: 'spawn', typ: 'boot', anzahl: 9, abstand: 1500, peilung: 0 },
    { art: 'spawn', typ: 'boot', anzahl: 2, abstand: 50, peilung: 0 }, { art: 'wellen', an: 'nein' }, { art: 'sprengen' }, null] };
  const ohne = drehbuchLauf(erstelleGefecht(), 1200, {}), schlecht = drehbuchLauf(erstelleGefecht(), 1200, SCHLECHT);
  zeile('Nur abgewiesene Befehle (6 Stück) → bitgleich zum Lauf ohne Befehle (20 s, streng inkl. pruefsumme)', 'gleich, 6 abgewiesen',
    `${ohne.fp === schlecht.fp ? 'gleich' : 'ANDERS'}, ${schlecht.antworten.filter((x) => !x.ok).length} abgewiesen`, ohne.fp === schlecht.fp && schlecht.antworten.every((x) => !x.ok));
  // pruefsumme deckt die neuen Felder: Wellen aus / gespawnt / wartend
  const p = (f) => { const g = erstelleGefecht(); f(g); return g.pruefsumme(); };
  const p0 = p(() => {}), pw = p((g) => { g.befehl({ art: 'wellen', an: false }); g.schritt(DT, STILL, FB()); }), pw0 = p((g) => g.schritt(DT, STILL, FB()));
  const pq = p((g) => g.befehl({ art: 'leeren' }));
  zeile('pruefsumme: wartender Befehl | Wellen aus (nach 1 Schritt, sonst nichts anders) → anders', 'anders | anders', `${pq !== p0 ? 'anders' : 'GLEICH'} | ${pw !== pw0 ? 'anders' : 'GLEICH'}`, pq !== p0 && pw !== pw0);
}

// ---------- 7) Eingabeprüfung ----------
{
  const g = erstelleGefecht(), G = g.angreifer.spawnGrenzen;
  const s = (x) => g.befehl({ art: 'spawn', typ: 'boot', anzahl: 2, abstand: 1500, peilung: 0, ...x });
  const faelle = [
    ['typ kreuzer', s({ typ: 'kreuzer' })], ['anzahl 0', s({ anzahl: 0 })], ['anzahl 9', s({ anzahl: 9 })], ['anzahl 2,5', s({ anzahl: 2.5 })],
    [`abstand ${G.abstandMin - 1}`, s({ abstand: G.abstandMin - 1 })], ['abstand 6001', s({ abstand: 6001 })], ['peilung NaN', s({ peilung: NaN })],
    ['hoehe 7000', s({ hoehe: 7000 })], ['art fehlt', g.befehl({})], ['wellen an: 1', g.befehl({ art: 'wellen', an: 1 })], ['null', g.befehl(null)],
  ];
  const durch = faelle.filter(([, r]) => r.ok || !r.grund).map(([n]) => n);
  zeile(`Ungültige Befehle abgewiesen mit grund (${faelle.length} Fälle)`, '0 durchgelassen', durch.join(', ') || `0 · z. B. „${faelle[4][1].grund}“`, durch.length === 0 && g.befehleWartend === 0);
  const grenz = [s({ abstand: G.abstandMin }), s({ abstand: 6000, hoehe: -6000 }), s({ hoehe: undefined }), s({ anzahl: 8 })];
  zeile(`Grenzwerte angenommen (abstand ${G.abstandMin} / 6000, hoehe −6000, hoehe fehlt = 0, anzahl 8)`, 'alle ok', grenz.map((r) => r.ok).join('/'), grenz.every((r) => r.ok));
  const h = erstelleGefecht(); let n = 0, letzte = null;
  for (let k = 0; k < 20; k++) { letzte = h.befehl({ art: 'wellen', an: k % 2 === 0 }); if (letzte.ok) n++; }
  zeile('Warteschlange: 20 Befehle zwischen zwei Takten', '16 ok, dann „Warteschlange voll“', `${n} ok, „${letzte.grund}“`, n === 16 && /voll/.test(letzte.grund ?? ''));
  h.schritt(DT, STILL, FB());
  zeile('… nach dem Schritt leer, letzter Befehl gilt (wellen an:false als 16.)', '0 wartend, Wellen aus', `${h.befehleWartend} wartend, Wellen ${h.angreifer.welle.an ? 'an' : 'aus'}`, h.befehleWartend === 0 && !h.angreifer.welle.an);
}

// ---------- 8) Volllast: 34 Schiffe ----------
{
  // a) Angreifer allein (Rechenbudget der Rolle KI): Wellen bis Welle 3 (10 Plätze) durchschießen, dann 24 spawnen, 60 s
  const sz = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 1e-3 }, rot: { x: 0, y: 0, z: 0, w: 1 }, zerstoert: false };
  const kugeln = [{ x: 0, y: 0, z: 0, r: 60 }];
  const ang = erstelleAngreifer({ startwert: 404 });
  let ev = { treffer: [], detonationen: [] };
  const leer = { treffer: [], detonationen: [] };
  for (let k = 0; k < 200 * 60 && !(ang.welle.nr >= 3 && ang.welle.pause === 0); k++) {
    ang.schritt(DT, ev, sz, kugeln);
    const tr = []; for (const z of ang.ziele) if (z.aktiv) tr.push({ zielId: z.id, schaden: 1e6 }); ev = { treffer: tr, detonationen: [] };
  }
  ang.schritt(DT, leer, sz, kugeln); // Welle 3 erscheint
  for (let k = 0; k < 3; k++) ang.spawne(k === 2 ? 'panzer' : 'boot', 8, 1400 + 400 * k, k * 2.1, (k - 1) * 300, sz);
  const T = 60 * 60; let maxAktiv = 0, eng = Infinity;
  const t0 = performance.now();
  for (let k = 0; k < T; k++) {
    ang.schritt(DT, leer, sz, kugeln);
    let n = 0; for (const z of ang.ziele) if (z.aktiv) { n++; eng = Math.min(eng, Math.hypot(z.pos.x, z.pos.y, z.pos.z)); }
    maxAktiv = Math.max(maxAktiv, n);
  }
  const us = (performance.now() - t0) / T * 1000, G = ang.geschosse;
  zeile('Volllast Angreifer allein (Welle 3 + 24 Gespawnte, 60 s): aktiv · je Takt · engster Abstand', `${SPAWN.plaetze + 10} · < 150 µs · ≥ ${ANGREIFER.mindest - 5} m`,
    `Welle ${ang.welle.nr}: ${maxAktiv} · ${f1(us)} µs · ${f1(eng)} m`, maxAktiv === SPAWN.plaetze + 10 && us < 150 && eng >= ANGREIFER.mindest - 5);
  const anteil = G.verworfen / Math.max(1, ang.statistik.schuesse + G.verworfen);
  zeile('… verworfene Geschosse (Pool 128, alle 34 im Dauerangriff)', '≤ 5 % (weich)', `${G.verworfen} von ${ang.statistik.schuesse + G.verworfen} (${f1(100 * anteil)} %)`, anteil <= 0.05, false);
  // b) Gefecht mit Flak: Welle 1 + 24 Gespawnte gegen ohne Spawn (Info: Kosten der vollen Plätze in Flak/Turm-KI)
  const zeit = (mitSpawn) => {
    const g = erstelleGefecht();
    schritte(g, 5 * 60, false);
    if (mitSpawn) for (let k = 0; k < 3; k++) g.befehl({ art: 'spawn', typ: k === 2 ? 'panzer' : 'boot', anzahl: 8, abstand: 1400 + 400 * k, peilung: k * 2.1, hoehe: (k - 1) * 300 });
    const t1 = performance.now(); let maxA = 0;
    schritte(g, 30 * 60, true, (gg) => { maxA = Math.max(maxA, aktiv(gg)); });
    return { ms: (performance.now() - t1) / (30 * 60), maxA, ab: g.zaehler.abschuesse };
  };
  const ohne = zeit(false), mit = zeit(true);
  zeile('Gefecht mit Flak 30 s: je Takt mit 24 Gespawnten | ohne (Info)', 'Info', `${mit.ms.toFixed(2)} ms (bis ${mit.maxA} aktiv, ${mit.ab} Abschüsse) | ${ohne.ms.toFixed(2)} ms (${ohne.maxA})`, true, false);
}

const dauer = (performance.now() - START) / 1000;
zeile('Dauer der ganzen Datei', '≤ 20 s', `${dauer.toFixed(1)} s`, dauer <= 20, false);
console.table(zeilen);
console.log(harte ? `${harte} FEHLER` : 'Alle harten Prüfungen ok.');
process.exit(harte ? 1 : 0);
