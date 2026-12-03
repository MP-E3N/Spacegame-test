// ZWECK: Außenkamera ums Schiff.
// LIEFERT: erstelleKamera(camera) → { update(dt, pos, rot, eingabe, alpha?), naechsterModus(), setzeModus(name), modus(),
//          setzeFrei(gier, nick, abstand), setzeSkala(schiffslaenge / 150), setzeKino(regie | null) }
// MODI: verfolger (hinten oben, rollt mit dem Schiff), kino (R35: Action-Kamera, nur mit gesetzter Regie), weit (Übersicht),
//       frei (Maus ziehen = drehen, Rad = Zoom).
// REGEL: liest nur die interpolierte Schiffslage; ändert nichts an der Simulation.
// WARUM schmales Fenster → weiter weg: das Bild ist dann horizontal enger; ohne Ausgleich ragt das Schiff seitlich heraus.
// WARUM die Verfolgerkamera dem Rollen folgt: im All gibt es kein Oben — der Horizont ist das eigene Schiff.
// KINO (R35): die Regie (src/grafik/actionkamera.js) rechnet Lage + Bildwinkel; hier werden sie jedes Bild übernommen.
//       WARUM kino gleich nach dem Verfolger: EIN Druck auf C führt zur Action-Kamera. Beim Verlassen kehren Bildwinkel und
//       Nahgrenze auf die Werte von vorher zurück (die anderen Modi rechnen mit festem Bildwinkel).
import * as THREE from 'three';

const BREIT = 1.4; // Seitenverhältnis, ab dem das Schiff ohne Ausgleich ins Bild passt
const MODI_GRUND = ['verfolger', 'weit', 'frei'];
const MODI_KINO = ['verfolger', 'kino', 'weit', 'frei'];
const VERSATZ = { verfolger: new THREE.Vector3(0, 32, -125), weit: new THREE.Vector3(70, 60, -260) };
const BLICK = { verfolger: new THREE.Vector3(0, 8, 45), weit: new THREE.Vector3(0, 0, 30) };

export function erstelleKamera(camera) {
  let modus = 'verfolger';
  let gier = 2.4, nick = 0.25, abstand = 210; // freie Kamera, Winkel im Schiffs-Rahmen
  let skala = 1; // Schiffsgröße relativ zu 150 m (Versätze wachsen mit)
  const pos = new THREE.Vector3(), ziel = new THREE.Vector3(), hoch = new THREE.Vector3(0, 1, 0);
  const sollPos = new THREE.Vector3(), sollZiel = new THREE.Vector3(), sollHoch = new THREE.Vector3();
  let erstesMal = true;
  let kino = null, fovVorher = camera.fov, nahVorher = camera.near;
  const kinoLage = { pos: null, rot: null, alpha: 1, hz: 60 };
  const modi = () => (kino ? MODI_KINO : MODI_GRUND);

  function wechsle(n) {
    if (n === modus) return;
    if (n === 'kino') { fovVorher = camera.fov; nahVorher = camera.near; }
    if (modus === 'kino') { // zurück: fester Bildwinkel, Nachziehen ohne Schwenk vom Kino-Ort her
      camera.fov = fovVorher; camera.near = nahVorher; camera.updateProjectionMatrix(); erstesMal = true;
    }
    modus = n;
  }

  function update(dt, sPos, sRot, e, alpha = 1) {
    if (modus === 'kino' && kino) {
      kinoLage.pos = sPos; kinoLage.rot = sRot; kinoLage.alpha = alpha; kinoLage.hz = dt > 0 ? Math.min(240, 1 / dt) : 60;
      kino.aktualisiere(dt, kinoLage);
      const k = kino.kamera;
      camera.position.copy(k.position); camera.quaternion.copy(k.quaternion);
      // Bildwinkel der Regie gilt für 16:9 — im schmaleren Fenster senkrecht weiter, damit waagerecht gleich viel zu sehen ist
      const tanV = Math.tan(k.fov * Math.PI / 360) * Math.max(1, k.aspect / (camera.aspect || k.aspect));
      const fov = Math.atan(tanV) * 360 / Math.PI;
      if (Math.abs(camera.fov - fov) > 1e-4 || camera.near !== k.near) { camera.fov = fov; camera.near = k.near; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      return;
    }
    const m = e?.maus;
    if (modus === 'frei' && m) {
      gier -= m.dx * 0.005; nick = Math.max(-1.45, Math.min(1.45, nick + m.dy * 0.005));
      if (m.rad) abstand = Math.max(70 * skala, Math.min(900 * skala, abstand * Math.pow(1.12, m.rad)));
    }
    // Soll-Lage relativ zum Schiff (pos/ziel sind Versätze, keine Weltpunkte)
    if (modus === 'frei') {
      sollPos.set(Math.sin(gier) * Math.cos(nick), Math.sin(nick), Math.cos(gier) * Math.cos(nick)).multiplyScalar(abstand).applyQuaternion(sRot);
      sollZiel.set(0, 0, 0);
    } else {
      const v = VERSATZ[modus] ? modus : 'verfolger'; // kino ohne Regie → wie Verfolger
      const schmal = Math.min(2.2, Math.max(1, BREIT / (camera.aspect || BREIT))); // 1 bei Querformat ≥ 1,4
      sollPos.copy(VERSATZ[v]).multiplyScalar(skala * schmal).applyQuaternion(sRot);
      sollZiel.copy(BLICK[v]).multiplyScalar(skala).applyQuaternion(sRot);
    }
    sollHoch.set(0, 1, 0).applyQuaternion(sRot);
    if (erstesMal) { pos.copy(sollPos); ziel.copy(sollZiel); hoch.copy(sollHoch); erstesMal = false; }
    // Nachziehen: Position etwas träge (Gefühl von Masse), Ziel schneller, damit das Schiff im Bild bleibt.
    // WARUM relativ zum Schiff glätten: bei 200 m/s würde eine absolut geglättete Kamera weit zurückfallen.
    const kp = 1 - Math.exp(-dt * (modus === 'frei' ? 12 : 3.5)), kz = 1 - Math.exp(-dt * 8), kh = 1 - Math.exp(-dt * 2.5);
    pos.lerp(sollPos, kp);
    ziel.lerp(sollZiel, kz);
    hoch.lerp(sollHoch, kh).normalize();
    camera.position.copy(pos).add(sPos);
    ziel.add(sPos);
    camera.up.copy(hoch);
    camera.lookAt(ziel);
    ziel.sub(sPos);
  }

  return {
    update,
    naechsterModus() { const m = modi(); wechsle(m[(m.indexOf(modus) + 1) % m.length]); return modus; },
    setzeModus(n) { if (modi().includes(n)) wechsle(n); },
    modus: () => modus,
    setzeFrei(g, n, a) { gier = g; nick = n; abstand = a * skala; wechsle('frei'); erstesMal = true; },
    setzeSkala(s) { abstand *= s / skala; skala = s; },
    /** R35: Regie der Action-Kamera (oder null → Modus kino verschwindet; lief er gerade, zurück zum Verfolger). */
    setzeKino(regie) { kino = regie ?? null; if (!kino && modus === 'kino') wechsle('verfolger'); },
  };
}
