// ZWECK: Brücken-Variante C „Kommandokanzel“ (R47, Setbauer; Nutzer-Wahl V2 ohne Kinnfenster): dunkle, kompakte Kanzel im
//        Brückenturm des Trägers mit gebogener Glasfront (5 Facetten à 3,2 m, Sehne 13 m, Glas 0,10–3,9 m, oben 15° nach
//        außen). Hinten erhöht (+0,6 m) das Kapitänspodest mit Lehne und Sitz-Schiene um den Tisch (= Kapitänsring), eine
//        Stufe tiefer davor der Lagetisch (gleicher Tisch wie A/B), davor Navigator (Steuerbord-vorn), Waffen (Backbord-vorn)
//        und Technik (Steuerbord-quer) als NIEDRIGE Pulte im Halbkreis zur Scheibe (FORM_FLACH: Oberkante ≤ 1,15 m, Aufsatz
//        ≤ 1,35 m) mit Mittelgang zum Glas. Übersicht und Außen-Schirm an den Seitenwänden, Schadens-Projektion hinter dem
//        Kapitän an der Heckwand. Licht kommt vor allem von draußen und von den Schirmen.
// WARUM Mittelgang und Brüstung 0,10 m (PL R47, Messung Schiffbauer: „Kapitän ≥ 16° nach unten“): vom Kapitänsauge
//        (2,3 m über dem Hauptboden auf dem Ring, z −1,9) reicht der Blick mit 16° Neigung genau über den fernen Tischrand
//        (1,02 > 0,99 m) und durch die Lücke zwischen Navigator- und Waffenpult (≥ 2 m) auf die Brüstung in 7,5 m — die
//        darf dort höchstens 2,3 − 7,5·tan 16° = 0,15 m hoch sein (gebaut: Fensterbank bündig mit der Glas-Unterkante 0,10 m;
//        Pulte flach, Schirmreihe ≤ 1,15 m — Test misst 16,25° geradeaus). Ein Pult in der Mitte (wie im Hufeisen) begrenzte den
//        Blick auf ≈ 8° nach unten, egal wie tief die Brüstung liegt.
// LIEFERT: erstelleRaumC({ renderer, zufall }) → gleiche Rückgabe wie A/B (raum.js, Schnittstelle G) und zusätzlich
//          glas = { netze: [Mesh], facetten: [{ mitte, normal (nach AUSSEN = Blickrichtung durch die Scheibe), breite (Mittel
//          aus Unter-/Oberkante), hoehe (schräg), ecken [lu, ru, ro, lo] (Welt, von innen gesehen) }], nah (m: near der
//          Außenkamera = größter Abstand von einem Auge im Raum bis hinter Glas + Rahmen), nahVon(auge, blick?) → dasselbe für ein
//          Auge (mit blick: größte Tiefe entlang der Kamera-Blickrichtung, je Bild aufrufbar), material } · aussenLicht(staerke 0..2, farbe? sRGB-Hex) → wirksame Stärke (Raum folgt dem Außenlicht;
//          höchstens einmal je Bild bei Änderung aufrufen, wirkt ab dem nächsten aktualisiere) ·
//          kapitaenAuge (Vector3: Kapitän aufrecht auf dem Podest, 2,3 m) ·
//          podest = { hoehe, punkte [[x, z]], hindernisse } · begehbar.boden(x, z) → Bodenhöhe dort (0 | 0,6) ·
//          begehbar.ebenen = [{ hoehe, punkte }] · RAUM_C · GLAS_C · glasPunkt(k, y) (Knick-/Endpunkt k = 0..5 der Front)
// REGEL: wie raum.js (Achsen = Schiff lokal: +Z Bug, +X Backbord, +Y oben; Ursprung = Brückenanker = Boden-Mitte; Augenhöhe
//        1,7 m; feste Lichter 1 Halbkugel + 4 Punkt; je Material ein Netz; kein DOM). Szene setzt keinen background und
//        keinen Nebel: der Innenraum wird ohne Farb-Löschen über das Außenbild gezeichnet (Glasblick). HINTER der Glasfront
//        liegt nichts vom Raum (Brüstung, Sturz, Endwände und Pfosten enden in der Glasebene oder davor — Prüfung per
//        Strahlen in tests/bruecke.mjs). Kein Punktlicht näher als 3 m an der Scheibe (auch nicht im Pendel-Ausschlag).
//        Begehbar ist nur der Hauptboden (bruecke.js läuft mit fester Augenhöhe über y 0): Podest + Treppen sind Kulisse
//        und stehen in begehbar.hindernisse (wie die Galerie in B); den Kapitänsplatz erreicht man mit F vom Hauptboden.
// WARUM Podest als Kulisse: mit fester Augenhöhe 1,7 m über y 0 stünde man auf dem Podest „in der Hocke“ (Auge 1,1 m über
//        dem Podest). Die Sitz-Ansichten des Kapitäns (gebeugt 2,02 m, Draufsicht 3,15 m) passen dagegen genau zu einem
//        Kapitän auf dem Podest (aufrecht 2,3 m). begehbar.boden/ebenen liegen bereit, falls die Laufebene später Stufen kennt.
// WARUM Übersicht, Außen-Schirm und Projektion an Seiten- und Heckwand: vorn ist Glas — ein 4,6-m-Schirm über dem Navigator nähme dem Kapitän genau
//        den Ausblick, den der Nutzer gewählt hat. Der Lagetisch trägt das Lagebild; die Übersicht ist hier Zweitbild.
import * as THREE from 'three';
import {
  werkstatt, baueLagetisch, baueAmbiente, baueProjektion, baueAussenSchirm, kapitaenAugen, schnittstelle, umgebungFuer,
  rundeVerdecker, tischVerdecker, bauePendel, pendelSteuerung, baueSirenen, sirenenSteuerung, streu,
  M, mal, V, TISCH, RING, HUFEISEN, PULT_BREITE, FORM_FLACH,
} from './bausteine.js';
import { FAHRTSTUFEN } from '../../netz/stationsbefehle.js';

const RAD = Math.PI / 180;
/** Raum: halbe Breite hx, Heckwand z heck, Decke, Tischmitte tz, Podest (Höhe, Bogenradius um die Tischmitte, halbe Breite,
 *  Hinterkante podestHinten — dahinter ein Quergang zum Aufzug —, Treppen seitlich bei z treppeZ), Pulte (Winkel in Grad um die Tischmitte, 0 = Heck, + = Steuerbord; Front abstand m vor
 *  der Tischkante), Kapitänsring ±ring (Grad), Kapitänsauge aufrecht (Höhe über dem Hauptboden).
 *  WARUM tz +0,75 und Pulte ±140°/+105° bei 1,2 m: siehe Dateikopf (16°-Blick) — die Pult-Rückseiten bleiben ≥ 0,1 m vor
 *  der Brüstung, die Lücke Navigator | Waffen ist vorn 2,1 m breit. */
export const RAUM_C = {
  hx: 7.5, heck: -5.0, decke: 4.2, auge: 1.7, tz: 0.75,
  podest: 0.6, podestR: 2.25, podestX: 3.3, podestHinten: -3.6, treppeZ: -2.9, ring: 80, kapAuge: 2.3,
  pulte: { navigator: 140, waffen: -140, technik: 105, abstand: 1.2 },
};
/** Glasfront: 5 Facetten (breite m, je knick° gegeneinander), Mittelfacette unten bei z mitteZ, Glas von unten bis oben
 *  (Brüstung darunter, Sturz darüber), oben neigung° nach außen; Pfosten (Breite, Tiefe, Abstand hinter der Glasebene),
 *  Brüstung (Tiefe), nah = near der Außenkamera (m), deckkraft (× Schmutzkarte 0,6…1 → 0,06…0,10). */
