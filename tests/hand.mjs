// ZWECK: Prüfungen ohne Browser für Handsteuerung und Flak-Reichweite (Runde 34, E-R34-1/2, Nutzer: „über einen neuen
//        Bildschirm ein Geschütz auswählen und manuell feuern“, „Regler, die die Flak-Reichweite umstellen können“),
//        `node tests/hand.mjs`:
//   1) Befehle: Schema (hand, richten, reichweite) und Abweisung unbewaffneter/stummer Türme; Ansagen nur bei hand/reichweite.
//   2) Bitgleich: hand null / reichweite 2500 / richten ohne Hand-Turm ändern das Gefecht nicht (alle Prüfsummen).
//   3) Richttempo: der Hand-Turm folgt einer Welt-Richtung (90° Gier ≈ 1,5 s bei 60°/s), Rest < 1 mrad.
//   4) Stabilisiert: dreht das Schiff, bleibt das Rohr auf der Welt-Richtung.
//   5) Feuer nur bei feuer; die KI fasst den Hand-Turm nicht an (auch nicht mit Zuweisung); nach dem Loslassen wirkt die
//      Zuweisung weiter.
//   6) Totmann: ohne richten verfällt feuer nach 60 Schritten.
//   7) Feuer halt, keine Energie, Wrack → 0 Schuss; Alarm Gelb besetzt den Hand-Turm zuerst.
//   8) Grenzen: Richtungen rundum — kein Schuss außerhalb von Grenzen/Nachbar-/Rumpf-Sperre; Richtung in den Rumpf → gesperrt.
//   9) Zünder: Detonationen im eingestellten Abstand (±8 %), Zündergrenze aus der Reichweite.
//  10) Reichweite: Werte je Waffe (Gatling, Großgranate skaliert, Panzergranate nicht), Klemmen; Messläufe 1000/2500/4000/6000.
//  11) Neustart = frisch, Gleichlauf zweier Läufe mit Hand, Leistung, Panzergranate von Hand (Info).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER. Dauer ≤ 40 s (R42, vorher 30).
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { erstelleZentrale } from '../src/sim/zentrale.js';
import { pruefeBefehl } from '../src/netz/stationsbefehle.js';
import { FLAK_REICHWEITE, reichweiteWert, WAFFEN_TYP } from '../src/sim/waffen/flak.js';
import { performance } from 'node:perf_hooks';

const START = performance.now(), DT = 1 / 60, GRAD = Math.PI / 180;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel: String(ziel), wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const FB = { feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const STILL = { hebel: 0 };
const B = (g, b) => g.zentrale.befehl({ station: 'waffen', ...b });
const hand = (g, turm) => B(g, { art: 'hand', turm });
const richte = (g, v, feuer = false, zuender = 1000) => B(g, { art: 'richten', rx: v.x, ry: v.y, rz: v.z, feuer, zuender });
/** Gefecht ohne Angreifer (Wellen aus, leer) — nur der Hand-Turm schießt. */
function leer() {
  const g = erstelleGefecht();
  g.befehl({ art: 'wellen', an: false }); g.schritt(DT, STILL, FB); g.befehl({ art: 'leeren' }); g.schritt(DT, STILL, FB);
  return g;
}

// ---------- Hilfen: Richtungen ----------
function drehe(q, v) {
  const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
}
/** Turm-Rahmen (gier, nick) → Welt-Einheitsvektor (über Schiffs-Lokal, unten gespiegelt). */
function turmZuWelt(g, t, gier, nick) {
  const cn = Math.cos(nick), s = t.lafette.oben === false ? -1 : 1;
  return drehe(g.flak.rahmen.rot, { x: s * Math.sin(gier) * cn, y: s * Math.sin(nick), z: Math.cos(gier) * cn });
}
const rohrWelt = (g, t) => turmZuWelt(g, t, t.gier, t.nick);
const winkel = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)));
const handSchuesse = (g, i) => { let n = 0; for (const s of g.flak.ereignisse.schuesse) if (s.turmIndex === i) n++; return n; };

