// ZWECK: Prüfungen ohne Browser für die Wegpunkt-Route des Kapitäns (R24, src/sim/route.js + zentrale.js;
//        `node tests/route.mjs`). Messflüge mit dem echten Flugmodell (erstelleSchiffSim) und derselben Mischung wie
//        sim/gefecht.js (Ruder × drehFaktor, Hebel ≤ hebelMax):
//   1) Einzelpunkt 1500 m geradeaus → Ankunft, Überschießen < 60 m, kein Kreisen (Bollwerk + Ambos); Dämpfer aus → ein
//   2) Punkt 1200 m seitlich / hinter dem Schiff (Start mit Halber Fahrt) → Ankunft ohne Kreisen, Zeit begrenzt
//   3) drei Punkte mit 90°-Ecken → alle in Reihenfolge, Drossel an den Ecken (< 1), Ansagen
//   4) Punkt 400 m höher (flach und steil) → erreicht
//   5) Endausrichtung 90° → Bug ±5°, Fahrt < 2 m/s, Phase halten
//   6) Vorhersage = echter Flug (Endpunkt < 30 m, auch Vorschlag + Schaden) · Kosten ≤ 4 ms (R46, vorher 3) · ändert nichts
//   7) Gleichlauf: zwei Zentralen, gleiche Befehlsfolge → gleiche Prüfsumme (auch nach zuruecksetzen)
//   8) Schema: falsche Punkte werden abgewiesen, gültige kopiert · Befehlslogik (Halbe, Kurs aus, folgen)
//   9) Echtes Gefecht (sim/gefecht.js): Route über zentrale.befehl → Schiff kommt an
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { Vector3, Quaternion } from 'three';
import { erstelleZentrale } from '../src/sim/zentrale.js';
import { erstelleVorhersage, ROUTE } from '../src/sim/route.js';
import { pruefeBefehl, ROUTE_MAX, KOORD_MAX, VORHER_MAX } from '../src/netz/stationsbefehle.js';
import { erstelleSchiffSim } from '../src/sim/schiff.js';
import { WERTE } from '../src/sim/werte.js';
import { SCHIFFSDATEN } from '../src/sim/schiffe/index.js';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { performance } from 'node:perf_hooks';

const START = performance.now(), DT = 1 / 60, GRAD = Math.PI / 180;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok) => { if (!ok) harte++; zeilen.push({ groesse, ziel: String(ziel), wert: String(wert), ok: ok ? 'ok' : 'FEHLER' }); };
const info = (t) => zeilen.push({ groesse: '  ' + t, ziel: '', wert: '', ok: '' });
const P = (x, y, z, ausrichtung = null) => ({ x, y, z, ausrichtung });
const peilungVon = (v) => { const w = Math.atan2(-v.x, v.z); return w < 0 ? w + 2 * Math.PI : w; };
const winkelDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * Messflug: Zentrale + echtes Schiff, Mischung wie sim/gefecht.js. start = { v (m/s vorwärts), hebel, yaw (rad) }.
 * → Kennzahlen; spur = Position alle 0,5 s (für den Vergleich mit der Vorhersage).
 */
