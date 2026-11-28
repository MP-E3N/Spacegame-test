// ZWECK: Gemeinsame Umriss-Hilfen der Brücken-Tafeln (R28): Schadenstafel (schadensbild.js) und Fluglage (fluglage.js)
//        zeichnen beide den Riss des AKTUELLEN Schiffs aus seinen Daten (R27-Weg: teile → Höhenfeld → Kugeln).
// LIEFERT: neueLeinwand(vorlage, b, h) · quelleVon(gefecht) → { art: 'teile'|'feld'|'kugeln', … } ·
//          grenzenVon(q, lafetten) → { x0, x1, y0, y1, z0, z1 } (Schiffs-Lokal) ·
//          rastereSicht(q, g, sicht, s) → { b, h, feld (Float32Array, nächste Oberfläche je Pixel, ±Infinity = leer),
//                                           naeherGroesser, mitte { x, y } (Pixel der Grenzen-Mitte) }
//          sichten (Pixel nach rechts / unten, Schiffs-Lokal +X Backbord, +Z Bug):
//            'oben'  Bug OBEN, Backbord links (Blick von oben)      — Wert = Höhe y (größer = näher)
//            'seite' Bug RECHTS, oben oben (Blick von Steuerbord)   — Wert = x (kleiner = näher)
//            'heck'  Backbord links, oben oben (Blick von achtern)  — Wert = z (kleiner = näher)
//          maskeAus(r, px, breite, versatzZeile, rgb, kante) — schreibt die Alpha-Maske (Umriss 255 · Strukturkante 185 ·
//          Fläche 50…110 nach Nähe) in ein RGBA-Feld px (Zeilenbreite breite) ab Zeile versatzZeile.
// REGEL: nur beim Aufbau (nicht je Bild) — rechnet Felder, erzeugt Leinwände. Liest die Schiffsdaten nur.
import { masse, alleTeile } from '../sim/schiffe/rumpf.js';

/** Offscreen-Leinwand: im Browser über das Dokument der Vorlage, sonst OffscreenCanvas (Worker, Node-Attrappe). */
export function neueLeinwand(vorlage, b, h) {
  let c = null;
  const doc = vorlage?.ownerDocument ?? (typeof document !== 'undefined' ? document : null);
  if (doc?.createElement) c = doc.createElement('canvas');
  else if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(b, h);
  if (!c) throw new Error('umriss: keine Offscreen-Leinwand (weder Dokument noch OffscreenCanvas)');
  c.width = b; c.height = h;
  return c;
}

/** Umriss-Quelle des Schiffs: Lofts (Bollwerk/Ambos, exakt wie rumpf.js), sonst Höhenfeld (Formen), sonst Kugeln. */
export function quelleVon(gefecht) {
  const d = gefecht.daten ?? {};
  if (d.teile) {
    const teile = alleTeile(d.teile).filter((t) => t?.ab?.length >= 2);
    if (teile.length) return { art: 'teile', teile };
  }
  if (gefecht.hoehenfeld?.oben) return { art: 'feld', feld: gefecht.hoehenfeld };
  return { art: 'kugeln', kugeln: d.kugeln ?? [] };
}

/** Achsgrenzen (Schiffs-Lokal) aus Quelle + Türmen (Lafetten ± 3 m Turmhöhe). */
export function grenzenVon(q, lafetten = []) {
  const g = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  const nimm = (x, y, z) => {
    if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; if (y < g.y0) g.y0 = y; if (y > g.y1) g.y1 = y;
    if (z < g.z0) g.z0 = z; if (z > g.z1) g.z1 = z;
  };
  if (q.art === 'teile') {
    for (const t of q.teile) for (const a of t.ab) { const x = a.x ?? 0, y = a.y ?? 0; nimm(x - a.w, y - a.h, a.z); nimm(x + a.w, y + a.h, a.z); }
  } else if (q.art === 'feld') {
    const F = q.feld;
    let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < F.nz; k++) for (let i = 0; i < F.nx; i++) {
      const o = F.oben[k * F.nx + i]; if (!Number.isFinite(o)) continue;
      const u = F.unten[k * F.nx + i], x = F.x0 + i * F.zelle, z = F.z0 + k * F.zelle;
      if (o > y1) y1 = o; if (u < y0) y0 = u; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (y1 > y0) { nimm(x0, y0, z0); nimm(x1, y1, z1); }
  } else {
    for (const k of q.kugeln) { nimm(k.x - k.r, k.y - k.r, k.z - k.r); nimm(k.x + k.r, k.y + k.r, k.z + k.r); }
  }
  for (const l of lafetten) nimm(l.x, l.y + (l.oben === false ? -3 : 3), l.z);
  if (!(g.z1 > g.z0)) { g.x0 = -10; g.x1 = 10; g.y0 = -8; g.y1 = 8; g.z0 = -60; g.z1 = 60; }
  return g;
}

