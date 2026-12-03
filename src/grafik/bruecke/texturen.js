// ZWECK: Texturen der Gefechtszentrale (Brücke, R24) komplett aus Code: Wandplatten mit Nieten, Riffelblech,
//        Schalttafeln mit Lampen, Röhrenschirm-Attrappen, Gitter der Lagetisch-Platte, Warnstreifen, Platzhalter-Bild
//        für die Bedienschirme.
// LIEFERT: brueckenTexturen() → { wand, wandRelief, boden, bodenRelief, tafel, tafelLeucht, deko, glas, warn,
//          schirmGruen, schirmBernstein, bedien, bedienLeucht (R35), schaden } (alles THREE.DataTexture) · KACHEL = { wand, boden, tafel,
//          warn, bedien } (m je Kachel) · R34: schildUV(text) → { u0, u1, v0, v1, verh } (Schilder-Atlas in bedien) ·
//          SCHILD_TEXTE · R35: HELL_SCHILDER, LEUCHT_UV (bernsteinfarbenes Leuchtfeld im Atlas)
// REGEL: kein DOM (DataTexture statt Canvas) → der Raum lässt sich in node bauen und zählen (tests/bruecke.mjs).
//        Fester Startwert (zufall) → gleiches Bild bei jedem Start. Bildzeile 0 = OBEN (wird beim Erzeugen gedreht,
//        weil DataTexture keine flipY kennt: Zeile 0 der Daten = v 0 = unten).
// WARUM eigener kleiner Pinsel statt Canvas: Rechtecke/Kreise/Rauschen reichen für Platten, Nieten und Lampen, und
//        die Kacheln werden durch Umbruch an den Rändern nahtlos.
import * as THREE from 'three';
import { zufall } from '../zufall.js';

export const KACHEL = { wand: 2, boden: 1, tafel: 1, warn: 0.5, bedien: 1 };

/** Kleines RGB-Bild mit Werten 0..1 und Umbruch an den Rändern (nahtlose Kacheln). */
class Bild {
  constructor(b, h = b) { this.b = b; this.h = h; this.p = new Float32Array(b * h * 3); }
  fuelle(r, g, bl) { for (let i = 0; i < this.p.length; i += 3) { this.p[i] = r; this.p[i + 1] = g; this.p[i + 2] = bl; } return this; }
  setze(x, y, r, g, bl, a = 1) {
    const xi = ((Math.round(x) % this.b) + this.b) % this.b, yi = ((Math.round(y) % this.h) + this.h) % this.h;
    const i = (yi * this.b + xi) * 3, p = this.p;
    p[i] += (r - p[i]) * a; p[i + 1] += (g - p[i + 1]) * a; p[i + 2] += (bl - p[i + 2]) * a;
  }
  rechteck(x, y, w, h, r, g, bl, a = 1) {
    for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) this.setze(i, j, r, g, bl, a);
  }
  rahmen(x, y, w, h, d, r, g, bl, a = 1) {
    this.rechteck(x, y, w, d, r, g, bl, a); this.rechteck(x, y + h - d, w, d, r, g, bl, a);
    this.rechteck(x, y + d, d, h - 2 * d, r, g, bl, a); this.rechteck(x + w - d, y + d, d, h - 2 * d, r, g, bl, a);
  }
  /** Kreisscheibe (weicher Rand 1 px); ring > 0 = nur Ring dieser Breite. */
  kreis(cx, cy, rad, r, g, bl, a = 1, ring = 0) {
    for (let j = Math.floor(cy - rad - 1); j <= Math.ceil(cy + rad + 1); j++) for (let i = Math.floor(cx - rad - 1); i <= Math.ceil(cx + rad + 1); i++) {
      const d = Math.hypot(i - cx, j - cy);
      let k = Math.min(1, Math.max(0, rad + 0.5 - d));
      if (ring > 0) k *= Math.min(1, Math.max(0, d - (rad - ring) + 0.5));
      if (k > 0) this.setze(i, j, r, g, bl, a * k);
    }
  }
  linie(x0, y0, x1, y1, r, g, bl, a = 1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let s = 0; s <= n; s++) this.setze(x0 + (x1 - x0) * s / n, y0 + (y1 - y0) * s / n, r, g, bl, a);
  }
  /** Helligkeit je Pixel ändern (gleich für alle Kanäle). */
  rauschen(rnd, staerke) { for (let i = 0; i < this.p.length; i += 3) { const k = (rnd() - 0.5) * staerke; this.p[i] += k; this.p[i + 1] += k; this.p[i + 2] += k; } }
  textur({ srgb = true } = {}) {
    const d = new Uint8Array(this.b * this.h * 4);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.b; x++) {
      const q = (y * this.b + x) * 3, z = ((this.h - 1 - y) * this.b + x) * 4; // Zeile 0 (oben) → v = 1
      for (let c = 0; c < 3; c++) d[z + c] = Math.max(0, Math.min(255, Math.round(this.p[q + c] * 255)));
      d[z + 3] = 255;
    }
    const t = new THREE.DataTexture(d, this.b, this.h, THREE.RGBAFormat);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }
}