export const GLAS_C = {
  facetten: 5, breite: 3.2, knick: 25, mitteZ: 5.6, unten: 0.1, oben: 3.9, neigung: 15,
  pfosten: { b: 0.3, t: 0.28, ab: 0.05 }, bruestung: 0.35, deckkraft: 0.1,
  // R47 (Lichtsetzer-Messung): weiße Scheibe hob Schwarz im Fenster 30 → 62 sRGB (Milchschleier); dunkelgrau 0x5a646e
  // hält die Schmutzstruktur und lässt das All dunkel (74/71/81 ohne → 73/72/82 mit Scheibe).
  farbe: 0x5a646e,
  /** Zuschlag auf nah: Außenhaut des Turmkopfs (senkrechtes Glasband + Rahmen) liegt bis so weit vor dem Innenglas (m). */
  aussenHaut: 0.6,
};
/** Raum folgt dem Außenlicht (aussenLicht(staerke 0..2, farbe)): Halbkugel-Stärke + staerke·je, Farbe mischt mit
 *  min(1, staerke·mischen) zur Außenfarbe (Standard warm: naher Flak-Blitz), Boden-Farbe zu boden × davon. Deckel 30. */
export const AUSSEN_LICHT = { je: 1.2, mischen: 0.6, boden: 0.4, max: 2, farbe: 0xff8a3c };

// ---------- Glasfront-Geometrie (rein rechnerisch, auch für Tests) ----------
const NF = GLAS_C.facetten, TANW = Math.tan(GLAS_C.neigung * RAD);
/** Facette j (0 = Backbord außen … 4 = Steuerbord außen): Gier der Außennormalen. */
const THETA = [...Array(NF).keys()].map((j) => ((NF - 1) / 2 - j) * GLAS_C.knick * RAD);
const NRM = THETA.map((t) => [Math.sin(t), Math.cos(t)]);     // waagrechte Außennormale (x, z)
const TAN = THETA.map((t) => [-Math.cos(t), Math.sin(t)]);    // Laufrichtung Backbord → Steuerbord
/** Unterkante der Glasfront (Brüstungslinie) — Punkte Q[0..5] (x, z). */
const Q = (() => {
  const q = [], m = (NF - 1) / 2, b = GLAS_C.breite;
  q[m] = [b / 2, GLAS_C.mitteZ];                               // linkes Ende der Mittelfacette
  for (let k = m - 1; k >= 0; k--) q[k] = [q[k + 1][0] - TAN[k][0] * b, q[k + 1][1] - TAN[k][1] * b];
  for (let k = m + 1; k <= NF; k++) q[k] = [q[k - 1][0] + TAN[k - 1][0] * b, q[k - 1][1] + TAN[k - 1][1] * b];
  return q;
})();
/** Gehrung je Punkt: Versatz, der in BEIDEN anliegenden Glasebenen um 1 m nach außen führt (Endpunkte: nur ihre Facette). */
const GEHRUNG = Q.map((_, k) => {
  if (k === 0) return NRM[0];
  if (k === NF) return NRM[NF - 1];
  const a = NRM[k - 1], b = NRM[k], d = 1 + a[0] * b[0] + a[1] * b[1];
  return [(a[0] + b[0]) / d, (a[1] + b[1]) / d];
});
const versatz = (y) => (y - GLAS_C.unten) * TANW;
/** Punkt k (0..5) der Glasfront auf Höhe y (in der geneigten Glasebene, also auch unter/über dem Glas). */
export function glasPunkt(k, y, ziel = new THREE.Vector3()) {
  const o = versatz(y), g = GEHRUNG[k];
  return ziel.set(Q[k][0] + g[0] * o, y, Q[k][1] + g[1] * o);
}
/** Endwand: Schnitt der verlängerten Außenfacette mit der Seitenwand (s = +1 Backbord, −1 Steuerbord) auf Höhe y. */
function endPunkt(s, y) {
  const k = s > 0 ? 0 : NF, j = s > 0 ? 0 : NF - 1, e = glasPunkt(k, y);
  const dir = s > 0 ? [-TAN[j][0], -TAN[j][1]] : [TAN[j][0], TAN[j][1]]; // von der Glaskante weg zur Seitenwand
  const t = (s * RAUM_C.hx - e.x) / dir[0];
  return new THREE.Vector3(s * RAUM_C.hx, y, e.z + dir[1] * t);
}
/** Glasebene j: Außennormale (3D) und ein Punkt. */
const glasNormale = (j) => new THREE.Vector3(NRM[j][0] * Math.cos(GLAS_C.neigung * RAD), -Math.sin(GLAS_C.neigung * RAD), NRM[j][1] * Math.cos(GLAS_C.neigung * RAD));

/** Schmutzkarte der Scheibe (RGBA, 5 Facetten nebeneinander, u = (j + a)/5): Farbe grau-blau, Alpha 0,6…1 (× Deckkraft).
 *  Schlieren (schräge Wischspuren), Ränder dichter, Kratzer, Staub in den unteren Ecken, am unteren Rand ein schwacher
 *  Schimmer der Schirmfarben (fest gemalt — keine echte Spiegelung). Fester Startwert (streu) → gleiches Bild. */
