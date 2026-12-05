// ZWECK: Darstellung der Abwehrblase (R36 gebaut, R37 umgestellt — Nutzer: „die Blase soll kein Schild sein … die Flak-Effekte
//        und Explosionen werden innerhalb dieser Blase erzeugt“). NB-PDC-Lafetten am Rumpf (drehen interpoliert), kurze orange
//        Stoß-Leuchtspur von der Mündung zum Trefferort, kleine Flak-Puffs AM TREFFERORT (flakGrafik.puff), Abfang-Explosion
//        (flakGrafik.explosion). R37: KEINE Hülle und keine Ringwellen mehr (kein Shader-Aufwand) — die Blase zeigt sich nur
//        dort, wo sie wirkt. Zum Prüfen: dünner Debug-Umriss (je Rumpfkugel zwei Kreise mit Radius r + R), Standard AUS.
// LIEFERT: erstelleNahabwehrGrafik({ szene, gefecht, schiffGruppe, flakGrafik }) → { nachSchritt(gefecht),
//          aktualisiere(dt, alpha), setzeSichtbar(b), setzeEffekte(b), zaehler { puffs, puffsVerworfen, spuren, explosionen },
//          netze: [sockel, gehaeuse, rohr, spur, umriss] }
//          schiffGruppe = Gruppe des Schiffsmodells (lokal = Schiffs-Lokal der Sim; die Seite setzt Lage/Drehung je Bild).
//          setzeSichtbar(b): Debug-Umriss an/aus (Standard aus). setzeEffekte(b): Puffs und Stoß-Spuren an/aus — die
//          Abfang-Explosion (Rakete zerstört) bleibt immer (WARUM: man soll sehen, dass die Rakete stirbt).
// REGEL: liest den Sim-Zustand nur. nachSchritt() nach JEDEM gefecht.schritt (Ereignisse des Schritts abholen, Lehre R6),
//        aktualisiere() einmal pro Bild. 4 Draw-Calls (3 × InstancedMesh Lafette, 1 Spur-Band; Spur 0, wenn keine fliegt),
//        Umriss +1 nur wenn sichtbar (sonst visible = false → 0). Keine Lichter, keine neuen Objekte pro Bild (Umriss wird
//        nur bei Radius-Änderung neu gebaut). Puffs gedeckelt (PUFF.jeSek). Ereignis-Orte sind WELT (Sim R37).
// EINBAU (src/gefecht/gefecht.js, PL) — unverändert seit R36:
//        import { erstelleNahabwehrGrafik } from '../grafik/waffen/nahabwehrgrafik.js';
//        const nbGrafik = erstelleNahabwehrGrafik({ szene: bild.scene, gefecht, schiffGruppe: modell.gruppe, flakGrafik: grafik });
//        nach jedem gefecht.schritt: nbGrafik.nachSchritt(gefecht);  je Bild (nach dem Setzen der Schiffslage):
//        nbGrafik.aktualisiere(dt, alpha);  Knöpfe: nbGrafik.setzeSichtbar(b), nbGrafik.setzeEffekte(b).
import * as THREE from 'three';
import { spurNetz } from './angreifergeschosse.js';

// R37: Puffs und Abfang-Explosion 0,6 × R36 (Nutzer: Effekte IN der Blase, nah am Rumpf — R36-Größe deckte das Schiff zu)
const PUFF = { jeSek: 40, groesse: 0.6 };                // Puffs je Sekunde höchstens (Rauch-/Glüh-Vorrat der Flak)
const ABFANG_GROESSE = 0.21;                             // flakGrafik.explosion (R36: 0,35)
// Stoß-Spur: der Treffer ist schon fällig, wenn das Ereignis kommt → Kopf fliegt in `dauer` von der Mündung zum Trefferort
const STOSS = { max: 48, dauer: 0.1, breite: 0.45, hell: 6, rand: [1.0, 0.42, 0.10], kern: [1.0, 0.85, 0.55] }; // eigene Flak = orange
const UMRISS = { segmente: 48, farbe: 0x4fa8ff, deckkraft: 0.35 };
const LAF = { rohrL: 3.2, rohrR: 0.13, gehB: 1.5, gehH: 1.0, gehT: 1.7, sockelR: 0.75 };

