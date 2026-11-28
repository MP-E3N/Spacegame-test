// ZWECK: Prüfungen ohne Browser für die Treffer-Effekte der Brücke (Runde 25, `node tests/effekte.mjs`) gegen die
//        Schnittstelle E' (Protokoll R25): Form, Draw-Calls (≤ 3, ohne Treffer 0), Vorrat hält, keine neuen Objekte in
//        aktualisiere, Funken nie unter dem Boden und nach ihrer Lebensdauer weg, Rauch steigt/wächst/bleibt unter der
//        Decke und ist 6 s nach dem Treffer weg, Stärke 0 → nichts, Stärke 1 → mehr als 0,3, HDR-Grenzen, Lichter unverändert.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import * as THREE from 'three';
import { erstelleBrueckenEffekte, MAX_FUNKEN, MAX_RAUCH, STAERKE } from '../src/grafik/bruecke/effekte.js';

const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};

/** Fester Zufall (LCG) → reproduzierbar. */
const zufall = (saat) => () => ((saat = (Math.imul(saat, 1664525) + 1013904223) >>> 0) / 4294967296);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Testraum wie die Brücke: Rohre unter der Decke (Normale nach unten), Pultkanten (zum Raum), Verteiler an der Wand. */
function testRaum() {
  const szene = new THREE.Scene();
  const himmel = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
  const licht = new THREE.PointLight(0xffffff, 16, 0, 2); licht.position.set(0, 3.35, 0);
  const licht2 = new THREE.PointLight(0xffb080, 16, 0, 2); licht2.position.set(3, 3.3, 2);
  szene.add(himmel, licht, licht2);
  szene.updateMatrixWorld(true);
  const funken = [
    { pos: V(-2, 3.4, 1), normal: V(0, -1, 0) }, { pos: V(2, 3.4, -1), normal: V(0, -1, 0) },
    { pos: V(0, 3.45, 3), normal: V(0, -1, 0) }, { pos: V(-1.2, 1.05, 2.4), normal: V(0, 0.5, -1).normalize() },
    { pos: V(1.4, 1.05, 2.2), normal: V(-0.4, 0.5, -1).normalize() }, { pos: V(5.5, 1.6, 0), normal: V(-1, 0, 0) },
    { pos: V(-5.5, 2.0, -2), normal: V(1, 0, 0) }, { pos: V(0, 3.3, -3), normal: V(0, -1, 0) },
  ];
  const rauch = [{ pos: V(-1.5, 3.3, 0) }, { pos: V(2, 3.25, 1.5) }, { pos: V(5.6, 2.4, -1), normal: V(-1, 0, 0) }, { pos: V(0, 0.2, 3) }];
  return { szene, funken, rauch };
}

const DT = 1 / 60;
const kamera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 100);
kamera.position.set(0, 1.7, -2);
const zaehleObjekte = (s) => { let n = 0; s.traverse(() => n++); return n; };

/** Führt n Schritte aus; meldet Höchstwerte und Verstöße. */
function laufe(E, n, mess = {}) {
  for (let i = 0; i < n; i++) {
    E.aktualisiere(DT, kamera);
    const f = E.netze.funken.geometry, r = E.netze.rauch.geometry;
    const nf = f.instanceCount, nr = r.instanceCount;
    mess.maxFunken = Math.max(mess.maxFunken ?? 0, nf);
    mess.maxRauch = Math.max(mess.maxRauch ?? 0, nr);
    const K = f.attributes.aKopf.array, S = f.attributes.aSchweif.array, C = f.attributes.aFarbe.array;
    for (let j = 0; j < nf; j++) {
      mess.minY = Math.min(mess.minY ?? 99, K[j * 3 + 1], S[j * 3 + 1]);
      mess.maxHdr = Math.max(mess.maxHdr ?? 0, C[j * 3], C[j * 3 + 1], C[j * 3 + 2]);
    }
    const P = r.attributes.aPos.array, RA = r.attributes.aRadius.array, L = r.attributes.aLicht.array;
    for (let j = 0; j < nr; j++) {
      mess.rauchOben = Math.max(mess.rauchOben ?? 0, P[j * 3 + 1] + 0.45 * RA[j] - 1e-5);
      mess.rauchLicht = Math.max(mess.rauchLicht ?? 0, L[j * 3], L[j * 3 + 1], L[j * 3 + 2]);
    }
    const sichtbar = (E.netze.funken.visible ? 1 : 0) + (E.netze.rauch.visible ? 1 : 0);
    mess.maxDraw = Math.max(mess.maxDraw ?? 0, sichtbar);
    if (E.zaehler.funken !== nf || E.zaehler.rauch !== nr) mess.zaehlerFalsch = true;
  }
  return mess;
}
const mittelY = (E) => {
  const g = E.netze.rauch.geometry, P = g.attributes.aPos.array; let s = 0;
  for (let j = 0; j < g.instanceCount; j++) s += P[j * 3 + 1];
  return g.instanceCount ? s / g.instanceCount : NaN;
};
const mittelR = (E) => {
  const g = E.netze.rauch.geometry, A = g.attributes.aRadius.array; let s = 0;
  for (let j = 0; j < g.instanceCount; j++) s += A[j];
  return g.instanceCount ? s / g.instanceCount : NaN;
};

