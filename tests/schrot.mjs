// ZWECK: Messungen der Schrot-Waffe (R41) ohne Browser (`node tests/schrot.mjs`) — nur die Waffen-Mechanik (Sim).
//   1) Zündorte am Bollwerk (4 Schrot-Türme, Bahn über das ganze Schussfeld) je Radius 50/250/400: 100 % im Band
//      [sicher, R], 0 näher als sicher, Verteilung über Radius-Drittel ≈ Volumenanteil der Blase (eigene Stichprobe)
//   2) dasselbe im fahrenden, drehenden Schiffsrahmen (100 m/s, 0,1 rad/s): kleinster Rumpfabstand zur Zündzeit
//   3) Ladung: 1 Schuss-Ereignis (kugeln, radius), alle Kugeln einer Ladung gleiche gruppe, Ladungsabstand
//   4) Bitgleichheit: Bollwerk unter Volllast ohne Schrot-Turm = mit Schrot-Türmen (feuer false) · Neustart = frisch
//   5) Vorrat: Bollwerk alle Türme Dauerfeuer + 4 Schrot (R 400) mit den Standard-Vorräten — Spitzen, verworfen,
//      ueberschrieben, Ereignis-Wachstum; Kosten ms/Schritt mit/ohne Schrot
//   6) Wirkung: raketenähnliche Ziele (r 3, 450 m/s, hp 40) aus allen Richtungen auf den Rumpf, nur Schrot;
//      jägerähnliche Ziele (r 6, 170 m/s, hp 100) quer durch die Blase
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
// REGEL: Die Befehle hier (stetige Bahn über das Schussfeld) sind NUR Messhilfen — die echte Bahn macht die Turm-KI.
import { erstelleFlak, FLAK, WAFFEN_TYP, SCHROT_RADIUS, SORTE_SCHROT } from '../src/sim/waffen/flak.js';
import { SCHIFFSDATEN, rumpfSperre } from '../src/sim/schiffe/index.js';
import { turmDaten } from '../src/sim/schiffe/turm.js';
import { alleTeile } from '../src/sim/schiffe/rumpf.js';

const DT = 1 / 60, t0 = performance.now();
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert, ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const f1 = (x, n = 1) => x.toFixed(n);
const S = WAFFEN_TYP.schrot, SR = SCHROT_RADIUS;

// ---------- Bollwerk + 4 Schrot-Türme ----------
// WARUM eigene Lafetten: der Schiffbauer baut die echten Plätze parallel (ids 21–24). Sind sie schon da, nimmt der Test sie.
const BW = SCHIFFSDATEN.bollwerk;
const basis = BW.tuerme.filter((t) => t.typ !== 'schrot');
let schrotL = BW.tuerme.filter((t) => t.typ === 'schrot');
if (schrotL.length < 4) {
  const VOLL = [0, Math.PI];
  schrotL = [[0, 76, true], [0, -122, true], [0, 86, false], [0, -122, false]].map(([x, z, oben], k) =>
    turmDaten(basis.length + k, { x, z, oben, typ: 'schrot', s: 1, gier: VOLL, nick: [-0.1, 1.45] }, alleTeile(BW.teile)));
}
const alle = [...basis, ...schrotL];
const KUGELN = BW.kugeln;
const rumpf = (l) => rumpfSperre(l, BW.teile);
const schiffOpt = (extra = {}) => ({ hindernisse: alle, rumpf, kugeln: KUGELN, ...extra });
const rumpfAbstand = (x, y, z) => { let h = Infinity; for (const k of KUGELN) h = Math.min(h, Math.hypot(x - k.x, y - k.y, z - k.z) - k.r); return h; };

/** Stetige Bahn über das ganze Schussfeld (Turm-Rahmen): Gier läuft mit 0,8 rad/s um, Nick pendelt (Dreieck, 13 s)
 *  zwischen Grenze + 0,05 und 1,4. punkt 300 m vor dem Turm in Schiffs-Lokal. */