const g8 = (v) => v / 255;

/** Wandplatten 1 × 0,5 m (versetzt), Fugen, Nietenreihen, Schmutzläufer, Lackabplatzer. 512 px = 2 m. */
function wandTexturen(rnd) {
  const N = 512, PM = N / 2;  // 256 px je Meter
  const f = new Bild(N).fuelle(g8(74), g8(80), g8(76)), b = new Bild(N).fuelle(0.5, 0.5, 0.5);
  const ph = PM / 2;          // Plattenhöhe 0,5 m
  for (let reihe = 0; reihe < 4; reihe++) {
    const versatz = (reihe % 2) * PM / 2;
    for (let s = 0; s < 2; s++) {
      const x = s * PM + versatz, y = reihe * ph;
      const t = (rnd() - 0.5) * 0.05, warm = rnd() < 0.15 ? 0.015 : 0;
      f.rechteck(x, y, PM, ph, g8(74) + t + warm, g8(80) + t, g8(76) + t - warm);
      // Schmutz sammelt sich unten an jeder Platte (WARUM: Kondenswasser läuft ab)
      for (let k = 0; k < 24; k++) f.rechteck(x, y + ph - 24 + k, PM, 1, g8(40), g8(42), g8(38), 0.012 * k * 0.25);
      // Fuge + Kantenlicht oben/links
      f.rechteck(x, y, PM, 2, g8(30), g8(32), g8(30)); f.rechteck(x, y, 2, ph, g8(30), g8(32), g8(30));
      f.rechteck(x + 2, y + 2, PM - 2, 1, g8(120), g8(126), g8(120), 0.5); f.rechteck(x + 2, y + 2, 1, ph - 2, g8(120), g8(126), g8(120), 0.5);
      b.rechteck(x, y, PM, 3, 0, 0, 0); b.rechteck(x, y, 3, ph, 0, 0, 0);
      // Nieten entlang der Ränder, Abstand ~6 cm
      for (let i = 10; i < PM - 4; i += 16) for (const yy of [y + 8, y + ph - 7]) {
        f.kreis(x + i, yy, 2.6, g8(96), g8(100), g8(96)); f.kreis(x + i - 0.7, yy - 0.7, 1.1, g8(150), g8(152), g8(146), 0.6);
        b.kreis(x + i, yy, 2.6, 1, 1, 1);
      }
      for (let j = 18; j < ph - 12; j += 16) for (const xx of [x + 8, x + PM - 7]) {
        f.kreis(xx, y + j, 2.6, g8(96), g8(100), g8(96)); b.kreis(xx, y + j, 2.6, 1, 1, 1);
      }
    }
  }
  // Schmutzläufer senkrecht, Kratzer, Lackabplatzer (blankes Metall)
  for (let k = 0; k < 40; k++) {
    const x = rnd() * N, y = rnd() * N, l = 20 + rnd() * 90, w = 1 + rnd() * 3;
    for (let j = 0; j < l; j++) f.rechteck(x, y + j, w, 1, g8(36), g8(34), g8(30), 0.18 * (1 - j / l));
  }
  for (let k = 0; k < 60; k++) {
    const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI, l = 6 + rnd() * 26;
    f.linie(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, g8(128), g8(130), g8(124), 0.35);
  }
  for (let k = 0; k < 30; k++) { const x = rnd() * N, y = rnd() * N; f.kreis(x, y, 1 + rnd() * 3, g8(140), g8(138), g8(130), 0.7); }
  f.rauschen(rnd, 0.035); b.rauschen(rnd, 0.06);
  return { wand: f.textur(), wandRelief: b.textur({ srgb: false }) };
}

