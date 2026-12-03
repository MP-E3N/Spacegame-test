// ZWECK: Action-Kamera im BSG-Dokumentarstil (R35, Nutzer: „bei BSG werden oft die Kameras bzw. Winkel gewechselt, es wird
//        herangezoomt und gewackelt“). EINE Regie für zwei Bilder: rechter Brückenschirm (Außen-Feed, 15–24 Hz) und
//        Außenansicht Modus „kino“ (kamera.js, ~60 Hz). Wirkt wie ein Kameramann im All, nicht wie eine Spielkamera.
// LIEFERT: erstelleActionKamera({ gefecht, laenge, zufall? }) → { kamera (PerspectiveCamera 16:9), name (Text fürs Feed-HUD),
//          aktualisiere(dt, { pos, rot, alpha, hz }?), ereignis(art, staerke?, ort?), setzeWackeln(0..2), einstellung
//          (Testwerte, siehe unten), unschaerfe (0..1, Fokus-Ersatz für einen Weichzeichner der Projektleitung) } · KINO
// EINSTELLUNGEN (Recherche R35, 6 von 7 + Reißschwenk): tele (von weit aufs Schiff / vom Rumpf auf ein Ziel oder einen Abschuss),
//          totale (Lage: Schiff + Angreifer), rumpf (Hüllenkamera, fest), vorbei (Vorbeiflug), schulter (über die Schulter
//          eines Angreifers), crash (Crash-Zoom auf Treffer, 15° → Tele mit Überschwingen); Reißschwenk als Übergang.
// REGIE: Ereignisse aus den Zählern von gefecht (Abschuss, Treffer am Schiff, Hauptbatterie-Salve, Wrack) + ereignis().
//        Priorität zerfällt (Halbwertszeit 2 s). Schnitt bei abgelaufener Einstellung, Ziel weg/verdeckt (≥ 0,3 s) oder neuem
//        Ereignis > 1,5 × Rest-Priorität (Ereignisse < 60 nur alle 4,5 s) — nie vor der Sperre 1,5 s. Unterbrechen ab
//        Priorität 80 als Crash-Zoom (frühestens nach 0,4 s). Nie dieselbe Art zweimal, dasselbe Ziel ≤ 2× in 15 s,
//        spätestens jede 4. Einstellung eine Totale, Treffer → Bündel crash → rumpf → vorbei → Totale. Verdeckt → Ersatz
//        tele → schulter → totale. Gewöhnung: dieselbe Ereignisart binnen 20 s nach ihrem Schnitt zählt nur 30 % —
//        WARUM: die Hauptbatterie feuert alle 2 s, Treffer kommen im Angriff dauernd; sonst liefe nur Bündel an Bündel.
//        Ruhe-Wahl bevorzugt Arten, die in den letzten 8 Einstellungen fehlten (Faktor 2,5).
// REGEL: liest nur (gefecht.schiff.z, angreifer.ziele, zaehler, abschuesse, flak.tuerme, welt.feld, daten.kugeln) — die
//        Simulation bleibt bitgleich. Wackeln = gestapeltes Rauschen (tief/mittel/hoch) über die ABSOLUTE Zeit — WARUM: der
//        15-Hz-Feed und das 60-Hz-Bild tasten dieselbe Kurve ab; Bänder über hz/2,5 werden zu Abtast-Stößen (sonst Alias).
//        Zufall nur für Entscheidungen (zufall, Standard Math.random — Darstellung, nicht Sim). Keine neuen Objekte je Aufruf.
//        Die Kamera steht nie in einer Rumpfkugel oder einem Asteroiden (Auswahl prüft, jeder Aufruf schiebt notfalls hinaus).
//        SONNE (R35 Nachbesserung, Befund Browser: Hüllenkamera blickte in die Sonne, Bild weiß): Auswahl verlangt Blick ≥
//        halber waagerechter Bildwinkel + 10° (+ Drehung unterwegs) neben SONNE_RICHTUNG, sonst Ersatzliste; im Lauf: Sonne
//        nah ≥ 0,3 s → Schnitt (Grund „sonne“), bis dahin drückt der Kameramann den Blick knapp vorbei; Reißschwenk nur in
//        einer Richtung ohne Sonne. Hüllenkamera blickt immer auf den eigenen Rumpf (ein Angreifer neigt den Blick nur).
// einstellung: { nr, art, name, start, alter, dauer, grund, schnitte, verdeckt, zielWeg, wackel (rad), fov, prio, ziel (id | −1),
//          sonne (nah am Bild), reiss (Reißschwenk läuft) }
import * as THREE from 'three';
import { SONNE_RICHTUNG } from './weltraum.js';

const G = Math.PI / 180;
const ART = (dauer, tief, mittel, stoss, verz) => Object.freeze({ dauer: Object.freeze(dauer), tief, mittel, stoss, verz });
export const KINO = Object.freeze({
  sperre: 1.5, sperreHart: 0.4, halbwert: 2, unterbrechen: 80, faktor: 1.5,
  ereignisAbstand: 4.5,   // s zwischen Ereignis-Schnitten unter Priorität 60 (Recherche: „≥ 4–6 s zwischen Auto-Schnitten“)
  unterbrechAbstand: 6,   // s zwischen zwei Unterbrechungen
  verdecktSchnitt: 0.3, gewoehnung: 20, gewoehnungFaktor: 0.3, zielMax: 2, zielFenster: 15, totaleJede: 4,
  fovMin: 3, fovMax: 55, aspect: 16 / 9,
  zielGroesse: 24,        // m — sichtbare Größe eines Kanonenboots (Drohnen-Grafik skala 2)
  prio: Object.freeze({ zerstoert: 100, schwer: 85, kollision: 75, treffer: 70, salve: 50, abschuss: 40, buendel: 60, ruhe: 10 }),
  reiss: Object.freeze({ anteil: 0.3, dauer: 0.22, winkel: 110 * G, nach: 25 * G }),
  // Sonne (R35 Nachbesserung): rand beim Auswählen über dem halben waagerechten Bildwinkel, schulter = Zuschlag (Angreifer
  // kurvt), schnitt = ab da zählt sie als „im Bild“ (wie verdeckt), halten = so weit drückt der Kameramann den Blick weg
  sonne: Object.freeze({ rand: 10 * G, schulter: 15 * G, schnitt: 5 * G, halten: 2 * G, reissRand: 4 * G }),
  buendel: Object.freeze([1.5, 3]),
  // dauer [s] · tief/mittel = Handwackeln in Grad (0,7 Hz / 5 Hz) · stoss = Anteil des Treffer-Stoßes · verz = Nachführ-Verspätung s
  art: Object.freeze({
    tele: ART([3, 6], 0.10, 0.03, 0.5, 0.25),
    totale: ART([4, 7], 0.12, 0, 0.2, 0.3),
    rumpf: ART([2, 4], 0, 0, 1.0, 0.15),
    vorbei: ART([1.5, 3], 0.25, 0.08, 0.6, 0.2),
    schulter: ART([2, 4], 0.35, 0.12, 0.6, 0.2),
    crash: ART([2, 3], 0.12, 0.05, 0.8, 0.15),
  }),
});

const AUFTAKT = { treffer: 'crash', kollision: 'crash', zerstoert: 'crash', salve: 'rumpf', abschuss: 'tele' };
const ERSATZ = ['tele', 'schulter', 'totale'];