function bahnBefehl(l, b, schritt, phase = 0) {
  const t = schritt * DT, g = l.gier[0] + 0.8 * t + phase;
  const lo = l.nick[0] + 0.05, hi = 1.4, p = ((t + phase * 2) / 6.5) % 2, n = lo + (hi - lo) * (p < 1 ? p : 2 - p);
  let x = Math.sin(g) * Math.cos(n), y = Math.sin(n); const z = Math.cos(g) * Math.cos(n);
  if (l.oben === false) { x = -x; y = -y; }
  b.punkt.x = l.x + x * 300; b.punkt.y = l.y + y * 300; b.punkt.z = l.z + z * 300;
}
const leer = (n) => Array.from({ length: n }, () => ({ zielId: null, punkt: { x: 0, y: 0, z: 1000 }, feuer: false, toleranz: 0.05 }));

// ---------- 1) Zündorte im Band ----------
/** Volumenanteile der Drittel [sicher, R] (eigene Stichprobe, LCG — NICHT die Tabelle der Waffe). */
function volumenDrittel(R) {
  let seed = 12345; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const B = { x: 40 + R, y: 30 + R, z: 140 + R }, d = [0, 0, 0];
  for (let k = 0; k < 120000; k++) {
    const h = rumpfAbstand((rnd() * 2 - 1) * B.x, (rnd() * 2 - 1) * B.y, (rnd() * 2 - 1) * B.z);
    if (h < SR.sicher || h > R) continue;
    d[Math.min(2, Math.floor((h - SR.sicher) / (R - SR.sicher) * 3))]++;
  }
  const s = d[0] + d[1] + d[2]; return d.map((v) => v / s);
}
function bandLauf(R, { schritte = 1500, rahmen = null } = {}) {
  const flak = erstelleFlak({ startwert: 41, lafetten: schrotL, schiff: schiffOpt() });
  const befehle = leer(schrotL.length).map((b) => ({ ...b, feuer: true, schrotRadius: R, toleranz: undefined }));
  const hs = []; let minH = Infinity, maxH = -Infinity, ladungen = 0, ereignisKugeln = 0;
  const pos = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0, w: 1 };
  for (let i = 0; i < schritte; i++) {
    if (rahmen) { // fahrendes, drehendes Schiff: Rahmen nach dem „Schiffsschritt“
      pos.z += rahmen.v * DT; const w = rahmen.w * i * DT; q.y = Math.sin(w / 2); q.w = Math.cos(w / 2);
      flak.setzeRahmen({ pos, rot: q, vel: { x: 0, y: 0, z: rahmen.v } });
    }
    befehle.forEach((b, k) => bahnBefehl(schrotL[k], b, i, k * 1.3));
    flak.schritt(DT, befehle, []);
    for (const s of flak.ereignisse.schuesse) if (s.sorte === SORTE_SCHROT) { ladungen++; ereignisKugeln += s.kugeln; }
    for (const d of flak.ereignisse.detonationen) {
      if (d.sorte !== SORTE_SCHROT) continue;
      let x = d.pos.x, y = d.pos.y, z = d.pos.z;
      if (rahmen) { // Welt → Schiffs-Lokal zur ZÜNDZEIT (Drehung um Y zurück)
        const w = -rahmen.w * i * DT, c = Math.cos(w), s = Math.sin(w); x -= pos.x; y -= pos.y; z -= pos.z;
        const lx = c * x + s * z, lz = -s * x + c * z; x = lx; z = lz;
      }
      const h = rumpfAbstand(x, y, z); hs.push(h); minH = Math.min(minH, h); maxH = Math.max(maxH, h);
    }
  }
  const drittel = [0, 0, 0];
  for (const h of hs) drittel[Math.max(0, Math.min(2, Math.floor((h - SR.sicher) / (R - SR.sicher) * 3)))]++;
  return { flak, n: hs.length, minH, maxH, drittel: drittel.map((v) => v / hs.length), ladungen, ereignisKugeln,
    imBand: hs.filter((h) => h >= SR.sicher - 1e-6 && h <= R + 0.1).length };
}
for (const R of [50, 250, 400]) {
  const r = bandLauf(R), vol = volumenDrittel(R), G = r.flak.geschosse;
  zeile(`R ${R}: Zündorte im Band [${SR.sicher}, ${R}] (Anteil) · min/max Rumpfabstand`, '100 % · ≥ 25 / ≤ R+0,1',
    `${f1(100 * r.imBand / r.n, 2)} % von ${r.n} · ${f1(r.minH, 2)} / ${f1(r.maxH, 2)} m`, r.n > 1000 && r.imBand === r.n);
  const abw = Math.max(...r.drittel.map((v, k) => Math.abs(v - vol[k])));
  zeile(`R ${R}: Drittel innen/mitte/außen Zündorte | Volumen`, '|Δ| ≤ 5 Pp.',
    `${r.drittel.map((v) => f1(100 * v)).join('/')} | ${vol.map((v) => f1(100 * v)).join('/')} % (Δ ${f1(100 * abw)})`, abw <= 0.05);
  zeile(`R ${R}: Kugeln ohne Zündort im Band · verworfen · Sperr-Schutz`, '≤ 1 % · 0 · Anzeige',
    `${f1(100 * G.schrotOhneBand / (G.schrot + G.schrotOhneBand), 2)} % · ${G.verworfen} · ${G.unterSperre}`, G.schrotOhneBand <= 0.01 * (G.schrot + G.schrotOhneBand) && G.verworfen === 0);
  if (R === 250) {
    const kps = G.schrot / (1500 * DT) / schrotL.length;
    zeile('R 250: Kugeln/s je Turm (Dauerfeuer, Bahn) · Ladungen = Schuss-Ereignisse · Σ kugeln = Kugeln', `≤ ${S.kugeln * 60 / S.ladungAbstand} · gleich · gleich`,
      `${f1(kps)} · ${r.ladungen}/${G.schrotLadungen} · ${r.ereignisKugeln}/${G.schrot}`, r.ladungen === G.schrotLadungen && r.ereignisKugeln === G.schrot && kps <= S.kugeln * 60 / S.ladungAbstand + 1e-9);
  }
}