// ---------- 1) Befehle ----------
{
  const gut = [
    { art: 'hand', turm: 3 }, { art: 'hand', turm: null }, { art: 'reichweite', m: 1000 }, { art: 'reichweite', m: 6000 },
    { art: 'richten', rx: 0, ry: 0.6, rz: 0.8, feuer: true, zuender: 60 }, { art: 'richten', rx: 1.5, ry: 0, rz: 0, feuer: false, zuender: 7000 },
  ];
  const falsch = [
    { art: 'hand', turm: -1 }, { art: 'hand', turm: 256 }, { art: 'hand', turm: 1.5 }, { art: 'hand' },
    { art: 'reichweite', m: 999 }, { art: 'reichweite', m: 6001 }, { art: 'reichweite', m: NaN },
    { art: 'richten', rx: 0, ry: 0, rz: 0.3, feuer: true, zuender: 800 }, { art: 'richten', rx: 0, ry: 0, rz: 3, feuer: true, zuender: 800 },
    { art: 'richten', rx: 0, ry: 0, rz: 1, feuer: 1, zuender: 800 }, { art: 'richten', rx: 0, ry: 0, rz: 1, feuer: true, zuender: 59 },
    { art: 'richten', rx: 0, ry: 0, rz: 1, feuer: true, zuender: 7001 }, { art: 'richten', rx: 0, ry: 0, rz: 1, feuer: true },
    { art: 'richten', rx: 0, ry: Infinity, rz: 1, feuer: true, zuender: 800 }, { art: 'richten', rx: 0, ry: 0, rz: 1, feuer: true, zuender: 800, x: 1 },
  ];
  const nGut = gut.filter((b) => pruefeBefehl({ station: 'waffen', ...b }).ok).length;
  const nFalsch = falsch.filter((b) => !pruefeBefehl({ station: 'waffen', ...b }).ok).length;
  zeile('1 Schema: gültige angenommen | falsche abgewiesen', gut.length + ' | ' + falsch.length, nGut + ' | ' + nFalsch, nGut === gut.length && nFalsch === falsch.length);
  const z = erstelleZentrale({ waffen: { anzahl: 5, stumm: [2] } });
  const r5 = z.befehl({ station: 'waffen', art: 'hand', turm: 5 }), r2 = z.befehl({ station: 'waffen', art: 'hand', turm: 2 });
  const r1 = z.befehl({ station: 'waffen', art: 'hand', turm: 1 });
  zeile('1 hand: unbewaffnet | stumm abgewiesen (grund), gültig angenommen', 'nein · nein · ja',
    `${r5.ok ? 'ja' : 'nein („' + r5.grund + '“)'} · ${r2.ok ? 'ja' : 'nein („' + r2.grund + '“)'} · ${r1.ok ? 'ja' : 'nein'}`, !r5.ok && !r2.ok && r1.ok && !!r5.grund && !!r2.grund);
  // Ansagen: hand an → 1, 20 × richten → 0, reichweite → 1, gleiche reichweite → 0, hand null → 1
  const z2 = erstelleZentrale(), A = () => z2.zustand.ansagen.anzahl, S = () => z2.schritt(DT, {});
  const a0 = A(); z2.befehl({ station: 'waffen', art: 'hand', turm: 1 }); S(); const a1 = A();
  for (let k = 0; k < 20; k++) { z2.befehl({ station: 'waffen', art: 'richten', rx: 0, ry: 0, rz: 2, feuer: true, zuender: 900 }); S(); }
  const a2 = A(), H = z2.zustand.waffen.hand, norm = Math.hypot(H.rx, H.ry, H.rz);
  z2.befehl({ station: 'waffen', art: 'reichweite', m: 4000 }); S(); const a3 = A();
  z2.befehl({ station: 'waffen', art: 'reichweite', m: 4000 }); S(); const a4 = A();
  z2.befehl({ station: 'waffen', art: 'hand', turm: null }); S(); const a5 = A();
  zeile('1 Ansagen: hand an | 20× richten | reichweite | gleiche reichweite | hand aus', '1 | 0 | 1 | 0 | 1',
    [a1 - a0, a2 - a1, a3 - a2, a4 - a3, a5 - a4].join(' | '), a1 - a0 === 1 && a2 === a1 && a3 - a2 === 1 && a4 === a3 && a5 - a4 === 1);
  zeile('1 richten normiert (|v| = 2 gesendet) · zuender kopiert', '1 · 900', norm.toFixed(6) + ' · ' + 900, Math.abs(norm - 1) < 1e-12);
  zeile('1 hand aus → Grundzustand', 'turm −1, feuer false', `turm ${H.turm}, feuer ${H.feuer}`, H.turm === -1 && H.feuer === false && H.rx === 0);
  const z3 = erstelleZentrale(); z3.befehl({ station: 'waffen', art: 'richten', rx: 0, ry: 0, rz: 1, feuer: true, zuender: 900 }); z3.schritt(DT, {});
  zeile('1 richten ohne Hand-Turm wirkungslos', 'feuer false, rz 0', `feuer ${z3.zustand.waffen.hand.feuer}, rz ${z3.zustand.waffen.hand.rz}`, !z3.zustand.waffen.hand.feuer && z3.zustand.waffen.hand.rz === 0);
  const g = erstelleGefecht();
  const r17 = hand(g, g.flak.tuerme.length);
  zeile('1 Gefecht: hand auf Turm ≥ Turmzahl abgewiesen', 'nein', r17.ok ? 'ja' : 'nein („' + r17.grund + '“)', !r17.ok);
}

