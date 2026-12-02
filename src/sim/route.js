// ZWECK: Wegpunkt-Route des Kapitäns (R24, Nutzer: „das macht der Kapitän an seinem Lagetisch per Wegpunkte … das
//        Navigationssystem von Battlestar Galactica Deadlock übernehmen, nur fortlaufend“) — Routenführung für die
//        Zentrale (src/sim/zentrale.js) und die Bahn-Vorhersage für den Lagetisch. Rein: kein DOM, kein Zufall.
// LIEFERT: ROUTE (alle Zahlen) · PHASEN (Code je Phase, Prüfsumme) · erstelleRoute() · setzeRoute(r, punkte) ·
//          kopiereRoute(ziel, quelle) · fuehre(r, z, werte, vorgabe, steuer, dt) → Ereignis-Bits ·
//          erstelleVorhersage() → { n, pos, art, ankunft } · erstelleVorhersager() → vorhersage(aus, quelle) → aus
//   r = { anzahl, punkte [ROUTE_MAX × { x, y, z, ausrichtung }], ziel, folgt, phase ('leer'|'fahrt'|'ausrichten'|'halten'),
//         restWeg (m), restZeit (s, −1 = unbekannt: Fahrtstufe Halt), drossel (0..1), endPeilung (rad, intern: Soll-Bug
//         beim Ausrichten/Halten), gemeldet (Index des zuletzt erreichten Zwischenpunkts, −1),
//         kette (abgeleiteter Rechenspeicher: Eckenfahrt + Restweg je Punkt — nicht anzeigen, nicht senden) }
//   vorgabe = { stufeHebel (Fahrtstufe als Hebel, ≥ 0), hebelMax, drehFaktor } (aus zentrale.wirkung / Navigator)
//   steuer  = { lenkt, faehrt, gieren, nicken, rollen, hebel, stopp, daempfer } (Teilbefehl wie zentrale.wirkung.steuer;
//             daempfer = true: Trägheitsdämpfer muss an sein — gefecht.js schaltet ihn ein, wenn er aus ist)
//   Ereignis-Bits: 1 Zwischenpunkt erreicht (r.gemeldet) · 2 letzter Punkt erreicht (→ ausrichten) · 4 halten erreicht
// FÜHRUNG (je Schritt):
//   - Richtung: auf den angeflogenen Punkt, Steigwinkel auf ROUTE.steigMax gekappt (steilere Punkte → flacherer Anflug,
//     das Schiff schraubt sich hin; Fangradius gilt in 3D). Regler = derselbe P-D wie der Navigator-Autopilot, Rolle
//     waagerecht (R27: greift die Kurvenneigung des Schiffs, sendet die Route rollen = 0 und das Schiff neigt sich in die
//     Kurve). WARUM auf den Punkt statt auf eine Linie: die Linie „springt“ nicht, wenn der Kapitän die Route ändert.
//   - Sollfahrt = min(Fahrtstufe, Bremskurve zum nächsten Eckpunkt, Kurvengrenze):
//       Bremskurve: Weg (v²−v₁²)/(2a) + (v−v₁)·τ ≤ Rest (a = bremsAnteil·aRueck, τ = Trägheit von Hebel + Dämpfer)
//       Ecken: v_ecke = ω·k·L / tan(φ/2) (Bogen tangential an beide Schenkel, Tangentenlänge L = Fangradius),
//              rückwärts über die Route verkettet (kurze Schenkel bremsen schon die Ecke davor).
//       Kurvengrenze (gegen KREISEN): Punkt unter Peilfehler θ und Abstand d ist auf einem Kreis mit r = d/(2·sin θ)
//              erreichbar → v ≤ ω·k·d/(2·sin θ); hinter dem Schiff (θ > 90°) gilt sin θ = 1 (v ≤ ω·k·d/2 erreicht
//              JEDEN Punkt — das Schiff wendet langsam fast auf der Stelle statt den Punkt zu umkreisen).
//   - Hebel: Sollfahrt/vMax, deadbeat auf den Hebel (eine Schrittweite); steuer.daempfer = true verlangt den Dämpfer.
//   - Zwischenpunkt erreicht: Abstand < L. Letzter Punkt: Abstand < fangEnde und Fahrt < vEnde → ausrichten (Hebel 0,
//     Bug auf ausrichtung bzw. heutige Peilung, Nase waagerecht) → halten (Abtrift > haltRadius → zurück zum Punkt).
//   - Fahrtstufe Zurück (−1) zählt auf der Route wie Halt: WARUM: die Führung fliegt Bug voraus; rückwärts auf einer
//     Route hieße, mit dem Heck zu zielen — „Zurück“ heißt für den Navigator hier „nicht weiter vorrücken“.
// VORHERSAGE: eigene Kopie des Flugmodells (erstelleSchiffSim) + Kopie der Route, dieselbe Führung und dieselbe
//   Mischung wie sim/gefecht.js (Ruder × drehFaktor, Hebel ≤ hebelMax, Dämpfer ein, keine Spielereingabe), Schritt 1/60 s.
//   Abtastung alle ROUTE.abtastung s (Punkt k = Zeitpunkt k·0,5 s, Punkt 0 = jetzt), bis VORHER_MAX Punkte oder halten.
//   art[k] = 0 fliegbar · 1 gedrosselt (min drossel im Abschnitt < drosselGelb) · 2 Ziel in der Vorhersagezeit nicht
//   erreicht (alles nach dem letzten erreichten Punkt). ankunft[i] = s bis Punkt i, sonst NaN. Kollisionen ignoriert.
// REGEL: kein DOM, kein Math.random; keine neuen Objekte in fuehre() und in der Vorhersage-Schleife; die Vorhersage
//        ändert nichts außer ihrem eigenen Vorrat und `aus` (deterministisch: gleiche Eingabe → gleiche Bahn).
import { erstelleSchiffSim, kopiereZustand, neigungsGewicht } from './schiff.js';
import { zuSchiff, zuWelt } from './ki/schiffsrahmen.js';
import { SCHIFF } from './werte.js';
import { ROUTE_MAX, VORHER_MAX, HOEHE_MAX } from '../netz/stationsbefehle.js';