// ---------------- 1) Form + Leerlauf ----------------
{
  const R = testRaum();
  const vorher = zaehleObjekte(R.szene);
  const E = erstelleBrueckenEffekte({ ...R, zufall: zufall(1) });
  const fehler = [];
  for (const k of ['treffer', 'aktualisiere']) if (typeof E[k] !== 'function') fehler.push(k + ' fehlt');
  if (!E.zaehler || !('funken' in E.zaehler) || !('rauch' in E.zaehler)) fehler.push('zaehler unvollständig');
  zeile('Rückgabe nach Protokoll E\'', 'vollständig', fehler.length ? fehler.join('; ') : 'ok', !fehler.length);
  let netze = 0; R.szene.traverse((o) => { if (o.isMesh || o.isPoints) netze++; });
  zeile('Netze (= Draw-Calls bei vollem Betrieb)', '≤ 3', netze, netze <= 3);
  zeile('Neue Objekte in der Szene durch die Effekte', '= Netze', zaehleObjekte(R.szene) - vorher, zaehleObjekte(R.szene) - vorher === netze);
  const m = laufe(E, 120);
  zeile('Ohne Treffer: sichtbare Netze (Draw-Calls)', '0', m.maxDraw, m.maxDraw === 0);
  E.treffer(0); E.treffer(-1); E.treffer(NaN);
  const m0 = laufe(E, 120);
  zeile('Stärke 0 / −1 / NaN → Funken, Rauch', '0, 0', `${m0.maxFunken}, ${m0.maxRauch}`, m0.maxFunken === 0 && m0.maxRauch === 0);
}

// ---------------- 2) Stärke-Skala ----------------
const skala = {};
for (const s of [0.2, 0.3, 0.5, 1]) {
  const R = testRaum();
  const E = erstelleBrueckenEffekte({ ...R, zufall: zufall(7) });
  E.treffer(s);
  skala[s] = laufe(E, 7 * 60);
}
zeile('Stärke 1 mehr Funken als 0,3 (Höchstzahl)', '>', `${skala[1].maxFunken} > ${skala[0.3].maxFunken}`, skala[1].maxFunken > skala[0.3].maxFunken);
zeile('Stärke 0,3 → kein Rauch (Schwelle ' + STAERKE.rauchAb + ')', '0', skala[0.3].maxRauch, skala[0.3].maxRauch === 0);
zeile('Stärke 1 mehr Rauch als 0,5', '>', `${skala[1].maxRauch} > ${skala[0.5].maxRauch}`, skala[1].maxRauch > skala[0.5].maxRauch);
zeile('Skala Funken (Höchstzahl) 0,2 / 0,5 / 1', 'steigend', `${skala[0.2].maxFunken} / ${skala[0.5].maxFunken} / ${skala[1].maxFunken}`,
  skala[0.2].maxFunken < skala[0.5].maxFunken && skala[0.5].maxFunken < skala[1].maxFunken);
