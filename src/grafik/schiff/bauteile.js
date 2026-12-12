// ZWECK: Gemeinsame Bausteine aller Schiffsmodelle: Rumpf-Querschnitte (loft), Kisten/Rohre, Aufbauten, Box-UVs,
//        Materialien, Zusammenfügen je Material, Geschütztürme, Düsen, Beschriftung und die Effekte je Bild
//        (Triebwerksglut, Flammen, Steuerdüsen, Blinklichter).
// LIEFERT: siehe Exporte. Ein Schiff baut Teile in „Eimer“ (je Material eine Liste), ruft fuegeZusammen() und
//          ausstattung() und gibt { gruppe, tuerme, laenge, name, darstellen } zurück.
// REGEL: Schiff lokal +Z vorne, +X links (Backbord), +Y oben. UVs per Box-Projektion in Schiffskoordinaten.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rumpfTexturen, beschriftung, KACHEL } from './texturen.js';
import { masse } from '../../sim/schiffe/rumpf.js';
import { TURM, TURM_ZERLEGER, TURM_SCHROT } from '../../sim/schiffe/turm.js';
export { masse }; // WARUM Weitergabe: eine Rechnung für Grafik und Sim (Querschnitte liegen in src/sim/schiffe)

// ---------------- Geometrie ----------------
/** Achteck-Querschnitt (Rechteck mit Fasen), Punkte im Umlauf. */
export function profil(w, h, fase) {
  const c = Math.min(w, h) * fase;
  return [[w, h - c], [w - c, h], [-(w - c), h], [-w, h - c], [-w, -(h - c)], [-(w - c), -h], [w - c, -h], [w, -(h - c)]];
}

