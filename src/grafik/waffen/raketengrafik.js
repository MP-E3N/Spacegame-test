// ZWECK: Darstellung der Test-Raketen (Runde 36): dunkler Raketenkörper mit Flossen + grün-weiße Antriebsspur — Grün
//        bleibt die Farbe des Feindes (orange = eigene Flak).
// LIEFERT: erstelleRaketenGrafik({ szene, gefecht }) → { nachSchritt(gefecht), aktualisiere(dt, alpha, bezugVel?),
//          setzeSichtbar(b), zaehler: { raketen }, netze: [körper, spur] }
//          liest gefecht.raketen (Pool in WELT: aktiv, pos, vorPos, vel, alter, max). bezugVel = Tempo des Beobachters
//          (Spielerschiff) — der Schweif folgt dem Tempo relativ dazu (wie angreifergeschosse.js).
// REGEL: liest nur, einmal pro Bild. 2 Draw-Calls (InstancedMesh Körper, Spur-Band aus spurNetz), Vorräte fester Größe
//        (= Pool-Größe), keine neuen Objekte pro Bild, keine Lichter.
// EINBAU (src/gefecht/gefecht.js, PL): import { erstelleRaketenGrafik } from '../grafik/waffen/raketengrafik.js';
//        const raketenGrafik = erstelleRaketenGrafik({ szene: bild.scene, gefecht });
//        je Bild: raketenGrafik.aktualisiere(dt, alpha, gefecht.schiff.z.vel). nachSchritt ist ein Leerlauf (Symmetrie).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { spurNetz } from './angreifergeschosse.js';

const SIM_DT = 1 / 60;
// WARUM 60 m: 450 m/s sind 7,5 m je Schritt — die Spur zeigt ~8 Schritte Flugweg, man sieht die Richtung schon von weitem
const SPUR = { laenge: 60, breite: 1.1, hell: 8, rand: [0.45, 1.0, 0.4], kern: [0.92, 1.0, 0.88] };
const KOERPER = { laenge: 5, r: 0.38 };

/** Raketenkörper: Zylinder + Spitze + 4 Flossen, Achse +Z (Spitze vorne), Ursprung = Heck. */
function koerperGeometrie() {
  const L = KOERPER.laenge, r = KOERPER.r;
  const rumpf = new THREE.CylinderGeometry(r, r, L - 1.1, 10, 1); rumpf.rotateX(Math.PI / 2); rumpf.translate(0, 0, (L - 1.1) / 2);
  const spitze = new THREE.ConeGeometry(r, 1.1, 10, 1); spitze.rotateX(Math.PI / 2); spitze.translate(0, 0, L - 0.55);
  const f1 = new THREE.BoxGeometry(2.2 * r + 1.0, 0.06, 0.9); f1.translate(0, 0, 0.45);
  const f2 = new THREE.BoxGeometry(0.06, 2.2 * r + 1.0, 0.9); f2.translate(0, 0, 0.45);
  const teile = [rumpf, spitze, f1, f2].map((g) => g.index ? g.toNonIndexed() : g);
  for (const g of teile) g.deleteAttribute('uv');
  const m = mergeGeometries(teile);
  for (const g of teile) g.dispose();
  return m;
}

export function erstelleRaketenGrafik({ szene, gefecht }) {
  const pool = gefecht.raketen, N = pool.max;
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a4d46, metalness: 0.55, roughness: 0.55 });
  const koerper = new THREE.InstancedMesh(koerperGeometrie(), mat, N);
  koerper.count = 0; koerper.frustumCulled = false; koerper.name = 'raketen'; koerper.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  szene.add(koerper);
  const S = spurNetz(szene, N, SPUR.breite, SPUR.rand, SPUR.kern, 'raketen-spur');
  const zaehler = { raketen: 0 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), eins = new THREE.Vector3(1, 1, 1);
  const VOR = new THREE.Vector3(0, 0, 1);
  let sichtbar = true;

  function nachSchritt() { /* Raketen liegen ganz im Pool — nichts abzuholen */ }

  function aktualisiere(dt, alpha, bezugVel) {
    const bx = bezugVel ? bezugVel.x : 0, by = bezugVel ? bezugVel.y : 0, bz = bezugVel ? bezugVel.z : 0;
    const K = S.puffer.aKopf.array, SW = S.puffer.aSchweif.array, H = S.puffer.aHell.array;
    let n = 0;
    if (sichtbar) for (let i = 0; i < N; i++) {
      if (!pool.aktiv[i]) continue;
      const j = i * 3, P = pool.pos, V = pool.vorPos;
      p.set(V[j] + (P[j] - V[j]) * alpha, V[j + 1] + (P[j + 1] - V[j + 1]) * alpha, V[j + 2] + (P[j + 2] - V[j + 2]) * alpha);
      d.set(pool.vel[j], pool.vel[j + 1], pool.vel[j + 2]);
      const v = d.length() || 1;
      d.multiplyScalar(1 / v);
      q.setFromUnitVectors(VOR, d);
      // Körper: Heck hinter dem Sim-Punkt (Spitze = Sim-Punkt)
      p.addScaledVector(d, -KOERPER.laenge);
      m4.compose(p, q, eins);
      koerper.setMatrixAt(n, m4);
      // Spur: ab dem Heck nach hinten, relativ zum Beobachter, wächst mit dem Alter
      const rx = pool.vel[j] - bx, ry = pool.vel[j + 1] - by, rz = pool.vel[j + 2] - bz, rv = Math.hypot(rx, ry, rz) || 1;
      const weg = Math.min(SPUR.laenge, ((pool.alter?.[i] ?? 99) + alpha) * v * SIM_DT) / rv;
      K[n * 3] = p.x; K[n * 3 + 1] = p.y; K[n * 3 + 2] = p.z;
      SW[n * 3] = p.x - rx * weg; SW[n * 3 + 1] = p.y - ry * weg; SW[n * 3 + 2] = p.z - rz * weg;
      H[n] = SPUR.hell;
      n++;
    }
    koerper.count = n; koerper.instanceMatrix.needsUpdate = n > 0;
    S.g.instanceCount = zaehler.raketen = n;
    S.puffer.aKopf.needsUpdate = S.puffer.aSchweif.needsUpdate = S.puffer.aHell.needsUpdate = true;
  }

  function setzeSichtbar(b) { sichtbar = !!b; }

  return { nachSchritt, aktualisiere, setzeSichtbar, zaehler, netze: [koerper, S.netz] };
}
