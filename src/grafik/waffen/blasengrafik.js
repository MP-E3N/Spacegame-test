// ZWECK: Umriss der Explosions-Blase (R42, Test-Schalter im Gefechtstest): durchscheinende Hülle aus den Rumpfkugeln,
//        jede um den Blasenradius vergrößert (= alle Punkte mit Rumpfabstand ≤ Radius, wie flak.blase in der Sim).
// LIEFERT: erstelleBlasenGrafik(szene, kugeln, { farbe?, deckkraft? }) → { setze(radius, sichtbar), aktualisiere(pos, rot),
//          entsorge(), gruppe }
//          · kugeln = daten.kugeln ({ x, y, z, r } im Schiffs-Lokal, dieselben wie erstelleFlak({ schiff: { kugeln } })).
//          · setze(radius, sichtbar): Radius in m ab der Rumpfoberfläche (FLAK_BLASE.radius), sichtbar true/false.
//            Ändert nur die Instanz-Matrizen und eine Uniform — beim Ziehen am Regler entstehen keine neuen Objekte.
//          · aktualisiere(pos, rot): Schiffslage (interpoliert, je Bild von der Seite): pos { x, y, z }, rot { x, y, z, w }.
// REGEL: liest nichts aus der Sim, nur was die Seite übergibt. 2 Draw-Calls (Tiefe, Farbe), solange sichtbar, sonst 0.
// WARUM 2 Durchgänge: die Kugeln überlappen; durchscheinend übereinander gäben sie helle Nähte und Flecken. Durchgang 1
//        schreibt nur die Tiefe der nächsten Hüllfläche, Durchgang 2 färbt nur diese (LessEqual) → eine gleichmäßige Haut.
// WARUM der Verwerf-Test im Shader: Teile einer Kugel, die in einer anderen liegen, gehören nicht zur Hülle. Von außen
//        verdeckt sie die Außenhaut ohnehin; von innen (Kamera nah am Schiff, Blase bis 400 m) sähe man sonst Innenwände.
// WARUM transparent (auch der Tiefen-Durchgang) und renderOrder hoch: so zeichnet three.js die Hülle NACH den Explosionen
//        (die liegen IN der Blase hinter der Außenhaut); eine früh geschriebene Tiefe würde sie sonst verdecken.
// WARUM DoubleSide: von innen sieht man die Rückseiten der Kugeln (die nächste Wand) — FrontSide wäre dort unsichtbar.
import * as THREE from 'three';

const MAX_KUGELN = 64; // Uniform-Feld des Verwerf-Tests; mehr Kugeln → die übrigen werden gezeichnet, aber nicht geprüft

const VERTEX = /* glsl */ `
varying vec3 vLokal;
varying vec3 vNormale;
varying vec3 vZurKamera;
void main() {
  vec4 lokal = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
  lokal = instanceMatrix * lokal;
  n = mat3(instanceMatrix) * n;
  #endif
  vLokal = lokal.xyz;
  vec4 welt = modelMatrix * lokal;
  vNormale = normalize(mat3(modelMatrix) * n);
  vZurKamera = cameraPosition - welt.xyz;
  gl_Position = projectionMatrix * viewMatrix * welt;
}`;

const FRAGMENT = /* glsl */ `
#define MAXK ${MAX_KUGELN}
uniform vec4 uKugeln[MAXK];
uniform int uAnzahl;
uniform float uRadius;
uniform vec3 uFarbe;
uniform float uDeck;
uniform float uFarbig;
varying vec3 vLokal;
varying vec3 vNormale;
varying vec3 vZurKamera;
void main() {
  // innen liegende Teile verwerfen: Punkt tiefer als 0.5 m in einer anderen vergroesserten Kugel
  for (int j = 0; j < MAXK; j++) {
    if (j >= uAnzahl) break;
    vec4 k = uKugeln[j];
    if (distance(vLokal, k.xyz) < k.w + uRadius - 0.5) discard;
  }
  if (uFarbig < 0.5) { gl_FragColor = vec4(0.0); return; }
  // Rand heller (Fresnel), Mitte schwach: so liest man die Form, ohne dass die Hülle die Explosionen zudeckt
  float c = abs(dot(normalize(vNormale), normalize(vZurKamera)));
  float rand = pow(max(1.0 - c, 0.0), 3.0);
  float a = uDeck * (0.45 + 2.2 * rand);
  gl_FragColor = vec4(uFarbe, clamp(a, 0.0, 0.6));
}`;

export function erstelleBlasenGrafik(szene, kugeln, { farbe = 0x8fd0ff, deckkraft = 0.06 } = {}) {
  const liste = kugeln && kugeln.length ? kugeln : [{ x: 0, y: 0, z: 0, r: 0 }]; // ohne Kugeln: Kugel um die Mitte (wie die Sim)
  const n = liste.length;
  const gruppe = new THREE.Group(); gruppe.name = 'flak-blase'; gruppe.visible = false;
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const feld = Array.from({ length: MAX_KUGELN }, (_, j) => (j < n ? new THREE.Vector4(liste[j].x, liste[j].y, liste[j].z, liste[j].r) : new THREE.Vector4()));
  const uRadius = { value: 0 }, uKugeln = { value: feld }, uAnzahl = { value: Math.min(n, MAX_KUGELN) };
  const material = (farbig) => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { uKugeln, uAnzahl, uRadius, uFarbe: { value: new THREE.Color(farbe) }, uDeck: { value: deckkraft }, uFarbig: { value: farbig ? 1 : 0 } },
    transparent: true, side: THREE.DoubleSide, depthWrite: !farbig, colorWrite: farbig,
    depthFunc: THREE.LessEqualDepth, toneMapped: false, fog: false,
  });
  const matTiefe = material(false), matFarbe = material(true);
  const tiefe = new THREE.InstancedMesh(geo, matTiefe, n), haut = new THREE.InstancedMesh(geo, matFarbe, n);
  tiefe.renderOrder = 990; haut.renderOrder = 991;
  // WARUM ohne Frustum-Test: die Hüllkugel des InstancedMesh wird einmal berechnet und wüchse beim Regler nicht mit
  tiefe.frustumCulled = haut.frustumCulled = false;
  gruppe.add(tiefe, haut);
  szene.add(gruppe);
  const m = new THREE.Matrix4();
  let radius = -1;

  function setze(r, sichtbar) {
    gruppe.visible = !!sichtbar;
    const neu = Number.isFinite(r) ? Math.max(0, r) : 0;
    if (neu === radius) return;
    radius = neu; uRadius.value = neu;
    for (let j = 0; j < n; j++) {
      const k = liste[j], s = k.r + neu;
      m.makeScale(s, s, s).setPosition(k.x, k.y, k.z);
      tiefe.setMatrixAt(j, m); haut.setMatrixAt(j, m);
    }
    tiefe.instanceMatrix.needsUpdate = true; haut.instanceMatrix.needsUpdate = true;
  }
  function aktualisiere(pos, rot) {
    if (pos) gruppe.position.set(pos.x, pos.y, pos.z);
    if (rot) gruppe.quaternion.set(rot.x, rot.y, rot.z, rot.w);
  }
  function entsorge() {
    szene.remove(gruppe);
    geo.dispose(); matTiefe.dispose(); matFarbe.dispose();
    tiefe.dispose(); haut.dispose();
  }
  setze(0, false);
  return { setze, aktualisiere, entsorge, gruppe };
}