/** Rumpfstück aus Querschnitten [{z, w, h, x?, y?, fase?}] (z aufsteigend). Nicht indiziert (harte Kanten). */
export function loft(abschnitte, fase = 0.25) {
  const pos = [];
  const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (a, b, c, aussen) => {
    e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2);
    if (n.dot(aussen) < 0) [b, c] = [c, b];
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const ringe = abschnitte.map((s) => profil(s.w, s.h, s.fase ?? fase).map(([px, py]) => new THREE.Vector3((s.x ?? 0) + px, (s.y ?? 0) + py, s.z)));
  const mitte = abschnitte.map((s) => new THREE.Vector3(s.x ?? 0, s.y ?? 0, s.z));
  const fc = new THREE.Vector3(), m = new THREE.Vector3(), aussen = new THREE.Vector3();
  for (let i = 0; i < ringe.length - 1; i++) {
    const A = ringe[i], B = ringe[i + 1];
    m.addVectors(mitte[i], mitte[i + 1]).multiplyScalar(0.5);
    for (let k = 0; k < 8; k++) {
      const k2 = (k + 1) % 8;
      fc.copy(A[k]).add(A[k2]).add(B[k]).add(B[k2]).multiplyScalar(0.25);
      aussen.subVectors(fc, m); aussen.z = 0;
      tri(A[k], A[k2], B[k2], aussen);
      tri(A[k], B[k2], B[k], aussen);
    }
  }
  const deckel = (R, c, richtung) => { for (let k = 0; k < 8; k++) tri(c, R[k], R[(k + 1) % 8], richtung); };
  deckel(ringe[0], mitte[0], new THREE.Vector3(0, 0, -1));
  deckel(ringe[ringe.length - 1], mitte[mitte.length - 1], new THREE.Vector3(0, 0, 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Nur Position + Normale, nicht indiziert — WARUM: mergeGeometries verlangt gleiche Attribute; UVs kommen danach. */
export function nur(g) {
  if (g.index) g = g.toNonIndexed();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/** Box-Projektion: je Dreieck die Hauptachse der Normale wählen, UV = die beiden anderen Koordinaten / KACHEL. */
export function boxUv(g, kachel = KACHEL) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(d.subVectors(c, a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : k === 1 ? b : c;
      let u, w;
      if (ax >= ay && ax >= az) { u = v.z; w = v.y; } else if (ay >= az) { u = v.x; w = v.z; } else { u = v.x; w = v.y; }
      uv[(i + k) * 2] = u / kachel; uv[(i + k) * 2 + 1] = w / kachel;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export const kiste = (b, h, t, x, y, z) => nur(new THREE.BoxGeometry(b, h, t).translate(x, y, z));
// R49e: FEIN = Segment-Faktor für Rundteile — nur während feineRohre() > 1 (Geschützkamera lädt dann feine Läufe), sonst 1 (bitgleich)
let FEIN = 1;
export const rohrZ = (r, l, x, y, z, seg = 10) => nur(new THREE.CylinderGeometry(r, r, l, seg * FEIN).rotateX(Math.PI / 2).translate(x, y, z));
export const rohrX = (r, l, x, y, z, seg = 10) => nur(new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2).translate(x, y, z));
export const rohrY = (r, l, x, y, z, seg = 10) => nur(new THREE.CylinderGeometry(r, r, l, seg).translate(x, y, z));

/** Liegt eine Kiste (Breite bw, Tiefe bd bei x, z) auf einer gesperrten Kreisfläche [[x, z, r]]? */
const gesperrt = (liste, x, z, bw, bd) => liste.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r + Math.max(bw, bd) / 2);

/**
 * Aufbauten (Kisten, Lüfterblöcke) auf Ober-, Unter- und Seitenflächen eines Lofts.
 * sperreOben/sperreUnten: [[x, z, r]] — dort keine Kisten (Turm-Standflächen, Abziehbilder).
 * WARUM die Zufallszahlen trotzdem gezogen werden: sonst verschieben sich alle übrigen Kisten (Design bleibt gleich).
 * rand (R15, Werft-Module): jede Kiste hält mit ihrer ganzen Tiefe mindestens `rand` m Abstand zu z0/z1 — WARUM: an
 * einer Andockfläche stäche sie sonst ins Nachbarmodul. Standard null = aus (Bollwerk/Ambos bitgleich).
 */
export function aufbauten(rnd, ab, z0, z1, eimer, { oben = true, unten = true, seiten = true, dichte = 1, fase = 0.25, skala = 1,
  sperreOben = [], sperreUnten = [], rand = null } = {}) {
  const innen = (z, bd) => rand === null || (z - bd / 2 >= z0 + rand && z + bd / 2 <= z1 - rand);
  for (let z = z0; z < z1; z += (1.5 + rnd() * 3.5) * skala / dichte) {
    const m = masse(ab, z); if (!m) continue;
    const c = Math.min(m.w, m.h) * fase;
    const wohin = rnd();
    const bw = (0.6 + Math.pow(rnd(), 1.5) * 4) * skala, bd = (0.8 + Math.pow(rnd(), 1.5) * 6) * skala, bh = (0.25 + Math.pow(rnd(), 2) * 1.4) * skala;
    const ziel = rnd() < 0.55 ? eimer.dunkel : eimer.rumpf;
    if (wohin < 0.4 && oben) {
      const x = m.x + (rnd() * 2 - 1) * Math.max(0, m.w - c - bw / 2);
      const frei = innen(z, bd) && !gesperrt(sperreOben, x, z, bw, bd);
      if (frei) ziel.push(kiste(bw, bh, bd, x, m.y + m.h + bh / 2 - 0.08, z));
      if (rnd() < 0.25 && frei) eimer.dunkel.push(kiste(bw * 0.6, bh * 0.6, bd * 0.5, x, m.y + m.h + bh + bh * 0.3 - 0.08, z));
    } else if (wohin < 0.8 && seiten) {
      const s = rnd() < 0.5 ? 1 : -1, y = m.y + (rnd() * 2 - 1) * Math.max(0, m.h - c - bw / 2);
      if (innen(z, bd)) ziel.push(kiste(bh, bw, bd, m.x + s * (m.w + bh / 2 - 0.08), y, z));
    } else if (unten) {
      const x = m.x + (rnd() * 2 - 1) * Math.max(0, m.w - c - bw / 2);
      if (innen(z, bd) && !gesperrt(sperreUnten, x, z, bw, bd)) ziel.push(kiste(bw, bh, bd, x, m.y - m.h - bh / 2 + 0.08, z));
    }
  }
}

/** Sperrflächen der Türme für aufbauten(): { oben: [[x, z, r]], unten: [...] }. */
export function turmSperren(tuerme) {
  const o = [], u = [];
  // R40: Zerleger mit Schwenkkreis des Kranzes (Magazintrommel/Kasten-Ecke bis 3,5 · s um die Achse) — WARUM: die
  // Trommel sitzt nur ~1,2 · s über dem Rumpf und schlüge sonst beim Drehen in eine Kiste. Andere Typen unverändert.
  // R41: Schrotkasten mit Magazinkästen (bis 2,05 · s quer) und Kastenheck (−2,5 · s) → Schwenkkreis 2,8 · s, gerundet 2,9.
  const radius = (t) => (t.typ === 'zerleger' ? 3.6 : t.typ === 'schrot' ? 2.9 : TURM.fussR);
  for (const t of tuerme) (t.oben ? o : u).push([t.x, t.z, radius(t) * t.s + 0.3]);
  return { oben: o, unten: u };
}

/** Loft aus einem Sim-Teil { ab, fase }. */
export const lofte = (teil) => loft(teil.ab, teil.fase);

// ---------------- Materialien ----------------
let texturen = null; // WARUM gemeinsam: beide Schiffe nutzen dieselben Canvas-Texturen (einmal erzeugen)
export function materialien() {
  texturen ??= rumpfTexturen();
  const tex = texturen;
  return {
    rumpf: new THREE.MeshStandardMaterial({ map: tex.farbe, roughnessMap: tex.rauheit, bumpMap: tex.relief, bumpScale: 2, roughness: 1, metalness: 0.35, color: 0xd8dade }),
    dunkel: new THREE.MeshStandardMaterial({ map: tex.farbe, roughnessMap: tex.rauheit, bumpMap: tex.relief, bumpScale: 2, roughness: 1, metalness: 0.4, color: 0x7a7c80 }),
    metall: new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.42, metalness: 0.85 }),
    duese: new THREE.MeshStandardMaterial({ color: 0x45403b, roughness: 0.5, metalness: 0.9, side: THREE.DoubleSide }),
    schacht: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.9, metalness: 0.2 }),
    warn: new THREE.MeshStandardMaterial({ color: 0x7a2a22, roughness: 0.7, metalness: 0.3 }),
    // R47: dunkles Fensterband des Brückenturms (R47 TR-30 Warte, seit R48 Kanzel-Bauteil der TR-30 Woge) — glatt und metallisch (Sonnenglanz), schwach von innen
    // beleuchtet. WARUM Leuchten ≤ 0,35: unter der Bloom-Schwelle; wirft keinen Schatten (schiff.js).
    glas: new THREE.MeshStandardMaterial({ color: 0x0d1418, roughness: 0.15, metalness: 0.8, emissive: 0x1a3640, emissiveIntensity: 0.35 }),
  };
}
export const leereEimer = () => ({ rumpf: [], dunkel: [], metall: [], duese: [], schacht: [], warn: [], glas: [] });

/** Je Material ein Netz (wenige Draw-Calls), mit Schatten. */
export function fuegeZusammen(eimer, mats, gruppe, praefix = 'schiff') {
  for (const [name, liste] of Object.entries(eimer)) {
    if (!liste.length) continue;
    const m = new THREE.Mesh(boxUv(mergeGeometries(liste)), mats[name]);
    m.castShadow = true; m.receiveShadow = true; m.name = praefix + '-' + name;
    gruppe.add(m);
  }
}

const netz = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.name = name; return m; };

/** Kegelstumpf längs Z von z0 (Radius r0) bis z1 (Radius r1), Achse bei (x, y). */
const kegelZ = (r0, r1, z0, z1, x, y, seg = 10) =>
  nur(new THREE.CylinderGeometry(r1, r0, z1 - z0, seg * FEIN).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2));