// ---------- 2) fahrendes, drehendes Schiff ----------
{
  const r = bandLauf(250, { schritte: 900, rahmen: { v: 100, w: 0.1 } });
  zeile('Rahmen 100 m/s + 0,1 rad/s, R 250: kleinster Rumpfabstand zur Zündzeit · größter', `≥ ${SR.sicher - 10} (Drehung nicht ausgeglichen) · ≤ 270`,
    `${f1(r.minH)} · ${f1(r.maxH)} m (${r.n} Zündorte)`, r.minH >= SR.sicher - 10 && r.maxH <= 270, false);
}

// ---------- 3) eine Ladung ----------
{
  const flak = erstelleFlak({ startwert: 5, lafetten: [schrotL[0]], schiff: schiffOpt() });
  const b = { punkt: { x: schrotL[0].x, y: schrotL[0].y + 300, z: schrotL[0].z + 200 }, feuer: true };
  const ladungsSchritte = [], gruppen = new Map(); let ereignis = null, sumK = 0;
  // WARUM erst feuern, dann warten: die Flugzeit (≤ 0,8 s) ist länger als der Ladungsabstand — Ladungen überlappen
  for (let i = 0; i < 240; i++) {
    b.feuer = i < 150;
    flak.schritt(DT, [b], []);
    for (const s of flak.ereignisse.schuesse) { ladungsSchritte.push(i); sumK += s.kugeln; ereignis ??= { kugeln: s.kugeln, radius: s.radius, sorte: s.sorte }; }
    for (const d of flak.ereignisse.detonationen) gruppen.set(d.gruppe, (gruppen.get(d.gruppe) ?? 0) + 1);
  }
  const abst = ladungsSchritte.slice(1).map((v, k) => v - ladungsSchritte[k]);
  const voll = [...gruppen.values()];
  zeile('Ladung: Schuss-Ereignis sorte · kugeln · radius (ohne schrotRadius = Standard)', `9 · ${S.kugeln} · ${SR.standard}`,
    ereignis ? `${ereignis.sorte} · ${ereignis.kugeln} · ${ereignis.radius}` : '—', !!ereignis && ereignis.sorte === 9 && ereignis.kugeln === S.kugeln && ereignis.radius === SR.standard);
  const sumD = voll.reduce((a, v) => a + v, 0);
  zeile('Ladungsabstand (Schritte) · Detonationen je gruppe (≤ kugeln, Rest ohne Band) · Σ Detonationen = Σ Ereignis-kugeln', `${S.ladungAbstand} · ≤ ${S.kugeln} · gleich`,
    `${[...new Set(abst)].join('/')} · ${[...new Set(voll)].join('/')} · ${sumD}/${sumK}`, abst.length > 5 && abst.every((a) => a === S.ladungAbstand) && voll.every((v) => v <= S.kugeln) && sumD === sumK && gruppen.size === ladungsSchritte.length);
}

