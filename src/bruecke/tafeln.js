// ZWECK: Bedientafeln AUF den Pult-Schirmen der Brücke (R26, Nutzer: „die anwählbaren HUD-Bildschirme an den Stationen
//        sollen auf den Stationen projiziert und klickbar sein, nicht nochmal gesondert aufs HUD — aktuell sind die
//        Stationen nur Schmuck“). Die vorhandenen Tafeln der CIC (cic.pulte) werden in je einen Rahmen in Schirmgröße
//        umgehängt und per 4-Punkt-Projektion (Homographie als CSS matrix3d) genau auf die Schirmfläche des Pults gelegt —
//        echte DOM-Knöpfe in der Perspektive des Raums (auch beim Umsehen mit Alt und beim Treffer-Stoß).
// LIEFERT: erstelleTafeln({ raum, cic }) → { zeige(id | null), aktualisiere(kamera), rahmen(id, kamera) → { stand, blick },
//          wurzel, get sichtbar }
//   rahmen(): Augpunkt vor dem Schirm, so dass er ~85 % des Bildes füllt (Bedienen = über das Pult gebeugt).
// WARUM Homographie statt CSS3DRenderer: Chrome traf bei schräg stehenden Pulten (Waffen/Technik) im verschachtelten
//        preserve-3d die Knöpfe nicht (elementsFromPoint lieferte nur die Leinwand); ein flaches Element mit EINER
//        projektiven matrix3d wird zuverlässig getroffen.
// REGEL: Die Ebene liegt über der Leinwand (kein Tiefentest) — darum nur die Tafel des übernommenen Postens; im Laufen
//        zeigen die Schirme ihre Leinwand-Textur (schirme.js). Keine neuen Objekte je Bild (feste Vektoren).
import * as THREE from 'three';

const BREITE = 640;                   // CSS-Pixel je Tafel (Breite); Höhe nach Seitenverhältnis des Schirms
const FUELLEN = { breite: 0.88, hoehe: 0.86 };

export function erstelleTafeln({ raum, cic }) {
  const wurzel = document.createElement('div');
  wurzel.id = 'tafel-ebene';
  document.body.append(wurzel);
  const tafeln = {};
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();

  for (const id of Object.keys(raum.posten)) {
    const schirm = raum.posten[id].schirm, pulte = cic.pulte?.[id];
    if (!schirm || !pulte?.length) continue;
    schirm.updateWorldMatrix(true, false);
    schirm.matrixWorld.decompose(p, q, s);
    schirm.geometry.computeBoundingBox();
    const bb = schirm.geometry.boundingBox;
    const w = (bb.max.x - bb.min.x) * s.x, h = (bb.max.y - bb.min.y) * s.y;
    const W = BREITE, H = Math.round(BREITE * h / w);
    const el = document.createElement('div');
    el.className = 'cic-schirmtafel tafel-' + id;
    el.style.width = W + 'px'; el.style.height = H + 'px';
    for (const e of pulte) el.append(e); // umhängen: Lauscher bleiben erhalten
    wurzel.append(el);
    const rechts = new THREE.Vector3(1, 0, 0).applyQuaternion(q), oben = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const mitte = p.clone().addScaledVector(normal, 0.004); // 4 mm vor dem Glas
    // Ecken in der Reihenfolge der Homographie: oben-links, oben-rechts, unten-rechts, unten-links (Bild-Oberseite = +Y)
    const ecken = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => mitte.clone().addScaledVector(rechts, a * w / 2).addScaledVector(oben, b * h / 2));
    tafeln[id] = { el, W, H, w, h, mitte, normal, ecken, an: false, m: '' };
    el.style.display = 'none';
  }

  let sichtbar = null;
  function zeige(id) {
    sichtbar = tafeln[id] ? id : null;
    for (const t of Object.keys(tafeln)) { const T = tafeln[t]; if (t !== sichtbar && T.an) { T.el.style.display = 'none'; T.an = false; } }
  }

  const ziel = { stand: new THREE.Vector3(), blick: new THREE.Vector3() };
  /** Augpunkt + Blickziel, damit der Schirm des Postens das Bild füllt. */
  function rahmen(id, kamera) {
    const t = tafeln[id];
    if (!t) return null;
    const tv = Math.tan(THREE.MathUtils.degToRad(kamera.fov) / 2), th = tv * kamera.aspect;
    const d = Math.max((t.w / 2 / FUELLEN.breite) / th, (t.h / 2 / FUELLEN.hoehe) / tv);
    ziel.stand.copy(t.mitte).addScaledVector(t.normal, d);
    ziel.blick.copy(t.mitte);
    return ziel;
  }

  const v = new THREE.Vector3(), vor = new THREE.Vector3(), zu = new THREE.Vector3();
  const X = [0, 0, 0, 0], Y = [0, 0, 0, 0];
  function aktualisiere(kamera) {
    if (!sichtbar) return;
    const t = tafeln[sichtbar];
    // Nur zeigen, wenn alle Ecken VOR der Kamera liegen und man ungefähr hinschaut (beim Umsehen mit Alt)
    kamera.getWorldDirection(vor); zu.copy(t.mitte).sub(kamera.position);
    let ok = vor.dot(zu) > zu.length() * 0.26;
    const bw = innerWidth, bh = innerHeight;
    for (let i = 0; ok && i < 4; i++) {
      v.copy(t.ecken[i]).applyMatrix4(kamera.matrixWorldInverse);
      if (v.z > -kamera.near) { ok = false; break; }
      v.applyMatrix4(kamera.projectionMatrix);
      X[i] = (v.x + 1) / 2 * bw; Y[i] = (1 - v.y) / 2 * bh;
    }
    if (ok !== t.an) { t.el.style.display = ok ? '' : 'none'; t.an = ok; }
    if (!ok) return;
    // Einheitsquadrat → Viereck (Heckbert), dann auf W × H Pixel des Elements skaliert
    const dx1 = X[1] - X[2], dx2 = X[3] - X[2], dx3 = X[0] - X[1] + X[2] - X[3];
    const dy1 = Y[1] - Y[2], dy2 = Y[3] - Y[2], dy3 = Y[0] - Y[1] + Y[2] - Y[3];
    const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
    const g = (dx3 * dy2 - dx2 * dy3) / det, hh = (dx1 * dy3 - dx3 * dy1) / det;
    const a = X[1] - X[0] + g * X[1], b = X[3] - X[0] + hh * X[3], c = X[0];
    const d = Y[1] - Y[0] + g * Y[1], e = Y[3] - Y[0] + hh * Y[3], f = Y[0];
    const W = t.W, H = t.H;
    const m = 'matrix3d(' + (a / W) + ',' + (d / W) + ',0,' + (g / W) + ',' + (b / H) + ',' + (e / H) + ',0,' + (hh / H) + ',0,0,1,0,' + c + ',' + f + ',0,1)';
    if (m !== t.m) { t.el.style.transform = m; t.m = m; }
  }

  return { zeige, aktualisiere, rahmen, wurzel, get sichtbar() { return sichtbar; } };
}