/** Riffelblech (Tränenmuster, wechselnd ±45°) mit Fugen am Kachelrand. 256 px = 1 m. */
function bodenTexturen(rnd) {
  const N = 256;
  const f = new Bild(N).fuelle(g8(78), g8(78), g8(76)), b = new Bild(N).fuelle(0.35, 0.35, 0.35);
  const R = 16;
  for (let j = 0; j < N / R; j++) for (let i = 0; i < N / R; i++) {
    const cx = i * R + R / 2, cy = j * R + R / 2, a = ((i + j) % 2 ? 1 : -1) * Math.PI / 4;
    for (let s = -5; s <= 5; s += 0.5) {
      const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s, rad = 2.2 * Math.sqrt(1 - (s / 5.5) ** 2);
      f.kreis(x, y, rad, g8(112), g8(112), g8(108), 0.6); b.kreis(x, y, rad, 1, 1, 1, 0.8);
    }
  }
  f.rechteck(0, 0, N, 2, g8(28), g8(28), g8(28)); f.rechteck(0, 0, 2, N, g8(28), g8(28), g8(28));
  b.rechteck(0, 0, N, 2, 0, 0, 0); b.rechteck(0, 0, 2, N, 0, 0, 0);
  // Abrieb (hell) und Schmutzflecken (dunkel)
  for (let k = 0; k < 18; k++) f.kreis(rnd() * N, rnd() * N, 8 + rnd() * 22, g8(50), g8(48), g8(44), 0.12);
  for (let k = 0; k < 10; k++) f.kreis(rnd() * N, rnd() * N, 10 + rnd() * 20, g8(120), g8(120), g8(116), 0.08);
  f.rauschen(rnd, 0.05); b.rauschen(rnd, 0.05);
  return { boden: f.textur(), bodenRelief: b.textur({ srgb: false }) };
}

/** Schalttafeln: Felder à 25 cm mit Instrumenten, Tasterreihen, Lampenfeldern, Beschriftungsstreifen. 512 px = 1 m.
 *  Zweite Karte = Leuchtkarte (emissiveMap): nur die Lampen, gedämpft (≤ 0,8 → unter der Bloom-Schwelle). */