/**
 * Gatling-Bündel (R23, Nutzer: „die Flak-Geschütze bitte zu Gatlings machen“) als EINE Geometrie, Achse = lokale Z-Achse
 * bei x = y = 0, von z0 (Verschluss) bis z1 (Mündung): Rotortrommel, 6 Rohre im Kranz, Mittelspindel, zwei Rohrschellen.
 * WARUM Achse im Ursprung: rotation.z des Netzes dreht das Bündel um die Rohrachse (Waffen-Grafik, t.spin).
 */
function gatlingBuendel(s, z0, z1) {
  const teile = [], kranz = 0.3 * s, rr = 0.1 * s, L = z1 - z0;
  teile.push(kegelZ(0.46 * s, 0.42 * s, z0, z0 + 0.13 * L, 0, 0, 10));                 // Rotortrommel (dreht mit)
  teile.push(rohrZ(0.13 * s, 0.85 * L, 0, 0, z0 + 0.425 * L, 6));                       // Mittelspindel
  for (let k = 0; k < 6; k++) {
    const w = k / 6 * Math.PI * 2;
    teile.push(rohrZ(rr, 0.9 * L, Math.cos(w) * kranz, Math.sin(w) * kranz, z0 + 0.55 * L, 6)); // Rohr k, endet an z1
  }
  for (const zs of [z0 + 0.55 * L, z1 - 0.05 * L]) teile.push(rohrZ(0.43 * s, 0.035 * L, 0, 0, zs, 10)); // Rohrschellen
  return mergeGeometries(teile);
}

/**
 * Schweres Rohr der Hauptbatterie (R23): Verschluss-Verstärkung, konisch verjüngter Lauf, Mündungsbremse mit Ringnut.
 * z1 = Sim-Mündung (Spitze genau dort, wie bisher). Achse bei (x, 0).
 */
function schweresRohr(s, x, z0, z1) {
  const L = z1 - z0, b = 0.11 * L; // b = Länge der Mündungsbremse
  return mergeGeometries([
    kegelZ(0.4 * s, 0.38 * s, z0, z0 + 0.25 * L, x, 0, 10),                 // Verschluss-Verstärkung
    kegelZ(0.33 * s, 0.25 * s, z0 + 0.25 * L, z1 - b, x, 0, 10),             // Lauf, verjüngt
    kegelZ(0.42 * s, 0.42 * s, z1 - b, z1 - 0.55 * b, x, 0, 8),               // Mündungsbremse hinten
    kegelZ(0.3 * s, 0.3 * s, z1 - 0.55 * b, z1 - 0.4 * b, x, 0, 8),           // Ringnut (Gasaustritt)
    kegelZ(0.42 * s, 0.4 * s, z1 - 0.4 * b, z1, x, 0, 8),                     // Mündungsbremse vorn
  ]);
}

/**
 * Gepanzerter Turmkasten der Hauptbatterie (R23) im Drehkranz-Rahmen: gefaster Kasten mit schräger Frontplatte und
 * Hecküberhang, Entfernungsmesser quer über dem Dach, Kommandantenkuppel, Lüfterblöcke. Unterkante wie der alte Kranz
 * (1,1 s), Front endet am Zapfen (z 2,3 s) — die Wiege mit dem Rohrschild sitzt davor.
 */
function turmKasten(s) {
  return mergeGeometries([
    nur(loft([{ z: -3.0 * s, w: 1.9 * s, h: 0.75 * s, y: 1.95 * s }, { z: -2.1 * s, w: 2.4 * s, h: 0.95 * s, y: 2.05 * s },
      { z: 1.3 * s, w: 2.4 * s, h: 0.95 * s, y: 2.05 * s }, { z: 2.3 * s, w: 1.95 * s, h: 0.6 * s, y: 1.8 * s }], 0.35)),
    kiste(5.6 * s, 0.32 * s, 0.5 * s, 0, 3.1 * s, -0.9 * s),                // Entfernungsmesser (Balken)
    rohrX(0.3 * s, 0.4 * s, 2.95 * s, 3.1 * s, -0.9 * s, 8), rohrX(0.3 * s, 0.4 * s, -2.95 * s, 3.1 * s, -0.9 * s, 8), // Optik-Köpfe
    rohrY(0.5 * s, 0.45 * s, 0.9 * s, 3.2 * s, 0.4 * s, 8),                 // Kommandantenkuppel
    kiste(1.4 * s, 0.35 * s, 0.9 * s, -1.0 * s, 3.15 * s, -2.2 * s), kiste(1.4 * s, 0.35 * s, 0.9 * s, 1.0 * s, 3.15 * s, -2.2 * s), // Lüfter
    kiste(5.0 * s, 0.25 * s, 0.3 * s, 0, 1.25 * s, 1.9 * s),                // Kantenleiste vorn unten
  ]);
}

/**
 * Zerleger-Flak (R40, Nutzer: „Autogeschütz, Granate zerlegt sich vor dem Ziel“) — eigener Entwurf: gedrungenes
 * Autogeschütz mit EINEM schweren Rohr. Formensprache bewusst anders als Gatling (Bündel) und Hauptbatterie (breiter
 * Panzerkasten, zwei Rohre): schmaler, gefaster Kasten, zwei hohe Zapfen-Wangen vorn, zwischen denen die Wiege kippt,
 * seitliche Magazintrommel mit Zuführung (Backbord-Seite im Turm-Rahmen), Hülsenauswurf gegenüber, Feuerleit-Kasten
 * mit Antenne auf dem Dach. Alles im Drehkranz-Rahmen (y ab Sockeloberkante, Ringoberkante 1,2 s).
 * WARUM Wangen bis 3,0 s: geschuetze.js ZERLEGER_KOPF (im_rumpf-Prüfung) rechnet mit dieser Höhe.
 * WARUM Kasten-Front bei z 1,5 s und Wiegenblock nur 0,5 s hinter den Zapfen: alles, was mit der Wiege schwenkt, bleibt
 * innerhalb 0,85 s um den Zapfen (y 2,1 s, z 2,4 s) → tiefster Punkt 1,25 s (über dem Ring 1,2 s), hinterster z 1,55 s
 * (vor dem Kasten). Messung tests/schiffe.mjs 7) mit Gegenprobe. Rückstoß-Hub darum ≤ 0,4 · s m.
 */