const RAND = 2; // px Luft um den Umriss (Umrisslinie wird nicht abgeschnitten)

/**
 * Riss des Schiffs in einer Sicht (siehe Kopf) im Maßstab s (px/m). Pixelmitte (c + 0,5, r + 0,5).
 * WARUM je Quelle eigene Schleifen: Lofts sind je z-Scheibe Achtecke (masse + Fase wie rumpf.js), das Höhenfeld ist ein
 * x-z-Gitter mit [unten, oben], Kugeln sind die Notlösung — jede Form wird dort abgetastet, wo sie dicht ist.
 */
export function rastereSicht(q, g, sicht, s) {
  const oben = sicht === 'oben', seite = sicht === 'seite';
  // Achsen: oben (−x → rechts, −z → unten) · seite (+z → rechts, −y → unten) · heck (−x → rechts, −y → unten)
  const breiteM = seite ? g.z1 - g.z0 : g.x1 - g.x0, hoeheM = oben ? g.z1 - g.z0 : g.y1 - g.y0;
  const b = Math.max(4, Math.ceil(breiteM * s) + 2 * RAND), h = Math.max(4, Math.ceil(hoeheM * s) + 2 * RAND);
  const naeherGroesser = oben;
  const feld = new Float32Array(b * h).fill(naeherGroesser ? -Infinity : Infinity);
  const setze = naeherGroesser
    ? (c, r, v) => { const i = r * b + c; if (v > feld[i]) feld[i] = v; }
    : (c, r, v) => { const i = r * b + c; if (v < feld[i]) feld[i] = v; };
  // Pixel ↔ Modell
  const xVonSpalte = (c) => g.x1 - (c + 0.5 - RAND) / s, spalteVonX = (x) => (g.x1 - x) * s + RAND - 0.5;
  const zVonSpalte = (c) => g.z0 + (c + 0.5 - RAND) / s, spalteVonZ = (z) => (z - g.z0) * s + RAND - 0.5;
  const zVonZeile = (r) => g.z1 - (r + 0.5 - RAND) / s, zeileVonZ = (z) => (g.z1 - z) * s + RAND - 0.5;
  const yVonZeile = (r) => g.y1 - (r + 0.5 - RAND) / s, zeileVonY = (y) => (g.y1 - y) * s + RAND - 0.5;
  const c0 = (v) => Math.max(0, Math.ceil(v)), c1 = (v, n) => Math.min(n - 1, Math.floor(v));

  if (q.art === 'teile') {
    if (oben) {
      for (let r = 0; r < h; r++) {
        const z = zVonZeile(r);
        for (const t of q.teile) {
          const m = masse(t.ab, z); if (!m) continue;
          const fa = Math.min(m.w, m.h) * (t.fase ?? 0);
          for (let c = c0(spalteVonX(m.x + m.w)), e = c1(spalteVonX(m.x - m.w), b); c <= e; c++) {
            setze(c, r, m.y + m.h - Math.max(0, Math.abs(xVonSpalte(c) - m.x) - (m.w - fa)));
          }
        }
      }
    } else if (seite) {
      for (let c = 0; c < b; c++) {
        const z = zVonSpalte(c);
        for (const t of q.teile) {
          const m = masse(t.ab, z); if (!m) continue;
          const fa = Math.min(m.w, m.h) * (t.fase ?? 0);
          for (let r = c0(zeileVonY(m.y + m.h)), e = c1(zeileVonY(m.y - m.h), h); r <= e; r++) {
            setze(c, r, m.x - (m.w - Math.max(0, Math.abs(yVonZeile(r) - m.y) - (m.h - fa))));
          }
        }
      }
    } else {
      // Heck: z-Scheiben (≤ 0,5 m und ≤ 1 px), je Scheibe das Achteck |dx| ≤ w, |dy| ≤ h, |dx| + |dy| ≤ w + h − fase
      const dz = Math.min(0.5, 1 / s);
      for (let z = g.z0; z <= g.z1; z += dz) {
        for (const t of q.teile) {
          const m = masse(t.ab, z); if (!m) continue;
          const fa = Math.min(m.w, m.h) * (t.fase ?? 0);
          for (let r = c0(zeileVonY(m.y + m.h)), e = c1(zeileVonY(m.y - m.h), h); r <= e; r++) {
            const hw = Math.min(m.w, m.w + m.h - fa - Math.abs(yVonZeile(r) - m.y)); if (hw <= 0) continue;
            for (let c = c0(spalteVonX(m.x + hw)), e2 = c1(spalteVonX(m.x - hw), b); c <= e2; c++) setze(c, r, z);
          }
        }
      }
    }
  } else if (q.art === 'feld') {
    const F = q.feld, zelle = F.zelle;
    const iVon = (x) => Math.round((x - F.x0) / zelle), kVon = (z) => Math.round((z - F.z0) / zelle);
    if (oben) {
      for (let r = 0; r < h; r++) {
        const k = kVon(zVonZeile(r)); if (k < 0 || k >= F.nz) continue;
        for (let c = 0; c < b; c++) {
          const i = iVon(xVonSpalte(c)); if (i < 0 || i >= F.nx) continue;
          const o = F.oben[k * F.nx + i]; if (Number.isFinite(o)) setze(c, r, o);
        }
      }
    } else if (seite) {
      for (let c = 0; c < b; c++) {
        const k = kVon(zVonSpalte(c)); if (k < 0 || k >= F.nz) continue;
        for (let i = 0; i < F.nx; i++) {
          const o = F.oben[k * F.nx + i]; if (!Number.isFinite(o)) continue;
          const u = F.unten[k * F.nx + i], x = F.x0 + i * zelle;
          for (let r = c0(zeileVonY(o)), e = c1(zeileVonY(u), h); r <= e; r++) setze(c, r, x);
        }
      }
    } else {
      for (let c = 0; c < b; c++) {
        const i = iVon(xVonSpalte(c)); if (i < 0 || i >= F.nx) continue;
        for (let k = 0; k < F.nz; k++) {
          const o = F.oben[k * F.nx + i]; if (!Number.isFinite(o)) continue;
          const u = F.unten[k * F.nx + i], z = F.z0 + k * zelle;
          for (let r = c0(zeileVonY(o)), e = c1(zeileVonY(u), h); r <= e; r++) setze(c, r, z);
        }
      }
    }
  } else {
    for (const kg of q.kugeln) {
      const rr = kg.r * kg.r;
      // Bildachsen der Sicht: (a = waagerecht, v = senkrecht), Tiefe d
      const ca = oben || !seite ? spalteVonX(kg.x) : spalteVonZ(kg.z), cr = oben ? zeileVonZ(kg.z) : zeileVonY(kg.y);
      const rp = kg.r * s;
      for (let r = c0(cr - rp), er = c1(cr + rp, h); r <= er; r++) {
        for (let c = c0(ca - rp), ec = c1(ca + rp, b); c <= ec; c++) {
          let d2;
          if (oben) { const dx = xVonSpalte(c) - kg.x, dz = zVonZeile(r) - kg.z; d2 = rr - dx * dx - dz * dz; if (d2 >= 0) setze(c, r, kg.y + Math.sqrt(d2)); }
          else if (seite) { const dz = zVonSpalte(c) - kg.z, dy = yVonZeile(r) - kg.y; d2 = rr - dz * dz - dy * dy; if (d2 >= 0) setze(c, r, kg.x - Math.sqrt(d2)); }
          else { const dx = xVonSpalte(c) - kg.x, dy = yVonZeile(r) - kg.y; d2 = rr - dx * dx - dy * dy; if (d2 >= 0) setze(c, r, kg.z - Math.sqrt(d2)); }
        }
      }
    }
  }
  return { b, h, feld, naeherGroesser, mitte: { x: b / 2, y: h / 2 } };
}

