// ZWECK: Flugmodell des Spielerschiffs (reine Simulation, fester Schritt).
// LIEFERT: erstelleSchiffSim(werte?) → { z (Zustand), werte, schritt(dt, befehl), zuruecksetzen(), setzeWerte(w),
//          lage(alpha, pos, rot) } · lokaleGeschwindigkeit(z, ziel?) · kopiereZustand(ziel, quelle) (R24, Vorhersage)
//          · NEIGUNG (Reglerzahlen) · neigungsGewicht(z, werte) → 0..1 (R27: greift die Kurvenneigung? für Autopiloten)
//          · neigungAus(rot) → rad (R27: Neigung einer beliebigen, z. B. interpolierten Lage — für die Grafik)
//   befehl = { hebel: -1..1 (Schubhebel bewegen), stopp, gieren, nicken, rollen: -1..1, quer, hoch: -1..1,
//              nachbrenner: bool, daempferUmschalten: bool }
//   z = { pos, vel (Welt, m/s), rot (Quaternion), dreh (lokal, rad/s: x=nicken, y=gieren, z=rollen),
//         hebel, daempfer, nachbrenner (0..1 geglättet), schub (lokal, −1..1 je Achse, für Düsen-Effekte),
//         drehSchub (lokal, −1..1, für Steuerdüsen), hp (0..werte.hpMax), zerstoert (bool),
//         neigung (rad, R27: Ist-Rolle gegen die Welt-Waagerechte, + = Backbord tiefer; nach jedem Schritt aktuell,
//                  bei genau senkrechtem Bug 0, bei steilem Bug unzuverlässig; nur lesen) }
// REGEL: Kein DOM, kein Renderer, kein Math.random → läuft in Node-Tests und später auf einem Server (Koop).
//        Der Befehl ist das, was später die Steuer-Station über das Netz schickt.
//        Wer z.hp senkt (Kollision, später Waffen), darf z.zerstoert setzen; schritt() setzt es spätestens bei hp ≤ 0.
// WRACK: zerstoert → Befehle wirkungslos, kein Antrieb, Schiff treibt und taumelt weiter; zuruecksetzen() füllt auf.
// VORZEICHEN: dreh.y > 0 = Nase nach links (Richtung +X), dreh.x > 0 = Nase runter, dreh.z > 0 = Rolle nach rechts.
// KURVENNEIGUNG (R27, Nutzer: „Wenn das Schiff eine Kurve fliegt, soll es sich auch etwas neigen“): mit Dämpfer, ohne
//   Rolleingabe (rollen = 0) und nahe der Waagerechten (|neigung| < NEIGUNG.grenze) regelt das Schiff seine Rolle auf
//   Soll = werte.kurvenNeigung · (dreh.y / drehMax.gieren) — Backbordkurve → Backbord tiefer, ohne Kurve → zurück auf 0.
//   Regler: Soll-Rollrate kp·Fehler (mit Bremsgrenze wie die Autopiloten), Rollrate mit kr nachgeführt; kr = 4·kp =
//   aperiodischer Grenzfall (kein Überschwingen). Dazu Kopplung im Nicken: Gieren um die schräge Hochachse senkt sonst
//   die Nase (bei 10° und voller Gierrate ≈ 1,8°/s) — die Hilfe nickt um dreh.y·u.x/u.y gegen (Kurve bleibt waagerecht).
//   Bei steilem Bug (Rolle undefiniert) blendet sie über NEIGUNG.lotNull..lotVoll aus.
//   werte.kurvenNeigung = 0 oder fehlend → aus (alter Stand, bitgleich).
//   Autopiloten, die die Rolle selbst waagerecht regeln, müssen rollen = 0 senden, solange neigungsGewicht() > 0 ist.
import { Vector3, Quaternion } from 'three';
import { SCHIFF } from './werte.js';

const klemme = (x, a, b) => (x < a ? a : x > b ? b : x);
const LEER = {};