export function erstelleNahabwehrGrafik({ szene, gefecht, schiffGruppe, flakGrafik }) {
  const nb = gefecht.nahabwehr, L = nb.lafetten, NL = L.length;
  const zaehler = { puffs: 0, puffsVerworfen: 0, spuren: 0, explosionen: 0 };
  let sichtbar = false, effekte = true, puffKonto = PUFF.jeSek, gelesen = nb.zaehler.ereignisse;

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

  // ---------- Debug-Umriss (Kind der Schiffsgruppe): je Rumpfkugel ein Kreis in XZ und einer in YZ, Radius r + R ----------
  // WARUM Kugeln statt Kapsel: die Blase ist der Raum mit Abstand ≤ R zur nächsten Rumpfkugel (Sim R37) — die Kreise
  // zeigen genau diese Grenze (Überschneidungen im Inneren sind beim Prüfen gewollt sichtbar).
  const kugeln = gefecht.daten?.kugeln ?? [];
  const umriss = new THREE.LineSegments(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: UMRISS.farbe, transparent: true, opacity: UMRISS.deckkraft, depthWrite: false }));
  umriss.name = 'nb-blase-umriss'; umriss.frustumCulled = false; umriss.visible = false;
  schiffGruppe.add(umriss);
  let umrissRadius = -1;
  function baueUmriss() {
    const n = UMRISS.segmente, a = new Float32Array(kugeln.length * 2 * n * 6);
    let o = 0;
    for (const k of kugeln) {
      const r = k.r + nb.radius;
      for (let ebene = 0; ebene < 2; ebene++) for (let j = 0; j < n; j++) {
        const w0 = j / n * 2 * Math.PI, w1 = (j + 1) / n * 2 * Math.PI;
        for (const w of [w0, w1]) {
          const c = Math.cos(w) * r, sn = Math.sin(w) * r;
          a[o++] = k.x + (ebene === 0 ? c : 0); a[o++] = k.y + (ebene === 0 ? 0 : c); a[o++] = k.z + sn;
        }
      }
    }
    umriss.geometry.dispose();
    umriss.geometry = new THREE.BufferGeometry();
    umriss.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3));
    umrissRadius = nb.radius;
  }

  // ---------- Ereignisse je Sim-Schritt ----------
  function nachSchritt(g = gefecht) {
    const n = g.nahabwehr, Z = n.zaehler.ereignisse, ring = n.ereignisse.length;
    if (Z < gelesen) gelesen = 0; // Neustart
    if (Z - gelesen > ring) gelesen = Z - ring;
    for (; gelesen < Z; gelesen++) {
      const ev = n.ereignisse[gelesen % ring];
      if (ev.art === 'abfang') { flakGrafik.explosion(ev.ort, ABFANG_GROESSE); zaehler.explosionen++; if (effekte) stoss(ev); continue; }
      // 'durch' (Rakete am Rumpf): den Einschlag zeichnet die Raketen-/Schadensgrafik — hier nichts
      if (!effekte || ev.art === 'durch') continue;
      stoss(ev);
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
    puffKonto = Math.min(PUFF.jeSek, puffKonto + PUFF.jeSek * dt);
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
    // Stoß-Spuren: Kopf fliegt in STOSS.dauer von der Mündung zum Trefferort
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
    // Debug-Umriss: nur sichtbar + Blase an; Neubau nur bei Radius-Änderung (und erst, wenn er gebraucht wird)
    umriss.visible = sichtbar && nb.an && kugeln.length > 0;
    if (umriss.visible && nb.radius !== umrissRadius) baueUmriss();
  }

  function setzeSichtbar(b) { sichtbar = !!b; }
  function setzeEffekte(b) { effekte = !!b; }

  return { nachSchritt, aktualisiere, setzeSichtbar, setzeEffekte, zaehler, netze: [sockel, gehaeuse, rohr, S.netz, umriss] };
}