function zerlegerKranz(s) {
  const W = (b, h, t, x, y, z) => kiste(b * s, h * s, t * s, x * s, y * s, z * s);
  return mergeGeometries([
    nur(loft([{ z: -2.9 * s, w: 1.35 * s, h: 0.55 * s, y: 1.75 * s }, { z: -2.2 * s, w: 1.75 * s, h: 0.85 * s, y: 2.0 * s },
      { z: 0.9 * s, w: 1.75 * s, h: 0.85 * s, y: 2.0 * s }, { z: 1.5 * s, w: 1.4 * s, h: 0.5 * s, y: 1.7 * s }], 0.35)), // Kasten
    W(0.36, 1.9, 2.3, 1.03, 2.05, 2.3), W(0.36, 1.9, 2.3, -1.03, 2.05, 2.3),                   // Zapfen-Wangen
    rohrX(0.42 * s, 0.25 * s, 1.33 * s, 2.1 * s, 2.4 * s, 10), rohrX(0.42 * s, 0.25 * s, -1.33 * s, 2.1 * s, 2.4 * s, 10), // Lagernaben
    rohrZ(0.72 * s, 2.4 * s, 2.0 * s, 1.85 * s, -1.0 * s, 12),                                   // Magazintrommel
    rohrZ(0.78 * s, 0.2 * s, 2.0 * s, 1.85 * s, -2.15 * s, 12), rohrZ(0.78 * s, 0.2 * s, 2.0 * s, 1.85 * s, 0.15 * s, 12), // Trommel-Ringe
    W(0.55, 0.35, 1.6, 1.55, 2.75, 0.5),                                                         // Zuführung → Wiege
    W(0.45, 0.7, 0.9, -1.95, 1.7, 0.7), W(0.3, 0.3, 0.6, -2.2, 1.45, 0.7),                       // Hülsenauswurf + Rutsche
    W(0.9, 0.55, 1.0, -0.75, 3.12, -1.5), W(0.5, 0.35, 0.15, -0.75, 3.15, -0.95),                // Feuerleit-Kasten + Optik
    rohrY(0.05 * s, 0.9 * s, -1.05 * s, 3.85 * s, -1.85 * s, 6),                                 // Antenne
    W(1.6, 0.22, 0.6, 0.35, 2.95, -2.35),                                                        // Lüftergitter hinten
    W(3.2, 0.22, 0.28, 0, 1.25, 1.35),                                                           // Kantenleiste vorn unten
  ]);
}

/** Wiege des Zerlegers (Ursprung im Zapfen): Zapfenachse durch die Wangen, Wiegenblock, zwei Rücklaufzylinder, Rohrführung. */
function zerlegerWiege(s) {
  return [
    rohrX(0.26 * s, 2.0 * s, 0, 0, 0, 10),                                                       // Zapfenachse
    kiste(1.5 * s, 1.15 * s, 1.95 * s, 0, 0, 0.475 * s),                                         // Wiegenblock (z −0,5 … 1,45)
    rohrZ(0.16 * s, 2.8 * s, 0, 0.66 * s, 1.5 * s, 8), rohrZ(0.16 * s, 2.8 * s, 0, -0.66 * s, 1.5 * s, 8), // Rücklaufzylinder
    kegelZ(0.6 * s, 0.52 * s, 1.45 * s, 3.0 * s, 0, 0, 10),                                       // Rohrführung
  ];
}

/**
 * Schweres Einzelrohr des Zerlegers von z0 bis z1 (Sim-Mündung, Spitze genau dort), Achse bei x = y = 0: Verschlussstück,
 * verjüngter Lauf mit Verstärkungsring, Zünder-Setzring (stellt den Zeitzünder), kastige Zweikammer-Mündungsbremse.
 */
function zerlegerRohr(s, z0, z1) {
  const L = z1 - z0, b = 0.14 * L; // b = Länge der Mündungsbremse
  return mergeGeometries([
    kegelZ(0.46 * s, 0.44 * s, z0, z0 + 0.3 * L, 0, 0, 10),                 // Verschlussstück
    kegelZ(0.36 * s, 0.3 * s, z0 + 0.3 * L, z1 - b, 0, 0, 10),               // Lauf, verjüngt
    rohrZ(0.42 * s, 0.18 * s, 0, 0, z0 + 0.55 * L, 10),                      // Verstärkungsring
    kegelZ(0.44 * s, 0.44 * s, z1 - b - 0.4 * s, z1 - b - 0.12 * s, 0, 0, 8), // Zünder-Setzring
    kegelZ(0.3 * s, 0.3 * s, z1 - b, z1, 0, 0, 8),                           // Kern der Mündungsbremse
    kiste(0.9 * s, 0.62 * s, 0.42 * b, 0, 0, z1 - b + 0.21 * b),             // Kammer hinten
    kiste(0.9 * s, 0.62 * s, 0.38 * b, 0, 0, z1 - 0.19 * b),                 // Kammer vorn (endet genau an z1)
  ]);
}