function schmutzKarte() {
  const B = 640, H = 128, d = new Uint8Array(B * H * 4);
  const rausch = (x, y, s) => {             // Wertrauschen (bilinear, Gitter s px)
    const gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
    const h = (i, j) => streu(i * 7919 + j * 104729 + 17);
    const a = h(gx, gy) + (h(gx + 1, gy) - h(gx, gy)) * fx, b = h(gx, gy + 1) + (h(gx + 1, gy + 1) - h(gx, gy + 1)) * fx;
    return a + (b - a) * fy;
  };
  const kratzer = [];
  for (let i = 0; i < 26; i++) kratzer.push({ x: streu(i * 31 + 3) * B, y: 10 + streu(i * 37 + 5) * (H - 20), l: 8 + streu(i * 41 + 7) * 30, w: (streu(i * 43 + 9) - 0.5) * 0.8 });
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const a = (x % (B / NF)) / (B / NF), v = y / (H - 1);   // a quer je Facette, v 0 unten → 1 oben
    let alpha = 0.6;
    alpha += 0.12 * Math.max(0, rausch(x + y * 0.6, y, 22) - 0.45) * 2;                     // Schlieren
    alpha += 0.25 * Math.max(0, 1 - Math.min(a, 1 - a, v * 0.5, (1 - v) * 0.5) / 0.04);     // Ränder
    alpha += 0.3 * Math.max(0, 1 - Math.hypot(Math.min(a, 1 - a) / 0.18, v / 0.2)) * rausch(x, y, 4); // Staub unten
    let r = 0.62, g = 0.7, b = 0.78;
    const glim = Math.max(0, 1 - v / 0.07);                                                    // Schirm-Schimmer unten
    if (glim > 0) { r += (0.55 - r) * glim * 0.6; g += (0.95 - g) * glim * 0.6; b += (0.6 - b) * glim * 0.6; alpha += 0.1 * glim; }
    const i = (y * B + x) * 4;
    d[i] = Math.round(r * 255); d[i + 1] = Math.round(g * 255); d[i + 2] = Math.round(b * 255); d[i + 3] = Math.round(Math.min(1, alpha) * 255);
  }
  for (const k of kratzer) for (let s = 0; s < k.l; s++) {
    const x = Math.round(k.x + s), y = Math.round(k.y + s * k.w);
    if (y < 0 || y >= H) continue;
    const i = (y * B + ((x % B) + B) % B) * 4; d[i + 3] = Math.max(d[i + 3], 240);
  }
  const t = new THREE.DataTexture(d, B, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function erstelleRaumC({ renderer, zufall = Math.random }) {
  const rnd = zufall;
  const W = werkstatt();
  const { T, MAT, KACHEL, dazu, kasten, zylinder, rohr, ebene, grundriss, inM, statusReihe, hindernisse, rund3, weltBox } = W;
  const szene = new THREE.Scene();
  szene.name = 'bruecke';
  // KEIN szene.background und KEIN Nebel (REGEL: Innenraum wird über das Außenbild gezeichnet)
  const { hx: HX, heck: HECK, decke: DECKE, tz: TZ, podest: PH, podestR: PR, podestX: PX, podestHinten: PHI } = RAUM_C;
  const funken = [], rauch = [];
  const verdecker = [];

  /** Konvexes Vieleck (Vector3[]) als Fläche; Normale zur Seite innen (Vector3). */
  const flaeche = (art, pts, innen) => {
    const pos = [];
    for (let i = 1; i + 1 < pts.length; i++) pos.push(pts[0], pts[i], pts[i + 1]);
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0]));
    const arr = [];
    for (let i = 0; i < pos.length; i += 3) { const [a, b, c] = n.dot(innen) >= 0 ? [pos[i], pos[i + 1], pos[i + 2]] : [pos[i], pos[i + 2], pos[i + 1]]; arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(arr.length / 3 * 2).fill(0), 2));
    g.computeVertexNormals();
    return dazu(art, g);
  };
  /** Kasten mit Achsen (Einheitsvektoren lang, quer, tief) und Mitte. */
  const kastenAchsen = (art, mitte, lang, quer, tief, l, b, t) => {
    const m = new THREE.Matrix4().makeBasis(quer, lang, tief).setPosition(mitte);
    return kasten(art, b, l, t, m);
  };

  // ---------- Glasfront: Brüstung, Pfosten, Sturz, Endwände, Scheibe ----------
  const GU = GLAS_C.unten, GO = GLAS_C.oben;
  // Brüstung (0 … GU) hinter der Brüstungslinie, Tiefe GLAS_C.bruestung; Fensterbank bündig mit der Glasunterkante
  {
    // Außenkante auf y 0 in der Glasebene (die neigt nach außen) → die senkrechte Brüstung bleibt überall innen
    const aussen = Q.map((_, k) => { const p = glasPunkt(k, 0); return [p.x, p.z]; });
    const innen = Q.map(([x, z], k) => [x - GEHRUNG[k][0] * GLAS_C.bruestung, z - GEHRUNG[k][1] * GLAS_C.bruestung]);
    grundriss('pult', [...aussen, ...innen.reverse()], 0, GU);
    const bankA = Q.map(([x, z], k) => [x - GEHRUNG[k][0] * 0.005, z - GEHRUNG[k][1] * 0.005]);
    const bankI = Q.map(([x, z], k) => [x - GEHRUNG[k][0] * (GLAS_C.bruestung + 0.04), z - GEHRUNG[k][1] * (GLAS_C.bruestung + 0.04)]);
    grundriss('rahmen', [...bankA, ...bankI.reverse()], GU - 0.02, GU);   // bündig mit der Glas-Unterkante (16°-Blick)
    // Leuchtband an der Brüstung (Alarmfarbe) — mittig auf der Stirn der niedrigen Brüstung, je Facette
    for (let j = 0; j < NF; j++) {
      const ab = GLAS_C.bruestung + 0.006, y = GU / 2;
      const p0 = V(Q[j][0] - GEHRUNG[j][0] * ab, y, Q[j][1] - GEHRUNG[j][1] * ab);
      const p1 = V(Q[j + 1][0] - GEHRUNG[j + 1][0] * ab, y, Q[j + 1][1] - GEHRUNG[j + 1][1] * ab);
      const quer = new THREE.Vector3().subVectors(p1, p0), l = quer.length() - 0.4; quer.normalize();
      kastenAchsen('band', p0.clone().lerp(p1, 0.5), V(0, 1, 0), quer, V(-NRM[j][0], 0, -NRM[j][1]), 0.03, l, 0.012);
    }
  }
  // Pfosten an den Knicken (schwere Stahlprofile mit Nieten) und an den Glasenden — Außenfläche ab hinter der Glasebene
  const pfostenBoxen = [];
  for (let k = 0; k <= NF; k++) {
    const P = GLAS_C.pfosten, a = glasPunkt(k, 0), b = glasPunkt(k, DECKE);
    const lang = b.clone().sub(a).normalize();
    const g = GEHRUNG[k], gl = Math.hypot(g[0], g[1]);
    const nach = V(-g[0] / gl, 0, -g[1] / gl);                  // nach innen (waagrecht)
    const tief = nach.clone().addScaledVector(lang, -nach.dot(lang)).normalize();
    const quer = new THREE.Vector3().crossVectors(lang, tief).normalize();
    const mitte = a.clone().lerp(b, 0.5).addScaledVector(tief, P.ab + P.t / 2);
    const lg = a.distanceTo(b);
    kastenAchsen('spanten', mitte, lang, quer, tief, lg, P.b, P.t);
    // Deckleiste innen + Nieten (2 Reihen)
    const innenM = mitte.clone().addScaledVector(tief, P.t / 2 + 0.006);
    kastenAchsen('rahmen', innenM, lang, quer, tief, lg, P.b * 0.6, 0.012);
    for (let y = 0.3; y < DECKE - 0.2; y += 0.32) for (const s of [-1, 1]) {
      const p = a.clone().lerp(b, y / DECKE).addScaledVector(tief, P.ab + P.t + 0.014).addScaledVector(quer, s * P.b * 0.38);
      kastenAchsen('metall', p, lang, quer, tief, 0.024, 0.024, 0.012);
    }
    const box = new THREE.Box3();
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) box.expandByPoint(mitte.clone().addScaledVector(lang, sy * lg).addScaledVector(quer, sx * P.b).addScaledVector(tief, sz * P.t));
    pfostenBoxen.push(box);
    // Funken-Anker: Deckleiste in 3,2 m Höhe (Kurzschluss der Scheibenheizung)
    funken.push({ pos: a.clone().lerp(b, 3.2 / DECKE).addScaledVector(tief, P.ab + P.t + 0.012), normal: tief.clone() });
  }
  // Glasrahmen oben (innen, unter dem Sturz) je Facette
  for (let j = 0; j < NF; j++) {
    const a = glasPunkt(j, GO + 0.06), b = glasPunkt(j + 1, GO + 0.06), quer = b.clone().sub(a);
    const l = quer.length(); quer.normalize();
    const n = glasNormale(j), tief = n.clone().negate(), lang = new THREE.Vector3().crossVectors(tief, quer).normalize();
    kastenAchsen('rahmen', a.clone().lerp(b, 0.5).addScaledVector(tief, 0.02 + 0.07), lang.multiplyScalar(Math.sign(lang.y) || 1), quer, tief, 0.14, l, 0.14);
  }
  // Sturz (Glasoberkante bis Decke) und Endwände — in der Glasebene (nichts dahinter)
  for (let j = 0; j < NF; j++) {
    const inn = glasNormale(j).negate();
    flaeche('wand', [glasPunkt(j, GO), glasPunkt(j + 1, GO), glasPunkt(j + 1, DECKE), glasPunkt(j, DECKE)], inn);
  }
  for (const s of [1, -1]) {
    const j = s > 0 ? 0 : NF - 1, k = s > 0 ? 0 : NF, inn = glasNormale(j).negate();
    flaeche('wand', [glasPunkt(k, 0), endPunkt(s, 0), endPunkt(s, DECKE), glasPunkt(k, DECKE)], inn);
  }
  // Scheibe: EIN Netz, 5 Trapeze (Knick zu Knick, die Pfosten decken die Stöße), UV je Facette ein Fünftel der Schmutzkarte
  T.glasSchmutz = schmutzKarte();
  const glasMat = new THREE.MeshBasicMaterial({
    map: T.glasSchmutz, color: GLAS_C.farbe, transparent: true, opacity: GLAS_C.deckkraft, depthWrite: false, side: THREE.DoubleSide,
  });
  glasMat.name = 'glas:scheibe';
  const facetten = [];
  {
    const pos = [], nor = [], uv = [];
    for (let j = 0; j < NF; j++) {
      const lu = glasPunkt(j, GU), ru = glasPunkt(j + 1, GU), ro = glasPunkt(j + 1, GO), lo = glasPunkt(j, GO);
      const n = glasNormale(j), inn = n.clone().negate();
      const u0 = j / NF, u1 = (j + 1) / NF;
      for (const [p, u, v] of [[lu, u0, 0], [ru, u1, 0], [ro, u1, 1], [lu, u0, 0], [ro, u1, 1], [lo, u0, 1]]) { pos.push(p.x, p.y, p.z); nor.push(inn.x, inn.y, inn.z); uv.push(u, v); }
      const mitte = lu.clone().add(ru).add(ro).add(lo).multiplyScalar(0.25);
      facetten.push({ mitte, normal: n, breite: (lu.distanceTo(ru) + lo.distanceTo(ro)) / 2, hoehe: lu.distanceTo(lo), ecken: [lu, ru, ro, lo] });
    }
    // Wickelreihenfolge: von innen gegen den Uhrzeigersinn (Normale innen) — DoubleSide zeichnet ohnehin beide Seiten
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const scheibe = new THREE.Mesh(g, glasMat);
    scheibe.name = 'glas:scheibe'; scheibe.renderOrder = 10; scheibe.matrixAutoUpdate = false;
    // WARUM renderOrder 10: durchsichtig und ohne Tiefe schreiben → zuletzt, damit Pfosten/Pulte davor nicht übermalt werden
    szene.add(scheibe);
    facetten.netz = scheibe;
  }

  // ---------- Hülle: Boden, Decke, Seiten- und Heckwand ----------
  const E0 = [endPunkt(1, 0), endPunkt(-1, 0)], ED = [endPunkt(1, DECKE), endPunkt(-1, DECKE)];
  {
    // Boden bis zur Glasebene (auf y 0) und zur Endwand — WARUM nicht bis zur Brüstungslinie: die liegt 0,13 m vor der
    // geneigten Glasebene, der Boden ragte sonst unter der Brüstung „hinter das Glas“
    const rand = [[HX, HECK], [HX, E0[0].z], ...[...Array(NF + 1).keys()].map((k) => { const p = glasPunkt(k, 0); return [p.x, p.z]; }), [-HX, E0[1].z], [-HX, HECK]];
    const g = new THREE.ShapeGeometry(new THREE.Shape(rand.map(([x, z]) => new THREE.Vector2(x, -z))));
    dazu('boden', g, new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    const oben = [[HX, HECK], [HX, ED[0].z], ...[...Array(NF + 1).keys()].map((k) => { const p = glasPunkt(k, DECKE); return [p.x, p.z]; }), [-HX, ED[1].z], [-HX, HECK]];
    const gd = new THREE.ShapeGeometry(new THREE.Shape(oben.map(([x, z]) => new THREE.Vector2(x, z))));
    dazu('spanten', gd, M(0, DECKE, 0, Math.PI / 2));
  }
  for (const s of [1, -1]) flaeche('wand', [V(s * HX, 0, HECK), V(s * HX, 0, E0[s > 0 ? 0 : 1].z), V(s * HX, DECKE, ED[s > 0 ? 0 : 1].z), V(s * HX, DECKE, HECK)], V(-s, 0, 0));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, HECK));
  // Fußleisten, Wandgurt (3,0 m), Leuchtband (0,2 m) an Seiten- und Heckwand
  for (const s of [1, -1]) {
    const z1 = E0[s > 0 ? 0 : 1].z, l = z1 - HECK;
    kasten('spanten', 0.06, 0.15, l, M(s * (HX - 0.03), 0.075, (HECK + z1) / 2));
    kasten('spanten', 0.1, 0.2, l - 0.1, M(s * (HX - 0.05), 3.0, (HECK + z1) / 2 - 0.05));
    kasten('band', 0.02, 0.045, l - 0.2, M(s * (HX - 0.012), 0.2, (HECK + z1) / 2 - 0.1));
    // Steifen
    for (let z = HECK + 1.2; z < z1 - 0.4; z += 1.9) kasten('spanten', 0.16, DECKE, 0.16, M(s * (HX - 0.08), DECKE / 2, z));
  }
  kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, HECK + 0.03));
  kasten('spanten', 2 * HX - 0.1, 0.2, 0.1, M(0, 3.0, HECK + 0.05));
  // Deckenträger quer (nur über dem hinteren Raum: über dem Kapitän liegen sie oberhalb jeder Sichtlinie zur Glasoberkante)
  // WARUM nur bis x ±6,0: an den Seitenwänden hängen Übersicht und Außen-Schirm bis 4,05 m hoch
  for (const z of [-4.0, -1.6]) kasten('spanten', 12.0, 0.3, 0.28, M(0, DECKE - 0.15, z));

  // ---------- Rohre unter der Decke an den Seitenwänden (enden vor der Glasfront) ----------
  for (const s of [1, -1]) {
    // WARUM dicht an der Wand (x 7,3): Übersicht und Außen-Schirm hängen davor (Rückseite x ≤ 7,09)
    for (const p of [{ x: 7.3, y: 3.75, r: 0.11, iso: true }, { x: 7.38, y: 4.02, r: 0.06 }]) {
      rohr('rohre', p.r, V(s * p.x, p.y, HECK), V(s * p.x, p.y, -0.3), 14);
      for (const z of [HECK + 1.0, -1.6]) rohr('rahmen', p.r + 0.02, V(s * p.x, p.y, z - 0.035), V(s * p.x, p.y, z + 0.035), 14);
      if (p.iso) for (let z = HECK + 0.5; z <= -0.8; z += 1) rohr('kabel', p.r + 0.008, V(s * p.x, p.y, z - 0.015), V(s * p.x, p.y, z + 0.015), 14);
      kasten('rahmen', 0.24, 0.24, 0.04, M(s * (HX - 0.12), p.y, -0.32));                            // Wanddurchführung (Abschluss)
    }
    funken.push({ pos: V(s * 7.3, 3.75 - 0.11, HECK + 0.8), normal: V(0, -1, 0) });
    rauch.push({ pos: V(s * 7.3, 3.75 - 0.135, HECK + 0.5), normal: V(0, -1, 0) });
  }

  // ---------- Kapitänspodest (+0,6 m, Kulisse), Lehne, Sitz-Schiene, Treppen ----------
  const podestPunkte = (() => {
    const p = [[PX, PHI], [PX, TZ], [PR, TZ]];
    const N = 24;
    for (let i = 1; i < N; i++) { const a = Math.PI / 2 - i * Math.PI / N; p.push([PR * Math.cos(a), TZ - PR * Math.sin(a)]); } // Bogen um die Tischmitte (vorn)
    p.push([-PR, TZ], [-PX, TZ], [-PX, PHI]);
    return p;
  })();
  // Bogen: von (+PR, TZ) über (0, TZ − PR) nach (−PR, TZ) — die Bogenkante zeigt zum Tisch
  grundriss('pult', podestPunkte, 0, PH - 0.004);
  {
    const g = new THREE.ShapeGeometry(new THREE.Shape(podestPunkte.map(([x, z]) => new THREE.Vector2(x, -z))));
    dazu('boden', g, new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, PH, 0)));
  }
  // Podestrand: Warnkante oben, Leuchtband unten (Alarmfarbe) entlang Bogen und Vorderkante
  {
    const kante = [...podestPunkte, podestPunkte[0]];
    for (let i = 0; i + 1 < kante.length; i++) {
      const a = V(kante[i][0], 0, kante[i][1]), b = V(kante[i + 1][0], 0, kante[i + 1][1]);
      const quer = b.clone().sub(a), l = quer.length(); quer.normalize();
      const aussen = V(quer.z, 0, -quer.x);                       // nach vorn/außen (vom Podest weg)
      const mid = a.clone().lerp(b, 0.5);
      kastenAchsen('warn', mid.clone().setY(PH - 0.025).addScaledVector(aussen, 0.012), V(0, 1, 0), quer, aussen, 0.05, l + 0.002, 0.03);
      kastenAchsen('band', mid.clone().setY(0.12).addScaledVector(aussen, 0.006), V(0, 1, 0), quer, aussen, 0.035, Math.max(0.01, l - 0.02), 0.012);
    }
  }
  // Lehne (gepolsterter Rohrbügel) auf dem Podest entlang des Bogens, ±RING_C; Pfosten alle 20°
  const RING_C = RAUM_C.ring * RAD, LEHNE_R = PR + 0.13, LEHNE_Y = PH + 0.95;
  const bogen = (r, w, y) => V(-Math.sin(w) * r, y, TZ - Math.cos(w) * r);
  for (let i = 0; i < 16; i++) {
    const w0 = -RING_C + 2 * RING_C * i / 16, w1 = -RING_C + 2 * RING_C * (i + 1) / 16;
    rohr('kabel', 0.045, bogen(LEHNE_R, w0, LEHNE_Y), bogen(LEHNE_R, w1, LEHNE_Y), 12);           // Polster
    rohr('metall', 0.016, bogen(LEHNE_R, w0, LEHNE_Y - 0.4), bogen(LEHNE_R, w1, LEHNE_Y - 0.4), 8); // Knieholm
  }
  for (let w = -RING_C; w <= RING_C + 1e-6; w += 20 * RAD) rohr('metall', 0.025, bogen(LEHNE_R, w, PH), bogen(LEHNE_R, w, LEHNE_Y), 8);
  // Verdecker der Lehne: je 20°-Abschnitt ein Kasten um Polster, Holm und Pfosten
  const lehneBoxen = [];
  for (let w = -RING_C; w < RING_C - 1e-6; w += 20 * RAD) {
    const b = new THREE.Box3();
    for (const ww of [w, Math.min(RING_C, w + 20 * RAD)]) for (const dr of [-0.05, 0.05]) b.expandByPoint(bogen(LEHNE_R + dr, ww, PH)).expandByPoint(bogen(LEHNE_R + dr, ww, LEHNE_Y + 0.05));
    lehneBoxen.push(b);
  }
  // Sitz-Schiene: zwei Laufschienen im Podestboden auf dem Kapitänsring (r = RING.radius ± 0,12)
  for (const dr of [-0.12, 0.12]) for (let i = 0; i < 16; i++) {
    const w0 = -RING_C + 2 * RING_C * i / 16, w1 = -RING_C + 2 * RING_C * (i + 1) / 16;
    const a = bogen(RING.radius + dr, w0, PH + 0.01), b = bogen(RING.radius + dr, w1, PH + 0.01);
    const quer = b.clone().sub(a), l = quer.length(); quer.normalize();
    kastenAchsen('metall', a.clone().lerp(b, 0.5), V(0, 1, 0), quer, V(quer.z, 0, -quer.x), 0.02, l + 0.004, 0.05);
  }
  // Anlehnsitz in Grundstellung (0° = Heck): Schlitten auf der Schiene, Säule, schräge Sitzfläche, Rückenpolster
  // WARUM fest: bruecke.js bewegt nur die Kamera; der Sitz steht dort, wo der Kapitän beim Einsteigen meist ankommt.
  {
    const b0 = M(0, PH, TZ - RING.radius - 0.28, 0, 0);
    kasten('rahmen', 0.5, 0.06, 0.34, mal(b0, M(0, 0.03, 0)));
    zylinder('metall', 0.04, 0.62, mal(b0, M(0, 0.37, 0)), 12);
    kasten('kabel', 0.46, 0.08, 0.3, mal(b0, M(0, 0.7, 0.02, -0.35)));
    kasten('kabel', 0.44, 0.34, 0.07, mal(b0, M(0, 0.98, -0.15, 0.12)));
    verdecker.push(weltBox(b0, -0.26, 0.26, 0, 1.17, -0.22, 0.2));
  }
  // Treppen seitlich am Podest (3 Stufen, Kulisse) mit Sperrbügel — WARUM gesperrt: siehe Dateikopf (feste Augenhöhe)
  for (const s of [1, -1]) {
    const z0 = RAUM_C.treppeZ;
    for (let i = 0; i < 3; i++) {
      const h = PH - i * PH / 3, x0 = PX + i * 0.28;
      kasten('pult', 0.28, h, 1.1, M(s * (x0 + 0.14), h / 2, z0));
      kasten('warn', 0.28, 0.012, 1.1, M(s * (x0 + 0.14), h + 0.006, z0));
    }
    const xf = PX + 0.86;
    for (const z of [z0 - 0.52, z0 + 0.52]) rohr('metall', 0.022, V(s * xf, 0, z), V(s * xf, 0.95, z), 8);
    rohr('warn', 0.025, V(s * xf, 0.85, z0 - 0.52), V(s * xf, 0.85, z0 + 0.52), 8);
    hindernisse.push(rund3({ minX: s > 0 ? PX : -(xf + 0.03), maxX: s > 0 ? xf + 0.03 : -PX, minZ: z0 - 0.56, maxZ: z0 + 0.56 }));
    verdecker.push(new THREE.Box3(V(s > 0 ? PX : -(xf + 0.03), 0, z0 - 0.56), V(s > 0 ? xf + 0.03 : -PX, 0.96, z0 + 0.56)));
  }
  // Podest als Hindernis: Streifen in x (WARUM Streifen: die Bogenkante ist rund; Abweichung ≤ halbe Streifenbreite,
  // immer zur sicheren Seite — Lücke Tisch ↔ Podest ist ohnehin nicht begehbar)
  {
    for (let x = -PX; x < PX - 1e-9; x += 0.25) {
      const a = x, b = Math.min(PX, x + 0.25), xa = Math.min(Math.abs(a), Math.abs(b)) === 0 && a < 0 && b > 0 ? 0 : Math.max(Math.abs(a), Math.abs(b));
      const zf = xa >= PR ? TZ : TZ - Math.sqrt(PR * PR - xa * xa);
      hindernisse.push(rund3({ minX: a, maxX: b, minZ: PHI, maxZ: zf }));
    }
  }

  // ---------- Glasfront + Endwände als Hindernis (Streifen in x bis vor die Brüstung) ----------
  {
    const innenLinie = Q.map(([x, z], k) => [x - GEHRUNG[k][0] * GLAS_C.bruestung, z - GEHRUNG[k][1] * GLAS_C.bruestung]);
    const vorn = (x) => {                         // kleinste z der Raumgrenze vorn bei x (Brüstung innen bzw. Endwand)
      const ax = Math.abs(x), pts = innenLinie;                // symmetrisch: Backbord-Hälfte (x > 0) reicht
      // Endwand: Gerade von endPunkt(0) zur Brüstungs-Innenkante am Glasende
      const e = endPunkt(1, 0), g0 = pts[0];
      if (ax >= g0[0]) return e.z + (g0[1] - e.z) * (RAUM_C.hx - ax) / (RAUM_C.hx - g0[0]);
      for (let k = 0; k < NF; k++) {
        const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
        if (ax <= x0 + 1e-9 && ax >= x1 - 1e-9) return z0 + (z1 - z0) * (x0 - ax) / (x0 - x1 || 1);
      }
      return pts[(NF - 1) / 2][1];
    };
    for (let x = -HX; x < HX - 1e-9; x += 0.25) {
      const b = Math.min(HX, x + 0.25);
      hindernisse.push(rund3({ minX: x, maxX: b, minZ: Math.min(vorn(x), vorn(b), vorn((x + b) / 2)), maxZ: GLAS_C.mitteZ + 1.5 }));
    }
  }

  // ---------- Lagetisch + Kapitänspult (gleich wie A/B, eine Stufe tiefer = Hauptboden) ----------
  const kap = baueLagetisch(W, { tz: TZ });

  // ---------- Pulte im Halbkreis (FORM_FLACH): Navigator Steuerbord-vorn, Waffen Backbord-vorn, Technik Steuerbord-quer ----------
  const huf = baueHalbkreis(W, { tz: TZ, funken });
  const { nav, waf, tec } = huf;

  // ---------- Pendelleuchten (wie A an der Decke, Körper auf 3,2 m): Backbord über dem Waffen-Bediener, Steuerbord über dem
  // Navigator (je 0,2 m hinter dem Stand), Heck über dem Podest neben dem Kapitän (Backbord, aus den Blicklinien zur
  // Projektion). WARUM dort: auch im vollen Ausschlag ≥ 3 m von jeder
  // Glasfacette und seitlich der Blicklinien des Kapitäns zur Scheibe; der Mittelgang bleibt frei.
  const LEUCHTE_Y = 3.2;
  const ueberBediener = (st) => { const d = V(st.blick.x - st.stand.x, 0, st.blick.z - st.stand.z).normalize(); return st.stand.clone().addScaledVector(d, -0.2); };
  const pW = ueberBediener(waf), pN = ueberBediener(nav);
  const pendel = bauePendel(W, szene, {
    orte: [[pW.x, pW.z, RAUM_C.pulte.waffen * RAD + Math.PI / 2], [pN.x, pN.z, RAUM_C.pulte.navigator * RAD + Math.PI / 2], [2.4, TZ - 2.75, Math.PI / 2]],
    deckeBei: () => DECKE, licht: V(0, LEUCHTE_Y - 0.15 - DECKE, 0), koerperOben: LEUCHTE_Y + 0.1 - DECKE,
    bau: () => {
      const y = LEUCHTE_Y - DECKE, d = 1.0, w = 0.3, knoten = y + 0.45;
      kasten('spanten', w + 0.08, 0.1, d + 0.08, M(0, y + 0.05, 0));
      ebene('lampe0', w, d, M(0, y - 0.001, 0, Math.PI / 2));
      rohr('spanten', 0.014, V(0, knoten, 0), V(0, 0, 0), 6);
      for (const s of [1, -1]) rohr('spanten', 0.009, V(0, y + 0.1, s * d / 3), V(0, knoten, 0), 6);
    },
  });

  // ---------- Tischleuchte (Spot von oben, Gruppe 3) ----------
  zylinder('spanten', 0.38, 0.1, M(0, 3.86, TZ), 32);
  dazu('lampe3', new THREE.CircleGeometry(0.3, 32), M(0, 3.809, TZ, Math.PI / 2));
  rohr('spanten', 0.03, V(0, 3.91, TZ), V(0, DECKE, TZ), 8);

  // ---------- Übersicht an der Backbord-Wand (Zweitbild, wandparallel) ----------
  // WARUM wandparallel statt zum Kapitän gedreht: gedreht stand die Gehäuse-Ecke in den Wandrohren; vom Kapitän (≈ 7 m
  // quer) und vom Eingang liegt die Normale ohnehin ≥ 0,9 zum Blick.
  const { kapAuge } = kapitaenAugen(TZ);
  const UE_C = { b: 3.6, unten: 1.95, x: 6.95, z: -1.2 };
  const UE = { b: UE_C.b, h: UE_C.b * 9 / 16 };
  const ueM = M(UE_C.x, UE_C.unten + UE.h / 2, UE_C.z, 0, -Math.PI / 2);      // Bildseite → −X (Raum), Bild-rechts → Bug
  kasten('rahmen', UE.b + 0.14, UE.h + 0.14, 0.12, mal(ueM, M(0, 0, -0.075)));
  kasten('spanten', UE.b - 0.2, 0.08, 0.04, mal(ueM, M(0, -UE.h / 2 - 0.03, -0.02)));
  for (const s of [1, -1]) for (const sy of [0.6, -0.6]) {             // Ausleger zur Wand
    const p = inM(ueM, s * UE.b * 0.38, sy * UE.h / 2, -0.135);
    rohr('spanten', 0.035, p, V(HX - 0.02, p.y, p.z), 10);
  }
  const uebersicht = new THREE.Mesh(new THREE.PlaneGeometry(UE.b, UE.h), W.schirmMat('gruen'));
  mal(ueM, M(0, 0, 0.002)).decompose(uebersicht.position, uebersicht.quaternion, uebersicht.scale);
  uebersicht.name = 'uebersicht';
  funken.push({ pos: inM(ueM, -1.2, -UE.h / 2 - 0.07, -0.075), normal: V(0, -1, 0) });

  // ---------- Außen-Schirm an der Steuerbord-Wand (Gegenstück zur Übersicht), Ausleger zur Wand ----------
  const aussen = baueAussenSchirm(W, { mitte: V(-6.8, 2.85, UE_C.z), auge: kapAuge });
  for (const lx of [1.05, -1.05]) for (const ly of [0.55, -0.55]) {
    const p = aussen.rueck(lx, ly);
    rohr('spanten', 0.035, p, V(-HX + 0.02, p.y, p.z), 10);
  }

  // ---------- Schadens-Projektion über dem Quergang an der Heckwand, zum Kapitän gedreht (er dreht sich dafür um) ----------
  // WARUM dort: Seitenwände tragen Übersicht und Außen-Schirm — in einer Ecke läge die Projektion in den Sichtlinien vom
  // Eingang zu einem der beiden; mittig hinten kreuzt sie keine, und Ring wie Eingang sehen die Bildseite.
  const PROJ_C = { mitte: [0, 2.95, HECK + 0.6], breite: 3.3, vor: 0.85, ueber: 0.1, seit: 0 };
  const proj = baueProjektion(W, { mitte: V(...PROJ_C.mitte), auge: kapAuge, breite: PROJ_C.breite, vor: PROJ_C.vor, ueber: PROJ_C.ueber, seit: PROJ_C.seit, deckeBei: () => DECKE, karte: T.schaden });

  // ---------- Drehsirenen unter der Decke über dem Podest, beidseits hinter dem Kapitän ----------
  // WARUM dort: das Sirenenlicht kreist mit 1,5 m um die Mitte der Sirenen — die muss ≥ 1,9 m vor der Heckwand liegen
  // (sonst läuft es durch die Wand und verliert den Takt); an den Seiten stünden sie in den Blicklinien zu Übersicht und
  // Außen-Schirm.
  const sirenen = baueSirenen(W, szene, { orte: [V(2.0, 3.5, HECK + 2.1), V(-2.0, 3.5, HECK + 2.1)], deckeBei: () => DECKE });

  // ---------- Heck: Aufzug/Panzertür (Quergang hinter dem Podest), Schränke an den Seitenwänden, Lagebretter, Lüftung ----------
  // WARUM Tür im Quergang: vom Eingang liegen Übersicht (Backbord-Wand) und Projektion (hinten Steuerbord) beide von vorn
  const TUER_X = -0.8;
  kasten('pult', 1.3, 2.15, 0.06, M(TUER_X, 1.1, HECK + 0.03));
  for (const s of [1, -1]) kasten('warn', 0.14, 2.3, 0.14, M(TUER_X + s * 0.72, 1.15, HECK + 0.07));
  kasten('warn', 1.58, 0.14, 0.14, M(TUER_X, 2.3, HECK + 0.07));
  kasten('rahmen', 0.03, 1.9, 0.03, M(TUER_X, 1.05, HECK + 0.075));                          // Mittelfuge (Aufzugstür)
  for (const s of [1, -1]) kasten('rahmen', 0.05, 0.4, 0.05, M(TUER_X + s * 0.12, 1.1, HECK + 0.08));
  ebene('warn', 1.4, 0.3, M(TUER_X, 0.003, HECK + 0.25, -Math.PI / 2), { kachel: KACHEL.warn });
  kasten('spanten', 0.2, 0.1, 0.1, M(TUER_X, 2.55, HECK + 0.05));
  ebene('band', 0.16, 0.06, M(TUER_X, 2.55, HECK + 0.101));
  // Geräteschränke an beiden Seitenwänden hinten (unter den Sirenen, hinter Übersicht/Außen-Schirm)
  const schrank = (b) => {
    kasten('pult', 1.6, 1.25, 0.6, mal(b, M(0, 0.625, -0.3)));
    kasten('rahmen', 1.64, 0.04, 0.64, mal(b, M(0, 1.27, -0.3)));
    const tM = mal(b, M(0, 0.85, 0.003));
    ebene('tafel', 1.4, 0.5, tM, { kachel: KACHEL.tafel });
    statusReihe((x) => mal(tM, M(x, 0.2, 0.005, Math.PI / 2)), 4, 0.12, ['gruen', 'gruen', 'bernstein', 'gruen'], 2);
    for (let i = 0; i < 5; i++) kasten('kabel', 0.24, 0.02, 0.01, mal(b, M(-0.6 + i * 0.3, 0.35, 0.005)));
    W.kaesten(b, -0.8, 0.8, -0.6, 0);
    verdecker.push(weltBox(b, -0.82, 0.82, 0, 1.29, -0.62, 0.01));
  };
  schrank(M(-HX + 0.05 + 0.6, 0, HECK + 1.0, 0, Math.PI / 2));
  schrank(M(HX - 0.05 - 0.6, 0, HECK + 1.0, 0, -Math.PI / 2));
  const brett = (b, h, m, v) => { kasten('rahmen', b + 0.08, h + 0.08, 0.06, mal(m, M(0, 0, -0.03))); ebene('deko', b, h, mal(m, M(0, 0, 0.002)), { viertel: v }); };
  brett(1.2, 0.7, M(2.6, 2.15, HECK + 0.06), 2);
  brett(1.2, 0.7, M(4.6, 2.15, HECK + 0.06), 0);
  for (const x of [-3.6, 3.6]) {
    kasten('rahmen', 0.9, 0.5, 0.06, M(x, 3.45, HECK + 0.03));
    for (let k = 0; k < 6; k++) kasten('kabel', 0.82, 0.03, 0.02, M(x, 3.27 + k * 0.07, HECK + 0.07, -0.5));
    rauch.push({ pos: V(x, 3.45, HECK + 0.06), normal: V(0, 0, 1) });
  }

  // ---------- Netze ----------
  const { netze, lampen, lampenF, blinkIdx, griffe } = W.baueNetze(szene);
  const schirme = { navigator: nav.mesh, waffen: waf.mesh, technik: tec.mesh, kapitaen: kap.kapSchirm };
  for (const [k, s] of Object.entries(schirme)) { s.name = 'schirm:' + k; szene.add(s); }
  const lageSchirme = { navigator: nav.lage, waffen: waf.lage, technik: tec.lage };
  for (const [k, s] of Object.entries(lageSchirme)) { s.name = 'lage:' + k; szene.add(s); }
  for (const r of nav.regler) { szene.add(r.mesh); r.setze(0); }
  szene.add(uebersicht);
  szene.add(proj.mesh);
  for (const s of [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht, proj.mesh, aussen.mesh, facetten.netz]) s.updateMatrixWorld(true);

  // ---------- Hüllen + Verdecker ----------
  for (const st of [nav, waf, tec]) { st.huelle.expandByObject(st.mesh); if (st.lage) st.huelle.expandByObject(st.lage); }
  for (const r of nav.regler) nav.huelle.expandByObject(r.mesh);
  for (const st of [nav, waf, tec]) for (const o of Object.values(st.oben)) { o.updateMatrixWorld(true); st.huelle.expandByObject(o); }
  kap.huelle = weltBox(kap.kapB, -0.42, 0.42, 0, 1.17, -0.34, 0.02).expandByObject(kap.kapSchirm);
  kap.huelle.union(weltBox(mal(kap.kapFlM(0), M(0.345, 0, 0, Math.PI / 2)), -0.04, 0.04, 0, 0.11, -0.06, 0.08));
  verdecker.unshift(nav.huelle, waf.huelle, tec.huelle, kap.huelle, ...tischVerdecker(TZ));
  verdecker.push(...pfostenBoxen);
  verdecker.push(weltBox(ueM, -UE.b / 2 - 0.07, UE.b / 2 + 0.07, -UE.h / 2 - 0.07, UE.h / 2 + 0.07, -0.14, 0.01));
  verdecker.push(proj.gehaeuse); funken.push(proj.funke);
  verdecker.push(...aussen.boxen);
  verdecker.push(...sirenen.gehaeuse);
  // Podest (bis Oberkante) als grobe Kästen: hinter dem Bogen, links/rechts davon
  verdecker.push(new THREE.Box3(V(-PX, 0, PHI), V(PX, PH, TZ - PR)), new THREE.Box3(V(-PX, 0, PHI), V(-PR, PH, TZ)), new THREE.Box3(V(PR, 0, PHI), V(PX, PH, TZ)));
  verdecker.push(...lehneBoxen);
  rundeVerdecker(verdecker);

  // ---------- Licht (feste Anzahl: 1 Halbkugel + Tisch-Spot + 3 Pultleuchten) ----------
  const himmel = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
  const tischLicht = new THREE.PointLight(0xffffff, 10, 7, 2); tischLicht.position.set(0, 3.5, TZ);
  const raumLichter = [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 6, 4.5, 2));
  const lichter = [himmel, tischLicht, ...raumLichter];
  for (const l of lichter) { l.castShadow = false; szene.add(l); }
  const umgebung = umgebungFuer(renderer, szene, 0.05);

  // WARUM diese Faktoren: Halbkugel sehr schwach (Licht kommt von draußen, aussenLicht), Pendelleuchten halb so hell wie
  // in A (dunkle Kanzel, die Schirme tragen das Bild), Tisch-Spot fast wie A.
  const dimmFarbe = [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht].map((s) => s.material).concat(MAT.deko, aussen.mesh.material);
  const ambiente = baueAmbiente({ MAT, lampen, lampenF, blinkIdx, himmel, tischLicht, raumLichter, dimmFarbe, rnd, faktor: { himmel: 0.35, raum: 0.5, tisch: 0.9 } });
  const leuchten = pendelSteuerung(pendel, { lichter: raumLichter, lampeMat: [MAT.lampe0, MAT.lampe1, MAT.lampe2], gruppen: [0, 1, 2], rnd });
  const sirene = sirenenSteuerung(sirenen, { licht: raumLichter[2], grenze: new THREE.Box3(V(-HX + 0.4, 0.6, HECK + 0.4), V(HX - 0.4, DECKE - 0.3, TZ - 1.0)) });

  const R = schnittstelle({
    szene, W, netze, lampen, hufeisen: huf, kap, uebersicht, verdecker, funken, rauch, lichter, ambiente, umgebung, tz: TZ,
    variante: 'c', decke: DECKE, projektion: proj, pendel, leuchten, sirenen, sirene, aussen, griffe, extraMats: [glasMat],
    grenze: { minX: -HX + 0.3, maxX: HX - 0.3, minZ: HECK + 0.3, maxZ: GLAS_C.mitteZ },
    eingang: { pos: new THREE.Vector3(TUER_X, RAUM_C.auge, HECK + 0.8), blick: new THREE.Vector3(0, 2.0, 2.5) },
  });

  // ---------- Anpassungen der Schnittstelle für C (nur Werte, gleiche Schlüssel) ----------
  // Kapitänsring: nur auf dem Podest (±RAUM_C.ring). posten.kapitaen.stand = Aufstiegspunkt auf dem Hauptboden vor der
  // Backbord-Podestkante — WARUM: bruecke.js setzt beim Aufstehen auf den Ringpunkt, sonst auf stand, sofern frei; der
  // Ring liegt auf dem Podest (Kulisse) → man landet hier unten, nicht im Hindernis.
  R.kapitaenRing.winkelMin = -RING_C; R.kapitaenRing.winkelMax = RING_C;
  R.kapitaenRing.hoehe = PH;
  R.posten.kapitaen.stand = new THREE.Vector3(2.75, RAUM_C.auge, TZ + 0.6);
  // Kapitän aufrecht auf dem Podest (Ringpunkt 0°, Auge 2,3 m über dem Hauptboden) — Bezug der 16°-Messung
  R.kapitaenAuge = new THREE.Vector3(0, RAUM_C.kapAuge, TZ - RING.radius);
  const podestHind = hindernisse.filter((h) => h.minZ === PHI && h.maxX <= PX + 1e-9 && h.minX >= -PX - 1e-9);
  R.podest = { hoehe: PH, punkte: podestPunkte, hindernisse: podestHind, lehne: { radius: LEHNE_R, hoehe: LEHNE_Y } };
  const imPodest = (x, z) => {
    if (z < PHI || z > TZ || Math.abs(x) > PX) return false;
    return Math.abs(x) >= PR || Math.hypot(x, z - TZ) >= PR;
  };
  R.begehbar.boden = (x, z) => (imPodest(x, z) ? PH : 0);
  R.begehbar.ebenen = [{ hoehe: PH, punkte: podestPunkte }];
  // Glas (Schnittstelle Glasblick, Lichtsetzer). nah: die Außenkamera darf erst HINTER dem eigenen Turmkopf (Innenglas,
  // Rahmen, Außenhaut) zeichnen — größter Abstand von einem Auge im Raum zu einer Glasecke + GLAS_C.aussenHaut.
  // WARUM Abstand statt Tiefe: die near-Ebene misst Tiefe ≤ Abstand → nie zu wenig abgeschnitten.
  // Ecken je Facette um aussenHaut nach außen versetzt (Außenhaut + Rahmen des Turmkopfs)
  const glasEcken = facetten.flatMap((fa) => fa.ecken.map((e) => e.clone().addScaledVector(fa.normal, GLAS_C.aussenHaut)));
  const _d = new THREE.Vector3();
  /** nahVon(auge, blick?) → near (m) für dieses Auge: ohne blick größter Abstand, mit blick (Einheitsvektor der Kamera)
   *  größte Tiefe entlang blick — so klein wie möglich, je Bild aufrufbar (legt nichts an). */
  const nahVon = (auge, blick = null) => {
    let d = 0;
    for (const e of glasEcken) { _d.subVectors(e, auge); d = Math.max(d, blick ? _d.dot(blick) : _d.length()); }
    return d;
  };
  const augen = [R.kapitaenAuge, kapAuge, V(0, 3.15, TZ - 0.85), R.eingang.pos, ...['navigator', 'waffen', 'technik', 'kapitaen'].map((p) => R.posten[p].stand)];
  const G0 = R.begehbar.grenze;
  for (const x of [G0.minX, G0.maxX]) for (const z of [G0.minZ, G0.maxZ]) augen.push(V(x, RAUM_C.auge, z));
  R.glas = {
    netze: [facetten.netz], facetten: facetten.map(({ mitte, normal, breite, hoehe, ecken }) => ({ mitte, normal, breite, hoehe, ecken })),
    nah: Math.ceil(Math.max(...augen.map((a) => nahVon(a))) * 10) / 10, nahVon, material: glasMat,
  };
  // Raum folgt dem Außenlicht: Halbkugel nach dem Ambiente anheben und einfärben (keine neuen Lichter). Das Ambiente setzt
  // Farbe/Stärke der Halbkugel in jedem aktualisiere neu → hier nur darauf aufschlagen, nichts sammelt sich an.
  const AL = AUSSEN_LICHT, alFarbe = new THREE.Color(AL.farbe);
  let alStaerke = 0;
  R.aussenLicht = (staerke = 0, farbe) => {
    alStaerke = Math.max(0, Math.min(AL.max, +staerke || 0));
    if (farbe !== undefined && farbe !== null) { if (Array.isArray(farbe)) alFarbe.setRGB(farbe[0], farbe[1], farbe[2]); else alFarbe.set(farbe); } // Hex = sRGB
    return alStaerke;
  };
  const basisAkt = R.aktualisiere;
  R.aktualisiere = (zeit = 0, dt = 0) => {
    basisAkt(zeit, dt);
    if (alStaerke > 0) {
      const k = Math.min(1, AL.mischen * alStaerke);
      himmel.color.lerp(alFarbe, k); himmel.groundColor.lerp(alFarbe, k * AL.boden);
      himmel.intensity = Math.min(30, himmel.intensity + AL.je * alStaerke);
    }
  };
  return R;
}

