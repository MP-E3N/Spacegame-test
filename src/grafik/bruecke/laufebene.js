// ZWECK: Laufebene der Brücke (R48, E-R48-1, Setbauer): wo darf der Körper stehen, wie hoch ist das Auge. Eine Stelle für
//        bruecke.js (Ich-Sicht) UND tests/bruecke.mjs (Gehprobe ohne Browser) — damit der Test dieselbe Regel prüft, die das
//        Spiel benutzt.
// LIEFERT: laufebene(begehbar, radius) → { boden, stufe, frei(x, z), auge(x, z), augeNach(augeY, x, z, dt), schritt(pos, vx, vz, dt) }
//          · AUGE (1,7 m) · AUGE_GLATT (1/s)
// REGEL: begehbar = { grenze, hindernisse [{ minX, maxX, minZ, maxZ }], boden?(x, z), stufe? } (Schnittstelle G der Räume).
//        Ohne boden (Varianten A/B): frei wie vor R48 (Grenze + Kästen um radius vergrößert), Auge fest 1,7 m.
//        Mit boden (Variante C): zusätzlich weicht der Boden unter dem Körper (Mitte + 8 Randpunkte im radius) um höchstens
//        stufe von der Mitte ab — Treppenstufen (0,15 m bei 0,30 m Auftritt > radius) gehen, eine 0,6-m-Kante nicht.
//        Auge = boden(x, z) + 1,7 m, beim Gehen exponentiell geglättet. Keine neuen Objekte je Aufruf.
// WARUM 8 Randpunkte statt nur der Mitte: sonst stünde man mit halbem Körper über der Podestkante (Kamera 0,28 m vor der
//        senkrechten Stirn) bzw. liefe 0,28 m über den Rand ins Leere, bevor die Mitte den Sprung bemerkt.
export const AUGE = 1.7;
/** 1/s: Auge folgt der Bodenhöhe (0,15-m-Stufe ≈ 90 % in 0,2 s). */
export const AUGE_GLATT = 12;

export function laufebene(begehbar, radius) {
  const B = begehbar, R = radius;
  const boden = typeof B.boden === 'function' ? B.boden : null, stufe = B.stufe ?? 0.25;
  const rand8 = [...Array(8).keys()].map((i) => [Math.cos(i * Math.PI / 4) * R, Math.sin(i * Math.PI / 4) * R]);
  function frei(x, z) {
    const g = B.grenze;
    if (x < g.minX + R || x > g.maxX - R || z < g.minZ + R || z > g.maxZ - R) return false;
    for (const h of B.hindernisse) if (x > h.minX - R && x < h.maxX + R && z > h.minZ - R && z < h.maxZ + R) return false;
    if (boden) {
      const b0 = boden(x, z);
      for (const [dx, dz] of rand8) if (Math.abs(boden(x + dx, z + dz) - b0) > stufe) return false;
    }
    return true;
  }
  /** Augenhöhe an (x, z) ohne Glättung. */
  const auge = (x, z) => (boden ? boden(x, z) : 0) + AUGE;
  /** Geglättete Augenhöhe nach dt (ohne boden: fest AUGE). */
  const augeNach = (augeY, x, z, dt) => (boden ? augeY + (auge(x, z) - augeY) * Math.min(1, AUGE_GLATT * dt) : AUGE);
  /** Ein Laufschritt wie bruecke.js: erst x, dann z, jeweils nur wenn frei. pos { x, z } wird verändert. → [xOk, zOk] */
  function schritt(pos, vx, vz, dt) {
    const nx = pos.x + vx * dt, nz = pos.z + vz * dt;
    const xOk = frei(nx, pos.z); if (xOk) pos.x = nx;
    const zOk = frei(pos.x, nz); if (zOk) pos.z = nz;
    return [xOk, zOk];
  }
  return { boden, stufe, frei, auge, augeNach, schritt };
}