/** Reglerzahlen der Kurvenneigung (für alle Schiffe gleich; Stärke je Schiff = werte.kurvenNeigung). */
export const NEIGUNG = {
  grenze: 35 * Math.PI / 180, // rad: darüber (selbst geneigt, Rückenflug) greift die Hilfe nicht
  kp: 1.5,                    // 1/s: Soll-Rollrate je rad Fehler
  kr: 6,                      // 1/s: Rollraten-Regler — WARUM 4·kp: aperiodischer Grenzfall, Doppelpol bei −3/s
  brems: 0.5,                 // Anteil der Rollbeschleunigung, mit dem vor dem Soll abgebremst wird (wie ROUTE.brems)
  rateAnteil: 0.5,            // Soll-Rollrate höchstens dieser Anteil von drehMax.rollen
  lotNull: 0.3, lotVoll: 0.7, // |(u.x, u.y)| (Welt-oben in der Schiffs-Querebene): 0,3 ≈ Bug 72° steil = aus, 0,7 ≈ 46° = voll
};
const TAN_GRENZE = Math.tan(NEIGUNG.grenze);
const OL = { x: 0, y: 1, z: 0 }; // Vorlage: Welt-oben im Schiffsrahmen
/** Welt-oben (0, 1, 0) im Schiffsrahmen = 2. Zeile der Drehmatrix — WARUM direkt: ohne Kehrwert, ohne neue Objekte. */
function obenLokal(q) {
  const x = q.x, y = q.y, z = q.z, w = q.w;
  OL.x = 2 * (x * y + w * z); OL.y = 1 - 2 * (x * x + z * z); OL.z = 2 * (y * z - w * x);
  return OL;
}
/** Ist-Rolle gegen die Welt-Waagerechte (+ = Backbord tiefer); genau senkrechter Bug → 0. */
function rolleAus(u) { return u.x * u.x + u.y * u.y > 1e-12 ? Math.atan2(-u.x, u.y) : 0; }
/** Neigung einer Lage (Quaternion), z. B. der interpolierten aus sim.lage() — gleiche Rechnung wie z.neigung. */
export function neigungAus(rot) { return rolleAus(obenLokal(rot)); }

/**
 * Gewicht 0..1 der Kurvenneigung in diesem Zustand — OHNE Blick auf die Rolleingabe (die prüft schritt()).
 * Für Autopiloten (route.js, zentrale.js): Gewicht > 0 → rollen = 0 senden, die Hilfe übernimmt die Rolle.
 * WARUM: jede Rolleingabe ≠ 0 schaltet die Hilfe ab; ein Waagerecht-Regler würde die Neigung sonst wegregeln.
 */
export function neigungsGewicht(z, werte) {
  const W = werte ?? SCHIFF; // WARUM ??: zentrale.js reicht werte = null durch, wenn die Lage keine liefert
  if (!(W.kurvenNeigung > 0) || !z?.rot || z.daempfer === false || z.zerstoert) return 0;
  const u = obenLokal(z.rot), N = NEIGUNG;
  // WARUM ohne atan2/sqrt im Normalfall: läuft je Schritt zweimal (Route + Schiff), in der Bahn-Vorhersage 7200-mal
  // |Rolle| < grenze ⇔ u.y > 0 und |u.x| < tan(grenze)·u.y
  if (!(u.y > 0) || Math.abs(u.x) >= TAN_GRENZE * u.y) return 0;
  const lot2 = u.x * u.x + u.y * u.y;
  if (lot2 <= N.lotNull * N.lotNull) return 0;
  return lot2 >= N.lotVoll * N.lotVoll ? 1 : (Math.sqrt(lot2) - N.lotNull) / (N.lotVoll - N.lotNull);
}

/**
 * opt.anzeige = false (R27): z.neigung wird nicht nachgeführt (bleibt 0) — für Rechen-Kopien ohne Anzeige (Bahn-Vorhersage).
 * WARUM: das atan2 je Schritt kostete die Vorhersage (7200 Schritte) +0,25 ms (Messung R27); ein Getter statt Feld
 * machte z langsam (Vorhersage 2,4 → 4,3 ms). Auf das Flugverhalten hat es keinen Einfluss.
 */