export function erstelleActionKamera({ gefecht, laenge, zufall = Math.random }) {
  const L = laenge || gefecht.daten?.laenge || 255;
  const z = gefecht.schiff.z, ziele = gefecht.angreifer.ziele, zaehler = gefecht.zaehler;
  const kugeln = gefecht.daten?.kugeln?.length ? gefecht.daten.kugeln : [{ x: 0, y: 0, z: 0, r: 0.15 * L }];
  const NK = kugeln.length, marge = Math.max(2, 0.02 * L);
  let zMin = Infinity, zMax = -Infinity;
  for (const k of kugeln) { zMin = Math.min(zMin, k.z - k.r); zMax = Math.max(zMax, k.z + k.r); }
  // Asteroiden einmal flach ablegen: x, y, z, r (Sichtlinie, etwas kleiner), rIn (Sperre, umschließend + Rand)
  const feld = gefecht.welt?.feld ?? [], NA = feld.length, AST = new Float64Array(NA * 5);
  feld.forEach((a, i) => {
    const s = a.skala ?? [a.r, a.r, a.r], mittel = (s[0] + s[1] + s[2]) / 3 || 1, gross = Math.max(s[0], s[1], s[2]);
    AST.set([a.x, a.y, a.z, a.r * 0.85, a.r * gross / mittel * 1.1 + 2], i * 5);
  });
  const KW = new Float64Array(NK * 3); // Kugelmitten in Welt (je Aufruf neu gerechnet)

  const kamera = new THREE.PerspectiveCamera(30, KINO.aspect, 1, 40000);
  const S = new THREE.Vector3(), Q = new THREE.Quaternion(), Qi = new THREE.Quaternion();
  const kamPos = new THREE.Vector3(), subj = new THREE.Vector3(), subjVor = new THREE.Vector3(), kamVor = new THREE.Vector3();
  const aimOff = new THREE.Vector3(), aimVel = new THREE.Vector3(), aimZiel = new THREE.Vector3(), blick = new THREE.Vector3();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), w3 = new THREE.Vector3(), qT = new THREE.Quaternion(), qBasis = new THREE.Quaternion();
  const OBEN = new THREE.Vector3(0, 1, 0), VORN = new THREE.Vector3(0, 0, 1), LINKS = new THREE.Vector3(1, 0, 0);
  // aktuelle Einstellung (ein festes Objekt, beim Schnitt überschrieben)
  const E = {
    art: '', name: '', start: 0, dauer: 0, prio: 0, subj: 'schiff', lokal: new THREE.Vector3(), idx: -1, id: -1,
    welt: new THREE.Vector3(), modus: 'welt', off: new THREE.Vector3(), drift: new THREE.Vector3(), hoch: new THREE.Vector3(),
    rumpfHoch: false, fov: 30, groesse: L, fill: 0.6, zoomSuche: false, crash: false, b: 30, nah: 1, blickZiel: false,
  };
  const einstellung = { nr: 0, art: '', name: '', start: 0, alter: 0, dauer: 0, grund: 'start', schnitte: 0, verdeckt: false,
    zielWeg: false, wackel: 0, fov: 30, prio: 0, ziel: -1, sonne: false, reiss: false };
  const offen = { art: '', prio: 0, t: -1e9, ort: new THREE.Vector3(), hatOrt: false };
  const gewoehnt = Object.create(null); // Ereignisart → Zeit ihres letzten Schnitts
  const zielHist = { id: new Int32Array(16).fill(-1), t: new Float64Array(16), i: 0 };
  const buendel = []; // höchstens 4 Einträge, nur beim Schnitt verändert
  const reiss = { an: false, t0: 0, dauer: 0, dir: 1, art: '', grund: '', nachT0: -1, nachDir: 1 };
  const saat = zufall() * 1000;
  let t = 0, wackelRegler = 1, trauma = 0, fovIst = 30, fovVel = 0, zoomFehler = 0, zoomUhr = 0, unschaerfe = 0;
  let fokusT0 = -1e9, crashT0 = -1e9, stossU = 0, verdecktSeit = 0, sonneSeit = 0, zielWeg = false, erst = true, letzteArt = '';
  let seitTotale = 0, letzterEreignisSchnitt = -1e9, letzteUnterbrechung = -1e9, letzterSchnitt = 0, alpha = 1, hz = 60;
  let gelAbschuss = 0, gelTreffer = 0, gelSchaden = 0, gelTakt = 0, warZerstoert = false, schadenFenster = 0;
  const salveGel = new Float64Array(gefecht.flak?.tuerme?.length ?? 0);
  // WARUM ab Erzeugung zählen: eine mitten im Gefecht erzeugte Regie soll alte Abschüsse nicht als neu melden
  gelAbschuss = zaehler.abschuesse; gelTreffer = zaehler.trefferAmSchiff; gelSchaden = zaehler.schadenAmSchiff; gelTakt = zaehler.takt;
  warZerstoert = !!z.zerstoert;
  gefecht.flak?.tuerme?.forEach((tu, i) => { salveGel[i] = tu.schuesse; });
  const wahl = (a, b) => a + (b - a) * zufall();
  const rest = (p0, alter) => p0 * Math.pow(0.5, alter / KINO.halbwert);

  // ---------------- Rauschen (deterministisch über die absolute Zeit) ----------------
  const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + saat) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const glatt = (x, k) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = hash(i, k); return a + (hash(i + 1, k) - a) * u; };
  // WARUM Abtast-Stoß über hz/2,5: ein 11-Hz-Stoß, mit 15 Hz abgetastet, erschiene als langsames Schaukeln (Alias)
  const band = (f, k) => (f > hz / 2.5 ? hash(Math.floor(t * hz), k + 50) * 0.8 : glatt(t * f, k));

  // ---------------- Lage / Hilfen ----------------
  const zuWelt = (lokal, out) => out.copy(lokal).applyQuaternion(Q).add(S);
  function zielPos(i, out) {
    const p = ziele[i].pos, q = ziele[i].vorPos ?? p;
    return out.set(q.x + (p.x - q.x) * alpha, q.y + (p.y - q.y) * alpha, q.z + (p.z - q.z) * alpha);
  }
  function kugelnWelt() {
    for (let i = 0; i < NK; i++) {
      v1.set(kugeln[i].x, kugeln[i].y, kugeln[i].z).applyQuaternion(Q).add(S);
      KW[i * 3] = v1.x; KW[i * 3 + 1] = v1.y; KW[i * 3 + 2] = v1.z;
    }
  }
  /** Punkt in einer Rumpfkugel (mit Rand) oder einem Asteroiden? */
  function drin(p, rand = marge) {
    for (let i = 0; i < NK; i++) {
      const dx = p.x - KW[i * 3], dy = p.y - KW[i * 3 + 1], dz = p.z - KW[i * 3 + 2], r = kugeln[i].r + rand;
      if (dx * dx + dy * dy + dz * dz < r * r) return true;
    }
    for (let i = 0; i < NA; i++) {
      const o = i * 5, dx = p.x - AST[o], dy = p.y - AST[o + 1], dz = p.z - AST[o + 2], r = AST[o + 4];
      if (dx * dx + dy * dy + dz * dz < r * r) return true;
    }
    return false;
  }
  /** Schiebt p aus Kugeln/Asteroiden hinaus (Notbremse, z. B. wenn ein Angreifer die Schulterkamera dicht am Rumpf vorbeizieht). */
  function hinaus(p) {
    for (let n = 0; n < 3; n++) {
      let geschoben = false;
      for (let i = 0; i < NK + NA; i++) {
        const ast = i >= NK, o = ast ? (i - NK) * 5 : i * 3, A = ast ? AST : KW;
        const r = ast ? AST[o + 4] : kugeln[i].r + marge;
        const dx = p.x - A[o], dy = p.y - A[o + 1], dz = p.z - A[o + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2) || 1e-6, f = (r * 1.001) / d;
        p.set(A[o] + (d2 > 0 ? dx : 0) * f, A[o + 1] + (d2 > 0 ? dy : r * 1.001), A[o + 2] + (d2 > 0 ? dz : 0) * f);
        geschoben = true;
      }
      if (!geschoben) return;
    }
  }
  /** Sichtlinie a → b frei? mitRumpf: auch die Rumpfkugeln (Ziel außerhalb des Schiffs). */
  function frei(a, b, mitRumpf) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1;
    const n = mitRumpf ? NK + NA : NA;
    for (let j = 0; j < n; j++) {
      const ast = j < NA, o = ast ? j * 5 : (j - NA) * 3, A = ast ? AST : KW, r = ast ? AST[o + 3] : kugeln[j - NA].r * 0.9;
      const cx = A[o] - a.x, cy = A[o + 1] - a.y, cz = A[o + 2] - a.z;
      let u = (cx * dx + cy * dy + cz * dz) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = cx - dx * u, qy = cy - dy * u, qz = cz - dz * u;
      if (qx * qx + qy * qy + qz * qz < r * r) return false;
    }
    return true;
  }
  const fitFov = (groesse, dist, fill) => 2 * Math.atan(groesse / (2 * Math.max(1, dist) * fill) / KINO.aspect) / G;
  function zielZaehl(id) {
    let n = 0;
    for (let k = 0; k < 16; k++) if (zielHist.id[k] === id && t - zielHist.t[k] < KINO.zielFenster) n++;
    return n;
  }
  function waehleZiel(dMin, dMax) {
    let best = -1, bestW = -1;
    for (let i = 0; i < ziele.length; i++) {
      const c = ziele[i];
      if (!c.aktiv || zielZaehl(c.id) >= KINO.zielMax) continue;
      const d = zielPos(i, v1).distanceTo(S);
      if (d < dMin || d > dMax) continue;
      const w = (c.angriff ? 2 : 1) * (0.3 + zufall());
      if (w > bestW) { bestW = w; best = i; }
    }
    return best;
  }
  /** Rumpfpunkt (lokal) in Richtung dirLokal: Kugel mit dem größten Vorsprung, Kamera knapp außen. → Kugelindex oder −1 */
  function rumpfPunkt(dirLokal, out, versuch = 0) {
    let best = -1, bestW = -Infinity;
    for (let i = 0; i < NK; i++) {
      const k = kugeln[i], w = k.x * dirLokal.x + k.y * dirLokal.y + k.z * dirLokal.z + k.r - (versuch ? zufall() * 0.15 * L : 0);
      if (w > bestW) { bestW = w; best = i; }
    }
    const k = kugeln[best];
    out.set(k.x, k.y, k.z).addScaledVector(dirLokal, k.r + marge * 1.5);
    return best;
  }
  const seitenName = (d) => (Math.abs(d.y) > Math.max(Math.abs(d.x), Math.abs(d.z)) ? (d.y > 0 ? 'OBEN' : 'UNTEN')
    : Math.abs(d.x) >= Math.abs(d.z) ? (d.x > 0 ? 'BACKBORD' : 'STEUERBORD') : d.z > 0 ? 'BUG' : 'HECK');
  const nr2 = (id) => String(id % 100).padStart(2, '0');
  /** nächster Angreifer (aktiv) zum Schiff → Index oder −1 */
  function naechsterAngreifer() {
    let best = -1, bd = Infinity;
    for (let i = 0; i < ziele.length; i++) {
      if (!ziele[i].aktiv) continue;
      const d = zielPos(i, v1).distanceToSquared(S) * (ziele[i].angriff ? 0.5 : 1);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // ---------------- Einstellungen bauen (→ true, wenn Kamera frei steht und das Motiv sieht) ----------------
  function grund(art, dauer, prio) {
    E.art = art; E.start = t; E.dauer = dauer; E.prio = prio; E.subj = 'schiff'; E.lokal.set(0, 0, 0); E.idx = -1; E.id = -1;
    E.modus = 'welt'; E.off.set(0, 0, 0); E.drift.set(0, 0, 0); E.hoch.copy(OBEN).applyQuaternion(Q); E.rumpfHoch = false;
    E.zoomSuche = false; E.crash = false; E.groesse = L; E.fill = 0.6; E.nah = 1; E.blickZiel = false;
  }
  /** Blick kam → ziel mindestens `rand` (rad) neben der Sonne? */
  function sonneWeg(kam, ziel, rand) {
    w1.copy(ziel).sub(kam); const l = w1.length();
    return l < 1e-6 || w1.dot(SONNE_RICHTUNG) / l < Math.cos(rand);
  }
  /** Sonnen-Rand beim Auswählen: halber waagerechter Bildwinkel + 10° + was die Einstellung unterwegs dreht.
   *  WARUM (Befund Browser R35): eine Hüllenkamera blickte genau in die Sonne — Bild weiß, Schiff weg. */
  function sonnenRand() {
    const fov = E.crash ? 15 : E.art === 'tele' ? 6 : E.fov;
    let rand = Math.atan(Math.tan(fov * G / 2) * KINO.aspect) + KINO.sonne.rand;
    if (E.modus === 'rumpf') rand += z.dreh ? Math.min(0.6, Math.hypot(z.dreh.x, z.dreh.y, z.dreh.z) * E.dauer) : 0; // dreht mit dem Schiff
    if (E.modus === 'ziel') rand += KINO.sonne.schulter; // der Angreifer kurvt
    return rand;
  }
  function pruefe(mitRumpf) {
    kamPunkt(v3); subjPunkt(v4);
    if (drin(v3)) return false;
    const rand = sonnenRand();
    if (!sonneWeg(v3, v4, rand)) return false;
    if (E.modus === 'welt' && E.drift.lengthSq() > 0) { // Vorbeiflug/Drift: auch Mitte und Ende der Bahn prüfen (Ort + Blick)
      for (const f of [0.5, 1]) {
        v2.copy(v3).addScaledVector(E.drift, E.dauer * f); if (drin(v2)) return false;
        w2.copy(v4).addScaledVector(z.vel, E.dauer * f); if (!sonneWeg(v2, w2, rand)) return false;
      }
    }
    return frei(v3, v4, mitRumpf);
  }
  function bauTele(dauer, prio, auf) {
    if (auf === 'schiff') {
      for (let v = 0; v < 6; v++) {
        grund('tele', dauer, prio);
        const az = zufall() * Math.PI * 2, el = wahl(-15, 35) * G, k = wahl(12, 30);
        E.off.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(Q).multiplyScalar(k * L);
        v1.randomDirection().cross(E.off).normalize(); E.drift.copy(v1).multiplyScalar(k * L * wahl(0.004, 0.012));
        E.lokal.set(0, 0, 0.05 * L); E.fill = wahl(0.5, 0.9); E.zoomSuche = true; E.nah = Math.max(1, Math.min(60, k * L * 0.02));
        E.name = 'TELE · WEIT';
        if (pruefe(false)) return true;
      }
      return false;
    }
    // vom Rumpf aus: auf ein Ziel (Angreifer) oder einen Weltpunkt (Abschuss)
    for (let v = 0; v < 4; v++) {
      grund('tele', dauer, prio);
      if (auf === 'welt') { E.subj = 'welt'; E.welt.copy(offen.ort); E.groesse = 80; E.fill = 0.35; E.name = 'TELE · ABSCHUSS'; }
      else {
        const i = waehleZiel(300, 4500); if (i < 0) return false;
        E.subj = 'ziel'; E.idx = i; E.id = ziele[i].id; E.groesse = KINO.zielGroesse; E.fill = wahl(0.2, 0.35);
        E.name = 'TELE · ZIEL ' + nr2(E.id);
      }
      subjPunkt(v4);
      Qi.copy(Q).invert(); v2.copy(v4).sub(S).applyQuaternion(Qi).normalize();
      const ki = rumpfPunkt(v2, E.off, v);
      E.modus = 'rumpf'; E.rumpfHoch = true; E.zoomSuche = true; E.nah = 2;
      if (auf !== 'welt') E.name = 'KAMERA ' + (ki + 1) + ' · ' + E.name;
      if (pruefe(true)) return true;
    }
    return false;
  }
  function bauTotale(dauer, prio) {
    // Lage: Schiff (doppelt gewichtet) + Angreifer bis 4,5 km — WARUM Rahmen statt fester 50–150 L: so sieht man die Lage,
    // und ohne Angreifer rückt die Totale bis 6 L heran (das Schiff bleibt erkennbar)
    let n = 2; v2.copy(S).multiplyScalar(2);
    for (let i = 0; i < ziele.length; i++) if (ziele[i].aktiv && zielPos(i, v1).distanceTo(S) < 4500) { v2.add(v1); n++; }
    v2.divideScalar(n);
    let R = S.distanceTo(v2) + 0.5 * L;
    for (let i = 0; i < ziele.length; i++) if (ziele[i].aktiv && zielPos(i, v1).distanceTo(S) < 4500) R = Math.max(R, v1.distanceTo(v2) + 60);
    let bestFrei = false;
    for (let v = 0; v < 6; v++) {
      grund('totale', dauer, prio);
      E.fov = wahl(20, 35);
      const halbH = Math.atan(Math.tan(E.fov * G / 2) * KINO.aspect);
      const d = Math.min(14000, Math.max(6 * L, R / Math.tan(halbH) / 0.8));
      const az = zufall() * Math.PI * 2, el = wahl(15, 45) * G * (zufall() < 0.25 ? -1 : 1);
      Qi.copy(Q).invert(); E.lokal.copy(v2).sub(S).applyQuaternion(Qi);
      E.off.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(Q).multiplyScalar(d)
        .add(v1.copy(E.lokal).applyQuaternion(Q));
      v1.randomDirection().cross(E.off).normalize(); E.drift.copy(v1).multiplyScalar(d * wahl(0.006, 0.015));
      E.nah = Math.max(1, Math.min(60, d * 0.01)); E.name = 'TOTALE · LAGE';
      bestFrei = pruefe(false);
      if (bestFrei) return true;
    }
    // WARUM trotzdem: die Totale ist der letzte Ersatz — lieber ein teils verdecktes Bild als keins. Kamera dann auf der
    // Sonnenseite (Blick von der Sonne weg, nie hinein), notfalls weiter draußen
    const d = E.off.length(), rand = sonnenRand();
    for (let v = 0; v < 8; v++) {
      E.off.copy(SONNE_RICHTUNG).addScaledVector(v1.randomDirection(), 0.3).normalize().multiplyScalar(d * (1 + 0.15 * v))
        .add(v2.copy(E.lokal).applyQuaternion(Q));
      kamPunkt(v3); subjPunkt(v4);
      if (!drin(v3) && sonneWeg(v3, v4, rand)) break;
    }
    return true;
  }
  function bauRumpf(dauer, prio, aufZiel) {
    for (let v = 0; v < 6; v++) {
      grund('rumpf', dauer, prio);
      let i = aufZiel ? naechsterAngreifer() : -1;
      if (i >= 0 && zielZaehl(ziele[i].id) >= KINO.zielMax) i = -1;
      if (i >= 0) { // Seite zum Angreifer
        Qi.copy(Q).invert(); v2.copy(zielPos(i, v1)).sub(S).applyQuaternion(Qi);
        const ax = Math.abs(v2.x) >= Math.abs(v2.y) ? 'x' : 'y'; v1.set(0, 0, 0); v1[ax] = Math.sign(v2[ax]) || 1;
      } else {
        const s = Math.floor(zufall() * 3); v1.set(0, 0, 0);
        if (s === 2) v1.y = 1; else v1.x = s ? 1 : -1;
      }
      const ki = rumpfPunkt(v1, E.off, v);
      E.modus = 'rumpf'; E.rumpfHoch = true; E.fov = wahl(30, 50); E.nah = 0.5;
      E.name = 'KAMERA ' + (ki + 1) + ' · RUMPF ' + seitenName(v1);
      // Blick entlang der Hülle zum Bug (hintere Hälfte) bzw. zum Heck, Motiv = eine Rumpfkugelmitte dort. WARUM immer der
      // Rumpf (Befund Browser R35): auf ein Ziel gerichtet sah die Hüllenkamera nur Himmel — Hüllenkamera heißt: eigenes
      // Schiff im Vordergrund. Ein Angreifer neigt den Blick nur bis 0,4 × halben Bildwinkel zu sich (subjPunkt).
      const zu = E.off.z < (zMin + zMax) / 2 ? 1 : -1;
      v2.set(E.off.x * 0.4, E.off.y * 0.5, Math.max(zMin, Math.min(zMax, E.off.z + zu * 0.6 * L)));
      let bk = ki, bd = Infinity;
      for (let k = 0; k < NK; k++) {
        if (k === ki && NK > 1) continue;
        const q = kugeln[k], d = (q.x - v2.x) ** 2 + (q.y - v2.y) ** 2 + (q.z - v2.z) ** 2;
        if (d < bd) { bd = d; bk = k; }
      }
      E.lokal.set(kugeln[bk].x, kugeln[bk].y, kugeln[bk].z);
      if (i >= 0) { E.idx = i; E.id = ziele[i].id; E.blickZiel = true; }
      if (pruefe(false)) return true;
    }
    return false;
  }
  function bauVorbei(dauer, prio) {
    const v = z.vel.length();
    for (let k = 0; k < 5; k++) {
      grund('vorbei', dauer, prio);
      const seite = zufall() < 0.5 ? 1 : -1, ds = wahl(1, 3) * L, h = wahl(-0.4, 0.4) * L;
      // WARUM Mindesttempo: steht das Schiff fast, zieht die Kamera selbst vorbei (sonst „Vorbeiflug“ ohne Bewegung)
      const u = Math.max(v, 0.9 * L / dauer);
      v1.copy(z.vel.lengthSq() > 25 ? v2.copy(z.vel).normalize() : v2.copy(VORN).applyQuaternion(Q));
      v3.copy(LINKS).applyQuaternion(Q).multiplyScalar(seite * ds);
      E.off.copy(v3).addScaledVector(E.hoch, h).addScaledVector(v1, u * dauer / 2);
      E.drift.copy(v1).multiplyScalar(-u);
      E.fov = wahl(25, 40); E.lokal.set(0, 0, 0.1 * L); E.nah = 1;
      E.name = 'VORBEIFLUG · ' + (seite > 0 ? 'BACKBORD' : 'STEUERBORD');
      if (pruefe(false)) return true;
    }
    return false;
  }
  function bauSchulter(dauer, prio) {
    for (let k = 0; k < 4; k++) {
      grund('schulter', dauer, prio);
      const i = waehleZiel(200, 3500); if (i < 0) return false;
      E.modus = 'ziel'; E.idx = i; E.id = ziele[i].id; E.b = wahl(0.5, 2) * KINO.zielGroesse; E.fov = wahl(40, 55);
      E.nah = Math.max(0.5, E.b * 0.25); E.lokal.set(0, 0, 0);
      schulterSoll(E.off); // off = Kamera relativ zum Angreifer
      E.name = 'ZIEL ' + nr2(E.id) + ' · SCHULTER';
      if (pruefe(false)) return true;
    }
    return false;
  }
  function schulterSoll(out) {
    zielPos(E.idx, v1); v2.copy(S).sub(v1).normalize(); // Richtung Angreifer → Schiff
    v3.crossVectors(v2, E.hoch); if (v3.lengthSq() < 1e-6) v3.set(1, 0, 0); v3.normalize();
    v4.crossVectors(v3, v2);
    return out.copy(v2).multiplyScalar(-E.b).addScaledVector(v4, 0.2 * E.b).addScaledVector(v3, 0.2 * E.b);
  }
  function bauCrash(dauer, prio, art) {
    grund('crash', dauer, prio); E.crash = true; E.fill = 0.6;
    if (art === 'abschuss' && offen.hatOrt) { E.subj = 'welt'; E.welt.copy(offen.ort); E.groesse = 90; }
    else { // Trefferort schätzen: Rumpfseite zum nächsten Angreifer (die Sim meldet keinen Ort)
      const i = naechsterAngreifer();
      Qi.copy(Q).invert();
      if (i >= 0) v2.copy(zielPos(i, v1)).sub(S).applyQuaternion(Qi).normalize(); else v2.randomDirection();
      rumpfPunkt(v2, E.lokal); E.lokal.addScaledVector(v2, -marge * 2); E.groesse = 0.35 * L;
    }
    subjPunkt(v4);
    const altD = kamPos.distanceTo(v4);
    E.name = (art === 'zerstoert' ? 'TELE · RUMPFBRUCH' : art === 'abschuss' ? 'TELE · ABSCHUSS' : 'TELE · TREFFER');
    // WARUM die alte Kamera behalten, wenn sie passt: dann ist der Crash-Zoom ein Zoom IN der Einstellung (wie im Vorbild)
    if (!erst && altD > 3 * L && altD < 40 * L && !drin(kamPos) && sonneWeg(kamPos, v4, sonnenRand()) && frei(kamPos, v4, E.subj !== 'schiff')) {
      E.off.copy(kamPos).sub(S); E.nah = Math.min(60, altD * 0.01);
      return true;
    }
    for (let v = 0; v < 6; v++) {
      v2.copy(v4).sub(S); if (v2.lengthSq() < 1) v2.copy(OBEN); v2.normalize();
      v1.randomDirection().multiplyScalar(0.6).add(v2).normalize();
      const d = wahl(6, 14) * L;
      E.off.copy(v4).sub(S).addScaledVector(v1, d); E.nah = Math.min(60, d * 0.01);
      if (pruefe(E.subj !== 'schiff')) return true;
    }
    return false;
  }
  function baue(art, dauer, prio, anlass) {
    switch (art) {
      case 'tele': return bauTele(dauer, prio, anlass === 'abschuss' && offen.hatOrt ? 'welt' : zufall() < 0.45 ? 'ziel' : 'schiff')
        || bauTele(dauer, prio, 'schiff');
      case 'totale': return bauTotale(dauer, prio);
      case 'rumpf': return bauRumpf(dauer, prio, anlass === 'salve' || anlass === 'treffer' || zufall() < 0.4);
      case 'vorbei': return bauVorbei(dauer, prio);
      case 'schulter': return bauSchulter(dauer, prio);
      case 'crash': return bauCrash(dauer, prio, anlass);
    }
    return false;
  }

  // ---------------- Kamera- und Motivpunkt der laufenden Einstellung ----------------
  function kamPunkt(out) {
    const tau = t - E.start;
    if (E.modus === 'rumpf') return zuWelt(E.off, out);
    if (E.modus === 'ziel') {
      if (E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) return zielPos(E.idx, out).add(E.off);
      return out.copy(kamPos);
    }
    return out.copy(S).add(E.off).addScaledVector(E.drift, tau);
  }
  function subjPunkt(out) {
    zielWeg = false;
    if (E.subj === 'ziel') {
      if (E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) return zielPos(E.idx, out);
      zielWeg = true; return out.copy(subj); // WARUM letzter Punkt: der Kameramann hält drauf, wo es eben war
    }
    if (E.subj === 'welt') return out.copy(E.welt);
    if (E.modus === 'ziel') return zuWelt(v2.set(0, 0, 0), out); // Schulter: aufs Schiff
    zuWelt(E.lokal, out);
    if (E.blickZiel && E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) {
      // Hüllenkamera mit Angreifer: Blick vom Rumpfpunkt zum Angreifer hin drehen, höchstens 0,4 × halber senkrechter Bildwinkel
      kamPunkt(w3); w1.copy(out).sub(w3); const d = w1.length();
      if (d > 1e-6) {
        w1.divideScalar(d); zielPos(E.idx, w2).sub(w3).normalize();
        const c = Math.max(-1, Math.min(1, w1.dot(w2))), th = Math.acos(c), max = 0.4 * E.fov * G / 2;
        if (th > 1e-6) {
          const a = Math.min(th, max);
          w2.addScaledVector(w1, -c).normalize(); // senkrecht zu w1 in der Ebene (w1, Ziel)
          out.copy(w3).addScaledVector(w1, Math.cos(a) * d).addScaledVector(w2, Math.sin(a) * d);
        }
      }
    }
    return out;
  }

  // ---------------- Schnitt ----------------
  function schneide(art, grundText, anlass = '') {
    const prioE = anlass ? offen.prio : 0;
    let dauerArt = KINO.art[art].dauer, prio = KINO.prio.ruhe;
    const imBuendel = grundText === 'buendel';
    if (imBuendel) { dauerArt = KINO.buendel; prio = KINO.prio.buendel; }
    if (anlass) prio = Math.max(prio, prioE);
    let ok = baue(art, wahl(dauerArt[0], dauerArt[1]), prio, anlass);
    if (!ok) { // Ersatzliste (Recherche: verdeckt → 1 → 5 → 2)
      for (const e of ERSATZ) {
        if (e === art || (e === letzteArt && e !== 'totale')) continue;
        if (baue(e, wahl(KINO.art[e].dauer[0], KINO.art[e].dauer[1]), prio, '')) { ok = true; break; }
      }
    }
    if (!ok) bauTotale(wahl(4, 7), prio);
    if (anlass) { gewoehnt[anlass] = t; offen.prio = 0; offen.art = ''; }
    seitTotale = E.art === 'totale' ? 0 : seitTotale + 1;
    if (E.id >= 0) { zielHist.id[zielHist.i] = E.id; zielHist.t[zielHist.i] = t; zielHist.i = (zielHist.i + 1) % 16; }
    letzteArt = E.art; letzterSchnitt = t; artHist[artHistI] = E.art; artHistI = (artHistI + 1) % artHist.length;
    // Federn neu: Blick startet leicht daneben („sucht“ das Motiv), Zoom springt auf den Startwinkel
    kamPunkt(kamPos); hinaus(kamPos); subjPunkt(subj); subjVor.copy(subj); kamVor.copy(kamPos);
    const halb = Math.tan(Math.max(5, E.fov) * G / 2) * kamPos.distanceTo(subj);
    aimOff.randomDirection().multiplyScalar(Math.min(E.groesse * 0.15, halb * 0.15)); aimVel.set(0, 0, 0);
    if (E.crash) { if (erst || fovIst < 12 || fovIst > 20) fovIst = 15; crashT0 = t; }
    else fovIst = sollFov(0) * (E.zoomSuche ? 1.35 : 1);
    fovVel = 0; zoomFehler = 0; zoomUhr = wahl(0.8, 1.6); fokusT0 = t; verdecktSeit = 0;
    einstellung.nr++; einstellung.schnitte += erst ? 0 : 1; einstellung.grund = grundText; einstellung.art = E.art;
    einstellung.name = E.name; einstellung.start = t; einstellung.dauer = E.dauer; einstellung.prio = E.prio; einstellung.ziel = E.id;
    erst = false;
  }
  /** Treffer/Kollision → Bündel rumpf → vorbei (→ schulter) → Totale; Wrack → Totale. */
  function buendelFuer(a) {
    if (a === 'treffer' || a === 'kollision') {
      buendel.length = 0; buendel.push('rumpf', 'vorbei'); if (zufall() < 0.4) buendel.push('schulter'); buendel.push('totale');
    } else if (a === 'zerstoert') { buendel.length = 0; buendel.push('totale'); }
  }
  function naechsteArt(grundText) {
    // WARUM die Totale das Bündel kürzen darf: „spätestens jede 4. Einstellung eine Totale“ gilt auch im Bündel
    if (buendel.length && seitTotale >= KINO.totaleJede - 1 && buendel[0] !== 'totale') { buendel.length = 0; return ['totale', 'buendel', '']; }
    if (buendel.length) return [buendel.shift(), 'buendel', ''];
    const p = offen.art ? rest(offen.prio, t - offen.t) : 0;
    if (p > 15 && seitTotale < KINO.totaleJede - 1) { // Totale geht vor (das Ereignis bleibt offen und zerfällt)
      const a = offen.art; let art = AUFTAKT[a] ?? 'tele';
      buendelFuer(a);
      if (art === letzteArt) art = art === 'crash' ? 'rumpf' : 'crash';
      return [art, grundText, a];
    }
    if (seitTotale >= KINO.totaleJede - 1 && letzteArt !== 'totale') return ['totale', grundText, ''];
    // Ruhe: Totale/Tele im Wechsel, dazwischen Abwechslung (bei Gleichstand Zufall). WARUM Faktor 2,5 für Arten, die in
    // den letzten 8 Einstellungen fehlen: im Gefecht verdrängen Ereignisse die seltenen Arten (Schulter) sonst ganz
    let summe = 0;
    for (const k in RUHE_GEW) if (k !== letzteArt) summe += ruheGewicht(k);
    let r = zufall() * summe;
    for (const k in RUHE_GEW) { if (k === letzteArt) continue; if ((r -= ruheGewicht(k)) <= 0) return [k, grundText, '']; }
    return ['totale', grundText, ''];
  }
  const RUHE_GEW = { tele: 0.32, totale: 0.2, schulter: 0.26, vorbei: 0.11, rumpf: 0.11 };
  const artHist = ['', '', '', '', '', '', '', ''];
  let artHistI = 0;
  const ruheGewicht = (k) => RUHE_GEW[k] * (artHist.includes(k) ? 1 : 2.5);

  function regie(dt) {
    const alter = t - E.start;
    const pOffen = offen.art ? rest(offen.prio, t - offen.t) : 0;
    // Unterbrechen (Crash-Zoom) — auch mitten im Reißschwenk
    if (offen.art && offen.prio >= KINO.unterbrechen && t - offen.t < 0.5 && alter >= KINO.sperreHart && E.art !== 'crash'
      && t - letzteUnterbrechung >= KINO.unterbrechAbstand) {
      reiss.an = false; letzteUnterbrechung = t; letzterEreignisSchnitt = t;
      buendelFuer(offen.art); schneide('crash', 'unterbrechen', offen.art); return;
    }
    if (reiss.an) {
      if (t - reiss.t0 >= reiss.dauer) { reiss.an = false; reiss.nachT0 = t; reiss.nachDir = -reiss.dir; schneideNaechste(reiss.grund); }
      return;
    }
    if (alter < KINO.sperre) return;
    let g = '';
    if (alter >= E.dauer) g = 'ablauf';
    else if (verdecktSeit >= KINO.verdecktSchnitt) g = 'verdeckt';
    else if (sonneSeit >= KINO.verdecktSchnitt) g = 'sonne';
    else if (zielWeg) g = 'zielweg';
    else if (pOffen > KINO.faktor * rest(E.prio, alter) && (pOffen >= 60 || t - letzterEreignisSchnitt >= KINO.ereignisAbstand)) g = 'ereignis';
    if (!g) return;
    if (g === 'ereignis') letzterEreignisSchnitt = t;
    // Reißschwenk als Übergang (nicht bei Ereignissen ≥ 60: die sollen sofort kommen)
    if ((g === 'ablauf' || g === 'zielweg') && zufall() < KINO.reiss.anteil) {
      // Richtung, in der der Schwenk nicht durch die Sonne reißt; geht keine, wird hart geschnitten
      const d0 = zufall() < 0.5 ? 1 : -1, dir = reissSicher(d0) ? d0 : reissSicher(-d0) ? -d0 : 0;
      if (dir) { reiss.an = true; reiss.t0 = t; reiss.dauer = Math.max(KINO.reiss.dauer, 4 / hz); reiss.dir = dir; reiss.grund = g; return; }
    }
    schneideNaechste(g);
  }
  /** Reißschwenk in Richtung dir ohne Sonne im Bild? Geprüft an der UNGEWACKELTEN Lage des letzten Bildes (qBasis) —
   *  WARUM: sonst hinge die Entscheidung am Wackeln (Wackeln 0 muss dieselben Schnitte geben). Schrittweite ≤ Prüfkegel. */
  function reissSicher(dir) {
    const tanV = Math.tan(kamera.fov * G / 2), kegel = Math.atan(Math.hypot(tanV, tanV * KINO.aspect)) + KINO.sonne.halten + KINO.sonne.reissRand;
    const grenze = Math.cos(kegel), n = Math.ceil(KINO.reiss.winkel / kegel) + 1;
    w1.set(0, 1, 0).applyQuaternion(qBasis); // Drehachse von rotateY (Kamera-Hochachse)
    for (let k = 0; k <= n; k++) {
      qT.setFromAxisAngle(w1, dir * KINO.reiss.winkel * k / n);
      w2.set(0, 0, -1).applyQuaternion(qBasis).applyQuaternion(qT);
      if (w2.dot(SONNE_RICHTUNG) > grenze) return false;
    }
    return true;
  }
  function schneideNaechste(g) { const [art, gr, anlass] = naechsteArt(g); schneide(art, gr, anlass); }

  // ---------------- Ereignisse ----------------
  function ereignis(art, staerke = 1, ort = null) {
    let p = KINO.prio[art] ?? Math.round(Math.max(0, Math.min(1, staerke)) * 100);
    if (art === 'treffer') {
      p = staerke >= 0.66 ? KINO.prio.schwer : KINO.prio.treffer;
      trauma = Math.min(1, trauma + 0.25 + 0.6 * Math.min(1, staerke)); stossU = Math.max(stossU, 0.25 + 0.3 * Math.min(1, staerke));
    } else if (art === 'kollision') { trauma = Math.min(1, trauma + 0.8); stossU = Math.max(stossU, 0.5); }
    else if (art === 'zerstoert') { trauma = 1; stossU = 0.7; }
    if (p < KINO.unterbrechen && gewoehnt[art] !== undefined && t - gewoehnt[art] < KINO.gewoehnung) p *= KINO.gewoehnungFaktor;
    if (p < (offen.art ? rest(offen.prio, t - offen.t) : 0)) return;
    offen.art = art; offen.prio = p; offen.t = t; offen.hatOrt = !!ort;
    if (ort) offen.ort.set(ort.x, ort.y, ort.z);
  }
  function leseZaehler(dt) {
    if (zaehler.takt < gelTakt) { gelAbschuss = 0; gelTreffer = 0; gelSchaden = 0; warZerstoert = false; salveGel.fill(0); schadenFenster = 0; }
    // R35 Prüfer (Soll 1): die Regie ruht, solange weder Feed noch Kino-Ansicht sie aufrufen — beim Wiederaufruf NICHT den Stau
    // der Pause als Ereignis melden (Phantom-Treffer), sondern still auf den heutigen Stand setzen. Deckt auch einen Neustart
    // während der Ruhe ab, nach dem takt schon am alten Stand vorbeigelaufen ist. 30 Schritte = 0,5 s.
    else if (zaehler.takt - gelTakt > 30) {
      gelTakt = zaehler.takt; gelAbschuss = zaehler.abschuesse; gelTreffer = zaehler.trefferAmSchiff; gelSchaden = zaehler.schadenAmSchiff;
      warZerstoert = !!z.zerstoert; schadenFenster = 0;
      const tu = gefecht.flak?.tuerme;
      if (tu) for (let i = 0; i < tu.length && i < salveGel.length; i++) salveGel[i] = tu[i].schuesse;
      return;
    }
    gelTakt = zaehler.takt;
    if (zaehler.abschuesse > gelAbschuss) {
      const ring = gefecht.abschuesse, n = ring.length;
      ereignis('abschuss', 1, ring[(zaehler.abschuesse - 1) % n]);
      gelAbschuss = zaehler.abschuesse;
    }
    schadenFenster *= Math.exp(-dt / 0.5);
    if (zaehler.trefferAmSchiff > gelTreffer) {
      schadenFenster += zaehler.schadenAmSchiff - gelSchaden;
      const hpMax = gefecht.welt?.werte?.hpMax || 5000;
      ereignis('treffer', Math.min(1, schadenFenster / (0.03 * hpMax)));
    }
    gelTreffer = zaehler.trefferAmSchiff; gelSchaden = zaehler.schadenAmSchiff;
    if (z.zerstoert && !warZerstoert) ereignis('zerstoert', 1);
    warZerstoert = !!z.zerstoert;
    const tu = gefecht.flak?.tuerme;
    if (tu) for (let i = 0; i < tu.length && i < salveGel.length; i++) {
      if (tu[i].typ !== 'schwer') { salveGel[i] = tu[i].schuesse; continue; }
      if (tu[i].schuesse > salveGel[i]) ereignis('salve', 1, tu[i].muendungWelt);
      salveGel[i] = tu[i].schuesse;
    }
  }

  // ---------------- Bild ----------------
  function sollFov(tau) {
    if (E.art === 'tele' || E.crash) {
      if (E.crash && tau < 0.1) return 15;
      const d = kamPos.distanceTo(subj);
      const f = Math.max(E.crash ? 3.3 : KINO.fovMin, Math.min(E.crash ? 8 : 6, fitFov(E.groesse, d, E.fill)));
      return f * (1 + zoomFehler);
    }
    return E.fov * (1 + zoomFehler * 0.3);
  }
  function feder(dt, w, zeta) { // Vektorfeder aimOff → aimZiel, kleine Teilschritte (stabil auch bei 15 Hz)
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let k = 0; k < n; k++) {
      aimVel.x += (w * w * (aimZiel.x - aimOff.x) - 2 * zeta * w * aimVel.x) * h; aimOff.x += aimVel.x * h;
      aimVel.y += (w * w * (aimZiel.y - aimOff.y) - 2 * zeta * w * aimVel.y) * h; aimOff.y += aimVel.y * h;
      aimVel.z += (w * w * (aimZiel.z - aimOff.z) - 2 * zeta * w * aimVel.z) * h; aimOff.z += aimVel.z * h;
    }
  }
  function zoomFeder(dt, soll, w, zeta) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let k = 0; k < n; k++) { fovVel += (w * w * (soll - fovIst) - 2 * zeta * w * fovVel) * h; fovIst += fovVel * h; }
  }

  function aktualisiere(dt, lage) {
    dt = Math.max(0, Math.min(0.25, dt || 0));
    if (lage?.pos) S.copy(lage.pos); else S.copy(z.pos);
    if (lage?.rot) Q.copy(lage.rot); else Q.copy(z.rot);
    alpha = lage?.alpha ?? 1; hz = Math.max(5, Math.min(240, lage?.hz ?? (dt > 0 ? 1 / dt : 60)));
    t += dt;
    kugelnWelt();
    leseZaehler(dt);
    if (erst) schneide(naechsteArt('start')[0], 'start');
    else regie(dt);
    const tau = t - E.start, P = KINO.art[E.art];

    // Kamera-Ort
    if (E.modus === 'ziel') { // Schulter: folgt dem Angreifer mit ~0,2 s Verzug (relativ zum Angreifer geglättet)
      if (E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) {
        schulterSoll(v1); E.off.lerp(v1, 1 - Math.exp(-dt / 0.2));
      } else E.idx = -1; // weg: Kamera bleibt stehen
    }
    kamPunkt(kamPos); hinaus(kamPos);
    if (E.modus === 'ziel' && E.idx >= 0) E.off.copy(kamPos).sub(zielPos(E.idx, v1));
    subjPunkt(subj);
    // Nachführen: Blick = Motiv + Feder-Versatz; Ziel des Versatzes = −Relativtempo · Verspätung (relativ geglättet)
    if (dt > 0) {
      v1.copy(subj).sub(subjVor).sub(v2.copy(kamPos).sub(kamVor)).divideScalar(dt);
      const maxV = Math.tan(Math.max(fovIst, 3) * G * (E.art === 'rumpf' ? 0.1 : 0.35)) * kamPos.distanceTo(subj); // Rumpf: Schiff bleibt im Bild
      aimZiel.copy(v1).multiplyScalar(-P.verz);
      if (aimZiel.length() > maxV) aimZiel.setLength(maxV);
      feder(dt, 2 * Math.PI / 0.4, 0.65);
    }
    subjVor.copy(subj); kamVor.copy(kamPos);
    blick.copy(subj).add(aimOff);
    // Sichtlinie (Motiv außerhalb des Schiffs: auch durch den eigenen Rumpf)
    const sicht = frei(kamPos, subj, E.subj !== 'schiff' && E.modus !== 'ziel');
    verdecktSeit = sicht ? 0 : verdecktSeit + dt;

    // Zoom: Suche (Fehler, den der Kameramann verspätet korrigiert) + Crash-Zoom (schnelle Feder mit ~8 % Überschwingen)
    if (E.zoomSuche || E.crash) {
      zoomFehler *= Math.exp(-dt / 0.7);
      if ((zoomUhr -= dt) <= 0 && (!E.crash || tau > 0.8)) { zoomFehler = (zufall() < 0.5 ? -1 : 1) * wahl(0.06, 0.18); zoomUhr = wahl(1.2, 2.5); }
    }
    const crashW = hz >= 24 ? 20 : 11; // WARUM langsamer bei 15 Hz: 0,2 s wären 3 Bilder — das wirkte wie ein Schnitt
    zoomFeder(dt, sollFov(tau), E.crash && tau < 0.8 ? crashW : 4, E.crash ? 0.62 : 0.8);
    const fovAus = Math.max(KINO.fovMin, Math.min(KINO.fovMax, fovIst));

    // Wackel-Stärken (vor dem Ausrichten: der Sonnen-Rand rechnet sie mit ein)
    trauma = Math.max(0, trauma - dt * 2);
    const zf = E.art === 'tele' || E.crash ? Math.max(1, Math.min(2.5, 6 / fovAus)) : 1;
    const tief = P.tief * G * zf, mittel = P.mittel * G * zf, stoss = trauma * trauma * P.stoss * 2 * G;
    const fS = E.art === 'rumpf' ? 4.5 : 11; // Hüllenkamera: dumpfer Stoß 3–6 Hz, sonst 8–15 Hz
    const w = wackelRegler;
    const nachP = !reiss.an && t - reiss.nachT0 < 0.15 ? 1 - (t - reiss.nachT0) / 0.15 : 0;

    // Sonne: halber Bildwinkel über die Diagonale (deckt auch schmalere Fenster im kino-Modus ab). Nah dran (≥ 0,3 s) →
    // Schnitt wie „verdeckt“; bis dahin drückt der Kameramann den Blick knapp an der Sonne vorbei (nie ins Bild).
    const tanV = Math.tan(fovAus * G / 2), halbD = Math.atan(Math.hypot(tanV, tanV * KINO.aspect));
    w1.copy(blick).sub(kamPos); const bl = w1.length();
    let sonneNah = false;
    if (bl > 1e-6) {
      w1.divideScalar(bl);
      const c = w1.dot(SONNE_RICHTUNG);
      sonneNah = c > Math.cos(halbD + KINO.sonne.schnitt);
      const grenze = Math.min(Math.PI * 0.9, halbD + KINO.sonne.halten + w * 1.5 * (tief + mittel + stoss) + KINO.reiss.nach * nachP * nachP);
      if (c > Math.cos(grenze)) {
        w2.copy(w1).addScaledVector(SONNE_RICHTUNG, -c);
        if (w2.lengthSq() < 1e-10) { w2.copy(OBEN).applyQuaternion(Q); w2.addScaledVector(SONNE_RICHTUNG, -SONNE_RICHTUNG.dot(w2)); }
        w2.normalize();
        blick.copy(kamPos).addScaledVector(SONNE_RICHTUNG, Math.cos(grenze) * bl).addScaledVector(w2, Math.sin(grenze) * bl);
      }
    }
    sonneSeit = sonneNah ? sonneSeit + dt : 0;

    // Ausrichtung + Wackeln
    kamera.position.copy(kamPos);
    if (E.rumpfHoch) kamera.up.copy(OBEN).applyQuaternion(Q); else kamera.up.copy(E.hoch);
    kamera.lookAt(blick);
    qBasis.copy(kamera.quaternion);
    if (reiss.an) { const p = Math.min(1, (t - reiss.t0) / reiss.dauer); kamera.rotateY(reiss.dir * KINO.reiss.winkel * p * p); }
    else if (nachP > 0) kamera.rotateY(reiss.nachDir * KINO.reiss.nach * nachP * nachP);
    let yaw = 0, nick = 0, roll = 0;
    if (w > 0) {
      yaw = w * (tief * glatt(t * 0.7, 1) + mittel * band(5, 2) + stoss * band(fS, 3));
      nick = w * (tief * glatt(t * 0.55, 4) + mittel * band(6, 5) + stoss * band(fS * 1.1, 6));
      roll = w * 0.5 * (tief * glatt(t * 0.4, 7) + stoss * band(fS * 0.9, 8));
      kamera.rotateY(yaw); kamera.rotateX(nick); kamera.rotateZ(roll);
    }
    einstellung.wackel = Math.hypot(yaw, nick, roll);
    // Bildwinkel + Nahgrenze (WARUM Nahgrenze mit dem Abstand: Tele auf 5 km mit near 1 → Z-Flimmern am Rumpf)
    const nah = E.modus === 'ziel' ? E.nah : Math.max(0.5, Math.min(E.nah, kamPos.distanceTo(subj) * 0.05));
    if (Math.abs(kamera.fov - fovAus) > 1e-4 || Math.abs(kamera.near - nah) > 1e-3) { kamera.fov = fovAus; kamera.near = nah; kamera.updateProjectionMatrix(); }
    kamera.updateMatrixWorld();

    // Fokus-Ersatz: Suchen nach dem Schnitt, Crash-Zoom unscharf, Treffer-Stoß
    stossU = Math.max(0, stossU - dt * 1.5);
    const fs = t - fokusT0, fc = t - crashT0;
    const suche = fs < 0.5 ? 0.45 * (1 - fs / 0.5) * (0.7 + 0.3 * Math.sin(fs * 25)) : 0;
    const crashU = E.crash && fc < 0.55 ? 0.8 * (1 - fc / 0.55) : 0;
    unschaerfe = Math.min(1, Math.max(suche, crashU, stossU));

    einstellung.alter = tau; einstellung.verdeckt = !sicht; einstellung.zielWeg = zielWeg; einstellung.fov = fovAus;
    einstellung.sonne = sonneNah; einstellung.reiss = reiss.an || nachP > 0;
  }

  return {
    kamera, aktualisiere, ereignis, einstellung,
    get name() { return E.name; },
    get unschaerfe() { return unschaerfe; },
    setzeWackeln(w) { wackelRegler = Math.max(0, Math.min(2, +w || 0)); },
    get wackeln() { return wackelRegler; },
  };
}
