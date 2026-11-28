// ZWECK: Begehbare Gefechtszentrale (Brücke, R24, umgebaut R25 vom Setbauer) als eigene Szene: gepanzerter Raum im
//        Rumpf ohne Fenster, Spanten, Rohre und Kabel unter der hohen Decke, Riffelblechboden, runder Lagetisch, drei
//        Kampfstationen als Hufeisen dicht um die Bugseite des Tisches, Kapitänsplatz auf der Heckseite, großer
//        Übersichtsschirm (4,6 × 2,59 m) über dem Navigator, Leuchtbänder in der Alarmfarbe, Licht-Störung bei Treffern.
// LIEFERT: erstelleBruecke({ renderer, zufall? }) → { szene, posten: { navigator, waffen, technik, kapitaen } je
//          { stand, blick, schirm, huelle (Box3 Welt), schirmfeld: { mitte, normal, breite, hoehe } } + waffen.lage,
//          technik.lage (R27), uebersicht, lagetisch: { mitte, radius, hoehe, platte }, begehbar: { grenze,
//          hindernisse }, eingang: { pos, blick }, kapitaenRing: { mitte, radius, winkelMin, winkelMax, punkt() },
//          verdecker: [Box3] (R27), funken: [{ pos, normal }], rauch: [{ pos, normal }], setzeAlarm(stufe),
//          stoerung(staerke), flackern(staerke, dauer, gruppe?), stromausfall(dauer), schirmHell (Getter 0..1),
//          stromAus (Getter), gruppen (Namen), aktualisiere(zeit, dt), lichter, alarm (lesbar), kleinteile (Zahl),
//          netze, entsorge() }
//          · RAUM (Maße) · TISCH · RING · ALARM (Farben/Stärken je Stufe) · ALARMSTUFEN · STOER (Flackern) · GRUPPEN ·
//          AMBIENTE (Stromausfall/Notlicht/Anlauf)
// REGEL: Raum-Achsen wie Schiff lokal: +Z = Bug, +X = Backbord, +Y oben, Boden y = 0, Augenhöhe 1,7 m.
//        Lichtanzahl und -typen fest (1 Halbkugel + 4 Punktlichter, ohne Schatten) — Alarm, Störung, Flackern und
//        Stromausfall ändern nur Farben/Stärken. Je Material EIN Netz (mergeGeometries), Lampen als InstancedMesh →
//        wenige Draw-Calls. aktualisiere()/stoerung()/flackern()/stromausfall() legen keine Objekte an. Kein DOM
//        (Texturen = DataTexture) → in node baubar. Math.random nur hier in der Grafik (zufall injizierbar für Tests).
//        Schirme (posten[*].schirm, posten.waffen/technik.lage, uebersicht): PlaneGeometry mit UV 0..1, Bildseite zum
//        Bediener, v = 1 oben; MeshBasicMaterial mit Platzhalter-Karte und Farbe Weiß (1,0 — unter der Bloom-Schwelle)
//        → `.material.map = CanvasTexture` reicht. Platzhalter-Karten sind geteilt: nicht entsorgen.
//        Schirm-Dimmen (Stromausfall): die Farbe, die beim Beginn des Dimmens auf dem Material steht, gilt als Grundwert
//        (auch ein von außen gesetztes 1,15) und wird danach genau wiederhergestellt — Farbe NICHT während eines
//        Stromausfalls von außen ändern.
// WARUM Leuchtgruppen (R27, Nutzer: „nicht immer alle Effekte gleichzeitig“): 5 Gruppen (3 Hängeleuchten mit je
//        ihrem Punktlicht, Tischleuchte mit Tischlicht, Lichtbänder) — Flackern trifft eine Gruppe, eine Störung eine
//        Teilmenge; das Halbkugel-Licht folgt dem Mittel und wird beim Stromausfall zum roten Notlicht umgefärbt.
//        Ring-Winkel: um +Y, 0 = Heckseite (−Z); Punkt = mitte + radius·(−sin w, 0, −cos w) → +90° = Steuerbord (−X).
// WARUM Hufeisen statt Wandpulte (Nutzer R25: „viel näher beim Kapitän“): die Pultfronten stehen 1,35 m vor der
//        Tischkante; der Kapitän sieht vom Tisch aus alle drei Stationen und geht mit A/D auf dem Ring zu jeder hin.
// WARUM Decke 4,8 m: ein 2,6 m hoher Schirm mit Unterkante über Kopfhöhe (2,0 m) braucht Höhe; Rohre/Pritschen
//        hängen trotzdem tief (3,7–4,1 m) an den Seiten, damit der Raum gedrungen und industriell bleibt.
// WARUM Leuchtteile ≤ ~1,5 (linear): der Renderer blüht ab Schwelle 1,1 auf — Lampen und Bänder sollen einen Hauch
//        Schein haben, Schirme (Farbe 1,0) gar keinen, sonst wird Schrift unlesbar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { brueckenTexturen, KACHEL } from './texturen.js';

export const RAUM = { hx: 6, hz: 5, decke: 4.8, auge: 1.7, spanten: [-3.7, -1.25, 1.2, 3.65], traeger: [-3.7, -1.25, 1.2] };
/** Lagetisch: Mitte bei z (Raum), Platte (Glas) auf Höhe platte, Holo-Radius radius, Außenrand rand. */
export const TISCH = { z: 0.55, platte: 0.965, radius: 1.6, rand: 1.83, hindernis: 1.86 };
/** Hufeisen: Pultfront in diesem Abstand vor dem Tischrand, Seitenstationen bei ±seite (Grad, 0 = Heck). */
const HUFEISEN = { abstand: 1.35, seite: 112, breite: 2.2 };
/** Gehbogen des Kapitäns um den Tisch (Augpunkt-Abstand zur Tischmitte; Grenzen in Grad). */
export const RING = { radius: 2.35, winkel: 160 };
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