/**
 * Schrotkasten (R41, Nutzer: „Schrotflinte … viele kleine Geschosse sprühen heraus“) — eigener Entwurf: flacher,
 * breiter Drehkranz-Kasten, zwei schmale Zapfen-Wangen außen, an beiden Flanken je ein Magazinkasten mit Gurtschacht
 * zur Wange, Feuerleit-Sensor mit Antenne hinten auf dem Dach. Formensprache bewusst anders als Gatling (rundes
 * Bündel), Hauptbatterie (Panzerkasten, zwei lange Rohre) und Zerleger (ein langes Rohr, Trommel): kurz, kantig, breit.
 * Alles im Drehkranz-Rahmen (y ab Sockeloberkante, Ringoberkante 1,2 s).
 * WARUM Wangen bei |x| 1,075 … 1,325 s: der Schild an der Wiege ist 0,9 s breit (halbe Breite) und schwenkt dazwischen.
 * WARUM Wangen bis 3,0 s: geschuetze.js SCHROT_KOPF (im_rumpf-Prüfung) rechnet mit dieser Höhe.
 * WARUM Kasten-Front bei z 1,5 s: alles, was mit der Wiege schwenkt, bleibt hinter dem Zapfen innerhalb 0,75 s
 * (Block) bzw. kommt beim Hochschwenken nicht näher als z 1,75 s — Messung tests/schiffe.mjs 8) mit Gegenprobe.
 */
function schrotKranz(s) {
  const W = (b, h, t, x, y, z) => kiste(b * s, h * s, t * s, x * s, y * s, z * s);
  const teile = [
    nur(loft([{ z: -2.5 * s, w: 1.15 * s, h: 0.45 * s, y: 1.65 * s }, { z: -1.9 * s, w: 1.45 * s, h: 0.65 * s, y: 1.85 * s },
      { z: 0.9 * s, w: 1.45 * s, h: 0.65 * s, y: 1.85 * s }, { z: 1.5 * s, w: 1.15 * s, h: 0.4 * s, y: 1.6 * s }], 0.35)), // Kasten
    W(0.8, 0.4, 0.8, 0, 2.7, -1.5), W(0.4, 0.22, 0.1, 0, 2.72, -1.05),                            // Feuerleit-Sensor + Optik
    rohrY(0.04 * s, 1.0 * s, 0.5 * s, 3.0 * s, -1.9 * s, 6),                                     // Antenne
    W(1.4, 0.16, 0.5, 0, 2.5, -2.05),                                                            // Lüftergitter hinten
    W(2.6, 0.2, 0.25, 0, 1.3, 1.4),                                                              // Kantenleiste vorn unten
  ];
  for (const v of [1, -1]) teile.push(
    W(0.25, 1.8, 1.6, v * 1.2, 2.1, 2.35),                                                       // Zapfen-Wange
    rohrX(0.36 * s, 0.2 * s, v * 1.42 * s, 2.1 * s, 2.4 * s, 10),                                // Lagernabe
    W(0.6, 0.85, 2.4, v * 1.75, 1.7, -0.6), W(0.68, 0.1, 2.5, v * 1.75, 2.17, -0.6),            // Magazinkasten + Deckel
    W(0.64, 0.75, 0.1, v * 1.75, 1.7, -1.2), W(0.64, 0.75, 0.1, v * 1.75, 1.7, 0),              // Versteifungsrippen
    W(0.3, 0.28, 1.0, v * 1.45, 2.35, 1.05),                                                     // Gurtschacht → Wange
  );
  return mergeGeometries(teile);
}

/** Wiege des Schrotkastens (Ursprung im Zapfen): Zapfenachse, Verschlussblock, Panzerschild mit Zielkasten. */
function schrotWiege(s) {
  return [
    rohrX(0.22 * s, 2.4 * s, 0, 0, 0, 10),                                                       // Zapfenachse (in die Wangen)
    kiste(1.2 * s, 1.2 * s, 1.15 * s, 0, 0, 0.125 * s),                                          // Verschlussblock (z −0,45 … 0,7)
    kiste(1.8 * s, 1.4 * s, 0.25 * s, 0, 0, 0.825 * s),                                          // Panzerschild (z 0,7 … 0,95)
    kiste(0.3 * s, 0.3 * s, 0.4 * s, 0.6 * s, 0.55 * s, 1.15 * s),                               // Zielkasten auf dem Schild
  ];
}

/**
 * Rohrbündel des Schrotkastens von z0 bis z1 (Sim-Mündung = Bündelmitte, Spitzen genau dort): 3 × 3 kurze Rohre
 * (TURM_SCHROT.raster/teilung/rohrR), eine Rohrschelle, an der Stirn ein Mündungsgitter (Rahmen + Zwischenstege, endet
 * genau an z1). EIN Netz mit Ursprung in der Wiege → position.z = Rückstoß des ganzen Bündels.
 */
function schrotBuendel(s, z0, z1) {
  const S = TURM_SCHROT, L = z1 - z0, d = 0.3 * s, zc = z1 - d / 2, a = S.teilung * s, k = (S.raster - 1) / 2;
  const teile = [];
  for (let i = 0; i < S.raster; i++) for (let j = 0; j < S.raster; j++)
    teile.push(rohrZ(S.rohrR * s, L, (i - k) * a, (j - k) * a, (z0 + z1) / 2, 8));
  teile.push(kiste(1.15 * s, 1.15 * s, 0.22 * s, 0, 0, z0 + 0.5 * L));                            // Rohrschelle
  for (const v of [1, -1]) teile.push(
    kiste(1.2 * s, 0.08 * s, d, 0, v * 0.56 * s, zc), kiste(0.08 * s, 1.2 * s, d, v * 0.56 * s, 0, zc), // Gitterrahmen
    kiste(1.04 * s, 0.05 * s, d, 0, v * a / 2, zc), kiste(0.05 * s, 1.04 * s, d, v * a / 2, 0, zc),     // Zwischenstege
  );
  return mergeGeometries(teile);
}

