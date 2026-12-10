// ZWECK: Gemeinsame Bausteine beider Brücken-Varianten (R28, Setbauer): Materialien, Sammler (je Material EIN Netz),
//        Bedienelemente, Kampfstation, Hufeisen um den Lagetisch, Lagetisch mit Kapitänspult, großer Übersichtsschirm,
//        Lichtsteuerung (Alarm, Treffer-Störung, Flackern, Stromausfall) und die Rückgabe-Schnittstelle.
// LIEFERT: werkstatt() → W (Sammler + Fabriken) · baueHufeisen(W, { tz, funken }) · baueLagetisch(W, { tz }) ·
//          baueUebersicht(W, { tz, rFront, decke, strebeZ, funken }) · baueAmbiente({ … }) · schnittstelle({ … }) ·
//          baueProjektion(W, { mitte, auge, breite, deckeBei, vor, ueber, seit, karte }) (R30) · kapitaenAugen(tz) ·
//          R31: bauePendel(W, szene, { … }) + pendelSteuerung(P, { … }) · baueSirenen(W, szene, { orte, deckeBei }) +
//          sirenenOrte(uebersicht, UE) + sirenenSteuerung(S, { licht, grenze }) · PENDEL · SIRENE ·
//          Konstanten TISCH · RING · KAP_SICHT (R36) · HUFEISEN · ALARM · ALARMSTUFEN · STOER · GRUPPEN · AMBIENTE · KNOPF (R29) ·
//          PROJEKTION · PROJEKTOR (R30) ·
//          R34: baueAussenSchirm(W, { mitte, auge }) · AUFSATZ · AUSSEN · Stationen mit aufsatz/tiefer/arm · W.schild,
//          W.bewegt, W.tastenblock, W.kippreihe, W.schieber, W.schubhebel, W.kippschalter (bewegliche Griffe = EIN
//          InstancedMesh „bedien:griffe“, Schnittstelle S1) ·
//          R35: PULT_BREITE · Stationen mit breite/versatz/stand, kamera (fester Schirm im Feld, Schwenkarm entfällt) und
//          haupt.nutz + Fach (bedien(p, fachM): Rahmen in der Schirmebene) · schubhebel { hoch, quer, schildH } → el.schilder ·
//          Helfer M, mal, streu
// REGEL: Raum-Achsen wie Schiff lokal: +Z = Bug, +X = Backbord, +Y oben, Boden y = 0, Augenhöhe 1,7 m.
//        Variante A (raum.js) und B (raum_b.js) bauen NUR die Hülle (Wände, Decke, Möbel, Lichtorte) selbst; alles,
//        was die Projektleitung liest (Posten, Tisch, Ring, Schirme, Lichtsteuerung), kommt von hier → gleiche
//        Schnittstelle in beiden Varianten. Die Reihenfolge der Aufrufe bestimmt die Reihenfolge in den Netzen.
// WARUM ausgelagert statt kopiert: Ambiente/Alarm wird weiter abgestimmt (R27 → R28) — zweimal pflegen hieße
//        auseinanderlaufen. Variante A ist nach dem Umbau bitgleich geblieben (Fingerabdruck geprüft, R28).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { brueckenTexturen, KACHEL, schildUV, LEUCHT_UV } from './texturen.js';
import { FAHRTSTUFEN } from '../../netz/stationsbefehle.js';

/** Lagetisch: Mitte bei z (Raum, Variante A), Platte (Glas) auf Höhe platte, Holo-Radius radius, Außenrand rand. */
export const TISCH = { z: 0.55, platte: 0.965, radius: 1.6, rand: 1.83, hindernis: 1.86 };
/** Hufeisen: Pultfront in diesem Abstand vor dem Tischrand, Seitenstationen bei ±seite (Grad, 0 = Heck). */
export const HUFEISEN = { abstand: 1.35, seite: 112, breite: 2.2 };
/** R35: Pultbreite innen je Station (m) — Waffen breiter für die Geschützkamera im Feld, nur zur Heckseite. */
export const PULT_BREITE = { navigator: HUFEISEN.breite, waffen: 2.75, technik: HUFEISEN.breite };
/** Gehbogen des Kapitäns um den Tisch (Augpunkt-Abstand zur Tischmitte; Grenzen in Grad). */
// R36 (E-R36-1): 2,35 → 2,65 — das Kapitänspult rückt 0,33 m nach außen (Hinterkante r 2,19, Hindernis bis 2,23).
// WARUM 2,65 statt der geplanten 2,55: Stand braucht ≥ 0,40 m zum Hindernis (2,23 + 0,40 = 2,63), und die Pult-Ecken
// (x ±0,42) liegen bei r 2,27 — bei 2,55 blieben dort nur 0,28 m Körperabstand.
export const RING = { radius: 2.65, winkel: 160 };
/** R36: waagerechter Abstand Augpunkt ↔ Tischmitte in den Kapitänsansichten (gebeugt / Draufsicht) — FEST, unabhängig
 *  vom Ring. WARUM: als der Ring nach außen ging, sollten Bilder, Übersichts-Neigung, Projektion und Außen-Schirm (alle auf
 *  kapAuge ausgerichtet) gleich bleiben; der Kapitän beugt sich dafür weiter vor (Vorbeugen = RING.radius − Wert). */
export const KAP_SICHT = { gebeugt: 1.9, draufsicht: 0.85 };
export const ALARMSTUFEN = ['gruen', 'gelb', 'rot'];

/** Farben linear (0..1), Stärken: Bänder/Lampen = Faktor auf die Farbe (HDR), Lichter = Candela (Punkt) bzw. Faktor.
 *  puls: Anteil, um den Bänder/Lichter bei Rot schwanken (Periode PULS_S). */
export const ALARM = {
  gruen: { band: [0.06, 0.85, 0.22], bandI: 1.15, lampe: [1.0, 0.84, 0.64], lampeI: 1.5,
           licht: [1.0, 0.86, 0.7], tischI: 12, raumI: 19, himmel: [0.55, 0.6, 0.66], boden: [0.2, 0.2, 0.18], himmelI: 0.5, puls: 0 },
  gelb:  { band: [1.0, 0.5, 0.04], bandI: 1.25, lampe: [1.0, 0.78, 0.5], lampeI: 1.3,
           licht: [1.0, 0.78, 0.5], tischI: 11, raumI: 17, himmel: [0.62, 0.55, 0.42], boden: [0.2, 0.18, 0.14], himmelI: 0.45, puls: 0 },
  rot:   { band: [1.0, 0.04, 0.02], bandI: 1.5, lampe: [1.0, 0.45, 0.38], lampeI: 0.45,
           licht: [1.0, 0.22, 0.16], tischI: 9, raumI: 16, himmel: [0.6, 0.22, 0.18], boden: [0.16, 0.06, 0.05], himmelI: 0.4, puls: 0.45 },
};
const PULS_S = 1.8;      // s je Pulsschlag (langsam: Gefechtsstationen, kein Stroboskop)
const UEBERGANG_S = 0.35; // s Zeitkonstante beim Umschalten
/** Treffer-Störung: Pegel 0..1 klingt mit abkling (s) ab; je takt-Schritt (1/s) neuer Flacker-Wert; Aussetzer = aus. */
export const STOER = { abkling: 0.55, takt: 22, aus: 0.06, deckel: 1 };
/** Leuchtgruppen (Index = Gruppe): 0–2 Hängeleuchte + Punktlicht, 3 Tischleuchte + Tischlicht, 4 alle Lichtbänder. */
export const GRUPPEN = ['backbord', 'steuerbord', 'heck', 'tisch', 'baender'];
/** Stromausfall: Licht/Bänder fallen auf aus (Anteil), Schirme auf schirmAus; Notlicht = umgefärbtes Halbkugel-Licht.
 *  Wiederanlauf je Gruppe (und Schirme) um 0..versatz s versetzt, Anlauf-Flackern anlauf s lang mit anlaufTakt Hz.
 *  flackerTakt: Hz der Flacker-Schritte bei flackern(). */
export const AMBIENTE = {
  aus: 0.03, schirmAus: 0.15, versatz: 0.6, anlauf: 0.75, anlaufTakt: 14, flackerTakt: 16,
  notlicht: { himmel: [0.75, 0.07, 0.04], boden: [0.2, 0.02, 0.015], I: 0.45 },
};
const AUGE = 1.7;
/** R29 Drehregler (Navigator, unter den drei Feldern der Fluglage): Knopf r/h (m), Rippen, Skalenring (Striche alle
 *  10°, lang alle 30°) auf einer Reglerleiste vor der Schirmfeld-Unterkante. leucht = Leuchtstärke der Griffmarke
 *  (unter der Bloom-Schwelle 1,1). s = Lage der Knopfmitte in der Schirmebene ab der Feld-Unterkante (y 0,99). */
export const KNOPF = { r: 0.04, h: 0.035, rippen: 20, ring: [0.047, 0.053, 0.058], striche: 36, leucht: 0.7,
  leiste: { oben: 0.078, unten: -0.072, tiefe: 0.09 }, s: 0.003, fuss: { r: 0.045, h: 0.006 } };
const _qd = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);

/** Knopf-Geometrie (lokal: Achse +Y, Boden y = 0, Marke Richtung −Z): gerippter Mantel (flach schattiert), Deckel,
 *  helle Marke auf dem Deckel und den Mantel hinunter. UV 0,25 = Körper, 0,75 = Marke (Karte T.knopf). */
function knopfGeometrie() {
  const { r, h, rippen } = KNOPF, rInnen = r * 0.9;
  const teile = [];
  const uvAuf = (g, u) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u, 0.5); return g; };
  // Mantel: 2·rippen Segmente, jede zweite Kante eingezogen → Rippen; θ = π liegt bei −Z (Marke)
  const mantel = new THREE.CylinderGeometry(r, r, h, rippen * 2, 1, true).translate(0, h / 2, 0);
  const p = mantel.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = i % (rippen * 2 + 1);
    if (k % 2) { p.setX(i, p.getX(i) * rInnen / r); p.setZ(i, p.getZ(i) * rInnen / r); }
  }
  teile.push(uvAuf(mantel, 0.25));
  // Deckel mit leichter Fase
  teile.push(uvAuf(new THREE.CylinderGeometry(r * 0.82, rInnen, 0.004, rippen * 2, 1, true).translate(0, h + 0.002, 0), 0.25));
  teile.push(uvAuf(new THREE.CircleGeometry(r * 0.82, rippen * 2).rotateX(-Math.PI / 2).translate(0, h + 0.004, 0), 0.25));
  // Griffmarke: Strich auf dem Deckel von der Mitte zum Rand + Strich den Mantel hinunter (über der Rippe bei −Z)
  teile.push(uvAuf(new THREE.BoxGeometry(0.008, 0.002, r * 0.66).translate(0, h + 0.005, -r * 0.47), 0.75));
  teile.push(uvAuf(new THREE.BoxGeometry(0.008, h * 0.85, 0.003).translate(0, h * 0.55, -r - 0.0005), 0.75));
  const flach = teile.map((g) => { const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose(); n.computeVertexNormals(); return n; });
  const g = mergeGeometries(flach, false);
  for (const x of flach) x.dispose();
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s1 = new THREE.Vector3(1, 1, 1);
/** Matrix aus Ort + Drehung (Reihenfolge YXZ: erst lokal kippen um X, dann gieren um Y). */
export function M(x, y, z, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s1);
}
export const mal = (a, b) => (a ? a.clone().multiply(b) : b);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Box-Projektion in Raumkoordinaten je Dreieck (Flächennormale entscheidet die Achse) → Kachelung in Metern. */
function weltUV(g, k) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, uv = g.attributes.uv.array;
  for (let t = 0; t < p.length / 9; t++) {
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < 3; i++) { const o = t * 9 + i * 3; nx += n[o]; ny += n[o + 1]; nz += n[o + 2]; }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let i = 0; i < 3; i++) {
      const o = t * 9 + i * 3, u = t * 6 + i * 2;
      if (ax >= ay && ax >= az) { uv[u] = p[o + 2] / k; uv[u + 1] = p[o + 1] / k; }
      else if (ay >= az) { uv[u] = p[o] / k; uv[u + 1] = p[o + 2] / k; }
      else { uv[u] = p[o] / k; uv[u + 1] = p[o + 1] / k; }
    }
  }
}

/** Kampfstation, Seitenprofil (d = Tiefe ab Vorderkante, y): Fußnische, gepanzerte Front mit Fase, Bedienplatte 21°,
 *  Schirmfeld 14° zurückgeneigt, Haube mit Überstand. Tiefe 1,0 m, Höhe 1,79 m (unter der Sichtlinie zum großen Schirm). */
const KAMPF_PROFIL = [[0.10, 0], [0.10, 0.12], [0, 0.16], [0, 0.80], [0.04, 0.84], [0.44, 0.99], [0.46, 0.99], [0.64, 1.70], [0.58, 1.74], [0.62, 1.79], [1.0, 1.79], [1.0, 0]];
/** Seitenwange (Panzerblech, 7 cm): steht etwas vor und über das Pult — rahmt den Schirm, wirkt wuchtig. */
const WANGE_PROFIL = [[-0.02, 0], [-0.02, 0.86], [0.40, 1.03], [0.56, 1.86], [1.02, 1.86], [1.02, 0]];
const PULT_T = 1.0;
const PLATTE_A = Math.atan2(0.15, 0.40);       // Neigung Bedienplatte
const FELD_B = Math.atan2(0.18, 0.71);         // Rückneigung Schirmfeld (14°)
/** R34 Profil mit Aufsatz: das Schirmfeld läuft in DERSELBEN Ebene (14° zurück) bis zur Haube auf kopf − 4 mm weiter,
 *  die Haube ist flach (kein Überstand mehr — er läge vor den Aufsatz-Monitoren). WARUM in der Ebene statt 10° gekippt
 *  (Frühwarnung): so bleibt das Schirmfeld EIN Rechteck (Bildausschnitt der Projektleitung), die Monitore stehen im
 *  Bedienbild genau von vorn, und ihre Oberkante liegt 1 cm weiter hinten (Sichtlinie Kapitän). */
const kampfProfil = (kopf) => {
  const y = kopf - 0.004, d = 0.46 + (y - 0.99) * Math.tan(FELD_B);
  return [[0.10, 0], [0.10, 0.12], [0, 0.16], [0, 0.80], [0.04, 0.84], [0.44, 0.99], [0.46, 0.99], [d, y], [1.0, y], [1.0, 0]];
};
/** R34 Wange bis zur Haube hochgezogen (gleiche Vorderkanten-Neigung wie R25, oben bündig mit der Haubenkante). */
const wangeProfil = (kopf) => [[-0.02, 0], [-0.02, 0.86], [0.40, 1.03], [0.40 + (kopf - 1.03) * 0.16 / 0.83, kopf], [1.02, kopf], [1.02, 0]];
/** R34 Aufsatz (E-R34-4): Spalt über den Schirmrahmen, Monitor-Rahmen, Luft bis zur Haube (m, in der Schirmebene);
 *  hinten = Pult-Tiefe inkl. Kabelkanal. */
export const AUFSATZ = { spalt: 0.012, rahmen: 0.02, luft: 0.004, hinten: 1.08 };
/** R34 großer Außen-Schirm rechts (E-R34-6): Breite, 16:9, Rahmen/Gehäusetiefe (m). */
export const AUSSEN = { breite: 3.0, format: 16 / 9, rahmen: 0.07, tiefe: 0.12 };
/** R47 Pultform (Seitenprofil) für station(): Schirmfeld-Neigung feldB (aus der Senkrechten), Feld-Anfang (d0 | y0),
 *  Bedienplatte ab p0 mit Neigung platteA (Länge platteL, Mitte platteW für das Blech), Abstand Feld-Anfang → Schirm-
 *  Unterkante rand (senkrecht, m), Frontoberkante front, Stoßleiste/Alarmband auf stoss/band, Tiefe (Haube bis tiefe,
 *  Kabelkanal kanal, Fallrohre rohrZ, haube = Länge der Haubenkante bis tiefe + 1 cm), hinten (Hindernis-Tiefe),
 *  lampenY (Statuslampen unter dem Hauptschirm), huelle (Mindesthöhe der Hülle), wangeT (Wangen-Tiefe), profil(kopf) /
 *  wange(kopf) → Profilpunkte. FORM_HOCH = Kampfstation von A/B (R25–R35, alle Zahlen wie vorher → bitgleich);
 *  FORM_FLACH = niedriges Pult der Kommandokanzel (R47, raum_c.js). */
const FORM_HOCH = {
  feldB: FELD_B, d0: 0.46, y0: 0.99, platteA: PLATTE_A, p0: [0.04, 0.84], platteL: 0.4, platteW: 0.213, rand: 0.075,
  stoss: 0.775, band: 0.7, tiefe: 1.0, haube: 1.01, kanal: 1.025, rohrZ: 1.03, hinten: AUFSATZ.hinten, lampenY: 1.017,
  huelle: 1.86, wangeT: 1.02, profil: kampfProfil, wange: wangeProfil,
};
/** R47 (Nutzer-Wahl V2 „Kommandokanzel“): Pult Oberkante ≤ 1,15 m, Aufsatz ≤ 1,35 m — der Kapitän sieht über die Pulte
 *  durch die Glasfront. Schirmfeld 65° aus der Senkrechten (25° steigend) ab (0,39 | 0,81): bei 0,60 m Schirmhöhe liegt die
 *  Oberkante der Schirmreihe mit Rahmen auf 1,15 m, mit 0,30-m-Aufsatz die Haube auf ≈ 1,26 m. WARUM 65°: bei steilerem Feld stiege die
 *  Schirmreihe über 1,15 m; flacher würde das Pult tiefer als 1,35 m und der Gang zur Scheibe zu schmal. Vom Stand (Auge
 *  1,7 m, 0,6 m vor der Front) schaut der Bediener ≈ 28° hinab, Normale·Blick ≈ 0,8 (lesbar). */
