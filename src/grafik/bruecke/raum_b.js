// ZWECK: Brücken-Variante B „Gefechtsstand“ (R28, Setbauer; Nutzer: „das CIC ist zu boxig und zu leer“): achteckiger
//        Gefechtsstand tief im Rumpf. Die Mitte (Tisch, Hufeisen, Kapitänsring) liegt als Senke zwischen einer um
//        0,45 m erhöhten Galerie mit Geländer; auf der Galerie sechs Nebenplätze (nicht bedienbar) mit eigenen Schirmen,
//        Leuchten und Schalttafeln an den Wänden. Über dem Tisch hängt ein Kranz aus drei Schirmen (gleiches Bild wie der
//        Übersichtsschirm), unter der schrägen Decke laufen Träger, Kabeltrassen und Rohre ums Achteck. Licht in Inseln.
// LIEFERT: erstelleRaumB({ renderer, zufall }) → gleiche Rückgabe wie Variante A (raum.js, Schnittstelle G R28) ·
//          RAUM_B (Maße) · DECKE_B (Höhe je Grundrisspunkt) · PROJ_B (R30, Lage der Schadens-Projektion)
// REGEL: wie raum.js (Achsen, feste Lichter 1 Halbkugel + 4 Punkt, je Material ein Netz, kein DOM). Tisch hier bei
//        z = 0 = Mitte des Achtecks. Begehbar ist nur die Senke + der Vorraum an der Tür (bruecke.js läuft auf y = 0,
//        Augenhöhe fest) — die Galerie ist Kulisse und steht als Hindernis-Streifen in begehbar.hindernisse.
// WARUM Galerie statt abgesenkter Tischmulde: die Laufebene der Projektleitung ist eben (AUGE fest über y = 0); eine
//        Mulde würde Kapitän und Stationen 15–45 cm „schweben“ lassen. Erhöht man stattdessen den Rand, liegt die Mitte
//        für das Auge genauso tiefer — und der Rand bekommt Plätze, Geländer und Licht = Fülle ohne Knopfwüste.
// WARUM Hängeschirme nur Heck/Backbord/Steuerbord und ≥ 3,59 m: der Bug-Sektor über dem Tisch gehört den Sichtlinien
//        vom Kapitän (gebeugt 2,02 m, Draufsicht 3,15 m) zur Oberkante des großen Schirms — gerechnet, nicht geschätzt.
// WARUM keine Deckenträger im Bug-Sektor über der flachen Decke: der Träger auf der 22,5°-Ecke liefe durch die
//        Oberkante des großen Schirms (Lehre R25: Hängendes gegen die Oberkante prüfen).
import * as THREE from 'three';
import {
  AUSSEN, werkstatt, baueHufeisen, baueLagetisch, baueUebersicht, baueAmbiente, baueProjektion, kapitaenAugen, schnittstelle,
  umgebungFuer, rundeVerdecker, tischVerdecker, bauePendel, pendelSteuerung, baueSirenen, sirenenOrte, sirenenSteuerung, baueAussenSchirm,
  M, mal, V,
} from './bausteine.js';

/** Achteck: Wand-Inkreis ri, Galerie-Innenkante rg, Galeriehöhe gh, flache Decke bis rf (Höhe decke), an der Wand
 *  wand (Höhe), Vorraum an der Tür |x| ≤ vorraum. */
export const RAUM_B = { ri: 6.3, rg: 4.75, gh: 0.45, rf: 4.2, decke: 4.8, wand: 3.9, auge: 1.7 };
/** R30 Schadens-Projektion in B: vor der Bug-Backbord-Diagonale (Seite 1) im Inkreis-Abstand d, entlang der Seite um
 *  t verschoben (+ = Richtung Heck), Mitte auf Höhe y; Breite (m); Linse vor/über/seit wie baueProjektion. Bildseite
 *  zum gebeugten Kapitän. WARUM t = 1,1: weiter zum Bug läge die Fläche vom Ring (+120°…+160°) aus über der Übersicht.
 *  WARUM die Seiten-Pendel (R30) auf (±3,0|1,2): bei (±3,3|1,9) hing die Pendelleuchte genau, wo der Projektor hängt.
 *  R31: weiter auf (±3,0|0,9) — bei 15° Ausschlag schlug die Backbord-Leuchte bei (3,0|1,2) an den Projektor-Kopf. */
export const PROJ_B = { d: 5.0, t: 1.1, y: 2.95, breite: 3.6, vor: 0.9, ueber: 0.12, seit: 0 };
/** R34 Außen-Schirm in B: Spiegelbild der Projektion vor der Bug-Steuerbord-Diagonale (Seite 7), Mitte auf Höhe y; arme =
 *  Höhe der Ausleger zum Wandgurt (3,0 m); lx = Abstand der Ausleger von der Mitte (quer, m) — WARUM 0,9: bei 1,1 läge der
 *  äußere vor der Ecksäule. WARUM y 2,90 (Projektion 2,95): so bleibt die Drehsirene ≥ 0,3 m vom Gehäuse. */