// ---------- 4) Bitgleichheit + Neustart ----------
/** Volllast: jeder Basis-Turm feuert Sperrfeuer 2000 m in seine Sektormitte (Streukugel 200), Schrot nach `schrot`. */
function lastBefehle(lafetten, schrot) {
  return lafetten.map((l) => {
    const g = l.gier[0], n = 0.5, sx = l.oben === false ? -1 : 1;
    const b = { zielId: null, feuer: true, toleranz: 0.05, streuKugel: 200,
      punkt: { x: l.x + sx * Math.sin(g) * Math.cos(n) * 2000, y: l.y + sx * Math.sin(n) * 2000, z: l.z + Math.cos(g) * Math.cos(n) * 2000 } };
    if (l.typ === 'schrot') { b.feuer = schrot.feuer; b.schrotRadius = schrot.R; delete b.streuKugel; b.toleranz = undefined; }
    return b;
  });
}
function lastLauf(lafetten, { schritte = 600, schrot = { feuer: false, R: 400 }, schiff = {}, messen = false, startwert = 9 } = {}) {
  const flak = erstelleFlak({ startwert, lafetten, schiff: schiffOpt(schiff) });
  const befehle = lastBefehle(lafetten, schrot);
  const sp = { geschosse: 0, splitter: 0, det: 0, schuesse: 0, treffer: 0 };
  let ms = 0;
  for (let i = 0; i < schritte; i++) {
    lafetten.forEach((l, k) => { if (l.typ === 'schrot') bahnBefehl(l, befehle[k], i, k * 1.3); });
    const a = messen ? performance.now() : 0;
    flak.schritt(DT, befehle, []);
    if (messen) ms += performance.now() - a;
    sp.geschosse = Math.max(sp.geschosse, flak.geschosse.anzahlAktiv); sp.splitter = Math.max(sp.splitter, flak.splitter.anzahlAktiv);
    sp.det = Math.max(sp.det, flak.ereignisse.detonationen.length); sp.schuesse = Math.max(sp.schuesse, flak.ereignisse.schuesse.length);
  }
  return { flak, h: flak.pruefsumme(), sp, ms: ms / schritte };
}
{
  const a = lastLauf(basis), b = lastLauf(alle), c = lastLauf(alle, { schrot: { feuer: true, R: 250 } });
  zeile('Bitgleich: Bollwerk-Volllast ohne Schrot-Turm = mit 4 Schrot-Türmen (feuer false, Bahn läuft)', 'gleich · mit Feuer anders',
    `${a.h} / ${b.h} · ${c.h}`, a.h === b.h && c.h !== a.h);
  // Neustart = frisch (mit Schrot-Feuer)
  const f = erstelleFlak({ startwert: 3, lafetten: alle, schiff: schiffOpt() }), befehle = lastBefehle(alle, { feuer: true, R: 250 });
  const lauf = () => { for (let i = 0; i < 300; i++) { alle.forEach((l, k) => { if (l.typ === 'schrot') bahnBefehl(l, befehle[k], i, k); }); f.schritt(DT, befehle, []); } return f.pruefsumme() + '/' + f.geschosse.schrot; };
  const h1 = lauf(); f.zuruecksetzen(); const h2 = lauf();
  zeile('Neustart (zuruecksetzen) = frisch, mit Schrot-Feuer · Zähler nach Neustart', 'gleich', `${h1} / ${h2}`, h1 === h2 && f.geschosse.schrot > 0);
}