const FELD_FLACH = 65 * Math.PI / 180, PLATTE_FLACH = Math.atan2(0.09, 0.33);
const flachProfil = (kopf) => {
  const y = kopf - 0.004, d = 0.39 + (y - 0.81) * Math.tan(FELD_FLACH);
  return [[0.10, 0], [0.10, 0.12], [0, 0.16], [0, 0.68], [0.04, 0.72], [0.37, 0.81], [0.39, 0.81], [d, y], [d + 0.03, kopf], [1.36, kopf], [1.36, 0]];
};
/** Wange des flachen Pults: steht 4–6 cm über Platte und Feld (rahmt die liegenden Schirme), hinten bündig mit der Haube. */
const flachWange = (kopf) => [[-0.02, 0], [-0.02, 0.74], [0.35, 0.86], [0.39 + (kopf - 0.81) * Math.tan(FELD_FLACH) - 0.02, kopf + 0.04], [1.38, kopf + 0.04], [1.38, 0]];
export const FORM_FLACH = {
  feldB: FELD_FLACH, d0: 0.39, y0: 0.81, platteA: PLATTE_FLACH, p0: [0.04, 0.72], platteL: 0.3, platteW: 0.17, rand: 0.025,
  stoss: 0.655, band: 0.58, tiefe: 1.36, haube: 1.37, kanal: 1.385, rohrZ: 1.39, hinten: 1.44, lampenY: 0.822,
  huelle: 0, wangeT: 1.38, profil: flachProfil, wange: flachWange,
};
/** Kapitänspult am Tischrand: kleiner Keil. */
const KAP_PROFIL = [[0, 0.86], [0, 1.02], [0.26, 1.16], [0.32, 1.16], [0.32, 0.86]];
const KAP_C = Math.atan2(0.14, 0.26);
/** R39 (Nutzer: „Kapitänskonsole schwebt, nicht mit Boden und Tisch verbunden“): Sockel + Steg unter dem Kapitänspult als EIN
 *  Profilkörper (d = Abstand von der Pult-Hinterkante Richtung Tisch, y). Kapitänsseite: Fußnische (d 0,10 bis y 0,12) und
 *  5 cm unter die Pultkante zurückgesetzt; oben greift er in den Pultkörper (y 0,90 > Unterkante 0,86 — keine deckungsgleichen
 *  Flächen); tischwärts verlässt die Oberkante die Pult-Front bei y 0,991 (Steg-Deckel) und taucht bei r ≈ 1,81 unter die Randschräge (Rand außen r 1,83,
 *  y 0,95–0,99); darunter läuft die Stirn 3 cm innerhalb des Konus (r 1,05 → 1,5) bis in den Rahmenfuß (r 1,25–1,3, y 0–0,1).
 *  WARUM nie über 0,998: der Gradring liegt auf y 1,121 bis r 1,856, nichts Neues darf dort über 1,02 (E-R39-3); 0,998 hält
 *  auch die R36-Eckenprüfung (nur y > 1,005) unberührt. Eintauchtiefe am Konus für |x| ≤ KAP_SOCKEL.breite/2 gerechnet:
 *  nötig d ≥ 2,19 − √(r² − x²) = 0,749 (y 0,84) bzw. 1,207 (y 0,10); die Funktion ist konvex, die Sehne liegt also überall darüber. */
const KAP_SOCKEL = {
  breite: 0.74,
  profil: [[0.10, 0], [0.10, 0.12], [0.05, 0.17], [0.05, 0.90], [0.30, 0.998], [0.42, 0.955], [0.60, 0.90], [0.78, 0.83], [1.24, 0.10], [1.24, 0]],
  /** Fußplatte (rahmen) unter dem Sockel: so breit wie das Pult, vorn 2 cm vor der Fußnische, tischwärts bis in den Rahmenfuß. */
  platte: { breite: 0.80, d0: 0.08, d1: 1.0, hoehe: 0.025 },
};