const alle = Object.values(skala);
const minY = Math.min(...alle.map((m) => m.minY ?? 99));
zeile('Funken (Kopf + Schweif) nie unter dem Boden', 'y ≥ 0', minY.toFixed(4), minY >= 0);
const maxHdr = Math.max(...alle.map((m) => m.maxHdr ?? 0));
zeile('Funken HDR (linear, Spitze)', '≤ 4', maxHdr.toFixed(2), maxHdr <= 4);
const rauchLicht = Math.max(...alle.map((m) => m.rauchLicht ?? 0));
zeile('Rauch Licht je Teilchen (linear; × Wrap 1,25 < Bloom 1,1)', '≤ 0,6', rauchLicht.toFixed(3), rauchLicht <= 0.6 + 1e-6 && rauchLicht > 0);
const rauchOben = Math.max(...alle.map((m) => m.rauchOben ?? 0));
zeile('Rauch unter der Decke (y + 0,45·r)', '≤ 3,7', rauchOben.toFixed(3), rauchOben <= 3.7 + 1e-4);
zeile('zaehler = instanceCount in jedem Schritt', 'ja', alle.some((m) => m.zaehlerFalsch) ? 'nein' : 'ja', !alle.some((m) => m.zaehlerFalsch));

// ---------------- 3) Zeitverlauf: Funken kurz, Rauch steigt, wächst, ist nach 6 s weg ----------------
{
  const R = testRaum();
  const E = erstelleBrueckenEffekte({ ...R, zufall: zufall(3) });
  E.treffer(1);
  laufe(E, 12); const y1 = mittelY(E), r1 = mittelR(E);
  laufe(E, 108); const y2 = mittelY(E), r2 = mittelR(E);
  zeile('Rauch steigt (mittl. y 0,2 s → 2 s)', 'steigt', `${y1.toFixed(2)} → ${y2.toFixed(2)} m`, y2 > y1);
  zeile('Rauch wächst (mittl. Radius 0,2 s → 2 s)', 'wächst', `${r1.toFixed(2)} → ${r2.toFixed(2)} m`, r2 > r1);
  // Funken: Nachsprühen ≤ 0,4 s + Leben ≤ 1,2 s → nach 1,7 s alle aus
  const R2 = testRaum();
  const E2 = erstelleBrueckenEffekte({ ...R2, zufall: zufall(5) });
  E2.treffer(1); laufe(E2, Math.round(1.7 * 60));
  zeile('Funken nach 1,7 s erloschen', '0', E2.zaehler.funken, E2.zaehler.funken === 0);
  laufe(E2, Math.round(1.3 * 60));
  zeile('Rauch nach 3 s noch da', '> 0', E2.zaehler.rauch, E2.zaehler.rauch > 0);
  laufe(E2, Math.round(3.05 * 60));
  zeile('Rauch 6,05 s nach dem Treffer weg', '0', E2.zaehler.rauch, E2.zaehler.rauch === 0);
  zeile('Danach Netze unsichtbar (0 Draw-Calls)', '0', (E2.netze.funken.visible ? 1 : 0) + (E2.netze.rauch.visible ? 1 : 0),
    !E2.netze.funken.visible && !E2.netze.rauch.visible);
}

// ---------------- 4) Vorrat hält, keine neuen Objekte, Lichter fest ----------------
{
  const R = testRaum();
  const E = erstelleBrueckenEffekte({ ...R, zufall: zufall(11) });
  const objekte = zaehleObjekte(R.szene);
  const lichter = []; R.szene.traverse((o) => o.isLight && lichter.push(o.type));
  const arrays = Object.values(E.netze.funken.geometry.attributes).concat(Object.values(E.netze.rauch.geometry.attributes)).map((a) => a.array);
  // Dauerfeuer: alle 0,1 s ein voller Treffer, 600 Schritte (10 s)
  let maxF = 0, maxR = 0;
  const heap0 = process.memoryUsage().heapUsed;
  for (let i = 0; i < 600; i++) {
    if (i % 6 === 0) E.treffer(1);
    E.aktualisiere(DT, kamera);
    maxF = Math.max(maxF, E.zaehler.funken); maxR = Math.max(maxR, E.zaehler.rauch);
  }
  const heap1 = process.memoryUsage().heapUsed;
  zeile('Dauerfeuer (100 Treffer à 1): Funken', `≤ ${MAX_FUNKEN}`, maxF, maxF <= MAX_FUNKEN && maxF > MAX_FUNKEN * 0.8);
  zeile('Dauerfeuer: Rauch', `≤ ${MAX_RAUCH}`, maxR, maxR <= MAX_RAUCH && maxR > MAX_RAUCH * 0.8);
  zeile('Szene-Objekte vor/nach 600 Schritten', 'gleich', `${objekte} → ${zaehleObjekte(R.szene)}`, objekte === zaehleObjekte(R.szene));
  const arrays2 = Object.values(E.netze.funken.geometry.attributes).concat(Object.values(E.netze.rauch.geometry.attributes)).map((a) => a.array);
  const gleich = arrays.length === arrays2.length && arrays.every((a, i) => a === arrays2[i]);
  zeile('Puffer-Arrays dieselben (kein Neuanlegen)', 'ja', gleich ? 'ja' : 'nein', gleich);
  const l2 = []; R.szene.traverse((o) => o.isLight && l2.push(o.type));
  zeile('Lichter (Anzahl/Typen) unverändert', lichter.join('+'), l2.join('+'), l2.join('+') === lichter.join('+'));
  // Grobe Speicherprobe (nur Hinweis — der GC arbeitet unvorhersehbar)
  const kb = Math.round((heap1 - heap0) / 1024);
  zeile('Heap-Zuwachs über 600 Schritte (Hinweis)', '< 2048 KB', kb + ' KB', kb < 2048, false);
  // Großes dt (Tab-Wechsel) → nichts unter dem Boden
  E.treffer(1); E.aktualisiere(5, kamera);
  const m = laufe(E, 1);
  zeile('dt = 5 s (gedeckelt): Funken nie unter dem Boden', 'y ≥ 0', (m.minY ?? 0).toFixed(4), (m.minY ?? 0) >= 0);
}