/** Pult-Basis der Kanzel: Front bei Winkel grad (0 = Heck, + = Steuerbord) RAUM_C.pulte.abstand vor der Tischkante,
 *  Bedienseite zur Tischmitte (wie hufeisenM, nur mit eigenem Abstand). */
export const kanzelM = (grad, tz) => {
  const r = TISCH.rand + RAUM_C.pulte.abstand, w = grad * RAD;
  return M(-Math.sin(w) * r, 0, tz - Math.cos(w) * r, 0, w);
};

/**
 * Pulte im Halbkreis (FORM_FLACH) nach RAUM_C.pulte: Navigator Steuerbord-vorn, Waffen Backbord-vorn, Technik
 * Steuerbord-quer, Pultfront 1,2 m vor der Tischkante (kanzelM). Inhalt wie baueHufeisen (gleiche Schirme, Aufsätze, Bedienelemente,
 * Namen), nur flach gelegt und die Bedienelemente auf die kürzere Platte (0,34 m) gerückt. Funken an der Haubenkante.
 * → { nav, waf, tec, rFront }
 * WARUM nicht baueHufeisen mit form: dort sind Winkel, Feldabsenkung (tiefer) und Plattenmaße der hohen Pulte fest
 * eingebaut; A/B sollen bitgleich bleiben.
 */