export const ROUTE = {
  // P-D-Regler (gleiche Zahlen wie ZENTRALE.kp/kd/brems — WARUM Kopie: zentrale.js importiert route.js, nicht umgekehrt)
  kp: 1.2, kd: 0.6, brems: 0.55,
  bremsAnteil: 0.75,   // geplante Verzögerung = 75 % von aRueck — Reserve für Kurven und Hebel-Verzug
  traegheit: 1.2,      // s: Verzug Fahrt hinter Sollfahrt (Dämpfer-Regler 1/1,2 s + Rest); Messung Messflug 1
  kurve: 0.7,          // Sicherheitsfaktor auf die Drehrate (Drehbeschleunigung braucht Anlauf)
  fangMin: 40, fangMax: 150, fangZeit: 3, // m, m, s: Fangradius Zwischenpunkt = Fahrtstufe·3 s, geklemmt
  fangEnde: 25, vEnde: 2, // m, m/s: letzter Punkt erreicht
  ausrichtWinkel: 0.02, ausrichtDreh: 0.01, ausrichtV: 1, // rad (≈ 1,1°), rad/s, m/s: Ausrichtung fertig
  haltRadius: 80,      // m: weiter abgetrieben (Rammstoß) → Punkt erneut anfliegen
  steigMax: HOEHE_MAX, // rad: steilster Anflug (wie beim Navigator-Kurs)
  dt: 1 / 60, abtastung: 0.5, drosselGelb: 0.9,
};
export const PHASEN = { leer: 0, fahrt: 1, ausrichten: 2, halten: 3 };

const TAU = 2 * Math.PI;
const klemme = (x, a, b) => (x < a ? a : x > b ? b : x);
const norm = (w) => ((w % TAU) + TAU) % TAU;