function flug(typ, punkte, { start = {}, dauer = 180, schaden = null, vorBefehle = [], beiStart = null } = {}) {
  const sim = erstelleSchiffSim(WERTE[typ]);
  if (start.yaw) sim.z.rot.setFromAxisAngle(new Vector3(0, 1, 0), start.yaw);
  if (start.v) { sim.z.vel.set(0, 0, start.v).applyQuaternion(sim.z.rot); sim.z.hebel = start.hebel ?? start.v / WERTE[typ].vMax; }
  if (start.daempfer === false) sim.z.daempfer = false;
  const zt = erstelleZentrale({ kugeln: SCHIFFSDATEN[typ].kugeln });
  const lage = { schiffZ: sim.z, treffer: [], tuerme: [], ziele: [], werte: sim.werte };
  for (const b of vorBefehle) zt.befehl(b);
  if (schaden) for (let i = 0; i < schaden.n; i++) { lage.treffer = [{ pos: new Vector3(0, 0, schaden.lz).applyQuaternion(sim.z.rot).add(sim.z.pos), schaden: 15 }]; zt.schritt(DT, lage); }
  lage.treffer = [];
  zt.schritt(DT, lage); // Lage einmal gesehen (Vorhersage ab hier)
  beiStart?.(zt, sim);
  zt.befehl({ station: 'kapitaen', art: 'route', punkte });
  const bf = {};
  const R = zt.zustand.route;
  const erreicht = [], minAbst = punkte.map(() => Infinity), drosselMin = punkte.map(() => 1);
  let t = 0, ankunft = -1, halten = -1, drehung = 0, letztePeil = peilungVon(new Vector3(0, 0, 1).applyQuaternion(sim.z.rot));
  let ueber = 0, maxV = 0;
  const spur = [];
  const letzter = punkte[punkte.length - 1];
  for (let i = 0; i < dauer * 60; i++) {
    const w = zt.schritt(DT, lage);
    if (i === 0) spur.push(sim.z.pos.clone());
    if (R.gemeldet >= 0 && erreicht[erreicht.length - 1] !== R.gemeldet) erreicht.push(R.gemeldet);
    if (R.phase === 'fahrt') drosselMin[R.ziel] = Math.min(drosselMin[R.ziel], R.drossel);
    // Mischung wie sim/gefecht.js
    for (const k of Object.keys(bf)) delete bf[k];
    if (w.steuer?.lenkt) { bf.gieren = w.steuer.gieren; bf.nicken = w.steuer.nicken; bf.rollen = w.steuer.rollen; }
    if (w.steuer?.faehrt) { bf.hebel = w.steuer.hebel; if (w.steuer.stopp) bf.stopp = true; }
    if (w.steuer?.daempfer && !sim.z.daempfer) bf.daempferUmschalten = true; // Wunsch an gefecht.js (Bericht R24)
    if (w.drehFaktor < 1) { bf.gieren = (bf.gieren ?? 0) * w.drehFaktor; bf.nicken = (bf.nicken ?? 0) * w.drehFaktor; bf.rollen = (bf.rollen ?? 0) * w.drehFaktor; }
    if (sim.z.hebel > w.hebelMax) sim.z.hebel = w.hebelMax;
    sim.schritt(DT, bf); t += DT;
    if ((i + 1) % 30 === 0 && halten < 0) spur.push(sim.z.pos.clone());
    punkte.forEach((p, k) => { minAbst[k] = Math.min(minAbst[k], sim.z.pos.distanceTo(new Vector3(p.x, p.y, p.z))); });
    const bug = new Vector3(0, 0, 1).applyQuaternion(sim.z.rot);
    const pe = peilungVon(bug); drehung += winkelDiff(pe, letztePeil); letztePeil = pe;
    maxV = Math.max(maxV, sim.z.vel.length());
    if (ankunft < 0 && (R.phase === 'ausrichten' || R.phase === 'halten')) ankunft = t;
    if (halten < 0 && R.phase === 'halten') { halten = t; spur.push(sim.z.pos.clone()); }
    // Überschießen: wie weit das Schiff über den letzten Punkt hinaus kommt (entlang der Anflugrichtung des letzten Schenkels)
    const vor = punkte.length > 1 ? punkte[punkte.length - 2] : { x: 0, y: 0, z: 0 };
    const ax = letzter.x - vor.x, ay = letzter.y - vor.y, az = letzter.z - vor.z, al = Math.hypot(ax, ay, az) || 1;
    if (R.ziel === punkte.length - 1) ueber = Math.max(ueber, ((sim.z.pos.x - letzter.x) * ax + (sim.z.pos.y - letzter.y) * ay + (sim.z.pos.z - letzter.z) * az) / al);
    if (halten >= 0 && t > halten + 3) break;
  }
  const bug = new Vector3(0, 0, 1).applyQuaternion(sim.z.rot);
  return { zt, sim, t, ankunft, halten, erreicht, minAbst, drosselMin, drehung: drehung / GRAD, ueber, maxV, spur,
    endAbst: sim.z.pos.distanceTo(new Vector3(letzter.x, letzter.y, letzter.z)), v: sim.z.vel.length(), peil: peilungVon(bug),
    nick: Math.asin(Math.max(-1, Math.min(1, bug.y))) / GRAD, ansagen: zt.ansagen(16).map((a) => a.text).reverse() };
}

