// ZWECK: Begehbare Gefechtszentrale (Brücke, R24) als eigene Szene: gepanzerter Raum im Rumpf ohne Fenster, Spanten,
//        Rohre und Kabelbündel unter der Decke, Riffelblechboden, vier Posten mit Pulten und Röhrenschirmen, runder
//        Lagetisch in der Mitte, großer Übersichtsschirm über dem Tisch, Leuchtbänder in der Alarmfarbe.
// LIEFERT: erstelleBruecke({ renderer }) → { szene, posten: { navigator, waffen, technik, kapitaen } je
//          { stand, blick, schirm }, uebersicht, lagetisch: { mitte, radius, hoehe }, begehbar: { grenze, hindernisse },
//          eingang: { pos, blick }, setzeAlarm(stufe), aktualisiere(zeit, dt), lichter, alarm (lesbar), entsorge() }
//          · RAUM (Maße) · ALARM (Farben/Stärken je Stufe, zum Nachstellen) · ALARMSTUFEN
// REGEL: Raum-Achsen wie Schiff lokal: +Z = Bug, +X = Backbord, +Y oben, Boden y = 0, Augenhöhe 1,7 m.
//        Lichtanzahl und -typen fest (1 Halbkugel + 4 Punktlichter, ohne Schatten) — Alarm ändert nur Farben/Stärken.
//        Je Material EIN Netz (mergeGeometries), Kleinteile als InstancedMesh → wenige Draw-Calls.
//        aktualisiere() legt keine Objekte an. Kein DOM (Texturen = DataTexture) → in node baubar (tests/bruecke.mjs).
//        Schirme (posten[*].schirm, uebersicht): PlaneGeometry mit UV 0..1, Bildseite zum Bediener, v = 1 oben;
//        MeshBasicMaterial mit Platzhalter-Karte und Farbe Weiß → `.material.map = CanvasTexture` reicht (keine
//        Shader-Neuübersetzung, weil schon eine Karte gesetzt ist). Platzhalter-Karten sind geteilt: nicht entsorgen.
// WARUM eigene Szene: E4 (Protokoll R24) — der Weltraum wird in der Brücke nicht gezeichnet; eigenes Licht, eigene
//        schwache Umgebung (RoomEnvironment) nur für Glanz auf Metall.
// WARUM Leuchtteile ≤ ~1,5 (linear): der Renderer blüht ab Schwelle 1,1 auf (Bloom 0,55/0,6) — Lampen und Bänder
//        sollen einen Hauch Schein haben, Schirme (Farbe 1,0) gar keinen, sonst wird Schrift unlesbar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { brueckenTexturen, KACHEL } from './texturen.js';

export const RAUM = { hx: 8, hz: 6, decke: 3.7, auge: 1.7, spanten: [-4.2, -1.4, 1.4, 4.2] };
export const ALARMSTUFEN = ['gruen', 'gelb', 'rot'];

/** Farben linear (0..1), Stärken: Bänder/Lampen = Faktor auf die Farbe (HDR), Lichter = Candela (Punkt) bzw. Faktor.
 *  puls: Anteil, um den Bänder/Lichter bei Rot schwanken (Periode PULS_S). */
export const ALARM = {
  gruen: { band: [0.06, 0.85, 0.22], bandI: 1.15, lampe: [1.0, 0.84, 0.64], lampeI: 1.5,
           licht: [1.0, 0.86, 0.7], tischI: 10, raumI: 16, himmel: [0.55, 0.6, 0.66], boden: [0.2, 0.2, 0.18], himmelI: 0.5, puls: 0 },
  gelb:  { band: [1.0, 0.5, 0.04], bandI: 1.25, lampe: [1.0, 0.78, 0.5], lampeI: 1.3,
           licht: [1.0, 0.78, 0.5], tischI: 9, raumI: 14, himmel: [0.62, 0.55, 0.42], boden: [0.2, 0.18, 0.14], himmelI: 0.45, puls: 0 },
  rot:   { band: [1.0, 0.04, 0.02], bandI: 1.5, lampe: [1.0, 0.45, 0.38], lampeI: 0.45,
           licht: [1.0, 0.22, 0.16], tischI: 7, raumI: 13, himmel: [0.6, 0.22, 0.18], boden: [0.16, 0.06, 0.05], himmelI: 0.4, puls: 0.45 },
};
const PULS_S = 1.8;      // s je Pulsschlag (langsam: Gefechtsstationen, kein Stroboskop)
const UEBERGANG_S = 0.35; // s Zeitkonstante beim Umschalten

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s1 = new THREE.Vector3(1, 1, 1);
/** Matrix aus Ort + Drehung (Reihenfolge YXZ: erst lokal kippen um X, dann gieren um Y). */
function M(x, y, z, rx = 0, ry = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_v.set(x, y, z), _q, _s1);
}
const mal = (a, b) => (a ? a.clone().multiply(b) : b);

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