/**
 * Alpha-Maske aus einem Sicht-Feld (gleiche Stufen wie die Schadenstafel R27): Umriss 255 · Strukturkante 185 (Sprung
 * > kante m zum Nachbarn) · Fläche 50…110 nach Nähe. rgb = [r, g, b] (Tafel R27: weiß, Fluglage: Phosphorgrün).
 * Liefert die Zahl belegter Pixel.
 */
export function maskeAus(R, px, breite, versatzZeile = 0, rgb = [255, 255, 255], kante = 0.9) {
  const { b, h, feld, naeherGroesser } = R;
  let lo = Infinity, hi = -Infinity, n = 0;
  for (let i = 0; i < feld.length; i++) { const v = feld[i]; if (Number.isFinite(v)) { n++; if (v < lo) lo = v; if (v > hi) hi = v; } }
  const sp = hi > lo ? hi - lo : 1, voll = (i) => Number.isFinite(feld[i]);
  for (let r = 0; r < h; r++) for (let c = 0; c < b; c++) {
    const i = r * b + c; if (!voll(i)) continue;
    const v = feld[i];
    const rand = c === 0 || c === b - 1 || r === 0 || r === h - 1 || !voll(i - 1) || !voll(i + 1) || !voll(i - b) || !voll(i + b);
    let a;
    if (rand) a = 255;
    else if (Math.abs(v - feld[i + 1]) > kante || Math.abs(v - feld[i + b]) > kante) a = 185;
    else a = Math.round(50 + 60 * (naeherGroesser ? (v - lo) / sp : (hi - v) / sp));
    const o = ((r + versatzZeile) * breite + c) * 4;
    px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2]; px[o + 3] = a;
  }
  return n;
}