// ---------------- 5) Wände (optionale grenze) ----------------
{
  const R = testRaum();
  const grenze = { minX: -5.7, maxX: 5.7, minZ: -4.7, maxZ: 4.7, decke: 3.7 };
  const E = erstelleBrueckenEffekte({ ...R, grenze, zufall: zufall(13) });
  let raus = 0;
  for (let i = 0; i < 300; i++) {
    if (i % 30 === 0) E.treffer(1);
    E.aktualisiere(DT, kamera);
    const g = E.netze.funken.geometry, K = g.attributes.aKopf.array;
    for (let j = 0; j < g.instanceCount; j++) {
      const x = K[j * 3], z = K[j * 3 + 2];
      if (x < grenze.minX - 1e-4 || x > grenze.maxX + 1e-4 || z < grenze.minZ - 1e-4 || z > grenze.maxZ + 1e-4) raus++;
    }
  }
  zeile('Mit grenze: Funken außerhalb der Wände', '0', raus, raus === 0);
  // Gegenprobe: ohne Funken-/Rauch-Anker darf nichts passieren und nichts abstürzen
  const L = erstelleBrueckenEffekte({ szene: new THREE.Scene(), funken: [], rauch: [] });
  L.treffer(1); L.aktualisiere(DT, kamera);
  zeile('Gegenprobe: keine Anker → nichts, kein Absturz', '0, 0', `${L.zaehler.funken}, ${L.zaehler.rauch}`, L.zaehler.funken === 0 && L.zaehler.rauch === 0);
}

