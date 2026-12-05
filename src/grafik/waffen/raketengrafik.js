// ZWECK: Darstellung der Test-Raketen (R36 gebaut, R37 Nutzer: „Raketen sind kaum zu erkennen … grüner Laser“): dunkler
//        Raketenkörper (9 × 0,7 m) mit Flossen, heller Antriebs-Glühpunkt (weißer Kern, grüner Saum — Grün bleibt die Farbe
//        des Feindes, orange = eigene Flak) mit Mindestgröße in Pixeln, und eine Rauchfahne aus Puffs, die IN DER WELT stehen
//        bleiben (die Rakete zieht eine Spur durch den Raum statt eines Laserstrichs).
// LIEFERT: erstelleRaketenGrafik({ szene, gefecht }) → { nachSchritt(gefecht), aktualisiere(dt, alpha, bezugVel?),
//          setzeSichtbar(b), zaehler: { raketen, puffs, ueberschrieben }, netze: [körper, glühen, rauch] }
//          liest gefecht.raketen (Pool in WELT: aktiv, pos, vorPos, vel, alter, max). bezugVel bleibt für die Seite (R36-Aufruf),
//          wird aber nicht mehr gebraucht (Rauch steht in der Welt, kein Schweif relativ zum Beobachter).
// REGEL: liest nur, einmal pro Bild. 3 Draw-Calls (R36: 2) — InstancedMesh Körper, Glühen und Rauch je InstancedBufferGeometry
//        (Rauch/Glühen 0, wenn leer). Vorräte fester Größe (Körper/Glühen = Pool, Rauch RAUCH.max Ring), keine neuen Objekte
//        pro Bild, keine Lichter. zaehler.ueberschrieben zählt Puffs, die noch lebten, als der Ring sie neu belegte (Soll 0).
//        uPixel (Mindestgröße) und uSonne (Rauchlicht) setzt die Flak-Grafik je Bild (shader.js, gemeinsame Uniforms).
// EINBAU (src/gefecht/gefecht.js, PL) — unverändert seit R36: import { erstelleRaketenGrafik } from '../grafik/waffen/raketengrafik.js';
//        const raketenGrafik = erstelleRaketenGrafik({ szene: bild.scene, gefecht });
//        je Bild: raketenGrafik.aktualisiere(dt, alpha, gefecht.schiff.z.vel). nachSchritt ist ein Leerlauf (Symmetrie).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gluehMaterial, rauchMaterial } from './shader.js';

const KOERPER = { laenge: 9, r: 0.35, spitze: 2 };
// Glühen am Heck: Weltradius 2,2 m, mindestens 3 px Bildschirmradius (Messung R37: ≥ 3 px in 5 km), Kern weiß, Saum grün
const GLUEH = { groesse: 2.2, minPx: 3, kern: [3.2, 3.4, 3.2], rand: [0.35, 1.0, 0.3], flackern: 0.12 };
// Rauch: alle `abstand` m Flugweg ein Puff, der stehen bleibt, wächst (r0 → rMax) und in `leben` s verblasst.
// WARUM 2048 / 10 m / 1,6 s: Salve 24 × 450 m/s / 10 m = 1080 Puffs/s × 1,6 s ≈ 1730 lebende < 2048 → nichts überschrieben.
// R37 Bildprüfung PL: 20 m Abstand bei r0 1,2 las sich als Perlenkette — 10 m mit r0 6 (weicher Rand!) überlappen zu einer Fahne (~720 m lang)
const RAUCH = { max: 2048, abstand: 10, leben: 1.6, r0: 6, rMax: 12, deckkraft: 0.3, glut: 0.5, glutDauer: 0.2 };

/** Raketenkörper: Zylinder + Spitze + 4 Flossen, Achse +Z (Spitze vorne), Ursprung = Heck. */
function koerperGeometrie() {
  const L = KOERPER.laenge, r = KOERPER.r, sp = KOERPER.spitze;
  const rumpf = new THREE.CylinderGeometry(r, r, L - sp, 10, 1); rumpf.rotateX(Math.PI / 2); rumpf.translate(0, 0, (L - sp) / 2);
  const spitze = new THREE.ConeGeometry(r, sp, 10, 1); spitze.rotateX(Math.PI / 2); spitze.translate(0, 0, L - sp / 2);
  const f1 = new THREE.BoxGeometry(2.2 * r + 1.4, 0.07, 1.6); f1.translate(0, 0, 0.8);
  const f2 = new THREE.BoxGeometry(0.07, 2.2 * r + 1.4, 1.6); f2.translate(0, 0, 0.8);
  const teile = [rumpf, spitze, f1, f2].map((g) => g.index ? g.toNonIndexed() : g);
  for (const g of teile) g.deleteAttribute('uv');
  const m = mergeGeometries(teile);
  for (const g of teile) g.dispose();
  return m;
}