/** Feste Streufunktion 0..1 (Flackern ohne Math.random, gleich bei gleicher Zeit). */
export function streu(n) {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Werkstatt einer Szene: Texturen, Materialien, Sammler je Material, Fabriken für Teile und Bedienelemente,
 * Hindernis-Liste. Am Ende baueNetze(szene) → je Material EIN Mesh + Lampen als InstancedMesh.
 */
export function werkstatt() {
  const T = brueckenTexturen();
  // ---------- Materialien ----------
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const MAT = {
    wand: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 1, color: 0xffffff, roughness: 0.78, metalness: 0.35 }),
    spanten: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 0.6, color: 0x8a8e8c, roughness: 0.7, metalness: 0.45 }),
    boden: std({ map: T.boden, bumpMap: T.bodenRelief, bumpScale: 1.5, color: 0xffffff, roughness: 0.55, metalness: 0.6 }),
    pult: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 0.5, color: 0x7c8278, roughness: 0.72, metalness: 0.4 }),
    // R35: Schilder hinterleuchtet (emissiveMap = nur Schriftpunkte + Bernstein-Leuchtfeld; 0,8 → übrige Schrift ≈ 0,3,
    // Schub-Rasten 0,8 linear, unter der Bloom-Schwelle 1,1)
    bedien: std({ map: T.bedien, emissiveMap: T.bedienLeucht, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.7, metalness: 0.35 }),
    rahmen: std({ color: 0x2c2e30, roughness: 0.42, metalness: 0.8 }),
    rohre: std({ color: 0x6e6a5e, roughness: 0.6, metalness: 0.45 }),
    kabel: std({ color: 0x18191a, roughness: 0.85, metalness: 0.05 }),
    metall: std({ color: 0xb0b0a8, roughness: 0.35, metalness: 0.85 }),
    griffRot: std({ color: 0x9c1a10, roughness: 0.5, metalness: 0.1 }),
    griffGelb: std({ color: 0xc8960f, roughness: 0.5, metalness: 0.1 }),
    tafel: std({ map: T.tafel, emissiveMap: T.tafelLeucht, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.65, metalness: 0.3 }),
    glas: std({ color: 0x050807, emissiveMap: T.glas, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.85, metalness: 0.0 }), // R24 Bildprüfung PL: 0,12 spiegelte die Tischleuchte als weißen Fleck über das Holo
    warn: std({ map: T.warn, roughness: 0.7, metalness: 0.2 }),
    band: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    // je Leuchtgruppe 0–3 ein Leuchtflächen-Material (WARUM: einzeln flackern ohne neue Lichter)
    lampe0: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    lampe1: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    lampe2: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    lampe3: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    deko: new THREE.MeshBasicMaterial({ map: T.deko, color: 0xffffff }),
    knopf: null, // R29: Drehregler (eigene Meshes, drehbar) — unten mit eigener 2×1-Karte
  };
  // R29 Drehregler: 2×1-Karte [Körper dunkel | Griffmarke hell], dieselbe als Leuchtkarte → nur die Marke leuchtet
  // (WARUM: Marke im gedämpften Gefechtslicht und im Stromausfall lesbar — Leuchtfarbe, ein Draw-Call je Knopf)
  T.knopf = new THREE.DataTexture(new Uint8Array([34, 35, 37, 255, 255, 246, 220, 255]), 2, 1);
  T.knopf.magFilter = T.knopf.minFilter = THREE.NearestFilter; T.knopf.colorSpace = THREE.SRGBColorSpace; T.knopf.needsUpdate = true;
  MAT.knopf = std({ map: T.knopf, emissiveMap: T.knopf, emissive: 0xffffff, emissiveIntensity: KNOPF.leucht, roughness: 0.42, metalness: 0.55 });
  const WELT_UV = { wand: KACHEL.wand, spanten: KACHEL.wand, boden: KACHEL.boden, pult: KACHEL.wand, warn: KACHEL.warn };

  // ---------- Sammler: Teile je Material ----------
  const teile = {};
  let ziel = teile;
  const dazu = (art, geo, m) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    if (m) g.applyMatrix4(m);
    if (WELT_UV[art]) weltUV(g, WELT_UV[art]);
    (ziel[art] ??= []).push(g);
    return g;
  };
  /** R31: Teile, die bau() anlegt, NICHT in die Raumnetze, sondern zurück als { art: [Geometrie] } (bewegliche Teile,
   *  z. B. Pendelleuchten als InstancedMesh). WARUM über dieselben Fabriken: gleiche Welt-UV/Materialarten wie der Raum. */
  const abseits = (bau) => { const alt = ziel, eigen = {}; ziel = eigen; try { bau(); } finally { ziel = alt; } return eigen; };
  const kasten = (art, w, h, d, m) => dazu(art, new THREE.BoxGeometry(w, h, d), m);
  const zylinder = (art, r, h, m, seg = 16) => dazu(art, new THREE.CylinderGeometry(r, r, h, seg), m);
  /** Zylinder zwischen zwei Punkten. */
  const rohr = (art, r, a, b, seg = 12) => {
    const ab = new THREE.Vector3().subVectors(b, a), l = ab.length();
    const g = new THREE.CylinderGeometry(r, r, l, seg);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ab.normalize());
    return dazu(art, g, new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, _s1));
  };
  /** Ebene mit UV-Maßstab (Kacheln je Meter) oder Viertel der Deko-Textur. */
  const ebene = (art, w, h, m, { kachel = 0, viertel = -1 } = {}) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      if (kachel) uv.setXY(i, uv.getX(i) * w / kachel, uv.getY(i) * h / kachel);
      if (viertel >= 0) { const o = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]][viertel]; uv.setXY(i, uv.getX(i) * 0.5 + o[0], uv.getY(i) * 0.5 + o[1]); }
    }
    return dazu(art, g, m);
  };
  const profilKoerper = (art, profil, breite, basis) => {
    const form = new THREE.Shape(profil.map(([d, y]) => new THREE.Vector2(d, y)));
    const g = new THREE.ExtrudeGeometry(form, { depth: breite, bevelEnabled: false });
    // Form-Ebene (d, y), Extrusion z → lokal: x = z − B/2, y = y, z = −d (Bedienseite +z)
    const dreh = new THREE.Matrix4().set(0, 0, 1, -breite / 2, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);
    return dazu(art, g, mal(basis, dreh));
  };
  /** Grundriss-Körper: Vieleck [[x, z], …] (Raum) von y0 bis y1 hochgezogen (Podeste, Stufen, Galerien). */
  const grundriss = (art, punkte, y0, y1) => {
    const form = new THREE.Shape(punkte.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(form, { depth: y1 - y0, bevelEnabled: false });
    // Form (x, −z), Extrusion +z → um X drehen: (x, y, z) → (x, z, −y); dann auf y0 heben
    return dazu(art, g, new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, y0, 0)));
  };
  const inM = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);

  // ---------- Kleinteile: Lampen (InstancedMesh) und Bedienelemente (gezählt) ----------
  const zahl = { kleinteile: 0 };
  const lampenM = [], lampenF = [], lampenBlink = [];
  const LAMPE_F = { gruen: [0.15, 0.9, 0.25], bernstein: [1.0, 0.45, 0.05], rot: [1.0, 0.06, 0.03], weiss: [0.85, 0.8, 0.65] };
  const lampe = (m, farbe = 'gruen', blink = false) => {
    const f = LAMPE_F[farbe];
    lampenM.push(m); lampenF.push(f[0] * 1.1, f[1] * 1.1, f[2] * 1.1); lampenBlink.push(blink);
  };
  /** Statusreihe: wenige Lampen, Farbfolge fest (WARUM: lesbar statt Christbaum). */
  const statusReihe = (mAt, n, abstand, farben, blinkIdx = -1) => {
    for (let i = 0; i < n; i++) lampe(mAt(-((n - 1) * abstand) / 2 + i * abstand), farben[i % farben.length], i === blinkIdx);
  };

  // Bedienelemente in einem Platten-Rahmen m: Y = Flächennormale, X = Breite, Z = zum Bediener
  const steuerhorn = (m) => {
    kasten('metall', 0.07, 0.16, 0.07, mal(m, M(0, 0.08, 0)));
    kasten('rahmen', 0.13, 0.07, 0.09, mal(m, M(0, 0.18, 0)));
    rohr('metall', 0.018, inM(m, -0.21, 0.19, 0), inM(m, 0.21, 0.19, 0), 10);
    for (const s of [1, -1]) {
      rohr('kabel', 0.026, inM(m, s * 0.21, 0.17, 0), inM(m, s * 0.21, 0.33, 0.03), 10);
      zylinder('griffRot', 0.014, 0.014, mal(m, M(s * 0.21, 0.335, 0.03)), 10);
    }
    zahl.kleinteile++;
  };
  const hebel = (m, griff = 'griffGelb', stellung = 0) => {
    kasten('kabel', 0.045, 0.012, 0.3, mal(m, M(0, 0.004, 0)));                 // Schlitz
    for (const s of [1, -1]) kasten('rahmen', 0.012, 0.07, 0.3, mal(m, M(s * 0.04, 0.035, 0))); // Kulisse
    const kopf = inM(m, 0, 0.25, -0.05 + stellung * 0.1);
    rohr('metall', 0.013, inM(m, 0, 0.02, 0.0), kopf, 10);
    rohr(griff, 0.028, kopf.clone().add(inM(m, -0.075, 0, 0).sub(inM(m, 0, 0, 0))), kopf.clone().add(inM(m, 0.075, 0, 0).sub(inM(m, 0, 0, 0))), 12);
    zahl.kleinteile++;
  };
  const drehknopf = (m) => {
    zylinder('rahmen', 0.05, 0.012, mal(m, M(0, 0.006, 0)), 20);
    zylinder('kabel', 0.034, 0.05, mal(m, M(0, 0.037, 0)), 16);
    kasten('griffGelb', 0.008, 0.012, 0.03, mal(m, M(0, 0.064, -0.014)));
    zahl.kleinteile++;
  };
  const feuerschalter = (m) => {
    kasten('warn', 0.17, 0.014, 0.17, mal(m, M(0, 0.007, 0)));
    kasten('rahmen', 0.1, 0.025, 0.1, mal(m, M(0, 0.026, 0)));
    zylinder('griffRot', 0.034, 0.03, mal(m, M(0, 0.05, 0)), 16);
    // Klappe offen (70°), Scharnier hinten
    kasten('griffRot', 0.12, 0.006, 0.12, mal(m, M(0, 0.04 + 0.06 * 0.94, -0.055 - 0.06 * 0.34, -110 * Math.PI / 180)));
    zahl.kleinteile++;
  };
  const schluessel = (m) => {
    zylinder('rahmen', 0.05, 0.012, mal(m, M(0, 0.006, 0)), 20);
    zylinder('metall', 0.022, 0.03, mal(m, M(0, 0.027, 0)), 14);
    kasten('metall', 0.01, 0.05, 0.026, mal(m, M(0, 0.065, 0, 0, 0.6)));
    kasten('griffGelb', 0.045, 0.034, 0.01, mal(m, M(0, 0.1, 0, 0, 0.6)));
    zahl.kleinteile++;
  };
  const zielkugel = (m) => {
    zylinder('rahmen', 0.085, 0.02, mal(m, M(0, 0.01, 0)), 24);
    dazu('kabel', new THREE.SphereGeometry(0.06, 16, 10), mal(m, M(0, 0.022, 0)));
    zahl.kleinteile++;
  };
  const pilz = (m) => {
    zylinder('griffGelb', 0.055, 0.02, mal(m, M(0, 0.01, 0)), 20);
    zylinder('kabel', 0.02, 0.04, mal(m, M(0, 0.04, 0)), 10);
    zylinder('griffRot', 0.045, 0.035, mal(m, M(0, 0.075, 0)), 20);
    zahl.kleinteile++;
  };

  // ---------- R34 Schilder + bewegliche Bedienelemente (Schnittstelle S1, E-R34-6) ----------
  /** Schild aus dem Atlas in T.bedien (Teil des bedien-Netzes → 0 Draw-Calls). m = Plattenrahmen (Y = Flächennormale,
   *  Z = zum Bediener) — Schrift liegt flach, Oberkante vom Bediener weg; h = Schildhöhe (m); anker = Bezugskante. */
  const schild = (text, m, h = 0.018, anker = 'mitte') => {
    const r = schildUV(text), w = h * r.verh;
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
    const dx = anker === 'links' ? w / 2 : anker === 'rechts' ? -w / 2 : 0;
    return dazu('bedien', g, mal(m, M(dx, 0.0015, 0, -Math.PI / 2)));
  };
  /** R35 Leuchtstreifen (bernstein, hinterleuchtet) w × l flach im Plattenrahmen m (l längs Z) — Teil des bedien-Netzes,
   *  Leuchtkraft über dessen emissiveMap (dimmt im Stromausfall mit) → 0 Draw-Calls. */
  const leuchtstreifen = (w, l, m) => {
    const g = new THREE.PlaneGeometry(w, l), uv = g.attributes.uv, r = LEUCHT_UV;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
    return dazu('bedien', g, mal(m, M(0, 0, 0, -Math.PI / 2)));
  };
  /** Matrix mit Maßstab (für die Einheits-Walze der Griffe: r 0,5, Höhe 1, Achse Y). */
  const S = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz));
  };
  /** Alle beweglichen Griffe = Instanzen EINER Walze (ein Draw-Call, baueNetze legt das InstancedMesh an). */
  const griffe = { teile: [], liste: [], mesh: null };
  const GRIFF_F = { metall: [0.5, 0.5, 0.47], schwarz: [0.035, 0.035, 0.035], rot: [0.5, 0.05, 0.03], gelb: [0.62, 0.42, 0.05], weiss: [0.62, 0.6, 0.52], stahl: [0.82, 0.82, 0.78], bernstein: [0.9, 0.5, 0.06] };
  const _gm = new THREE.Matrix4(), _gb = new THREE.Matrix4(), _gp = new THREE.Vector3();
  /**
   * Bewegliches Bedienelement (S1). rahmen = Welt-Matrix des Bezugs bei Wert min; bahn 'linear' (entlang achse, lokal,
   * weg m) oder 'kipp' (Drehung um lokal X von +winkel (zum Bediener) bis −winkel); teile = [{ m (lokal), farbe }];
   * griff = Griffpunkt lokal. → { name, art, min, max, rasten, mitte, achse, weg, treffer, setze(w), wert, griff(ziel) }
   * mitte = Griffpunkt in der Wegmitte, achse/weg = Griffpunkt min → max (Welt), treffer = Box3 Welt über den ganzen
   * Weg + 2 cm. setze klemmt auf [min, max] (Einrasten macht die Projektleitung), legt keine Objekte an.
   */
  const bewegt = ({ name, art, min, max, rasten = null, start, rahmen, bahn = 'linear', achse = V(0, 0, -1), weg = 0, winkel = 0, griff, teile }) => {
    const idx = teile.map((t) => griffe.teile.push({ farbe: GRIFF_F[t.farbe], m: t.m }) - 1);
    const ax = achse.clone().normalize();
    const bewegung = (u, ziel) => (bahn === 'kipp' ? ziel.makeRotationX(winkel - 2 * winkel * u) : ziel.makeTranslation(ax.x * u * weg, ax.y * u * weg, ax.z * u * weg));
    const griffBei = (u) => griff.clone().applyMatrix4(bewegung(u, new THREE.Matrix4())).applyMatrix4(rahmen);
    const p0 = griffBei(0), p1 = griffBei(1);
    const treffer = new THREE.Box3(), mb = new THREE.Matrix4(), c = new THREE.Vector3();
    for (let k = 0; k <= 16; k++) {
      mb.copy(rahmen).multiply(bewegung(k / 16, new THREE.Matrix4()));
      for (const t of teile) for (let e = 0; e < 8; e++) treffer.expandByPoint(c.set(e & 1 ? 0.5 : -0.5, e & 2 ? 0.5 : -0.5, e & 4 ? 0.5 : -0.5).applyMatrix4(t.m).applyMatrix4(mb));
    }
    treffer.expandByScalar(0.02);
    let wert = Math.min(max, Math.max(min, start)), u = (wert - min) / (max - min);
    const el = {
      name, art, min, max, rasten: rasten ? [...rasten] : null, mitte: griffBei(0.5), achse: p1.clone().sub(p0).normalize(), weg: p0.distanceTo(p1), treffer,
      get wert() { return wert; },
      /** Wert setzen (geklemmt) → Griffe stehen dort. → gesetzter Wert */
      setze(w) {
        if (!Number.isFinite(w)) return wert;
        wert = Math.min(max, Math.max(min, w)); u = (wert - min) / (max - min);
        const IM = griffe.mesh;
        if (!IM) return wert;
        _gb.copy(rahmen).multiply(bewegung(u, _gm));
        for (let i = 0; i < idx.length; i++) { _gm.copy(_gb).multiply(griffe.teile[idx[i]].m); IM.setMatrixAt(idx[i], _gm); }
        IM.instanceMatrix.needsUpdate = true;
        return wert;
      },
      /** Griffpunkt (Welt) beim jetzigen Wert. */
      griff(ziel = new THREE.Vector3()) { return ziel.copy(griff).applyMatrix4(bewegung(u, _gm)).applyMatrix4(rahmen); },
      /** Instanz-Nummern im InstancedMesh (Prüfung). */
      instanzen: idx,
    };
    griffe.liste.push(el);
    return el;
  };
  /** Tastenblock: dunkle Grundplatte, helle Stahltasten, eine Reihe gelber Funktionstasten (vorn). m = Plattenrahmen. */
  const tastenblock = (m, spalten = 9, reihen = 3, teilung = 0.034) => {
    const b = spalten * teilung + 0.026, t = reihen * teilung + 0.026;
    kasten('kabel', b, 0.014, t, mal(m, M(0, 0.007, 0)));
    kasten('rahmen', b + 0.012, 0.006, t + 0.012, mal(m, M(0, 0.003, 0)));
    for (let r = 0; r < reihen; r++) for (let s = 0; s < spalten; s++) {
      const x = (s - (spalten - 1) / 2) * teilung, z = (r - (reihen - 1) / 2) * teilung;
      kasten(r === reihen - 1 && s % 3 === 0 ? 'griffGelb' : 'metall', teilung * 0.76, 0.01, teilung * 0.76, mal(m, M(x, 0.019, z)));
    }
    zahl.kleinteile++;
  };
  /** Kippschalter-Reihe (fest): Leiste, Schutzbügel davor und dahinter, Hebel teils oben, teils unten. */
  const kippreihe = (m, n = 6, oben = [0, 2, 3], teilung = 0.05) => {
    const b = n * teilung + 0.03;
    kasten('rahmen', b, 0.012, 0.08, mal(m, M(0, 0.006, 0)));
    for (const s of [1, -1]) kasten('metall', b, 0.026, 0.005, mal(m, M(0, 0.025, s * 0.036)));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * teilung, a = oben.includes(i) ? -0.45 : 0.45;
      zylinder('metall', 0.009, 0.01, mal(m, M(x, 0.017, 0)), 10);
      zylinder('metall', 0.004, 0.036, mal(m, M(x, 0.022, 0, a)).multiply(M(0, 0.018, 0)), 8);
      zylinder('kabel', 0.007, 0.008, mal(m, M(x, 0.022, 0, a)).multiply(M(0, 0.038, 0)), 10);
    }
    zahl.kleinteile++;
  };
  /** Schieber in einer Bahn: Schlitz, zwei Schienen, Skala (striche: [{ u 0..1, lang, gelb }]) auf der Bediener-Seite
   *  (quer) bzw. rechts (längs); Kappe beweglich. richtung 'laengs' (+ = vom Bediener weg) | 'quer' (+ = nach rechts). */
  const schieber = (m, { name, min = 0, max = 1, start = min, laenge = 0.2, richtung = 'laengs', striche = [], farbe = 'gelb', rasten = null }) => {
    const mb = richtung === 'quer' ? mal(m, M(0, 0, 0, 0, -Math.PI / 2)) : m;   // in mb läuft die Bahn längs Z, + = −Z
    kasten('kabel', 0.012, 0.004, laenge + 0.03, mal(mb, M(0, 0.002, 0)));
    for (const s of [1, -1]) kasten('rahmen', 0.01, 0.012, laenge + 0.05, mal(mb, M(s * 0.016, 0.006, 0)));
    for (const { u, lang, gelb } of striche) kasten(gelb ? 'griffGelb' : 'metall', lang ? 0.026 : 0.014, 0.002, 0.003, mal(mb, M(0.024 + (lang ? 0.013 : 0.007), 0.001, laenge / 2 - u * laenge)));
    const el = bewegt({
      name, art: 'schieber', min, max, rasten, start, rahmen: mal(mb, M(0, 0, laenge / 2)), achse: V(0, 0, -1), weg: laenge, griff: V(0, 0.046, 0),
      teile: [{ m: S(0, 0.03, 0, 0.058, 0.026, 0.032), farbe }, { m: S(0, 0.045, 0, 0.06, 0.004, 0.01), farbe: 'schwarz' }],
    });
    zahl.kleinteile++;
    return el;
  };
  /** Schubhebel (Navigator, Nutzer: „Schubregler, der sich bewegt bzw. bedient werden kann“): T-Griff gleitet in einer
   *  Kulisse längs der Platte (+ = vom Bediener weg = mehr Schub); je Fahrtstufe eine Rastkerbe auf der rechten
   *  Kulissenwange (HALT rot) und ein Schild daneben. stufen = FAHRTSTUFEN ({ name, hebel }). m = Plattenrahmen Mitte.
   *  R35: hoch = Griffhöhe über der Platte, quer = Länge des Quergriffs, schildH = Schildhöhe (m); el.schilder = Box3
   *  (Welt) aller Schilder (Prüfung „im Feld“). */
  const schubhebel = (m, { name = 'schub', laenge = 0.26, stufen, hoch = 0.215, quer = 0.15, schildH = 0.017, leucht = false }) => {
    const min = stufen[0].hebel, max = stufen[stufen.length - 1].hebel, zU = (v) => laenge / 2 - (v - min) / (max - min) * laenge;
    const schilder = [];
    kasten('rahmen', 0.1, 0.012, laenge + 0.08, mal(m, M(0, 0.006, 0)));                 // Grundplatte
    kasten('kabel', 0.026, 0.003, laenge + 0.03, mal(m, M(0, 0.0135, 0)));                // Schlitz
    for (const s of [1, -1]) kasten('rahmen', 0.012, 0.04, laenge + 0.08, mal(m, M(s * 0.03, 0.032, 0))); // Kulissenwangen
    // R35 (Spieltest PL: „schwarz in schwarz“): Schlitz bernsteinfarben hinterleuchtet, Rastschilder groß + hell, SCHUB darüber
    if (leucht) leuchtstreifen(0.018, laenge + 0.02, mal(m, M(0, 0.0152, 0)));
    for (const st of stufen) {
      const z = zU(st.hebel);
      kasten(st.hebel === 0 ? 'griffRot' : 'griffGelb', leucht ? 0.03 : 0.014, 0.003, 0.006, mal(m, M(leucht ? 0.042 : 0.03, 0.0535, z)));  // Rastkerbe
      schilder.push([st.name.toUpperCase(), schild(st.name.toUpperCase(), mal(m, M(leucht ? 0.064 : 0.058, 0, z)), schildH, 'links')]);
    }
    if (leucht) schilder.push(['SCHUB', schild('SCHUB', mal(m, M(0, 0, -laenge / 2 - 0.05 - schildH / 2)), schildH)]);
    else schilder.push(['SCHUB', schild('SCHUB', mal(m, M(-0.058, 0, 0)), schildH, 'rechts')]);
    const el = bewegt({
      name, art: 'hebel', min, max, rasten: stufen.map((s) => s.hebel), start: 0, rahmen: mal(m, M(0, 0, laenge / 2)), achse: V(0, 0, -1), weg: laenge,
      griff: V(0, hoch, 0), teile: [
        { m: S(0, (0.017 + hoch - 0.041) / 2, 0, 0.02, hoch - 0.058, 0.02), farbe: 'metall' }, // Stange 0,017 … hoch − 0,041
        { m: S(0, hoch - 0.025, 0, 0.026, 0.03, 0.026), farbe: leucht ? 'metall' : 'schwarz' }, // Hals
        { m: S(0, hoch, 0, 0.038, quer, 0.038, 0, 0, Math.PI / 2), farbe: leucht ? 'stahl' : 'schwarz' }, // Quergriff (T)
        { m: S(0, hoch + 0.022, 0, 0.024, 0.008, 0.024), farbe: 'gelb' },                 // Rastknopf
        // R35: Bernstein-Kappen an den Griffenden (heller Stahl + Kappe = auf einen Blick vor dem dunklen Fach)
        ...(leucht ? [1, -1].map((s) => ({ m: S(s * (quer / 2 + 0.008), hoch, 0, 0.044, 0.016, 0.044, 0, 0, Math.PI / 2), farbe: 'bernstein' })) : []),
      ],
    });
    el.schilder = new THREE.Box3(); el.schildH = schildH;
    // R35: je Schild { text, mitte, normal (Welt, Schriftseite) } — für die Sichtprüfung (Schrift wirklich zu sehen?)
    const nS = V(0, 1, 0).transformDirection(m);
    el.schildFlaechen = schilder.map(([text, g]) => { g.computeBoundingBox(); el.schilder.union(g.boundingBox); return { text, mitte: g.boundingBox.getCenter(new THREE.Vector3()), normal: nS.clone() }; });
    zahl.kleinteile++;
    return el;
  };
  /** Kippschalter mit Schutzklappe (offen): Hebel zum Bediener = 0 (aus), vom Bediener weg = 1 (an). m = Plattenrahmen. */
  const kippschalter = (m, { name, start = 1, text = null }) => {
    kasten('warn', 0.06, 0.003, 0.09, mal(m, M(0, 0.0015, 0)));
    kasten('rahmen', 0.036, 0.008, 0.036, mal(m, M(0, 0.007, 0)));
    zylinder('metall', 0.009, 0.012, mal(m, M(0, 0.017, 0)), 12);                         // Bund (Oberkante 0,023)
    // Schutzklappe offen, R35 ganz zurückgeklappt (170°, liegt fast flach hinter dem Scharnier) — WARUM: bei 105° stand sie
    // senkrecht und lag in der Q-Ansicht als roter Balken schräg über Schalter und Schild (Befund PL)
    kasten('griffRot', 0.05, 0.004, 0.07, mal(m, M(0, 0.03, -0.035, -170 * Math.PI / 180)).multiply(M(0, 0, 0.035)));
    for (const s of [1, -1]) kasten('rahmen', 0.008, 0.02, 0.012, mal(m, M(s * 0.027, 0.02, -0.035)));                 // Scharnierböcke
    const schildG = text ? schild(text, mal(m, M(0, 0, 0.064)), 0.014) : null;
    const el = bewegt({
      name, art: 'kipp', min: 0, max: 1, rasten: [0, 1], start, rahmen: mal(m, M(0, 0.024, 0)), bahn: 'kipp', winkel: 0.45, griff: V(0, 0.047, 0),
      teile: [{ m: S(0, 0.0235, 0, 0.008, 0.039, 0.008), farbe: 'metall' }, { m: S(0, 0.047, 0, 0.015, 0.01, 0.015), farbe: 'schwarz' }],
    });
    if (schildG) { schildG.computeBoundingBox(); el.schilder = schildG.boundingBox.clone(); } // R35: Prüfung „Schild frei“
    zahl.kleinteile++;
    return el;
  };

  // ---------- Hindernisse ----------
  const hindernisse = [];
  const rund3 = (b) => { for (const k of Object.keys(b)) b[k] = Math.round(b[k] * 1000) / 1000; return b; };
  /** Gedrehtes Rechteck (lokal x0..x1 × z0..z1 in basis) als n achsparallele Streifen (WARUM: ein einziger Kasten
   *  um ein schräg stehendes Pult ragte 0,3 m in den Gang). */
  const kaesten = (basis, x0, x1, z0, z1, n = 1) => {
    for (let k = 0; k < n; k++) {
      const a = x0 + (x1 - x0) * k / n, e = x0 + (x1 - x0) * (k + 1) / n;
      const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
      for (const [x, z] of [[a, z0], [e, z0], [a, z1], [e, z1]]) {
        const p = new THREE.Vector3(x, 0, z).applyMatrix4(basis);
        b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x); b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z);
      }
      hindernisse.push(rund3(b));
    }
  };
  /** Box3 (Welt) aus einem lokalen Quader x0..x1 × y0..y1 × z0..z1 in basis (8 Ecken). */
  const weltBox = (basis, x0, x1, y0, y1, z0, z1) => {
    const b = new THREE.Box3();
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) b.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(basis));
    return b;
  };
  /** Schirmfeld (Rechteck in der Schirmebene, Rahmen eingeschlossen) für den Bildausschnitt beim Bedienen. */
  const schirmfeld = (m, breite, hoehe) => {
    const mitte = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(mitte, q, s);
    return { mitte, normal: new THREE.Vector3(0, 0, 1).applyQuaternion(q), breite, hoehe };
  };

  // ---------- Kampfstation ----------
  const schirmMat = (farbe) => new THREE.MeshBasicMaterial({ map: farbe === 'bernstein' ? T.schirmBernstein : T.schirmGruen, color: 0xffffff });
  /** Matrix für eine Fläche im Schirmfeld (Mitte x, Höhe y, Abstand vor dem Feld). */
  const feldM = (basis, x, y, vor, F = FORM_HOCH) => {
    const d = F.d0 + (y - F.y0) * Math.tan(F.feldB);
    return mal(basis, M(x, y + Math.sin(F.feldB) * vor, -d + Math.cos(F.feldB) * vor, -F.feldB));
  };
  /** Matrix auf der Bedienplatte (x quer, w = Abstand ab Vorderkante entlang der Platte, vor = über der Fläche). */
  const platteM = (basis, x, w, vor = 0, F = FORM_HOCH) => {
    const d = F.p0[0] + w * Math.cos(F.platteA), y = F.p0[1] + w * Math.sin(F.platteA);
    return mal(basis, M(x, y + Math.cos(F.platteA) * vor, -d + Math.sin(F.platteA) * vor, F.platteA));
  };
  const feldM0 = feldM, platteM0 = platteM; // R47: station() bindet die Pultform (form) an beide
  // ---------- R29 Drehregler ----------
  const knopfGeo = knopfGeometrie();
  /**
   * Reglerleiste (Panzerblech, steht KNOPF.leiste.tiefe vor der Schirmebene und taucht unten in die Bedienplatte) unter
   * dem Lageschirm (Mitte x = xl, Breite lb) mit je Drittel einem Drehknopf + Fuß + Skalenring. Knöpfe = eigene Meshes
   * (Material MAT.knopf, eine Geometrie) → in die Szene hängt sie der Raum. → [{ name, mesh, setze(w), winkel, mitte,
   * normal, radius }]
   * WARUM vor die Schirmebene statt auf die Bedienplatte: Knopfachse = Schirmnormale → in der Rahmen-Ansicht sieht man
   * den Knopf von vorn (Marke unverzerrt), und die Leiste bleibt unter der Sichtlinie vom Stand auf den Lageschirm.
   */
  const reglerLeiste = (basis, xl, lb, namen, PF = FORM_HOCH) => {
    const L = KNOPF.leiste, cB = Math.cos(PF.feldB), yS = (s) => PF.y0 + s * cB;
    kasten('rahmen', lb + 0.06, L.oben - L.unten, L.tiefe, feldM(basis, xl, yS((L.oben + L.unten) / 2), L.tiefe / 2, PF));
    const dritt = lb / 3, [r0, r1, r2] = KNOPF.ring, F = KNOPF.fuss;
    return namen.map((name, k) => {
      const x = xl + (k - (namen.length - 1) / 2) * dritt;
      const vorn = (vor) => feldM(basis, x, yS(KNOPF.s), L.tiefe + vor, PF);   // Leisten-Front, lokal z = Schirmnormale
      zylinder('kabel', F.r, F.h, mal(vorn(F.h / 2), M(0, 0, 0, Math.PI / 2)), 32);
      for (let i = 0; i < KNOPF.striche; i++) {
        const a = i * 2 * Math.PI / KNOPF.striche, lang = i % 3 === 0, ra = lang ? r2 : r1, rm = (r0 + ra) / 2;
        kasten(i === 0 ? 'griffGelb' : 'metall', lang ? 0.0035 : 0.0022, ra - r0, 0.0016, mal(vorn(0.0008), M(Math.sin(a) * rm, Math.cos(a) * rm, 0, 0, 0, -a)));
      }
      const mesh = new THREE.Mesh(knopfGeo, MAT.knopf);
      mesh.name = 'regler:' + name;
      mal(vorn(F.h), M(0, 0, 0, Math.PI / 2)).decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.updateMatrix();
      const q0 = mesh.quaternion.clone(), normal = V(0, 0, 1).transformDirection(vorn(0));
      let winkel = 0;
      zahl.kleinteile++;
      return {
        name, mesh, mitte: mesh.position.clone(), normal, radius: KNOPF.r,
        /** Knopf auf w (rad) drehen: 0 = Marke oben, + = im Uhrzeigersinn (vom Bediener gesehen). Keine neuen Objekte. */
        setze(w) {
          winkel = +w || 0;
          mesh.quaternion.copy(q0).multiply(_qd.setFromAxisAngle(_Y, -winkel));
          mesh.updateMatrix(); mesh.updateMatrixWorld();
        },
        get winkel() { return winkel; },
      };
    });
  };
  const SPALT = 0.1; // m zwischen Haupt- und Lageschirm (je 3 cm Rahmen + 4 cm Feld dazwischen)
  /**
   * Kampfstation an der Vorderkanten-Mitte von basis (lokal: +z = Bedienseite, x = Breite, Bediener-rechts = +x).
   * haupt: { farbe, b, h } · neben: { art: 'deko', viertel, seite } (Deko-Nebenschirm) · lage: { b, h, seite, karte }
   * (eigener Lageschirm, R27: neben dem Hauptschirm, gleiche Mitte/Neigung; beide zusammen mittig im Feld) ·
   * bedien(platteM-Fabrik) setzt Elemente und gibt die beweglichen zurück ({ name: Element }, R34 S1) · regler: ['gier', …]
   * (R29) = je Drittel des Lageschirms ein großer Drehknopf auf einer Reglerleiste direkt unter dem Lageschirm.
   * R34: aufsatz: { monitore: [{ name, b, h, x, mesh?, karte? }], lampenX? } = Monitor-Reihe über dem Schirmfeld in derselben
   * Ebene, Haube darüber (kopf = Oberkante); tiefer (m) senkt das Schirmfeld (Statuslampen wandern dann in den Aufsatz);
   * R35: breite (m, innen zwischen den Wangen, Standard HUFEISEN.breite) + versatz (m, Pultmitte quer zur Basis; der Stand
   * bleibt bei x 0) · kamera: { name, b, h } = fester Schirm im Schirmfeld auf der Seite GEGENÜBER dem Lageschirm
   * (Reihenfolge Kamera | Haupt | Lage, je SPALT), gleiche Mitte/Neigung · haupt.nutz (m) = der Hauptschirm füllt nur
   * diesen Teil seines Platzes (außen, vom Lageschirm weg); der Rest heißt fach → bedien bekommt fachM(u, s) (Rahmen in
   * der Schirmebene: Y = Normale, −Z = oben; u quer ab Fachmitte, s = Höhe ab Schirmmitte). Das Schirmfeld umfasst alles.
   * stand = [x, z] (m, Basis vor dem Versatz; Standard 0 / 0,6 vor der Front).
   * (R34-Schwenkarm entfällt in R35: Nutzer „Turmbildschirm integrieren, die Station breiter machen“.)
   */
  const station = (basis, { haupt, neben, lage, bedien, lampen, regler: reglerNamen, aufsatz = null, tiefer = 0, breite = HUFEISEN.breite, versatz = 0, kamera = null, stand = [0, 0.6], form = FORM_HOCH }) => {
    const F = form, B = breite, cB = Math.cos(F.feldB), tB = Math.tan(F.feldB), AU = AUFSATZ;
    const feldM = (b, x, y, vor) => feldM0(b, x, y, vor, F), platteM = (b, x, w, vor) => platteM0(b, x, w, vor, F);
    const basis0 = basis;                                    // Bezug für den Stand (Pultachse vor R35)
    basis = mal(basis0, M(versatz, 0, 0));                   // Pultkörper-Mitte; alle x unten ab hier
    const yS = (s) => F.y0 + s * cB;                         // Höhe eines Punkts der Schirmebene (s = Abstand ab y 0,99)
    const { b, h } = haupt, yc = F.y0 + F.rand - tiefer + h * cB / 2, sc = (yc - F.y0) / cB;
    const sOben = sc + Math.max(h, lage ? lage.h : 0) / 2 + 0.03;            // Oberkante der Schirmrahmen
    const hA = aufsatz ? Math.max(...aufsatz.monitore.map((x) => x.h)) : 0;
    const sA = sOben + AU.spalt + AU.rahmen + hA / 2;                       // Mitte der Aufsatz-Monitore
    const sKopf = sA + hA / 2 + AU.rahmen + AU.luft;
    const kopf = aufsatz ? yS(sKopf) : 1.79;                                // Oberkante Haube = Wangen
    const hinten = aufsatz ? F.hinten : PULT_T + 0.02;
    profilKoerper('pult', aufsatz ? F.profil(kopf) : KAMPF_PROFIL, B, basis);
    for (const s of [1, -1]) profilKoerper('rahmen', aufsatz ? F.wange(kopf) : WANGE_PROFIL, 0.07, mal(basis, M(s * (B / 2 + 0.035), 0, 0)));
    kasten('rahmen', B + 0.02, 0.05, 0.04, mal(basis, M(0, F.stoss, 0.0)));             // Stoßleiste
    kasten('band', B - 0.1, 0.03, 0.012, mal(basis, M(0, F.band, 0.006)));               // Alarmband an der Front
    kasten('kabel', B - 0.1, 0.1, 0.02, mal(basis, M(0, 0.06, -0.09)));                // Fußnische dunkel
    if (aufsatz) {
      // Haubenkante (zwischen den Wangen, oben bündig), Trennleiste Schirmfeld | Aufsatz, Kabelkanal hinten mit Fallrohren
      const dK = F.d0 + (kopf - 0.004 - F.y0) * tB;
      kasten('rahmen', B - 0.01, 0.025, F.haube - dK, mal(basis, M(0, kopf - 0.0125, -(dK - 0.01 + F.tiefe) / 2)));
      kasten('rahmen', B - 0.04, 0.012, 0.035, feldM(basis, 0, yS(sOben + AU.spalt / 2), 0.0));
      kasten('kabel', B - 0.3, 0.05, 0.05, mal(basis, M(0, kopf - 0.04, -F.kanal)));
      for (const s of [1, -1]) rohr('kabel', 0.02, inM(basis, s * (B / 2 - 0.3), kopf - 0.06, -F.rohrZ), inM(basis, s * (B / 2 - 0.3), 0.0, -F.rohrZ), 8);
    } else kasten('rahmen', B + 0.02, 0.03, 0.4, mal(basis, M(0, 1.805, -0.8)));       // Haubenkante (alt)
    // Schirmreihe quer (u = x ab Pultmitte), in Richtung sl = Seite des Lageschirms: [Kamera] | Haupt | [Lage], je SPALT,
    // alles zusammen mittig im Pult. Hauptschirm-Platz b; nutz < b → Schirm außen, Fach (Schubhebel R35) innen zur Lage.
    const sl = lage ? lage.seite : 1, kb = kamera ? kamera.b + SPALT : 0;
    const gesamt = (lage ? b + SPALT + lage.b : b) + kb, u0 = -sl * gesamt / 2;
    const xh = u0 + sl * (kb + b / 2);                                        // Mitte des Hauptschirm-Platzes
    const nutz = haupt.nutz ?? b, xs = xh - sl * (b - nutz) / 2;              // Mitte des sichtbaren Hauptschirms
    // Fach = freie Fläche zwischen Lage-Rahmen und Hauptschirm-Rahmen (nur bei nutz < b): Mitte xf, Breite fb
    const fI = xh + sl * (b / 2 + SPALT - 0.03), fA = xs + sl * (nutz / 2 + 0.03), xf = (fI + fA) / 2, fb = Math.abs(fA - fI);
    // Bedienplatte: ruhiges Panzerblech
    ebene('bedien', B - 0.14, F.platteL, mal(platteM(basis, 0, F.platteW, 0.003), M(0, 0, 0, -Math.PI / 2)), { kachel: KACHEL.bedien });
    // fachM(u, s, vor): Rahmen in der Schirmebene (Y = Normale zum Bediener, X = quer, −Z = oben) — Mitte = Fachmitte
    // auf Höhe der Schirmmitte (WARUM als Plattenrahmen: dieselben Bauteile wie auf der Bedienplatte, nur hochgestellt)
    // WARUM ab FACH_T: die Fach-Rückwand (kabel, 12 mm) steht vor der Feldebene — Teile auf vor 0 lagen IN ihr, die flachen
    // Schilder (1,5 mm) waren unsichtbar (Browser-Befund PL R35)
    const FACH_T = 0.012;
    const fachM = (u = 0, s = 0, vor = 0) => mal(feldM(basis, xf + u, yc + s * cB, FACH_T + vor), M(0, 0, 0, Math.PI / 2));
    const bedienEl = bedien((x, w) => platteM(basis, x, w, 0.003), fachM) ?? {};
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(nutz, h), schirmMat(haupt.farbe));
    kasten('rahmen', nutz + 0.06, h + 0.06, 0.04, feldM(basis, xs, yc, 0.01));
    feldM(basis, xs, yc, 0.032).decompose(mesh.position, mesh.quaternion, mesh.scale);
    if (nutz < b) {
      // Fach: dunkles Feld auf Rahmenhöhe (eingelassen wirkt es durch die Rahmen ringsum) — Bauteile setzt bedien(fachM)
      kasten('kabel', fb, h, FACH_T, feldM(basis, xf, yc, FACH_T / 2));
      for (const o of [1, -1]) kasten('rahmen', fb + 0.01, 0.03, 0.04, feldM(basis, xf, yc + o * (h / 2 + 0.015) * cB, 0.01)); // Leisten oben/unten
    }
    // R35 Geschützkamera als fester Schirm im Feld (vorher Schwenkarm): eigenes Mesh, Karte setzt die Projektleitung
    let kamMesh = null;
    const xk = u0 + sl * (kamera ? kamera.b / 2 : 0);
    if (kamera) {
      kasten('rahmen', kamera.b + 0.06, kamera.h + 0.06, 0.04, feldM(basis, xk, yc, 0.01));
      kasten('warn', kamera.b * 0.4, 0.012, 0.004, feldM(basis, xk - kamera.b * 0.2, yc - (kamera.h / 2 + 0.015) * cB, 0.03)); // Kennstreifen
      kamMesh = new THREE.Mesh(new THREE.PlaneGeometry(kamera.b, kamera.h), new THREE.MeshBasicMaterial({ map: T.schirmBernstein, color: 0xffffff }));
      kamMesh.name = 'oben:' + kamera.name;
      feldM(basis, xk, yc, 0.032).decompose(kamMesh.position, kamMesh.quaternion, kamMesh.scale);
    }
    // Lageschirm: eigenes Mesh + eigenes Material (map setzt die Projektleitung), gleiche Mitte und Neigung
    let lageMesh = null, regler = null;
    const xl = lage ? lage.seite * (gesamt / 2 - lage.b / 2) : 0;
    if (lage) {
      kasten('rahmen', lage.b + 0.06, lage.h + 0.06, 0.04, feldM(basis, xl, yc, 0.01));
      lageMesh = new THREE.Mesh(new THREE.PlaneGeometry(lage.b, lage.h), new THREE.MeshBasicMaterial({ map: lage.karte, color: 0xffffff }));
      feldM(basis, xl, yc, 0.032).decompose(lageMesh.position, lageMesh.quaternion, lageMesh.scale);
    }
    // R29 Drehregler unter den Feld-Dritteln des Lageschirms (Nutzer: „unter jeden Bildschirm einen Drehregler“)
    if (lage && reglerNamen?.length) regler = reglerLeiste(basis, xl, lage.b, reglerNamen, F);
    // Nebenschirm (Deko)
    if (neben) {
      const nb = neben.b ?? 0.4, nh = neben.h ?? 0.3, x = neben.seite * (b / 2 + 0.09 + nb / 2), y = yc + 0.04;
      kasten('rahmen', nb + 0.05, nh + 0.05, 0.035, feldM(basis, x, y, 0.01));
      ebene('deko', nb, nh, feldM(basis, x, y, 0.029), { viertel: neben.viertel });
    }
    // Feld-Rechteck in der Schirmebene (u = x, s = Abstand ab y 0,99): ganze Schirmreihe (+ Reglerleiste) (+ Aufsatz)
    const feld = {
      u0: Math.min(u0, u0 + sl * gesamt) - 0.03, u1: Math.max(u0, u0 + sl * gesamt) + 0.03,
      s0: sc - Math.max(h, lage ? lage.h : 0, kamera ? kamera.h : 0) / 2 - 0.03, s1: sOben,
    };
    if (regler) feld.s0 = Math.min(feld.s0, KNOPF.leiste.unten);
    // R34 Aufsatz: Monitore (eigene Meshes, Karte setzt die Projektleitung) + Statuslampen
    const oben = {};
    if (aufsatz) {
      for (const mo of aufsatz.monitore) {
        kasten('rahmen', mo.b + 2 * AU.rahmen, mo.h + 2 * AU.rahmen, 0.04, feldM(basis, mo.x, yS(sA), 0.01));
        const om = new THREE.Mesh(new THREE.PlaneGeometry(mo.b, mo.h), new THREE.MeshBasicMaterial({ map: mo.karte ?? T.schirmGruen, color: 0xffffff }));
        om.name = mo.mesh ?? 'oben:' + mo.name;
        feldM(basis, mo.x, yS(sA), 0.032).decompose(om.position, om.quaternion, om.scale);
        oben[mo.name] = om;
        feld.u0 = Math.min(feld.u0, mo.x - mo.b / 2 - AU.rahmen); feld.u1 = Math.max(feld.u1, mo.x + mo.b / 2 + AU.rahmen);
      }
      feld.s1 = sA + hA / 2 + AU.rahmen;
    }
    if (kamMesh) oben[kamera.name] = kamMesh;
    // Statusreihe: unter dem Hauptschirm — bei gesenktem Feld (tiefer) im Aufsatz auf einer dunklen Leiste
    if (tiefer > 0 && aufsatz) {
      const lx = aufsatz.lampenX ?? 0, n = lampen.length;
      kasten('rahmen', n * 0.09 + 0.05, 0.07, 0.012, feldM(basis, lx, yS(sA), 0.0));
      statusReihe((x) => mal(feldM(basis, lx + x, yS(sA), 0.004), M(0, 0, 0, Math.PI / 2)), n, 0.09, lampen, 1);
    } else statusReihe((x) => mal(feldM(basis, xs + x, F.lampenY, 0.004), M(0, 0, 0, Math.PI / 2)), lampen.length, 0.09, lampen, 1);
    kaesten(basis, -B / 2 - 0.07, B / 2 + 0.07, -hinten, 0.02, 6);
    // Hülle: Boden bis Haube, Wangen eingeschlossen (Schirme liegen innen — unten zur Sicherheit dazugenommen)
    const huelle = weltBox(basis, -B / 2 - 0.07, B / 2 + 0.07, 0, Math.max(kopf, F.huelle), -hinten, 0.02);
    // Ebene des Feldes: lokal x = u, y = s, z = Normale (Ursprung u 0, s 0, 3,2 cm vor der Ebene wie die Schirme)
    const Fm = feldM(basis, 0, F.y0, 0.032);
    // Blickziel vom Stand = Mitte von Schirmfeld + Aufsatz (R35: die Geschützkamera liegt jetzt im Feld)
    const blick = inM(Fm, (feld.u0 + feld.u1) / 2, (feld.s0 + feld.s1) / 2, 0);
    return {
      mesh, lage: lageMesh, huelle, mitte: mesh.position.clone(), stand: new THREE.Vector3(stand[0], AUGE, stand[1]).applyMatrix4(basis0),
      schirmfeld: schirmfeld(mal(Fm, M((feld.u0 + feld.u1) / 2, (feld.s0 + feld.s1) / 2, 0)), feld.u1 - feld.u0, feld.s1 - feld.s0), regler,
      oben, bedien: bedienEl, kopf, blick,
      // R35: Wangen als eigene Box3 (Welt) — nur bei achsparallelem Pult (Navigator) genau; siehe raum.js verdecker
      wangen: [1, -1].map((sx) => weltBox(basis, Math.min(sx * B / 2, sx * (B / 2 + 0.07)), Math.max(sx * B / 2, sx * (B / 2 + 0.07)), 0, kopf, -F.wangeT, 0.02)),
      // R47: Pultform (Prüfungen des flachen Pults lesen Feld-Neigung und Tiefe)
      form: F,
    };
  };

  /** Alle Teile zu Netzen (je Material eins) + Lampen-Instanzen in die Szene. */
  const baueNetze = (szene) => {
    const netze = {};
    for (const [art, liste] of Object.entries(teile)) {
      const g = mergeGeometries(liste, false);
      for (const x of liste) x.dispose();
      g.computeBoundingSphere();
      const n = new THREE.Mesh(g, MAT[art]); n.name = 'raum:' + art; n.matrixAutoUpdate = false;
      szene.add(n); netze[art] = n;
    }
    const lampenGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.01, 12).translate(0, 0.005, 0);
    const lampen = new THREE.InstancedMesh(lampenGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), lampenM.length);
    lampenM.forEach((m, i) => { lampen.setMatrixAt(i, m); lampen.setColorAt(i, new THREE.Color(lampenF[i * 3], lampenF[i * 3 + 1], lampenF[i * 3 + 2])); });
    lampen.name = 'raum:lampen'; lampen.matrixAutoUpdate = false; lampen.computeBoundingSphere(); szene.add(lampen);
    const blinkIdx = Int16Array.from(lampenBlink.flatMap((b, i) => (b ? [i] : [])));
    zahl.kleinteile += lampenM.length;
    // R34: alle beweglichen Griffe als EIN InstancedMesh (Einheits-Walze, Farbe je Instanz). WARUM feste Hüllkugel aus
    // den Treffer-Boxen (ganzer Weg): sonst schnitte Raycast/Frustum einen verschobenen Griff ab, und neu rechnen je
    // setze() hieße Arbeit je Bild.
    let griffMesh = null;
    if (griffe.teile.length) {
      MAT.griffe = std({ color: 0xffffff, roughness: 0.45, metalness: 0.45 });
      griffMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 14), MAT.griffe, griffe.teile.length);
      griffMesh.name = 'bedien:griffe'; griffMesh.matrixAutoUpdate = false;
      griffe.teile.forEach((t, i) => griffMesh.setColorAt(i, new THREE.Color(...t.farbe)));
      griffe.mesh = griffMesh;
      for (const e of griffe.liste) e.setze(e.wert);
      const box = new THREE.Box3();
      for (const e of griffe.liste) box.union(e.treffer);
      griffMesh.boundingBox = box.clone(); griffMesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      szene.add(griffMesh);
    }
    return { netze, lampen, lampenF, blinkIdx, griffe: griffMesh };
  };

  return {
    T, MAT, KACHEL, dazu, abseits, kasten, zylinder, rohr, ebene, profilKoerper, grundriss, inM, V, lampe, statusReihe,
    steuerhorn, hebel, drehknopf, feuerschalter, schluessel, zielkugel, pilz,
    schild, bewegt, tastenblock, kippreihe, schieber, schubhebel, kippschalter, griffe,
    hindernisse, rund3, kaesten, weltBox, schirmfeld, schirmMat, feldM, platteM, station, baueNetze, zahl,
  };
}