/** Kampfstation, Seitenprofil (d = Tiefe ab Vorderkante, y): Fußnische, gepanzerte Front mit Fase, Bedienplatte 21°,
 *  Schirmfeld 14° zurückgeneigt, Haube mit Überstand. Tiefe 1,0 m, Höhe 1,79 m (unter der Sichtlinie zum großen Schirm). */
const KAMPF_PROFIL = [[0.10, 0], [0.10, 0.12], [0, 0.16], [0, 0.80], [0.04, 0.84], [0.44, 0.99], [0.46, 0.99], [0.64, 1.70], [0.58, 1.74], [0.62, 1.79], [1.0, 1.79], [1.0, 0]];
/** Seitenwange (Panzerblech, 7 cm): steht etwas vor und über das Pult — rahmt den Schirm, wirkt wuchtig. */
const WANGE_PROFIL = [[-0.02, 0], [-0.02, 0.86], [0.40, 1.03], [0.56, 1.86], [1.02, 1.86], [1.02, 0]];
const PULT_T = 1.0;
const PLATTE_A = Math.atan2(0.15, 0.40);       // Neigung Bedienplatte
const FELD_B = Math.atan2(0.18, 0.71);         // Rückneigung Schirmfeld (14°)
/** Kapitänspult am Tischrand: kleiner Keil. */
const KAP_PROFIL = [[0, 0.86], [0, 1.02], [0.26, 1.16], [0.32, 1.16], [0.32, 0.86]];
const KAP_C = Math.atan2(0.14, 0.26);

