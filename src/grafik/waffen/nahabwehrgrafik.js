// ZWECK: Darstellung der Abwehrblase (Runde 36): NB-PDC-Lafetten am Rumpf (drehen interpoliert), kurze orange Stoß-Leuchtspur
//        von der Mündung zur Blase, Flak-Puffs auf der Blasen-Oberfläche (flakGrafik.puff), Abfang-Explosion
//        (flakGrafik.explosion), Blasen-Hülle als kaum sichtbarer Kapsel-Schimmer mit Ringwellen an den Einschlagstellen.
// LIEFERT: erstelleNahabwehrGrafik({ szene, gefecht, schiffGruppe, flakGrafik }) → { nachSchritt(gefecht),
//          aktualisiere(dt, alpha), setzeSichtbar(b), setzeEffekte(b), zaehler { puffs, puffsVerworfen, spuren, wellen },
//          netze: [sockel, gehaeuse, rohr, spur, huelle] }
//          schiffGruppe = Gruppe des Schiffsmodells (lokal = Schiffs-Lokal der Sim; die Seite setzt Lage/Drehung je Bild).
//          setzeSichtbar(b): Hülle (Schimmer) an/aus. setzeEffekte(b): Puffs, Stoß-Spuren und Ringwellen an/aus — die
//          Abfang-Explosion (Rakete zerstört) bleibt immer (WARUM: man soll sehen, dass die Rakete stirbt).
//          Ringwellen erscheinen auch bei unsichtbarer Hülle — die „unsichtbare Blase“ zeigt sich nur dort, wo sie wirkt.
// REGEL: liest den Sim-Zustand nur. nachSchritt() nach JEDEM gefecht.schritt (Ereignisse des Schritts abholen, Lehre R6),
//        aktualisiere() einmal pro Bild. 5 Draw-Calls (3 × InstancedMesh Lafette, 1 Spur-Band, 1 Hülle), keine Lichter,
//        keine neuen Objekte pro Bild (Hülle wird nur bei Radius-Änderung neu gebaut). Puffs gedeckelt (PUFF.jeSek).
// EINBAU (src/gefecht/gefecht.js, PL):
//        import { erstelleNahabwehrGrafik } from '../grafik/waffen/nahabwehrgrafik.js';
//        const nbGrafik = erstelleNahabwehrGrafik({ szene: bild.scene, gefecht, schiffGruppe: modell.gruppe, flakGrafik: grafik });
//        nach jedem gefecht.schritt: nbGrafik.nachSchritt(gefecht);  je Bild (nach dem Setzen der Schiffslage):
//        nbGrafik.aktualisiere(dt, alpha);  Knöpfe: nbGrafik.setzeSichtbar(b), nbGrafik.setzeEffekte(b).
import * as THREE from 'three';
import { spurNetz } from './angreifergeschosse.js';

const PUFF = { jeSek: 40, groesse: 1 };                  // Puffs je Sekunde höchstens (Rauch-/Glüh-Vorrat der Flak)
const STOSS = { max: 48, dauer: 0.12, breite: 0.45, hell: 6, rand: [1.0, 0.42, 0.10], kern: [1.0, 0.85, 0.55] }; // eigene Flak = orange
const WELLEN = 8;                                       // Ringwellen gleichzeitig (Uniform-Feld fester Größe → keine Neukompilierung)
const WELLE = { tempo: 90, breite: 7, dauer: 1.1 };      // m/s, m, s
const ABFANG_GROESSE = 0.35;                             // flakGrafik.explosion
const LAF = { rohrL: 3.2, rohrR: 0.13, gehB: 1.5, gehH: 1.0, gehT: 1.7, sockelR: 0.75 };