// ---------- 5) Vorrat + Kosten ----------
{
  const ohne = lastLauf(basis, { schritte: 1200, messen: true });
  const mit = lastLauf(alle, { schritte: 1200, schrot: { feuer: true, R: 400 }, messen: true });
  const G = mit.flak.geschosse, Sp = mit.flak.splitter;
  zeile(`Vorrat Standard ${G.max}/${Sp.max}: Spitze Geschosse · Splitter ohne → mit Schrot (R 400, alle Türme Dauerfeuer)`, '≤ 75 % belegt',
    `${ohne.sp.geschosse} → ${mit.sp.geschosse} · ${ohne.sp.splitter} → ${mit.sp.splitter}`, mit.sp.geschosse <= 0.75 * G.max && mit.sp.splitter <= 0.75 * Sp.max);
  zeile('verworfen · ueberschrieben · Ereignis-Spitzen Detonationen/Schüsse je Schritt', `0 · 0 · ≤ ${FLAK.vorratEreignisse}`,
    `${G.verworfen} · ${Sp.ueberschrieben} · ${mit.sp.det}/${mit.sp.schuesse}`, G.verworfen === 0 && Sp.ueberschrieben === 0 && mit.sp.det <= FLAK.vorratEreignisse && mit.sp.schuesse <= FLAK.vorratEreignisse);
  zeile('Kosten ms/Schritt (Volllast, keine Ziele) ohne → mit Schrot', 'Zuwachs ≤ 0,05 ms',
    `${f1(ohne.ms, 3)} → ${f1(mit.ms, 3)}`, mit.ms - ohne.ms <= 0.05, false);
}

// ---------- 6) Wirkung ----------
/** Ziele fliegen geradlinig; Rakete: von außen auf eine zufällige Rumpfkugel bis Rumpfabstand 0 (Einschlag).
 *  Jäger: Gerade quer durch die Blase (kleinster Rumpfabstand gleichverteilt in [sicher, R]), bis sie die Blase verlassen. */
