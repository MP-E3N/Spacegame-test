// ZWECK: Glasblick der Glasfront-Brücke (R47, Nutzer: „große Glasfront mit offenem Blick nach draußen auf das eigene
//        Schiff“). Die Außenwelt wird mit einer eigenen Kamera gezeichnet, die genau dort im Außenmodell steht, wo der
//        Spieler in der Brücke steht: Schiffslage × Brückenanker × Kopf der Brückenkamera. Danach zeichnet der Renderer den
//        Innenraum darüber (renderer.js zeichnenGlas).
// LIEFERT: erstelleGlasblick({ nah = 5, fern = 60000, nahVon? }?) → { kamera, stelle(innenKamera, schiffPos, schiffRot, anker) → kamera,
//          aussenLicht(raum, staerke) → true, wenn raum.aussenLicht gerufen wurde }
//          · ankerDrehung(blick, aus) — Drehung Raum → Schiff lokal um +Y (blick +Z → keine Drehung)
//          · zeichneDurchGlas({ bild, glasblick, raum, innenKamera, aussen }) → true, wenn mit Glas gezeichnet wurde
//            aussen = { pos, rot (interpolierte Schiffslage, DIESELBEN Objekte wie für modell.darstellen), modell (mit
//            bruecke = { pos, blick } und optional turmkopf: THREE.Group), vorZeichnen?(kamera) }
// REGEL: anker.pos/blick als [x, y, z] oder Vector3, im Schiffs-Lokal (+Z Bug, +X Backbord). Raum-Ursprung = Ankerpunkt
//        (Boden-Mitte), Raum-Achsen = Schiff lokal (gedreht um anker.blick). Keine Objekte je Bild (feste Vektoren).
//        Bildwinkel, Seitenverhältnis und Zoom = Innenkamera; far = Außenkamera; near = nahVon(auge, blick) je Bild (Raum-
//        Lokal, raum.glas.nahVon), mindestens NAH_MIN — ohne nahVon fest raum.glas.nah.
//        Der Turmkopf wird NUR für den Außen-Durchgang ausgeblendet und danach (auch bei Fehler) zurückgesetzt.
// WARUM dieselbe interpolierte Lage wie das Schiffsmodell: sonst zittert das Vordeck gegen den Fensterrahmen.
// WARUM die Innenkamera als ganze Matrix (Kopfwackeln, Treffer-Stoß, Neigung): Raum und Außenwelt sehen dann durch
//        DIESELBE Linse — das Vordeck bleibt fest im Rahmen, nur Sterne/Gegner bewegen sich.
import * as THREE from 'three';
import { FLAK_LICHT } from './renderer.js';

const Y = new THREE.Vector3(0, 1, 0);
const xyz = (p, i, std) => (p == null ? std : (p.isVector3 ? p.getComponent(i) : (Number.isFinite(p[i]) ? p[i] : std)));

/** Drehung Raum → Schiff lokal um +Y, so dass Raum +Z auf anker.blick zeigt (nur Gier — WARUM: eine Brücke ist waagrecht;
 *  setFromUnitVectors wählt bei blick = −Z eine beliebige Achse und stellte den Raum auf den Kopf). */
export function ankerDrehung(blick, aus) {
  const bx = xyz(blick, 0, 0), bz = xyz(blick, 2, 1);
  return aus.setFromAxisAngle(Y, Math.hypot(bx, bz) > 1e-9 ? Math.atan2(bx, bz) : 0);
}

/** Kleinstes near (m), wenn nahVon nichts Sinnvolles liefert (Blick weg vom Glas — dann deckt der Raum sowieso alles ab). */
export const NAH_MIN = 0.5;