export function erstelleSchiffSim(werte = SCHIFF, { anzeige = true } = {}) {
  let W = werte;
  const z = {
    pos: new Vector3(), vel: new Vector3(), rot: new Quaternion(), dreh: new Vector3(),
    hebel: 0, daempfer: true, nachbrenner: 0,
    schub: new Vector3(), drehSchub: new Vector3(),
    hp: W.hpMax, zerstoert: false, neigung: 0,
    vorherPos: new Vector3(), vorherRot: new Quaternion(),
  };
  // Vorlagen (keine neuen Objekte pro Schritt)
  const vl = new Vector3(), a = new Vector3(), dq = new Quaternion(), achse = new Vector3(), inv = new Quaternion();

  function zuruecksetzen() {
    z.pos.set(0, 0, 0); z.vel.set(0, 0, 0); z.rot.identity(); z.dreh.set(0, 0, 0);
    z.hebel = 0; z.daempfer = true; z.nachbrenner = 0; z.schub.set(0, 0, 0); z.drehSchub.set(0, 0, 0);
    z.hp = W.hpMax; z.zerstoert = false; z.neigung = 0;
    z.vorherPos.copy(z.pos); z.vorherRot.copy(z.rot);
  }

  /** Anderes Schiff (V): Lage und Fahrt bleiben, der HP-Anteil bleibt erhalten. */
  function setzeWerte(w) {
    const anteil = W.hpMax > 0 ? z.hp / W.hpMax : 1;
    W = w;
    z.hp = anteil * W.hpMax;
  }

  /** Eine Achse des Dämpfers: Wunschgeschwindigkeit ansteuern, Beschleunigung begrenzt (−aMinus..+aPlus). */
  const regle = (soll, ist, aPlus, aMinus) => klemme((soll - ist) * W.regler, -aMinus, aPlus);
  /** Seiten-/Hochachse: Versetzen mit aQuer, Drift abbauen (zurück Richtung Soll) mit aDaempfer. */
  const regleQuer = (soll, ist) => {
    const versetzen = soll !== 0 && (soll - ist) * soll > 0; // Spieler will weiter nach außen
    const g = versetzen ? W.aQuer : W.aDaempfer;
    return regle(soll, ist, g, g);
  };

  function schritt(dt, befehl = LEER) {
    z.vorherPos.copy(z.pos); z.vorherRot.copy(z.rot);
    if (z.hp <= 0) { z.hp = 0; z.zerstoert = true; }
    const b = z.zerstoert ? LEER : befehl;
    if (b.daempferUmschalten) z.daempfer = !z.daempfer;
    if (b.stopp || z.zerstoert) z.hebel = 0;
    z.hebel = klemme(z.hebel + (b.hebel || 0) * W.hebelRate * dt, W.hebelMin, 1);
    // Nachbrenner nur bei Vorwärtsfahrt; weich ein/aus, damit Schub und Flamme nicht springen
    const nbSoll = b.nachbrenner && z.hebel > 0.05 ? 1 : 0;
    z.nachbrenner += klemme(nbSoll - z.nachbrenner, -dt * 1.5, dt * 1.5);
    const nb = 1 + (W.nachbrenner - 1) * z.nachbrenner;

    // ---------- Fahrt ----------
    const aVor = W.aVor * nb;
    if (z.zerstoert) {
      a.set(0, 0, 0); // Wrack: kein Antrieb, auch kein Dämpfer
    } else {
      inv.copy(z.rot).invert();
      vl.copy(z.vel).applyQuaternion(inv); // Geschwindigkeit im Schiffs-Rahmen
      const quer = klemme(b.quer || 0, -1, 1), hoch = klemme(b.hoch || 0, -1, 1);
      if (z.daempfer) {
        const sollZ = z.hebel >= 0 ? z.hebel * W.vMax * nb : (z.hebel / -W.hebelMin) * W.vRueck;
        a.set(regleQuer(quer * W.vQuer, vl.x), regleQuer(hoch * W.vQuer, vl.y), regle(sollZ, vl.z, aVor, W.aRueck));
      } else {
        // Ohne Dämpfer: Hebel = Schubkraft, nichts bremst von selbst (Treiben im All); Tempolimit unten
        a.set(quer * W.aQuer, hoch * W.aQuer, z.hebel >= 0 ? z.hebel * aVor : (z.hebel / -W.hebelMin) * W.aRueck);
      }
    }
    // Düsen-Anzeige je Achse auf −1..1 (Seite: auf aQuer bezogen — Drift-Abbau zeigt volle Düsen)
    z.schub.set(klemme(a.x / W.aQuer, -1, 1), klemme(a.y / W.aQuer, -1, 1), a.z >= 0 ? klemme(a.z / aVor, 0, 1) : klemme(a.z / W.aRueck, -1, 0));
    a.applyQuaternion(z.rot);
    z.vel.addScaledVector(a, dt);
    if (!z.daempfer) {
      // WARUM auch ohne Dämpfer ein Limit (Nutzer R4): sonst beschleunigt das Schiff endlos und braucht Minuten zum Bremsen.
      const vGrenze = W.vMax * W.nachbrenner, v2 = z.vel.lengthSq();
      if (v2 > vGrenze * vGrenze) z.vel.multiplyScalar(vGrenze / Math.sqrt(v2));
    }
    z.pos.addScaledVector(z.vel, dt);

    // ---------- Drehung (gedämpft; Wrack taumelt ungebremst weiter) ----------
    if (z.zerstoert) {
      z.drehSchub.set(0, 0, 0);
    } else {
      const M = W.drehMax, B = W.drehBeschl, k = W.drehRegler;
      let sollX = -klemme(b.nicken || 0, -1, 1) * M.nicken; // nicken +1 = Nase hoch → dreh.x negativ
      const sollY = klemme(b.gieren || 0, -1, 1) * M.gieren;
      const sollZ = klemme(b.rollen || 0, -1, 1) * M.rollen;
      const ay = klemme((sollY - z.dreh.y) * k, -B.gieren, B.gieren);
      let az = klemme((sollZ - z.dreh.z) * k, -B.rollen, B.rollen);
      // Kurvenneigung (Kopf) — WARUM nur bei sollZ === 0: die Rolltaste (und jeder Rollbefehl) hat Vorrang
      const g = sollZ === 0 ? neigungsGewicht(z, W) : 0;
      if (g > 0) {
        const u = OL, N = NEIGUNG; // neigungsGewicht hat OL für z.rot belegt
        const soll = W.kurvenNeigung * klemme(z.dreh.y / M.gieren, -1, 1);
        const f = soll - Math.atan2(-u.x, u.y), e = Math.abs(f);
        // Soll-Rate der Neigung: P, gedeckelt, und nur so schnell, dass vor dem Soll noch gebremst werden kann
        const rate = Math.sign(f) * Math.min(N.rateAnteil * M.rollen, N.kp * e, Math.sqrt(2 * B.rollen * N.brems * e));
        // Neigung wächst mit −dreh.z (Rolle rechts hebt Backbord) → Soll-dreh.z = −rate
        const azH = klemme((-rate - z.dreh.z) * N.kr, -B.rollen, B.rollen);
        az = g * azH + (1 - g) * az;
        // Kopplung: Kurve um die Welt-Hochachse verlangt dreh.x = dreh.y · r mit r = u.x / u.y (= −tan Neigung bei
        // waagerechtem Bug; u.y ≥ lotNull · cos 35° > 0). WARUM vorgehalten um 1/k (Gier- und Rollrate einen Regler-Verzug
        // voraus): der Nick-Regler hinkt 1/k nach — ohne Vorhalt sank die Nase in der Ambos-Kurve um 1,2° (−14 m in 10 s).
        const r = u.x / u.y, yV = z.dreh.y + ay / k;
        sollX = klemme(sollX + g * (yV * r + z.dreh.y * (z.dreh.z / k) * (1 + r * r)), -M.nicken, M.nicken);
      }
      const ax = klemme((sollX - z.dreh.x) * k, -B.nicken, B.nicken);
      z.drehSchub.set(ax / B.nicken, ay / B.gieren, az / B.rollen);
      z.dreh.x += ax * dt; z.dreh.y += ay * dt; z.dreh.z += az * dt;
    }
    const w = z.dreh.length();
    if (w > 1e-9) {
      achse.copy(z.dreh).divideScalar(w);
      dq.setFromAxisAngle(achse, w * dt);
      z.rot.multiply(dq).normalize(); // lokal drehen: rot = rot · dq
    }
    if (anzeige) z.neigung = rolleAus(obenLokal(z.rot));
  }

  /** Interpolierte Lage für die Darstellung (alpha 0..1 zwischen letztem und aktuellem Schritt). */
  function lage(alpha, pos, rot) {
    pos.lerpVectors(z.vorherPos, z.pos, alpha);
    rot.slerpQuaternions(z.vorherRot, z.rot, alpha);
  }

  zuruecksetzen();
  return { z, get werte() { return W; }, schritt, zuruecksetzen, setzeWerte, lage };
}