// ---------- 2) Bitgleich ohne Hand / mit Standard-Reichweite ----------
function fingerabdruck(drehbuch, modus = 'sperrfeuer', n = 1800) {
  const g = erstelleGefecht(), fb = { ...FB, modus };
  const teile = [];
  for (let k = 0; k < n; k++) {
    drehbuch?.(g, k);
    g.schritt(DT, { hebel: k > 300 ? 0.6 : 0, gieren: k > 600 && k < 900 ? 0.5 : 0 }, fb);
    if (k % 60 === 59) teile.push(g.pruefsumme(), g.flak.pruefsumme(), g.zentrale.pruefsumme());
  }
  return teile.join(';') + '|' + g.zaehler.schuesse + '|' + g.zaehler.abschuesse;
}
{
  const leerBefehle = (g, k) => {
    if (k === 10) hand(g, null);
    if (k === 20) B(g, { art: 'reichweite', m: FLAK_REICHWEITE.standard });
    if (k === 30) richte(g, { x: 0, y: 1, z: 0 }, true);
  };
  for (const modus of ['sperrfeuer', 'zielfeuer']) {
    const a = fingerabdruck(null, modus), b = fingerabdruck(leerBefehle, modus);
    zeile(`2 ${modus}: hand null / reichweite 2500 / richten ohne Hand = ohne Befehle (Prüfsummen alle 60 Takte)`, 'gleich',
      a === b ? 'gleich (' + a.split('|').slice(1).join(' Schuss / ') + ' Abschüsse)' : 'ANDERS', a === b);
  }
  zeile('2 reichweiteWert: fehlt | 900 | 9000 | NaN', '2500 | 1000 | 6000 | 2500',
    [reichweiteWert(), reichweiteWert({ reichweite: 900 }), reichweiteWert({ reichweite: 9000 }), reichweiteWert({ reichweite: NaN })].join(' | '),
    reichweiteWert() === 2500 && reichweiteWert({ reichweite: 900 }) === 1000 && reichweiteWert({ reichweite: 9000 }) === 6000 && reichweiteWert({ reichweite: NaN }) === 2500);
}

// ---------- 3) + 4) Richttempo und Stabilisierung ----------
const HT = 9; // Gatling oben (Gier-Mitte +90°, ±103°)
{
  const g = leer(), t = g.flak.tuerme[HT];
  hand(g, HT); g.schritt(DT, STILL, FB);
  const g0 = t.gier, n0 = t.nick, gZiel = g0 - Math.PI / 2;
  zeile('3 Zielrichtung erreichbar (Turm 9, 90° Gier)', 'ja', g.flak.erreichbar(HT, gZiel, n0) ? 'ja' : 'nein', g.flak.erreichbar(HT, gZiel, n0));
  const ziel = turmZuWelt(g, t, gZiel, n0);
  richte(g, ziel);
  let zeit = -1, maxSchritt = 0, vg = t.gier;
  for (let k = 0; k < 240; k++) {
    if (k % 20 === 0) richte(g, ziel);
    g.schritt(DT, STILL, FB);
    maxSchritt = Math.max(maxSchritt, Math.abs(t.gier - vg)); vg = t.gier;
    if (zeit < 0 && winkel(rohrWelt(g, t), ziel) < 0.5 * GRAD) zeit = (k + 1) * DT;
  }
  const rest = winkel(rohrWelt(g, t), ziel);
  zeile('3 Richtzeit 90° Gier (60°/s → 1,5 s)', '1,4–1,7 s', zeit.toFixed(2) + ' s', zeit >= 1.4 && zeit <= 1.7);
  zeile('3 größter Gier-Schritt (Richttempo 1°/Schritt)', '≤ 1,0001°', (maxSchritt / GRAD).toFixed(4) + '°', maxSchritt <= GRAD * 1.0001);
  zeile('3 Restfehler Rohr ↔ Welt-Richtung', '< 1 mrad', (rest * 1000).toFixed(3) + ' mrad', rest < 1e-3);
  // 4) Schiff dreht 10 s — das Rohr bleibt auf der Welt-Richtung, der Turm dreht im Schiff dagegen.
  // WARUM neue Richtung in Sektormitte: am Rand (90° Gier) liefe das Ziel beim Gieren aus den Turmgrenzen
  const mitte = turmZuWelt(g, t, t.lafette.gier[0], 0.3);
  for (let k = 0; k < 150; k++) { if (k % 20 === 0) richte(g, mitte); g.schritt(DT, STILL, FB); }
  let maxFehl = 0;
  const gStart = t.gier;
  for (let k = 0; k < 600; k++) {
    if (k % 20 === 0) richte(g, mitte);
    g.schritt(DT, { hebel: 0, gieren: k < 300 ? 1 : -1 }, FB);
    maxFehl = Math.max(maxFehl, winkel(rohrWelt(g, t), mitte));
  }
  const schiffDreh = Math.abs(t.gier - gStart);
  zeile('4 Schiff giert — Rohr bleibt auf der Welt-Richtung (größter Fehler)', '< 1°', (maxFehl / GRAD).toFixed(3) + '° (Turm im Schiff ' + (schiffDreh / GRAD).toFixed(1) + '° nachgeführt)', maxFehl < GRAD && schiffDreh > 2 * GRAD);
}