/** Pult-Basis im Hufeisen: Front bei Winkel w (Grad, 0 = Heck), Bedienseite zur Tischmitte (Tisch bei z = tz). */
export const hufeisenM = (grad, tz) => {
  const R_FRONT = TISCH.rand + HUFEISEN.abstand, w = grad * Math.PI / 180;
  return M(-Math.sin(w) * R_FRONT, 0, tz - Math.cos(w) * R_FRONT, 0, w);
};

/**
 * Drei Kampfstationen als Hufeisen um den Tisch (bei z = tz): Navigator Bug-Mitte, Waffen Backbord-vorne (+X),
 * Technik Steuerbord-vorne (−X). R28: Navigator mit Fluglage-Schirm (lage, 1,06 × 0,48 ≈ 2,2:1) links neben dem
 * Hauptschirm (0,90 × 0,56) — WARUM so: beide zusammen 2,06 m + Rahmen passen zwischen die Wangen (≤ 1,10 je Seite).
 * Funken an den Haubenkanten → funken. → { nav, waf, tec, rFront }
 */
export function baueHufeisen(W, { tz, funken }) {
  const { T, station, steuerhorn, feuerschalter, zielkugel, schluessel, tastenblock, kippreihe, schieber, schubhebel, schild } = W;
  // R34 Skalen: Striche je Viertel (Technik) bzw. je halben km (Reichweite, lang je km, gelb = Standard 2,5 km)
  const viertel = [0, 0.25, 0.5, 0.75, 1].map((u) => ({ u, lang: u === 0 || u === 0.5 || u === 1 }));
  const km = [];
  for (let k = 0; k <= 10; k++) km.push({ u: k / 10, lang: k % 2 === 0, gelb: k === 3 });
  // R34 (Nutzer: „die neuen Bildschirme sollen passend integriert werden“): Route + Bugkamera im Aufsatz über dem
  // Schirmfeld statt frei auf der Haube (R33e verdeckten sie 7 % der Übersicht). Namen und Mesh-Namen bleiben.
  const nav = station(hufeisenM(180, tz), {
    // R35 (Nutzer: „Bildschirm halbieren wie eingezeichnet und den Schubregler links daneben“): Tafel nur noch in der
    // rechten Hälfte ihres Platzes (0,45 × 0,56), im frei gewordenen Fach der Schubhebel senkrecht in der Schirmebene
    haupt: { farbe: 'gruen', b: 0.9, h: 0.56, nutz: 0.45 }, lage: { b: 1.06, h: 0.48, seite: -1, karte: T.schirmGruen },
    lampen: ['gruen', 'gruen', 'bernstein', 'gruen', 'weiss'],
    // R29: die zwei kleinen Drehknöpfe unter der Fluglage entfallen — dort stehen jetzt die drei großen Regler
    regler: ['gier', 'nick', 'roll'],
    aufsatz: { monitore: [{ name: 'route', b: 0.9, h: 0.3, x: -0.5, mesh: 'pilot:route' }, { name: 'voraus', b: 0.9, h: 0.3, x: 0.5, mesh: 'pilot:voraus' }] },
    // R34 (Nutzer: „primär Tastaturen, Regler; Pilot hat einen Schubregler, der sich bewegt“): Tastenblock links,
    // Steuerhorn Mitte. R35: Schubhebel im Fach (oben = mehr Schub) — WARUM dort: auf der Platte rechts unten war er vom
    // Posten aus angeschnitten; in der Schirmebene liegt er im Bildausschnitt. Griff kurz (15 cm), damit er aus der
    // Rahmen-Ansicht nicht über die Tafel ragt; R35 Nachbesserung: Schilder 4,6 cm (Schrift 3,6 cm), hell hinterleuchtet, Schlitz bernstein, Griff Stahl +
    // Bernstein-Kappen; Hebel links im Fach (u −0,11), damit die breiten Schilder rechts daneben ins Fach passen.
    bedien: (p, fach) => {
      tastenblock(p(-0.6, 0.2));
      steuerhorn(p(0, 0.19));
      return { schub: schubhebel(fach(-0.11, 0.0), { stufen: FAHRTSTUFEN, laenge: 0.33, hoch: 0.15, quer: 0.11, schildH: 0.046, leucht: true }) };
    },
  });
  // R27: Waffen mit Feuerleit-Lageschirm 4:3 rechts, Technik mit Schadensbild 11:6 (≈ 1,83:1, Schiff längs) links —
  // je gleich hoch wie der Hauptschirm (WARUM: eine Bildhöhe, eine Neigung → ruhiges Schirmfeld, ein Bildausschnitt).
  // R34: Feld 4,5 cm tiefer, Aufsatz mit einem 3:1-Monitor (Waffen: Status, Technik: Reaktor) + Statuslampen — WARUM
  // klein (0,54 × 0,18): über beiden Pulten laufen die Sichtlinien des Kapitäns zur Projektion bzw. zum Außenschirm ab
  // ~1,88 m (Frühwarnung R34).
  // R35 (Nutzer: „Turmbildschirm integrieren, die gesamte Station breiter machen, sodass es passt“): Geschützkamera
  // 0,80 × 0,45 (16:9) als fester Schirm links im Feld (Kamera | Tafel | Lage), Pult innen 2,75 m statt 2,2 m — nur zur
  // Heckseite verbreitert (versatz −0,275; der Stand bleibt). WARUM Heck: zur Bugseite blieben in B nur 0,13 m bis zur
  // Galerie und 1–3 cm bis zu den Kapitäns-Sichtlinien (Frühwarnung R35); Haube unverändert hoch. Zielkugel + Feuerschalter
  // unter der Kamera (zielen und feuern), Schlüssel + Tasten unter der Tafel, Reichweite unter der Lage (x ab Pultmitte).
  const waf = station(hufeisenM(-HUFEISEN.seite, tz), {
    haupt: { farbe: 'bernstein', b: 0.8, h: 0.6 }, lage: { b: 0.8, h: 0.6, seite: 1, karte: T.schirmBernstein },
    kamera: { name: 'kamera', b: 0.8, h: 0.45 }, breite: PULT_BREITE.waffen, versatz: (HUFEISEN.breite - PULT_BREITE.waffen) / 2,
    // Stand 0,2 m Richtung Kamera und 0,1 m zurück: vom alten Stand lag beim Blick auf die Feldmitte die Lage halb außerhalb;
    // ganz mittig (−0,275 | 0,6) stünde er in der (achsparallelen) Pult-Hülle → Sichtprüfungen der PL starteten „im Pult“
    stand: [-0.2, 0.7],
    lampen: ['bernstein', 'gruen', 'rot', 'gruen', 'bernstein'], tiefer: 0.045,
    aufsatz: { monitore: [{ name: 'status', b: 0.54, h: 0.18, x: 0.9 }], lampenX: 0 },
    bedien: (p) => {
      zielkugel(p(-1.05, 0.2));
      feuerschalter(p(-0.72, 0.22));
      schluessel(p(-0.38, 0.24));
      tastenblock(p(0.02, 0.2));
      const xr = 0.9;
      const reichweite = schieber(p(xr, 0.22), { name: 'reichweite', min: 1000, max: 6000, start: 2500, laenge: 0.25, richtung: 'quer', striche: km, farbe: 'gelb' });
      for (let k = 1; k <= 6; k++) schild(String(k), p(xr - 0.125 + (k - 1) * 0.05, 0.155), 0.016);
      schild('REICHWEITE KM', p(xr, 0.285), 0.016);
      return { reichweite };
    },
  });
  const tec = station(hufeisenM(HUFEISEN.seite, tz), {
    haupt: { farbe: 'gruen', b: 0.8, h: 0.6 }, lage: { b: 1.1, h: 0.6, seite: -1, karte: T.schaden },
    lampen: ['gruen', 'bernstein', 'gruen', 'rot'], tiefer: 0.045,
    aufsatz: { monitore: [{ name: 'reaktor', b: 0.54, h: 0.18, x: 0.55 }], lampenX: -0.45 },
    bedien: (p) => {
      const el = {};
      [['antrieb', 'ANTRIEB', 'gelb'], ['waffen', 'WAFFEN', 'rot'], ['reparatur', 'REPARATUR', 'weiss']].forEach(([name, text, farbe], i) => {
        const x = -0.74 + i * 0.19;
        el[name] = schieber(p(x, 0.23), { name, min: 0, max: 1, start: 0.5, laenge: 0.2, richtung: 'laengs', striche: viertel, farbe });
        schild(text, p(x, 0.06), 0.014);
      });
      kippreihe(p(0.06, 0.22));
      tastenblock(p(0.64, 0.2));
      return el;
    },
  });
  for (const [g, st] of [[180, nav], [-HUFEISEN.seite, waf], [HUFEISEN.seite, tec]]) funken.push({ pos: new THREE.Vector3(0, st.kopf, -0.85).applyMatrix4(hufeisenM(g, tz)), normal: V(0, 1, 0) });
  return { nav, waf, tec, rFront: TISCH.rand + HUFEISEN.abstand };
}