// ---------------- 1) Einzelpunkt geradeaus ----------------
for (const typ of ['bollwerk', 'ambos']) {
  const r = flug(typ, [P(0, 0, 1500)]);
  zeile(`(1) ${typ}: Punkt 1500 m voraus → Ankunft, Überschießen, kein Kreisen`, '< 60 m, Drehung < 30°',
    `Ankunft ${r.ankunft.toFixed(1)} s, halten ${r.halten.toFixed(1)} s, über ${r.ueber.toFixed(1)} m, Ende ${r.endAbst.toFixed(1)} m, Drehung ${r.drehung.toFixed(1)}°, vMax ${r.maxV.toFixed(1)}`,
    r.halten > 0 && r.ueber < 60 && r.drehung < 30 && r.endAbst < ROUTE.fangEnde + 5);
}
{
  // Dämpfer beim Start aus (Spieler hat ihn abgeschaltet): die Route verlangt ihn (steuer.daempfer), sonst käme das Schiff
  // nie zum Stehen (Messung R24 ohne: 330 m daneben, 53 m/s)
  const r = flug('bollwerk', [P(600, 0, 1500)], { start: { v: 30, daempfer: false } });
  zeile('(1) Dämpfer beim Start aus → Route schaltet ihn ein, Ankunft', 'Dämpfer an · halten · < 30 m', `Dämpfer ${r.sim.z.daempfer ? 'an' : 'aus'} · halten ${r.halten.toFixed(1)} s · Ende ${r.endAbst.toFixed(1)} m`,
    r.sim.z.daempfer && r.halten > 0 && r.endAbst < 30);
}


// ---------------- 2) Punkt seitlich / hinter dem Schiff ----------------
{
  const faelle = [['seitlich', P(-1200, 0, 0)], ['hinten', P(0, 0, -1200)], ['hinten-links', P(850, 0, -850)]];
  for (const typ of ['bollwerk', 'ambos']) for (const [name, p] of faelle) {
    const r = flug(typ, [p], { start: { v: 39.6, hebel: 0.66 } });
    // kein Kreisen: Gesamtdrehung des Bugs < 360° (eine Wende sind höchstens 180° + Ausgleich)
    zeile(`(2) ${typ}: Punkt 1200 m ${name}, Start Halbe → Ankunft ohne Kreisen`, '< 150 s, Drehung < 300°',
      `Ankunft ${r.ankunft.toFixed(1)} s, Drehung ${r.drehung.toFixed(0)}°, über ${r.ueber.toFixed(1)} m, Ende ${r.endAbst.toFixed(1)} m`,
      r.ankunft > 0 && r.ankunft < 150 && r.drehung < 300 && r.halten > 0);
  }
}

// ---------------- 3) drei Punkte mit 90°-Ecken ----------------
for (const typ of ['bollwerk', 'ambos']) {
  const pk = [P(0, 0, 1000), P(-1000, 0, 1000), P(-1000, 0, 0)];
  const r = flug(typ, pk, { dauer: 240 });
  const reihenfolge = r.erreicht.join(',');
  const ansagen = r.ansagen.filter((a) => /Wegpunkt|Ziel erreicht/.test(a)).join(' | ');
  zeile(`(3) ${typ}: 3 Punkte, 90°-Ecken → Reihenfolge, Drossel an den Ecken`, 'erreicht 0,1 · drossel < 1 · halten',
    `erreicht ${reihenfolge}, min. Abstand ${r.minAbst.map((d) => d.toFixed(0)).join('/')} m, drossel ${r.drosselMin.map((d) => d.toFixed(2)).join('/')}, halten ${r.halten.toFixed(1)} s, über ${r.ueber.toFixed(1)} m`,
    reihenfolge === '0,1' && r.drosselMin[0] < 1 && r.drosselMin[1] < 1 && r.halten > 0 && r.minAbst[0] < 150 && r.minAbst[1] < 150);
  if (typ === 'bollwerk') info('Ansagen: ' + ansagen);
  if (typ === 'bollwerk') zeile('(3) Ansagen „Wegpunkt 1/2 erreicht“, „Ziel erreicht — halte Position“', 'Bestätigung + 3 in Reihenfolge', ansagen,
    ansagen === 'Route übernommen: 3 Wegpunkte | Wegpunkt 1 erreicht | Wegpunkt 2 erreicht | Ziel erreicht — halte Position');
}

// ---------------- 4) Höhe ----------------
for (const [name, p] of [['flach (1000 voraus, 400 hoch)', P(0, 400, 1000)], ['steil (150 voraus, 400 hoch)', P(0, 400, 150)], ['tief (600 links, 400 runter)', P(600, -400, 300)]]) {
  const r = flug('bollwerk', [p], { dauer: 200 });
  zeile(`(4) Höhe ${name} → erreicht, Nase am Ende waagerecht`, 'halten, Nick ±3°',
    `Ankunft ${r.ankunft.toFixed(1)} s, Ende ${r.endAbst.toFixed(1)} m, Nick ${r.nick.toFixed(1)}°, Drehung ${r.drehung.toFixed(0)}°`,
    r.halten > 0 && Math.abs(r.nick) < 3 && r.endAbst < ROUTE.fangEnde + 5);
}