/** Feste Streufunktion 0..1 (Flackern ohne Math.random, gleich bei gleicher Zeit). */
function streu(n) {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function erstelleBruecke({ renderer, zufall = Math.random } = {}) {
  const rnd = zufall;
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
    pult: std({ map: T.wand, bumpMap: T.wandRelief, bumpScale: 0.5, color: 0x7c8278, roughness: 0.72, metalness: 0.4 }),
    bedien: std({ map: T.bedien, color: 0xffffff, roughness: 0.7, metalness: 0.35 }),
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
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inM = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);

  // ---------- Kleinteile: Lampen (InstancedMesh) und Bedienelemente (gezählt) ----------
  let kleinteile = 0;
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
    kleinteile++;
  };
  const hebel = (m, griff = 'griffGelb', stellung = 0) => {
    kasten('kabel', 0.045, 0.012, 0.3, mal(m, M(0, 0.004, 0)));                 // Schlitz
    for (const s of [1, -1]) kasten('rahmen', 0.012, 0.07, 0.3, mal(m, M(s * 0.04, 0.035, 0))); // Kulisse
    const kopf = inM(m, 0, 0.25, -0.05 + stellung * 0.1);
    rohr('metall', 0.013, inM(m, 0, 0.02, 0.0), kopf, 10);
    rohr(griff, 0.028, kopf.clone().add(inM(m, -0.075, 0, 0).sub(inM(m, 0, 0, 0))), kopf.clone().add(inM(m, 0.075, 0, 0).sub(inM(m, 0, 0, 0))), 12);
    kleinteile++;
  };
  const drehknopf = (m) => {
    zylinder('rahmen', 0.05, 0.012, mal(m, M(0, 0.006, 0)), 20);
    zylinder('kabel', 0.034, 0.05, mal(m, M(0, 0.037, 0)), 16);
    kasten('griffGelb', 0.008, 0.012, 0.03, mal(m, M(0, 0.064, -0.014)));
    kleinteile++;
  };
  const feuerschalter = (m) => {
    kasten('warn', 0.17, 0.014, 0.17, mal(m, M(0, 0.007, 0)));
    kasten('rahmen', 0.1, 0.025, 0.1, mal(m, M(0, 0.026, 0)));
    zylinder('griffRot', 0.034, 0.03, mal(m, M(0, 0.05, 0)), 16);
    // Klappe offen (70°), Scharnier hinten
    kasten('griffRot', 0.12, 0.006, 0.12, mal(m, M(0, 0.04 + 0.06 * 0.94, -0.055 - 0.06 * 0.34, -110 * Math.PI / 180)));
    kleinteile++;
  };
  const schluessel = (m) => {
    zylinder('rahmen', 0.05, 0.012, mal(m, M(0, 0.006, 0)), 20);
    zylinder('metall', 0.022, 0.03, mal(m, M(0, 0.027, 0)), 14);
    kasten('metall', 0.01, 0.05, 0.026, mal(m, M(0, 0.065, 0, 0, 0.6)));
    kasten('griffGelb', 0.045, 0.034, 0.01, mal(m, M(0, 0.1, 0, 0, 0.6)));
    kleinteile++;
  };
  const zielkugel = (m) => {
    zylinder('rahmen', 0.085, 0.02, mal(m, M(0, 0.01, 0)), 24);
    dazu('kabel', new THREE.SphereGeometry(0.06, 16, 10), mal(m, M(0, 0.022, 0)));
    kleinteile++;
  };
  const pilz = (m) => {
    zylinder('griffGelb', 0.055, 0.02, mal(m, M(0, 0.01, 0)), 20);
    zylinder('kabel', 0.02, 0.04, mal(m, M(0, 0.04, 0)), 10);
    zylinder('griffRot', 0.045, 0.035, mal(m, M(0, 0.075, 0)), 20);
    kleinteile++;
  };

  // ---------- Hülle: Boden, Decke, Wände ----------
  const { hx: HX, hz: HZ, decke: DECKE } = RAUM;
  ebene('boden', 2 * HX, 2 * HZ, M(0, 0, 0, -Math.PI / 2));
  ebene('spanten', 2 * HX, 2 * HZ, M(0, DECKE, 0, Math.PI / 2));
  ebene('wand', 2 * HZ, DECKE, M(HX, DECKE / 2, 0, 0, -Math.PI / 2));
  ebene('wand', 2 * HZ, DECKE, M(-HX, DECKE / 2, 0, 0, Math.PI / 2));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, HZ, 0, Math.PI));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, -HZ));
  kasten('spanten', 0.06, 0.15, 2 * HZ, M(HX - 0.03, 0.075, 0)); kasten('spanten', 0.06, 0.15, 2 * HZ, M(-HX + 0.03, 0.075, 0));
  kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, HZ - 0.03)); kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, -HZ + 0.03));
  // Wandgurt auf 3,3 m: teilt die hohe Wand (WARUM: oberhalb wirkt sie sonst leer und der Raum zu hoch)
  for (const s of [1, -1]) kasten('spanten', 0.12, 0.22, 2 * HZ, M(s * (HX - 0.06), 3.3, 0));
  kasten('spanten', 2 * HX, 0.22, 0.12, M(0, 3.3, -HZ + 0.06));

  // Spanten: Wandstützen + Eckbleche; Deckenträger nur über Heck und Mitte (WARUM: über dem Bug kreuzte ein Träger
  // die Sichtlinie zur Oberkante des großen Schirms)
  for (const z of RAUM.spanten) for (const s of [1, -1]) {
    kasten('spanten', 0.3, DECKE, 0.3, M(s * (HX - 0.15), DECKE / 2, z));
    kasten('rahmen', 0.32, 0.05, 0.32, M(s * (HX - 0.15), 0.025, z));
  }
  for (const z of RAUM.traeger) {
    kasten('spanten', 2 * HX, 0.35, 0.3, M(0, DECKE - 0.175, z));
    for (const s of [1, -1]) kasten('spanten', 0.7, 0.08, 0.26, M(s * (HX - 0.5), DECKE - 0.62, z, 0, 0, s * -Math.PI / 4));
  }
  // Senkrechte Steifen an Bug- und Heckschott (Bug: außerhalb des großen Schirms)
  for (const x of [-5.0, -3.1, 3.1, 5.0]) kasten('spanten', 0.18, DECKE, 0.18, M(x, DECKE / 2, HZ - 0.09));
  for (const x of [-4.4, -2.2, 2.2, 4.4]) kasten('spanten', 0.18, DECKE, 0.18, M(x, DECKE / 2, -HZ + 0.09));

  // ---------- Rohre und Kabel an den Seiten unter der Decke (|x| ≥ 4,1: außerhalb aller Sichtlinien zum Schirm) ----------
  const ROHRE = [{ x: 5.0, y: 3.95, r: 0.13, isoliert: true }, { x: 5.45, y: 4.05, r: 0.08 }, { x: 4.7, y: 4.1, r: 0.055 }];
  const FLANSCH_Z = [-3.0, -0.3, 2.4];
  const funken = [], rauch = [];
  for (const s of [1, -1]) {
    for (const p of ROHRE) {
      rohr('rohre', p.r, V(s * p.x, p.y, -HZ), V(s * p.x, p.y, HZ), 16);
      for (const z of FLANSCH_Z) rohr('rahmen', p.r + 0.025, V(s * p.x, p.y, z - 0.035), V(s * p.x, p.y, z + 0.035), 16);
      if (p.isoliert) for (let z = -4.5; z <= 4.5; z += 1) rohr('kabel', p.r + 0.008, V(s * p.x, p.y, z - 0.015), V(s * p.x, p.y, z + 0.015), 16);
      for (const z of RAUM.spanten) { const h = DECKE - (p.y + p.r); kasten('spanten', 0.04, h, 0.06, M(s * p.x, p.y + p.r + h / 2, z)); }
    }
    // Funken: Unterseite des Hauptrohrs (zwischen Flanschen), Rauch: an den Flanschen (Undichtigkeit)
    for (const z of [-2.0, 1.4]) funken.push({ pos: V(s * 5.0, 3.95 - 0.13, z), normal: V(0, -1, 0) });
    rauch.push({ pos: V(s * 5.0, 3.95 - 0.155, -0.3), normal: V(0, -1, 0) });
    // Kabelpritsche mit Bündel
    kasten('spanten', 0.42, 0.03, 2 * HZ, M(s * 4.3, 3.75, 0));
    for (let k = 0; k < 7; k++) rohr('kabel', 0.022 + (k % 3) * 0.004, V(s * (4.13 + k * 0.055), 3.79 + (k % 2) * 0.03, -HZ), V(s * (4.13 + k * 0.055), 3.79 + (k % 2) * 0.03, HZ), 8);
    for (const z of RAUM.spanten) for (const dx of [-0.2, 0.2]) rohr('spanten', 0.01, V(s * 4.3 + dx, 3.75, z), V(s * 4.3 + dx, DECKE, z), 6);
    funken.push({ pos: V(s * 4.3, 3.735, -0.6), normal: V(0, -1, 0) });
    // Steigleitung in der Bug-Ecke
    rohr('rohre', 0.08, V(s * 5.55, 0, 4.55), V(s * 5.55, DECKE, 4.55), 12);
    rohr('rahmen', 0.105, V(s * 5.55, 1.2, 4.55), V(s * 5.55, 1.27, 4.55), 12);
    // Verteilerkasten an der Seitenwand (Funken: Kurzschluss an der Klappe)
    kasten('pult', 0.16, 0.6, 0.45, M(s * (HX - 0.08), 2.25, -0.2));
    kasten('warn', 0.01, 0.08, 0.45, M(s * (HX - 0.165), 2.5, -0.2));
    kasten('rahmen', 0.02, 0.1, 0.04, M(s * (HX - 0.17), 2.2, -0.05));
    funken.push({ pos: V(s * (HX - 0.16), 2.3, -0.3), normal: V(-s, 0, 0) });
    rohr('kabel', 0.03, V(s * (HX - 0.08), 2.55, -0.2), V(s * (HX - 0.08), 3.3, -0.2), 8);
  }
  // Querleitung über dem Heckschott mit Flansch, Lüftungsgitter oben am Heckschott (Rauch)
  rohr('rohre', 0.09, V(-HX, 3.7, -HZ + 0.25), V(HX, 3.7, -HZ + 0.25), 14);
  rohr('rahmen', 0.115, V(-1.6, 3.7, -HZ + 0.25), V(-1.53, 3.7, -HZ + 0.25), 14);
  rauch.push({ pos: V(-1.565, 3.7 - 0.115, -HZ + 0.25), normal: V(0, -1, 0) });
  for (const x of [-3.3, 3.3]) {
    kasten('rahmen', 0.9, 0.5, 0.06, M(x, 4.0, -HZ + 0.03));
    for (let k = 0; k < 6; k++) kasten('kabel', 0.82, 0.03, 0.02, M(x, 3.82 + k * 0.07, -HZ + 0.07, -0.5));
    rauch.push({ pos: V(x, 4.0, -HZ + 0.06), normal: V(0, 0, 1) });
  }

  // ---------- Leuchtbänder (Alarmfarbe) oben und am Boden ----------
  for (const y of [3.1, 0.2]) {
    kasten('band', 0.02, 0.045, 2 * HZ, M(HX - 0.012, y, 0)); kasten('band', 0.02, 0.045, 2 * HZ, M(-HX + 0.012, y, 0));
    kasten('band', 2 * HX, 0.045, 0.02, M(0, y, HZ - 0.012));
    if (y > 1) kasten('band', 2 * HX, 0.045, 0.02, M(0, y, -HZ + 0.012));
    else for (const s of [1, -1]) kasten('band', HX - 0.85, 0.045, 0.02, M(s * (0.85 + (HX - 0.85) / 2), y, -HZ + 0.012));
  }

  // ---------- Hängeleuchten (Gehäuse + Leuchtfläche nach unten) ----------
  const LEUCHTE_Y = 3.78;
  const leuchte = (gruppe, x, z, laenge, quer = false) => {
    const w = quer ? laenge : 0.3, d = quer ? 0.3 : laenge;
    kasten('spanten', w + 0.08, 0.1, d + 0.08, M(x, LEUCHTE_Y + 0.05, z));
    ebene('lampe' + gruppe, w, d, M(x, LEUCHTE_Y - 0.001, z, Math.PI / 2));
    for (const s of [1, -1]) rohr('spanten', 0.012, V(x + (quer ? s * w / 3 : 0), LEUCHTE_Y + 0.1, z + (quer ? 0 : s * d / 3)), V(x + (quer ? s * w / 3 : 0), DECKE, z + (quer ? 0 : s * d / 3)), 6);
  };
  // Reihenfolge = Gruppe 0 (Backbord +X), 1 (Steuerbord −X), 2 (Heck) — und = Reihenfolge der Punktlichter
  const LICHT_PLATZ = [[2.7, 2.3], [-2.7, 2.3], [0, -3.4]];
  leuchte(0, 2.7, 2.3, 1.0); leuchte(1, -2.7, 2.3, 1.0); leuchte(2, 0, -3.4, 1.0, true);
  // runde Leuchte über dem Tisch an einer Stange (Gruppe 3)
  const TZ = TISCH.z;
  zylinder('spanten', 0.45, 0.12, M(0, 3.84, TZ), 32);
  dazu('lampe3', new THREE.CircleGeometry(0.37, 32), M(0, 3.779, TZ, Math.PI / 2));
  rohr('spanten', 0.03, V(0, 3.9, TZ), V(0, DECKE, TZ), 8);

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

  // ---------- Kampfstationen ----------
  const schirmMat = (farbe) => new THREE.MeshBasicMaterial({ map: farbe === 'bernstein' ? T.schirmBernstein : T.schirmGruen, color: 0xffffff });
  /** Matrix für eine Fläche im Schirmfeld (Mitte x, Höhe y, Abstand vor dem Feld). */
  const feldM = (basis, x, y, vor) => {
    const d = 0.46 + (y - 0.99) * Math.tan(FELD_B);
    return mal(basis, M(x, y + Math.sin(FELD_B) * vor, -d + Math.cos(FELD_B) * vor, -FELD_B));
  };
  /** Matrix auf der Bedienplatte (x quer, w = Abstand ab Vorderkante entlang der Platte, vor = über der Fläche). */
  const platteM = (basis, x, w, vor = 0) => {
    const d = 0.04 + w * Math.cos(PLATTE_A), y = 0.84 + w * Math.sin(PLATTE_A);
    return mal(basis, M(x, y + Math.cos(PLATTE_A) * vor, -d + Math.sin(PLATTE_A) * vor, PLATTE_A));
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
  const SPALT = 0.1; // m zwischen Haupt- und Lageschirm (je 3 cm Rahmen + 4 cm Feld dazwischen)
  /**
   * Kampfstation an der Vorderkanten-Mitte von basis (lokal: +z = Bedienseite, x = Breite, Bediener-rechts = +x).
   * haupt: { farbe, b, h } · neben: { art: 'deko', viertel, seite } (Deko-Nebenschirm) · lage: { b, h, seite, karte }
   * (eigener Lageschirm, R27: neben dem Hauptschirm, gleiche Mitte/Neigung; beide zusammen mittig im Feld) ·
   * bedien(platteM-Fabrik) setzt Elemente.
   */
  const station = (basis, { haupt, neben, lage, bedien, lampen }) => {
    const B = HUFEISEN.breite;
    profilKoerper('pult', KAMPF_PROFIL, B, basis);
    for (const s of [1, -1]) profilKoerper('rahmen', WANGE_PROFIL, 0.07, mal(basis, M(s * (B / 2 + 0.035), 0, 0)));
    kasten('rahmen', B + 0.02, 0.05, 0.04, mal(basis, M(0, 0.775, 0.0)));             // Stoßleiste
    kasten('band', B - 0.1, 0.03, 0.012, mal(basis, M(0, 0.7, 0.006)));               // Alarmband an der Front
    kasten('kabel', B - 0.1, 0.1, 0.02, mal(basis, M(0, 0.06, -0.09)));                // Fußnische dunkel
    kasten('rahmen', B + 0.02, 0.03, 0.4, mal(basis, M(0, 1.805, -0.8)));             // Haubenkante
    // Bedienplatte: ruhiges Panzerblech
    ebene('bedien', B - 0.14, 0.4, mal(platteM(basis, 0, 0.213, 0.003), M(0, 0, 0, -Math.PI / 2)), { kachel: KACHEL.bedien });
    bedien((x, w) => platteM(basis, x, w, 0.003));
    // Hauptschirm (mit Lageschirm: beide zusammen mittig, Lage auf der Seite lage.seite)
    const { b, h } = haupt, yc = 0.99 + 0.075 + h * Math.cos(FELD_B) / 2;
    const gesamt = lage ? b + SPALT + lage.b : b;
    const xh = lage ? -lage.seite * (gesamt / 2 - b / 2) : 0;
    kasten('rahmen', b + 0.06, h + 0.06, 0.04, feldM(basis, xh, yc, 0.01));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b, h), schirmMat(haupt.farbe));
    feldM(basis, xh, yc, 0.032).decompose(mesh.position, mesh.quaternion, mesh.scale);
    // Lageschirm: eigenes Mesh + eigenes Material (map setzt die Projektleitung), gleiche Mitte und Neigung
    let lageMesh = null;
    if (lage) {
      const xl = lage.seite * (gesamt / 2 - lage.b / 2);
      kasten('rahmen', lage.b + 0.06, lage.h + 0.06, 0.04, feldM(basis, xl, yc, 0.01));
      lageMesh = new THREE.Mesh(new THREE.PlaneGeometry(lage.b, lage.h), new THREE.MeshBasicMaterial({ map: lage.karte, color: 0xffffff }));
      feldM(basis, xl, yc, 0.032).decompose(lageMesh.position, lageMesh.quaternion, lageMesh.scale);
    }
    // Nebenschirm (Deko)
    if (neben) {
      const nb = neben.b ?? 0.4, nh = neben.h ?? 0.3, x = neben.seite * (b / 2 + 0.09 + nb / 2), y = yc + 0.04;
      kasten('rahmen', nb + 0.05, nh + 0.05, 0.035, feldM(basis, x, y, 0.01));
      ebene('deko', nb, nh, feldM(basis, x, y, 0.029), { viertel: neben.viertel });
    }
    // Statusreihe unter dem Hauptschirm
    statusReihe((x) => mal(feldM(basis, xh + x, 1.017, 0.004), M(0, 0, 0, Math.PI / 2)), lampen.length, 0.09, lampen, 1);
    kaesten(basis, -B / 2 - 0.07, B / 2 + 0.07, -PULT_T - 0.02, 0.02, 6);
    // Hülle: Boden bis Haube, Wangen eingeschlossen (Schirme liegen innen — unten zur Sicherheit dazugenommen)
    const huelle = weltBox(basis, -B / 2 - 0.07, B / 2 + 0.07, 0, 1.86, -PULT_T - 0.02, 0.02);
    const feldH = Math.max(h, lage ? lage.h : 0) + 0.06;
    return {
      mesh, lage: lageMesh, huelle, mitte: mesh.position.clone(), stand: new THREE.Vector3(0, RAUM.auge, 0.6).applyMatrix4(basis),
      schirmfeld: schirmfeld(feldM(basis, 0, yc, 0.032), gesamt + 0.06, feldH),
    };
  };
  /** Pult-Basis im Hufeisen: Front bei Winkel w (Grad, 0 = Heck), Bedienseite zur Tischmitte. */
  const R_FRONT = TISCH.rand + HUFEISEN.abstand;
  const hufM = (grad) => {
    const w = grad * Math.PI / 180;
    return M(-Math.sin(w) * R_FRONT, 0, TZ - Math.cos(w) * R_FRONT, 0, w);
  };
  // Navigator Bug-Mitte · Waffen & Sensorik Backbord-vorne (+X) · Crew & Mechanik Steuerbord-vorne (−X)
  const nav = station(hufM(180), {
    haupt: { farbe: 'gruen', b: 0.96, h: 0.6 }, neben: { art: 'deko', viertel: 0, seite: -1 },
    lampen: ['gruen', 'gruen', 'bernstein', 'gruen', 'weiss'],
    bedien: (p) => { steuerhorn(p(0, 0.19)); hebel(p(0.66, 0.2)); drehknopf(p(-0.6, 0.2)); drehknopf(p(-0.82, 0.2)); },
  });
  // R27: Waffen mit Feuerleit-Lageschirm 4:3 rechts, Technik mit Schadensbild 11:6 (≈ 1,83:1, Schiff längs) links —
  // je gleich hoch wie der Hauptschirm (WARUM: eine Bildhöhe, eine Neigung → ruhiges Schirmfeld, ein Bildausschnitt)
  const waf = station(hufM(-HUFEISEN.seite), {
    haupt: { farbe: 'bernstein', b: 0.8, h: 0.6 }, lage: { b: 0.8, h: 0.6, seite: 1, karte: T.schirmBernstein },
    lampen: ['bernstein', 'gruen', 'rot', 'gruen', 'bernstein'],
    bedien: (p) => { feuerschalter(p(0.55, 0.22)); zielkugel(p(0, 0.2)); schluessel(p(-0.78, 0.22)); drehknopf(p(-0.42, 0.24)); drehknopf(p(0.86, 0.24)); },
  });
  const tec = station(hufM(HUFEISEN.seite), {
    haupt: { farbe: 'gruen', b: 0.8, h: 0.6 }, lage: { b: 1.1, h: 0.6, seite: -1, karte: T.schaden },
    lampen: ['gruen', 'bernstein', 'gruen', 'rot'],
    bedien: (p) => { hebel(p(-0.3, 0.2), 'griffRot', 0.6); hebel(p(0, 0.2), 'griffGelb', 0.2); hebel(p(0.3, 0.2), 'griffGelb', -0.3); pilz(p(0.78, 0.22)); },
  });
  // Funken an den Haubenkanten der drei Stationen
  for (const g of [180, -HUFEISEN.seite, HUFEISEN.seite]) funken.push({ pos: new THREE.Vector3(0, 1.82, -0.8).applyMatrix4(hufM(g)), normal: V(0, 1, 0) });

  // ---------- Heck: Geräteschränke, Spinde, Lagebretter ----------
  for (const s of [1, -1]) {
    const b = M(s * (HX - 0.05 - 0.75), 0, -3.4, 0, s * -Math.PI / 2); // lokal +z = Raum, Breite entlang Z
    kasten('pult', 2.0, 1.25, 0.75, mal(b, M(0, 0.625, -0.375)));
    kasten('rahmen', 2.04, 0.04, 0.79, mal(b, M(0, 1.27, -0.375)));
    const tM = mal(b, M(0, 0.85, 0.003));
    ebene('tafel', 1.8, 0.5, tM, { kachel: KACHEL.tafel });
    statusReihe((x) => mal(tM, M(x, 0.2, 0.005, Math.PI / 2)), 4, 0.12, ['gruen', 'gruen', 'bernstein', 'gruen'], 2);
    for (let i = 0; i < 6; i++) kasten('kabel', 0.28, 0.02, 0.01, mal(b, M(-0.75 + i * 0.3, 0.35, 0.005))); // Lüftungsschlitze
    kaesten(b, -1.0, 1.0, -0.75, 0);
    for (const x of [4.6, 5.4]) {
      const sb = M(s * x, 0, -HZ + 0.05 + 0.55, 0, 0);
      kasten('pult', 0.76, 2.1, 0.55, mal(sb, M(0, 1.05, -0.275)));
      kasten('rahmen', 0.02, 1.9, 0.01, mal(sb, M(0, 1.05, 0.002)));
      kasten('rahmen', 0.03, 0.18, 0.04, mal(sb, M(0.08, 1.1, 0.02)));
      for (let k = 0; k < 4; k++) kasten('kabel', 0.25, 0.015, 0.01, mal(sb, M(-0.2, 1.75 + k * 0.05, 0.005)));
    }
    hindernisse.push({ minX: s > 0 ? 4.2 : -HX + 0.05, maxX: s > 0 ? HX - 0.05 : -4.2, minZ: -HZ + 0.05, maxZ: -HZ + 0.6 });
  }
  const brett = (b, h, m, v) => { kasten('rahmen', b + 0.08, h + 0.08, 0.06, mal(m, M(0, 0, -0.03))); ebene('deko', b, h, mal(m, M(0, 0, 0.002)), { viertel: v }); };
  brett(1.2, 0.7, M(HX - 0.06, 2.2, -2.4, 0, -Math.PI / 2), 3);
  brett(1.2, 0.7, M(-HX + 0.06, 2.2, -2.4, 0, Math.PI / 2), 1);
  brett(0.8, 0.5, M(-1.6, 2.15, -HZ + 0.06), 2);
  brett(0.8, 0.5, M(1.6, 2.15, -HZ + 0.06), 0);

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
  dazu('rahmen', new THREE.CylinderGeometry(1.25, 1.3, 0.1, 48), M(0, 0.05, TZ));
  dazu('pult', new THREE.CylinderGeometry(1.5, 1.05, 0.76, 48), M(0, 0.48, TZ));
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; kasten('spanten', 0.08, 0.6, 0.18, M(Math.sin(a) * 1.28, 0.48, TZ + Math.cos(a) * 1.28, 0.55, a)); }
  const randPunkte = [[1.45, 0.84], [1.80, 0.84], [1.83, 0.88], [1.83, 0.95], [1.80, 0.99], [1.60, 1.0], [1.585, 0.975], [1.585, 0.94]].map(([r, y]) => new THREE.Vector2(r, y));
  dazu('rahmen', new THREE.LatheGeometry(randPunkte, 72), M(0, 0, TZ));
  dazu('glas', new THREE.CircleGeometry(TISCH.radius - 0.005, 72), M(0, TISCH.platte, TZ, -Math.PI / 2));
  dazu('band', new THREE.TorusGeometry(TISCH.rand + 0.006, 0.012, 6, 96), M(0, 0.915, TZ, Math.PI / 2));
  // Kapitänspult am Tischrand (Heckseite, Bedienseite −Z)
  const kapB = M(0, 0, TZ - 1.86, 0, Math.PI);
  profilKoerper('pult', KAP_PROFIL, 0.8, kapB);
  const kapFlM = (vor) => mal(kapB, M(0, 1.09 + Math.cos(KAP_C) * vor, -0.13 + Math.sin(KAP_C) * vor, KAP_C - Math.PI / 2));
  kasten('rahmen', 0.58, 0.27, 0.02, kapFlM(0.004));
  const kapSchirm = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.22), schirmMat('bernstein'));
  kapFlM(0.016).decompose(kapSchirm.position, kapSchirm.quaternion, kapSchirm.scale);
  statusReihe((x) => mal(kapB, M(x, 1.16, -0.29)), 4, 0.12, ['gruen', 'bernstein', 'gruen', 'rot'], 3);
  // Tisch als Hindernis: 6 einbeschriebene Rechtecke (Ecken auf r 1,86, Winkel 7,5° … 82,5°) — überdecken den Rand
  // (r 1,83) ganz und ragen nirgends über 1,86 hinaus (WARUM: der Kapitänsring läuft dicht daran vorbei)
  for (let k = 0; k < 6; k++) {
    const a = (7.5 + k * 15) * Math.PI / 180, hx = TISCH.hindernis * Math.cos(a), hz = TISCH.hindernis * Math.sin(a);
    hindernisse.push(rund3({ minX: -hx, maxX: hx, minZ: TZ - hz, maxZ: TZ + hz }));
  }
  hindernisse.push(rund3({ minX: -0.42, maxX: 0.42, minZ: TZ - 1.9, maxZ: TZ - 1.4 }));

  // ---------- Übersichtsschirm über dem Navigator (zum Kapitän geneigt) ----------
  const kapStand = new THREE.Vector3(0, RAUM.auge, TZ - RING.radius);
  const kapAuge = new THREE.Vector3(0, 2.02, kapStand.z + 0.45);       // über den Tisch gebeugt (Projektleitung R24 E5)
  const UE = { b: 4.6, h: 4.6 * 9 / 16, unten: 2.0, z: TZ + R_FRONT + 0.89 };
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
    rohr('spanten', 0.03, oben, V(oben.x, DECKE, oben.z), 8);
    const unten = inM(ueM, s * 1.8, -UE.h / 2 + 0.2, -0.14);
    rohr('spanten', 0.035, unten, V(unten.x, unten.y, HZ), 8);                      // Strebe zum Bugschott
  }
  kasten('spanten', 4.2, 0.08, 0.22, M(0, DECKE - 0.04, inM(ueM, 0, UE.h / 2, -0.12).z));
  funken.push({ pos: inM(ueM, -1.5, -UE.h / 2 - 0.07, -0.075), normal: V(0, -Math.cos(neigung), -Math.sin(neigung)) });
  const uebersicht = new THREE.Mesh(new THREE.PlaneGeometry(UE.b, UE.h), schirmMat('gruen'));
  mal(ueM, M(0, 0, 0.002)).decompose(uebersicht.position, uebersicht.quaternion, uebersicht.scale);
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
  const lampenGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.01, 12).translate(0, 0.005, 0);
  const lampen = new THREE.InstancedMesh(lampenGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), lampenM.length);
  lampenM.forEach((m, i) => { lampen.setMatrixAt(i, m); lampen.setColorAt(i, new THREE.Color(lampenF[i * 3], lampenF[i * 3 + 1], lampenF[i * 3 + 2])); });
  lampen.name = 'raum:lampen'; lampen.matrixAutoUpdate = false; lampen.computeBoundingSphere(); szene.add(lampen);
  const blinkIdx = Int16Array.from(lampenBlink.flatMap((b, i) => (b ? [i] : [])));
  kleinteile += lampenM.length;

  const schirme = { navigator: nav.mesh, waffen: waf.mesh, technik: tec.mesh, kapitaen: kapSchirm };
  for (const [k, s] of Object.entries(schirme)) { s.name = 'schirm:' + k; szene.add(s); }
  const lageSchirme = { waffen: waf.lage, technik: tec.lage };
  for (const [k, s] of Object.entries(lageSchirme)) { s.name = 'lage:' + k; szene.add(s); }
  szene.add(uebersicht);
  for (const s of [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht]) s.updateMatrixWorld(true);

  // ---------- Hüllen + Verdecker (R27: Hover/Klick vom Tisch, Sichtprüfung der DOM-Tafeln) ----------
  // Hüllen enthalten ihre Schirme sicher (expandByObject); Kapitänspult: Boden bis Oberkante, Breite 0,8 m.
  for (const st of [nav, waf, tec]) { st.huelle.expandByObject(st.mesh); if (st.lage) st.huelle.expandByObject(st.lage); }
  const kapHuelle = weltBox(kapB, -0.42, 0.42, 0, 1.17, -0.34, 0.02).expandByObject(kapSchirm);
  const kapFeld = schirmfeld(kapFlM(0.016), 0.58, 0.27);
  // Verdecker: grob, eher zu groß als zu klein (WARUM: eine Tafel darf lieber kurz fehlen als durch ein Pult scheinen).
  // Die Hüllen der Pulte stehen als dieselben Objekte darin → eigene Hülle per Identität überspringen.
  const verdecker = [nav.huelle, waf.huelle, tec.huelle, kapHuelle];
  const holoUnten = TISCH.platte + 0.35 - 0.3; // = lagetisch.mitte.y − hoehe/2
  for (let k = 0; k < 4; k++) { // 4 einbeschriebene Rechtecke ≈ Kreis r 1,83 (Platte + Rand)
    const a = (11.25 + k * 22.5) * Math.PI / 180, hx = TISCH.rand * Math.cos(a), hz = TISCH.rand * Math.sin(a);
    verdecker.push(new THREE.Box3(V(-hx, 0, TZ - hz), V(hx, holoUnten, TZ + hz)));
  }
  for (const z of RAUM.spanten) for (const s of [1, -1]) verdecker.push(weltBox(M(s * (HX - 0.15), 0, z), -0.16, 0.16, 0, DECKE, -0.16, 0.16));
  for (const x of [-5.0, -3.1, 3.1, 5.0]) verdecker.push(new THREE.Box3(V(x - 0.09, 0, HZ - 0.18), V(x + 0.09, DECKE, HZ)));
  for (const x of [-4.4, -2.2, 2.2, 4.4]) verdecker.push(new THREE.Box3(V(x - 0.09, 0, -HZ), V(x + 0.09, DECKE, -HZ + 0.18)));
  for (const s of [1, -1]) {
    verdecker.push(weltBox(M(s * (HX - 0.05 - 0.75), 0, -3.4, 0, s * -Math.PI / 2), -1.02, 1.02, 0, 1.29, -0.77, 0.01)); // Geräteschrank
    verdecker.push(new THREE.Box3(V(s > 0 ? 4.2 : -HX, 0, -HZ), V(s > 0 ? HX : -4.2, 2.1, -HZ + 0.6)));                   // Spinde
  }
  verdecker.push(weltBox(ueM, -UE.b / 2 - 0.07, UE.b / 2 + 0.07, -UE.h / 2 - 0.07, UE.h / 2 + 0.07, -0.14, 0.01));      // großer Schirm
  for (const b of verdecker) for (const a of ['x', 'y', 'z']) { // auf mm nach AUSSEN runden (Schirme bleiben innen)
    b.min[a] = Math.floor(b.min[a] * 1000 + 1e-6) / 1000; b.max[a] = Math.ceil(b.max[a] * 1000 - 1e-6) / 1000;
  }

  // ---------- Licht (feste Anzahl) ----------
  const himmel = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
  const tischLicht = new THREE.PointLight(0xffffff, 10, 0, 2); tischLicht.position.set(0, 3.6, TZ);
  const raumLichter = LICHT_PLATZ.map(([x, z]) => { const l = new THREE.PointLight(0xffffff, 16, 0, 2); l.position.set(x, LEUCHTE_Y - 0.15, z); return l; });
  const lichter = [himmel, tischLicht, ...raumLichter];
  for (const l of lichter) { l.castShadow = false; szene.add(l); }

  let umgebung = null;
  if (renderer) {
    const pm = new THREE.PMREMGenerator(renderer), raum = new RoomEnvironment();
    umgebung = pm.fromScene(raum, 0.04).texture; raum.dispose(); pm.dispose();
    szene.environment = umgebung; szene.environmentIntensity = 0.12;
  }

  // ---------- Alarm + Störung + Ambiente (R27) ----------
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

  // Schirm-Dimmen: Grundfarbe beim Beginn festhalten, danach × schirmHell, bei 1 genau zurück (siehe REGEL)
  const dimmFarbe = [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht].map((s) => s.material).concat(MAT.deko);
  const dimmGlut = [MAT.tafel, MAT.glas];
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
    tischLicht.intensity = hdr(aktS.tischI * (AUS + (1 - AUS) * strom[3]) * (0.4 + 0.6 * flk[3]));
    for (let j = 0; j < raumLichter.length; j++) { const r = raumLichter[j]; r.color.setRGB(akt.licht[0], akt.licht[1], akt.licht[2]); r.intensity = hdr(aktS.raumI * lichtPuls * hell(j)); }
    // Halbkugel: folgt dem Mittel der Leuchten; ohne Strom → rotes Notlicht (WARUM: keine neue Lichtquelle, Regel 5)
    const dunkel = 1 - stromMittel, normI = aktS.himmelI * (0.5 + 0.5 * flMittel);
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

  // ---------- Schnittstelle ----------
  const tischMitte = new THREE.Vector3(0, 0, TZ);
  const posten = {
    navigator: { stand: nav.stand, blick: nav.mitte, schirm: nav.mesh, huelle: nav.huelle, schirmfeld: nav.schirmfeld },
    waffen: { stand: waf.stand, blick: waf.schirmfeld.mitte.clone(), schirm: waf.mesh, lage: waf.lage, huelle: waf.huelle, schirmfeld: waf.schirmfeld },
    technik: { stand: tec.stand, blick: tec.schirmfeld.mitte.clone(), schirm: tec.mesh, lage: tec.lage, huelle: tec.huelle, schirmfeld: tec.schirmfeld },
    kapitaen: { stand: kapStand, blick: new THREE.Vector3(0, TISCH.platte, TZ), schirm: kapSchirm, huelle: kapHuelle, schirmfeld: kapFeld },
  };
  const kapitaenRing = {
    mitte: tischMitte, radius: RING.radius,
    winkelMin: -RING.winkel * Math.PI / 180, winkelMax: RING.winkel * Math.PI / 180,
    /** Punkt auf dem Ring (Boden, y = 0) für Winkel w → ziel (Vector3). */
    punkt(w, ziel = new THREE.Vector3()) { return ziel.set(tischMitte.x - Math.sin(w) * RING.radius, 0, tischMitte.z - Math.cos(w) * RING.radius); },
  };
  const entsorge = () => {
    szene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of [...Object.values(MAT), lampen.material, ...Object.values(schirme).map((s) => s.material), ...Object.values(lageSchirme).map((s) => s.material), uebersicht.material]) m.dispose();
    for (const t of Object.values(T)) t.dispose();
    umgebung?.dispose();
  };

  return {
    szene, posten, uebersicht,
    lagetisch: { mitte: new THREE.Vector3(0, TISCH.platte + 0.35, TZ), radius: TISCH.radius, hoehe: 0.6, platte: TISCH.platte },
    begehbar: { grenze: { minX: -HX + 0.3, maxX: HX - 0.3, minZ: -HZ + 0.3, maxZ: HZ - 0.3 }, hindernisse },
    eingang: { pos: new THREE.Vector3(0, RAUM.auge, -HZ + 0.8), blick: new THREE.Vector3(0, 2.0, TZ + 2.0) },
    kapitaenRing, funken, rauch, verdecker, gruppen: GRUPPEN,
    setzeAlarm, stoerung, flackern, stromausfall, aktualisiere, lichter, alarm, kleinteile, netze, entsorge,
    /** Helligkeit der Schirme jetzt (0..1): 1 normal, 0,15 im Stromausfall, flackert beim Anlauf. */
    get schirmHell() { return schirmHell; },
    /** true, solange ein Stromausfall oder sein Wiederanlauf läuft (Regisseur: nicht doppelt auslösen). */
    get stromAus() { return ausRest > 0 || anlaufT >= 0; },
  };
}