/** Lagetisch (bei z = tz) mit Kapitänspult am Heckrand; Hindernisse dazu. → { kapB, kapFlM, kapSchirm, feld (R34: Schirm +
 *  Schalter), bedien: { feed } (R34 S1) } */
export function baueLagetisch(W, { tz }) {
  const { dazu, kasten, profilKoerper, statusReihe, schirmMat, hindernisse, rund3 } = W;
  const TZ = tz;
  dazu('rahmen', new THREE.CylinderGeometry(1.25, 1.3, 0.1, 48), M(0, 0.05, TZ));
  dazu('pult', new THREE.CylinderGeometry(1.5, 1.05, 0.76, 48), M(0, 0.48, TZ));
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; kasten('spanten', 0.08, 0.6, 0.18, M(Math.sin(a) * 1.28, 0.48, TZ + Math.cos(a) * 1.28, 0.55, a)); }
  const randPunkte = [[1.45, 0.84], [1.80, 0.84], [1.83, 0.88], [1.83, 0.95], [1.80, 0.99], [1.60, 1.0], [1.585, 0.975], [1.585, 0.94]].map(([r, y]) => new THREE.Vector2(r, y));
  dazu('rahmen', new THREE.LatheGeometry(randPunkte, 72), M(0, 0, TZ));
  dazu('glas', new THREE.CircleGeometry(TISCH.radius - 0.005, 72), M(0, TISCH.platte, TZ, -Math.PI / 2));
  dazu('band', new THREE.TorusGeometry(TISCH.rand + 0.006, 0.012, 6, 96), M(0, 0.915, TZ, Math.PI / 2));
  // Kapitänspult vor dem Tischrand (Heckseite, Bedienseite −Z). R36 (Nutzer: „die Kapitänskonsole … soll etwas weiter in den
  // Raum gehen, sodass auf dem Tisch genug Platz für die Zahlen ist“): Pult-Vorderkante von r 1,54 auf r KAP_VORNE (vorher 6 cm
  // über dem Glas) — WARUM ganz außerhalb: der Gradring (Außenkante 1,16·R = 1,856) liegt auf y 1,121, also ÜBER der Pult-
  // Unterkante (1,02); jeder Pultteil innerhalb r 1,856 läge unter ihm und würde von oben überstrahlt (R35: 64 % des Schirms).
  const KAP_VORNE = 1.87, KAP_TIEFE = KAP_PROFIL[KAP_PROFIL.length - 1][0];
  const kapB = M(0, 0, TZ - KAP_VORNE - KAP_TIEFE, 0, Math.PI);
  profilKoerper('pult', KAP_PROFIL, 0.8, kapB);
  // R39 (E-R39-3): Sockel bis zum Boden + Steg in den Tischkörper (KAP_SOCKEL) — gleiche Netze pult/rahmen, kein Draw-Call mehr
  profilKoerper('pult', KAP_SOCKEL.profil, KAP_SOCKEL.breite, kapB);
  const FP = KAP_SOCKEL.platte;
  kasten('rahmen', FP.breite, FP.hoehe, FP.d1 - FP.d0, mal(kapB, M(0, FP.hoehe / 2, -(FP.d0 + FP.d1) / 2)));
  const kapFlM = (vor) => mal(kapB, M(0, 1.09 + Math.cos(KAP_C) * vor, -0.13 + Math.sin(KAP_C) * vor, KAP_C - Math.PI / 2));
  kasten('rahmen', 0.58, 0.27, 0.02, kapFlM(0.004));
  const kapSchirm = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.22), schirmMat('bernstein'));
  kapFlM(0.016).decompose(kapSchirm.position, kapSchirm.quaternion, kapSchirm.scale);
  statusReihe((x) => mal(kapB, M(x, 1.16, -0.29)), 4, 0.12, ['gruen', 'bernstein', 'gruen', 'rot'], 3);
  // R34 (Nutzer: „rechts ein großer Bildschirm für Außenaufnahmen, an der Kapitänskonsole ein-/ausschaltbar“): Kippschalter
  // mit offener Schutzklappe rechts neben dem Kapitänsschirm (Kapitäns-rechts = lokal +x = Raum −X, Seite des Außenschirms)
  const feed = W.kippschalter(mal(kapFlM(0), M(0.345, 0, 0, Math.PI / 2)), { name: 'feed', start: 1, text: 'AUSSEN' });
  // Feld (Q-Ansicht) = Kapitänsschirm samt Rahmen + Schalter
  const feld = W.schirmfeld(mal(kapFlM(0.016), M(0.045, 0, 0)), 0.68, 0.27);
  // Tisch als Hindernis: 6 einbeschriebene Rechtecke (Ecken auf r 1,86, Winkel 7,5° … 82,5°) — überdecken den Rand
  // (r 1,83) ganz und ragen nirgends über 1,86 hinaus (WARUM: der Kapitänsring läuft dicht daran vorbei)
  for (let k = 0; k < 6; k++) {
    const a = (7.5 + k * 15) * Math.PI / 180, hx = TISCH.hindernis * Math.cos(a), hz = TISCH.hindernis * Math.sin(a);
    hindernisse.push(rund3({ minX: -hx, maxX: hx, minZ: TZ - hz, maxZ: TZ + hz }));
  }
  // Pult als Hindernis: Profil + 4 cm hinten, bis an den Tischrand vorn (R36: r 1,83 … 2,23, wandert mit kapB).
  // R39: vorn bis r 1,70 — Fußplatte/Steg (|x| ≤ 0,40) stehen zwischen r 1,72 und 1,83 auch neben dem schmalsten
  // Tisch-Rechteck (82,5°: nur |x| ≤ 0,24); Breite unverändert, Sockel (±0,37) und Fußplatte (±0,40) bleiben innerhalb ±0,42.
  hindernisse.push(rund3({ minX: -0.42, maxX: 0.42, minZ: TZ - KAP_VORNE - KAP_TIEFE - 0.04, maxZ: TZ - 1.70 }));
  return { kapB, kapFlM, kapSchirm, feld, bedien: { feed } };
}

/** Augpunkte des Kapitäns: Stand auf dem Ring (Heck) und gebeugt über den Tisch (Projektleitung R24 E5). */
export function kapitaenAugen(tz) {
  const kapStand = new THREE.Vector3(0, AUGE, tz - RING.radius);
  return { kapStand, kapAuge: new THREE.Vector3(0, 2.02, tz - KAP_SICHT.gebeugt) };
}

/**
 * Großer Übersichtsschirm (4,6 × 2,59 m) über dem Navigator, zum gebeugten Kapitän geneigt; Aufhängung an der Decke
 * (decke) und Streben zum Bugschott (strebeZ). → { uebersicht, ueM, UE, neigung }
 */
export function baueUebersicht(W, { tz, rFront, decke, strebeZ, funken }) {
  const { kasten, rohr, inM, schirmMat } = W;
  const { kapAuge } = kapitaenAugen(tz);
  const UE = { b: 4.6, h: 4.6 * 9 / 16, unten: 2.0, z: tz + rFront + 0.89 };
  let neigung = 0.2;
  const ueMitte = new THREE.Vector3();
  for (let i = 0; i < 3; i++) {
    ueMitte.set(0, UE.unten + UE.h / 2 * Math.cos(neigung), UE.z - UE.h / 2 * Math.sin(neigung));
    neigung = Math.atan2(ueMitte.y - kapAuge.y, ueMitte.z - kapAuge.z);
  }
  const ueM = M(ueMitte.x, ueMitte.y, ueMitte.z, neigung, Math.PI);   // Bildseite (+z lokal) → −Z, nach unten gekippt
  kasten('rahmen', UE.b + 0.14, UE.h + 0.14, 0.12, mal(ueM, M(0, 0, -0.075)));
  kasten('spanten', UE.b - 0.2, 0.08, 0.04, mal(ueM, M(0, -UE.h / 2 - 0.03, -0.02)));
  for (const s of [1, -1]) {
    const oben = inM(ueM, s * 1.8, UE.h / 2, -0.12);
    rohr('spanten', 0.03, oben, V(oben.x, decke, oben.z), 8);
    const unten = inM(ueM, s * 1.8, -UE.h / 2 + 0.2, -0.14);
    rohr('spanten', 0.035, unten, V(unten.x, unten.y, strebeZ), 8);                      // Strebe zum Bugschott
  }
  kasten('spanten', 4.2, 0.08, 0.22, M(0, decke - 0.04, inM(ueM, 0, UE.h / 2, -0.12).z));
  funken.push({ pos: inM(ueM, -1.5, -UE.h / 2 - 0.07, -0.075), normal: V(0, -Math.cos(neigung), -Math.sin(neigung)) });
  const uebersicht = new THREE.Mesh(new THREE.PlaneGeometry(UE.b, UE.h), schirmMat('gruen'));
  mal(ueM, M(0, 0, 0.002)).decompose(uebersicht.position, uebersicht.quaternion, uebersicht.scale);
  uebersicht.name = 'uebersicht';
  return { uebersicht, ueM, UE, neigung };
}

/**
 * R34 Großer Außen-Schirm rechts (E-R34-6, Nutzer: „rechts einen großen Bildschirm für Außenaufnahmen/Videofeed“):
 * Fläche AUSSEN.breite × 16:9 bei mitte, Bildseite zum gebeugten Kapitän (auge), Bild oben = oben; Gehäuse mit Rahmen,
 * Kühlleiste und Aufnahme-Lampe (rot). Halterung baut der Raum (wand(rueck) → Endpunkte), weil A an Wand/Steife und B an
 * den Wandgurt greift. → { mesh, mitte, normal, breite, hoehe, m, rueck(lx, ly) (Welt, Gehäuserückseite), boxen: [Box3] }
 * WARUM boxen statt einer Box: die Fläche steht schräg im Raum — eine achsparallele Box (2,2 × 1,9 × 2,2 m) verdeckte
 * im Sichttest der Tafeln Raum, in dem nichts steht; 4 Streifen bleiben dicht am Gehäuse.
 */
export function baueAussenSchirm(W, { mitte, auge }) {
  const { kasten, inM, lampe } = W, A = AUSSEN;
  const b = A.breite, h = b / A.format, R = A.rahmen, TI = A.tiefe;
  const z = auge.clone().sub(mitte).normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(mitte);
  kasten('rahmen', b + 2 * R, h + 2 * R, TI, mal(m, M(0, 0, -TI / 2)));                          // Gehäuse + Rahmen
  // Kühlleiste oben nur auf der inneren Hälfte (lokal −x = zur Raummitte) — WARUM: über der äußeren hängt in A die
  // Kabelpritsche (3,735 m)
  kasten('spanten', b * 0.35, 0.06, TI * 0.6, mal(m, M(-b * 0.26, h / 2 + R + 0.03, -TI * 0.55)));
  kasten('warn', b * 0.25, 0.018, 0.004, mal(m, M(-b * 0.3, -h / 2 - R / 2, 0.001)));             // Kennstreifen unten
  lampe(mal(m, M(b / 2 + R / 2 - 0.03, -h / 2 - R / 2, 0.0005, Math.PI / 2)), 'rot');              // Aufnahme-Lampe
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: W.T.schirmGruen, color: 0xffffff }));
  mesh.name = 'aussen:schirm';
  mal(m, M(0, 0, 0.002)).decompose(mesh.position, mesh.quaternion, mesh.scale);
  const boxen = [];
  for (let k = 0; k < 4; k++) boxen.push(W.weltBox(m, -b / 2 - R + k * (b + 2 * R) / 4, -b / 2 - R + (k + 1) * (b + 2 * R) / 4, -h / 2 - R, h / 2 + R + 0.06, -TI - 0.01, 0.01));
  return { mesh, mitte: mesh.position.clone(), normal: z.clone(), breite: b, hoehe: h, m, rueck: (lx, ly) => inM(m, lx, ly, -TI), boxen };
}

/** R30 Schadens-Projektion: Seitenverhältnis der Technik-Schadenstafel (Leinwand 880 × 480), Leuchtstärken (linear,
 *  alle ≤ 1 → unter der Bloom-Schwelle 1,1), Rückseite gedämpft, Lichtkegel/Staubstrahl schwach, Raster + Flimmern
 *  als Anteile, rest = Helligkeit im Stromausfall (fast weg). tint = Phosphorgrün der Rasterlinien/Kante. */
export const PROJEKTION = {
  format: 880 / 480, staerke: 0.82, rueck: 0.5, strahl: 0.045, linse: 0.75, raster: 0.1, gitter: 0.06, kante: 0.3,
  flimmern: 0.05, rest: 0.03, tint: [0.45, 1.0, 0.62],
};
/** Deckenprojektor (m): Kopf Breite b, Höhe h, Länge l (hinter der Linse), Halterohr-Radius rohr. kegelMax = größter
 *  Winkel Kopfachse → Bildecke (Kurzdistanz-Optik; Prüfung in tests/bruecke.mjs). */