// ---------------- 5) Endausrichtung ----------------
for (const typ of ['bollwerk', 'ambos']) {
  const r = flug(typ, [P(0, 0, 1500, 90 * GRAD)]);
  const fehler = winkelDiff(r.peil, 90 * GRAD) / GRAD;
  zeile(`(5) ${typ}: Endausrichtung 90° → Bug, Fahrt, Phase`, '±5°, < 2 m/s, halten',
    `Bug ${(r.peil / GRAD).toFixed(1)}° (Fehler ${fehler.toFixed(2)}°), v ${r.v.toFixed(2)} m/s, ${r.zt.zustand.route.phase}, halten nach ${r.halten.toFixed(1)} s`,
    fehler < 5 && r.v < 2 && r.zt.zustand.route.phase === 'halten');
}

// ---------------- 6) Vorhersage ----------------
{
  const vergleich = (name, typ, punkte, opt = {}) => {
    let vh = null, ms = 0, sumVorher = 0, sumNachher = 0, ansVorher = 0, ansNachher = 0;
    const r = flug(typ, punkte, { ...opt, beiStart: (zt) => {
      // Vorschlag (Geist): Route noch NICHT gesetzt — die Vorhersage rechnet mit punkte
      sumVorher = zt.pruefsumme(); ansVorher = zt.zustand.ansagen.anzahl;
      vh = erstelleVorhersage();
      const a = performance.now(); zt.vorhersage(vh, punkte); ms = performance.now() - a;
      sumNachher = zt.pruefsumme(); ansNachher = zt.zustand.ansagen.anzahl;
    } });
    const n = Math.min(vh.n, r.spur.length);
    let maxAbw = 0;
    for (let i = 0; i < n; i++) maxAbw = Math.max(maxAbw, Math.hypot(vh.pos[3 * i] - r.spur[i].x, vh.pos[3 * i + 1] - r.spur[i].y, vh.pos[3 * i + 2] - r.spur[i].z));
    const e = r.spur[r.spur.length - 1], ve = vh.n - 1;
    const endAbw = Math.hypot(vh.pos[3 * ve] - e.x, vh.pos[3 * ve + 1] - e.y, vh.pos[3 * ve + 2] - e.z);
    const gelb = Array.from(vh.art.subarray(0, vh.n)).filter((a) => a === 1).length;
    zeile(`(6) Vorhersage ${name} = echter Flug`, 'Endpunkt < 30 m, unverändert',
      `Ende ${endAbw.toFixed(3)} m, größte Abw. ${maxAbw.toFixed(3)} m, n ${vh.n}/${r.spur.length}, gelb ${gelb}, ankunft ${Array.from(vh.ankunft.subarray(0, punkte.length)).map((x) => x.toFixed(1)).join('/')} s (echt ${r.ankunft.toFixed(1)}), ${ms.toFixed(2)} ms`,
      endAbw < 30 && sumVorher === sumNachher && ansVorher === ansNachher);
    return { vh, r, ms };
  };
  vergleich('Einzelpunkt (Bollwerk)', 'bollwerk', [P(0, 0, 1500, 90 * GRAD)]);
  vergleich('3 Ecken (Ambos)', 'ambos', [P(0, 0, 1000), P(-1000, 0, 1000), P(-1000, 0, 0)], { dauer: 240 });
  vergleich('hinten + Heckschaden (Bollwerk)', 'bollwerk', [P(0, 200, -1200)], { start: { v: 39.6, hebel: 0.66 }, schaden: { n: 20, lz: -60 } });
  vergleich('Antriebsschaden (Bollwerk)', 'bollwerk', [P(500, 0, 1500)], { schaden: { n: 20, lz: -115 } });

  // Laufende Route: Vorhersage ohne punkte ab dem aktuellen ziel, mitten im Flug
  {
    const sim = erstelleSchiffSim(WERTE.bollwerk), zt = erstelleZentrale({ kugeln: SCHIFFSDATEN.bollwerk.kugeln });
    const lage = { schiffZ: sim.z, treffer: [], tuerme: [], ziele: [], werte: sim.werte }, bf = {};
    const pk = [P(0, 0, 900), P(-900, 0, 900), P(-900, 100, -300, Math.PI)];
    zt.befehl({ station: 'kapitaen', art: 'route', punkte: pk });
    const fliege = () => {
      const w = zt.schritt(DT, lage);
      for (const k of Object.keys(bf)) delete bf[k];
      if (w.steuer?.lenkt) { bf.gieren = w.steuer.gieren; bf.nicken = w.steuer.nicken; bf.rollen = w.steuer.rollen; }
      if (w.steuer?.faehrt) bf.hebel = w.steuer.hebel;
      if (w.steuer?.daempfer && !sim.z.daempfer) bf.daempferUmschalten = true;
      sim.schritt(DT, bf);
    };
    for (let i = 0; i < 60 * 30; i++) fliege();
    const ziel = zt.zustand.route.ziel;
    const vh = erstelleVorhersage(), sumV = zt.pruefsumme();
    zt.vorhersage(vh);
    const sumN = zt.pruefsumme();
    let halten = -1, k = 0;
    const spur = [sim.z.pos.clone()];
    while (halten < 0 && k < 60 * 120) { fliege(); k++; if (k % 30 === 0) spur.push(sim.z.pos.clone()); if (zt.zustand.route.phase === 'halten') { halten = k; spur.push(sim.z.pos.clone()); } }
    let maxAbw = 0;
    for (let i = 0; i < Math.min(vh.n, spur.length); i++) maxAbw = Math.max(maxAbw, Math.hypot(vh.pos[3 * i] - spur[i].x, vh.pos[3 * i + 1] - spur[i].y, vh.pos[3 * i + 2] - spur[i].z));
    zeile('(6) Vorhersage laufende Route (nach 30 s, ohne punkte) = echter Weiterflug', '< 30 m, ankunft vorbei = NaN',
      `ziel ${ziel}, größte Abw. ${maxAbw.toFixed(3)} m, n ${vh.n}/${spur.length}, ankunft ${Array.from(vh.ankunft.subarray(0, 3)).map((x) => x.toFixed(1)).join('/')} s`,
      maxAbw < 30 && sumV === sumN && Number.isNaN(vh.ankunft[0]) && ziel === 1);
  }

  // Kosten: schlimmster Fall = volle 120 s (Ziel unerreichbar weit), Mittel über 20 Aufrufe
  {
    const sim = erstelleSchiffSim(WERTE.bollwerk), zt = erstelleZentrale({ kugeln: SCHIFFSDATEN.bollwerk.kugeln });
    zt.schritt(DT, { schiffZ: sim.z, treffer: [], tuerme: [], ziele: [], werte: sim.werte });
    const vh = erstelleVorhersage(), weit = [P(-3000, 500, 4000), P(2000, -300, 9000), P(0, 0, 20000)];
    // Zickzack: 8 Punkte, 90°-Ecken alle 700 m — die Eckenkette rechnet fast jeden Schritt (teuerster Weg in fuehre)
    const zick = Array.from({ length: ROUTE_MAX }, (_, i) => P(i % 2 ? -700 : 0, 0, 700 * (i + 1)));
    // WARUM bester von 9 Blöcken statt Mittel: im vollen `npm test` laufen oft andere Prozesse (parallele Worktrees) —
    // gemessen wurden dort 3,8 ms gegen 1,8 ms allein; der beste Block ist die Rechenzeit ohne fremde Last
    const messe = (pk) => {
      for (let i = 0; i < 5; i++) zt.vorhersage(vh, pk); // Aufwärmen (JIT)
      let best = Infinity;
      for (let b = 0; b < 9; b++) {
        const a = performance.now();
        for (let i = 0; i < 4; i++) zt.vorhersage(vh, pk);
        best = Math.min(best, (performance.now() - a) / 4);
      }
      return best;
    };
    const msZ = messe(zick), nZ = vh.n, ankZ = vh.ankunft[ROUTE_MAX - 1];
    const ms = messe(weit);
    const rot = Array.from(vh.art.subarray(0, vh.n)).filter((x) => x === 2).length;
    // R46 Prüfer: Grenze 3 → 4 ms. WARUM: auf dieser Maschine (Node 26) misst der UNVERÄNDERTE R42-Stand schon 2,9 ms
    // (Zickzack, bestes von 9) — R24 maß 1,7–2,7 ms; route.js unverändert seit R33. Aufruf gedrosselt (lagetisch TAKT
    // route 0,5 s / geist 0,2 s) → 4 ms = ≤ 2 % Bildzeit. Wächst der Wert über 4 ms, ist es ein echter Leistungsbefund.
    zeile('(6) Kosten Vorhersage, schlimmster Fall (120 s, Ziel unerreicht)', '≤ 4 ms', `${ms.toFixed(2)} ms, n ${vh.n} = ${VORHER_MAX}, rot ${rot}, ankunft ${Array.from(vh.ankunft.subarray(0, 3)).map((x) => x.toFixed(1)).join('/')}`,
      ms <= 4 && vh.n === VORHER_MAX && rot > 0 && Number.isNaN(vh.ankunft[2]));
    zeile('(6) Kosten Vorhersage, Zickzack 8 Punkte (90° alle 700 m)', '≤ 4 ms', `${msZ.toFixed(2)} ms, n ${nZ}, Ankunft letzter Punkt ${ankZ.toFixed(1)} s`, msZ <= 4);
    // Deterministisch: zweimal gleich
    const v2 = erstelleVorhersage(); zt.vorhersage(v2, weit);
    zeile('(6) Vorhersage deterministisch (zweimal gleich)', 'gleich', v2.pos.every((x, i) => x === vh.pos[i]) && v2.art.every((x, i) => x === vh.art[i]), v2.pos.every((x, i) => x === vh.pos[i]));
    const leer = erstelleVorhersage(); zt.vorhersage(leer);
    zeile('(6) Ohne Route und ohne Vorschlag', 'n 0', leer.n, leer.n === 0);
  }
}