/** Seitenprofil der Pulte (d = Tiefe ab Vorderkante, y): Fußnische, Front, Pultplatte 25°, Schirmfeld 15° zurück-
 *  geneigt, Haube mit Überstand. */
const PULT_PROFIL = [[0.06, 0], [0.06, 0.1], [0, 0.12], [0, 0.74], [0.03, 0.78], [0.40, 0.95], [0.574, 1.60], [0.52, 1.64], [0.55, 1.70], [0.9, 1.70], [0.9, 0]];
const PULT_T = 0.9;
const PLATTE_A = Math.atan2(0.17, 0.37);       // Neigung Pultplatte
const FELD_B = Math.atan2(0.174, 0.65);        // Rückneigung Schirmfeld (15°)
/** Kapitänspult am Tischrand: kleiner Keil. */
const KAP_PROFIL = [[0, 0.86], [0, 1.02], [0.26, 1.16], [0.32, 1.16], [0.32, 0.86]];
const KAP_C = Math.atan2(0.14, 0.26);

export function erstelleBruecke({ renderer } = {}) {
  const T = brueckenTexturen();
  const szene = new THREE.Scene();
  szene.name = 'bruecke';
  szene.background = new THREE.Color(0x000000);

  // ---------- Materialien ----------
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const MAT = {
    wand: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 1, color: 0xffffff, roughness: 0.78, metalness: 0.35 }),
    spanten: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 0.6, color: 0x8a8e8c, roughness: 0.7, metalness: 0.45 }),
    boden: std({ map: T.boden, bumpMap: T.bodenRelief, bumpScale: 1.5, color: 0xffffff, roughness: 0.55, metalness: 0.6 }),
    pult: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 0.5, color: 0x8c9288, roughness: 0.7, metalness: 0.4 }),
    rahmen: std({ color: 0x2c2e30, roughness: 0.42, metalness: 0.8 }),
    rohre: std({ color: 0x6e6a5e, roughness: 0.6, metalness: 0.45 }),
    kabel: std({ color: 0x18191a, roughness: 0.85, metalness: 0.05 }),
    tafel: std({ map: T.tafel, emissiveMap: T.tafelLeucht, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.65, metalness: 0.3 }),
    glas: std({ color: 0x050807, emissiveMap: T.glas, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.85, metalness: 0.0 }), // R24 Bildprüfung PL: 0,12 spiegelte die Tischleuchte als weißen Fleck über das Holo
    warn: std({ map: T.warn, roughness: 0.7, metalness: 0.2 }),
    band: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    lampe: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    deko: new THREE.MeshBasicMaterial({ map: T.deko, color: 0xffffff }),
  };
  const WELT_UV = { wand: KACHEL.wand, spanten: KACHEL.wand, boden: KACHEL.boden, pult: KACHEL.wand, warn: KACHEL.warn };

  // ---------- Sammler: Teile je Material ----------
  const teile = {};
  const dazu = (art, geo, m) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    if (m) g.applyMatrix4(m);
    if (WELT_UV[art]) weltUV(g, WELT_UV[art]);
    (teile[art] ??= []).push(g);
    return g;
  };
  const kasten = (art, w, h, d, m) => dazu(art, new THREE.BoxGeometry(w, h, d), m);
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

  // ---------- Kleinteile (InstancedMesh) ----------
  const schalterM = [], lampenM = [], lampenF = [], lampenBlink = [];
  const LAMPE_F = { gruen: [0.15, 0.9, 0.25], bernstein: [1.0, 0.45, 0.05], rot: [1.0, 0.06, 0.03], weiss: [0.85, 0.8, 0.65] };
  const LAMPE_LISTE = ['gruen', 'gruen', 'bernstein', 'weiss', 'rot'];
  let lampenZaehler = 0;
  const lampe = (m, farbe, blink) => {
    const f = LAMPE_F[farbe ?? LAMPE_LISTE[(lampenZaehler * 7 + 3) % LAMPE_LISTE.length]];
    lampenM.push(m); lampenF.push(f[0] * 1.1, f[1] * 1.1, f[2] * 1.1);
    lampenBlink.push(blink ?? ((lampenZaehler * 37) % 100) < 22);
    lampenZaehler++;
  };
  /** Kippschalter- und Lampenreihen auf einer Fläche. rahmenM: Y = Flächennormale, X = Breite, Z = zum Bediener. */
  const bestuecke = (rahmenM, breite, { schalterZ = [0.09, 0.15], lampenZ = [-0.13], schritt = 0.06, lampSchritt = 0.08 } = {}) => {
    const n = Math.floor((breite - 0.2) / schritt);
    for (const z of schalterZ) for (let i = 0; i <= n; i++) {
      if (i % 7 === 6) continue; // Lücke zwischen Gruppen
      const x = -((n * schritt) / 2) + i * schritt;
      schalterM.push(mal(rahmenM, M(x, 0, z, ((i * 13 + Math.round(z * 100)) % 3 === 0 ? -0.4 : 0.4), 0, 0)));
    }
    const nl = Math.floor((breite - 0.2) / lampSchritt);
    for (const z of lampenZ) for (let i = 0; i <= nl; i++) lampe(mal(rahmenM, M(-((nl * lampSchritt) / 2) + i * lampSchritt, 0, z)));
  };

  // ---------- Hülle: Boden, Decke, Wände ----------
  const { hx: HX, hz: HZ, decke: DECKE } = RAUM;
  ebene('boden', 2 * HX, 2 * HZ, M(0, 0, 0, -Math.PI / 2));
  ebene('spanten', 2 * HX, 2 * HZ, M(0, DECKE, 0, Math.PI / 2));
  ebene('wand', 2 * HZ, DECKE, M(HX, DECKE / 2, 0, 0, -Math.PI / 2));
  ebene('wand', 2 * HZ, DECKE, M(-HX, DECKE / 2, 0, 0, Math.PI / 2));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, HZ, 0, Math.PI));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, -HZ));
  // Fußleisten
  kasten('spanten', 0.06, 0.15, 2 * HZ, M(HX - 0.03, 0.075, 0)); kasten('spanten', 0.06, 0.15, 2 * HZ, M(-HX + 0.03, 0.075, 0));
  kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, HZ - 0.03)); kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, -HZ + 0.03));

  // Spanten: Wandstützen, Deckenträger, Eckbleche (WARUM: Rippen alle 2,8 m geben Maßstab und gliedern die Wand)
  for (const z of RAUM.spanten) {
    for (const s of [1, -1]) {
      kasten('spanten', 0.3, DECKE, 0.3, M(s * (HX - 0.15), DECKE / 2, z));
      kasten('spanten', 0.55, 0.08, 0.26, M(s * 7.5, DECKE - 0.52, z, 0, 0, s * -Math.PI / 4));
      kasten('rahmen', 0.32, 0.05, 0.32, M(s * (HX - 0.15), 0.025, z)); // Fußplatte
    }
    kasten('spanten', 2 * HX, 0.35, 0.3, M(0, DECKE - 0.175, z));
  }
  // Senkrechte Steifen an Bug- und Heckschott
  for (const zs of [1, -1]) for (const x of [-5.2, -3.0, 3.0, 5.2]) kasten('spanten', 0.18, DECKE, 0.18, M(x, DECKE / 2, zs * (HZ - 0.09)));

  // ---------- Rohre und Kabel unter der Decke (nur außerhalb |x| < 2,4: dort hängt der Übersichtsschirm) ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ROHRE = [{ x: 5.0, y: 3.05, r: 0.13, isoliert: true }, { x: 2.75, y: 3.12, r: 0.08 }, { x: 3.15, y: 3.16, r: 0.055 }];
  for (const s of [1, -1]) {
    for (const p of ROHRE) {
      rohr('rohre', p.r, V(s * p.x, p.y, -HZ), V(s * p.x, p.y, HZ), 16);
      for (const z of [-2.8, 0, 2.8]) rohr('rahmen', p.r + 0.025, V(s * p.x, p.y, z - 0.035), V(s * p.x, p.y, z + 0.035), 16); // Flansche
      if (p.isoliert) for (let z = -5.5; z <= 5.5; z += 1) rohr('kabel', p.r + 0.008, V(s * p.x, p.y, z - 0.015), V(s * p.x, p.y, z + 0.015), 16);
      for (const z of RAUM.spanten) { const h = DECKE - 0.35 - (p.y + p.r); kasten('spanten', 0.04, h, 0.06, M(s * p.x, p.y + p.r + h / 2, z)); }
    }
    // Kabelpritsche mit Bündel
    kasten('spanten', 0.42, 0.03, 2 * HZ, M(s * 4.0, 3.0, 0));
    for (let k = 0; k < 7; k++) rohr('kabel', 0.022 + (k % 3) * 0.004, V(s * (3.83 + k * 0.055), 3.04 + (k % 2) * 0.03, -HZ), V(s * (3.83 + k * 0.055), 3.04 + (k % 2) * 0.03, HZ), 8);
    for (const z of RAUM.spanten) for (const dx of [-0.2, 0.2]) rohr('spanten', 0.01, V(s * 4.0 + dx, 3.0, z), V(s * 4.0 + dx, DECKE - 0.35, z), 6);
    // Steigleitung in der Bug-Ecke (hinter dem Eckpult)
    rohr('rohre', 0.08, V(s * 7.55, 0, 5.55), V(s * 7.55, DECKE, 5.55), 12);
    rohr('rahmen', 0.105, V(s * 7.55, 1.2, 5.55), V(s * 7.55, 1.27, 5.55), 12);
  }

  // ---------- Leuchtbänder (Alarmfarbe) oben und am Boden ----------
  const bandY = [2.95, 0.2];
  for (const y of bandY) {
    kasten('band', 0.02, 0.045, 2 * HZ, M(HX - 0.012, y, 0)); kasten('band', 0.02, 0.045, 2 * HZ, M(-HX + 0.012, y, 0));
    kasten('band', 2 * HX, 0.045, 0.02, M(0, y, HZ - 0.012));
    if (y > 1) kasten('band', 2 * HX, 0.045, 0.02, M(0, y, -HZ + 0.012));
    else for (const s of [1, -1]) kasten('band', HX - 0.85, 0.045, 0.02, M(s * (0.85 + (HX - 0.85) / 2), y, -HZ + 0.012));
  }

  // ---------- Deckenleuchten ----------
  const leuchte = (x, z, laenge, quer = false) => {
    const w = quer ? laenge : 0.3, d = quer ? 0.3 : laenge;
    kasten('spanten', w + 0.08, 0.08, d + 0.08, M(x, DECKE - 0.04, z));
    ebene('lampe', w, d, M(x, DECKE - 0.081, z, Math.PI / 2));
  };
  leuchte(0, 4.9, 0.8); leuchte(5.6, -2.8, 1.0); leuchte(-5.6, -2.8, 1.0); leuchte(2.2, -4.9, 0.8); leuchte(-2.2, -4.9, 0.8);
  // runde Leuchte über dem Tisch
  dazu('spanten', new THREE.CylinderGeometry(0.42, 0.42, 0.1, 32), M(0, DECKE - 0.05, 0));
  dazu('lampe', new THREE.CircleGeometry(0.34, 32), M(0, DECKE - 0.101, 0, Math.PI / 2));

  // ---------- Pulte ----------
  const hindernisse = [];
  const aabb = (basis, x0, x1, z0, z1) => {
    const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      const p = new THREE.Vector3(x, 0, z).applyMatrix4(basis);
      b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x); b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z);
    }
    for (const k of Object.keys(b)) b[k] = Math.round(b[k] * 1000) / 1000;
    return b;
  };
  const schirmMat = (farbe) => new THREE.MeshBasicMaterial({ map: farbe === 'bernstein' ? T.schirmBernstein : T.schirmGruen, color: 0xffffff });
  /** Matrix für eine Fläche im Schirmfeld des Pults (Mitte x, Höhe y, Abstand vor dem Feld). */
  const feldM = (basis, x, y, vor) => {
    const d = 0.40 + (y - 0.95) * Math.tan(FELD_B);
    return mal(basis, M(x, y + Math.sin(FELD_B) * vor, -d + Math.cos(FELD_B) * vor, -FELD_B));
  };
  /**
   * Pult an der Vorderkanten-Mitte von basis (lokal: +z = Bedienseite, x = Breite).
   * schirm: 'gruen'|'bernstein'|null (Hauptschirm 0,9 × 0,5 m) · deko: Viertel-Nummern links/rechts daneben.
   */
  const pult = (basis, breite, { schirm = null, deko = [0, 2] } = {}) => {
    profilKoerper('pult', PULT_PROFIL, breite, basis);
    kasten('rahmen', breite + 0.02, 0.03, PULT_T - 0.53, mal(basis, M(0, 1.715, -(0.54 + PULT_T) / 2 - 0.005))); // Haubenkante
    kasten('kabel', breite - 0.1, 0.1, 0.02, mal(basis, M(0, 0.05, -0.05)));                            // Fußnische dunkel
    // Pultplatte mit Schalttafel und Schaltern
    const plM = mal(basis, M(0, 0.865 + Math.cos(PLATTE_A) * 0.004, -0.215 + Math.sin(PLATTE_A) * 0.004, PLATTE_A));
    ebene('tafel', breite - 0.12, 0.36, mal(plM, M(0, 0, 0, -Math.PI / 2)), { kachel: KACHEL.tafel });
    bestuecke(plM, breite);
    // Schirmfeld
    let mesh = null, mitte = null;
    const HB = 0.9, HH = 0.5;
    if (schirm) {
      kasten('rahmen', HB + 0.07, HH + 0.07, 0.03, feldM(basis, 0, 1.28, 0.012));
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(HB, HH), schirmMat(schirm));
      feldM(basis, 0, 1.28, 0.029).decompose(mesh.position, mesh.quaternion, mesh.scale);
      mitte = mesh.position.clone();
    }
    const dx = schirm ? HB / 2 + 0.08 + 0.2 : 0.36, db = schirm ? 0.34 : 0.5, dh = schirm ? 0.26 : 0.36;
    deko.forEach((v, i) => {
      const x = (i === 0 ? -1 : 1) * dx;
      kasten('rahmen', db + 0.05, dh + 0.05, 0.03, feldM(basis, x, 1.3, 0.012));
      ebene('deko', db, dh, feldM(basis, x, 1.3, 0.029), { viertel: v });
    });
    // Lampenreihe unter den Schirmen
    const nl = Math.floor((breite - 0.3) / 0.1);
    for (let i = 0; i <= nl; i++) lampe(mal(feldM(basis, -(nl * 0.1) / 2 + i * 0.1, 0.99, 0.004), M(0, 0, 0, Math.PI / 2)));
    hindernisse.push(aabb(basis, -breite / 2, breite / 2, -PULT_T, 0));
    const stand = new THREE.Vector3(0, RAUM.auge, 0.6).applyMatrix4(basis);
    return { mesh, mitte, stand };
  };

  // Navigator am Bug-Schott (Bedienseite −Z), Waffen & Sensorik Backbord (+X), Crew & Mechanik Steuerbord (−X)
  const navB = M(0, 0, HZ - 0.05 - PULT_T, 0, Math.PI);
  const wafB = M(HX - 0.05 - PULT_T, 0, 0, 0, -Math.PI / 2);
  const tecB = M(-HX + 0.05 + PULT_T, 0, 0, 0, Math.PI / 2);
  const nav = pult(navB, 2.8, { schirm: 'gruen', deko: [0, 3] });
  const waf = pult(wafB, 2.3, { schirm: 'bernstein', deko: [2, 0] });
  const tec = pult(tecB, 2.3, { schirm: 'gruen', deko: [3, 1] });
  // Eckpulte am Bug (unbesetzt: Funk / Feuerleitrechner) — Hindernis bis an die Wände (Ecke dahinter unerreichbar)
  for (const s of [1, -1]) {
    const b = M(s * 6.0, 0, 4.6, 0, s * -3 * Math.PI / 4);
    pult(b, 1.6, { deko: s > 0 ? [1, 2] : [0, 3] });
    const h = hindernisse.pop();
    hindernisse.push(s > 0 ? { ...h, maxX: 7.7, maxZ: 5.7 } : { ...h, minX: -7.7, maxZ: 5.7 });
  }

  // Lagebretter über den Seitenpulten und am Bug-Schott
  const brett = (b, h, m, v) => { kasten('rahmen', b + 0.08, h + 0.08, 0.06, mal(m, M(0, 0, -0.03))); ebene('deko', b, h, mal(m, M(0, 0, 0.002)), { viertel: v }); };
  brett(1.2, 0.7, M(HX - 0.06, 2.25, 0, 0, -Math.PI / 2), 3);
  brett(1.2, 0.7, M(-HX + 0.06, 2.25, 0, 0, Math.PI / 2), 1);
  brett(0.6, 0.45, M(-0.75, 2.05, HZ - 0.06, 0, Math.PI), 2);
  brett(0.6, 0.45, M(0.75, 2.05, HZ - 0.06, 0, Math.PI), 0);
  brett(1.6, 0.9, M(HX - 0.06, 1.75, 2.8, 0, -Math.PI / 2), 2);  // Rundsicht-Tafel Backbord vorn
  brett(1.6, 0.9, M(-HX + 0.06, 1.75, 2.8, 0, Math.PI / 2), 1); // Schadenstafel Steuerbord vorn

  // Geräteschränke an den Seitenwänden (Heckhälfte) und Spinde in den Heck-Ecken
  for (const s of [1, -1]) {
    const b = M(s * (HX - 0.05 - 0.75), 0, -2.8, 0, s * -Math.PI / 2); // lokal +z = Raum, Breite entlang Z
    kasten('pult', 2.2, 1.25, 0.75, mal(b, M(0, 0.625, -0.375)));
    kasten('rahmen', 2.24, 0.04, 0.79, mal(b, M(0, 1.27, -0.375)));
    const tM = mal(b, M(0, 0.85, 0.003));
    ebene('tafel', 2.0, 0.5, tM, { kachel: KACHEL.tafel });
    for (let i = 0; i < 18; i++) lampe(mal(tM, M(-0.85 + i * 0.1, 0.18, 0, Math.PI / 2)));
    for (let i = 0; i < 6; i++) kasten('kabel', 0.3, 0.02, 0.01, mal(b, M(-0.8 + i * 0.32, 0.35, 0.005))); // Lüftungsschlitze
    hindernisse.push(aabb(b, -1.1, 1.1, -0.75, 0));
    for (const x of [6.5, 7.3]) {
      const sb = M(s * x, 0, -HZ + 0.05 + 0.55, 0, 0);
      kasten('pult', 0.76, 2.1, 0.55, mal(sb, M(0, 1.05, -0.275)));
      kasten('rahmen', 0.02, 1.9, 0.01, mal(sb, M(0, 1.05, 0.002)));
      kasten('rahmen', 0.03, 0.18, 0.04, mal(sb, M(0.08, 1.1, 0.02)));
      for (let k = 0; k < 4; k++) kasten('kabel', 0.25, 0.015, 0.01, mal(sb, M(-0.2, 1.75 + k * 0.05, 0.005)));
    }
    hindernisse.push({ minX: s > 0 ? 6.1 : -7.7, maxX: s > 0 ? 7.7 : -6.1, minZ: -HZ + 0.05, maxZ: -HZ + 0.6 });
  }

  // ---------- Schott mit Panzertür (Eingang, Heck) ----------
  kasten('pult', 1.3, 2.15, 0.06, M(0, 1.1, -HZ + 0.03));
  for (const s of [1, -1]) kasten('warn', 0.14, 2.3, 0.14, M(s * 0.72, 1.15, -HZ + 0.07));
  kasten('warn', 1.58, 0.14, 0.14, M(0, 2.3, -HZ + 0.07));
  dazu('rahmen', new THREE.TorusGeometry(0.2, 0.022, 8, 32), M(0, 1.2, -HZ + 0.09));
  kasten('rahmen', 0.4, 0.03, 0.03, M(0, 1.2, -HZ + 0.09)); kasten('rahmen', 0.03, 0.4, 0.03, M(0, 1.2, -HZ + 0.09));
  for (const y of [0.45, 1.85]) for (const s of [1, -1]) kasten('rahmen', 0.12, 0.2, 0.05, M(s * 0.6, y, -HZ + 0.08)); // Riegel
  ebene('warn', 1.4, 0.3, M(0, 0.003, -HZ + 0.25, -Math.PI / 2), { kachel: KACHEL.warn });
  kasten('spanten', 0.2, 0.1, 0.1, M(0, 2.55, -HZ + 0.05));
  ebene('band', 0.16, 0.06, M(0, 2.55, -HZ + 0.101)); // Alarmleuchte über der Tür (Alarmfarbe)

  // ---------- Lagetisch ----------
  const TISCH = { platte: 0.965, radius: 1.6, rand: 1.83 };
  dazu('rahmen', new THREE.CylinderGeometry(1.25, 1.3, 0.1, 48), M(0, 0.05, 0));
  dazu('pult', new THREE.CylinderGeometry(1.5, 1.05, 0.76, 48), M(0, 0.48, 0));
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; kasten('spanten', 0.08, 0.6, 0.18, M(Math.sin(a) * 1.28, 0.48, Math.cos(a) * 1.28, 0.55, a)); }
  const randPunkte = [[1.45, 0.84], [1.80, 0.84], [1.83, 0.88], [1.83, 0.95], [1.80, 0.99], [1.60, 1.0], [1.585, 0.975], [1.585, 0.94]].map(([r, y]) => new THREE.Vector2(r, y));
  dazu('rahmen', new THREE.LatheGeometry(randPunkte, 72));
  dazu('glas', new THREE.CircleGeometry(TISCH.radius - 0.005, 72), M(0, TISCH.platte, 0, -Math.PI / 2));
  dazu('band', new THREE.TorusGeometry(TISCH.rand + 0.006, 0.012, 6, 96), M(0, 0.915, 0, Math.PI / 2));
  for (const grad of [30, 150, 210, 330]) {
    const phi = grad * Math.PI / 180, r = 1.7, m = M(Math.cos(phi) * r, 1.003, Math.sin(phi) * r, 0, -phi - Math.PI / 2);
    ebene('tafel', 0.36, 0.14, mal(m, M(0, 0, 0, -Math.PI / 2)), { kachel: KACHEL.tafel });
    for (let i = 0; i < 4; i++) lampe(mal(m, M(-0.12 + i * 0.08, 0, -0.03)));
    for (let i = 0; i < 4; i++) schalterM.push(mal(m, M(-0.12 + i * 0.08, 0, 0.035, i % 2 ? 0.4 : -0.4)));
  }
  // Kapitänspult am Tischrand (Heckseite, Bedienseite −Z)
  const kapB = M(0, 0, -1.86, 0, Math.PI);
  profilKoerper('pult', KAP_PROFIL, 0.8, kapB);
  const kapFlM = (vor) => mal(kapB, M(0, 1.09 + Math.cos(KAP_C) * vor, -0.13 + Math.sin(KAP_C) * vor, KAP_C - Math.PI / 2));
  kasten('rahmen', 0.58, 0.27, 0.02, mal(kapFlM(0.004), M(0, 0, 0)));
  const kapSchirm = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.22), schirmMat('bernstein'));
  kapFlM(0.016).decompose(kapSchirm.position, kapSchirm.quaternion, kapSchirm.scale);
  for (let i = 0; i < 6; i++) lampe(mal(kapB, M(-0.25 + i * 0.1, 1.16, -0.29)));
  // Tisch als Hindernis: drei Kästen ≈ Kreis r 1,84 (WARUM nicht ein Quadrat: man soll dicht um den Tisch laufen
  // können); Heckseite bis zum Kapitänspult (z −1,9)
  const RT = 1.84, RD = Math.round(RT / Math.SQRT2 * 1000) / 1000;
  hindernisse.push({ minX: -RT, maxX: RT, minZ: -0.75, maxZ: 0.75 }, { minX: -0.75, maxX: 0.75, minZ: -1.9, maxZ: RT }, { minX: -RD, maxX: RD, minZ: -RD, maxZ: RD });

  // ---------- Übersichtsschirm über dem Tisch (zum Kapitän geneigt) ----------
  const kapStand = new THREE.Vector3(0, RAUM.auge, -2.35);
  const ueH = new THREE.Object3D();
  ueH.position.set(0, 2.74, 3.0); ueH.lookAt(kapStand); ueH.updateMatrix();
  kasten('rahmen', 3.12, 1.82, 0.14, mal(ueH.matrix, M(0, 0, -0.08)));
  kasten('spanten', 3.0, 0.06, 0.02, mal(ueH.matrix, M(0, -0.93, -0.02)));
  for (const s of [1, -1]) {
    const oben = new THREE.Vector3(s * 1.2, 0.91, -0.1).applyMatrix4(ueH.matrix);
    rohr('spanten', 0.025, oben, V(oben.x, DECKE, oben.z), 8);
  }
  kasten('spanten', 2.8, 0.06, 0.18, M(0, DECKE - 0.03, 3.0));
  const uebersicht = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.7), schirmMat('gruen'));
  ueH.matrix.clone().multiply(M(0, 0, 0.002)).decompose(uebersicht.position, uebersicht.quaternion, uebersicht.scale);
  uebersicht.name = 'uebersicht';

  // ---------- Netze bauen ----------
  const netze = {};
  for (const [art, liste] of Object.entries(teile)) {
    const g = mergeGeometries(liste, false);
    for (const x of liste) x.dispose();
    g.computeBoundingSphere();
    const n = new THREE.Mesh(g, MAT[art]); n.name = 'raum:' + art; n.matrixAutoUpdate = false;
    szene.add(n); netze[art] = n;
  }
  const schalterGeo = new THREE.BoxGeometry(0.011, 0.034, 0.011).translate(0, 0.017, 0);
  const schalter = new THREE.InstancedMesh(schalterGeo, std({ color: 0xb8b8b0, roughness: 0.35, metalness: 0.85 }), schalterM.length);
  schalterM.forEach((m, i) => schalter.setMatrixAt(i, m));
  const lampenGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10).translate(0, 0.004, 0);
  const lampen = new THREE.InstancedMesh(lampenGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), lampenM.length);
  lampenM.forEach((m, i) => { lampen.setMatrixAt(i, m); lampen.setColorAt(i, new THREE.Color(lampenF[i * 3], lampenF[i * 3 + 1], lampenF[i * 3 + 2])); });
  for (const im of [schalter, lampen]) { im.name = 'raum:' + (im === lampen ? 'lampen' : 'schalter'); im.matrixAutoUpdate = false; im.computeBoundingSphere(); szene.add(im); }
  const blinkIdx = Int16Array.from(lampenBlink.flatMap((b, i) => (b ? [i] : [])));

  const schirme = { navigator: nav.mesh, waffen: waf.mesh, technik: tec.mesh, kapitaen: kapSchirm };
  for (const [k, s] of Object.entries(schirme)) { s.name = 'schirm:' + k; szene.add(s); }
  szene.add(uebersicht);

  // ---------- Licht (feste Anzahl) ----------
  const himmel = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
  const tischLicht = new THREE.PointLight(0xffffff, 10, 0, 2); tischLicht.position.set(0, DECKE - 0.35, 0);
  const raumLichter = [[0, DECKE - 0.4, 4.9], [5.6, DECKE - 0.4, -2.8], [-5.6, DECKE - 0.4, -2.8]].map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffffff, 16, 0, 2); l.position.set(x, y, z); return l;
  });
  const lichter = [himmel, tischLicht, ...raumLichter];
  for (const l of lichter) { l.castShadow = false; szene.add(l); }

  // Schwache Umgebung für Glanz auf Metall (nur mit Renderer; in node entfällt sie)
  let umgebung = null;
  if (renderer) {
    const pm = new THREE.PMREMGenerator(renderer), raum = new RoomEnvironment();
    umgebung = pm.fromScene(raum, 0.04).texture; raum.dispose(); pm.dispose();
    szene.environment = umgebung; szene.environmentIntensity = 0.12;
  }

  // ---------- Alarm ----------
  // Zustand als feste Zahlenfelder: aktuell → Ziel (gleitend), Puls obendrauf. Keine Objekte in aktualisiere().
  const FELDER = ['band', 'lampe', 'licht', 'himmel', 'boden'];
  const akt = {}, ziel = {};
  for (const f of FELDER) { akt[f] = new Float32Array(3); ziel[f] = new Float32Array(3); }
  const STAERKEN = ['bandI', 'lampeI', 'tischI', 'raumI', 'himmelI', 'puls'];
  const aktS = { bandI: 0, lampeI: 0, tischI: 0, raumI: 0, himmelI: 0, puls: 0 }, zielS = { ...aktS };
  const alarm = { stufe: 'gruen' };
  const setzeAlarm = (stufe) => {
    const name = typeof stufe === 'number' ? ALARMSTUFEN[stufe] : stufe;
    const a = ALARM[name]; if (!a) return false;
    alarm.stufe = name;
    for (const f of FELDER) ziel[f].set(a[f]);
    for (const k of Object.keys(zielS)) zielS[k] = a[k];
    return true;
  };
  const hdr = (v) => Math.min(v, 30);
  let blinkSchritt = -1;
  const lampenFarben = lampen.instanceColor.array;
  const aktualisiere = (zeit = 0, dt = 0) => {
    const k = dt > 0 ? 1 - Math.exp(-dt / UEBERGANG_S) : 1;
    for (let j = 0; j < FELDER.length; j++) { const a = akt[FELDER[j]], z = ziel[FELDER[j]]; for (let i = 0; i < 3; i++) a[i] += (z[i] - a[i]) * k; }
    for (let j = 0; j < STAERKEN.length; j++) { const key = STAERKEN[j]; aktS[key] += (zielS[key] - aktS[key]) * k; }
    const welle = 0.5 + 0.5 * Math.sin(zeit * 2 * Math.PI / PULS_S);
    const puls = 1 - aktS.puls + aktS.puls * welle * 1.6;            // Rot: 0,55 … 1,27 × Grundwert
    const lichtPuls = 1 - aktS.puls * 0.35 + aktS.puls * 0.35 * welle;
    const b = aktS.bandI * puls, l = aktS.lampeI;
    MAT.band.color.setRGB(hdr(akt.band[0] * b), hdr(akt.band[1] * b), hdr(akt.band[2] * b));
    MAT.lampe.color.setRGB(hdr(akt.lampe[0] * l), hdr(akt.lampe[1] * l), hdr(akt.lampe[2] * l));
    tischLicht.color.setRGB(akt.licht[0], akt.licht[1], akt.licht[2]); tischLicht.intensity = hdr(aktS.tischI);
    for (let j = 0; j < raumLichter.length; j++) { const r = raumLichter[j]; r.color.setRGB(akt.licht[0], akt.licht[1], akt.licht[2]); r.intensity = hdr(aktS.raumI * lichtPuls); }
    himmel.color.setRGB(akt.himmel[0], akt.himmel[1], akt.himmel[2]); himmel.groundColor.setRGB(akt.boden[0], akt.boden[1], akt.boden[2]);
    himmel.intensity = hdr(aktS.himmelI);
    // Blinklampen (~22 %): 3 Schritte je Sekunde, An/Aus aus einer festen Streufunktion
    const schritt = Math.floor(zeit * 3);
    if (schritt !== blinkSchritt) {
      blinkSchritt = schritt;
      for (let j = 0; j < blinkIdx.length; j++) {
        const i = blinkIdx[j];
        let h = Math.imul(i * 374761393 + schritt * 668265263, 1274126177); h ^= h >>> 15;
        const an = ((h >>> 0) % 100) < 60 ? 1 : 0.06;
        lampenFarben[i * 3] = lampenF[i * 3] * an; lampenFarben[i * 3 + 1] = lampenF[i * 3 + 1] * an; lampenFarben[i * 3 + 2] = lampenF[i * 3 + 2] * an;
      }
      lampen.instanceColor.needsUpdate = true;
    }
  };
  setzeAlarm('gruen'); aktualisiere(0, 0);

  // ---------- Schnittstelle ----------
  const lagetischMitte = new THREE.Vector3(0, TISCH.platte + 0.35, 0);
  const posten = {
    navigator: { stand: nav.stand, blick: nav.mitte, schirm: nav.mesh },
    waffen: { stand: waf.stand, blick: waf.mitte, schirm: waf.mesh },
    technik: { stand: tec.stand, blick: tec.mitte, schirm: tec.mesh },
    // WARUM Blick auf die Plattenmitte (17° nach unten): Holo und Übersichtsschirm (≈ 10° nach oben) liegen beide im Bild
    kapitaen: { stand: kapStand, blick: new THREE.Vector3(0, TISCH.platte, 0), schirm: kapSchirm },
  };
  const entsorge = () => {
    szene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of [...Object.values(MAT), schalter.material, lampen.material, ...Object.values(schirme).map((s) => s.material), uebersicht.material]) m.dispose();
    for (const t of Object.values(T)) t.dispose();
    umgebung?.dispose();
  };

  return {
    szene, posten, uebersicht,
    lagetisch: { mitte: lagetischMitte, radius: TISCH.radius, hoehe: 0.6, platte: TISCH.platte },
    begehbar: { grenze: { minX: -HX + 0.3, maxX: HX - 0.3, minZ: -HZ + 0.3, maxZ: HZ - 0.3 }, hindernisse },
    eingang: { pos: new THREE.Vector3(0, RAUM.auge, -HZ + 0.8), blick: new THREE.Vector3(0, 1.3, 0) },
    setzeAlarm, aktualisiere, lichter, alarm, netze, entsorge,
  };
}