// ---------------- 6) Optionen (R27): funken / rauch / anker ----------------
{
  /** Nach 1 Schritt: an welchen Ankern liegen Teilchen (Funken ≤ 0,2 m, Rauch ≤ 0,3 m)? */
  const orte = (E, R) => {
    E.aktualisiere(DT, kamera);
    const f = E.netze.funken.geometry, r = E.netze.rauch.geometry, fa = new Set(), ra = new Set();
    for (let j = 0; j < f.instanceCount; j++) { const p = V(...f.attributes.aKopf.array.slice(j * 3, j * 3 + 3)); R.funken.forEach((a, i) => { if (a.pos.distanceTo(p) <= 0.2) fa.add(i); }); }
    for (let j = 0; j < r.instanceCount; j++) { const p = V(...r.attributes.aPos.array.slice(j * 3, j * 3 + 3)); R.rauch.forEach((a, i) => { if (a.pos.distanceTo(p) <= 0.3) ra.add(i); }); }
    return { fa, ra, nf: f.instanceCount, nr: r.instanceCount };
  };
  // ohne Optionen = {} = wie R25 (gleiche Saat → gleiche Puffer)
  const R1 = testRaum(), R2 = testRaum();
  const E1 = erstelleBrueckenEffekte({ ...R1, zufall: zufall(21) }), E2 = erstelleBrueckenEffekte({ ...R2, zufall: zufall(21) });
  E1.treffer(1); E2.treffer(1, {});
  laufe(E1, 60); laufe(E2, 60);
  const gleich = E1.zaehler.funken === E2.zaehler.funken && E1.zaehler.rauch === E2.zaehler.rauch
    && E1.netze.funken.geometry.attributes.aKopf.array.every((v, i) => v === E2.netze.funken.geometry.attributes.aKopf.array[i]);
  zeile('treffer(1) = treffer(1, {}) (gleiche Saat, 1 s)', 'gleich', gleich ? `gleich (${E1.zaehler.funken} Funken / ${E1.zaehler.rauch} Rauch)` : 'VERSCHIEDEN', gleich);
  const RV = testRaum(), EV = erstelleBrueckenEffekte({ ...RV, zufall: zufall(22) });
  EV.treffer(1); const voll = orte(EV, RV); // Bezug: 4 Funken-Orte, 2 Rauch-Orte
  const RA = testRaum(), EA = erstelleBrueckenEffekte({ ...RA, zufall: zufall(22) });
  EA.treffer(1, { anker: 1 }); const eins = orte(EA, RA);
  const fi = [...eins.fa][0], naechster = RA.rauch.reduce((b, a, i) => (a.pos.distanceTo(RA.funken[fi]?.pos ?? V(0, 0, 0)) < RA.rauch[b].pos.distanceTo(RA.funken[fi]?.pos ?? V(0, 0, 0)) ? i : b), 0);
  zeile('treffer(1, { anker: 1 }): eine Stelle (Rauch am nächsten Anker)', 'Funken 1 Ort · Rauch 1 Ort = nächster', `ohne: ${voll.fa.size}/${voll.ra.size} Orte · anker 1: ${eins.fa.size}/${eins.ra.size} Orte, Rauch-Anker ${[...eins.ra][0]} (nächster ${naechster})`,
    voll.fa.size >= 3 && eins.fa.size === 1 && eins.ra.size === 1 && [...eins.ra][0] === naechster);
  const RB = testRaum(), EB = erstelleBrueckenEffekte({ ...RB, zufall: zufall(23) });
  EB.treffer(1, { anker: 2 }); const zwei = orte(EB, RB);
  zeile('treffer(1, { anker: 2 })', '≤ 2 Orte je Art', `${zwei.fa.size}/${zwei.ra.size}`, zwei.fa.size <= 2 && zwei.fa.size >= 1 && zwei.ra.size <= 2);
  const RC = testRaum(), EC = erstelleBrueckenEffekte({ ...RC, zufall: zufall(24) });
  EC.treffer(1, { funken: false }); const ohneF = orte(EC, RC);
  const RD = testRaum(), ED = erstelleBrueckenEffekte({ ...RD, zufall: zufall(25) });
  ED.treffer(1, { rauch: false }); const ohneR = orte(ED, RD);
  const RE = testRaum(), EE = erstelleBrueckenEffekte({ ...RE, zufall: zufall(26) });
  EE.treffer(1, { anker: 0 }); const null0 = orte(EE, RE);
  zeile('funken: false · rauch: false · anker: 0', '0 F/Rauch da · Funken/0 R · 0/0', `${ohneF.nf}/${ohneF.nr} · ${ohneR.nf}/${ohneR.nr} · ${null0.nf}/${null0.nr}`,
    ohneF.nf === 0 && ohneF.nr > 0 && ohneR.nf > 0 && ohneR.nr === 0 && null0.nf === 0 && null0.nr === 0);
}

// ---------------- Ausgabe ----------------
const b = [Math.max(...zeilen.map((z) => z.groesse.length)), Math.max(...zeilen.map((z) => z.ziel.length)), Math.max(...zeilen.map((z) => z.wert.length))];
console.log('tests/effekte.mjs — Treffer-Effekte der Brücke (Funken + Rauch)');
for (const z of zeilen) console.log(`${z.groesse.padEnd(b[0])} | ${z.ziel.padEnd(b[1])} | ${z.wert.padEnd(b[2])} | ${z.ok}`);
console.log(`Skala (Höchstzahl gleichzeitig): ` + [0.2, 0.3, 0.5, 1].map((s) => `${s}: ${skala[s].maxFunken} Funken / ${skala[s].maxRauch} Rauch`).join(' · '));
if (harte) { console.log(`${harte} FEHLER`); process.exit(1); }
console.log('alles ok');