// ---------- 5) Feuer nur bei feuer, KI fasst den Turm nicht an ----------
{
  const g = erstelleGefecht(), FB5 = { ...FB, hauptMunition: 'flak' }; // nur Flak: das Panzerboot (Ziel der Zuweisung) überlebt den Test
  g.befehl({ art: 'wellen', an: false }); g.schritt(DT, STILL, FB5); g.befehl({ art: 'leeren' }); g.schritt(DT, STILL, FB5);
  // R46 Prüfer: 1 statt 3 Booten. WARUM: seit R43 schießen die Gatlings nur noch Vollgeschosse (Boote × 0,15) — 3 Boote
  // überleben 10 s und schießen die obere Batterie zusammen (Turm 9 beschädigt → tuermeAus → 0 Schuss, kein Hand-Fehler)
  g.befehl({ art: 'spawn', typ: 'boot', anzahl: 1, abstand: 1300, peilung: -Math.PI / 2, hoehe: 100 }); g.befehl({ art: 'spawn', typ: 'panzer', anzahl: 1, abstand: 1500, peilung: -Math.PI / 2, hoehe: 150 }); g.schritt(DT, STILL, FB5);
  const t = g.flak.tuerme[HT];
  const ziel = g.angreifer.ziele.find((z) => z.aktiv && z.panzer >= 0.5) ?? g.angreifer.ziele.find((z) => z.aktiv);
  B(g, { art: 'zuweisung', tuerme: [HT], zielId: ziel.id });
  hand(g, HT); g.schritt(DT, STILL, FB5);
  const richtung = rohrWelt(g, t);
  let eigen = 0, andere = 0, kiZiel = 0;
  for (let k = 0; k < 600; k++) {
    if (k % 20 === 0) richte(g, richtung, false);
    g.schritt(DT, STILL, FB5);
    eigen += handSchuesse(g, HT); andere += g.flak.ereignisse.schuesse.length - handSchuesse(g, HT);
    if (g.ki.befehle[HT].zielId !== null) kiZiel++;
  }
  zeile('5 feuer false (Ziele da, Turm zugewiesen): Schüsse Hand-Turm | andere Türme', '0 | > 0', eigen + ' | ' + andere, eigen === 0 && andere > 0);
  zeile('5 KI-Befehl des Hand-Turms ohne Ziel (Takte mit zielId)', '0', kiZiel, kiZiel === 0);
  let mit = 0;
  for (let k = 0; k < 300; k++) { if (k % 20 === 0) richte(g, richtung, true); g.schritt(DT, STILL, FB5); mit += handSchuesse(g, HT); }
  zeile('5 feuer true: Schüsse in 5 s (Gatling, Anlauf)', '> 100', mit, mit > 100);
  hand(g, null);
  let zw = 0; const zid = g.angreifer.ziele.find((z) => z.id === ziel.id && z.aktiv) ? ziel.id : null;
  for (let k = 0; k < 30; k++) { g.schritt(DT, STILL, FB5); if (k > 5 && g.ki.befehle[HT].zielId === zid) zw++; }
  zeile('5 hand aus → Zuweisung wirkt weiter (KI-Befehl auf dem zugewiesenen Ziel)', zid === null ? '(Ziel tot)' : '24 Takte', zid === null ? 'Ziel inzwischen zerstört' : zw, zid === null || zw === 24, zid !== null);
}