/**
 * Geschützturm aus einem Sim-Datensatz t (src/sim/schiffe/turm.js). Gliederung:
 *   gruppe (Fußpunkt, unten: rotation.z = π) → Sockel (fest: Schürze, Säule, Lagerring)
 *     → drehkranz (rotation.y = gier, auf Sockelhöhe) → wiege (Ursprung im Zapfen, rotation.x = −nick)
 *       → rohre (je ein Mesh, position.z verschiebbar für Rückstoß) · muendungen (Object3D an den Rohrspitzen)
 * R23: typ 'flak' → je Mündung ein Gatling-Bündel aus 6 Rohren (EIN Netz, Achse genau auf der Sim-Mündungslage x/y,
 *      Länge wie bisher); buendel[k] dreht per rotation.z, rohre === buendel (Rückstoß-Code läuft weiter).
 *      typ 'schwer' → Hauptbatterie: gepanzerter Turmkasten, schwere Rohre mit Mündungsbremse, Rohrschild an der Wiege.
 *      Sim-Maße (TURM, Datensatz) bleiben unverändert; Netze je Turm wie bisher (0 Draw-Calls mehr).
 *      opt.gatling (Standard: t.typ === 'flak') — WARUM abschaltbar: der Flak-Prüfstand simuliert Zwillingsrohre (E2).
 * R40: typ 'zerleger' → zerlegerKranz/-Wiege/-Rohr, EIN Rohr (t.muendungen hat Länge 1, x = 0, aus muendungenFuer),
 *      Rohr-Netz mit Ursprung in der Wiege (position.z = Rückstoß), 4 Netze je Turm (Sockel, Kranz, Wiege, Rohr).
 *      flak/schwer unverändert (Netz-Hash bitgleich, gemessen).
 * R41: typ 'schrot' → schrotKranz/-Wiege/-Buendel, EIN Bündel-Netz (rohre[0], Name 'rohr0', NICHT in buendel — es dreht
 *      nicht), Ursprung in der Wiege (position.z = Rückstoß), 4 Netze je Turm. Andere Typen unverändert.
 * @returns { gruppe, drehkranz, wiege, rohre: [Mesh], muendungen: [Object3D], buendel: [Mesh] (leer ohne Gatling) }
 */
/** R49e: Wiege-Mantel + Rohr-Geometrien eines Turms (Reihenfolge = t.muendungen). Aus turm() herausgelöst, damit
 *  feineRohre() dieselben Teile mit mehr Segmenten bauen kann. Ergebnis bitgleich zum alten Code in turm(). */
function rohrTeile(t, gatling) {
  const s = t.s, P = TURM, schwer = t.typ === 'schwer', zerleger = t.typ === 'zerleger', schrot = t.typ === 'schrot';
  const mantel = [], teile = [];
  const z0 = zerleger ? (TURM_ZERLEGER.rohrZ - TURM_ZERLEGER.rohrL / 2) * s // R40: Einzelrohr länger, Mitte weiter vorn
    : schrot ? (TURM_SCHROT.rohrZ - TURM_SCHROT.rohrL / 2) * s // R41: kurzes Bündel
    : (P.rohrZ - P.rohrL / 2) * s; // Rohr-Anfang in Wiege-Koord. (wie bisher: Mitte rohrZ, Länge rohrL)
  if (zerleger) mantel.push(...zerlegerWiege(s));
  if (schrot) mantel.push(...schrotWiege(s));
  if (schwer) { // Rohrschild: gepanzerter Block über beiden Rohren, dreht mit der Wiege
    const xs = t.muendungen.map((m) => Math.abs(m.x)), b = 2 * (Math.max(0, ...xs) + 0.75 * s);
    mantel.push(kiste(b, 1.5 * s, 0.9 * s, 0, 0, 0.15 * s), kiste(b * 0.8, 0.3 * s, 0.7 * s, 0, 0.85 * s, 0.05 * s));
  }
  for (const m of t.muendungen) {
    const z1 = m.z; // Sim-Mündung (= (rohrZ + rohrL/2) · s) — Spitze bleibt genau dort
    if (gatling) {
      // Gehäuse hinter der Rotortrommel (fest an der Wiege) + Munitionszuführung
      mantel.push(kiste(0.95 * s, 0.95 * s, 1.1 * s, m.x, m.y, z0 - 0.55 * s), kiste(0.35 * s, 0.6 * s, 0.8 * s, m.x + Math.sign(m.x || 1) * 0.62 * s, m.y - 0.15 * s, z0 - 0.5 * s));
      teile.push({ geo: boxUv(gatlingBuendel(s, z0, z1)), m, art: 'buendel' });
    } else if (zerleger) teile.push({ geo: boxUv(zerlegerRohr(s, z0, z1)), m, art: 'rohr' });
    else if (schrot) teile.push({ geo: boxUv(schrotBuendel(s, z0, z1)), m, art: 'rohr' });
    else {
      mantel.push(rohrZ(P.mantelR * s * (schwer ? 1.2 : 1), P.mantelL * s, m.x, 0, P.mantelZ * s, 8));
      teile.push({ geo: boxUv(schwer ? schweresRohr(s, m.x, z0, z1) : rohrZ(P.rohrR * s, P.rohrL * s, m.x, 0, P.rohrZ * s, 8)), m, art: 'rohr' });
    }
  }
  return { mantel, teile };
}

/**
 * R49e (Nutzer: „Läufe verfeinern, das detailreiche Modell nur in der Turmansicht laden“): dieselben Rohr- und
 * Wiege-Teile wie turm(), Rundteile × faktor Segmente. → { rohre: [BufferGeometry] (Index = modell.rohre), wiege: BufferGeometry }
 * Der Aufrufer tauscht die Geometrien der Netze und gibt sie beim Verlassen zurück (geschuetzkamera.js).
 */
export function feineRohre(modell, faktor = 4) {
  FEIN = faktor;
  try {
    const { mantel, teile } = rohrTeile(modell.daten, modell.gatling);
    return { rohre: teile.map((x) => x.geo), wiege: boxUv(mergeGeometries(mantel)) };
  } finally { FEIN = 1; }
}