function baueHalbkreis(W, { tz, funken }) {
  const { T, station, steuerhorn, feuerschalter, zielkugel, schluessel, tastenblock, kippreihe, schieber, schubhebel, schild } = W;
  const F = FORM_FLACH;
  const viertel = [0, 0.25, 0.5, 0.75, 1].map((u) => ({ u, lang: u === 0 || u === 0.5 || u === 1 }));
  const km = [];
  for (let k = 0; k <= 10; k++) km.push({ u: k / 10, lang: k % 2 === 0, gelb: k === 3 });
  const nav = station(kanzelM(RAUM_C.pulte.navigator, tz), {
    form: F,
    haupt: { farbe: 'gruen', b: 0.9, h: 0.56, nutz: 0.45 }, lage: { b: 1.06, h: 0.48, seite: -1, karte: T.schirmGruen },
    lampen: ['gruen', 'gruen', 'bernstein', 'gruen', 'weiss'],
    regler: ['gier', 'nick', 'roll'],
    aufsatz: { monitore: [{ name: 'route', b: 0.9, h: 0.3, x: -0.5, mesh: 'pilot:route' }, { name: 'voraus', b: 0.9, h: 0.3, x: 0.5, mesh: 'pilot:voraus' }] },
    bedien: (p, fach) => {
      tastenblock(p(-0.6, 0.17));
      steuerhorn(p(0, 0.15));
      return { schub: schubhebel(fach(-0.11, 0.0), { stufen: FAHRTSTUFEN, laenge: 0.33, hoch: 0.15, quer: 0.11, schildH: 0.046, leucht: true }) };
    },
  });
  const waf = station(kanzelM(RAUM_C.pulte.waffen, tz), {
    form: F,
    haupt: { farbe: 'bernstein', b: 0.8, h: 0.6 }, lage: { b: 0.8, h: 0.6, seite: 1, karte: T.schirmBernstein },
    kamera: { name: 'kamera', b: 0.8, h: 0.45 }, breite: PULT_BREITE.waffen, versatz: (HUFEISEN.breite - PULT_BREITE.waffen) / 2,
    stand: [-0.2, 0.6],                                     // R47: Pult-Abstand 1,2 m (Hufeisen 0,7 bei 1,35 m)
    lampen: ['bernstein', 'gruen', 'rot', 'gruen', 'bernstein'],
    aufsatz: { monitore: [{ name: 'status', b: 0.54, h: 0.18, x: 0.9 }] },
    bedien: (p) => {
      zielkugel(p(-1.05, 0.17));
      feuerschalter(p(-0.72, 0.18));
      schluessel(p(-0.38, 0.19));
      tastenblock(p(0.02, 0.17));
      const xr = 0.9;
      const reichweite = schieber(p(xr, 0.18), { name: 'reichweite', min: 1000, max: 6000, start: 2500, laenge: 0.25, richtung: 'quer', striche: km, farbe: 'gelb' });
      for (let k = 1; k <= 6; k++) schild(String(k), p(xr - 0.125 + (k - 1) * 0.05, 0.115), 0.016);
      schild('REICHWEITE KM', p(xr, 0.245), 0.016);
      return { reichweite };
    },
  });
  const tec = station(kanzelM(RAUM_C.pulte.technik, tz), {
    form: F,
    haupt: { farbe: 'gruen', b: 0.8, h: 0.6 }, lage: { b: 1.1, h: 0.6, seite: -1, karte: T.schaden },
    lampen: ['gruen', 'bernstein', 'gruen', 'rot'],
    aufsatz: { monitore: [{ name: 'reaktor', b: 0.54, h: 0.18, x: 0.55 }] },
    bedien: (p) => {
      const el = {};
      [['antrieb', 'ANTRIEB', 'gelb'], ['waffen', 'WAFFEN', 'rot'], ['reparatur', 'REPARATUR', 'weiss']].forEach(([name, text, farbe], i) => {
        const x = -0.74 + i * 0.19;
        el[name] = schieber(p(x, 0.18), { name, min: 0, max: 1, start: 0.5, laenge: 0.2, richtung: 'laengs', striche: viertel, farbe });
        schild(text, p(x, 0.03), 0.014);
      });
      kippreihe(p(0.06, 0.18));
      tastenblock(p(0.64, 0.17));
      return el;
    },
  });
  const P = RAUM_C.pulte;
  for (const [g, st] of [[P.navigator, nav], [P.waffen, waf], [P.technik, tec]]) funken.push({ pos: new THREE.Vector3(0, st.kopf, -(F.tiefe - 0.04)).applyMatrix4(kanzelM(g, tz)), normal: V(0, 1, 0) });
  return { nav, waf, tec, rFront: TISCH.rand + P.abstand };
}