// ---------- 6) Totmann ----------
{
  const g = leer(), t = g.flak.tuerme[HT];
  hand(g, HT); g.schritt(DT, STILL, FB);
  const richtung = rohrWelt(g, t);
  richte(g, richtung, true);
  let frueh = 0, spaet = 0, letzter = -1;
  for (let k = 0; k < 240; k++) {
    g.schritt(DT, STILL, FB);
    const n = handSchuesse(g, HT);
    if (k < 55) frueh += n; else if (k > 62) spaet += n;
    if (n) letzter = k;
  }
  zeile('6 Totmann: Schüsse bis Schritt 55 | nach Schritt 62 | letzter Schuss', '> 0 | 0 | ≤ 61',
    frueh + ' | ' + spaet + ' | ' + letzter, frueh > 0 && spaet === 0 && letzter <= 61);
  zeile('6 Totmann: feuer im Zustand verfallen', 'false', g.zentrale.zustand.waffen.hand.feuer, g.zentrale.zustand.waffen.hand.feuer === false);
}

// ---------- 7) Feuer halt, Energie, Alarm Gelb, Wrack ----------
function handFeuer(vorher, turm = HT, n = 240) {
  const g = leer(), t = g.flak.tuerme[turm];
  hand(g, turm); vorher?.(g); g.schritt(DT, STILL, FB);
  const richtung = rohrWelt(g, t);
  let s = 0;
  for (let k = 0; k < n; k++) { if (k % 20 === 0) richte(g, richtung, true); g.schritt(DT, STILL, FB); s += handSchuesse(g, turm); }
  return { g, s };
}
{
  const frei = handFeuer(null).s;
  const halt = handFeuer((g) => B(g, { art: 'feuer', frei: false })).s;
  const gruen = handFeuer((g) => g.zentrale.befehl({ station: 'kapitaen', art: 'alarm', stufe: 'gruen' })).s;
  const energie = handFeuer((g) => g.zentrale.befehl({ station: 'technik', art: 'energie', antrieb: 50, waffen: 0, reparatur: 50 })).s;
  const wrack = handFeuer((g) => { g.schiff.z.zerstoert = true; }).s;
  zeile('7 Schüsse: frei | Feuer halt | Alarm Grün | Waffen-Energie 0 | Wrack', '> 0 | 0 | 0 | 0 | 0',
    [frei, halt, gruen, energie, wrack].join(' | '), frei > 0 && halt === 0 && gruen === 0 && energie === 0 && wrack === 0);
  // Alarm Gelb: ¾ besetzt, die letzten Gatlings fallen aus — ein Hand-Turm unter ihnen wird zuerst besetzt
  const g0 = leer(); g0.zentrale.befehl({ station: 'kapitaen', art: 'alarm', stufe: 'gelb' }); g0.schritt(DT, STILL, FB); g0.schritt(DT, STILL, FB);
  const aus = g0.zentrale.wirkung.tuermeAus.slice(), letzter = aus[aus.length - 1];
  const gelb = handFeuer((g) => g.zentrale.befehl({ station: 'kapitaen', art: 'alarm', stufe: 'gelb' }), letzter);
  const ausMit = gelb.g.zentrale.wirkung.tuermeAus;
  zeile('7 Alarm Gelb: Turm ' + letzter + ' ohne Hand aus | mit Hand besetzt, feuert | gleich viele aus', 'aus | besetzt, > 0 | ' + aus.length,
    `${aus.includes(letzter) ? 'aus' : 'besetzt'} | ${ausMit.includes(letzter) ? 'aus' : 'besetzt'}, ${gelb.s} | ${ausMit.length}`,
    aus.includes(letzter) && !ausMit.includes(letzter) && gelb.s > 0 && ausMit.length === aus.length);
}