export const AUSSEN_B = { y: 2.9, arme: 3.0, lx: 0.9 };
const T8 = Math.tan(Math.PI / 8), C8 = Math.cos(Math.PI / 8);
const VORRAUM = RAUM_B.rg * T8; // = halbe Breite der Heck-Seite der Senke (1,97 m)

/** Achteck-„Radius“ eines Grundrisspunkts (größter Abstand zu einer Seitenmitte). */
const achtR = (x, z) => Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) / Math.SQRT2);
/** Deckenhöhe über dem Grundrisspunkt (flach bis rf, dann schräg zur Wand). */
export const DECKE_B = (x, z) => {
  const r = achtR(x, z), { rf, ri, decke, wand } = RAUM_B;
  return r <= rf ? decke : decke - (decke - wand) * Math.min(1, (r - rf) / (ri - rf));
};

export function erstelleRaumB({ renderer, zufall = Math.random }) {
  const rnd = zufall;
  const W = werkstatt();
  const { MAT, KACHEL, dazu, kasten, zylinder, rohr, ebene, profilKoerper, grundriss, inM, statusReihe, hindernisse, rund3, weltBox } = W;
  const szene = new THREE.Scene();
  szene.name = 'bruecke';
  szene.background = new THREE.Color(0x000000);
  const { ri: RI, rg: RG, gh: GH, rf: RF, decke: DECKE, wand: HW } = RAUM_B;
  const TZ = 0;

  // ---------- Achteck-Helfer: Seite k (0 = Bug +Z, 2 = Backbord +X, 4 = Heck, 6 = Steuerbord), Winkel φ = k·45° ----------
  const phi = (k) => k * Math.PI / 4;
  /** Punkt auf Seite k im Inkreis-Abstand d, t entlang der Seite (Bediener-links/rechts). */
  const P = (k, d, t = 0) => { const f = phi(k); return { x: d * Math.sin(f) + t * Math.cos(f), z: d * Math.cos(f) - t * Math.sin(f) }; };
  /** Matrix auf Seite k: lokal +z zeigt zur Mitte, x entlang der Seite. */
  const seiteM = (k, d, t, y, rx = 0) => { const p = P(k, d, t); return M(p.x, y, p.z, rx, phi(k) + Math.PI); };
  /** Ecke j (zwischen Seite j und j+1) im Inkreis-Abstand d. */
  const ecke = (j, d) => { const a = (j + 0.5) * Math.PI / 4, r = d / C8; return [r * Math.sin(a), r * Math.cos(a)]; };
  const laenge = (d) => 2 * d * T8;
  /** Balken (Kasten) von a nach b, Breite quer, Höhe senkrecht dazu (oben ≈ +Y). */
  const balken = (art, a, b, breite, hoehe) => {
    const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0));
    m.setPosition(a.clone().lerp(b, 0.5));
    return dazu(art, new THREE.BoxGeometry(breite, hoehe, a.distanceTo(b)), m);
  };
  /** Viereck aus 4 Punkten (zwei Dreiecke), Normale zur Seite von hin (Vector3-Richtung). */
  const vierer = (art, a, b, c, d, hin) => {
    const g = new THREE.BufferGeometry();
    let pts = [a, b, c, a, c, d];
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.dot(hin) < 0) pts = [a, c, b, a, d, c];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
    g.computeVertexNormals();
    return dazu(art, g);
  };
  const funken = [], rauch = [];

  // ---------- Boden, Wände, Decke ----------
  const acht = (d) => [...Array(8).keys()].map((j) => ecke(j, d));
  {
    const g = new THREE.ShapeGeometry(new THREE.Shape(acht(RI).map(([x, z]) => new THREE.Vector2(x, -z))));
    dazu('boden', g, new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  }
  for (let k = 0; k < 8; k++) {
    ebene('wand', laenge(RI), HW, seiteM(k, RI, 0, HW / 2));
    kasten('spanten', laenge(RI), 0.15, 0.06, seiteM(k, RI - 0.03, 0, 0.075));               // Fußleiste
    kasten('spanten', laenge(RI) - 0.3, 0.2, 0.1, seiteM(k, RI - 0.05, 0, 3.0));              // Wandgurt
    // Senkrechte Steifen je Seite (Versatz in der Wand: Rippen + vorstehende Panzerplatte unten)
    for (const t of k === 4 ? [-0.95, 0.95] : [-1.35, 1.35]) kasten('spanten', 0.16, HW - 0.1, 0.14, seiteM(k, RI - 0.07, t, (HW - 0.1) / 2));
    if (k !== 4 && k !== 0) kasten('pult', 2.5, 1.4, 0.08, seiteM(k, RI - 0.04, 0, GH + 0.75));
  }
  // Ecksäulen (Spanten des Achtecks)
  for (let j = 0; j < 8; j++) {
    const [x, z] = ecke(j, RI - 0.2), a = (j + 0.5) * Math.PI / 4;
    kasten('spanten', 0.42, HW, 0.42, M(x, HW / 2, z, 0, a));
    kasten('rahmen', 0.46, 0.06, 0.46, M(x, 0.03, z, 0, a));
  }
  // Decke: flaches Achteck in der Mitte + 8 Schrägen zur Wand
  {
    const g = new THREE.ShapeGeometry(new THREE.Shape(acht(RF).map(([x, z]) => new THREE.Vector2(x, z))));
    dazu('spanten', g, M(0, DECKE, 0, Math.PI / 2));
    const innen = acht(RF), aussen = acht(RI);
    for (let j = 0; j < 8; j++) {
      const n = (j + 1) % 8;
      vierer('spanten', V(innen[j][0], DECKE, innen[j][1]), V(innen[n][0], DECKE, innen[n][1]), V(aussen[n][0], HW, aussen[n][1]), V(aussen[j][0], HW, aussen[j][1]), V(0, -1, 0));
    }
  }
  // Deckenträger: auf allen Ecken die Schräge hinauf, auf den 6 Ecken außerhalb des Bug-Sektors weiter bis zum Mittelring
  const RING_R = 1.75;
  for (let j = 0; j < 8; j++) {
    const [xa, za] = ecke(j, RI - 0.25), [xb, zb] = ecke(j, RF);
    balken('spanten', V(xa, HW - 0.2, za), V(xb, DECKE - 0.18, zb), 0.26, 0.36);
    if (j === 0 || j === 7) continue;
    const a = (j + 0.5) * Math.PI / 4;
    balken('spanten', V(xb, DECKE - 0.16, zb), V(RING_R * Math.sin(a), DECKE - 0.16, RING_R * Math.cos(a)), 0.24, 0.32);
  }
  // Mittelring (Achteck) als Fachwerkträger, geschlossen: Bug-Segment bei 4,45–4,75 m, die Sichtlinien zur Schirm-Oberkante
  // kreuzen es bei ≤ 3,9 m (gerechnet, Test „Übersicht 5/5 frei“)
  for (let j = 0; j < 8; j++) {
    const a = (j + 0.5) * Math.PI / 4, b = (j + 1.5) * Math.PI / 4, R = RING_R / C8;
    balken('spanten', V(R * Math.sin(a), DECKE - 0.2, R * Math.cos(a)), V(R * Math.sin(b), DECKE - 0.2, R * Math.cos(b)), 0.2, 0.3);
  }

  // ---------- Galerie: um 0,45 m erhöht, alle Seiten außer Heck (Vorraum mit Tür) ----------
  const galerie = [];
  for (let k = 0; k < 8; k++) {
    if (k === 4) continue;
    const [ax, az] = ecke(k - 1 < 0 ? 7 : k - 1, RG), [bx, bz] = ecke(k, RG), [cx, cz] = ecke(k, RI), [dx, dz] = ecke(k - 1 < 0 ? 7 : k - 1, RI);
    let poly = [[ax, az], [bx, bz], [cx, cz], [dx, dz]];
    // Heck-Diagonalen: am Vorraum gerade enden (x = ±VORRAUM)
    if (k === 3) poly = [[ax, az], [VORRAUM, -RG], [VORRAUM, -RI], [cx, cz], [dx, dz]];
    if (k === 5) poly = [[-VORRAUM, -RG], [bx, bz], [cx, cz], [dx, dz], [-VORRAUM, -RI]];
    galerie.push(poly);
    grundriss('pult', poly, 0, GH - 0.004);
    const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))));
    dazu('boden', g, new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, GH, 0)));
    // Kante zur Senke: Warnstreifen oben, Lichtband (Alarmfarbe) unten
    kasten('warn', laenge(RG) - 0.04, 0.05, 0.03, seiteM(k, RG - 0.012, 0, GH - 0.03));
    kasten('band', laenge(RG) - 0.3, 0.035, 0.012, seiteM(k, RG - 0.004, 0, 0.12));
  }
  // Stirnseiten der Galerie am Vorraum (Kante) + Treppen (Kulisse, gesperrt)
  for (const s of [1, -1]) {
    kasten('warn', 0.03, 0.05, RI - RG, M(s * (VORRAUM + 0.012), GH - 0.03, -(RG + RI) / 2));
    for (let i = 0; i < 3; i++) {
      const h = (i + 1) * GH / 3, x0 = VORRAUM - 0.81 + i * 0.27;
      kasten('pult', 0.27, h, 0.9, M(s * (x0 + 0.135), h / 2, -RI + 0.5));
      kasten('warn', 0.27, 0.012, 0.9, M(s * (x0 + 0.135), h + 0.006, -RI + 0.5));
    }
    // Sperrkette (Bügel) am Treppenfuß, Handlauf
    for (const z of [-RI + 0.07, -RI + 0.93]) rohr('metall', 0.022, V(s * (VORRAUM - 0.83), 0, z), V(s * (VORRAUM - 0.83), 0.95, z), 8);
    rohr('warn', 0.025, V(s * (VORRAUM - 0.83), 0.85, -RI + 0.07), V(s * (VORRAUM - 0.83), 0.85, -RI + 0.93), 8);
    rohr('metall', 0.02, V(s * (VORRAUM - 0.83), 0.95, -RI + 0.97), V(s * VORRAUM, GH + 1.0, -RI + 0.97), 8);
    hindernisse.push(rund3({ minX: s > 0 ? VORRAUM - 0.84 : -VORRAUM, maxX: s > 0 ? VORRAUM : -VORRAUM + 0.84, minZ: -RI, maxZ: -RI + 1.0 }));
  }
  // Geländer: Pfosten + Handlauf + Knieholm entlang der Innenkante (Laufsteg)
  {
    const RL = RG + 0.08, gelaender = [];
    for (let k = 0; k < 8; k++) if (k !== 4) {
      const [ax, az] = ecke(k - 1 < 0 ? 7 : k - 1, RL), [bx, bz] = ecke(k, RL);
      let a = V(ax, 0, az), b = V(bx, 0, bz);
      if (k === 3) b = V(VORRAUM + 0.08, 0, -RL);
      if (k === 5) a = V(-VORRAUM - 0.08, 0, -RL);
      gelaender.push([a, b]);
    }
    for (const s of [1, -1]) gelaender.push([V(s * (VORRAUM + 0.08), 0, -RL), V(s * (VORRAUM + 0.08), 0, -RI + 1.0)]);
    for (const [a, b] of gelaender) {
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / 1.25));
      for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); rohr('metall', 0.025, V(p.x, GH, p.z), V(p.x, GH + 1.0, p.z), 8); }
      rohr('rohre', 0.03, V(a.x, GH + 1.0, a.z), V(b.x, GH + 1.0, b.z), 10);
      rohr('metall', 0.016, V(a.x, GH + 0.5, a.z), V(b.x, GH + 0.5, b.z), 8);
    }
  }
  // Galerie als Hindernis: Streifen in x (WARUM Streifen: die Diagonalen sind schräg; Abweichung ≤ halbe Streifenbreite)
  {
    const D = RG * Math.SQRT2, kanten = [VORRAUM];
    for (let x = VORRAUM; x < RG - 1e-6;) { x = Math.min(RG, x + 0.25); kanten.push(x); }
    for (const s of [1, -1]) {
      for (let i = 0; i + 1 < kanten.length; i++) {
        const a = kanten[i], b = kanten[i + 1], zg = Math.min(RG, D - (a + b) / 2);
        hindernisse.push(rund3({ minX: s > 0 ? a : -b, maxX: s > 0 ? b : -a, minZ: zg, maxZ: RI }));
        hindernisse.push(rund3({ minX: s > 0 ? a : -b, maxX: s > 0 ? b : -a, minZ: -RI, maxZ: -zg }));
      }
      hindernisse.push(rund3({ minX: s > 0 ? RG : -RI, maxX: s > 0 ? RI : -RG, minZ: -RI, maxZ: RI }));     // Seitengalerie
    }
    hindernisse.push(rund3({ minX: -VORRAUM, maxX: VORRAUM, minZ: RG, maxZ: RI }));                     // Buggalerie
  }

  // ---------- Rohre ums Achteck (Seiten 1–7, über der Galerie), Kabeltrassen an der Decke ----------
  const ROHRE = [{ d: 6.0, y: 3.35, r: 0.12, isoliert: true }, { d: 6.15, y: 3.62, r: 0.07 }, { d: 5.8, y: 3.66, r: 0.05 }];
  for (const p of ROHRE) {
    for (let k = 1; k < 8; k++) {
      const a = P(k, p.d, -laenge(p.d) / 2), b = P(k, p.d, laenge(p.d) / 2);
      rohr('rohre', p.r, V(a.x, p.y, a.z), V(b.x, p.y, b.z), 16);
      for (const t of [-1.6, 0.9]) { const f = P(k, p.d, t); const r = P(k, p.d, t + 0.07); rohr('rahmen', p.r + 0.025, V(f.x, p.y, f.z), V(r.x, p.y, r.z), 16); }
      if (p.isoliert) for (let t = -2.0; t <= 2.0; t += 1) { const f = P(k, p.d, t), r = P(k, p.d, t + 0.03); rohr('kabel', p.r + 0.008, V(f.x, p.y, f.z), V(r.x, p.y, r.z), 16); }
      for (const t of [-2.0, 0, 2.0]) { const f = P(k, p.d, t), top = p.y + p.r, h = DECKE_B(f.x, f.z) - top; if (h > 0.02) kasten('spanten', 0.04, h + 0.05, 0.06, seiteM(k, p.d, t, top + h / 2)); }
    }
  }
  // Funken an der Unterseite des Hauptrohrs (Seiten 1, 2, 6, 7), Rauch an den Flanschen
  for (const k of [1, 2, 6, 7]) { const f = P(k, 6.0, -0.5); funken.push({ pos: V(f.x, 3.35 - 0.12, f.z), normal: V(0, -1, 0) }); }
  for (const k of [2, 3, 5, 6]) { const f = P(k, 6.0, 0.935); rauch.push({ pos: V(f.x, 3.35 - 0.145, f.z), normal: V(0, -1, 0) }); }
  // Kabeltrassen längs unter der Decke (|x| ≥ 2,39: außerhalb der Sichtlinien zum großen Schirm)
  for (const s of [1, -1]) {
    const x = s * 2.6, z0 = -4.2, z1 = 3.0, y = 4.5;
    kasten('spanten', 0.42, 0.03, z1 - z0, M(x, y, (z0 + z1) / 2));
    for (let k = 0; k < 6; k++) rohr('kabel', 0.022 + (k % 3) * 0.004, V(x - 0.15 + k * 0.06, y + 0.04 + (k % 2) * 0.02, z0), V(x - 0.15 + k * 0.06, y + 0.04 + (k % 2) * 0.02, z1), 8);
    for (const z of [-3.6, -1.2, 1.2, 2.8]) for (const dx of [-0.2, 0.2]) rohr('spanten', 0.01, V(x + dx, y, z), V(x + dx, DECKE_B(x + dx, z), z), 6);
  }

  // ---------- Nebenplätze auf der Galerie (Seiten 1, 2, 3, 5, 6, 7): Konsole zur Mitte, Schirm, Hocker, Leuchte ----------
  const NEBEN_PROFIL = [[0, 0], [0, 0.72], [0.04, 0.76], [0.34, 0.84], [0.37, 0.84], [0.47, 1.32], [0.7, 1.32], [0.7, 0]];
  const NEBEN_B = Math.atan2(0.10, 0.48); // Rückneigung der Schirmfläche
  const NEBEN = [{ k: 1, g: 0, v: 0 }, { k: 2, g: 0, v: 2 }, { k: 3, g: 2, v: 1 }, { k: 5, g: 2, v: 3 }, { k: 6, g: 1, v: 0 }, { k: 7, g: 1, v: 1 }];
  const nebenVerdecker = [];
  for (const { k, g, v } of NEBEN) {
    const front = RI - 0.72, basis = seiteM(k, front, 0, GH);
    profilKoerper('pult', NEBEN_PROFIL, 1.5, basis);
    kasten('rahmen', 1.52, 0.03, 0.72, mal(basis, M(0, 1.335, -0.36)));                      // Abdeckung
    const sM = (vor) => mal(basis, M(0, 1.08 + Math.sin(NEBEN_B) * vor, -0.42 + Math.cos(NEBEN_B) * vor, -NEBEN_B));
    kasten('rahmen', 0.86, 0.46, 0.03, sM(0.0));
    ebene('deko', 0.8, 0.4, sM(0.018), { viertel: v });
    statusReihe((x) => mal(basis, M(x + 0.5, 0.8 + 0.003, -0.2, Math.atan2(0.08, 0.3))), 2, 0.1, ['gruen', 'bernstein'], k === 2 || k === 6 ? 1 : -1);
    // Hocker vor der Konsole (zur Mitte hin)
    zylinder('rahmen', 0.03, 0.45, mal(basis, M(0.2, 0.225, 0.42)), 8);
    zylinder('pult', 0.19, 0.06, mal(basis, M(0.2, 0.48, 0.42)), 16);
    zylinder('rahmen', 0.2, 0.02, mal(basis, M(0.2, 0.01, 0.42)), 16);
    // Leuchte darüber an der Wand (Leuchtgruppe g) — Lichtinsel ohne neues Licht
    kasten('spanten', 1.2, 0.08, 0.18, seiteM(k, RI - 0.09, 0, GH + 2.3));
    ebene('lampe' + g, 1.1, 0.1, seiteM(k, RI - 0.09, 0, GH + 2.259, -Math.PI / 2));
    nebenVerdecker.push(weltBox(basis, -0.77, 0.77, 0, 1.36, -0.72, 0.62));
  }
  // Wandbilder über den Nebenplätzen: Schalttafeln an den Seiten, Lagebretter auf den Diagonalen
  for (const k of [2, 6]) {
    const m = seiteM(k, RI - 0.08, 0, GH + 1.85);
    kasten('rahmen', 1.9, 0.6, 0.04, mal(m, M(0, 0, -0.02)));
    ebene('tafel', 1.8, 0.5, mal(m, M(0, 0, 0.002)), { kachel: KACHEL.tafel });
    statusReihe((x) => mal(m, M(x, -0.2, 0.006, Math.PI / 2)), 3, 0.12, ['gruen', 'gruen', 'bernstein'], 2);
    // Verteilerkasten neben der Tafel (Funken: Kurzschluss an der Klappe)
    const vk = seiteM(k, RI - 0.08 - 0.08, 1.85, GH + 1.6);
    kasten('pult', 0.45, 0.6, 0.16, vk);
    kasten('warn', 0.45, 0.08, 0.01, mal(vk, M(0, 0.25, 0.085)));
    const fp = inM(vk, 0, 0.05, 0.08);
    funken.push({ pos: fp, normal: V(-Math.sin(phi(k)), 0, -Math.cos(phi(k))) });
  }
  const brett = (b, h, m, v) => { kasten('rahmen', b + 0.08, h + 0.08, 0.06, mal(m, M(0, 0, -0.03))); ebene('deko', b, h, mal(m, M(0, 0, 0.002)), { viertel: v }); };
  for (const [k, v] of [[1, 3], [3, 2], [5, 0], [7, 2]]) brett(1.3, 0.62, seiteM(k, RI - 0.06, 0, GH + 1.85), v);
  // Buggalerie: zwei Geräteschränke unter den Flanken des großen Schirms
  for (const s of [1, -1]) {
    const m = seiteM(0, RI - 0.05, s * 2.05, GH);
    kasten('pult', 0.7, 1.9, 0.5, mal(m, M(0, 0.95, 0.25)));
    ebene('tafel', 0.6, 0.9, mal(m, M(0, 1.2, 0.503)), { kachel: KACHEL.tafel });
  }

  // ---------- Leuchten: drei Pendel (Gruppen 0–2, je mit Punktlicht), Lichtband an den Wänden ----------
  const LICHT_PLATZ = [[3.0, 0.9], [-3.0, 0.9], [0, -3.6]]; // R30: Seiten von (3,3|1,9) über die Pultmitte (Platz für den Projektor), R31 → z 0,9 (Pendel-Ausschlag)
  // R31: Pendel an einem Deckengelenk (InstancedMesh, bausteine.js bauePendel) — alle drei hängen unter der flachen Decke
  // (4,8 m), daher EINE Geometrie für alle; Länge Gelenk → Körpermitte 0,85 m.
  const PENDEL_Y = 3.95;
  const pendel = bauePendel(W, szene, {
    orte: LICHT_PLATZ.map(([x, z]) => [x, z, 0]), deckeBei: DECKE_B,
    licht: V(0, PENDEL_Y - 0.25 - DECKE, 0), koerperOben: PENDEL_Y + 0.08 - DECKE,
    bau: () => {
      const y = PENDEL_Y - DECKE;
      zylinder('spanten', 0.32, 0.16, M(0, y, 0), 20);
      dazu('lampe0', new THREE.CircleGeometry(0.27, 20), M(0, y - 0.081, 0, Math.PI / 2));
      rohr('spanten', 0.02, V(0, y + 0.08, 0), V(0, 0, 0), 6);
    },
  });
  for (let k = 0; k < 8; k++) kasten('band', laenge(RI) - 0.6, 0.04, 0.02, seiteM(k, RI - 0.11, 0, 3.12));

  // ---------- Kampfstationen (Hufeisen, gleich wie A) ----------
  const huf = baueHufeisen(W, { tz: TZ, funken });
  const { nav, waf, tec } = huf;

  // ---------- Schott mit Panzertür (Eingang, Heck), Lüftungsgitter (Rauch) ----------
  const HZ = RI;
  kasten('pult', 1.3, 2.15, 0.06, M(0, 1.1, -HZ + 0.03));
  for (const s of [1, -1]) kasten('warn', 0.14, 2.3, 0.14, M(s * 0.72, 1.15, -HZ + 0.07));
  kasten('warn', 1.58, 0.14, 0.14, M(0, 2.3, -HZ + 0.07));
  dazu('rahmen', new THREE.TorusGeometry(0.2, 0.022, 8, 32), M(0, 1.2, -HZ + 0.09));
  kasten('rahmen', 0.4, 0.03, 0.03, M(0, 1.2, -HZ + 0.09)); kasten('rahmen', 0.03, 0.4, 0.03, M(0, 1.2, -HZ + 0.09));
  for (const y of [0.45, 1.85]) for (const s of [1, -1]) kasten('rahmen', 0.12, 0.2, 0.05, M(s * 0.6, y, -HZ + 0.08)); // Riegel
  ebene('warn', 1.4, 0.3, M(0, 0.003, -HZ + 0.25, -Math.PI / 2), { kachel: KACHEL.warn });
  kasten('spanten', 0.2, 0.1, 0.1, M(0, 2.55, -HZ + 0.05));
  ebene('band', 0.16, 0.06, M(0, 2.55, -HZ + 0.101));
  for (const s of [1, -1]) {
    // Lagebrett über der Treppe, darüber Lüftungsgitter (unter dem Wandgurt 2,9 m; Rauch zwischen zwei Lamellen)
    brett(0.8, 0.5, M(s * 1.75, 1.8, -HZ + 0.06), s > 0 ? 1 : 3);
    kasten('rahmen', 0.8, 0.42, 0.06, M(s * 1.75, 2.6, -HZ + 0.03));
    for (let k = 0; k < 6; k++) kasten('kabel', 0.72, 0.03, 0.02, M(s * 1.75, 2.44 + k * 0.065, -HZ + 0.07, -0.5));
    rauch.push({ pos: V(s * 1.75, 2.6025, -HZ + 0.06), normal: V(0, 0, 1) });
  }

  // ---------- Lagetisch + Kapitänspult (gleich wie A) ----------
  const kap = baueLagetisch(W, { tz: TZ });

  // ---------- Hängeschirm-Kranz über dem Tisch (Tischleuchte = Gruppe 3) ----------
  const KRANZ = { r: 0.95, y: 3.85, b: 1.0, h: 0.5625, neig: 20 * Math.PI / 180 };
  zylinder('spanten', 0.55, 0.16, M(0, 4.27, TZ), 24);
  dazu('lampe3', new THREE.CircleGeometry(0.45, 24), M(0, 4.189, TZ, Math.PI / 2));
  rohr('spanten', 0.07, V(0, 4.35, TZ), V(0, DECKE, TZ), 10);
  for (const s of [1, -1]) rohr('kabel', 0.03, V(s * 0.12, 4.35, TZ + 0.05), V(s * 0.12, DECKE, TZ + 0.05), 8);
  const kranzGeo = [];
  // Seiten: Heck (zum Kapitän/Eingang), Backbord (+X), Steuerbord (−X) — kein Bug (Sichtlinien, siehe WARUM)
  for (const f of [Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const m = M(KRANZ.r * Math.sin(f), KRANZ.y, TZ + KRANZ.r * Math.cos(f), KRANZ.neig, f);   // Bildseite nach außen, Oberkante nach außen gekippt
    kasten('rahmen', KRANZ.b + 0.1, KRANZ.h + 0.1, 0.08, mal(m, M(0, 0, -0.045)));
    for (const s of [1, -1]) { const o = inM(m, s * 0.4, KRANZ.h / 2 + 0.05, -0.05); rohr('spanten', 0.02, o, V(o.x * 0.7, 4.2, o.z * 0.7), 6); }
    const g = new THREE.PlaneGeometry(KRANZ.b, KRANZ.h); g.applyMatrix4(mal(m, M(0, 0, 0.002))); kranzGeo.push(g);
  }
  funken.push({ pos: V(0, 4.27 - 0.08, TZ + 0.5), normal: V(0, -1, 0) });

  // ---------- Übersichtsschirm über dem Navigator (gleich wie A, Streben zum Bugschott) ----------
  const { uebersicht, ueM, UE } = baueUebersicht(W, { tz: TZ, rFront: huf.rFront, decke: DECKE, strebeZ: RI, funken });
  // R31 Drehsirenen links und rechts neben der Übersicht (Abhängung an die Schräge, DECKE_B)
  const sirenen = baueSirenen(W, szene, { orte: sirenenOrte(uebersicht, UE), deckeBei: DECKE_B });

  // ---------- R30 Schadens-Projektion vor der Bug-Backbord-Diagonale (über dem Nebenplatz der Galerie) ----------
  const pjP = P(1, PROJ_B.d, PROJ_B.t);
  const proj = baueProjektion(W, { mitte: V(pjP.x, PROJ_B.y, pjP.z), auge: kapitaenAugen(TZ).kapAuge, breite: PROJ_B.breite, vor: PROJ_B.vor, ueber: PROJ_B.ueber, seit: PROJ_B.seit, deckeBei: DECKE_B, karte: W.T.schaden });

  // ---------- R34 Außen-Schirm rechts (E-R34-6): Spiegelbild der Projektion vor Seite 7, Ausleger zum Wandgurt ----------
  const asP = P(7, PROJ_B.d, -PROJ_B.t);
  const aussen = baueAussenSchirm(W, { mitte: V(asP.x, AUSSEN_B.y, asP.z), auge: kapitaenAugen(TZ).kapAuge });
  {
    const dy = aussen.rueck(0, 1).y - aussen.rueck(0, 0).y, ly = (AUSSEN_B.arme - aussen.rueck(0, 0).y) / dy;
    const n7 = V(Math.sin(phi(7)), 0, Math.cos(phi(7))), gurt = RI - 0.1;            // nach außen; Gurt-Vorderseite
    for (const lx of [AUSSEN_B.lx, -AUSSEN_B.lx]) {
      const p = aussen.rueck(lx, ly), q = p.clone().addScaledVector(n7, gurt - p.dot(n7));
      rohr('spanten', 0.035, p, q, 10); rohr('rahmen', 0.05, p.clone().lerp(q, 0.04), p.clone().lerp(q, 0.09), 12);
      kasten('rahmen', 0.22, 0.22, 0.03, M(q.x - n7.x * 0.015, q.y, q.z - n7.z * 0.015, 0, phi(7) + Math.PI));
    }
  }

  // ---------- Netze ----------
  const { netze, lampen, lampenF, blinkIdx, griffe } = W.baueNetze(szene);
  const schirme = { navigator: nav.mesh, waffen: waf.mesh, technik: tec.mesh, kapitaen: kap.kapSchirm };
  for (const [k, s] of Object.entries(schirme)) { s.name = 'schirm:' + k; szene.add(s); }
  const lageSchirme = { navigator: nav.lage, waffen: waf.lage, technik: tec.lage };
  for (const [k, s] of Object.entries(lageSchirme)) { s.name = 'lage:' + k; szene.add(s); }
  for (const r of nav.regler) { szene.add(r.mesh); r.setze(0); } // R29: Drehregler unter der Fluglage (eigene Meshes, drehbar)
  szene.add(uebersicht);
  // Kranz: EIN Netz mit dem Material der Übersicht (zeigt dasselbe Lagebild; Dimmen läuft über dasselbe Material)
  const kranz = new THREE.Mesh(mergeEbenen(kranzGeo), uebersicht.material);
  kranz.name = 'uebersicht:kranz'; kranz.matrixAutoUpdate = false; szene.add(kranz);
  szene.add(proj.mesh); // R30: Projektion (EIN Mesh, Geometrie schon in Raumlage)
  for (const s of [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht, kranz, proj.mesh, aussen.mesh]) s.updateMatrixWorld(true);

  // ---------- Hüllen + Verdecker ----------
  for (const st of [nav, waf, tec]) { st.huelle.expandByObject(st.mesh); if (st.lage) st.huelle.expandByObject(st.lage); }
  for (const r of nav.regler) nav.huelle.expandByObject(r.mesh);
  for (const st of [nav, waf, tec]) for (const o of Object.values(st.oben)) { o.updateMatrixWorld(true); st.huelle.expandByObject(o); } // R34 Aufsatz + Schwenkarm
  kap.huelle = weltBox(kap.kapB, -0.42, 0.42, 0, 1.17, -0.34, 0.02).expandByObject(kap.kapSchirm);
  kap.huelle.union(weltBox(mal(kap.kapFlM(0), M(0.345, 0, 0, Math.PI / 2)), -0.04, 0.04, 0, 0.11, -0.06, 0.08)); // R34 Feed-Schalter + Klappe
  // R35: + Navigator-Wangen — WARUM: die halbe Tafel sitzt jetzt dicht an der Wange; schräg von der Seite verdeckt die
  // eigene Wange sie, die eigene Pult-Hülle zählt für die Tafel aber nicht (Durchscheinen). Navigator steht achsparallel → Box exakt.
  const verdecker = [nav.huelle, waf.huelle, tec.huelle, kap.huelle, ...nav.wangen, ...tischVerdecker(TZ)];
  verdecker.push(weltBox(ueM, -UE.b / 2 - 0.07, UE.b / 2 + 0.07, -UE.h / 2 - 0.07, UE.h / 2 + 0.07, -0.14, 0.01));      // großer Schirm
  verdecker.push(new THREE.Box3().setFromObject(kranz).expandByScalar(0.08));                                            // Hängeschirme
  verdecker.push(proj.gehaeuse); funken.push(proj.funke); // R30: Projektor (die Fläche selbst ist Licht → kein Verdecker)
  verdecker.push(...nebenVerdecker);
  verdecker.push(...aussen.boxen);                         // R34: Außen-Schirm (4 Streifen)
  verdecker.push(...sirenen.gehaeuse); // R31: Sirenen
  for (let j = 0; j < 8; j++) { const [x, z] = ecke(j, RI - 0.2); verdecker.push(new THREE.Box3(V(x - 0.3, 0, z - 0.3), V(x + 0.3, HW, z + 0.3))); }
  rundeVerdecker(verdecker);

  // ---------- Licht (feste Anzahl, Inseln: Halbkugel gedämpft, Punktlichter mit Reichweite) ----------
  const himmel = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
  const tischLicht = new THREE.PointLight(0xffffff, 10, 9, 2); tischLicht.position.set(0, 3.55, TZ);
  const raumLichter = LICHT_PLATZ.map(([x, z]) => { const l = new THREE.PointLight(0xffffff, 16, 9, 2); l.position.set(x, PENDEL_Y - 0.25, z); return l; });
  const lichter = [himmel, tischLicht, ...raumLichter];
  for (const l of lichter) { l.castShadow = false; szene.add(l); }
  const umgebung = umgebungFuer(renderer, szene, 0.08);

  const dimmFarbe = [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht].map((s) => s.material).concat(MAT.deko, aussen.mesh.material); // R34: Außen-Schirm dimmt mit
  const ambiente = baueAmbiente({ MAT, lampen, lampenF, blinkIdx, himmel, tischLicht, raumLichter, dimmFarbe, rnd, faktor: { himmel: 0.6, raum: 1.15, tisch: 1.1 } });
  // R31: Pendel bewegen die drei Raumlichter mit; die Sirene leiht das Heck-Licht (Gruppe 2)
  const leuchten = pendelSteuerung(pendel, { lichter: raumLichter, lampeMat: [MAT.lampe0, MAT.lampe1, MAT.lampe2], gruppen: [0, 1, 2], rnd });
  const sirene = sirenenSteuerung(sirenen, { licht: raumLichter[2], grenze: new THREE.Box3(V(-RI + 0.4, 0.6, -RI + 0.4), V(RI - 0.4, 4.4, RI - 0.4)) });

  return schnittstelle({
    szene, W, netze, lampen, hufeisen: huf, kap, uebersicht, verdecker, funken, rauch, lichter, ambiente, umgebung, tz: TZ,
    variante: 'b', decke: DECKE, haengeschirme: kranz, projektion: proj, pendel, leuchten, sirenen, sirene, aussen, griffe,
    grenze: { minX: -RI + 0.3, maxX: RI - 0.3, minZ: -RI + 0.3, maxZ: RI - 0.3 },
    eingang: { pos: new THREE.Vector3(0, RAUM_B.auge, -RI + 0.8), blick: new THREE.Vector3(0, 2.0, TZ + 2.0) },
  });
}

/** Ebenen (je PlaneGeometry, schon in Raumlage) zu einer Geometrie: position/normal/uv, nicht indiziert. */
function mergeEbenen(liste) {
  const pos = [], nor = [], uv = [];
  for (const g0 of liste) {
    const g = g0.toNonIndexed(); g0.dispose();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