export function erstelleRoute() {
  return {
    anzahl: 0, punkte: Array.from({ length: ROUTE_MAX }, () => ({ x: 0, y: 0, z: 0, ausrichtung: null })),
    ziel: 0, folgt: false, phase: 'leer', restWeg: 0, restZeit: 0, drossel: 1, endPeilung: 0, gemeldet: -1,
    // Eckenkette (abgeleitet, kein eigener Zustand): v[i] = Höchstfahrt am Fangradius von Punkt i ≥ 1 (Anflug von i−1).
    // WARUM gespeichert: hängt nur an Punkten, Fahrtstufe, Drehrate und Bremswert — jeden Schritt neu kostete die
    // Vorhersage bei 8 Ecken 3,4 ms (Messung R24). Gleiche Rechnung → gleiche Bits wie ohne Speicher.
    kette: { v: new Float64Array(ROUTE_MAX), rest: new Float64Array(ROUTE_MAX), gueltig: false, vStufe: NaN, omega: 0, a: 0 },
  };
}

/** Neue Route (ersetzt die alte ganz; [] = leer). folgt setzt der Aufrufer. ausrichtung → [0, 2π). */
export function setzeRoute(r, punkte) {
  const n = Math.min(punkte?.length ?? 0, ROUTE_MAX);
  for (let i = 0; i < ROUTE_MAX; i++) {
    const p = r.punkte[i], q = i < n ? punkte[i] : null;
    p.x = q ? q.x : 0; p.y = q ? q.y : 0; p.z = q ? q.z : 0;
    p.ausrichtung = q && q.ausrichtung !== null && q.ausrichtung !== undefined ? norm(q.ausrichtung) : null;
  }
  r.anzahl = n; r.ziel = 0; r.phase = n ? 'fahrt' : 'leer';
  r.restWeg = 0; r.restZeit = 0; r.drossel = 1; r.endPeilung = 0; r.gemeldet = -1; r.kette.gueltig = false;
  return r;
}

export function kopiereRoute(ziel, q) {
  for (let i = 0; i < ROUTE_MAX; i++) Object.assign(ziel.punkte[i], q.punkte[i]);
  ziel.anzahl = q.anzahl; ziel.ziel = q.ziel; ziel.folgt = q.folgt; ziel.phase = q.phase; ziel.restWeg = q.restWeg;
  ziel.restZeit = q.restZeit; ziel.drossel = q.drossel; ziel.endPeilung = q.endPeilung; ziel.gemeldet = q.gemeldet;
  ziel.kette.gueltig = false;
  return ziel;
}

/** Höchstfahrt, aus der man auf dem Weg s mit Verzögerung a und Verzug tau noch auf v1 kommt. */
function bremsFahrt(v1, s, a, tau) {
  if (s <= 0) return v1;
  const c = v1 * v1 / (2 * a) + v1 * tau + s;
  return a * (-tau + Math.sqrt(tau * tau + 2 * c / a));
}

/** P-D über die Drehrate (wie zentrale.js achse): Fehler (rad), Ist-Rate, Höchstrate M, Drehbeschleunigung B → −1..1. */
function achse(fehler, ist, M, B) {
  const e = Math.abs(fehler);
  const rate = Math.sign(fehler) * Math.min(M, ROUTE.kp * e, Math.sqrt(2 * B * ROUTE.brems * e));
  return klemme((rate + ROUTE.kd * (rate - ist)) / M, -1, 1);
}

// Vorlagen (keine neuen Objekte je Schritt) — WARUM modulweit: werden in jedem Aufruf vollständig neu belegt
const tD = { x: 0, y: 0, z: 0 }, tL = { x: 0, y: 0, z: 0 }, tU = { x: 0, y: 0, z: 0 }, tN = { x: 0, y: 0, z: 0 };
const BUG = { x: 0, y: 0, z: 1 }, OBEN = { x: 0, y: 1, z: 0 };
const DREH_STD = SCHIFF.drehMax, BESCHL_STD = SCHIFF.drehBeschl;
const TAN_STEIG = Math.tan(ROUTE.steigMax), COS_AUSRICHT = Math.cos(ROUTE.ausrichtWinkel);