// ---------------- 7) Gleichlauf ----------------
function lauf(zt) {
  const folge = {
    5: { station: 'kapitaen', art: 'route', punkte: [P(300, 50, 800), P(-400, 0, 1200, 1.2), P(0, -80, 300, 4)] },
    400: { station: 'navigator', art: 'fahrt', stufe: 3 }, 900: { station: 'navigator', art: 'route', folgen: false },
    1000: { station: 'navigator', art: 'route', folgen: true }, 1500: { station: 'navigator', art: 'stopp' },
    1600: { station: 'navigator', art: 'fahrt', stufe: 1 }, 2400: { station: 'kapitaen', art: 'route', punkte: [P(-200, 0, -100, null)] },
  };
  const sim = erstelleSchiffSim(WERTE.bollwerk), b = {};
  const lage = { schiffZ: sim.z, treffer: [], tuerme: [], ziele: [], werte: sim.werte };
  for (let i = 0; i < 4200; i++) {
    if (folge[i]) zt.befehl(folge[i]);
    lage.treffer.length = 0;
    if (i % 11 === 0) lage.treffer.push({ pos: new Vector3(0, 0, -60).applyQuaternion(sim.z.rot).add(sim.z.pos), schaden: 3 }); // Heck → drehFaktor
    const w = zt.schritt(DT, lage);
    for (const k of Object.keys(b)) delete b[k];
    if (w.steuer?.lenkt) Object.assign(b, { gieren: w.steuer.gieren * w.drehFaktor, nicken: w.steuer.nicken * w.drehFaktor, rollen: w.steuer.rollen * w.drehFaktor });
    if (w.steuer?.faehrt) { b.hebel = w.steuer.hebel; if (w.steuer.stopp) b.stopp = true; }
    if (w.steuer?.daempfer && !sim.z.daempfer) b.daempferUmschalten = true;
    sim.schritt(DT, b);
  }
  return { s: zt.pruefsumme(), pos: sim.z.pos.clone(), ans: zt.zustand.ansagen.anzahl, phase: zt.zustand.route.phase };
}
{
  const neu = () => erstelleZentrale({ kugeln: SCHIFFSDATEN.bollwerk.kugeln });
  const a = neu(), r1 = lauf(a), r2 = lauf(neu());
  a.zuruecksetzen(); const r3 = lauf(a);
  zeile('(7) Gleichlauf zwei Zentralen, gleiche Routen-Befehle', 'gleiche Prüfsumme', `${r1.s.toFixed(6)} ${r1.s === r2.s ? '=' : '≠'} ${r2.s.toFixed(6)} (Phase ${r1.phase}, Ansagen ${r1.ans})`, r1.s === r2.s && r1.pos.equals(r2.pos));
  zeile('(7) Gleichlauf nach zuruecksetzen()', 'gleich', r3.s === r1.s && r3.pos.equals(r1.pos), r3.s === r1.s && r3.pos.equals(r1.pos));
  const frisch = neu(), z = neu(); lauf(z); z.zuruecksetzen();
  zeile('(7) zuruecksetzen() = frische Instanz', 'gleiche Prüfsumme', z.pruefsumme() === frisch.pruefsumme(), z.pruefsumme() === frisch.pruefsumme());
  // Gegenprobe: anderer Punkt → andere Summe
  const c = neu(); c.befehl({ station: 'kapitaen', art: 'route', punkte: [P(301, 50, 800)] }); const r4 = lauf(c);
  zeile('(7) Gegenprobe: andere Route → andere Summe', '≠', r4.s !== r1.s, r4.s !== r1.s);
}