/** Billboard-Quad als InstancedBufferGeometry (wie flakgrafik.js). */
function quad(attribute, max) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const puffer = {};
  for (const [name, n] of Object.entries(attribute)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
    a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); puffer[name] = a;
  }
  g.instanceCount = 0;
  return { g, puffer };
}

export function erstelleRaketenGrafik({ szene, gefecht }) {
  const pool = gefecht.raketen, N = pool.max;
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a4d46, metalness: 0.55, roughness: 0.55 });
  const koerper = new THREE.InstancedMesh(koerperGeometrie(), mat, N);
  koerper.count = 0; koerper.frustumCulled = false; koerper.name = 'raketen'; koerper.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  szene.add(koerper);
  const glueh = quad({ aPos: 3, aGroesse: 1, aFarbe: 3 }, N);
  const gluehNetz = new THREE.Mesh(glueh.g, gluehMaterial({ minPx: GLUEH.minPx, rand: GLUEH.rand }));
  gluehNetz.frustumCulled = false; gluehNetz.renderOrder = 11; gluehNetz.name = 'raketen-gluehen'; szene.add(gluehNetz);
  const rauch = quad({ aPos: 3, aRadius: 1, aAlpha: 1, aGlut: 1, aSaat: 1 }, RAUCH.max);
  // WARUM ohne Tiefensortierung (Flak-Rauch sortiert): dünne, gleich helle Puffs — Fehler der Reihenfolge sieht man kaum,
  // das Sortieren von bis zu 2048 Puffs je Bild kostet dagegen spürbar
  const rauchNetz = new THREE.Mesh(rauch.g, rauchMaterial());
  rauchNetz.frustumCulled = false; rauchNetz.renderOrder = 10; rauchNetz.name = 'raketen-rauch'; szene.add(rauchNetz);

  const zaehler = { raketen: 0, puffs: 0, ueberschrieben: 0 };
  // Rauch-Ring: Ort (WELT), Alter (s; ≥ leben = frei), Saat. Je Rakete: Ort des letzten Puffs + ob sie im letzten Bild flog.
  const R = { pos: new Float32Array(RAUCH.max * 3), alter: new Float32Array(RAUCH.max).fill(99), saat: new Float32Array(RAUCH.max), zeiger: 0 };
  const letzter = new Float32Array(N * 3), flog = new Uint8Array(N);
  let saatZaehler = 0, uhr = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), eins = new THREE.Vector3(1, 1, 1);
  const VOR = new THREE.Vector3(0, 0, 1);
  let sichtbar = true;

  function nachSchritt() { /* Raketen liegen ganz im Pool — nichts abzuholen */ }

  function neuerPuff(x, y, z) {
    const k = R.zeiger; R.zeiger = (k + 1) % RAUCH.max;
    if (R.alter[k] < RAUCH.leben) zaehler.ueberschrieben++;
    R.pos[k * 3] = x; R.pos[k * 3 + 1] = y; R.pos[k * 3 + 2] = z; R.alter[k] = 0;
    R.saat[k] = (saatZaehler = (saatZaehler + 0.618034) % 1); zaehler.puffs++;
  }

  function aktualisiere(dt, alpha) {
    uhr += dt;
    const GP = glueh.puffer.aPos.array, GG = glueh.puffer.aGroesse.array, GF = glueh.puffer.aFarbe.array;
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (!pool.aktiv[i]) { flog[i] = 0; continue; }
      const j = i * 3, P = pool.pos, V = pool.vorPos;
      p.set(V[j] + (P[j] - V[j]) * alpha, V[j + 1] + (P[j + 1] - V[j + 1]) * alpha, V[j + 2] + (P[j + 2] - V[j + 2]) * alpha);
      d.set(pool.vel[j], pool.vel[j + 1], pool.vel[j + 2]);
      const v = d.length() || 1;
      d.multiplyScalar(1 / v);
      // Heck hinter dem Sim-Punkt (Spitze = Sim-Punkt)
      p.addScaledVector(d, -KOERPER.laenge);
      // Rauch: ab dem Heck alle RAUCH.abstand m ein Puff (auch mehrere je Bild, auf der Strecke verteilt). Neue Rakete
      // im Slot (vorher nicht geflogen) → erst ab hier. WARUM auch unsichtbar weiterzählen: sonst Lücke beim Einschalten.
      if (!flog[i]) { letzter[j] = p.x; letzter[j + 1] = p.y; letzter[j + 2] = p.z; flog[i] = 1; }
      const lx = letzter[j], ly = letzter[j + 1], lz = letzter[j + 2];
      const sx = p.x - lx, sy = p.y - ly, sz = p.z - lz, weg = Math.hypot(sx, sy, sz);
      if (weg >= RAUCH.abstand) {
        const k = Math.min(16, Math.floor(weg / RAUCH.abstand)); // Deckel: ein Bildsprung (Pause) erzeugt keine Puff-Lawine
        for (let m = 1; m <= k; m++) { const t = m * RAUCH.abstand / weg; neuerPuff(lx + sx * t, ly + sy * t, lz + sz * t); }
        const t = k * RAUCH.abstand / weg;
        letzter[j] = lx + sx * t; letzter[j + 1] = ly + sy * t; letzter[j + 2] = lz + sz * t;
        if (k === 16) { letzter[j] = p.x; letzter[j + 1] = p.y; letzter[j + 2] = p.z; }
      }
      if (!sichtbar) continue;
      q.setFromUnitVectors(VOR, d);
      m4.compose(p, q, eins);
      koerper.setMatrixAt(n, m4);
      // Glühen knapp hinter der Düse, leichtes Flackern (fest aus Slot und Uhr, kein Zufall)
      GP[n * 3] = p.x - d.x * 0.8; GP[n * 3 + 1] = p.y - d.y * 0.8; GP[n * 3 + 2] = p.z - d.z * 0.8;
      GG[n] = GLUEH.groesse * (1 + GLUEH.flackern * Math.sin(uhr * 53 + i * 1.7));
      GF[n * 3] = GLUEH.kern[0]; GF[n * 3 + 1] = GLUEH.kern[1]; GF[n * 3 + 2] = GLUEH.kern[2];
      n++;
    }
    koerper.count = n; koerper.instanceMatrix.needsUpdate = n > 0;
    glueh.g.instanceCount = zaehler.raketen = n;
    glueh.puffer.aPos.needsUpdate = glueh.puffer.aGroesse.needsUpdate = glueh.puffer.aFarbe.needsUpdate = true;
    // Rauch: lebende Puffs dicht in die Attribute
    const RP = rauch.puffer.aPos.array, RR = rauch.puffer.aRadius.array, RA = rauch.puffer.aAlpha.array, RG = rauch.puffer.aGlut.array, RS = rauch.puffer.aSaat.array;
    let w = 0;
    for (let k = 0; k < RAUCH.max; k++) {
      const a = R.alter[k];
      if (a >= RAUCH.leben) continue;
      R.alter[k] = a + dt;
      if (!sichtbar) continue;
      const u = a / RAUCH.leben;
      RP[w * 3] = R.pos[k * 3]; RP[w * 3 + 1] = R.pos[k * 3 + 1]; RP[w * 3 + 2] = R.pos[k * 3 + 2];
      RR[w] = RAUCH.r0 + (RAUCH.rMax - RAUCH.r0) * (1 - Math.exp(-a / 0.6));
      RA[w] = Math.min(1, a / 0.05) * RAUCH.deckkraft * (1 - u) ** 1.5;
      RG[w] = Math.max(0, 1 - a / RAUCH.glutDauer) * RAUCH.glut;
      RS[w] = R.saat[k];
      w++;
    }
    rauch.g.instanceCount = w;
    for (const k in rauch.puffer) rauch.puffer[k].needsUpdate = w > 0;
  }

  function setzeSichtbar(b) { sichtbar = !!b; }

  return { nachSchritt, aktualisiere, setzeSichtbar, zaehler, netze: [koerper, gluehNetz, rauchNetz] };
}