// WARUM sqrt statt Math.hypot: hypot ist in V8 mehrfach langsamer — fuehre() läuft in der Vorhersage 7200-mal (Messung R24)
const l3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z), l2 = (x, y) => Math.sqrt(x * x + y * y);
const abstand = (p, q) => l3(q.x - p.x, q.y - p.y, q.z - p.z);
/** tan(φ/2) des Ablenkwinkels φ an Punkt b (Weg a → b → c): 0 = geradeaus, ∞ = Kehre.
 *  WARUM nicht acos + tan: tan(φ/2) = |u×v| / (|u|·|v| + u·v) ist dasselbe ohne zwei teure Winkelfunktionen. */
function tanHalbeAblenkung(ax, ay, az, b, c) {
  const ux = b.x - ax, uy = b.y - ay, uz = b.z - az, vx = c.x - b.x, vy = c.y - b.y, vz = c.z - b.z;
  const lulv = l3(ux, uy, uz) * l3(vx, vy, vz);
  if (lulv < 1e-12) return 0;
  const kreuz = l3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), nenner = lulv + ux * vx + uy * vy + uz * vz;
  return nenner > 1e-12 * lulv ? kreuz / nenner : Infinity;
}

const ERG = { sin: 0, cos: 1, rolle: 0 };
/** Bug auf die Weltrichtung tD drehen (Rolle waagerecht); schreibt gieren/nicken/rollen.
 *  → ERG { sin, cos (des Peilfehlers θ zwischen Bug und tD), rolle (rad) }. */
function lenke(z, W, f, s) {
  const d = zuSchiff(z, tD, tL);
  const lq = l2(d.x, d.y), ld = Math.sqrt(lq * lq + d.z * d.z) || 1;
  ERG.sin = lq / ld; ERG.cos = d.z / ld;
  const u = zuSchiff(z, OBEN, tU);
  const fR = Math.atan2(u.x, u.y);
  const M = W.drehMax ?? DREH_STD, B = W.drehBeschl ?? BESCHL_STD, dr = z.dreh ?? tU;
  // R27: solange die Kurvenneigung des Schiffs greift, übernimmt sie die Rolle (neigt in Kurven, sonst waagerecht) —
  // WARUM rollen = 0: jeder Rollbefehl schaltet sie ab; der Waagerecht-Regler hier würde die Neigung wegregeln
  const neigt = neigungsGewicht(z, W) > 0;
  // Peilung und Drehraten dann im WAAGERECHTEN Rahmen (Schiffsrahmen um die Neigung zurückgerollt) — WARUM: im geneigten
  // Rahmen erscheint ein waagerechtes Ziel seitlich „oben“; die Route nickte dann hoch (gemessen R27: Nase +3,9°,
  // Neigung 10,4° statt ≤ 10°). Ohne Neigung (c = 1, sn = 0) wie bisher.
  let dx = d.x, rx = dr.x, ry = dr.y;
  if (neigt) {
    const lu = l2(u.x, u.y), c = u.y / lu, sn = -u.x / lu;
    dx = d.x * c + d.y * sn;
    rx = dr.x * c + dr.y * sn; ry = dr.y * c - dr.x * sn;
  }
  const fG = Math.atan2(dx, d.z);            // > 0: Ziel links → gieren +
  // R33 (Nutzer: „das Schiff geht teilweise hoch und runter, es soll immer auf einer Ebene sein“): Nickfehler gegen die
  // WELT-Waagerechte (Soll-Steigwinkel − Ist-Nasenwinkel) statt im Schiffsrahmen. WARUM: lag der Punkt HINTER dem Schiff,
  // erschien er bei leicht gesenkter Nase im Schiffsrahmen „unten“ → das Schiff nickte weiter runter (Mitkopplung; Messung:
  // Nase −48°, 158 m Höhenverlust beim Wenden, seit R24).
  const nase = zuWelt(z, BUG, tN);
  const fN = Math.atan2(tD.y, l2(tD.x, tD.z)) - Math.asin(klemme(nase.y, -1, 1)); // > 0: Nase hoch → nicken +
  // WARUM M·f: gefecht.js multipliziert das Ruder mit drehFaktor — so ergibt sich trotzdem die gewollte Rate
  s.gieren = achse(fG, ry, M.gieren * f, B.gieren);
  s.nicken = achse(fN, -rx, M.nicken * f, B.nicken);
  s.rollen = neigt ? 0 : achse(-fR, dr.z, M.rollen * f, B.rollen);
  s.lenkt = true;
  ERG.rolle = fR;
  return ERG;
}

