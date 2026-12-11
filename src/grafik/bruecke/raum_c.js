// ZWECK: Brücken-Variante C „Kommandokanzel“ (R47, Setbauer; Nutzer-Wahl V2 ohne Kinnfenster; R48 begehbar und doppelt so
//        groß): dunkle Kanzel (innen 30 × ≈ 21 m, Decke 4,6 m) mit gebogener Glasfront (7 Facetten à 4,0 m, je 10° geknickt,
//        Sehne ≈ 26 m, Glas 0,10–4,0 m, oben 15° nach außen). Vorn die Kommandoinsel: hinten erhöht (+0,6 m, BEGEHBAR, zwei
//        Treppen an den hinteren Ecken, Geländer an den freien Kanten) das Kapitänspodest mit Lehne und Sitz-Schiene um den
//        Tisch (= Kapitänsring), eine Stufe tiefer davor der Lagetisch (gleicher Tisch wie A/B) mit freiem Stand an der Bugseite.
//        Navigator (Steuerbord) und Waffen (Backbord) NEBEN der Insel, schräg zur Scheibe gedreht, Technik an der
//        Steuerbord-Seite des Podests — alle als NIEDRIGE Pulte (FORM_FLACH: Oberkante ≤ 1,15 m, Aufsatz ≤ 1,35 m) mit
//        Laufwegen ≥ 1,5 m und breitem Mittelgang zum Glas. Übersicht und Außen-Schirm hängen von der Decke beidseits der
//        Insel, Schadens-Projektion hinter dem Podest. Dahinter die Halle mit Aufzug, Wandpulten und Schränken.
//        Licht kommt vor allem von draußen und von den Schirmen.
// WARUM die Insel vorn und die Halle dahinter (R48): der 16°-Blick (unten) bindet den Kapitän an ≤ 7,7 m vor der Glas-
//        Unterkante; mehr Raumtiefe kann nur hinter ihm liegen. Darum wächst die Insel nur in der Breite (Laufwege), die Halle
//        nimmt die Tiefe auf.
// WARUM Mittelgang und Brüstung 0,10 m (PL R47, Messung Schiffbauer: „Kapitän ≥ 16° nach unten“): vom Kapitänsauge
//        (2,3 m über dem Hauptboden auf dem Ring, z 1,9 = tz − 2,65) reicht der Blick mit 16° Neigung genau über den fernen Tischrand
//        (1,02 > 0,99 m) und durch den Mittelgang (Navigator ↔ Waffen 9,5 m frei) auf die Brüstung in 7,5 m — die
//        darf dort höchstens 2,3 − 7,5·tan 16° = 0,15 m hoch sein (gebaut: Fensterbank bündig mit der Glas-Unterkante 0,10 m;
//        Pulte flach, Schirmreihe ≤ 1,15 m — Test misst 16,25° geradeaus). Ein Pult in der Mitte (wie im Hufeisen) begrenzte den
//        Blick auf ≈ 8° nach unten, egal wie tief die Brüstung liegt.
// LIEFERT: erstelleRaumC({ renderer, zufall }) → gleiche Rückgabe wie A/B (raum.js, Schnittstelle G) und zusätzlich
//          glas = { netze: [Mesh], facetten: [{ mitte, normal (nach AUSSEN = Blickrichtung durch die Scheibe), breite (Mittel
//          aus Unter-/Oberkante), hoehe (schräg), ecken [lu, ru, ro, lo] (Welt, von innen gesehen) }], nah (m: near der
//          Außenkamera = größter Abstand von einem Auge im Raum bis hinter Glas + Rahmen), nahVon(auge, blick?) → dasselbe für ein
//          Auge (mit blick: größte Tiefe entlang der Kamera-Blickrichtung, je Bild aufrufbar), material } · aussenLicht(staerke 0..2, farbe? sRGB-Hex) → wirksame Stärke (Raum folgt dem Außenlicht;
//          höchstens einmal je Bild bei Änderung aufrufen, wirkt ab dem nächsten aktualisiere) ·
//          kapitaenAuge (Vector3: Kapitän aufrecht auf dem Podest, 2,3 m) · holoStand = { stand, blick } (R48: Stand am
//          Holotisch auf der Bugseite, Hauptboden) · podest = { hoehe, punkte [[x, z]], hindernisse (Geländer), treppen
//          [{ minX, maxX, minZ, maxZ }], lehne } · begehbar.boden(x, z) → Bodenhöhe dort (0 | Stufe 0,15/0,30/0,45 | 0,6) ·
//          begehbar.ebenen = [{ hoehe, punkte }] · begehbar.stufe (größte Stufe je Schritt, m) · begehbar.gruppen
//          [{ name, hindernisse }] (Möbel-Gruppen für die Wegbreiten-Prüfung) · raumEbenen [{ p, n }] (Raumgrenzen: Glas-/
//          Endwand-Ebenen, Seiten-, Heckwand, Boden, Decke; n nach außen) · RAUM_C · GLAS_C · glasPunkt(k, y) (Knick-/Endpunkt
//          k = 0..7 der Front)
// REGEL: wie raum.js (Achsen = Schiff lokal: +Z Bug, +X Backbord, +Y oben; Ursprung = Brückenanker = Boden-Mitte; Augenhöhe
//        1,7 m über dem Boden darunter; feste Lichter 1 Halbkugel + 4 Punkt; je Material ein Netz; kein DOM). Szene setzt
//        keinen background und keinen Nebel: der Innenraum wird ohne Farb-Löschen über das Außenbild gezeichnet (Glasblick).
//        HINTER der Glasfront liegt nichts vom Raum (Brüstung, Sturz, Endwände und Pfosten enden in der Glasebene oder davor),
//        und NICHTS ragt durch eine Wand (jede Netz-Ecke innerhalb aller raumEbenen — Prüfung in tests/bruecke.mjs). Kein
//        Punktlicht näher als 3 m an der Scheibe (auch nicht im Pendel-Ausschlag).
//        R48 (E-R48-1): Laufebene mit Höhe — bruecke.js setzt das Auge auf begehbar.boden(x, z) + 1,7 m; ein Ort ist begehbar,
//        wenn kein Hindernis im Körperradius liegt UND der Boden unter dem Körper (Mitte + 8 Randpunkte) um höchstens
//        begehbar.stufe von der Mitte abweicht. Treppenstufen 0,15 m hoch, 0,30 m tief (> Körperradius → nie zwei Stufen
//        unter dem Körper); die Podestkante zum Tisch hin sperrt sich so selbst (0,6 m Sprung), freie Kanten tragen Geländer.
// WARUM Übersicht, Außen-Schirm und Projektion beidseits/hinter der Insel: vorn ist Glas — ein 4,6-m-Schirm über dem
//        Navigator nähme dem Kapitän genau den Ausblick, den der Nutzer gewählt hat. Der Lagetisch trägt das Lagebild; die
//        Übersicht ist hier Zweitbild. Sie hängen an Stangen von der Decke (die Seitenwände liegen 15 m weg).
import * as THREE from 'three';
import {
  werkstatt, baueLagetisch, baueAmbiente, baueProjektion, baueAussenSchirm, kapitaenAugen, schnittstelle, umgebungFuer,
  rundeVerdecker, tischVerdecker, bauePendel, pendelSteuerung, baueSirenen, sirenenSteuerung, streu,
  M, mal, V, TISCH, RING, HUFEISEN, PULT_BREITE, FORM_FLACH,
} from './bausteine.js';
import { FAHRTSTUFEN } from '../../netz/stationsbefehle.js';