const NULL3 = { x: 0, y: 0, z: 0 };
/**
 * Zustand q (z aus schiff.js oder ein einfaches Objekt mit pos/vel/rot/dreh/hebel …) nach ziel (z einer ANDEREN Sim)
 * kopieren — R24 für die Bahn-Vorhersage (src/sim/route.js). Fehlende Felder → Grundwerte. Legt keine Objekte an.
 */
export function kopiereZustand(ziel, q) {
  ziel.pos.copy(q.pos); ziel.vel.copy(q.vel ?? NULL3); ziel.rot.copy(q.rot); ziel.dreh.copy(q.dreh ?? NULL3);
  ziel.hebel = q.hebel ?? 0; ziel.daempfer = q.daempfer ?? true; ziel.nachbrenner = q.nachbrenner ?? 0;
  ziel.schub.copy(q.schub ?? NULL3); ziel.drehSchub.copy(q.drehSchub ?? NULL3);
  ziel.hp = q.hp ?? ziel.hp; ziel.zerstoert = !!q.zerstoert; ziel.neigung = rolleAus(obenLokal(ziel.rot));
  ziel.vorherPos.copy(ziel.pos); ziel.vorherRot.copy(ziel.rot);
  return ziel;
}

const invLokal = new Quaternion();
/** Geschwindigkeit im Schiffs-Rahmen (für Anzeige und Tests). WARUM Vorlage: wird jedes Bild aufgerufen. */
export function lokaleGeschwindigkeit(z, ziel = new Vector3()) {
  return ziel.copy(z.vel).applyQuaternion(invLokal.copy(z.rot).invert());
}