/** Höchstfahrt am Fangradius von Punkt i (Anflug von vor, weiter nach i+1, dort höchstens vNach). */
function ecke(r, i, vor, vNach, omega, L, vStufe, a, tau) {
  const p = r.punkte[i], n = r.punkte[i + 1];
  const th = tanHalbeAblenkung(vor.x, vor.y, vor.z, p, n);
  const vKnick = th < 5e-4 ? Infinity : omega * L / th;
  const weg = abstand(p, n) - (i + 1 === r.anzahl - 1 ? 0 : L); // ab dem Fangradius von p bis zu dem von n
  return Math.min(vKnick, vStufe, bremsFahrt(vNach, weg, a, tau));
}

/**
 * Hebel-Befehl für die Sollfahrt (deadbeat auf den Hebel: eine Schrittweite). Dazu steuer.daempfer = true — WARUM:
 * ohne Trägheitsdämpfer baut nichts die Seitendrift ab, das Schiff käme nie zum Stehen (Messung R24: 330 m daneben,
 * 53 m/s). Die Route verlangt den Dämpfer; gefecht.js schaltet ihn dann ein (Wunsch an die Projektleitung).
 */
function gibFahrt(z, W, vSoll, kappe, s, dt) {
  const soll = klemme(vSoll / W.vMax, 0, kappe);
  s.hebel = klemme((soll - (z.hebel ?? 0)) / ((W.hebelRate ?? 0.35) * dt), -1, 1);
  s.faehrt = true; s.daempfer = true;
}

/**
 * Ein Führungsschritt: schreibt steuer, aktualisiert r (ziel, phase, drossel, restWeg, restZeit). → Ereignis-Bits.
 * Ohne Punkte / Phase leer: steuer bleibt aus (lenkt = faehrt = false).
 */