export function turm(gruppe, mats, t, { gatling = t.typ === 'flak' } = {}) {
  const s = t.s, P = TURM, h = t.sockel, schwer = t.typ === 'schwer', zerleger = t.typ === 'zerleger', schrot = t.typ === 'schrot';
  // R14: kleine Türme (PDC, s ≤ 0,7) werfen mit Rohren und Wiege keinen Schatten. WARUM: jedes Netz kostet einen
  // zweiten Draw-Call im Schattendurchgang (+10 PDC = +100 Draw-Calls); 0,2-m-Rohrschatten sieht man kaum.
  const schatten = s > 0.7;
  const g = new THREE.Group(); g.name = 'turm' + t.id;
  // Sockel (fest). WARUM Schürze: auf schrägem Rumpf bleibt unter dem Lagerring sonst ein Spalt (Spaltmaß-Test).
  const fest = [nur(new THREE.CylinderGeometry(P.ringR * s, P.fussR * s, P.ringH * s, 20).translate(0, h + P.ringH * s / 2, 0))];
  const unterteil = h + t.schuerze;
  if (unterteil > 0.01) fest.push(nur(new THREE.CylinderGeometry((h > 0 ? 2.2 : P.fussR) * s, P.fussR * s, unterteil, h > 0 ? 8 : 20)
    .translate(0, (h - t.schuerze) / 2, 0)));
  g.add(netz(boxUv(mergeGeometries(fest)), mats.dunkel, 'sockel'));

  const drehkranz = new THREE.Group(); drehkranz.name = 'drehkranz'; drehkranz.position.y = h; g.add(drehkranz);
  const kasten = schwer ? turmKasten(s) : zerleger ? zerlegerKranz(s) : schrot ? schrotKranz(s)
    : mergeGeometries([kiste(4 * s, 1.8 * s, 4.6 * s, 0, 2.0 * s, 0.3 * s), kiste(3 * s, 0.6 * s, 2 * s, 0, 3.1 * s, -0.6 * s)]);
  drehkranz.add(netz(boxUv(kasten), mats.rumpf, 'kranz'));

  const wiege = new THREE.Group(); wiege.name = 'wiege'; wiege.position.set(0, t.zapfen.y - h, t.zapfen.z); drehkranz.add(wiege);
  const rohre = [], muendungen = [], buendel = [];
  const { mantel, teile } = rohrTeile(t, gatling);
  for (const { geo, m, art } of teile) {
    let r;
    if (art === 'buendel') {
      r = netz(geo, mats.metall, 'buendel' + buendel.length);
      r.position.set(m.x, m.y, 0); // WARUM Lage am Netz statt in der Geometrie: rotation.z dreht dann um die Rohrachse
      buendel.push(r);
    } else r = netz(geo, mats.metall, 'rohr' + rohre.length);
    r.castShadow = schatten;
    wiege.add(r); rohre.push(r);
    const o = new THREE.Object3D(); o.name = 'muendung' + muendungen.length; o.position.set(m.x, m.y, m.z);
    wiege.add(o); muendungen.push(o);
  }
  const w = netz(boxUv(mergeGeometries(mantel)), schwer || zerleger || schrot ? mats.dunkel : mats.metall, 'wiege'); w.castShadow = schatten; wiege.add(w);

  g.position.set(t.x, t.y, t.z);
  if (!t.oben) g.rotation.z = Math.PI;
  gruppe.add(g);
  return { gruppe: g, drehkranz, wiege, rohre, muendungen, buendel, daten: t, gatling, wiegeNetz: w };
}

/** Triebwerksdüse (Glocke) mit Gehäuse und Stellzylindern; seg = 8 → achteckig. Liefert die Düsenbeschreibung. */
export function duese(eimer, x, y, z, r, { seg = 32, gehaeuse = 1.25, gehaeuseLaenge = 5 } = {}) {
  const P = [[0.85, 0], [0.95, 0.3], [1.08, 1.0], [1.16, 1.6], [1.12, 1.68], [1.02, 1.6], [0.92, 1.0], [0.8, 0.3], [0.72, 0]];
  const g = new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a * r, b * r)), seg).rotateX(-Math.PI / 2).translate(x, y, z);
  eimer.duese.push(nur(g));
  eimer.dunkel.push(nur(new THREE.CylinderGeometry(r * gehaeuse, r * gehaeuse, gehaeuseLaenge, seg === 8 ? 8 : 16).rotateX(Math.PI / 2).translate(x, y, z + gehaeuseLaenge / 2 - 0.5)));
  for (let k = 0; k < 8; k++) {
    const w = k / 8 * Math.PI * 2;
    eimer.metall.push(rohrZ(0.18 * r / 3.6, r * 1.4, x + Math.cos(w) * r * 1.2, y + Math.sin(w) * r * 1.2, z - r * 0.5, 6));
  }
  return { x, y, z, r, ende: z - 1.68 * r, seg };
}

/** Abziehbild-Material für Beschriftungen. */
export function schriftMaterial(text, unter) {
  return new THREE.MeshStandardMaterial({ map: beschriftung(text, unter), transparent: true, roughness: 0.8, metalness: 0.2,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
}

// ---------------- Effekte ----------------
function weicheTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const k = c.getContext('2d'), g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  k.fillStyle = g; k.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function flammenMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { staerke: { value: 0 }, farbe: { value: new THREE.Color(0.55, 0.72, 1.0) } },
    vertexShader: /* glsl */`
      varying float vT; varying float vRand;
      void main(){
        vT = 1.0 - uv.y;
        vec3 n = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vRand = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float staerke; uniform vec3 farbe; varying float vT; varying float vRand;
      void main(){
        float a = pow(max(1.0 - vT, 0.0), 1.8) * pow(max(vRand, 0.0), 1.6) * staerke;
        vec3 c = mix(farbe, vec3(1.0), pow(max(1.0 - vT, 0.0), 6.0) * 0.7);
        gl_FragColor = vec4(min(c * a, vec3(30.0)), 1.0);
      }`,
  });
}

const lichtMat = (r, g, b) => { const m = new THREE.MeshBasicMaterial(); m.color.setRGB(r, g, b); return m; };
export const LICHT = { rot: [14, 0.6, 0.4], gruen: [0.4, 12, 2], weiss: [16, 16, 16] };