export const PROJEKTOR = { b: 0.36, h: 0.24, l: 0.34, rohr: 0.035, kegelMax: 75 };
const PROJ_VS = /* glsl */ `
attribute float art;
varying vec2 vUv; varying float vArt; varying vec3 vWelt;
void main() {
  vUv = uv; vArt = art;
  vec4 w = modelMatrix * vec4(position, 1.0); vWelt = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// art 0 = Bildfläche (Karte, Raster, Kante; Rückseite mit gespiegeltem u), 1 = Lichtkegel (u quer, v = 0 an der Linse
// → 1 an der Fläche), 2 = Linse. Ausgabe deckelt bei 1,0 (Farben ≤ 1, kein HDR). Nur gl_FragColor → additiv.
const PROJ_FS = /* glsl */ `
uniform sampler2D karte; uniform float hell, zeit, stoer, staerke, rueck, strahl, linse, raster, gitter, kante, flimmern;
uniform vec3 tint;
varying vec2 vUv; varying float vArt; varying vec3 vWelt;
float rausch(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  // Flimmern: zwei langsame Wellen + bei Treffer-Störung je 1/12 s ein zufälliger Einbruch
  float t12 = floor(zeit * 12.0);
  float fl = 1.0 - flimmern * (0.5 + 0.5 * sin(zeit * 17.0 + vUv.y * 2.0)) * (0.6 + 0.4 * sin(zeit * 3.1));
  fl *= 1.0 - stoer * 0.7 * step(0.55, rausch(t12));
  vec3 c;
  if (vArt < 0.5) {
    vec2 uv = vUv; float seite = 1.0;
    if (!gl_FrontFacing) { uv.x = 1.0 - uv.x; seite = rueck; }
    // Störung: waagrechte Versätze in schmalen Bändern
    float band = step(0.82, rausch(t12 + floor(uv.y * 18.0) * 7.0));
    uv.x += stoer * band * 0.025 * (rausch(t12 * 3.0 + uv.y) - 0.5);
    vec3 k = texture2D(karte, clamp(uv, 0.0, 1.0)).rgb;
    float zeile = 0.5 + 0.5 * sin((uv.y * 150.0 - zeit * 0.8) * 6.2831853);
    vec2 g = fract(uv * vec2(22.0, 12.0));
    float linie = max(step(g.x, 0.035), step(g.y, 0.06));
    float r = min(min(uv.x, 1.0 - uv.x) * 1.8333, min(uv.y, 1.0 - uv.y));
    float rand = 1.0 - smoothstep(0.0, 0.012, r);
    c = (k * (1.0 - raster * zeile) + tint * (gitter * linie + kante * rand)) * staerke * seite;
  } else if (vArt < 1.5) {
    float staub = 0.75 + 0.25 * sin(dot(vWelt, vec3(5.3, 7.1, 6.2)) + zeit * 0.6);
    // WARUM 1 − smoothstep(0,8; 1): smoothstep mit edge0 > edge1 ist in GLSL undefiniert
    c = tint * strahl * (1.0 - 0.65 * vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y)) * staub;
  } else {
    c = tint * linse;
  }
  gl_FragColor = vec4(min(c * hell * fl, vec3(1.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * R30 Große Schadens-Projektion (Nutzer: „bitte die Schadensanzeige auch nochmal groß in den Raum projizieren“):
 * frei hängende Holo-Fläche (breite × breite/1,833) mit Mitte mitte, Bildseite genau zum Auge auge geneigt (Gieren +
 * Nicken), Deckenprojektor vor/über der Oberkante mit schwachem Lichtkegel auf die vier Ecken. Gehäuse + Abhängung
 * gehen als Teile in die Netze von W (keine eigenen Draw-Calls); Fläche + Kegel + Linse = EIN Mesh, EIN ShaderMaterial
 * (additiv, transparent, depthWrite aus, beidseitig). deckeBei(x, z) = Deckenhöhe dort. Linse: vor (entlang der
 * Normalen), ueber (über der Oberkante), seit (quer, + = Bild-rechts) — WARUM seit: Abstand zu den Hängeleuchten.
 * → { mesh, mat, setzeKarte(tex), mitte, normal, breite, hoehe, linse, ecken, aktualisiere(zeit, schirmHell, stoer) }
 * WARUM Shader statt MeshBasicMaterial: Rückseite mit gespiegeltem u (von hinten lesbar), Raster/Flimmern und Kegel im
 * selben Draw-Call. WARUM additiv: Licht auf Staub — der dunkle Tafelgrund (#030805) bleibt durchsichtig.
 */
export function baueProjektion(W, { mitte, auge, breite, deckeBei, vor = 0.9, ueber = 0.42, seit = 0, karte }) {
  const { kasten, rohr, dazu, inM } = W;
  const hoehe = breite / PROJEKTION.format;
  const z = auge.clone().sub(mitte).normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(mitte);
  const ecken = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => inM(m, a * breite / 2, b * hoehe / 2, 0));
  // Projektor (Kurzdistanz): kompakter Kopf, auf die Flächenmitte gerichtet, Linse vorn, hängt an EINEM Rohr + Zuleitung
  // senkrecht von der Decke. WARUM so kompakt (0,34 m): ein langes, zur Mitte gekipptes Gehäuse hob das Heck an die
  // Hängeleuchte (A) bzw. an die Pendelleuchte (B); die senkrechte Abhängung braucht keinen Platz in der Waagrechten.
  const linse = inM(m, seit, hoehe / 2 + ueber, vor);
  const blick = mitte.clone().sub(linse).normalize();
  const G = PROJEKTOR;
  const pm = new THREE.Matrix4().lookAt(linse, mitte, new THREE.Vector3(0, 1, 0)).setPosition(linse); // lokal −z → Flächenmitte
  kasten('rahmen', G.b, G.h, G.l, mal(pm, M(0, 0, G.l / 2 + 0.01)));
  kasten('spanten', G.b + 0.03, 0.035, G.l * 0.8, mal(pm, M(0, G.h / 2 + 0.0175, G.l * 0.5)));  // Deckel
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) kasten('kabel', 0.01, G.h * 0.7, 0.03, mal(pm, M(s * (G.b / 2 + 0.005), 0, 0.1 + k * 0.08))); // Kühlrippen
  kasten('warn', G.b + 0.01, 0.03, 0.012, mal(pm, M(0, -G.h / 2 + 0.03, 0.004)));                 // Warnstreifen an der Front
  dazu('metall', new THREE.TorusGeometry(0.07, 0.015, 8, 24), mal(pm, M(0, 0.01, 0.0)));          // Linsenring
  const haenger = [inM(pm, 0, G.h / 2 + 0.035, G.l * 0.45), inM(pm, 0.09, G.h / 2 + 0.035, G.l * 0.85)];
  rohr('spanten', G.rohr, haenger[0], V(haenger[0].x, deckeBei(haenger[0].x, haenger[0].z), haenger[0].z), 10);
  rohr('kabel', 0.02, haenger[1], V(haenger[1].x, deckeBei(haenger[1].x, haenger[1].z), haenger[1].z), 8);   // Zuleitung
  const gehaeuse = W.weltBox(pm, -G.b / 2 - 0.02, G.b / 2 + 0.02, -G.h / 2, G.h / 2 + 0.035, -0.03, G.l + 0.01);
  const funke = { pos: inM(pm, 0.05, -G.h / 2, G.l * 0.6), normal: V(0, -1, 0) };               // Unterseite (Kurzschluss)
  // Geometrie: Fläche (4 Ecken, UV 0..1, v = 1 oben), Kegel (4 Dreiecke), Linse (Scheibe, 12 Dreiecke)
  const pos = [], uv = [], art = [];
  const dazuEcke = (p, u, v, a) => { pos.push(p.x, p.y, p.z); uv.push(u, v); art.push(a); };
  const [lu, ru, ro, lo] = ecken;
  for (const [p, u, v] of [[lu, 0, 0], [ru, 1, 0], [ro, 1, 1], [lu, 0, 0], [ro, 1, 1], [lo, 0, 1]]) dazuEcke(p, u, v, 0);
  const lp = linse.clone().addScaledVector(blick, 0.012);
  for (let i = 0; i < 4; i++) { dazuEcke(lp, 0.5, 0, 1); dazuEcke(ecken[i], 0, 1, 1); dazuEcke(ecken[(i + 1) % 4], 1, 1, 1); }
  const lx = inM(pm, 1, 0, 0).sub(linse), ly = inM(pm, 0, 1, 0).sub(linse), lm = linse.clone().addScaledVector(blick, 0.004);
  for (let i = 0; i < 12; i++) {
    const a0 = i / 12 * 2 * Math.PI, a1 = (i + 1) / 12 * 2 * Math.PI, r = 0.07;
    dazuEcke(lm, 0.5, 0.5, 2);
    dazuEcke(lm.clone().addScaledVector(lx, Math.cos(a0) * r).addScaledVector(ly, Math.sin(a0) * r), 0.5, 0.5, 2);
    dazuEcke(lm.clone().addScaledVector(lx, Math.cos(a1) * r).addScaledVector(ly, Math.sin(a1) * r), 0.5, 0.5, 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('art', new THREE.Float32BufferAttribute(art, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const P = PROJEKTION;
  const u = {
    karte: { value: karte }, hell: { value: 1 }, zeit: { value: 0 }, stoer: { value: 0 }, staerke: { value: P.staerke },
    rueck: { value: P.rueck }, strahl: { value: P.strahl }, linse: { value: P.linse }, raster: { value: P.raster },
    gitter: { value: P.gitter }, kante: { value: P.kante }, flimmern: { value: P.flimmern }, tint: { value: new THREE.Color(...P.tint) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: PROJ_VS, fragmentShader: PROJ_FS, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'projektion:schaden'; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2; // nach den deckenden Netzen (WARUM: additiv, ohne Tiefe schreiben — Reihenfolge nur für Klarheit)
  const schirmAus = AMBIENTE.schirmAus;
  return {
    mesh, mat, mitte: mitte.clone(), normal: z.clone(), breite, hoehe, linse: linse.clone(), ecken, gehaeuse, funke, haenger,
    /** Karte setzen (dieselbe CanvasTexture wie die Technik-Schadenstafel, UV 0..1, v = 1 oben). */
    setzeKarte(tex) { if (tex) u.karte.value = tex; },
    /** Je Bild: nur Zahlen setzen. Helligkeit folgt den Schirmen; im Stromausfall (schirmHell 0,15) → rest. */
    aktualisiere(zeit, schirmHell, stoer) {
      const s = Math.max(0, Math.min(1, (schirmHell - schirmAus) / (1 - schirmAus)));
      u.hell.value = P.rest + (1 - P.rest) * s; u.zeit.value = zeit % 1000; u.stoer.value = Math.min(1, stoer || 0);
    },
  };
}

/** R31 Pendelleuchten (Nutzer: „Lichter an der Decke schwingen lassen, wenn es Einschläge gibt, genauso wenn sich das
 *  Schiff durch Drehung neigt“): gedämpftes Kugelpendel je Leuchte um den Deckenpunkt. g (m/s²) → Eigenfrequenz √(g/L);
 *  max = größter Ausschlag (rad) — WARUM 15°: bei 0,85–1,0 m Abhängung wandert die Leuchte ≤ 0,26 m, so bleibt sie frei
 *  von Projektor, Übersicht, Rohren (Prüfung in tests/bruecke.mjs); tau = Abklingzeit der Amplitude (s, e^−t/τ: nach 4 s
 *  13 %, nach 8 s 2 %); stoss = Ausschlag (rad) bei schwinge(1); streu = Abweichung der Eigenfrequenz je Leuchte
 *  (→ verschiedene Phasen); schritt = Teilschritt der Integration (s). */
export const PENDEL = { g: 9.81, max: 15 * Math.PI / 180, tau: 2.0, stoss: 11 * Math.PI / 180, streu: 0.08, schritt: 1 / 120 };

/**
 * R31 Pendelleuchten bauen: bau() legt EINE Leuchte über die Werkstatt-Fabriken an, Drehpunkt (Decke) im Ursprung,
 * hängend nach −Y; nur Arten 'spanten' (Gehäuse, Abhängung) und 'lampe*' (Leuchtfläche). Jede Leuchte = Instanz an
 * orte[i] = [x, z, gier] mit Drehpunkt (x, deckeBei(x, z), z). koerperOben = lokale Oberkante des Leuchtenkörpers (ohne
 * Abhängung; für die Anschlag-Prüfung), licht = Ort des Punktlichts im Leuchten-Rahmen (auf der Achse).
 * → { gehaeuse (InstancedMesh, MAT.spanten), flaeche (InstancedMesh, Farbe je Instanz), drehpunkte, gier, laenge,
 *     licht, koerper (Box3 lokal), anzahl }
 * WARUM InstancedMesh statt in den Raumnetzen: die Netze sind fest verschmolzen; zwei Instanz-Netze bewegen alle
 * Leuchten mit 2 Draw-Calls (Variante A spart dafür die drei Leuchtgruppen-Netze, die nur Hängeleuchten enthielten).
 */
export function bauePendel(W, szene, { orte, deckeBei, bau, licht, koerperOben }) {
  const teile = W.abseits(bau);
  const gehT = [], flT = [];
  for (const [art, liste] of Object.entries(teile)) (art.startsWith('lampe') ? flT : gehT).push(...liste);
  const gehGeo = mergeGeometries(gehT, false), flGeo = mergeGeometries(flT, false);
  for (const g of [...gehT, ...flT]) g.dispose();
  gehGeo.computeBoundingSphere(); gehGeo.computeBoundingBox(); flGeo.computeBoundingSphere(); flGeo.computeBoundingBox();
  // Leuchtenkörper (ohne Abhängung) als lokale Box: alle Ecken unterhalb koerperOben
  const koerper = new THREE.Box3(), p = new THREE.Vector3();
  for (const g of [gehGeo, flGeo]) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); if (p.y <= koerperOben + 1e-4) koerper.expandByPoint(p); } }
  const n = orte.length;
  const drehpunkte = orte.map(([x, z]) => V(x, deckeBei(x, z), z));
  const gier = orte.map(([, , g = 0]) => new THREE.Quaternion().setFromAxisAngle(_Y, g));
  for (const d of drehpunkte) { W.kasten('rahmen', 0.16, 0.03, 0.16, M(d.x, d.y - 0.015, d.z)); W.zylinder('rahmen', 0.04, 0.05, M(d.x, d.y - 0.04, d.z), 12); } // Deckengelenk
  const gehaeuse = new THREE.InstancedMesh(gehGeo, W.MAT.spanten, n);
  const flaeche = new THREE.InstancedMesh(flGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
  const m = new THREE.Matrix4(), weiss = new THREE.Color(1, 1, 1);
  for (let i = 0; i < n; i++) { m.compose(drehpunkte[i], gier[i], _s1); gehaeuse.setMatrixAt(i, m); flaeche.setMatrixAt(i, m); flaeche.setColorAt(i, weiss); }
  // Schwerpunkt-Abstand ≈ Mitte des Körpers → Pendellänge; Hüllkugel um die Reichweite des Ausschlags vergrößert
  // (WARUM: Raycaster und Sichtbarkeitsprüfung nutzen die Kugel der Ruhelage)
  const laenge = -(koerper.min.y + koerper.max.y) / 2;
  for (const im of [gehaeuse, flaeche]) {
    im.name = im === gehaeuse ? 'leuchten:gehaeuse' : 'leuchten:flaeche';
    im.matrixAutoUpdate = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.computeBoundingSphere(); im.boundingSphere.radius += -koerper.min.y * Math.sin(PENDEL.max) + 0.1;
    szene.add(im);
  }
  return { gehaeuse, flaeche, drehpunkte, gier, laenge, licht: licht.clone(), koerper, anzahl: n };
}

/**
 * R31 Steuerung der Pendelleuchten (E-R31-1): lichter[i] folgt Leuchte i (Ort = Drehpunkt + Drehung · licht), die
 * Leuchtfläche bekommt je Bild die Farbe ihres Leuchtgruppen-Materials lampeMat[gruppen[i]] (Alarm, Flackern, Strom).
 * Zustand je Leuchte: Ausschlag ax (zur +X-Seite) und az (zum Bug +Z) in rad + Geschwindigkeiten; Ruhelage ax = Neigung.
 * → { schwinge(staerke, rx, rz), setzeNeigung(rad), aktualisiere(dt), ausschlag(), winkel(i), stelle(i, ax, az) }
 */
export function pendelSteuerung(P, { lichter, lampeMat, gruppen, rnd }) {
  const n = P.anzahl, max = PENDEL.max, c = 2 / PENDEL.tau; // θ'' = −ω²(θ − θ₀) − c·θ' → Amplitude ∝ e^(−c/2·t) = e^(−t/τ)
  const ax = new Float64Array(n), az = new Float64Array(n), vx = new Float64Array(n), vz = new Float64Array(n), om2 = new Float64Array(n);
  for (let i = 0; i < n; i++) { const om = Math.sqrt(PENDEL.g / P.laenge) * (1 + PENDEL.streu * (2 * streu(i * 37 + 11) - 1)); om2[i] = om * om; }
  let neigung = 0;
  const qS = new THREE.Quaternion(), q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const farben = P.flaeche.instanceColor.array;
  /** Ausschlag auf max deckeln; die nach außen gerichtete Geschwindigkeit verfällt (WARUM: kein Kleben am Anschlag). */
  const kappe = (i) => {
    const a = Math.hypot(ax[i], az[i]);
    if (a <= max) return;
    const ux = ax[i] / a, uz = az[i] / a, radial = vx[i] * ux + vz[i] * uz;
    ax[i] = ux * max; az[i] = uz * max;
    if (radial > 0) { vx[i] -= radial * ux; vz[i] -= radial * uz; }
  };
  /** Treffer-Stoß 0..1: alle Leuchten schlagen zuerst Richtung (rx, rz) aus (Raum-x/z, wird normiert; fehlt/0 →
   *  zufällig), je Leuchte ±17° und ±15 % gestreut. → wirksame Stärke. */
  const schwinge = (staerke = 1, rx, rz) => {
    const s = Math.max(0, Math.min(1, +staerke || 0));
    if (!s) return 0;
    let dx = +rx, dz = +rz;
    const l = Math.hypot(dx, dz);
    if (!(l > 1e-9)) { const w = rnd() * 2 * Math.PI; dx = Math.cos(w); dz = Math.sin(w); } else { dx /= l; dz /= l; }
    for (let i = 0; i < n; i++) {
      const w = (rnd() - 0.5) * 0.6, k = s * PENDEL.stoss * Math.sqrt(om2[i]) * (0.85 + 0.3 * rnd());
      const cw = Math.cos(w), sw = Math.sin(w);
      vx[i] += k * (dx * cw - dz * sw); vz[i] += k * (dx * sw + dz * cw);
    }
    return s;
  };
  /** Rolle des Schiffs (rad, + = Backbord tiefer, wie sim zustand.neigung): Ruhelage = lotrecht in Weltrichtung, also
   *  ax = rad (die Leuchten hängen zur tieferen Seite), gedeckelt auf ±max. → gesetzte Ruhelage. */
  const setzeNeigung = (rad = 0) => { neigung = Math.max(-max, Math.min(max, +rad || 0)); return neigung; };
  const aktualisiere = (dt = 0) => {
    if (dt > 0) {
      let rest = Math.min(dt, 0.25);
      while (rest > 1e-9) {
        const h = Math.min(PENDEL.schritt, rest); rest -= h;
        for (let i = 0; i < n; i++) {
          vx[i] += h * (-om2[i] * (ax[i] - neigung) - c * vx[i]); vz[i] += h * (-om2[i] * az[i] - c * vz[i]);
          ax[i] += h * vx[i]; az[i] += h * vz[i];
          kappe(i);
        }
      }
    }
    for (let i = 0; i < n; i++) {
      // Drehung um +Z um ax lenkt die Hängerichtung (0, −1, 0) nach +X, um +X um −az nach +Z
      qS.setFromEuler(e.set(-az[i], 0, ax[i], 'XYZ'));
      q.copy(qS).multiply(P.gier[i]);
      m.compose(P.drehpunkte[i], q, _s1);
      P.gehaeuse.setMatrixAt(i, m); P.flaeche.setMatrixAt(i, m);
      lichter[i].position.copy(v.copy(P.licht).applyQuaternion(qS).add(P.drehpunkte[i]));
      const f = lampeMat[gruppen[i]].color;
      farben[i * 3] = f.r; farben[i * 3 + 1] = f.g; farben[i * 3 + 2] = f.b;
    }
    P.gehaeuse.instanceMatrix.needsUpdate = true; P.flaeche.instanceMatrix.needsUpdate = true; P.flaeche.instanceColor.needsUpdate = true;
  };
  aktualisiere(0);
  return {
    schwinge, setzeNeigung, aktualisiere,
    /** Größter Ausschlag aller Leuchten jetzt (rad, gegen die Raum-Senkrechte). */
    ausschlag() { let a = 0; for (let i = 0; i < n; i++) a = Math.max(a, Math.hypot(ax[i], az[i])); return a; },
    /** Ausschlag von Leuchte i → [ax, az] in ziel (rad). */
    winkel(i, ziel = [0, 0]) { ziel[0] = ax[i]; ziel[1] = az[i]; return ziel; },
    /** Test/Fehlersuche: Leuchte i auf festen Ausschlag stellen (Geschwindigkeit 0, gedeckelt). */
    stelle(i, a = 0, b = 0) { ax[i] = a; az[i] = b; vx[i] = 0; vz[i] = 0; kappe(i); },
  };
}

/** R31 Drehsirene (Nutzer: „ab einer gewissen Schadensstufe bitte eine Licht-Sirene auslösen, rot, die sich dreht“):
 *  hz = Umdrehungen/s; r = Kuppelradius (m); farbe linear; Kuppel-Leuchten = grund + kuppel · Reflektor-Fleck (≤ 1);
 *  strahl = Stärke des Lichtfingers an der Wurzel (zwei gekreuzte Flächen, ≤ 1), laenge (m), halb = halber
 *  Öffnungswinkel; licht = Stärke des geliehenen Punktlichts (Candela), lichtR = Bahnradius um die Mitte der Sirenen,
 *  lichtTiefer = Bahn unter der Reflektorhöhe; anlauf = Zeitkonstante beim Ein-/Ausschalten (s, Glühwendel). */
export const SIRENE = {
  hz: 1, r: 0.1, farbe: [1.0, 0.06, 0.03], grund: 0.35, kuppel: 0.65, strahl: 0.22, laenge: 2.6, halb: 12 * Math.PI / 180,
  licht: 14, lichtR: 1.5, lichtTiefer: 0.35, anlauf: 0.12,
};
const SIR_VS = /* glsl */ `
attribute vec3 zentrum; attribute float art;
uniform float phase;
varying vec3 vLok; varying float vArt;
void main() {
  vArt = art;
  vec3 l = position - zentrum; vLok = l;
  // Lichtfinger (art 1) dreht um die senkrechte Achse der Sirene: lokal +X → (cos φ, 0, −sin φ)
  if (art > 0.5) { float c = cos(phase), s = sin(phase); l = vec3(c * l.x + s * l.z, l.y, -s * l.x + c * l.z); }
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(zentrum + l, 1.0);
}`;
// art 0 = Kuppel-Hülle (Reflektor-Fleck läuft um), art 1 = Lichtfinger (vLok ungedreht: x = entlang, yz = quer).
// Ausgabe ≤ 1 je Fragment, additiv; an = 0 → schwarz (die deckende Kuppel darunter bleibt dunkelrot).
const SIR_FS = /* glsl */ `
uniform float an, phase, grund, kuppel, strahl, laenge, tanHalb; uniform vec3 farbe;
varying vec3 vLok; varying float vArt;
void main() {
  float h;
  if (vArt < 0.5) {
    vec2 n = vLok.xz; float r = length(n); n = r > 1e-4 ? n / r : vec2(0.0, 1.0);
    h = grund + kuppel * pow(max(dot(n, vec2(cos(phase), -sin(phase))), 0.0), 6.0);
  } else {
    float l = clamp(vLok.x / laenge, 0.0, 1.0);
    float quer = length(vLok.yz) / max(vLok.x * tanHalb, 1e-3);
    h = strahl * (1.0 - l) * (1.0 - l) * (1.0 - smoothstep(0.35, 1.0, quer));
  }
  gl_FragColor = vec4(min(farbe * (h * an), vec3(1.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Sirenen-Orte neben der Übersicht: Montageplatte (Oberseite) auf Höhe y, seitlich 0,32 m neben dem Schirmrand, 0,22 m
 *  hinter der Schirmebene. WARUM dort: vom Kapitän und vom Eingang aus neben dem wichtigsten Bild sichtbar, ohne es zu
 *  verdecken; dreht der Finger zur Raummitte, liegt er hinter der Schirmfläche (Tiefentest) statt quer über dem Bild. */
export function sirenenOrte(uebersicht, UE, y = 4.0) {
  const p0 = uebersicht.position, nrm = V(0, 0, 1).applyQuaternion(uebersicht.quaternion);
  const yz = y + 0.15, z = p0.z - nrm.y * (yz - p0.y) / nrm.z + 0.22;
  return [1, -1].map((s) => V(s * (UE.b / 2 + 0.32), y, z));
}

/**
 * R31 Drehsirenen bauen: an jedem Ort (Oberseite der Montageplatte) Platte, Rohr zur Decke (hinter der Sirene, +Z),
 * Sockel, rote Kuppel (deckend, MAT.griffRot) und Schutzkorb — alles in den Raumnetzen (0 Draw-Calls). Dazu EIN
 * Licht-Mesh (ShaderMaterial, additiv, ohne Tiefe schreiben) für Kuppel-Leuchten + umlaufende Lichtfinger aller Sirenen.
 * → { mesh, mat, zentren (Reflektor-Mitten), gehaeuse: [Box3] (für verdecker) }
 * WARUM Licht-Mesh ohne Raycast: Licht ist kein Hindernis (Sichtprüfungen, Klicks) — die Kuppel darunter ist eines.
 */
export function baueSirenen(W, szene, { orte, deckeBei }) {
  const { kasten, zylinder, rohr, dazu } = W;
  const S = SIRENE, R = S.r, zentren = [], gehaeuse = [];
  const pos = [], zen = [], art = [];
  const dazuGeo = (g, c, a) => { const ni = g.index ? g.toNonIndexed() : g; const p = ni.attributes.position; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + c.x, p.getY(i) + c.y, p.getZ(i) + c.z); zen.push(c.x, c.y, c.z); art.push(a); } if (ni !== g) ni.dispose(); g.dispose(); };
  for (const o of orte) {
    const rohrZ = o.z + 0.18, d = deckeBei(o.x, rohrZ);
    kasten('rahmen', 0.28, 0.025, 0.36, M(o.x, o.y - 0.0125, o.z + 0.04));                      // Montageplatte
    rohr('spanten', 0.022, V(o.x, o.y - 0.025, rohrZ), V(o.x, d, rohrZ), 10);                   // Abhängung
    kasten('rahmen', 0.12, 0.02, 0.12, M(o.x, d - 0.01, rohrZ));
    for (const s of [1, -1]) rohr('spanten', 0.01, V(o.x + s * 0.12, o.y - 0.02, rohrZ), V(o.x, o.y + 0.3, rohrZ), 6); // Knotenbleche
    zylinder('rahmen', 0.115, 0.07, M(o.x, o.y + 0.035, o.z), 20);                              // Sockel
    zylinder('warn', 0.118, 0.014, M(o.x, o.y + 0.075, o.z), 20);                               // Klemmring
    zylinder('griffRot', R, 0.13, M(o.x, o.y + 0.147, o.z), 20);                               // Kuppel
    dazu('griffRot', new THREE.SphereGeometry(R, 20, 6, 0, 2 * Math.PI, 0, Math.PI / 2), M(o.x, o.y + 0.212, o.z));
    for (let k = 0; k < 4; k++) {                                                                // Schutzkorb
      const a = Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * 0.124, z = Math.sin(a) * 0.124;
      rohr('metall', 0.006, V(o.x + x, o.y + 0.08, o.z + z), V(o.x + x, o.y + 0.27, o.z + z), 6);
      rohr('metall', 0.006, V(o.x + x, o.y + 0.27, o.z + z), V(o.x, o.y + 0.33, o.z), 6);
    }
    dazu('metall', new THREE.TorusGeometry(0.124, 0.006, 6, 24), M(o.x, o.y + 0.27, o.z, Math.PI / 2));
    const c = V(o.x, o.y + 0.15, o.z); zentren.push(c);
    gehaeuse.push(new THREE.Box3(V(o.x - 0.15, o.y - 0.03, o.z - 0.15), V(o.x + 0.15, o.y + 0.34, rohrZ + 0.03)));
    // Licht-Mesh: Kuppel-Hülle (4 mm über der Kuppel) + zwei gekreuzte Lichtfinger (lokal +X, Wurzel in der Kuppel)
    dazuGeo(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.13, 20, 1, true).translate(0, -0.003, 0), c, 0);
    dazuGeo(new THREE.SphereGeometry(R + 0.004, 20, 6, 0, 2 * Math.PI, 0, Math.PI / 2).translate(0, 0.062, 0), c, 0);
    const x0 = 0.09, x1 = S.laenge, t = Math.tan(S.halb), h0 = x0 * t, h1 = x1 * t;
    for (const [a0, a1] of [[V(0, 0, 1), V(0, 0, -1)], [V(0, 1, 0), V(0, -1, 0)]]) {
      const ecke = (x, h, q) => V(x, 0, 0).addScaledVector(q, h).add(c);
      for (const p of [ecke(x0, h0, a0), ecke(x0, h0, a1), ecke(x1, h1, a1), ecke(x0, h0, a0), ecke(x1, h1, a1), ecke(x1, h1, a0)]) { pos.push(p.x, p.y, p.z); zen.push(c.x, c.y, c.z); art.push(1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('zentrum', new THREE.Float32BufferAttribute(zen, 3));
  g.setAttribute('art', new THREE.Float32BufferAttribute(art, 1));
  g.computeBoundingSphere();
  const u = {
    an: { value: 0 }, phase: { value: 0 }, grund: { value: S.grund }, kuppel: { value: S.kuppel }, strahl: { value: S.strahl },
    laenge: { value: S.laenge }, tanHalb: { value: Math.tan(S.halb) }, farbe: { value: new THREE.Color(...S.farbe) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SIR_VS, fragmentShader: SIR_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'sirene:licht'; mesh.matrixAutoUpdate = false; mesh.renderOrder = 2;
  mesh.frustumCulled = false;   // WARUM: der Finger dreht im Shader, die Hüllkugel der Geometrie gilt nur in Ruhelage
  mesh.raycast = () => {};      // Licht ist kein Hindernis
  szene.add(mesh);
  return { mesh, mat, zentren, gehaeuse };
}

/**
 * R31 Steuerung der Drehsirenen (E-R31-1): an/aus gleitet mit SIRENE.anlauf; Phase aus der Zeit (hz). Licht: das
 * Punktlicht `licht` (Heck-Hängeleuchte) wird geliehen — bis an = 0,5 blendet es an seinem Ort aus, danach kreist es
 * rot auf der Bahn um die Mitte der Sirenen im Takt der Finger (in grenze, Box3). Läuft auf Notstrom: Stromausfall und
 * Flackern berühren Kuppel, Finger und Sirenenlicht nicht. Muss NACH Ambiente und Pendeln laufen (überschreibt das Licht).
 * → { setze(an), aktualisiere(zeit, dt), an (Getter 0..1), soll (Getter bool), phase (Getter rad) }
 */
export function sirenenSteuerung(S, { licht, grenze }) {
  const u = S.mat.uniforms, Z = SIRENE;
  const mitte = S.zentren.reduce((a, c) => a.add(c), V(0, 0, 0)).divideScalar(S.zentren.length);
  mitte.y -= Z.lichtTiefer;
  let soll = 0, an = 0, phase = 0;
  const p = new THREE.Vector3();
  return {
    setze(x) { soll = x ? 1 : 0; return !!x; },
    aktualisiere(zeit = 0, dt = 0) {
      an += dt > 0 ? (soll - an) * (1 - Math.exp(-dt / Z.anlauf)) : soll - an;
      if (Math.abs(soll - an) < 0.01) an = soll; // WARUM 1 %: danach genau aus/an (Licht exakt zurück), nach ~0,55 s
      const r = (zeit * Z.hz) % 1;
      phase = (r < 0 ? r + 1 : r) * 2 * Math.PI;
      u.an.value = an; u.phase.value = phase;
      if (an <= 0) return;
      if (an < 0.5) { licht.intensity *= 1 - 2 * an; return; }
      p.set(Math.cos(phase), 0, -Math.sin(phase)).multiplyScalar(Z.lichtR).add(mitte);
      grenze.clampPoint(p, licht.position);
      licht.color.setRGB(Z.farbe[0], Z.farbe[1], Z.farbe[2]);
      licht.intensity = Math.min(30, Z.licht * (2 * an - 1));
    },
    get an() { return an; }, get soll() { return soll === 1; }, get phase() { return phase; },
  };
}

/** Raumlicht-Umgebung (nur mit Renderer). */
export function umgebungFuer(renderer, szene, staerke = 0.12) {
  if (!renderer) return null;
  const pm = new THREE.PMREMGenerator(renderer), raum = new RoomEnvironment();
  const t = pm.fromScene(raum, 0.04).texture; raum.dispose(); pm.dispose();
  szene.environment = t; szene.environmentIntensity = staerke;
  return t;
}

/**
 * Lichtsteuerung (R27, beide Varianten gleich): Alarm, Treffer-Störung, Flackern je Leuchtgruppe, Stromausfall mit
 * Notlicht und versetztem Anlauf, Schirm-Dimmen. Feste Lichter: himmel (Halbkugel), tischLicht, raumLichter[0..2]
 * (Gruppen 0–2). faktor: { himmel, raum, tisch } skaliert die Stärken je Variante (B: Lichtinseln, dunklere Halbkugel).
 * → { setzeAlarm, stoerung, flackern, stromausfall, aktualisiere, alarm, schirmHell(), stromAus() }
 */
export function baueAmbiente({ MAT, lampen, lampenF, blinkIdx, himmel, tischLicht, raumLichter, dimmFarbe, rnd, faktor = {} }) {
  const fH = faktor.himmel ?? 1, fR = faktor.raum ?? 1, fT = faktor.tisch ?? 1;
  // Zustand als feste Zahlenfelder: aktuell → Ziel (gleitend), Puls und Flackern obendrauf. Keine Objekte in aktualisiere().
  const FELDER = ['band', 'lampe', 'licht', 'himmel', 'boden'];
  const akt = {}, ziel = {};
  for (const f of FELDER) { akt[f] = new Float32Array(3); ziel[f] = new Float32Array(3); }
  const STAERKEN = ['bandI', 'lampeI', 'tischI', 'raumI', 'himmelI', 'puls'];
  const aktS = { bandI: 0, lampeI: 0, tischI: 0, raumI: 0, himmelI: 0, puls: 0 }, zielS = { ...aktS };
  const alarm = { stufe: 'gruen', stoer: 0 };
  const setzeAlarm = (stufe) => {
    const name = typeof stufe === 'number' ? ALARMSTUFEN[stufe] : stufe;
    const a = ALARM[name]; if (!a) return false;
    alarm.stufe = name;
    for (const f of FELDER) ziel[f].set(a[f]);
    for (const k of Object.keys(zielS)) zielS[k] = a[k];
    return true;
  };
  // Je Gruppe: Störungspegel, Flackern (Stärke, Restzeit), Strom (0..1) und Flackerfaktor (0..1) dieses Bildes.
  // Index NG = Schirme (nur Strom/Anlauf, kein Flackern).
  const NG = GRUPPEN.length;
  const gStoer = new Float32Array(NG), flS = new Float32Array(NG), flRest = new Float32Array(NG);
  const strom = new Float32Array(NG + 1).fill(1), flk = new Float32Array(NG).fill(1), verz = new Float32Array(NG + 1);
  const wahl = Int8Array.from(GRUPPEN.map((_, i) => i));
  let ausRest = 0, anlaufT = -1, uhr = 0, schirmHell = 1;
  const gruppeVon = (g) => {
    if (typeof g === 'string') return GRUPPEN.indexOf(g);
    return Number.isInteger(g) && g >= 0 && g < NG ? g : -1;
  };
  /** Treffer-Stoß (0..1): trifft eine Teilmenge der Gruppen (≤ 0,16 → 1 · 0,2 → 2 · 0,5 → 3 · ≥ 0,84 → 4 von 5),
   *  Pegel je Gruppe addiert, gedeckelt; Abklingen und Flackern in aktualisiere(). alarm.stoer = höchster Pegel.
   *  → Zahl der getroffenen Gruppen. */
  const stoerung = (staerke = 1) => {
    const s = Math.max(0, Math.min(1, +staerke || 0));
    if (!s) return 0;
    const n = Math.min(NG - 1, 1 + Math.round(s * 3));
    for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (NG - i)); const t = wahl[i]; wahl[i] = wahl[j]; wahl[j] = t; }
    let m = 0;
    for (let i = 0; i < n; i++) { const g = wahl[i]; gStoer[g] = Math.min(STOER.deckel, gStoer[g] + s); }
    for (let g = 0; g < NG; g++) m = Math.max(m, gStoer[g]);
    alarm.stoer = m;
    return n;
  };
  /** Eine Leuchtgruppe flackert (Leuchtstoff-Aussetzer) staerke 0..1 für dauer s; gruppe = Index/Name, sonst zufällig.
   *  → Index der Gruppe (−1 = nichts). Läuft die Gruppe schon, gilt das Stärkere/Längere. */
  const flackern = (staerke = 0.6, dauer = 0.8, gruppe) => {
    const s = Math.max(0, Math.min(1, +staerke || 0)), d = Math.max(0, +dauer || 0);
    if (!s || !d) return -1;
    const g = gruppe === undefined || gruppe === null ? Math.floor(rnd() * NG) : gruppeVon(gruppe);
    if (g < 0) return -1;
    flS[g] = Math.max(flS[g], s); flRest[g] = Math.max(flRest[g], d);
    return g;
  };
  /** Stromausfall dauer s: Licht + Bänder fast aus, rotes Notlicht, Schirme gedimmt; danach Anlauf gruppenweise versetzt.
   *  Ein neuer Ausfall während des Anlaufs schaltet wieder ganz ab. → wirksame Dauer. */
  const stromausfall = (dauer = 2) => {
    const d = Math.max(0.05, +dauer || 0);
    ausRest = Math.max(ausRest, d); anlaufT = -1;
    for (let g = 0; g <= NG; g++) verz[g] = rnd() * AMBIENTE.versatz;
    return d;
  };
  /** Strom der Gruppe g in diesem Bild: 0 im Ausfall, im Anlauf Leuchtstoff-Zünden (an/aus, immer öfter an), sonst 1. */
  const stromVon = (g) => {
    if (ausRest > 0) return 0;
    if (anlaufT < 0) return 1;
    const t = anlaufT - verz[g];
    if (t < 0) return 0;
    if (t >= AMBIENTE.anlauf) return 1;
    const anteil = t / AMBIENTE.anlauf, n = Math.floor(t * AMBIENTE.anlaufTakt);
    return streu(n * 31 + g * 977 + 5) < 0.25 + 0.75 * anteil ? 0.6 + 0.4 * anteil : 0;
  };

  // Schirm-Dimmen: Grundfarbe beim Beginn festhalten, danach × schirmHell, bei 1 genau zurück (siehe REGEL raum.js)
  const dimmGlut = [MAT.tafel, MAT.glas, MAT.bedien]; // R35: + hinterleuchtete Schilder
  const basisF = new Float32Array(dimmFarbe.length * 3), basisG = new Float32Array(dimmGlut.length);
  let hellAlt = 1;
  const dimme = (h) => {
    if (h === hellAlt) return;
    if (hellAlt === 1) {
      for (let i = 0; i < dimmFarbe.length; i++) { const c = dimmFarbe[i].color; basisF[i * 3] = c.r; basisF[i * 3 + 1] = c.g; basisF[i * 3 + 2] = c.b; }
      for (let i = 0; i < dimmGlut.length; i++) basisG[i] = dimmGlut[i].emissiveIntensity;
    }
    for (let i = 0; i < dimmFarbe.length; i++) dimmFarbe[i].color.setRGB(basisF[i * 3] * h, basisF[i * 3 + 1] * h, basisF[i * 3 + 2] * h);
    for (let i = 0; i < dimmGlut.length; i++) dimmGlut[i].emissiveIntensity = basisG[i] * h;
    hellAlt = h;
  };

  const hdr = (v) => Math.min(v, 30);
  let blinkSchritt = -1;
  const lampenFarben = lampen.instanceColor.array;
  const lampeMat = [MAT.lampe0, MAT.lampe1, MAT.lampe2, MAT.lampe3];
  const NOT = AMBIENTE.notlicht, AUS = AMBIENTE.aus;
  const hell = (g) => (AUS + (1 - AUS) * strom[g]) * flk[g];
  const aktualisiere = (zeit = 0, dt = 0) => {
    const k = dt > 0 ? 1 - Math.exp(-dt / UEBERGANG_S) : 1;
    for (let j = 0; j < FELDER.length; j++) { const a = akt[FELDER[j]], z = ziel[FELDER[j]]; for (let i = 0; i < 3; i++) a[i] += (z[i] - a[i]) * k; }
    for (let j = 0; j < STAERKEN.length; j++) { const key = STAERKEN[j]; aktS[key] += (zielS[key] - aktS[key]) * k; }
    if (dt > 0) {
      uhr += dt;
      // Stromausfall → Anlauf → normal
      if (ausRest > 0) { ausRest -= dt; if (ausRest <= 0) { ausRest = 0; anlaufT = 0; } }
      else if (anlaufT >= 0) { anlaufT += dt; if (anlaufT >= AMBIENTE.versatz + AMBIENTE.anlauf) anlaufT = -1; }
    }
    // Je Gruppe: Störung (Pegel klingt ab, je Takt neuer Wert — Aussetzer oder Einbruch) und Flackern
    const abk = dt > 0 ? Math.exp(-dt / STOER.abkling) : 1;
    let stoerMax = 0, flMittel = 0, stromMittel = 0;
    for (let g = 0; g < NG; g++) {
      let f = 1;
      if (gStoer[g] > 0) {
        gStoer[g] *= abk; if (gStoer[g] < 1e-3) gStoer[g] = 0;
        const p = gStoer[g], n = Math.floor(zeit * STOER.takt), r1 = streu(n + g * 7919), r2 = streu(n + g * 7919 + 104729);
        f = r1 < p * 0.45 ? STOER.aus : 1 - p * 0.6 * r2;
      }
      if (flRest[g] > 0) {
        flRest[g] -= dt;
        if (flRest[g] <= 0) { flRest[g] = 0; flS[g] = 0; }
        else {
          const s = flS[g], n = Math.floor(uhr * AMBIENTE.flackerTakt), r1 = streu(n * 5 + g * 131 + 1), r2 = streu(n * 3 + g * 257 + 2);
          f = Math.min(f, r1 < s * 0.5 ? STOER.aus : 1 - s * 0.5 * r2);
        }
      }
      flk[g] = f; strom[g] = stromVon(g);
      if (gStoer[g] > stoerMax) stoerMax = gStoer[g];
      if (g < 4) { flMittel += f / 4; stromMittel += strom[g] / 4; }
    }
    alarm.stoer = stoerMax;
    strom[NG] = stromVon(NG);
    schirmHell = AMBIENTE.schirmAus + (1 - AMBIENTE.schirmAus) * strom[NG];
    dimme(schirmHell);

    const welle = 0.5 + 0.5 * Math.sin(zeit * 2 * Math.PI / PULS_S);
    const puls = 1 - aktS.puls + aktS.puls * welle * 1.6;            // Rot: 0,55 … 1,27 × Grundwert
    const lichtPuls = 1 - aktS.puls * 0.35 + aktS.puls * 0.35 * welle;
    const b = aktS.bandI * puls * hell(4);
    MAT.band.color.setRGB(hdr(akt.band[0] * b), hdr(akt.band[1] * b), hdr(akt.band[2] * b));
    for (let g = 0; g < 4; g++) { const l = aktS.lampeI * hell(g); lampeMat[g].color.setRGB(hdr(akt.lampe[0] * l), hdr(akt.lampe[1] * l), hdr(akt.lampe[2] * l)); }
    // Tischlicht flackert schwächer (WARUM: der Kapitän soll den Tisch auch im Treffer lesen können)
    tischLicht.color.setRGB(akt.licht[0], akt.licht[1], akt.licht[2]);
    tischLicht.intensity = hdr(fT * aktS.tischI * (AUS + (1 - AUS) * strom[3]) * (0.4 + 0.6 * flk[3]));
    for (let j = 0; j < raumLichter.length; j++) { const r = raumLichter[j]; r.color.setRGB(akt.licht[0], akt.licht[1], akt.licht[2]); r.intensity = hdr(fR * aktS.raumI * lichtPuls * hell(j)); }
    // Halbkugel: folgt dem Mittel der Leuchten; ohne Strom → rotes Notlicht (WARUM: keine neue Lichtquelle, Regel 5)
    const dunkel = 1 - stromMittel, normI = fH * aktS.himmelI * (0.5 + 0.5 * flMittel);
    himmel.color.setRGB(akt.himmel[0] + (NOT.himmel[0] - akt.himmel[0]) * dunkel, akt.himmel[1] + (NOT.himmel[1] - akt.himmel[1]) * dunkel, akt.himmel[2] + (NOT.himmel[2] - akt.himmel[2]) * dunkel);
    himmel.groundColor.setRGB(akt.boden[0] + (NOT.boden[0] - akt.boden[0]) * dunkel, akt.boden[1] + (NOT.boden[1] - akt.boden[1]) * dunkel, akt.boden[2] + (NOT.boden[2] - akt.boden[2]) * dunkel);
    himmel.intensity = hdr(normI + (NOT.I - normI) * dunkel);
    // Blinklampen: 3 Schritte je Sekunde, An/Aus aus einer festen Streufunktion (Statuslampen hängen am Notstrom)
    const schritt = Math.floor(zeit * 3);
    if (schritt !== blinkSchritt) {
      blinkSchritt = schritt;
      for (let j = 0; j < blinkIdx.length; j++) {
        const i = blinkIdx[j], an = streu(i * 131 + schritt) < 0.6 ? 1 : 0.06;
        lampenFarben[i * 3] = lampenF[i * 3] * an; lampenFarben[i * 3 + 1] = lampenF[i * 3 + 1] * an; lampenFarben[i * 3 + 2] = lampenF[i * 3 + 2] * an;
      }
      lampen.instanceColor.needsUpdate = true;
    }
  };
  setzeAlarm('gruen'); aktualisiere(0, 0);
  return {
    setzeAlarm, stoerung, flackern, stromausfall, aktualisiere, alarm,
    schirmHell: () => schirmHell, stromAus: () => ausRest > 0 || anlaufT >= 0,
  };
}

/** Verdecker auf mm nach AUSSEN runden (Schirme bleiben innen). */
export function rundeVerdecker(verdecker) {
  for (const b of verdecker) for (const a of ['x', 'y', 'z']) {
    b.min[a] = Math.floor(b.min[a] * 1000 + 1e-6) / 1000; b.max[a] = Math.ceil(b.max[a] * 1000 - 1e-6) / 1000;
  }
  return verdecker;
}

/** Tisch-Verdecker: 4 einbeschriebene Rechtecke ≈ Kreis r 1,83 (Platte + Rand) bis zur Unterkante des Holos. */
export function tischVerdecker(tz) {
  const holoUnten = TISCH.platte + 0.35 - 0.3; // = lagetisch.mitte.y − hoehe/2
  const liste = [];
  for (let k = 0; k < 4; k++) {
    const a = (11.25 + k * 22.5) * Math.PI / 180, hx = TISCH.rand * Math.cos(a), hz = TISCH.rand * Math.sin(a);
    liste.push(new THREE.Box3(V(-hx, 0, tz - hz), V(hx, holoUnten, tz + hz)));
  }
  return liste;
}

/**
 * Rückgabe-Objekt (Schnittstelle G, gleich für alle Varianten). teile: { szene, W, netze, lampen, hufeisen, kap,
 * uebersicht, verdecker, funken, rauch, lichter, ambiente, umgebung, grenze, eingang, tz, extraMats, variante, decke,
 * projektion (R30: Rückgabe von baueProjektion) }
 */
export function schnittstelle(t) {
  const { szene, W, netze, lampen, hufeisen: { nav, waf, tec }, kap, uebersicht, verdecker, funken, rauch, lichter, ambiente: A, umgebung, tz, projektion: PJ, pendel: P, leuchten: LS, sirenen: SI, sirene: SS } = t;
  const { kapStand } = kapitaenAugen(tz);
  const tischMitte = new THREE.Vector3(0, 0, tz);
  const schirme = { navigator: nav.mesh, waffen: waf.mesh, technik: tec.mesh, kapitaen: kap.kapSchirm };
  const lage = { navigator: nav.lage, waffen: waf.lage, technik: tec.lage };
  // R34: oben = Aufsatz-Monitore (navigator { route, voraus }, waffen { status, kamera (R35 im Feld) }, technik { reaktor }),
  // bedien = bewegliche Bedienelemente (S1): navigator { schub }, waffen { reichweite }, technik { antrieb, waffen,
  // reparatur }, kapitaen { feed }
  const posten = {
    navigator: { stand: nav.stand, blick: nav.blick.clone(), schirm: nav.mesh, lage: nav.lage, huelle: nav.huelle, schirmfeld: nav.schirmfeld, regler: nav.regler, oben: nav.oben, bedien: nav.bedien },
    waffen: { stand: waf.stand, blick: waf.blick.clone(), schirm: waf.mesh, lage: waf.lage, huelle: waf.huelle, schirmfeld: waf.schirmfeld, oben: waf.oben, bedien: waf.bedien },
    technik: { stand: tec.stand, blick: tec.blick.clone(), schirm: tec.mesh, lage: tec.lage, huelle: tec.huelle, schirmfeld: tec.schirmfeld, oben: tec.oben, bedien: tec.bedien },
    kapitaen: { stand: kapStand, blick: new THREE.Vector3(0, TISCH.platte, tz), schirm: kap.kapSchirm, huelle: kap.huelle, schirmfeld: kap.feld, oben: {}, bedien: kap.bedien },
  };
  const obenMeshes = [nav, waf, tec].flatMap((st) => Object.values(st.oben ?? {}));
  for (const m of obenMeshes) { szene.add(m); m.updateMatrixWorld(true); }
  const AS = t.aussen;
  if (AS) { szene.add(AS.mesh); AS.mesh.updateMatrixWorld(true); }
  const kapitaenRing = {
    mitte: tischMitte, radius: RING.radius,
    winkelMin: -RING.winkel * Math.PI / 180, winkelMax: RING.winkel * Math.PI / 180,
    /** R36: Vorbeugen vom Ringpunkt zur Tischmitte (m) je Kapitänsansicht — Augpunkte bleiben trotz größerem Ring gleich. */
    vorbeugen: { gebeugt: RING.radius - KAP_SICHT.gebeugt, draufsicht: RING.radius - KAP_SICHT.draufsicht },
    /** Punkt auf dem Ring (Boden, y = 0) für Winkel w → ziel (Vector3). */
    punkt(w, ziel = new THREE.Vector3()) { return ziel.set(tischMitte.x - Math.sin(w) * RING.radius, 0, tischMitte.z - Math.cos(w) * RING.radius); },
  };
  const entsorge = () => {
    szene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of new Set([...Object.values(W.MAT), lampen.material, ...Object.values(schirme).map((s) => s.material), ...Object.values(lage).map((s) => s.material), uebersicht.material, PJ.mat, P.flaeche.material, SI.mat,
      ...obenMeshes.map((o) => o.material), ...(AS ? [AS.mesh.material] : []), ...(t.extraMats ?? [])])) m.dispose();
    for (const x of Object.values(W.T)) x.dispose();
    umgebung?.dispose();
  };
  return {
    szene, posten, uebersicht, variante: t.variante, decke: t.decke,
    /** R34 (E-R34-6): großer Außen-Schirm rechts — mesh (Plane 16:9, MeshBasicMaterial, map setzt die Projektleitung),
     *  mitte/normal (Welt, Bildseite zum gebeugten Kapitän), breite/hoehe (m). Gehäuse in verdecker, Farbe im Dimmen. */
    aussenSchirm: AS ? { mesh: AS.mesh, mitte: AS.mitte, normal: AS.normal, breite: AS.breite, hoehe: AS.hoehe } : null,
    /** R34: alle beweglichen Griffe (InstancedMesh, ein Draw-Call); Treffer der Maus über posten.*.bedien.*.treffer. */
    griffe: t.griffe ?? null,
    /** Variante B: Hängeschirme über dem Tisch (EIN Mesh, Material = uebersicht.material), sonst null. */
    haengeschirme: t.haengeschirme ?? null,
    lagetisch: { mitte: new THREE.Vector3(0, TISCH.platte + 0.35, tz), radius: TISCH.radius, hoehe: 0.6, platte: TISCH.platte },
    begehbar: { grenze: t.grenze, hindernisse: W.hindernisse },
    eingang: t.eingang,
    kapitaenRing, funken, rauch, verdecker, gruppen: GRUPPEN,
    setzeAlarm: A.setzeAlarm, stoerung: A.stoerung, flackern: A.flackern, stromausfall: A.stromausfall,
    /** Licht + Schirme (Ambiente), Pendelleuchten (Lichtorte), Sirene (leiht das Heck-Licht), danach die Projektion
     *  (folgt schirmHell und der Treffer-Störung). Nur Zahlen, keine Objekte. */
    aktualisiere(zeit = 0, dt = 0) { A.aktualisiere(zeit, dt); LS.aktualisiere(dt); SS.aktualisiere(zeit, dt); PJ.aktualisiere(zeit, A.schirmHell(), A.alarm.stoer); },
    /** R31 (E-R31-1): rote Drehsirenen an/aus (gleitet 0,12 s; läuft auf Notstrom). → an */
    sirene: SS.setze,
    /** R31: Treffer-Stoß für die Pendelleuchten (staerke 0..1, Richtung rx/rz in Raum-x/z, fehlt → zufällig). */
    schwinge: LS.schwinge,
    /** R31: Rolle des Schiffs (rad, + = Backbord (+X) tiefer = sim zustand.neigung) → Leuchten hängen lotrecht zur Welt. */
    setzeNeigung: LS.setzeNeigung,
    /** R31: Pendelleuchten (gehaeuse/flaeche = InstancedMesh, je Leuchte ein Punktlicht lichter[2 + i]) + Zustand. */
    leuchten: { gehaeuse: P.gehaeuse, flaeche: P.flaeche, drehpunkte: P.drehpunkte, koerper: P.koerper, laenge: P.laenge,
      ausschlag: LS.ausschlag, winkel: LS.winkel, stelle: LS.stelle },
    /** R31: Drehsirenen (mesh = Licht-Mesh, zentren = Reflektor-Mitten, gehaeuse = Box3 je Sirene, an = Getter 0..1,
     *  licht = geliehenes Punktlicht (Heck), phase = Drehwinkel rad). */
    sirenen: { mesh: SI.mesh, zentren: SI.zentren, gehaeuse: SI.gehaeuse, licht: lichter[4], get an() { return SS.an; }, get phase() { return SS.phase; } },
    /** R30 (E-R30-2): große Schadens-Projektion. setzeKarte(tex) = dieselbe CanvasTexture wie posten.technik.lage. */
    projektion: { mesh: PJ.mesh, setzeKarte: PJ.setzeKarte, mitte: PJ.mitte, normal: PJ.normal, breite: PJ.breite, hoehe: PJ.hoehe,
      /** Zusatz: Deckenprojektor (Linse = Spitze des Lichtkegels, huelle = Kopf als Box3 (steht in verdecker), haenger =
       *  Fußpunkte der senkrechten Abhängung [Rohr, Zuleitung]). */
      projektor: { linse: PJ.linse, huelle: PJ.gehaeuse, haenger: PJ.haenger } },
    lichter, alarm: A.alarm, kleinteile: W.zahl.kleinteile, netze, entsorge,
    /** Helligkeit der Schirme jetzt (0..1): 1 normal, 0,15 im Stromausfall, flackert beim Anlauf. */
    get schirmHell() { return A.schirmHell(); },
    /** true, solange ein Stromausfall oder sein Wiederanlauf läuft (Regisseur: nicht doppelt auslösen). */
    get stromAus() { return A.stromAus(); },
  };
}