export function fuehre(r, z, W, vorgabe, s, dt = ROUTE.dt) {
  s.lenkt = false; s.faehrt = false; s.stopp = false; s.daempfer = false; s.gieren = s.nicken = s.rollen = s.hebel = 0;
  if (r.anzahl === 0 || r.phase === 'leer' || !z?.rot) { r.drossel = 1; return 0; }
  const R = ROUTE, f = vorgabe.drehFaktor ?? 1, M = W.drehMax ?? DREH_STD;
  const omega = Math.min(M.gieren, M.nicken) * f * R.kurve;
  const kappe = Math.max(0, Math.min(vorgabe.stufeHebel, vorgabe.hebelMax ?? 1));
  const vStufe = kappe * W.vMax;
  const a = R.bremsAnteil * W.aRueck, tau = R.traegheit;
  const L = klemme(vStufe * R.fangZeit, R.fangMin, R.fangMax);
  const last = r.anzahl - 1, pos = z.pos;
  const vl = zuSchiff(z, z.vel, tU), vBetrag = l3(vl.x, vl.y, vl.z);
  let ereignis = 0;

  if (r.phase === 'halten' && abstand(pos, r.punkte[last]) > R.haltRadius) r.phase = 'fahrt';
  if (r.phase === 'fahrt') {
    while (r.ziel < last && abstand(pos, r.punkte[r.ziel]) < L) { r.gemeldet = r.ziel; r.ziel++; ereignis |= 1; }
    if (r.ziel > last) r.ziel = last;
    const q = r.punkte[r.ziel], d = abstand(pos, q);
    if (r.ziel === last && d < R.fangEnde && vBetrag < R.vEnde) {
      r.phase = 'ausrichten'; ereignis |= 2;
      const b = zuWelt(z, BUG, tL);
      r.endPeilung = q.ausrichtung ?? norm(Math.atan2(-b.x, b.z)); // ohne Vorgabe: heutige Peilung, Nase waagerecht
    } else {
      // Bremskurve zum angeflogenen Punkt. Ecken rückwärts verketten: kette.v[i] = höchste Fahrt beim Erreichen des
      // Fangradius von Punkt i. WARUM nur nah genug: bremsFahrt wächst mit v1 — reicht schon v1 = 0 für die volle
      // Fahrtstufe, ändert die Kette nichts am Ergebnis (bitgleich), kostet aber Rechenzeit.
      const K = r.kette;
      if (!K.gueltig) { // Restweg ab Punkt i (Summe der Schenkel) — fest, solange die Route steht
        K.rest[last] = 0;
        for (let i = last - 1; i >= 0; i--) K.rest[i] = K.rest[i + 1] + abstand(r.punkte[i], r.punkte[i + 1]);
        K.gueltig = true; K.vStufe = NaN; // NaN ≠ alles → Eckenkette neu
      }
      let vBrems = bremsFahrt(0, r.ziel === last ? d : d - L, a, tau);
      if (r.ziel < last && vBrems < vStufe) {
        if (K.vStufe !== vStufe || K.omega !== omega || K.a !== a) {
          K.v[last] = 0;
          for (let i = last - 1; i >= 1; i--) K.v[i] = ecke(r, i, r.punkte[i - 1], K.v[i + 1], omega, L, vStufe, a, tau);
          K.vStufe = vStufe; K.omega = omega; K.a = a;
        }
        // die Ecke am angeflogenen Punkt mit dem Schiff als Vorgänger (ändert sich jeden Schritt)
        vBrems = bremsFahrt(ecke(r, r.ziel, pos, K.v[r.ziel + 1], omega, L, vStufe, a, tau), d - L, a, tau);
      }
      // Richtung mit gekapptem Steigwinkel
      let dx = q.x - pos.x, dy = q.y - pos.y, dz = q.z - pos.z, h = l2(dx, dz);
      if (h < 1e-3) { const b = zuWelt(z, BUG, tL); const hb = l2(b.x, b.z) || 1; dx = b.x / hb * 1e-3; dz = b.z / hb * 1e-3; h = 1e-3; }
      const dyMax = h * TAN_STEIG;
      tD.x = dx; tD.y = klemme(dy, -dyMax, dyMax); tD.z = dz;
      const e = lenke(z, W, f, s);
      const sinT = e.cos < 0 ? 1 : e.sin; // hinter dem Schiff (θ > 90°): sin θ = 1, siehe Kopf
      const vKurve = sinT > 1e-6 ? omega * d / (2 * sinT) : Infinity;
      const vSoll = Math.min(vStufe, vBrems, vKurve);
      gibFahrt(z, W, vSoll, kappe, s, dt);
      r.drossel = vStufe > 0 ? Math.min(1, vSoll / vStufe) : 1;
      const rest = d + K.rest[r.ziel];
      r.restWeg = rest;
      r.restZeit = vStufe > 0.5 ? rest / vStufe : -1;
      return ereignis;
    }
  }
  // ausrichten / halten: stehen bleiben, Bug auf endPeilung, Nase waagerecht
  tD.x = -Math.sin(r.endPeilung); tD.y = 0; tD.z = Math.cos(r.endPeilung);
  const e = lenke(z, W, f, s);
  gibFahrt(z, W, 0, kappe, s, dt);
  r.drossel = 1; r.restWeg = abstand(pos, r.punkte[last]); r.restZeit = 0;
  if (r.phase === 'ausrichten') {
    const dr = z.dreh ?? tU;
    if (e.cos > COS_AUSRICHT && Math.abs(e.rolle) < 0.05 && l3(dr.x, dr.y, dr.z) < R.ausrichtDreh && vBetrag < R.ausrichtV) {
      r.phase = 'halten'; ereignis |= 4;
    }
  }
  return ereignis;
}

// ---------------- Vorhersage ----------------
export function erstelleVorhersage() {
  return { n: 0, pos: new Float32Array(3 * VORHER_MAX), art: new Uint8Array(VORHER_MAX), ankunft: new Float32Array(ROUTE_MAX).fill(NaN) };
}