const RAD = Math.PI / 180;
/** Raum: halbe Breite hx, Heckwand z heck, Decke, Tischmitte tz, Podest (Höhe, Bogenradius um die Tischmitte, halbe Breite,
 *  Hinterkante podestHinten), Treppen (Mitte ±x, Breite b, Auftritt m je Stufe, Stufenzahl — an den hinteren Podestecken,
 *  steigen zum Bug), Geländer (Höhe, halbe Dicke als Hindernis), Pulte (Front-Mitte x/z; dreh = Drehung in Grad wie
 *  hufeisenM: 0 = Bediener schaut zum Heck, 90 = nach Steuerbord, 180 = zum Bug), holo (Stand am Holotisch: Abstand zur
 *  Tischmitte, Bugseite), Kapitänsring ±ring (Grad), Kapitänsauge aufrecht (Höhe über dem Hauptboden).
 *  WARUM tz 4,55: Glasmitte − tz = 4,85 wie R47 (16°-Blick, Dateikopf). WARUM Navigator/Waffen NEBEN der Insel (|x| 5,6)
 *  statt davor: zwischen Podest-Vorderkante (z 4,58) und Brüstung bleiben bei |x| ≈ 4 nur 4,1 m — ein gedrehtes Pult
 *  braucht 2,7 m, für zwei Laufwege à 1,5 m fehlt der Rest (gemessen: 0,7 m zur Podestecke, 1,35 m zur Brüstung). Neben
 *  der Insel liegt die Glasfront noch 3–4 m vor dem Pult. Gedreht um ±135°: der Bediener schaut schräg nach vorn hinaus,
 *  die Schirme zeigen zur Insel (Kapitän sieht sie von vorn). Technik neben dem Podest (Steuerbord), zum Kapitän gedreht. */
export const RAUM_C = {
  hx: 15.0, heck: -11.0, decke: 4.6, auge: 1.7, tz: 4.55,
  podest: 0.6, podestR: 2.25, podestX: 3.0, podestHinten: 0.15,
  treppe: { x: 2.4, b: 1.2, auftritt: 0.3, stufen: 3 },
  gelaender: { h: 1.0, halb: 0.03 },
  ring: 80, kapAuge: 2.3, holo: 2.45,
  pulte: { navigator: { x: -5.6, z: 4.7, dreh: 135 }, waffen: { x: 5.6, z: 4.7, dreh: -135 }, technik: { x: -5.0, z: 1.15, dreh: 70 } },
};
/** Glasfront: 7 Facetten (breite m, je knick° gegeneinander), Mittelfacette unten bei z mitteZ, Glas von unten bis oben
 *  (Brüstung darunter, Sturz darüber), oben neigung° nach außen; Pfosten (Breite, Tiefe, Abstand hinter der Glasebene),
 *  Brüstung (Tiefe), nah = near der Außenkamera (m), deckkraft (× Schmutzkarte 0,6…1 → 0,06…0,10).
 *  R48: 7 × 4,0 m bei 10° (Sehne ≈ 26 m, Bogentiefe 4,1 m) statt 5 × 3,2 m bei 25° — flacher, damit die Pulte seitlich vor
 *  dem Tisch Platz haben und die Halle bis an die Seitenwände Glas sieht. */