function tafelTexturen(rnd) {
  const N = 512, F = 128;
  const f = new Bild(N).fuelle(g8(46), g8(50), g8(46)), e = new Bild(N).fuelle(0, 0, 0);
  const LAMPE = [[0.25, 0.85, 0.35], [0.95, 0.6, 0.12], [0.9, 0.16, 0.1], [0.75, 0.75, 0.65]];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * F, y = j * F, art = Math.floor(rnd() * 4);
    f.rechteck(x + 3, y + 3, F - 6, F - 6, g8(54), g8(58), g8(53));
    f.rahmen(x + 3, y + 3, F - 6, F - 6, 2, g8(24), g8(26), g8(24));
    f.kreis(x + 9, y + 9, 2, g8(110), g8(110), g8(104)); f.kreis(x + F - 9, y + 9, 2, g8(110), g8(110), g8(104));
    f.kreis(x + 9, y + F - 9, 2, g8(110), g8(110), g8(104)); f.kreis(x + F - 9, y + F - 9, 2, g8(110), g8(110), g8(104));
    f.rechteck(x + 16, y + 14, F - 32, 9, g8(170), g8(168), g8(150)); // Beschriftungsstreifen (ohne Text)
    for (let k = 0; k < 5; k++) f.rechteck(x + 20 + k * 18, y + 17, 10, 3, g8(40), g8(40), g8(36));
    if (art === 0) {        // Rundinstrument
      f.kreis(x + F / 2, y + 74, 34, g8(20), g8(20), g8(20)); f.kreis(x + F / 2, y + 74, 30, g8(200), g8(196), g8(176));
      for (let t = 0; t < 11; t++) { const a = Math.PI * (0.8 + t * 0.14); f.linie(x + 64 + Math.cos(a) * 24, y + 74 + Math.sin(a) * 24, x + 64 + Math.cos(a) * 29, y + 74 + Math.sin(a) * 29, g8(30), g8(30), g8(30)); }
      const a = Math.PI * (0.9 + rnd() * 1.2); f.linie(x + 64, y + 74, x + 64 + Math.cos(a) * 26, y + 74 + Math.sin(a) * 26, g8(150), g8(30), g8(20));
      f.kreis(x + 64, y + 74, 3, g8(30), g8(30), g8(30));
    } else if (art === 1) { // Tasterreihen
      const KAPPE = [[0.45, 0.12, 0.1], [0.18, 0.4, 0.2], [0.6, 0.5, 0.2], [0.65, 0.65, 0.6]];
      for (let r = 0; r < 3; r++) for (let s = 0; s < 4; s++) {
        const k = KAPPE[Math.floor(rnd() * 4)], cx = x + 26 + s * 25, cy = y + 46 + r * 27;
        f.rechteck(cx - 9, cy - 9, 18, 18, g8(22), g8(22), g8(22)); f.rechteck(cx - 7, cy - 7, 14, 14, k[0], k[1], k[2]);
        f.rechteck(cx - 7, cy - 7, 14, 2, 1, 1, 1, 0.15);
      }
    } else if (art === 2) { // Lampenfeld
      for (let r = 0; r < 4; r++) for (let s = 0; s < 5; s++) {
        const cx = x + 24 + s * 20, cy = y + 44 + r * 19, l = LAMPE[Math.floor(rnd() * 4)], an = rnd() < 0.55;
        f.kreis(cx, cy, 6, g8(18), g8(18), g8(18)); f.kreis(cx, cy, 4, l[0] * 0.45, l[1] * 0.45, l[2] * 0.45);
        if (an) { e.kreis(cx, cy, 4, l[0] * 0.8, l[1] * 0.8, l[2] * 0.8); e.kreis(cx, cy, 6.5, l[0] * 0.25, l[1] * 0.25, l[2] * 0.25, 0.6); }
      }
    } else {                // Schieber/Skalen + Kippschalter-Sockel
      for (let s = 0; s < 4; s++) {
        const cx = x + 26 + s * 25;
        f.rechteck(cx - 2, y + 36, 4, 70, g8(16), g8(16), g8(16));
        for (let t = 0; t < 8; t++) f.rechteck(cx + 5, y + 38 + t * 9, 6, 1, g8(160), g8(160), g8(150));
        const p = y + 40 + rnd() * 60; f.rechteck(cx - 7, p, 14, 7, g8(120), g8(118), g8(110));
      }
    }
  }
  f.rauschen(rnd, 0.03);
  return { tafel: f.textur(), tafelLeucht: e.textur() };
}

/** Röhrenschirm-Attrappen, 4 Viertel à 256 px: grünes Oszillogramm, grüner Zeilenblock, Bernstein-Rundsicht,
 *  Bernstein-Balken. Zeilenraster + Randabfall wie bei Röhren. Werte ≤ 0,85 (Bloom nur an hellen Spuren). */