// ---------- 8) Grenzen, Nachbar- und Rumpf-Sperre ----------
{
  let schuesse = 0, verletzt = 0, richtungen = 0;
  for (const turm of [HT, 5, 2]) { // oben Gatling, unten Gatling, Hauptbatterie
    const g = leer(), t = g.flak.tuerme[turm];
    hand(g, turm); g.schritt(DT, STILL, FB);
    for (let a = 0; a < 12; a++) for (let b = -2; b <= 3; b++) {
      const gier = -Math.PI + a * Math.PI / 6, nick = b * 0.45; // rundum, steil nach unten bis steil nach oben
      const v = turmZuWelt(g, t, gier, nick); richtungen++;
      for (let k = 0; k < 90; k++) {
        if (k % 20 === 0) richte(g, v, true);
        g.schritt(DT, STILL, FB);
        const n = handSchuesse(g, turm);
        if (n) { schuesse += n; if (!g.flak.erreichbar(turm, t.gier, t.nick)) verletzt += n; }
      }
    }
  }
  zeile('8 Rundum-Richten (3 Türme × 72 Richtungen): Schüsse | außerhalb Grenzen/Sperre', '> 0 | 0', schuesse + ' | ' + verletzt, schuesse > 0 && verletzt === 0);
  // Richtung gerade in den Rumpf (oben montiert → Schiff unten)
  const g = leer(), t = g.flak.tuerme[HT];
  hand(g, HT); g.schritt(DT, STILL, FB);
  const runter = drehe(g.flak.rahmen.rot, { x: 0, y: -1, z: 0 });
  let s = 0, gesperrt = 0;
  for (let k = 0; k < 240; k++) { if (k % 20 === 0) richte(g, runter, true); g.schritt(DT, STILL, FB); s += handSchuesse(g, HT); if (t.gesperrt) gesperrt++; }
  zeile('8 Richtung in den Rumpf: Schüsse | gesperrt (Takte von 240)', '0 | > 200', s + ' | ' + gesperrt, s === 0 && gesperrt > 200);
}

// ---------- 9) Zünder ----------
// WARUM Zielfeuer: ohne Ziele schweigt die KI dort ganz (im Sperrfeuer streicht sie eine feste Wand) — nur der Hand-Turm zündet
// R46 Prüfer: Zünder am Hand-Turm ZT = Hauptbatterie mit Großgranate (hauptMunition 'flak'). WARUM nicht mehr die Gatling
// HT: seit R43 schießen Gatlings nur Vollgeschosse ohne Zünder (0 Detonationen); seit R43 lädt die Hauptbatterie ohne
// Befehl die Panzergranate (zentrale munition 'panzer') — darum 'flak' ausdrücklich. Großgranate: v0 950, Salve alle 2 s
// (2 Rohre) → weniger Detonationen, längerer Lauf; Sollwerte aus t.v0/t.reichweite statt aus der Gatling-v0.
const ZT = 2;
const FBZ = { ...FB, modus: 'zielfeuer', hauptMunition: 'flak' };
function detonationen(zuender, reichweite = null, n = 1500) {
  const g = leer(), t = g.flak.tuerme[ZT];
  if (reichweite) B(g, { art: 'reichweite', m: reichweite });
  hand(g, ZT); g.schritt(DT, STILL, FBZ);
  const v = turmZuWelt(g, t, t.lafette.gier[0], 0.4);
  const d = [];
  for (let k = 0; k < n; k++) {
    if (k % 20 === 0) richte(g, v, k < n - 420, zuender);
    g.schritt(DT, STILL, FBZ);
    const m = t.muendungWelt;
    for (const e of g.flak.ereignisse.detonationen) d.push(Math.hypot(e.pos.x - m.x, e.pos.y - m.y, e.pos.z - m.z));
  }
  d.sort((a, b) => a - b);
  return { n: d.length, min: d[0] ?? 0, med: d[d.length >> 1] ?? 0, max: d[d.length - 1] ?? 0, rw: t.reichweite };
}
{
  const v0 = WAFFEN_TYP.schwer.flak.v0, g4 = 4 * v0; // Zündergrenze 4 s (FLAK.zuenderMax) = 3800 m
  const a = detonationen(800);
  zeile('9 Zünder 800 m (Großgranate): Median | min–max (±8 % + Rohr)', '800 ±2 % | 720–880', `${a.med.toFixed(0)} | ${a.min.toFixed(0)}–${a.max.toFixed(0)} (${a.n})`,
    a.n >= 12 && Math.abs(a.med / 800 - 1) < 0.02 && a.min > 720 && a.max < 880);
  const b = detonationen(3000);
  zeile('9 Zünder 3000 m (rw 3000, Grenze 4 s = 3800 m)', '3000 ±2 %', `${b.med.toFixed(0)} | ${b.min.toFixed(0)}–${b.max.toFixed(0)} (${b.n})`, b.n >= 12 && Math.abs(b.med / 3000 - 1) < 0.02);
  const c = detonationen(7000);
  zeile('9 Zünder 7000 m bei rw 3000 → Grenze 4 s (3800 m ±8 %)', g4.toFixed(0) + ' ±2 %', `${c.med.toFixed(0)} | max ${c.max.toFixed(0)} (${c.n})`, c.n >= 12 && Math.abs(c.med / g4 - 1) < 0.02 && c.max < g4 * 1.09);
  const e = detonationen(7000, 4000); // Großgranate: rw = 3000 · 4000/2500 = 4800 m
  const grenze = e.rw * 1.05;
  zeile('9 Zünder 7000 m bei Reichweite 4000 (rw ' + e.rw.toFixed(0) + ') → Grenze rw · 1,05', grenze.toFixed(0) + ' ±2 %', `${e.med.toFixed(0)} | max ${e.max.toFixed(0)} (${e.n})`, e.n >= 12 && Math.abs(e.med / grenze - 1) < 0.02);
}