export function erstelleGlasblick({ nah = 5, fern = 60000, nahVon = null } = {}) {
  const kamera = new THREE.PerspectiveCamera(70, 1, nah, fern);
  kamera.name = 'glasblick';
  const qAnker = new THREE.Quaternion(), vAnker = new THREE.Vector3();
  const iPos = new THREE.Vector3(), iRot = new THREE.Quaternion(), iSkala = new THREE.Vector3(), iBlick = new THREE.Vector3();

  /** Kamera stellen (je Bild, nach dem Kopf der Innenkamera und nach sim.lage). Rückgabe = kamera. */
  function stelle(innen, schiffPos, schiffRot, anker) {
    vAnker.set(xyz(anker.pos, 0, 0), xyz(anker.pos, 1, 0), xyz(anker.pos, 2, 0));
    ankerDrehung(anker.blick, qAnker);
    innen.updateMatrixWorld();
    innen.matrixWorld.decompose(iPos, iRot, iSkala);
    // Ort: Schiff + Schiffsdrehung · (Anker + Ankerdrehung · Kopf)
    kamera.position.copy(iPos).applyQuaternion(qAnker).add(vAnker).applyQuaternion(schiffRot).add(schiffPos);
    kamera.quaternion.copy(schiffRot).multiply(qAnker).multiply(iRot);
    // near je Bild (Teil 2, Setbauer: fester Wert 16,9 m schnitt vom Kapitän aus das halbe Vordeck-Nahfeld weg): größte Tiefe
    // von Glas + Außenhaut entlang des Kamera-Blicks (Raum-Lokal). In 1-cm-Stufen → Projektion nur bei echter Änderung neu.
    let n = kamera.near;
    if (nahVon) {
      iBlick.set(0, 0, -1).applyQuaternion(iRot);
      const d = nahVon(iPos, iBlick);
      n = Math.max(NAH_MIN, Number.isFinite(d) ? Math.ceil(d * 100) / 100 : nah);
    }
    if (kamera.fov !== innen.fov || kamera.aspect !== innen.aspect || kamera.zoom !== innen.zoom || kamera.near !== n) {
      kamera.fov = innen.fov; kamera.aspect = innen.aspect; kamera.zoom = innen.zoom; kamera.near = n;
      kamera.updateProjectionMatrix();
    }
    kamera.updateMatrixWorld();
    return kamera;
  }

  // Außenlicht in den Raum (V2: „jeder Flak-Blitz erhellt den Raum“). Nur bei Änderung rufen — höchstens einmal je Bild.
  let lichtAlt = -1;
  /** staerke = Flak-Licht des Renderers (bild.flakLicht, 0..FLAK_LICHT.max, 1 ≈ naher Blitz); farbe = FLAK_LICHT.farbe. */
  function aussenLicht(raum, staerke) {
    if (typeof raum?.aussenLicht !== 'function') return false;
    const s = Math.min(Math.max(Number.isFinite(staerke) ? staerke : 0, 0), FLAK_LICHT.max);
    if (s === lichtAlt || (s !== 0 && Math.abs(s - lichtAlt) < 0.005)) return false;
    lichtAlt = s;
    raum.aussenLicht(s, FLAK_LICHT.farbe);
    return true;
  }

  return { kamera, stelle, aussenLicht };
}

/**
 * Ein Brückenbild mit Glasblick zeichnen. Fehlt raum.glas, der Anker am Modell oder der Glasblick → false (der Aufrufer
 * zeichnet dann wie bisher bild.zeichnen(raum.szene, kamera)).
 */
export function zeichneDurchGlas({ bild, glasblick, raum, innenKamera, aussen }) {
  const anker = aussen?.modell?.bruecke;
  if (!glasblick || !raum?.glas || !anker || !aussen.pos || !aussen.rot) return false;
  const k = glasblick.stelle(innenKamera, aussen.pos, aussen.rot, anker);
  aussen.vorZeichnen?.(k);
  glasblick.aussenLicht(raum, bild.flakLicht ?? 0);
  const kopf = aussen.modell.turmkopf ?? null, sichtbar = kopf ? kopf.visible : false;
  if (kopf) kopf.visible = false; // WARUM: die Kamera steht IM Turmkopf-Modell — sonst sähe man seine Rückseiten
  try {
    bild.zeichnenGlas(bild.scene, k, raum.szene, innenKamera);
  } finally {
    if (kopf) kopf.visible = sichtbar;
  }
  return true;
}