export const GLAS_C = {
  facetten: 7, breite: 4.0, knick: 10, mitteZ: 9.4, unten: 0.1, oben: 4.0, neigung: 15,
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
/** R48 E-R48-1: größte Stufe je Schritt (m) — Treppenstufe 0,15 geht, Podestkante 0,6 nicht. */
export const STUFE_C = 0.25;
/** Deckenträger quer über der Halle (z, m). */
const HALLE_TRAEGER = [-8.5, -5.5, -2.5];

// ---------- Glasfront-Geometrie (rein rechnerisch, auch für Tests) ----------
const NF = GLAS_C.facetten, TANW = Math.tan(GLAS_C.neigung * RAD);
/** Facette j (0 = Backbord außen … 4 = Steuerbord außen): Gier der Außennormalen. */
const THETA = [...Array(NF).keys()].map((j) => ((NF - 1) / 2 - j) * GLAS_C.knick * RAD);
const NRM = THETA.map((t) => [Math.sin(t), Math.cos(t)]);     // waagrechte Außennormale (x, z)
const TAN = THETA.map((t) => [-Math.cos(t), Math.sin(t)]);    // Laufrichtung Backbord → Steuerbord
/** Unterkante der Glasfront (Brüstungslinie) — Punkte Q[0..NF] (R48: NF = 7 → 8 Punkte) (x, z). */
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
/** Punkt k (0..NF) der Glasfront auf Höhe y (in der geneigten Glasebene, also auch unter/über dem Glas). */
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

/** Schmutzkarte der Scheibe (RGBA, NF Facetten nebeneinander, u = (j + a)/NF): Farbe grau-blau, Alpha 0,6…1 (× Deckkraft).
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
    // R48: Länge so, dass die schrägen Stirnflächen weder unter den Boden noch durch die Decke ragen (R47: 9 cm darüber —
    // die geneigte Kiste reicht mit der Innenkante P.t/2·tief.y höher als ihre Mittellinie)
    const rand = (P.t / 2 + 0.014) * Math.abs(tief.y) + 0.005;
    const lg = 2 * Math.min(DECKE - mitte.y - rand, mitte.y - rand) / lang.y;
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
  // Deckenträger quer über der Halle (R48: über der Insel hängen Pendel, Sirenen, Projektor und Schirm-Stangen — dort keine)
  for (const z of HALLE_TRAEGER) kasten('spanten', 2 * HX - 0.2, 0.3, 0.28, M(0, DECKE - 0.15, z));
  // Leuchtfelder unter der Hallendecke (Leuchtgruppe Heck, flackern mit; WARUM keine Lichter: Lichtanzahl fest)
  for (const z of [-7.0, -4.0]) for (const x of [-6, 6]) {
    kasten('spanten', 0.5, 0.06, 2.5, M(x, DECKE - 0.03, z));
    ebene('lampe2', 0.36, 2.36, M(x, DECKE - 0.061, z, Math.PI / 2));
  }

  // ---------- Rohre unter der Decke an den Seitenwänden (enden vor der Endwand) ----------
  for (const s of [1, -1]) {
    const zEnde = E0[s > 0 ? 0 : 1].z - 1.2;
    for (const p of [{ x: HX - 0.2, y: 3.75, r: 0.11, iso: true }, { x: HX - 0.12, y: 4.02, r: 0.06 }]) {
      rohr('rohre', p.r, V(s * p.x, p.y, HECK), V(s * p.x, p.y, zEnde), 14);
      for (let z = HECK + 1.0; z < zEnde - 0.5; z += 4) rohr('rahmen', p.r + 0.02, V(s * p.x, p.y, z - 0.035), V(s * p.x, p.y, z + 0.035), 14);
      if (p.iso) for (let z = HECK + 0.5; z <= zEnde - 0.5; z += 1) rohr('kabel', p.r + 0.008, V(s * p.x, p.y, z - 0.015), V(s * p.x, p.y, z + 0.015), 14);
      kasten('rahmen', 0.24, 0.24, 0.04, M(s * (HX - 0.12), p.y, zEnde - 0.02));                    // Wanddurchführung (Abschluss)
    }
    funken.push({ pos: V(s * (HX - 0.2), 3.75 - 0.11, HECK + 0.8), normal: V(0, -1, 0) });
    rauch.push({ pos: V(s * (HX - 0.2), 3.75 - 0.135, HECK + 0.5), normal: V(0, -1, 0) });
  }

  // ---------- Kapitänspodest (+0,6 m, begehbar), Lehne, Sitz-Schiene, Treppen, Geländer ----------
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
  // WARUM 0,9 m (R48, vorher 0,95): der gebeugte Kapitänsblick auf die Lageschirme der Pulte neben der Insel streift sonst
  // den Polsterbügel.
  const RING_C = RAUM_C.ring * RAD, LEHNE_R = PR + 0.13, LEHNE_Y = PH + 0.9;
  const bogen = (r, w, y) => V(-Math.sin(w) * r, y, TZ - Math.cos(w) * r);
  for (let i = 0; i < 16; i++) {
    const w0 = -RING_C + 2 * RING_C * i / 16, w1 = -RING_C + 2 * RING_C * (i + 1) / 16;
    rohr('kabel', 0.045, bogen(LEHNE_R, w0, LEHNE_Y), bogen(LEHNE_R, w1, LEHNE_Y), 12);           // Polster
    rohr('metall', 0.016, bogen(LEHNE_R, w0, LEHNE_Y - 0.4), bogen(LEHNE_R, w1, LEHNE_Y - 0.4), 8); // Knieholm
  }
  for (let w = -RING_C; w <= RING_C + 1e-6; w += 20 * RAD) rohr('metall', 0.025, bogen(LEHNE_R, w, PH), bogen(LEHNE_R, w, LEHNE_Y), 8);
  // Verdecker der Lehne: je 5°-Abschnitt ein Kasten um Polster, Holm und Pfosten (R48: 20° waren als Achsenkasten bis 0,2 m
  // zu breit und verdeckten den Kapitänsblick auf den Waffen-Lageschirm, den der Strahl knapp über dem Polster frei sieht)
  const lehneBoxen = [];
  for (let w = -RING_C; w < RING_C - 1e-6; w += 5 * RAD) {
    const b = new THREE.Box3();
    for (const ww of [w, Math.min(RING_C, w + 5 * RAD)]) for (const dr of [-0.05, 0.05]) b.expandByPoint(bogen(LEHNE_R + dr, ww, PH)).expandByPoint(bogen(LEHNE_R + dr, ww, LEHNE_Y + 0.05));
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
  // Treppen an den hinteren Podestecken (R48, Nutzer: „ich komme nicht hoch … Treppen sind durch Geländer versperrt“):
  // je 3 Stufen à 0,15 m (die vierte ist die Podestkante), Auftritt 0,30 m, steigen zum Bug. Handläufe nur an den SEITEN.
  // WARUM hinten: seitlich stehen Technik (Steuerbord) und die Laufwege zu den Pulten; hinten kommt man aus der Halle an.
  const TR = RAUM_C.treppe, NS = TR.stufen, STUFE_H = PH / (NS + 1), GL = RAUM_C.gelaender;
  const treppen = [1, -1].map((s) => ({ s, minX: s > 0 ? TR.x - TR.b / 2 : -TR.x - TR.b / 2, maxX: s > 0 ? TR.x + TR.b / 2 : -TR.x + TR.b / 2, minZ: PHI - NS * TR.auftritt, maxZ: PHI }));
  /** Höhe der Stufe unter (x, z) oder null. Stufe i (0 = oberste) liegt zwischen PHI − (i+1)·auftritt und PHI − i·auftritt. */
  const stufeBei = (x, z) => {
    for (const t of treppen) if (x >= t.minX && x <= t.maxX && z >= t.minZ && z < t.maxZ) {
      const i = Math.min(NS - 1, Math.floor((PHI - z) / TR.auftritt));
      return PH - (i + 1) * STUFE_H;
    }
    return null;
  };
  for (const t of treppen) {
    const xm = (t.minX + t.maxX) / 2;
    for (let i = 0; i < NS; i++) {
      const h = PH - (i + 1) * STUFE_H, z1 = PHI - i * TR.auftritt, z0 = z1 - TR.auftritt;
      kasten('pult', TR.b, h, TR.auftritt, M(xm, h / 2, (z0 + z1) / 2));
      kasten('warn', TR.b, 0.012, 0.05, M(xm, h + 0.006, z0 + 0.025));                    // Trittkante
    }
    verdecker.push(new THREE.Box3(V(t.minX, 0, t.minZ), V(t.maxX, PH - STUFE_H, t.maxZ)));
  }
  // Geländer (R48): an allen freien Podestkanten außer den Treppen-Öffnungen und der Bogenkante zum Tisch (dort steht die
  // Lehne, und die 0,6-m-Kante sperrt sich über die Stufenregel selbst); Handläufe an beiden Treppenseiten.
  // Pfosten ≤ 1,2 m, Handlauf oben, Knieholm halb hoch; als Hindernis ein dünner Kasten (± GL.halb) je Strecke.
  const gelaenderHind = [];
  const gelaender = (a, b, ya, yb) => {           // a, b = [x, z] (achsparallel), ya/yb = Boden unter a/b
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 1.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = ya + (yb - ya) * t;
      rohr('metall', 0.022, V(x, y, z), V(x, y + GL.h, z), 8);
    }
    rohr('metall', 0.028, V(a[0], ya + GL.h, a[1]), V(b[0], yb + GL.h, b[1]), 8);
    rohr('metall', 0.016, V(a[0], ya + GL.h / 2, a[1]), V(b[0], yb + GL.h / 2, b[1]), 8);
    // Verdecker (Sichtprüfung der Tafeln): Pfosten einzeln, Handlauf + Knieholm (schräg an Treppen in Stücken ≤ 0,3 m)
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = ya + (yb - ya) * t;
      verdecker.push(new THREE.Box3(V(x - 0.023, y, z - 0.023), V(x + 0.023, y + GL.h, z + 0.023)));
    }
    const m = ya === yb ? 1 : Math.max(1, Math.ceil(l / 0.3));            // waagrecht: achsparallel → ein Kasten genau
    for (const [hy, r] of [[GL.h, 0.029], [GL.h / 2, 0.017]]) for (let i = 0; i < m; i++) {
      const p0 = [a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m, ya + (yb - ya) * i / m + hy];
      const p1 = [a[0] + (b[0] - a[0]) * (i + 1) / m, a[1] + (b[1] - a[1]) * (i + 1) / m, ya + (yb - ya) * (i + 1) / m + hy];
      verdecker.push(new THREE.Box3(V(Math.min(p0[0], p1[0]) - r, Math.min(p0[2], p1[2]) - r, Math.min(p0[1], p1[1]) - r),
        V(Math.max(p0[0], p1[0]) + r, Math.max(p0[2], p1[2]) + r, Math.max(p0[1], p1[1]) + r)));
    }
    const h = rund3({ minX: Math.min(a[0], b[0]) - GL.halb, maxX: Math.max(a[0], b[0]) + GL.halb, minZ: Math.min(a[1], b[1]) - GL.halb, maxZ: Math.max(a[1], b[1]) + GL.halb });
    hindernisse.push(h); gelaenderHind.push(h);
  };
  const ti = TR.x - TR.b / 2, ta = TR.x + TR.b / 2, tFuss = PHI - NS * TR.auftritt;
  for (const s of [1, -1]) {
    gelaender([s * PR, TZ], [s * PX, TZ], PH, PH);                     // Vorderecke (Bogenende → Seite)
    gelaender([s * PX, TZ], [s * PX, PHI], PH, PH);                    // Seite
    gelaender([s * ta, PHI], [s * ta, tFuss], PH, STUFE_H);            // Treppe außen (bündig mit der Seite)
    gelaender([s * ti, PHI], [s * ti, tFuss], PH, STUFE_H);            // Treppe innen
  }
  gelaender([-ti, PHI], [ti, PHI], PH, PH);                            // Hinterkante zwischen den Treppen
  // Podest-Rückwand zwischen den Treppen: Lagebrett unter dem Geländer (Halle sieht es beim Hereinkommen)
  ebene('deko', 2.2, 0.36, M(0, PH / 2, PHI - 0.002, 0, Math.PI), { viertel: 1 });

  // ---------- Glasfront + Endwände als Hindernis (Streifen in x bis vor die Brüstung) ----------
  const glasHind = [];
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
      const h = rund3({ minX: x, maxX: b, minZ: Math.min(vorn(x), vorn(b), vorn((x + b) / 2)), maxZ: GLAS_C.mitteZ + 1.5 });
      hindernisse.push(h); glasHind.push(h);
    }
  }

  // ---------- Lagetisch + Kapitänspult (gleich wie A/B, eine Stufe tiefer = Hauptboden) ----------
  const t0 = hindernisse.length;
  const kap = baueLagetisch(W, { tz: TZ });
  const tischHind = hindernisse.slice(t0);

  // ---------- Pulte im Halbkreis (FORM_FLACH): Navigator Steuerbord-vorn, Waffen Backbord-vorn, Technik Steuerbord-quer ----------
  const huf = baueHalbkreis(W, { tz: TZ, funken });
  const { nav, waf, tec } = huf;
  // R48: Pult-Hindernisse als Raster (8 × 5) statt 6 Streifen — WARUM: die Pulte stehen um 125° bzw. 70° gedreht; ein
  // Streifen über die ganze Pulttiefe ragte als achsparalleler Kasten bis 0,6 m über das Pult hinaus (gemessen: Laufweg
  // Navigator ↔ Tisch 0,68 statt ≈ 1,5 m). Ein Rasterfeld (≈ 0,3 m) steht höchstens ≈ 0,1 m über.
  const kaestenRaster = (basis, x0, x1, z0, z1, nx, nz) => {
    const neu = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = x0 + (x1 - x0) * i / nx, e = x0 + (x1 - x0) * (i + 1) / nx, c = z0 + (z1 - z0) * j / nz, d = z0 + (z1 - z0) * (j + 1) / nz;
      const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
      for (const [x, z] of [[a, c], [e, c], [a, d], [e, d]]) {
        const p = V(x, 0, z).applyMatrix4(basis);
        b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x); b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z);
      }
      hindernisse.push(rund3(b)); neu.push(b);
    }
    return neu;
  };
  for (const [id, st] of [['navigator', nav], ['waffen', waf], ['technik', tec]]) {
    for (const h of st.hind) hindernisse.splice(hindernisse.indexOf(h), 1);
    const breite = id === 'waffen' ? PULT_BREITE.waffen : HUFEISEN.breite, versatz = id === 'waffen' ? (HUFEISEN.breite - PULT_BREITE.waffen) / 2 : 0;
    st.hind = kaestenRaster(mal(pultM(id), M(versatz, 0, 0)), -breite / 2 - 0.07, breite / 2 + 0.07, -FORM_FLACH.hinten, 0.02, 8, 5);
  }

  // ---------- Pendelleuchten (wie A an der Decke, Körper auf 3,2 m): je eine über der Pult-Vorderkante von Waffen und
  // Navigator (1,5 m vor dem Stand in Blickrichtung des Bedieners), eine hinten auf dem Podest (Backbord, neben der Treppe).
  // WARUM nicht mehr über dem Bediener (R48): die Pulte stehen neben der Insel, und Seil + Körper hingen dort genau in der
  // Blicklinie Kapitän → Übersicht; vor dem Bediener liegen sie hinter der Übersichts-Ebene bzw. jenseits der Kante des
  // Außen-Schirms. Hinten auf dem Podest (z 0,6) außerhalb des Kegels zur Projektion (|x| ≤ 0,9 dort). Alle ≥ 3 m vom Glas.
  const LEUCHTE_Y = 3.2;
  const ueberBediener = (st) => { const d = V(st.blick.x - st.stand.x, 0, st.blick.z - st.stand.z).normalize(); return st.stand.clone().addScaledVector(d, 1.5); };
  const pW = ueberBediener(waf), pN = ueberBediener(nav);
  const pendel = bauePendel(W, szene, {
    orte: [[pW.x, pW.z, RAUM_C.pulte.waffen.dreh * RAD + Math.PI / 2], [pN.x, pN.z, RAUM_C.pulte.navigator.dreh * RAD + Math.PI / 2], [2.4, PHI + 0.45, Math.PI / 2]],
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

  // ---------- Übersicht Backbord neben der Insel (Zweitbild, von der Decke abgehängt) ----------
  // WARUM 20° zum Heck gedreht (R48): der Eingang liegt jetzt 12 m hinter der Insel — längs (Normale −X) sah man das Bild
  // von dort unter 61° (Normale·Blick 0,48); gedreht ≈ 0,75, Kapitän ≈ 0,9. Mehr Drehung macht das Bild vom Kapitän zu
  // schmal (30°: 24° Bildbreite < 25°), darum 0,35 m näher an die Insel.
  // Lage: x 6,6, 2,25 m hinter der Tischmitte (R47: 6,95 / 1,95), die Wand liegt jetzt 8 m weiter weg.
  const { kapAuge } = kapitaenAugen(TZ);
  const UE_C = { b: 3.6, unten: 1.95, x: 6.6, z: TZ - 2.25, dreh: 20 };
  const UE = { b: UE_C.b, h: UE_C.b * 9 / 16 };
  const ueM = M(UE_C.x, UE_C.unten + UE.h / 2, UE_C.z, 0, -Math.PI / 2 - UE_C.dreh * RAD); // Bildseite → −X/Heck, rechts → Bug
  kasten('rahmen', UE.b + 0.14, UE.h + 0.14, 0.12, mal(ueM, M(0, 0, -0.075)));
  kasten('spanten', UE.b - 0.2, 0.08, 0.04, mal(ueM, M(0, -UE.h / 2 - 0.03, -0.02)));
  kasten('spanten', UE.b * 0.9, 0.1, 0.1, mal(ueM, M(0, UE.h / 2 + 0.12, -0.075)));      // Tragschiene oben
  for (const s of [1, -1]) {                                             // zwei Stangen zur Decke
    const p = inM(ueM, s * UE.b * 0.38, UE.h / 2 + 0.17, -0.075);
    rohr('spanten', 0.035, p, V(p.x, DECKE, p.z), 10);
    kasten('rahmen', 0.2, 0.04, 0.2, M(p.x, DECKE - 0.02, p.z));
  }
  const uebersicht = new THREE.Mesh(new THREE.PlaneGeometry(UE.b, UE.h), W.schirmMat('gruen'));
  mal(ueM, M(0, 0, 0.002)).decompose(uebersicht.position, uebersicht.quaternion, uebersicht.scale);
  uebersicht.name = 'uebersicht';
  funken.push({ pos: inM(ueM, -1.2, -UE.h / 2 - 0.07, -0.075), normal: V(0, -1, 0) });

  // ---------- Außen-Schirm Steuerbord neben der Insel (Gegenstück zur Übersicht), von der Decke abgehängt ----------
  const aussen = baueAussenSchirm(W, { mitte: V(-6.8, 2.85, UE_C.z), auge: kapAuge });
  for (const lx of [1.2, -1.2]) {
    // WARUM 5 cm hinter dem Gehäuse: der Schirm ist zum Kapitän geneigt — eine senkrechte Stange aus der Rückwand liefe
    // durch die Kühlleiste; ein Winkel trägt das Gehäuse an der Stange
    kasten('rahmen', 0.08, 0.08, 0.1, mal(aussen.m, M(lx, aussen.hoehe / 2 - 0.04, -0.15)));
    const p = inM(aussen.m, lx, aussen.hoehe / 2, -0.2);
    rohr('spanten', 0.035, p, V(p.x, DECKE, p.z), 10);
    kasten('rahmen', 0.2, 0.04, 0.2, M(p.x, DECKE - 0.02, p.z));
  }

  // ---------- Schadens-Projektion hinter dem Podest, zum Kapitän gedreht (er dreht sich dafür um) ----------
  // WARUM 6,15 m hinter der Tischmitte (R47: 5,15): zwischen den Treppen; die Unterkante (≈ 2,05 m) liegt über dem
  // Hauptboden, nicht über einer Stufe (Kopf auf der obersten Stufe ≈ 2,3 m). Aus der Halle sieht man die Rückseite
  // (der Shader spiegelt sie lesbar).
  const PROJ_C = { mitte: [0, 2.95, TZ - 6.15], breite: 3.3, vor: 0.85, ueber: 0.1, seit: 0 };
  const proj = baueProjektion(W, { mitte: V(...PROJ_C.mitte), auge: kapAuge, breite: PROJ_C.breite, vor: PROJ_C.vor, ueber: PROJ_C.ueber, seit: PROJ_C.seit, deckeBei: () => DECKE, karte: T.schaden });

  // ---------- Drehsirenen unter der Decke über dem Podest, beidseits hinter dem Kapitän ----------
  // WARUM dort: das Sirenenlicht kreist mit 1,5 m um die Mitte der Sirenen; an den Seiten stünden sie in den Blicklinien zu
  // Übersicht und Außen-Schirm.
  const sirenen = baueSirenen(W, szene, { orte: [V(2.0, 3.5, TZ - 3.65), V(-2.0, 3.5, TZ - 3.65)], deckeBei: () => DECKE });

  // ---------- Halle: Aufzug/Panzertür in der Heckwand, Schränke + Wandpulte an den Seitenwänden, Lagebretter, Lüftung ----------
  // WARUM Tür mittig hinten (R48): man kommt herein und sieht über die Halle, die Insel und durch die Scheibe aufs Schiff.
  const TUER_X = 0;
  kasten('pult', 1.3, 2.15, 0.06, M(TUER_X, 1.1, HECK + 0.03));
  for (const s of [1, -1]) kasten('warn', 0.14, 2.3, 0.14, M(TUER_X + s * 0.72, 1.15, HECK + 0.07));
  kasten('warn', 1.58, 0.14, 0.14, M(TUER_X, 2.3, HECK + 0.07));
  kasten('rahmen', 0.03, 1.9, 0.03, M(TUER_X, 1.05, HECK + 0.075));                          // Mittelfuge (Aufzugstür)
  for (const s of [1, -1]) kasten('rahmen', 0.05, 0.4, 0.05, M(TUER_X + s * 0.12, 1.1, HECK + 0.08));
  ebene('warn', 1.4, 0.3, M(TUER_X, 0.003, HECK + 0.25, -Math.PI / 2), { kachel: KACHEL.warn });
  kasten('spanten', 0.2, 0.1, 0.1, M(TUER_X, 2.55, HECK + 0.05));
  ebene('band', 0.16, 0.06, M(TUER_X, 2.55, HECK + 0.101));
  // Geräteschränke an beiden Seitenwänden hinten in der Halle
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
  schrank(M(-HX + 0.05 + 0.6, 0, HECK + 1.2, 0, Math.PI / 2));
  schrank(M(HX - 0.05 - 0.6, 0, HECK + 1.2, 0, -Math.PI / 2));
  // R48 Wandpulte in der Halle (Kulisse ohne Posten: Funk, Sensorik — nur Tafel, keine Lampen-Kleinteile): Pultkörper mit
  // schräger Tafel, darüber ein Lagebrett an der Wand. WARUM Kulisse: die Halle ist der Weg zur Insel, nicht leer, aber ohne
  // weitere Posten (die Brücke hat vier).
  const wandpult = (b) => {
    kasten('pult', 2.4, 0.82, 0.6, mal(b, M(0, 0.41, -0.3)));
    // schräge Platte (vorn tiefer, 0,3 rad), Tafel darauf (Normale = gedrehte Plattennormale)
    kasten('rahmen', 2.44, 0.05, 0.6, mal(b, M(0, 0.85, -0.3, 0.3)));
    ebene('tafel', 2.2, 0.42, mal(b, M(0, 0.85 + 0.028 * Math.cos(0.3), -0.3 + 0.028 * Math.sin(0.3), 0.3 - Math.PI / 2)), { kachel: KACHEL.tafel });
    for (let i = 0; i < 6; i++) kasten('kabel', 0.3, 0.02, 0.01, mal(b, M(-0.9 + i * 0.36, 0.3, 0.005)));
    kasten('rahmen', 1.5, 0.9, 0.06, mal(b, M(0, 2.0, -0.57)));
    ebene('deko', 1.4, 0.8, mal(b, M(0, 2.0, -0.538)), { viertel: 3 });
    W.kaesten(b, -1.22, 1.22, -0.6, 0);
    verdecker.push(weltBox(b, -1.22, 1.22, 0, 2.45, -0.62, 0.01));
  };
  for (const z of [-7.0, -4.0]) {
    wandpult(M(-HX + 0.05 + 0.6, 0, z, 0, Math.PI / 2));
    wandpult(M(HX - 0.05 - 0.6, 0, z, 0, -Math.PI / 2));
  }
  const brett = (b, h, m, v) => { kasten('rahmen', b + 0.08, h + 0.08, 0.06, mal(m, M(0, 0, -0.03))); ebene('deko', b, h, mal(m, M(0, 0, 0.002)), { viertel: v }); };
  brett(1.2, 0.7, M(3.0, 2.15, HECK + 0.06), 2);
  brett(1.2, 0.7, M(-3.0, 2.15, HECK + 0.06), 0);
  for (const x of [-6.0, 6.0]) {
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
    eingang: { pos: new THREE.Vector3(TUER_X, RAUM_C.auge, HECK + 0.8), blick: new THREE.Vector3(0, 2.2, TZ) },
  });

  // ---------- Anpassungen der Schnittstelle für C (nur Werte, gleiche Schlüssel + C-Zusätze) ----------
  // Kapitänsring: nur auf dem Podest (±RAUM_C.ring). R48: posten.kapitaen.stand = Ringpunkt 0° AUF dem Podest (Auge
  // 0,6 + 1,7 m) — das Podest ist begehbar (E-R48-1), man geht über die Treppen hinauf.
  R.kapitaenRing.winkelMin = -RING_C; R.kapitaenRing.winkelMax = RING_C;
  R.kapitaenRing.hoehe = PH;
  R.posten.kapitaen.stand = new THREE.Vector3(0, PH + RAUM_C.auge, TZ - RING.radius);
  // Kapitän aufrecht auf dem Podest (Ringpunkt 0°, Auge 2,3 m über dem Hauptboden) — Bezug der 16°-Messung
  R.kapitaenAuge = new THREE.Vector3(0, RAUM_C.kapAuge, TZ - RING.radius);
  // R48: Stand am Holotisch (Bugseite, Hauptboden) — frei, ≥ 0,4 m vor dem Tisch-Hindernis, Blick auf die Tischmitte
  R.holoStand = { stand: new THREE.Vector3(0, RAUM_C.auge, TZ + RAUM_C.holo), blick: new THREE.Vector3(0, TISCH.platte, TZ) };
  R.podest = { hoehe: PH, punkte: podestPunkte, hindernisse: gelaenderHind, treppen: treppen.map(({ minX, maxX, minZ, maxZ }) => ({ minX, maxX, minZ, maxZ })), lehne: { radius: LEHNE_R, hoehe: LEHNE_Y } };
  const imPodest = (x, z) => {
    if (z < PHI || z > TZ || Math.abs(x) > PX) return false;
    return Math.abs(x) >= PR || Math.hypot(x, z - TZ) >= PR;
  };
  R.begehbar.boden = (x, z) => (imPodest(x, z) ? PH : (stufeBei(x, z) ?? 0));
  R.begehbar.stufe = STUFE_C;
  R.begehbar.ebenen = [{ hoehe: PH, punkte: podestPunkte }, ...treppen.flatMap((t) => [...Array(NS).keys()].map((i) => {
    const z1 = PHI - i * TR.auftritt, z0 = z1 - TR.auftritt;
    return { hoehe: PH - (i + 1) * STUFE_H, punkte: [[t.minX, z0], [t.maxX, z0], [t.maxX, z1], [t.minX, z1]] };
  }))];
  // R48: Möbel-Gruppen für die Wegbreiten-Prüfung (Insel = Tisch + Kapitänspult + Podest-Geländer; Brüstung = Glas-Streifen)
  R.begehbar.gruppen = [
    { name: 'navigator', hindernisse: nav.hind }, { name: 'waffen', hindernisse: waf.hind }, { name: 'technik', hindernisse: tec.hind },
    { name: 'insel', hindernisse: [...tischHind, ...gelaenderHind] }, { name: 'bruestung', hindernisse: glasHind },
  ];
  // R48: Raumgrenzen als Ebenen (Punkt p, Normale n nach AUSSEN): je Facette die Glasebene (trägt auch Sturz und Endwand),
  // Seitenwände, Heckwand, Boden, Decke. Der Raum ist konvex → „innen“ = hinter allen Ebenen.
  // R48: verdecker der schrägen Glaspfosten (Achsenkasten ragt über die geneigte Scheibe hinaus — nur für die Sichtprüfung;
  // tests/bruecke.mjs nimmt sie von der Prüfung „Gehäuse im Raum“ aus)
  R.rahmenBoxen = pfostenBoxen;
  R.raumEbenen = [
    ...facetten.map((fa) => ({ p: fa.mitte.clone(), n: fa.normal.clone() })),
    { p: V(HX, 0, 0), n: V(1, 0, 0) }, { p: V(-HX, 0, 0), n: V(-1, 0, 0) }, { p: V(0, 0, HECK), n: V(0, 0, -1) },
    { p: V(0, 0, 0), n: V(0, -1, 0) }, { p: V(0, DECKE, 0), n: V(0, 1, 0) },
  ];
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

/** R48: Pult-Basis je Posten nach RAUM_C.pulte (Front-Mitte x/z, Drehung dreh°; Bedienseite = lokal +z). */
export const pultM = (id) => {
  const P = RAUM_C.pulte[id];
  return M(P.x, 0, P.z, 0, P.dreh * RAD);
};

/**
 * Pulte der Kanzel (FORM_FLACH) nach RAUM_C.pulte: Navigator Steuerbord, Waffen Backbord (seitlich vor dem Tisch, zur
 * Scheibe gedreht), Technik Steuerbord neben dem Podest (pultM). Inhalt wie baueHufeisen (gleiche Schirme, Aufsätze, Bedienelemente,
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
  const HI = W.hindernisse, i0 = HI.length;
  const nav = station(pultM("navigator"), {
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
  const i1 = HI.length;
  const waf = station(pultM("waffen"), {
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
  const i2 = HI.length;
  const tec = station(pultM("technik"), {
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
  nav.hind = HI.slice(i0, i1); waf.hind = HI.slice(i1, i2); tec.hind = HI.slice(i2);
  for (const [id, st] of [['navigator', nav], ['waffen', waf], ['technik', tec]]) funken.push({ pos: new THREE.Vector3(0, st.kopf, -(F.tiefe - 0.04)).applyMatrix4(pultM(id)), normal: V(0, 1, 0) });
  return { nav, waf, tec, rFront: Math.hypot(RAUM_C.pulte.navigator.x, RAUM_C.pulte.navigator.z - tz) };
}