/**
 * Effekte anbringen und die Darstellungs-Funktion liefern.
 * @param duesen  Liste aus duese()
 * @param steuer  { name: [x, y, z, dx, dy, dz] } — Namen wie in der Zuordnung unten (bugL/R/O/U, heckL/R/O/U, podLO/LU/RO/RU)
 * @param lampen  [[x, y, z, farbe[3], takt, phase, radius]]
 * @param arbeit  [[x, y, z]] kleine gelbliche Dauerlichter
 * @param heckZ   z-Position des Heck-Punktlichts
 */
export function ausstattung(gruppe, { duesen, steuer, lampen, arbeit, heckZ, puffGroesse = 1 }) {
  const weich = weicheTextur();
  const glutMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const flamme = flammenMaterial();
  const halo = new THREE.SpriteMaterial({ map: weich, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const flammen = [], halos = [];
  for (const d of duesen) {
    const s = new THREE.Mesh(new THREE.CircleGeometry(d.r * 0.82, d.seg === 8 ? 8 : 32).rotateY(Math.PI), glutMat);
    s.position.set(d.x, d.y, d.z - d.r * 0.15); gruppe.add(s);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(d.r * 0.95, d.r * 0.3, 1, 24, 6, true).translate(0, -0.5, 0).rotateX(Math.PI / 2), flamme);
    f.position.set(d.x, d.y, d.ende + 0.3); f.renderOrder = 5; gruppe.add(f); flammen.push(f);
    const h = new THREE.Sprite(halo); h.position.set(d.x, d.y, d.ende - 1); gruppe.add(h); halos.push(h);
  }
  const heckLicht = new THREE.PointLight(0x9ab8ff, 0, 140, 2);
  heckLicht.position.set(0, 0, heckZ); gruppe.add(heckLicht);

  const puffs = {};
  for (const [k, [x, y, z, dx, dy, dz]] of Object.entries(steuer)) {
    const m = new THREE.SpriteMaterial({ map: weich, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0x000000 });
    const s = new THREE.Sprite(m); s.position.set(x + dx * 1.8, y + dy * 1.8, z + dz * 1.8);
    gruppe.add(s); puffs[k] = { s, m, x, wert: 0 };
  }

  const blink = [];
  for (const [x, y, z, f, takt, phase, rr = 0.45] of lampen) {
    const mat = lichtMat(...f);
    const m = new THREE.Mesh(new THREE.SphereGeometry(rr, 10, 6), mat); m.position.set(x, y, z); gruppe.add(m);
    if (takt) blink.push({ mat, basis: mat.color.clone(), takt, phase });
  }
  // kleine, ruhige Arbeitslichter — WARUM: Schattenseite wirkt sonst tot
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), lichtMat(5, 3.2, 1.3), arbeit.length);
  const mm = new THREE.Matrix4();
  arbeit.forEach(([x, y, z], i) => im.setMatrixAt(i, mm.makeTranslation(x, y, z)));
  gruppe.add(im);

  let glatt = 0;
  return function darstellen(pos, rot, z, zeit, dt) {
    gruppe.position.copy(pos); gruppe.quaternion.copy(rot);
    const vor = Math.max(0, z.schub.z), hebel = Math.max(0, z.hebel);
    // g: Triebwerksleistung fürs Auge, 0..~1,35 (Leerlauf-Glimmen nach Hebel, dazu echter Schub, dazu Nachbrenner)
    // WARUM nicht nur echter Schub: bei Marschfahrt ohne Reibung wäre der Schub 0 und die Düsen dunkel.
    const soll = z.hebel > 0.01 || vor > 0.02 ? Math.min(1, 0.1 + 0.35 * hebel + 0.3 * vor) + 0.35 * z.nachbrenner : 0;
    glatt += (soll - glatt) * Math.min(1, dt * 6);
    const g = glatt * (1 + 0.04 * Math.sin(zeit * 53) + 0.03 * Math.sin(zeit * 31.7));
    // WARUM gedämpft: Spieltest R1 — volle Glut machte die Düsen zu weißen Scheinwerfern
    glutMat.color.setRGB(0.35 + 1.1 * g, 0.5 + 1.4 * g, 0.8 + 2.0 * g).multiplyScalar(g > 0.001 ? 1 : 0.15);
    flamme.uniforms.staerke.value = g * 0.5;
    for (let i = 0; i < flammen.length; i++) {
      const d = duesen[i];
      flammen[i].scale.set(1, 1, d.r * (1.5 + 6 * g));
      halos[i].scale.setScalar(d.r * (1.0 + 1.0 * g));
    }
    halo.color.setRGB(0.08 * g, 0.11 * g, 0.16 * g);
    heckLicht.intensity = 120 * g * duesen.length / 4;

    // Steuerdüsen aus Drehwunsch (drehSchub) und Querschub
    const ax = z.drehSchub.x, ay = z.drehSchub.y, az = z.drehSchub.z, sx = z.schub.x, sy = z.schub.y;
    const p = (v) => Math.max(0, v);
    const an = {
      bugR: p(ay) + p(sx), bugL: p(-ay) + p(-sx), heckL: p(ay) + p(-sx), heckR: p(-ay) + p(sx),
      bugO: p(ax) + p(-sy), bugU: p(-ax) + p(sy), heckU: p(ax) + p(sy), heckO: p(-ax) + p(-sy),
      podLU: p(az), podRO: p(az), podLO: p(-az), podRU: p(-az),
    };
    for (const [k, q] of Object.entries(puffs)) {
      const ziel = Math.min(1, Math.max(0, ((an[k] ?? 0) - 0.12) * 1.4));
      q.wert += (ziel - q.wert) * Math.min(1, dt * 12);
      const f = q.wert * (0.85 + 0.15 * Math.sin(zeit * 70 + q.x));
      q.m.color.setRGB(2.2 * f, 2.4 * f, 2.8 * f);
      q.s.scale.setScalar((2 + 4 * q.wert) * puffGroesse);
    }
    for (const b of blink) {
      const t = ((zeit / b.takt + b.phase) % 1 + 1) % 1;
      b.mat.color.copy(b.basis).multiplyScalar(t < 0.08 ? 1 : 0.04);
    }
  };
}