/**
 * Vorhersager mit eigenem Vorrat (Schiffs-Sim, Route, Steuer). vorhersage(aus, quelle) mit
 * quelle = { route, punkte (null = route ab ihrem ziel), z (Schiffszustand), werte, stufeHebel, hebelMax, drehFaktor }.
 */
export function erstelleVorhersager() {
  let sim = null;
  const r = erstelleRoute();
  const st = { lenkt: false, faehrt: false, gieren: 0, nicken: 0, rollen: 0, hebel: 0, stopp: false, daempfer: false };
  const bf = { hebel: 0, gieren: 0, nicken: 0, rollen: 0, quer: 0, hoch: 0, stopp: false, nachbrenner: false, daempferUmschalten: false };
  const vorgabe = { stufeHebel: 0, hebelMax: 1, drehFaktor: 1 };

  return function vorhersage(aus, q) {
    const A = aus.ankunft;
    A.fill(NaN); aus.n = 0;
    if (!q.z?.rot) return aus;
    if (q.punkte) { setzeRoute(r, q.punkte); r.folgt = true; } else kopiereRoute(r, q.route);
    if (r.anzahl === 0 || r.phase === 'leer') return aus;
    const W = q.werte ?? SCHIFF;
    // R27: Rechen-Kopie ohne z.neigung (spart Rechenzeit, Flug gleich)
    if (!sim) sim = erstelleSchiffSim(W, { anzeige: false }); else if (sim.werte !== W) sim.setzeWerte(W);
    kopiereZustand(sim.z, q.z);
    vorgabe.stufeHebel = q.stufeHebel; vorgabe.hebelMax = q.hebelMax ?? 1; vorgabe.drehFaktor = q.drehFaktor ?? 1;
    const f = vorgabe.drehFaktor, dt = ROUTE.dt, je = Math.round(ROUTE.abtastung / dt);
    const z = sim.z, P = aus.pos, last = r.anzahl - 1;
    if (r.phase !== 'fahrt') A[last] = 0;
    P[0] = z.pos.x; P[1] = z.pos.y; P[2] = z.pos.z; aus.art[0] = 0; aus.n = 1;
    let k = 0, minDrossel = 1, letzteAnkunft = r.phase === 'fahrt' ? 0 : -1, fertig = r.phase === 'halten';
    while (!fertig && aus.n < VORHER_MAX) {
      const e = fuehre(r, z, W, vorgabe, st, dt);
      k++;
      const t = k * dt;
      if (e & 1) { A[r.gemeldet] = t; letzteAnkunft = aus.n; }
      if (e & 2) { A[last] = t; letzteAnkunft = -1; }
      if (e & 4) fertig = true;
      // Mischung wie sim/gefecht.js (keine Spielereingabe)
      bf.gieren = st.lenkt ? st.gieren * (f < 1 ? f : 1) : 0;
      bf.nicken = st.lenkt ? st.nicken * (f < 1 ? f : 1) : 0;
      bf.rollen = st.lenkt ? st.rollen * (f < 1 ? f : 1) : 0;
      bf.hebel = st.faehrt ? st.hebel : 0;
      bf.daempferUmschalten = st.daempfer && !z.daempfer;
      if (z.hebel > vorgabe.hebelMax) z.hebel = vorgabe.hebelMax;
      sim.schritt(dt, bf);
      minDrossel = Math.min(minDrossel, r.drossel);
      if (k % je === 0 || fertig) {
        const i = aus.n;
        P[3 * i] = z.pos.x; P[3 * i + 1] = z.pos.y; P[3 * i + 2] = z.pos.z;
        aus.art[i] = minDrossel < ROUTE.drosselGelb ? 1 : 0;
        aus.n++; minDrossel = 1;
      }
    }
    // Endpunkt nicht erreicht → alles nach dem letzten erreichten Punkt rot
    if (letzteAnkunft >= 0 && Number.isNaN(A[last])) for (let i = Math.max(1, letzteAnkunft); i < aus.n; i++) aus.art[i] = 2;
    return aus;
  };
}