function wirkung(R, art, { anzahl = 60, abstand = 30 } = {}) {
  const flak = erstelleFlak({ startwert: 77, lafetten: schrotL, schiff: schiffOpt() });
  const befehle = leer(schrotL.length).map((b) => ({ ...b, feuer: true, schrotRadius: R, toleranz: undefined }));
  const A = art === 'rakete' ? { r: 3, v: 450, hp: 40 } : { r: 6, v: 170, hp: 100 };
  let seed = 991; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const ziele = Array.from({ length: anzahl }, (_, k) => ({ id: k + 1, aktiv: false, pos: { x: 0, y: 0, z: 0 }, vorPos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 }, r: A.r, hp: A.hp, panzer: 0, ende: 0, getroffen: false, tot: false, drin: false, schaden: 0, startI: k * abstand }));
  const start = (z) => {
    const cz = 2 * rnd() - 1, ph = 2 * Math.PI * rnd(), sz = Math.sqrt(1 - cz * cz), D = 140 + R + 200;
    const ux = sz * Math.cos(ph), uy = cz * 0.6, uz = sz * Math.sin(ph); // etwas flacher (Anflug meist aus der Ebene)
    if (art === 'rakete') {
      const k = KUGELN[Math.floor(rnd() * KUGELN.length)];
      z.pos.x = k.x + ux * D; z.pos.y = k.y + uy * D; z.pos.z = k.z + uz * D;
      const dx = k.x - z.pos.x, dy = k.y - z.pos.y, dz = k.z - z.pos.z, d = Math.hypot(dx, dy, dz);
      z.vel.x = dx / d * A.v; z.vel.y = dy / d * A.v; z.vel.z = dz / d * A.v;
    } else { // Jäger: Bahn mit kleinstem Abstand b zur Rumpfmitte-Linie, quer
      const h = SR.sicher + rnd() * (R - SR.sicher), zz = (rnd() * 2 - 1) * 100;
      const qx = Math.cos(ph), qy = Math.sin(ph) * 0.5, ql = Math.hypot(qx, qy);
      const nx = qx / ql, ny = qy / ql; // Richtung zur Bahn (quer zur Schiffsachse)
      const px = nx * (25 + h), py = ny * (25 + h); // nächster Punkt der Bahn (Rumpfradius ~25 m)
      const tx = -ny, ty = nx, tz = (rnd() - 0.5) * 0.4, tl = Math.hypot(tx, ty, tz);
      z.pos.x = px - tx / tl * (R + 150); z.pos.y = py - ty / tl * (R + 150); z.pos.z = zz - tz / tl * (R + 150);
      z.vel.x = tx / tl * A.v; z.vel.y = ty / tl * A.v; z.vel.z = tz / tl * A.v;
    }
    z.vorPos.x = z.pos.x; z.vorPos.y = z.pos.y; z.vorPos.z = z.pos.z; z.aktiv = true;
  };
  const byId = new Map(ziele.map((z) => [z.id, z]));
  const schritte = (anzahl - 1) * abstand + 60 * 6;
  for (let i = 0; i < schritte; i++) {
    for (const z of ziele) if (!z.aktiv && !z.ende && i === z.startI) start(z);
    befehle.forEach((b, k) => bahnBefehl(schrotL[k], b, i, k * 1.3));
    flak.schritt(DT, befehle, ziele);
    for (const t of flak.ereignisse.treffer) {
      const z = byId.get(t.zielId); if (!z || !z.aktiv) continue;
      z.hp -= t.schaden; z.schaden += t.schaden; z.getroffen = true;
      if (z.hp <= 0) { z.aktiv = false; z.tot = true; z.ende = i; }
    }
    for (const z of ziele) {
      if (!z.aktiv) continue;
      z.vorPos.x = z.pos.x; z.vorPos.y = z.pos.y; z.vorPos.z = z.pos.z;
      z.pos.x += z.vel.x * DT; z.pos.y += z.vel.y * DT; z.pos.z += z.vel.z * DT;
      const h = rumpfAbstand(z.pos.x, z.pos.y, z.pos.z);
      if (h <= R) z.drin = true;
      if (art === 'rakete' ? h <= 0 : z.drin && h > R + 150) { z.aktiv = false; z.ende = i; }
    }
  }
  const n = ziele.length;
  return { getroffen: ziele.filter((z) => z.getroffen).length / n, tot: ziele.filter((z) => z.tot).length / n,
    schaden: ziele.reduce((a, z) => a + z.schaden, 0) / n };
}
for (const R of [100, 250, 400]) {
  const r = wirkung(R, 'rakete', { anzahl: 80, abstand: 20 });
  zeile(`Raketen (r 3, 450 m/s, hp 40), nur Schrot R ${R}: getroffen · abgeschossen · Ø Schaden`, 'R 250: ≥ 40 % · ≥ 15 % (Bahn übers ganze Feld)',
    `${f1(100 * r.getroffen)} % · ${f1(100 * r.tot)} % · ${f1(r.schaden)} HP`, R !== 250 || (r.getroffen >= 0.4 && r.tot >= 0.15), false);
}
{
  const r = wirkung(250, 'jaeger', { anzahl: 40, abstand: 45 });
  zeile('Jäger (r 6, 170 m/s, hp 100) quer durch die Blase R 250: getroffen · abgeschossen · Ø Schaden', 'Ø 30–70 HP (nicht erdrückend)',
    `${f1(100 * r.getroffen)} % · ${f1(100 * r.tot)} % · ${f1(r.schaden)} HP`, r.schaden >= 30 && r.schaden <= 70, false);
}

const dauer = (performance.now() - t0) / 1000;
zeile('Dauer der ganzen Datei', '≤ 10 s', `${f1(dauer)} s`, dauer <= 10, false);
console.table(zeilen);
if (harte) { console.log(`schrot.mjs: ${harte} FEHLER`); process.exit(1); }
console.log('schrot.mjs: alles ok');