// ---------------- 8) Schema + Befehlslogik ----------------
{
  const route = (punkte, extra = {}) => ({ station: 'kapitaen', art: 'route', punkte, ...extra });
  const neun = Array.from({ length: ROUTE_MAX + 1 }, (_, i) => P(i * 10, 0, 100));
  const luecke = [P(0, 0, 1)]; luecke[2] = P(0, 0, 2);
  const schlecht = [
    route([P(NaN, 0, 100)]), route([P(0, Infinity, 100)]), route([{ x: 0, y: 0, z: 100, ausrichtung: null, farbe: 'rot' }]),
    route([{ x: 0, y: 0, z: 100 }]), route(neun), route([P(KOORD_MAX + 1, 0, 0)]), route([P(0, 0, -KOORD_MAX - 0.5)]),
    route([P(0, 0, 100, NaN)]), route([P(0, 0, 100, '1')]), route([P(0, 0, 100, 1000)]), route([P('5', 0, 100)]),
    route({ x: 0, y: 0, z: 1 }), route(null), route(luecke), route([[0, 0, 100, null]]), route([null]), route([P(0, 0, 1)], { ziel: 2 }),
    { station: 'kapitaen', art: 'route' }, { station: 'navigator', art: 'route', folgen: 1 }, { station: 'navigator', art: 'route' },
    { station: 'navigator', art: 'route', folgen: true, punkte: [] },
  ];
  let ab = 0; const durch = [];
  for (const b of schlecht) { const r = pruefeBefehl(b); if (!r.ok && r.grund) ab++; else durch.push(JSON.stringify(b)); }
  zeile('(8) Falsche Routen-Befehle abgewiesen (NaN, fremdes Feld, 9 Punkte, |x| > KOORD_MAX, …)', schlecht.length, ab + (durch.length ? ' durch: ' + durch.join(' ') : ''), ab === schlecht.length);
  const gut = [route([]), route([P(0, 0, 100)]), route(Array.from({ length: ROUTE_MAX }, (_, i) => P(i, -i, KOORD_MAX, i % 2 ? null : -7))),
    { station: 'navigator', art: 'route', folgen: false }, route([P(1, 2, 3, 0.5)], { takt: 7, von: 'gast-1' })];
  zeile('(8) Gültige Routen-Befehle angenommen', gut.length, gut.filter((b) => pruefeBefehl(b).ok).length, gut.every((b) => pruefeBefehl(b).ok));
  const orig = [P(1, 2, 3, null)], k = pruefeBefehl(route(orig)).befehl;
  orig[0].x = 99; orig.push(P(0, 0, 0));
  zeile('(8) Prüfung kopiert die Punkte (Absender ändert danach)', 'Kopie unverändert', JSON.stringify(k.punkte), k.punkte !== orig && k.punkte.length === 1 && k.punkte[0].x === 1);

  // Befehlslogik
  const zt = erstelleZentrale({ kugeln: SCHIFFSDATEN.bollwerk.kugeln });
  const sim = erstelleSchiffSim(WERTE.bollwerk), lage = { schiffZ: sim.z, treffer: [], tuerme: [], ziele: [], werte: sim.werte };
  const N = zt.zustand.navigator, R = zt.zustand.route;
  zt.befehl({ station: 'navigator', art: 'kurs', peilung: 1, hoehe: 0 }); zt.befehl({ station: 'navigator', art: 'stopp' });
  zt.befehl(route([P(0, 0, 500), P(100, 0, 900)]));
  let w = zt.schritt(DT, lage);
  zeile('(8) Neue Route: Kurs aus, folgt, ziel 0, Halt → Halbe, Steuer aktiv', 'kurs aus · folgt · 0 · Stufe 2 · lenkt+fährt',
    `${N.kursAktiv ? 'kurs an' : 'kurs aus'} · ${R.folgt} · ${R.ziel} · Stufe ${N.stufe} · ${w.steuer?.lenkt}+${w.steuer?.faehrt} · ${R.phase}`,
    !N.kursAktiv && R.folgt && R.ziel === 0 && N.stufe === 2 && w.steuer?.lenkt && w.steuer?.faehrt && R.phase === 'fahrt');
  zt.befehl({ station: 'navigator', art: 'fahrt', stufe: 3 }); zt.befehl(route([P(0, 0, 700)])); zt.schritt(DT, lage);
  zeile('(8) Neue Route bei aktiver Stufe Volle → bleibt Volle, Route ersetzt', 'Stufe 3 · anzahl 1', `Stufe ${N.stufe} · anzahl ${R.anzahl}`, N.stufe === 3 && R.anzahl === 1);
  zt.befehl({ station: 'navigator', art: 'route', folgen: false }); w = zt.schritt(DT, lage);
  zeile('(8) Ruder von Hand: Route bleibt, steuer lenkt nicht, Fahrtvorgabe bleibt', 'folgt false · lenkt false · fährt true', `${R.folgt} · ${w.steuer?.lenkt} · ${w.steuer?.faehrt}`, !R.folgt && w.steuer && !w.steuer.lenkt && w.steuer.faehrt && R.anzahl === 1);
  zt.befehl({ station: 'navigator', art: 'route', folgen: true }); w = zt.schritt(DT, lage);
  zeile('(8) Route wieder folgen', 'lenkt', w.steuer?.lenkt, w.steuer?.lenkt === true);
  zt.befehl({ station: 'navigator', art: 'kursAus' }); w = zt.schritt(DT, lage);
  zeile('(8) kursAus → folgt false, steuer null', 'false · null', `${R.folgt} · ${w.steuer}`, !R.folgt && w.steuer === null);
  zt.befehl({ station: 'navigator', art: 'route', folgen: true }); w = zt.schritt(DT, lage);
  zeile('(8) folgen nach kursAus → Halbe', 'Stufe 2 · lenkt', `Stufe ${N.stufe} · ${w.steuer?.lenkt}`, N.stufe === 2 && N.fahrtAktiv && w.steuer?.lenkt);
  zt.befehl(route([])); w = zt.schritt(DT, lage);
  zeile('(8) Leere Route = löschen', 'anzahl 0 · leer · nur Fahrt', `${R.anzahl} · ${R.phase} · lenkt ${w.steuer?.lenkt}`, R.anzahl === 0 && R.phase === 'leer' && !w.steuer?.lenkt);
}