function dekoTextur(rnd) {
  const N = 512, H = 256;
  const f = new Bild(N).fuelle(0.01, 0.015, 0.01);
  const GR = [0.2, 0.85, 0.35], BE = [0.95, 0.6, 0.15];
  const viertel = (qx, qy, farbe) => { for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) f.setze(qx + i, qy + j, farbe[0] * 0.05, farbe[1] * 0.05, farbe[2] * 0.05); };
  viertel(0, 0, GR); viertel(H, 0, GR); viertel(0, H, BE); viertel(H, H, BE);
  // 1) Oszillogramm
  for (let k = 0; k < 3; k++) { let alt = 0; for (let i = 8; i < H - 8; i++) { const y = 70 + k * 60 + Math.sin(i * (0.05 + k * 0.03)) * (18 - k * 4) + (rnd() - 0.5) * 3; if (i > 8) f.linie(i - 1, alt, i, y, ...GR, 0.9); alt = y; } }
  for (let i = 0; i < H; i += 32) f.rechteck(i, 0, 1, H, ...GR, 0.12);
  for (let j = 0; j < H; j += 32) f.rechteck(0, j, H, 1, ...GR, 0.12);
  // 2) Zeilenblock (Strichtext)
  for (let r = 0; r < 18; r++) { let x = H + 14; while (x < N - 20) { const w = 4 + Math.floor(rnd() * 22); if (rnd() < 0.85) f.rechteck(x, 16 + r * 13, w, 6, ...GR, 0.75); x += w + 5; } }
  // 3) Rundsicht mit Strahl und Echos
  const cx = H / 2, cy = H + H / 2;
  for (const r of [40, 80, 115]) f.kreis(cx, cy, r, ...BE, 0.35, 1.5);
  f.linie(cx - 118, cy, cx + 118, cy, ...BE, 0.25); f.linie(cx, cy - 118, cx, cy + 118, ...BE, 0.25);
  for (let s = 0; s < 40; s++) { const a = -0.9 + s * 0.02; f.linie(cx, cy, cx + Math.cos(a) * 115, cy + Math.sin(a) * 115, ...BE, 0.05 + s * 0.012); }
  for (let k = 0; k < 9; k++) { const a = rnd() * 6.28, r = 20 + rnd() * 90; f.kreis(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.5, ...BE, 0.9); }
  // 4) Balken
  for (let s = 0; s < 9; s++) { const h = 40 + rnd() * 150; f.rechteck(H + 20 + s * 25, H + 230 - h, 16, h, ...BE, 0.7); }
  f.rechteck(H + 10, H + 232, H - 20, 2, ...BE, 0.8);
  // Zeilenraster + Randabfall je Viertel
  for (let j = 0; j < N; j += 2) f.rechteck(0, j, N, 1, 0, 0, 0, 0.35);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i % H) / H - 0.5, v = (j % H) / H - 0.5, k = Math.min(1, (u * u + v * v) * 2.2);
    const q = (j * N + i) * 3; f.p[q] *= 1 - k * 0.7; f.p[q + 1] *= 1 - k * 0.7; f.p[q + 2] *= 1 - k * 0.7;
  }
  return f.textur();
}