export function erstelleNahabwehrGrafik({ szene, gefecht, schiffGruppe, flakGrafik }) {
  const nb = gefecht.nahabwehr, L = nb.lafetten, NL = L.length;
  const zaehler = { puffs: 0, puffsVerworfen: 0, spuren: 0, wellen: 0 };
  let sichtbar = true, effekte = true, uhr = 0, puffKonto = PUFF.jeSek, gelesen = nb.zaehler.ereignisse;

  // ---------- Lafetten (3 InstancedMesh, Kinder der Schiffsgruppe) ----------
  const mat = new THREE.MeshStandardMaterial({ color: 0x5b5e57, metalness: 0.6, roughness: 0.6 });
  const matRohr = new THREE.MeshStandardMaterial({ color: 0x2c2d2a, metalness: 0.7, roughness: 0.45 });
  const gSockel = new THREE.CylinderGeometry(LAF.sockelR, LAF.sockelR * 1.25, 1, 10);
  const gGeh = new THREE.BoxGeometry(LAF.gehB, LAF.gehH, LAF.gehT);
  const gRohr = new THREE.CylinderGeometry(LAF.rohrR, LAF.rohrR, LAF.rohrL, 6); gRohr.rotateX(Math.PI / 2); gRohr.translate(0, 0, LAF.gehT / 2 + LAF.rohrL / 2 - 0.3);
  const netz = (geo, m, name) => {
    const n = new THREE.InstancedMesh(geo, m, Math.max(1, NL)); n.count = NL; n.name = name; n.frustumCulled = false;
    n.instanceMatrix.setUsage(THREE.DynamicDrawUsage); schiffGruppe.add(n); return n;
  };
  const sockel = netz(gSockel, mat, 'nb-pdc-sockel'), gehaeuse = netz(gGeh, mat, 'nb-pdc-gehaeuse'), rohr = netz(gRohr, matRohr, 'nb-pdc-rohr');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  // Sockel stehen fest: vom Deck (y − ny·sockel) bis zum Drehpunkt
  for (let i = 0; i < NL; i++) {
    const l = L[i], h = 1.6;
    p.set(l.x, l.y - l.ny * h / 2, l.z); s.set(1, h, 1); q.identity(); m4.compose(p, q, s); sockel.setMatrixAt(i, m4);
  }
  s.set(1, 1, 1);
  sockel.instanceMatrix.needsUpdate = true;
  const gierI = new Float32Array(NL), nickI = new Float32Array(NL);

  // ---------- Stoß-Leuchtspur ----------
  const S = spurNetz(szene, STOSS.max, STOSS.breite, STOSS.rand, STOSS.kern, 'nb-pdc-spur');
  const st = { pdc: new Int16Array(STOSS.max).fill(-1), ziel: new Float32Array(STOSS.max * 3), alter: new Float32Array(STOSS.max).fill(99), zeiger: 0 };

  // ---------- Hülle (Kapsel, Kind der Schiffsgruppe) ----------
  const uWellen = Array.from({ length: WELLEN }, () => new THREE.Vector4(0, 0, 0, -99));
  const huelleMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { uZeit: { value: 0 }, uRand: { value: 1 }, uWelle: { value: 1 }, uWellen: { value: uWellen },
      uFarbe: { value: new THREE.Vector3(0.35, 0.65, 1.0) }, uTempo: { value: WELLE.tempo }, uBreite: { value: WELLE.breite }, uDauer: { value: WELLE.dauer } },
    vertexShader: /* glsl */`
      varying vec3 vLokal; varying vec3 vN; varying vec3 vZurKam;
      void main() {
        vLokal = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vZurKam = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uZeit; uniform float uRand; uniform float uWelle; uniform vec4 uWellen[${WELLEN}];
      uniform vec3 uFarbe; uniform float uTempo; uniform float uBreite; uniform float uDauer;
      varying vec3 vLokal; varying vec3 vN; varying vec3 vZurKam;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vZurKam)));
        float rand = pow(max(f, 0.0), 4.0) * 0.07 * uRand;
        float w = 0.0;
        for (int i = 0; i < ${WELLEN}; i++) {
          float a = uZeit - uWellen[i].w;
          if (a < 0.0 || a > uDauer) continue;
          float d = distance(vLokal, uWellen[i].xyz);
          float x = (d - a * uTempo) / uBreite;
          w += exp(-x * x) * (1.0 - a / uDauer) * exp(-d / 140.0);
        }
        float hell = min(rand + w * 0.55 * uWelle, 3.0);
        gl_FragColor = vec4(uFarbe * hell, 1.0);
      }`,
  });
  let huelleRadius = -1;
  const huelle = new THREE.Mesh(new THREE.BufferGeometry(), huelleMat);
  huelle.name = 'nb-blase'; huelle.renderOrder = 9; huelle.frustumCulled = false;
  schiffGruppe.add(huelle);
  const huelleInv = new THREE.Matrix4();
  function baueHuelle() {
    const K = nb.kapsel, R = K.rKern + nb.radius, len = Math.max(0.01, K.zB - K.zA);
    huelle.geometry.dispose();
    huelle.geometry = new THREE.CapsuleGeometry(R, len, 12, 40); // Achse Y → Drehung auf Schiffs-Z
    huelle.rotation.set(Math.PI / 2, 0, 0); huelle.position.set(0, 0, (K.zA + K.zB) / 2);
    huelle.updateMatrix(); huelleInv.copy(huelle.matrix).invert();
    huelleRadius = nb.radius;
  }
  baueHuelle();
  let wZeiger = 0, letzteWelle = -99;
  const hw = new THREE.Vector3();
  function neueWelle(ortWelt) {
    schiffGruppe.updateWorldMatrix(true, false);
    hw.copy(ortWelt); schiffGruppe.worldToLocal(hw); hw.applyMatrix4(huelleInv);
    uWellen[wZeiger].set(hw.x, hw.y, hw.z, uhr); wZeiger = (wZeiger + 1) % WELLEN; letzteWelle = uhr; zaehler.wellen++;
  }

  // ---------- Ereignisse je Sim-Schritt ----------
  function nachSchritt(g = gefecht) {
    const n = g.nahabwehr, Z = n.zaehler.ereignisse, ring = n.ereignisse.length;
    if (Z < gelesen) gelesen = 0; // Neustart
    if (Z - gelesen > ring) gelesen = Z - ring;
    for (; gelesen < Z; gelesen++) {
      const ev = n.ereignisse[gelesen % ring];
      if (ev.art === 'abfang') { flakGrafik.explosion(ev.ort, ABFANG_GROESSE); if (effekte) { neueWelle(ev.ort); stoss(ev); } continue; }
      if (!effekte) continue;
      if (ev.art === 'durch') { neueWelle(ev.ort); continue; }
      stoss(ev);
      if (ev.art === 'jaeger') neueWelle(ev.ort);
      if (puffKonto >= 1) { puffKonto--; flakGrafik.puff(ev.ort, PUFF.groesse); zaehler.puffs++; } else zaehler.puffsVerworfen++;
    }
  }
  function stoss(ev) {
    if (ev.pdc < 0) return;
    const k = st.zeiger; st.zeiger = (k + 1) % STOSS.max;
    st.pdc[k] = ev.pdc; st.alter[k] = 0; st.ziel[k * 3] = ev.ort.x; st.ziel[k * 3 + 1] = ev.ort.y; st.ziel[k * 3 + 2] = ev.ort.z;
  }

  // ---------- je Bild ----------
  const mund = new THREE.Vector3();
  function aktualisiere(dt, alpha) {
    uhr += dt;
    puffKonto = Math.min(PUFF.jeSek, puffKonto + PUFF.jeSek * dt);
    if (nb.radius !== huelleRadius) baueHuelle();
    // Lafetten interpoliert drehen
    for (let i = 0; i < NL; i++) {
      const l = L[i];
      let dg = l.gier - l.vorGier; dg -= Math.round(dg / (2 * Math.PI)) * 2 * Math.PI;
      gierI[i] = l.vorGier + dg * alpha; nickI[i] = l.vorNick + (l.nick - l.vorNick) * alpha;
      e.set(-nickI[i], gierI[i], 0); q.setFromEuler(e); p.set(l.x, l.y, l.z);
      m4.compose(p, q, s); rohr.setMatrixAt(i, m4);
      e.set(0, gierI[i], 0); q.setFromEuler(e); m4.compose(p, q, s); gehaeuse.setMatrixAt(i, m4);
    }
    rohr.instanceMatrix.needsUpdate = gehaeuse.instanceMatrix.needsUpdate = NL > 0;
    // Stoß-Spuren: Kopf fliegt in STOSS.dauer von der Mündung zur Blase
    schiffGruppe.updateWorldMatrix(true, false);
    const K = S.puffer.aKopf.array, SW = S.puffer.aSchweif.array, H = S.puffer.aHell.array;
    let n = 0;
    for (let k = 0; k < STOSS.max; k++) {
      if (st.alter[k] >= STOSS.dauer) continue;
      st.alter[k] += dt;
      if (!effekte || st.pdc[k] < 0 || st.pdc[k] >= NL) continue;
      const i = st.pdc[k], l = L[i], cn = Math.cos(nickI[i]), lg = LAF.gehT / 2 + LAF.rohrL;
      mund.set(l.x + Math.sin(gierI[i]) * cn * lg, l.y + Math.sin(nickI[i]) * lg, l.z + Math.cos(gierI[i]) * cn * lg);
      schiffGruppe.localToWorld(mund);
      const t = Math.min(1, st.alter[k] / STOSS.dauer), zx = st.ziel[k * 3], zy = st.ziel[k * 3 + 1], zz = st.ziel[k * 3 + 2];
      const kx = mund.x + (zx - mund.x) * t, ky = mund.y + (zy - mund.y) * t, kz = mund.z + (zz - mund.z) * t;
      const t0 = Math.max(0, t - 0.35);
      K[n * 3] = kx; K[n * 3 + 1] = ky; K[n * 3 + 2] = kz;
      SW[n * 3] = mund.x + (zx - mund.x) * t0; SW[n * 3 + 1] = mund.y + (zy - mund.y) * t0; SW[n * 3 + 2] = mund.z + (zz - mund.z) * t0;
      H[n] = STOSS.hell; n++;
    }
    S.g.instanceCount = zaehler.spuren = n;
    S.puffer.aKopf.needsUpdate = S.puffer.aSchweif.needsUpdate = S.puffer.aHell.needsUpdate = true;
    // Hülle: nur zeichnen, wenn Schimmer an (und Blase an) oder eine Welle läuft — sonst 0 Draw-Calls
    const U = huelleMat.uniforms;
    U.uZeit.value = uhr; U.uRand.value = sichtbar && nb.an ? 1 : 0; U.uWelle.value = effekte ? 1 : 0;
    huelle.visible = (sichtbar && nb.an) || (effekte && uhr - letzteWelle < WELLE.dauer);
  }

  function setzeSichtbar(b) { sichtbar = !!b; }
  function setzeEffekte(b) { effekte = !!b; }

  return { nachSchritt, aktualisiere, setzeSichtbar, setzeEffekte, zaehler, netze: [sockel, gehaeuse, rohr, S.netz, huelle] };
}