// ---------------- 9) Echtes Gefecht ----------------
{
  const g = erstelleGefecht();
  g.schritt(DT, {}, { modus: 'sperrfeuer', feuerFrei: true });
  const p0 = g.schiff.z.pos.clone(), bug = new Vector3(0, 0, 1).applyQuaternion(g.schiff.z.rot);
  const ziel = p0.clone().addScaledVector(bug, 1200);
  g.zentrale.befehl({ station: 'kapitaen', art: 'route', punkte: [P(ziel.x, ziel.y + 150, ziel.z, 1.5)] });
  let halten = -1;
  for (let i = 0; i < 60 * 120 && halten < 0; i++) {
    g.schritt(DT, {}, { modus: 'sperrfeuer', feuerFrei: true });
    if (g.zentrale.zustand.route.phase === 'halten') halten = i / 60;
  }
  const d = g.schiff.z.pos.distanceTo(new Vector3(ziel.x, ziel.y + 150, ziel.z));
  zeile('(9) Echtes Gefecht: Route 1200 m voraus/150 m hoch über zentrale.befehl', 'halten, Abstand < 30 m',
    `halten nach ${halten.toFixed(1)} s, Abstand ${d.toFixed(1)} m, HP ${g.schiff.z.hp.toFixed(0)}`, halten > 0 && d < 30);
}

// ---------------- Ausgabe ----------------
const w1 = Math.max(...zeilen.map((z) => z.groesse.length)), w2 = Math.max(...zeilen.map((z) => z.ziel.length));
console.log('Messgröße'.padEnd(w1) + ' | ' + 'Ziel'.padEnd(w2) + ' | Wert | ok');
for (const z of zeilen) console.log(z.groesse.padEnd(w1) + ' | ' + z.ziel.padEnd(w2) + ' | ' + z.wert + (z.ok ? ' | ' + z.ok : ''));
console.log(`\nroute.mjs: ${harte ? harte + ' FEHLER' : 'alles ok'} · ${((performance.now() - START) / 1000).toFixed(1)} s`);
process.exit(harte ? 1 : 0);