// ---------- 10) Reichweite ----------
{
  const g = erstelleGefecht(), T = g.flak.tuerme;
  const gat = T.find((t) => t.typ === 'flak'), schwer = T.find((t) => t.typ === 'schwer');
  const vorher = `${gat.reichweite}/${schwer.reichweite}`;
  B(g, { art: 'reichweite', m: 4000 }); g.schritt(DT, STILL, FB);
  const mitte = `${gat.reichweite}/${schwer.reichweite}`;
  g.flak.setzeReichweite(9000);
  const geklemmt = g.flak.einstellung.reichweite;
  g.flak.setzeReichweite(4000);
  // Panzergranate: Turm 2 von Hand auf Panzer umladen (3 s) — bleibt bei 3000 m, die anderen schweren 4800 m
  B(g, { art: 'munition', munition: 'panzer' }); hand(g, 2);
  for (let k = 0; k < 240; k++) g.schritt(DT, STILL, FB);
  const pz = T.filter((t) => t.typ === 'schwer').map((t) => t.munition + ':' + t.reichweite).join(' ');
  zeile('10 Reichweite Gatling/Großgranate: Standard | 4000', '2500/3000 | 4000/4800', vorher + ' | ' + mitte, vorher === '2500/3000' && mitte === '4000/4800');
  zeile('10 setzeReichweite(9000) geklemmt', '6000', geklemmt, geklemmt === 6000);
  zeile('10 Reichweite 4000: Panzergranate unverändert (Turm 2 von Hand umgeladen)', 'panzer:3000 flak:4800 flak:4800', pz,
    T[2].munition === 'panzer' && T[2].reichweite === WAFFEN_TYP.schwer.panzer.reichweite && T[3].reichweite === 4800);
  g.zuruecksetzen();
  zeile('10 Neustart: Reichweite zurück', '2500/3000', `${gat.reichweite}/${schwer.reichweite}`, gat.reichweite === 2500 && schwer.reichweite === 3000);
}
// Messläufe (je 180 s Gefecht, Bollwerk mit Wellen): weiteste Detonation (zur Schiffsmitte), Abschüsse/min, Rumpf %/min
const mess = [];
for (const rw of [1000, 2500, 4000, 6000]) for (const modus of ['sperrfeuer', 'zielfeuer']) {
  const g = erstelleGefecht(), fb = { ...FB, modus };
  if (rw !== 2500) B(g, { art: 'reichweite', m: rw });
  const d = [];
  const hp0 = g.schiff.z.hp, N = 10800, MIN = N * DT / 60;
  for (let k = 0; k < N; k++) {
    g.schritt(DT, { hebel: 0.4, gieren: k % 1200 < 300 ? 0.4 : 0 }, fb);
    const p = g.schiff.z.pos;
    for (const e of g.flak.ereignisse.detonationen) d.push(Math.hypot(e.pos.x - p.x, e.pos.y - p.y, e.pos.z - p.z));
  }
  d.sort((a, b) => a - b);
  const q = (f) => d[Math.min(d.length - 1, Math.floor(f * d.length))] ?? 0;
  mess.push({ rw, modus, max: q(1 - 1e-9), p99: q(0.99), med: q(0.5), ab: g.zaehler.abschuesse / MIN, rumpf: 100 * (hp0 - g.schiff.z.hp) / hp0 / MIN });
}
for (const m of mess) zeile(`10 Messung ${m.rw} m ${m.modus} (180 s): weiteste | 99 % | Median Detonation · Abschüsse/min · Rumpf %/min`, 'Info',
  `${m.max.toFixed(0)} | ${m.p99.toFixed(0)} | ${m.med.toFixed(0)} m · ${m.ab.toFixed(1)} · −${m.rumpf.toFixed(1)}`, true, false);