/** Platzhalter für Bedienschirme: dunkles Röhrenbild mit Rahmen, Fadenkreuz, Testbalken. Oberseite = Bild oben. */
function schirmPlatzhalter(farbe) {
  const B = 256, H = 160;
  const f = new Bild(B, H).fuelle(farbe[0] * 0.06, farbe[1] * 0.06, farbe[2] * 0.06);
  f.rahmen(6, 6, B - 12, H - 12, 2, ...farbe, 0.6);
  f.linie(B / 2, 20, B / 2, H - 20, ...farbe, 0.25); f.linie(20, H / 2, B - 20, H / 2, ...farbe, 0.25);
  f.kreis(B / 2, H / 2, 30, ...farbe, 0.4, 1.5);
  for (let s = 0; s < 6; s++) f.rechteck(20 + s * 12, 16, 8, 8, ...farbe, 0.2 + s * 0.12);  // oben links: Treppe = Lage prüfbar
  f.rechteck(B - 60, H - 22, 40, 6, ...farbe, 0.7);                                            // unten rechts: Balken
  for (let j = 0; j < H; j += 2) f.rechteck(0, j, B, 1, 0, 0, 0, 0.3);
  const t = f.textur(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/** Lagetisch-Platte: Polarraster (Ringe + Speichen) + feines Quadratgitter, sehr dunkel. UV der Kreisscheibe 0..1. */
function glasTextur() {
  const N = 512;
  const f = new Bild(N).fuelle(0, 0, 0), c = N / 2;
  for (let i = 0; i < N; i += 16) { f.rechteck(i, 0, 1, N, 0.03, 0.08, 0.05); f.rechteck(0, i, N, 1, 0.03, 0.08, 0.05); }
  for (const r of [64, 128, 192, 250]) f.kreis(c, c, r, 0.12, 0.35, 0.2, 1, 1.5);
  for (let s = 0; s < 12; s++) { const a = s * Math.PI / 6; f.linie(c + Math.cos(a) * 20, c + Math.sin(a) * 20, c + Math.cos(a) * 250, c + Math.sin(a) * 250, 0.08, 0.25, 0.14, 1); }
  f.kreis(c, c, 4, 0.2, 0.5, 0.3);
  const t = f.textur(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/** Bedienplatte der Kampfstationen (R25): ruhiges, dunkles Panzerblech mit Plattenfugen, Eckbolzen, wenigen
 *  Beschriftungsschildern und Abrieb — KEINE gemalten Knöpfe (Nutzer: „nicht unendlich viele Knöpfe“). 256 px = 1 m. */
function bedienTextur(rnd) {
  const N = 256, P = N / 2;
  const f = new Bild(N).fuelle(g8(50), g8(54), g8(50));
  for (let s = 0; s < 2; s++) for (let r = 0; r < 2; r++) {
    const x = s * P, y = r * P, t = (rnd() - 0.5) * 0.03;
    f.rechteck(x, y, P, P, g8(50) + t, g8(54) + t, g8(50) + t);
    f.rechteck(x, y, P, 2, g8(22), g8(24), g8(22)); f.rechteck(x, y, 2, P, g8(22), g8(24), g8(22));
    f.rechteck(x + 2, y + 2, P - 2, 1, g8(96), g8(100), g8(94), 0.4);
    for (const [bx, by] of [[9, 9], [P - 9, 9], [9, P - 9], [P - 9, P - 9]]) {
      f.kreis(x + bx, y + by, 3.2, g8(30), g8(30), g8(28)); f.kreis(x + bx, y + by, 2.4, g8(104), g8(106), g8(100));
      f.linie(x + bx - 2, y + by, x + bx + 2, y + by, g8(40), g8(40), g8(36));
    }
    // ein Beschriftungsschild je Platte (Strichtext), nicht jede Platte
    if (rnd() < 0.7) {
      const lx = x + 20 + rnd() * 40, ly = y + 24 + rnd() * 70;
      f.rechteck(lx, ly, 44, 10, g8(168), g8(164), g8(146)); f.rahmen(lx, ly, 44, 10, 1, g8(60), g8(60), g8(54));
      for (let k = 0; k < 4; k++) f.rechteck(lx + 4 + k * 10, ly + 4, 6, 2, g8(40), g8(40), g8(36));
    }
  }
  for (let k = 0; k < 26; k++) {
    const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI, l = 5 + rnd() * 20;
    f.linie(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, g8(110), g8(112), g8(104), 0.3);
  }
  for (let k = 0; k < 8; k++) f.kreis(rnd() * N, rnd() * N, 6 + rnd() * 14, g8(34), g8(34), g8(30), 0.12);
  f.rauschen(rnd, 0.03);
  // R34: Schilder-Atlas oben im Bild (Zeilen 0 … ~130 = v 0,49 … 1). WARUM dort: die Bedienplatten kacheln nur v 0 … 0,4
  // (0,4 m Tiefe bei 1 m je Kachel) — der Atlas taucht auf keiner Platte auf, braucht aber kein eigenes Material
  // (= kein Draw-Call). Nach dem Rauschen gemalt → Schrift scharf; verbraucht kein rnd (Bild sonst bitgleich).
  // R35: Leuchtkarte der Schilder (nur die Schriftpunkte hell, sonst schwarz) → emissiveMap des bedien-Materials. WARUM:
  // die senkrechten Schubhebel-Schilder im Navigator-Fach bekommen kaum Deckenlicht — hinterleuchtet bleiben alle Schilder
  // lesbar, ohne eigenes Material (= kein Draw-Call); die Platten selbst leuchten nicht (schwarz in der Karte).
  const l = new Bild(N).fuelle(0, 0, 0);
  for (const [text, r] of schildLage) {
    f.rechteck(r.x, r.y, r.w, r.h, g8(26), g8(28), g8(26));
    let x0 = r.x + SCHILD.rand;
    for (const ch of text) {
      const gl = GLYPHEN[ch];
      if (gl) for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (gl[j][i] === '1') {
        f.rechteck(x0 + i * SCHILD.px, r.y + SCHILD.rand + j * SCHILD.px, SCHILD.px, SCHILD.px, g8(214), g8(208), g8(180));
        const hl = HELL_SCHILDER.has(text) ? g8(255) : g8(166);   // R35: Schub-Rasten voll hell, übrige gedämpft
        l.rechteck(x0 + i * SCHILD.px, r.y + SCHILD.rand + j * SCHILD.px, SCHILD.px, SCHILD.px, hl, hl * 0.97, hl * 0.84);
      }
      x0 += 6 * SCHILD.px;
    }
  }
  // R35 Leuchtfeld (Bernstein) für hinterleuchtete Schlitze/Streifen: in Grundbild UND Leuchtkarte (WARUM beides: auch
  // ohne Licht bernstein, im Stromausfall dimmt es über das bedien-Material mit)
  f.rechteck(LEUCHT.x, LEUCHT.y, LEUCHT.w, LEUCHT.h, g8(255), g8(170), g8(60));
  l.rechteck(LEUCHT.x, LEUCHT.y, LEUCHT.w, LEUCHT.h, g8(255), g8(160), g8(40));
  return { bedien: f.textur(), bedienLeucht: l.textur() };
}

/** R34 Beschriftung der Bedienelemente: 5×7-Pixelschrift, nur die gebrauchten Zeichen (Zeile 0 oben). */
const GLYPHEN = Object.fromEntries(Object.entries({
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010',
  Z: '11111 00001 00010 00100 01000 10000 11111', Ü: '01010 00000 10001 10001 10001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110',
}).map(([k, v]) => [k, v.split(' ')]));
/** Alle Schilder (Text muss hier stehen, sonst wirft schildUV). */
export const SCHILD_TEXTE = ['ZURÜCK', 'HALT', 'LANGSAM', 'HALBE', 'VOLLE', 'REICHWEITE KM', 'ANTRIEB', 'WAFFEN', 'REPARATUR',
  'AUSSEN', 'SCHUB', '1', '2', '3', '4', '5', '6'];
/** px = Pixel je Schriftpunkt, rand = Rand um die Schrift (px), zeile = Zeilenabstand im Atlas (px), N = Bildbreite. */
const SCHILD = { px: 2, rand: 2, zeile: 20, y0: 4, luecke: 4, N: 256 };
/** text → { x, y, w, h } in Bildpixeln (Zeile 0 oben); einfacher Zeilen-Packer, fest → gleiche UVs bei jedem Bau. */
const schildLage = new Map();
{
  let x = 0, y = SCHILD.y0;
  for (const t of SCHILD_TEXTE) {
    const w = ([...t].length * 6 - 1) * SCHILD.px + 2 * SCHILD.rand, h = 7 * SCHILD.px + 2 * SCHILD.rand;
    if (x + w > SCHILD.N) { x = 0; y += SCHILD.zeile; }
    schildLage.set(t, { x, y, w, h });
    x += w + SCHILD.luecke;
  }
}
/** R35: Schilder, die in der Leuchtkarte voll hell stehen (Schubhebel-Rasten im Navigator-Fach). */
export const HELL_SCHILDER = new Set(['ZURÜCK', 'HALT', 'LANGSAM', 'HALBE', 'VOLLE', 'SCHUB']);
/** R35 Leuchtfeld im Atlas (Bildpixel, unter den Schildern, über dem Platten-Bereich v ≤ 0,4). */
const LEUCHT = { x: 0, y: 112, w: 32, h: 16 };
/** UV-Mitte des Leuchtfelds (Rand 4 px weg vom Filter-Saum) → { u0, u1, v0, v1 }. */
export const LEUCHT_UV = { u0: (LEUCHT.x + 4) / 256, u1: (LEUCHT.x + LEUCHT.w - 4) / 256, v0: 1 - (LEUCHT.y + LEUCHT.h - 4) / 256, v1: 1 - (LEUCHT.y + 4) / 256 };
/** UV-Rechteck eines Schilds in T.bedien (v = 1 oben) + Seitenverhältnis Breite/Höhe. */
export function schildUV(text) {
  const r = schildLage.get(text);
  if (!r) throw new Error('Schild ohne Atlas-Eintrag: ' + text);
  const N = SCHILD.N;
  return { u0: r.x / N, u1: (r.x + r.w) / N, v0: 1 - (r.y + r.h) / N, v1: 1 - r.y / N, verh: r.w / r.h };
}

/** Schadenstafel der Technik (R25): Schiffsriss von oben mit 8 Abteilungen, Rumpf grün, zwei Abteilungen bernstein,
 *  eine rot — liest sich auf 2 m als „Schadensbild“. Werte ≤ 0,85 (unter der Bloom-Schwelle). Bild oben = Bug. */
function schadenTextur() {
  const B = 256, H = 192;
  const GR = [0.2, 0.8, 0.32], BE = [0.95, 0.58, 0.12], RO = [0.9, 0.12, 0.06];
  const f = new Bild(B, H).fuelle(0.012, 0.03, 0.016);
  f.rahmen(4, 4, B - 8, H - 8, 2, ...GR, 0.45);
  // Rumpf: Spitze oben (Bug), breiter Körper, Triebwerke unten
  const cx = B / 2, oben = 18, unten = H - 22, breit = 46;
  const rand = (y) => (y < oben + 40 ? breit * (y - oben) / 40 : breit);
  const zellen = [['g', 'g'], ['b', 'g'], ['g', 'r'], ['g', 'b']];
  for (let r = 0; r < 4; r++) for (let s = 0; s < 2; s++) {
    const y0 = oben + 44 + r * ((unten - oben - 50) / 4), y1 = y0 + (unten - oben - 50) / 4 - 4;
    const x0 = s ? cx + 3 : cx - breit + 3, k = zellen[r][s], c = k === 'r' ? RO : k === 'b' ? BE : GR;
    f.rechteck(x0, y0, breit - 6, y1 - y0, ...c, k === 'g' ? 0.14 : 0.55);
    f.rahmen(x0, y0, breit - 6, y1 - y0, 1, ...c, 0.8);
  }
  for (let y = oben; y < unten; y++) { const w = rand(y); f.setze(cx - w, y, ...GR, 0.9); f.setze(cx + w, y, ...GR, 0.9); }
  f.linie(cx - breit, unten, cx + breit, unten, ...GR, 0.9);
  for (const dx of [-28, 0, 28]) f.rechteck(cx + dx - 8, unten + 2, 16, 10, ...BE, 0.5);
  for (let j = 0; j < H; j += 2) f.rechteck(0, j, B, 1, 0, 0, 0, 0.3);
  const t = f.textur(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/** Warnstreifen gelb/schwarz 45°, abgenutzt. 64 px = 0,5 m. */
function warnTextur(rnd) {
  const N = 64;
  const f = new Bild(N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const gelb = ((i + j) % 32) < 16;
    f.setze(i, j, gelb ? g8(170) : g8(24), gelb ? g8(130) : g8(24), gelb ? g8(30) : g8(22));
  }
  for (let k = 0; k < 14; k++) f.kreis(rnd() * N, rnd() * N, 1 + rnd() * 3, g8(70), g8(68), g8(62), 0.7);
  f.rauschen(rnd, 0.06);
  return f.textur();
}

export function brueckenTexturen() {
  const rnd = zufall(2424);
  return {
    ...wandTexturen(rnd), ...bodenTexturen(rnd), ...tafelTexturen(rnd),
    deko: dekoTextur(rnd), glas: glasTextur(), warn: warnTextur(rnd), ...bedienTextur(rnd), schaden: schadenTextur(),
    schirmGruen: schirmPlatzhalter([0.25, 0.9, 0.4]), schirmBernstein: schirmPlatzhalter([1.0, 0.65, 0.18]),
  };
}