// ---------- 11) Neustart, Gleichlauf, Leistung, Panzergranate ----------
function handLauf(g, n = 900) {
  const t = g.flak.tuerme[HT];
  for (let k = 0; k < n; k++) {
    if (k === 100) { hand(g, HT); B(g, { art: 'reichweite', m: 3500 }); }
    if (k >= 110 && k % 15 === 0) richte(g, turmZuWelt(g, t, t.lafette.gier[0] + Math.sin(k * 0.01), 0.3 + 0.2 * Math.cos(k * 0.013)), k % 300 < 200, 700 + k);
    g.schritt(DT, { hebel: 0.5, gieren: k > 400 ? 0.3 : 0 }, FB);
  }
  return g.pruefsumme() + ';' + g.flak.pruefsumme() + ';' + g.zentrale.pruefsumme() + ';' + g.zaehler.schuesse;
}
{
  const a = handLauf(erstelleGefecht()), b = handLauf(erstelleGefecht());
  zeile('11 Gleichlauf: zwei Läufe mit Hand + Reichweite gleich', 'gleich', a === b ? 'gleich' : a + ' ≠ ' + b, a === b);
  const g = erstelleGefecht(); handLauf(g); g.zuruecksetzen();
  const f = erstelleGefecht();
  const gleich = g.pruefsumme() === f.pruefsumme() && g.flak.pruefsumme() === f.flak.pruefsumme() && g.zentrale.pruefsumme() === f.zentrale.pruefsumme()
    && JSON.stringify(g.zentrale.zustand.waffen.hand) === JSON.stringify(f.zentrale.zustand.waffen.hand) && g.flak.einstellung.reichweite === 2500;
  zeile('11 Neustart nach Hand + Reichweite = frische Instanz (Prüfsummen, hand, reichweite)', 'gleich', gleich ? 'gleich' : 'ANDERS', gleich);
  const c = handLauf(g), d = handLauf(erstelleGefecht());
  zeile('11 Lauf nach Neustart = Lauf frisch', 'gleich', c === d ? 'gleich' : 'ANDERS', c === d);
}
{
  // Leistung: Bollwerk mit Wellen, 1800 Takte ohne Hand / mit Dauerfeuer von Hand (36 Leuchtspuren/s)
  const zeit = (mitHand) => {
    const g = erstelleGefecht(), t = g.flak.tuerme[HT];
    if (mitHand) hand(g, HT);
    for (let k = 0; k < 120; k++) g.schritt(DT, STILL, FB);
    const v = rohrWelt(g, t), t0 = performance.now();
    for (let k = 0; k < 1800; k++) { if (mitHand && k % 20 === 0) richte(g, v, true); g.schritt(DT, STILL, FB); }
    return { ms: (performance.now() - t0) / 1800, leucht: g.flak.geschosse.anzahlLeucht };
  };
  const o = zeit(false), m = zeit(true);
  zeile('11 ms/Schritt ohne | mit Hand-Dauerfeuer (Leuchtspur-Granaten in der Luft)', '≤ 1 ms', `${o.ms.toFixed(3)} | ${m.ms.toFixed(3)} (${m.leucht})`, m.ms <= 1, false);
}
{
  // Panzergranate von Hand: feuert nur, wenn das Rohr auf der Richtung liegt (≤ 0,004 rad) — beim Schwenken nicht
  const g = leer(), t = g.flak.tuerme[3];
  B(g, { art: 'munition', munition: 'panzer' });
  hand(g, 3); g.schritt(DT, STILL, FB);
  const v = turmZuWelt(g, t, t.lafette.gier[0] + 1.2, 0.2);
  let schwenk = 0, liegt = 0;
  for (let k = 0; k < 600; k++) {
    if (k % 20 === 0) richte(g, v, true);
    g.schritt(DT, STILL, FB);
    const n = handSchuesse(g, 3);
    if (n) { if (winkel(rohrWelt(g, t), v) > 0.0045) schwenk += n; else liegt += n; }
  }
  zeile('11 Panzergranate von Hand: Schüsse beim Schwenken | auf der Richtung', '0 | > 0', schwenk + ' | ' + liegt + ' (' + t.munition + ')', schwenk === 0 && liegt > 0);
}

const dauer = (performance.now() - START) / 1000;
// R42: Grenze 30 → 40 s — WARUM: die Datei braucht auf dieser Maschine schon ohne R42 29–33 s (Messung PL und Prüfer R42,
// schwankt mit der Last anderer Prozesse); 30 s riss ohne Codeänderung. 40 s lässt Spielraum für Last; eine echte Verlangsamung um ≥ 30 % fällt weiter auf.
zeile('Dauer der ganzen Datei', '≤ 40 s', dauer.toFixed(1) + ' s', dauer <= 40);
console.table(zeilen);
if (harte) { console.log(harte + ' FEHLER'); process.exit(1); }
console.log('hand.mjs: alles ok');
