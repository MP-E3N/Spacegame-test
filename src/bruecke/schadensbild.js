// ZWECK: Schadenskontroll-Tafel am Technik-Pult der Brücke (R27, Nutzer: „Die Crew-Technik-Station soll auch eine
//        Draufsicht haben, wo er die Hüllenschäden des Schiffes sehen kann — dafür bitte an der BSG-Serie orientieren.“).
//        Stimmung einer Schadenskontroll-Tafel im Gefechtsstand (eigener Entwurf, E-005): schematischer Riss des
//        AKTUELLEN Schiffs als Draufsicht (Bug rechts, Backbord oben) und darunter eine kleine Seitenansicht
//        (von Steuerbord, oben = oben), längs in die Schadensbereiche der Zentrale gegliedert (Schotten + Kürzel),
//        jeder Abschnitt leuchtet in seiner Zustandsfarbe (grün ≥ 60 % · bernstein ≥ 30 % · rot, blinkt), Einschläge an
//        der Trefferstelle (frisch glühend → nach ~20 s dunkler Brandfleck), Reparaturtrupps als nummerierte Marken im
//        Bereich, Türme als Punkte (oben gefüllt, unten Ring; aus = rot). Rechts die Bereichsliste mit Balken.
//        R28 (Nutzer: „ich kann Treffer nicht wirklich von Geschützen unterscheiden“): Türme als Turm-Symbol (Sockel +
//        Rohrstrich in Rohrrichtung, neutral-hell / Batteriefarbe, aus = rot durchgestrichen), Treffer als Stern mit Glut
//        (frisch pulsierend) → Brandfleck mit dunklem Rost-Stern; frischester Treffer 4 s mit Ring + Bereichsname; Legende mit
//        genau diesen Symbolen. Einschläge aus dem Ring zentrale.zustand.einschlaege (R28, Sim).
// LIEFERT: erstelleSchadensbild({ canvas, gefecht, zentrale }) → { zeichne(zeit), bereichAm(u, v) → id | null,
//          uvVon(lx, ly, lz, sicht = 'oben') → { u, v } | null, get ansicht }  (Schnittstelle E, Protokoll R27)
//          u, v ∈ 0..1, v = 1 OBEN (Textur-UV). bereichAm: Bereichsliste rechts, Turm-Punkt (→ dessen Batterie),
//          Rumpf in Draufsicht/Seite (→ Längsband), knapp über/unter dem Rumpf in der Seitenansicht (→ Batterie oben/unten).
//          uvVon (Zusatz, für Tests und Hover-Schilder): Schiffs-Lokalpunkt → UV in der Draufsicht ('oben') bzw. Seite.
// QUELLEN: Umriss aus gefecht.daten.teile (Bollwerk/Ambos: Lofts, exakt wie rumpf.js), sonst gefecht.hoehenfeld (Formen,
//          Silberlanze), sonst gefecht.daten.kugeln (Notlösung). Bänder aus zentrale.ordneZu (dieselbe Rechnung wie die
//          Sim), Bereiche aus zentrale.zustand.bereiche, Trupps aus .trupps, Einschläge aus .einschlaege (Ring { nr, takt,
//          lx, ly, lz, schaden, bereich } — als Liste ODER { liste, anzahl }; fehlt → nur die Bereiche), Türme aus
//          gefecht.flak.tuerme[i].lafette, aus = zentrale.wirkung.tuermeAus.
// REGEL: liest nur. Umriss EINMAL beim Erstellen in Offscreen-Leinwände gerastert (Maske, Grund, Beschriftung); je Bild
//        nur Farben und Marken: 4 Rechtecke + 1 Maskenschnitt färben den Rumpf, Glut/Brand als vorgerenderte Sprites.
//        Keine neuen Objekte in den Schleifen von zeichne() (Texte aus festen Tabellen). Schrift ≥ 18 px (Ich-Sicht aus
//        ~1 m), Farben ≤ 1 (kein HDR, Bloom). Baut sich neu, wenn sich Leinwandgröße oder gefecht.daten ändern.
import { masse } from '../sim/schiffe/rumpf.js';
import { neueLeinwand, quelleVon, grenzenVon } from './umriss.js';
import { BEREICHE } from '../netz/stationsbefehle.js';
import { ZENTRALE } from '../sim/zentrale.js';

// Röhrenschirm-Farben wie schirme.js (+ Trupp-Blau, dunkle Gegenfarben fürs Blinken)
const GRUEN = '#8affa8', MATT = '#4f9a66', DUNKEL = '#1d3826', RAHMEN = '#2c4a34', BERN = '#e0a040', ROT = '#ff5a3a';
const ROT_AUS = '#5a1a10', GRUND = '#030805', TRUPP = '#9fdcff', SCHRIFT = 'px Consolas, monospace';

export const TAFEL = {
  basisH: 448,            // Bezugshöhe der Maße unten (px); andere Leinwände skalieren mit H / basisH
  kopf: 44, fuss: 32, liste: 252, rand: 10, pad: 14, bandZeile: 28, luecke: 30,
  schrift: 18,            // px Mindestgröße — WARUM: Schirm wird aus ~1 m in der Ich-Sicht gelesen
  titel: 24,
  gut: 0.6,               // Zustand ≥ gut → grün (WARUM 0,6: ZENTRALE.wirkSchwelle — darüber wirkt der Bereich voll)
  krit: 0.3,              // Zustand < krit → rot, blinkt (Nutzerauftrag „rot blinkt < 30 %“)
  blinkHz: 1.5,
  kante: 0.9,             // m Höhen-/Tiefensprung zwischen Nachbarpixeln → Strukturlinie (Panzerplatten, Decks, Wangen)
  markeDauer: 4,          // s: so lange trägt der frischeste Treffer Ring + Bereichsname (R28)
  frisch: 1.5, brand: 20, // s: so lange glüht ein Einschlag hell bzw. bis er ganz zum Brandfleck abgekühlt ist
  pickTurm: 10, pickRand: 4, pickBatterie: 24, // px Fangradien für bereichAm (bei basisH)
};

const BATTERIEN = ['waffenOben', 'waffenUnten'];
const BAND_KURZ = { bug: ['BUG', 'BUG'], mitte: ['MITTSCHIFFS', 'MITTE'], heck: ['HECK', 'HCK'], antrieb: ['ANTRIEB', 'ANT'] };
const LISTE_NAME = { bug: 'BUG/SENSOREN', mitte: 'MITTE/REAKTOR', heck: 'HECK/STEUERUNG', antrieb: 'ANTRIEB',
  waffenOben: 'BATTERIE OBEN', waffenUnten: 'BATTERIE UNTEN' };
const PROZ = Array.from({ length: 101 }, (_, i) => i + ' %');
const RUMPF = Array.from({ length: 101 }, (_, i) => 'RUMPF ' + i + ' %');
const NUMMER = Array.from({ length: 10 }, (_, i) => String(i));

const OHNE_STRICH = []; // fest — kein neues Feld je Bild
const klemme = (x, a, b) => (x < a ? a : x > b ? b : x);

// R28 (Nutzer: „ich kann Treffer nicht wirklich von Geschützen unterscheiden“): zwei Formensprachen.
//   Turm    = eckiger Sockel + kurzer Rohrstrich (in Rohrrichtung), neutral-hell bzw. Batteriefarbe, aus = rot durchgestrichen
//   Treffer = achtstrahliger Stern mit Glut (frisch, pulsierend) → kleiner werdender Stern → dunkler Brandfleck mit Rost-Stern
//           (WARUM Stern auch im Brand: „Stern = Treffer“ gilt in jedem Alter; das Kreuz × bleibt allein „Turm aus“)
// WARUM so: Ecken/Striche gegen Strahlen/Flecken unterscheiden sich schon in der Form, nicht nur in der Farbe — die
// Batteriefarbe (grün) lag bisher auf grünem Rumpf, und Glut-Punkte sahen aus wie gefüllte Turm-Punkte.
const TURM = '#e4f2e8', HEISS = '#fff0b0', ORANGE = '#ffa040', ROST = '#b4532a';
const STERN = new Float32Array(32); // 16 Ecken (x, y): 8 lange und 8 kurze Strahlen im Wechsel, Einheitsradius
for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 - Math.PI / 2, r = k % 4 === 0 ? 1 : k % 2 === 0 ? 0.62 : 0.26; STERN[2 * k] = Math.cos(a) * r; STERN[2 * k + 1] = Math.sin(a) * r; }

/** Einschlag-Stern (gefüllt) um (x, y) mit Radius r. */
function stern(c, x, y, r, farbe) {
  c.fillStyle = farbe; c.beginPath(); c.moveTo(x + STERN[0] * r, y + STERN[1] * r);
  for (let k = 1; k < 16; k++) c.lineTo(x + STERN[2 * k] * r, y + STERN[2 * k + 1] * r);
  c.closePath?.(); c.fill();
}
/** Schräges Kreuz (×) um (x, y), halbe Kantenlänge r. */
function kreuz(c, x, y, r, farbe, lw) {
  c.strokeStyle = farbe; c.lineWidth = lw; c.beginPath();
  c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x - r, y + r); c.lineTo(x + r, y - r); c.stroke();
}
/** Turm-Symbol: Sockel (Quadrat, halbe Kante q) + Rohr (Länge l, Richtung (dx, dy) Einheitsvektor über rw = Winkel). */
function turmSymbol(c, x, y, q, l, rw, farbe, gefuellt, aus, f) {
  const dx = Math.cos(rw), dy = Math.sin(rw), lw = Math.max(2, 2.5 * f);
  c.strokeStyle = farbe; c.lineWidth = lw; c.beginPath(); c.moveTo(x + dx * q * 0.6, y + dy * q * 0.6); c.lineTo(x + dx * (q + l), y + dy * (q + l)); c.stroke();
  c.fillStyle = GRUND; c.fillRect(x - q - 1.5, y - q - 1.5, 2 * q + 3, 2 * q + 3); // dunkler Saum: hebt den Sockel vom Rumpf ab
  if (gefuellt) { c.fillStyle = farbe; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
  else { c.strokeStyle = farbe; c.lineWidth = Math.max(1.5, 2 * f); c.strokeRect(x - q + 1, y - q + 1, 2 * q - 2, 2 * q - 2); }
  if (aus) kreuz(c, x, y, q + 3 * f, ROT, Math.max(2, 2.5 * f));
}

export function erstelleSchadensbild({ canvas, gefecht, zentrale }) {
  const ctx = canvas.getContext('2d');
  const Zs = zentrale.zustand;
  const bereichNach = Object.fromEntries(Zs.bereiche.map((b) => [b.id, b]));
  const ergebnisUV = { u: 0, v: 0 };
  let A = null; // Aufbau (Layout + Leinwände + Raster) — baue()

  // ======================================================================================================
  // Aufbau (einmal; erneut bei neuer Größe / neuem Schiff)
  // ======================================================================================================
  function baue() {
    const W = canvas.width, H = canvas.height, f = H / TAFEL.basisH;
    const fs = Math.max(TAFEL.schrift, Math.round(TAFEL.schrift * f)), ft = Math.max(22, Math.round(TAFEL.titel * f));
    const tuerme = gefecht.flak?.tuerme ?? (gefecht.daten?.tuerme ?? []).map((t) => ({ lafette: t }));
    const laf = tuerme.map((t) => t.lafette ?? t);
    const q = quelleVon(gefecht), g = grenzenVon(q, laf);

    // ---------- Layout ----------
    const listeB = Math.min(Math.round(TAFEL.liste * f), Math.round(W * 0.34));
    const R = { x: Math.round(TAFEL.rand * f), y: Math.round(TAFEL.kopf * f) + 4 };
    R.w = Math.max(32, W - listeB - Math.round(3 * TAFEL.rand * f));
    R.h = Math.max(32, H - R.y - Math.round(TAFEL.fuss * f) - 6);
    const pad = TAFEL.pad * f, bz = Math.round(TAFEL.bandZeile * f), lu = Math.round(TAFEL.luecke * f);
    const L = g.z1 - g.z0, Bx = g.x1 - g.x0, By = g.y1 - g.y0;
    const s = Math.max(0.05, Math.min((R.w - 2 * pad) / L, (R.h - bz - lu - 4 * pad) / (Bx + By)));
    const Th = Math.max(8, Math.round(Bx * s + 2 * pad)), Sh = Math.max(8, Math.round(By * s + 2 * pad));
    const frei = Math.max(0, R.h - (bz + Th + lu + Sh));
    const T = { x: R.x, w: R.w, y: R.y + Math.round(frei / 2) + bz, h: Th };
    const S = { x: R.x, w: R.w, y: T.y + Th + lu, h: Sh };
    const zc = (g.z0 + g.z1) / 2, xc = (g.x0 + g.x1) / 2, yc = (g.y0 + g.y1) / 2;
    const Rw = Math.round(R.w), Rh = Math.round(R.h);
    // Abbildung (Pixel = Leinwand): Spalte ↔ z, Draufsicht-Zeile ↔ x (+X Backbord oben), Seiten-Zeile ↔ y
    const pxZ = (z) => R.x + Rw / 2 + (z - zc) * s;
    const pyX = (x) => T.y + Th / 2 - (x - xc) * s;
    const pyY = (y) => S.y + Sh / 2 - (y - yc) * s;
    const zSpalte = (c) => zc + (c + 0.5 - Rw / 2) / s;
    const xZeile = (r) => xc + (Th / 2 - (r + 0.5)) / s;
    const yZeile = (r) => yc + (Sh / 2 - (r + 0.5)) / s;
    const zeileX = (x) => Th / 2 - (x - xc) * s - 0.5;     // Zeile (fließend) einer x-Lage
    const zeileY = (y) => Sh / 2 - (y - yc) * s - 0.5;

    // ---------- Raster: Höhe von oben (Draufsicht) bzw. nächste Tiefe von Steuerbord (Seite) ----------
    // WARUM Tiefe von −X: Blick von Steuerbord mit Bug rechts und oben = oben (rechtshändig: Z × Y = −X)
    const hoch = new Float32Array(Rw * Th).fill(-Infinity), tief = new Float32Array(Rw * Sh).fill(Infinity);
    for (let c = 0; c < Rw; c++) {
      const z = zSpalte(c);
      if (q.art === 'teile') {
        for (const t of q.teile) {
          const m = masse(t.ab, z); if (!m) continue;
          const fa = Math.min(m.w, m.h) * (t.fase ?? 0);
          const r0 = Math.max(0, Math.ceil(zeileX(m.x + m.w))), r1 = Math.min(Th - 1, Math.floor(zeileX(m.x - m.w)));
          for (let r = r0; r <= r1; r++) {
            const ab = Math.max(0, Math.abs(xZeile(r) - m.x) - (m.w - fa)), y = m.y + m.h - ab, i = r * Rw + c;
            if (y > hoch[i]) hoch[i] = y;
          }
          const s0 = Math.max(0, Math.ceil(zeileY(m.y + m.h))), s1 = Math.min(Sh - 1, Math.floor(zeileY(m.y - m.h)));
          for (let r = s0; r <= s1; r++) {
            const ab = Math.max(0, Math.abs(yZeile(r) - m.y) - (m.h - fa)), x = m.x - (m.w - ab), i = r * Rw + c;
            if (x < tief[i]) tief[i] = x;
          }
        }
      } else if (q.art === 'feld') {
        const F = q.feld, k = Math.round((z - F.z0) / F.zelle);
        if (k < 0 || k >= F.nz) continue;
        for (let r = 0; r < Th; r++) {
          const i = Math.round((xZeile(r) - F.x0) / F.zelle); if (i < 0 || i >= F.nx) continue;
          const o = F.oben[k * F.nx + i]; if (Number.isFinite(o)) hoch[r * Rw + c] = o;
        }
        for (let i = 0; i < F.nx; i++) {
          const o = F.oben[k * F.nx + i]; if (!Number.isFinite(o)) continue;
          const u = F.unten[k * F.nx + i], x = F.x0 + i * F.zelle;
          const s0 = Math.max(0, Math.ceil(zeileY(o))), s1 = Math.min(Sh - 1, Math.floor(zeileY(u)));
          for (let r = s0; r <= s1; r++) { const j = r * Rw + c; if (x < tief[j]) tief[j] = x; }
        }
      } else {
        for (const kg of q.kugeln) {
          const dz = z - kg.z; if (Math.abs(dz) >= kg.r) continue;
          const rr = Math.sqrt(kg.r * kg.r - dz * dz);
          const r0 = Math.max(0, Math.ceil(zeileX(kg.x + rr))), r1 = Math.min(Th - 1, Math.floor(zeileX(kg.x - rr)));
          for (let r = r0; r <= r1; r++) {
            const dx = xZeile(r) - kg.x, y = kg.y + Math.sqrt(Math.max(0, rr * rr - dx * dx)), i = r * Rw + c;
            if (y > hoch[i]) hoch[i] = y;
          }
          const s0 = Math.max(0, Math.ceil(zeileY(kg.y + rr))), s1 = Math.min(Sh - 1, Math.floor(zeileY(kg.y - rr)));
          for (let r = s0; r <= s1; r++) {
            const dy = yZeile(r) - kg.y, x = kg.x - Math.sqrt(Math.max(0, rr * rr - dy * dy)), i = r * Rw + c;
            if (x < tief[i]) tief[i] = x;
          }
        }
      }
    }

    // ---------- Maske (Alpha = Linienstärke; RGB weiß) ----------
    // Alpha: Umriss 255 · Strukturkante 185 · Fläche 50…110 nach Höhe/Nähe. WARUM alles in EINER Maske: der Farbschnitt
    // je Bild (Bandfarbe „destination-in“ Maske) färbt Fläche, Kanten und Umriss zugleich — 1 Zeichenschritt statt Pixel.
    const maske = neueLeinwand(canvas, Rw, Rh), mctx = maske.getContext('2d');
    const bild = mctx.createImageData(Rw, Rh), px = bild.data;
    const belegtO = new Uint8Array(Rw * Th), belegtS = new Uint8Array(Rw * Sh);
    const oberkante = new Int16Array(Rw).fill(-1), unterkante = new Int16Array(Rw).fill(-1); // Seitenansicht je Spalte
    function rastere(feld, h, belegt, versatz, groesserNaeher) {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < feld.length; i++) { const v = feld[i]; if (Number.isFinite(v)) { belegt[i] = 1; if (v < lo) lo = v; if (v > hi) hi = v; } }
      const sp = hi > lo ? hi - lo : 1;
      for (let r = 0; r < h; r++) for (let c = 0; c < Rw; c++) {
        const i = r * Rw + c; if (!belegt[i]) continue;
        const v = feld[i];
        const rand = c === 0 || c === Rw - 1 || r === 0 || r === h - 1 || !belegt[i - 1] || !belegt[i + 1] || !belegt[i - Rw] || !belegt[i + Rw];
        let a;
        if (rand) a = 255;
        else if (Math.abs(v - feld[i + 1]) > TAFEL.kante || Math.abs(v - feld[i + Rw]) > TAFEL.kante) a = 185;
        else a = Math.round(50 + 60 * (groesserNaeher ? (v - lo) / sp : (hi - v) / sp));
        const o = ((r + versatz) * Rw + c) * 4;
        px[o] = 255; px[o + 1] = 255; px[o + 2] = 255; px[o + 3] = a;
      }
    }
    rastere(hoch, Th, belegtO, T.y - R.y, true);
    rastere(tief, Sh, belegtS, S.y - R.y, false);
    for (let c = 0; c < Rw; c++) for (let r = 0; r < Sh; r++) if (belegtS[r * Rw + c]) { if (oberkante[c] < 0) oberkante[c] = r; unterkante[c] = r; }
    mctx.putImageData(bild, 0, 0);

    // ---------- Bänder (Spalte → Bereich) aus der Zuordnung der Zentrale ----------
    const bandVon = (z) => {
      if (zentrale.ordneZu) return zentrale.ordneZu(0, 0, z, null).bereich;
      const rp = zentrale.rumpf ?? { zMin: g.z0, zMax: g.z1 }, B = ZENTRALE.band, u = (z - rp.zMin) / Math.max(1, rp.zMax - rp.zMin);
      return u > B.bug ? 'bug' : u > B.mitte ? 'mitte' : u > B.heck ? 'heck' : 'antrieb';
    };
    const spalteBand = new Array(Rw), abschnitte = [];
    for (let c = 0; c < Rw; c++) {
      const id = bandVon(zSpalte(c)); spalteBand[c] = id;
      const letzter = abschnitte[abschnitte.length - 1];
      if (letzter && letzter.id === id) letzter.c1 = c + 1;
      else abschnitte.push({ id, c0: c, c1: c + 1, b: bereichNach[id], mitte: 0, kurz: '', n: 0 });
    }
    for (const a of abschnitte) a.mitte = R.x + (a.c0 + a.c1) / 2;

    // ---------- Türme ----------
    const n = laf.length;
    const tX = new Float32Array(n), tYo = new Float32Array(n), tYs = new Float32Array(n), tOben = new Uint8Array(n), tAus = new Uint8Array(n);
    laf.forEach((l, i) => { tX[i] = pxZ(l.z); tYo[i] = pyX(l.x); tYs[i] = pyY(l.y); tOben[i] = l.oben === false ? 0 : 1; });
    // Batterie-Kürzel rechts oben/unten in der Seitenansicht (rechtsbündig an x). WARUM dort: am Bug ist der Riss am
    // flachsten — die Ecken bleiben bei allen Schiffen frei (über der Turmmitte lag das Kürzel beim Bollwerk im Rumpf).
    const bat = { waffenOben: { x: S.x + S.w - 8 * f, y: S.y + 12 * f }, waffenUnten: { x: S.x + S.w - 8 * f, y: S.y + Sh - 12 * f } };

    // ---------- Bereichsliste rechts ----------
    const Lx = W - listeB - Math.round(TAFEL.rand * f), Ly = R.y, Lw = listeB, Lzh = R.h / BEREICHE.length;
    const listenIds = BEREICHE.map((b) => b.id);

    // ---------- Grund (Hintergrund, Kopf, Rahmen, Raster) ----------
    const grund = neueLeinwand(canvas, W, H), gc = grund.getContext('2d');
    gc.fillStyle = GRUND; gc.fillRect(0, 0, W, H);
    gc.fillStyle = 'rgba(40, 90, 55, 0.25)'; gc.fillRect(0, 0, W, Math.round(TAFEL.kopf * f) - 4);
    gc.textBaseline = 'middle'; gc.textAlign = 'left';
    gc.font = 'bold ' + ft + SCHRIFT; gc.fillStyle = BERN; gc.fillText('SCHADENSKONTROLLE', 14 * f, TAFEL.kopf * f / 2 - 2);
    const titelB = gc.measureText('SCHADENSKONTROLLE').width;
    gc.font = fs + SCHRIFT; gc.fillStyle = MATT;
    const kenn = [gefecht.daten?.kennung, gefecht.daten?.name].filter(Boolean).join(' ').toUpperCase();
    gc.fillText(kenn, 14 * f + titelB + 24 * f, TAFEL.kopf * f / 2 - 2);
    for (const V of [T, S]) {
      gc.fillStyle = '#06100a'; gc.fillRect(V.x, V.y, V.w, V.h);
      gc.strokeStyle = '#0d2214'; gc.lineWidth = 1; gc.beginPath();
      const schritt = 10 * s >= 12 ? 10 : 20; // Raster alle 10 m (bei kleinem Maßstab 20 m), ab Schiffsmitte
      for (let z = Math.ceil((zc - V.w / 2 / s) / schritt) * schritt; pxZ(z) < V.x + V.w; z += schritt) { const x = Math.round(pxZ(z)) + 0.5; gc.moveTo(x, V.y); gc.lineTo(x, V.y + V.h); }
      const yv = V === T ? pyX : pyY, mid = V === T ? xc : yc;
      for (let k = Math.ceil((mid - V.h / 2 / s) / schritt) * schritt; k <= mid + V.h / 2 / s; k += schritt) { const y = Math.round(yv(k)) + 0.5; gc.moveTo(V.x, y); gc.lineTo(V.x + V.w, y); }
      gc.stroke();
      gc.strokeStyle = RAHMEN; gc.lineWidth = 2; gc.strokeRect(V.x + 1, V.y + 1, V.w - 2, V.h - 2);
    }
    gc.strokeStyle = RAHMEN; gc.lineWidth = 2; gc.strokeRect(Lx + 1, Ly + 1, Lw - 2, R.h - 2);

    // ---------- Sprites: Glut (frischer Einschlag) und Brandfleck ----------
    const sprite = (stops) => {
      const k = neueLeinwand(canvas, 64, 64), c2 = k.getContext('2d'), gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [p, farbe] of stops) gr.addColorStop(p, farbe);
      c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
      return k;
    };
    const glut = sprite([[0, 'rgba(255, 250, 225, 1)'], [0.22, 'rgba(255, 205, 95, 0.95)'], [0.55, 'rgba(255, 110, 30, 0.45)'], [1, 'rgba(255, 60, 10, 0)']]);
    const brand = sprite([[0, 'rgba(6, 3, 2, 0.95)'], [0.5, 'rgba(22, 9, 4, 0.9)'], [0.78, 'rgba(130, 38, 10, 0.55)'], [1, 'rgba(70, 20, 5, 0)']]);

    // ---------- Beschriftung über dem Rumpf (Schotten, Achsen, Liste, Legende, Zeilenraster) ----------
    const ober = neueLeinwand(canvas, W, H), oc = ober.getContext('2d');
    oc.strokeStyle = MATT; oc.lineWidth = Math.max(2, Math.round(2 * f)); oc.setLineDash([6 * f, 4 * f]);
    oc.beginPath();
    for (let k = 1; k < abschnitte.length; k++) { // Schotten zwischen den Bändern, durch beide Ansichten
      const x = Math.round(R.x + abschnitte[k].c0) + 0.5;
      oc.moveTo(x, T.y - 6 * f); oc.lineTo(x, T.y + Th); oc.moveTo(x, S.y); oc.lineTo(x, S.y + Sh + 2);
    }
    oc.stroke();
    oc.strokeStyle = DUNKEL; oc.lineWidth = 1; oc.setLineDash([3 * f, 5 * f]); oc.beginPath();
    oc.moveTo(T.x, Math.round(pyX(0)) + 0.5); oc.lineTo(T.x + T.w, Math.round(pyX(0)) + 0.5);   // Mittellinie
    oc.moveTo(S.x, Math.round(pyY(0)) + 0.5); oc.lineTo(S.x + S.w, Math.round(pyY(0)) + 0.5);   // Bezugsebene y = 0
    oc.stroke(); oc.setLineDash([]);
    oc.font = fs + SCHRIFT; oc.textBaseline = 'middle'; oc.fillStyle = MATT;
    oc.textAlign = 'left'; oc.fillText('SEITE · STB', S.x + 4, T.y + Th + lu / 2);
    oc.textAlign = 'right'; oc.fillText('BUG ▶', S.x + S.w - 4, T.y + Th + lu / 2);
    for (const a of abschnitte) {
      const breite = (a.c1 - a.c0), [lang, kurz] = BAND_KURZ[a.id] ?? [a.id.toUpperCase(), a.id.slice(0, 3).toUpperCase()];
      a.kurz = oc.measureText(lang).width + 8 <= breite ? lang : oc.measureText(kurz).width + 4 <= breite ? kurz : '';
    }
    oc.textAlign = 'left';
    listenIds.forEach((id, k) => { oc.fillStyle = MATT; oc.fillText(LISTE_NAME[id] ?? id, Lx + 10 * f, Ly + k * Lzh + Lzh * 0.32); });
    // Legende (Fußzeile)
    const fy = H - TAFEL.fuss * f / 2;
    // R28: jedes Symbol genau so gezeichnet wie auf dem Riss (Turm = Sockel + Rohr, Treffer = Stern, Brand = Fleck + Kreuz)
    const LEGENDE = [[GRUEN, 'INTAKT', 'q'], [BERN, 'BESCHÄDIGT', 'q'], [ROT, 'KRITISCH', 'q'], [TURM, 'TURM', 'turm'],
      [ROT, 'TURM AUS', 'aus'], [HEISS, 'TREFFER', 'stern'], [ROST, 'BRAND', 'brand'], [TRUPP, 'TRUPP', 't']];
    let summe = 0;
    for (const [, text] of LEGENDE) summe += 20 * f + oc.measureText(text).width;
    const luft = Math.max(6 * f, Math.min(16 * f, (W - R.x - 6 * f - summe) / LEGENDE.length)); // passt in die Breite
    let lx = R.x + 2;
    for (const [farbe, text, form] of LEGENDE) {
      const mx = lx + 7 * f;
      oc.fillStyle = farbe; oc.strokeStyle = farbe; oc.lineWidth = 2;
      if (form === 'q') oc.fillRect(lx, fy - 7 * f, 14 * f, 14 * f);
      else if (form === 't') oc.strokeRect(lx + 1, fy - 7 * f, 14 * f, 14 * f);
      else if (form === 'turm') turmSymbol(oc, mx - 2 * f, fy, 5 * f, 8 * f, 0, farbe, true, false, f);
      else if (form === 'aus') turmSymbol(oc, mx - 2 * f, fy, 5 * f, 8 * f, 0, farbe, true, true, f);
      else if (form === 'stern') { oc.globalCompositeOperation = 'lighter'; oc.drawImage(glut, mx - 11 * f, fy - 11 * f, 22 * f, 22 * f); oc.globalCompositeOperation = 'source-over'; stern(oc, mx, fy, 8 * f, HEISS); }
      else { oc.drawImage(brand, mx - 9 * f, fy - 9 * f, 18 * f, 18 * f); stern(oc, mx, fy, 7 * f, ROST); }
      lx += 20 * f; oc.fillStyle = MATT; oc.fillText(text, lx, fy); lx += oc.measureText(text).width + luft;
    }
    // Zeilenraster des Röhrenschirms (fest, sehr schwach)
    oc.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < H; y += 3) oc.fillRect(0, y, W, 1);

    // ---------- Farbschnitt-Leinwand (je Bild neu bemalt, nie neu erzeugt) ----------
    const farbe = neueLeinwand(canvas, Rw, Rh);
    A = {
      W, H, f, fs, ft, s, R, T, S, Rw, Rh, Th, Sh, zc, xc, yc, pxZ, pyX, pyY, maske, grund, ober, glut, brand, farbe,
      fctx: farbe.getContext('2d'), belegtO, belegtS, oberkante, unterkante, spalteBand, abschnitte, bat,
      tuerme, n, tX, tYo, tYs, tOben, tAus, Lx, Ly, Lw, Lzh, listenIds, quelle: q.art, daten: gefecht.daten,
      truppZahl: new Uint8Array(BEREICHE.length), truppLauf: new Uint8Array(BEREICHE.length),
      bereichIndex: Object.fromEntries(BEREICHE.map((b, i) => [b.id, i])),
      trefferText: '', trefferZahl: -1,
    };
  }

  // ======================================================================================================
  // Zeichnen (je Bild)
  // ======================================================================================================
  const farbeVon = (b, an) => (!b ? MATT : b.zustand >= TAFEL.gut ? GRUEN : b.zustand >= TAFEL.krit ? BERN : an ? ROT : ROT_AUS);

  function zeichne(zeit = 0) {
    if (!A || A.W !== canvas.width || A.H !== canvas.height || A.daten !== gefecht.daten) baue();
    const { f, fs, R, T, S, Th, Sh, fctx } = A;
    const an = Math.floor(zeit * 2 * TAFEL.blinkHz) % 2 === 0;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash?.(OHNE_STRICH);
    ctx.drawImage(A.grund, 0, 0);

    // 1) Rumpf in Bandfarben: Rechtecke je Band, dann mit der Maske ausschneiden
    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, A.Rw, A.Rh);
    for (let k = 0; k < A.abschnitte.length; k++) {
      const a = A.abschnitte[k];
      fctx.fillStyle = farbeVon(a.b, an);
      const c0 = k === 0 ? 0 : a.c0, c1 = k === A.abschnitte.length - 1 ? A.Rw : a.c1;
      fctx.fillRect(c0, 0, c1 - c0, A.Rh);
    }
    fctx.globalCompositeOperation = 'destination-in';
    fctx.drawImage(A.maske, 0, 0);
    fctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(A.farbe, R.x, R.y);
    ctx.drawImage(A.ober, 0, 0);

    // 2) Bandkürzel über der Draufsicht (Zustandsfarbe)
    ctx.font = fs + SCHRIFT; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    for (let k = 0; k < A.abschnitte.length; k++) { const a = A.abschnitte[k]; if (a.kurz) { ctx.fillStyle = farbeVon(a.b, true); ctx.fillText(a.kurz, a.mitte, T.y - TAFEL.bandZeile * f / 2); } }

    // 3) Türme (R28): Sockel + Rohr in Rohrrichtung — Draufsicht oben gefüllt / unten offen, Seite Sockel über bzw. unter
    //    dem Rumpf; neutral-hell (Batterie ≥ 60 %), bernstein, rot (blinkt); aus = rot durchgestrichen
    A.tAus.fill(0);
    const aus = zentrale.wirkung?.tuermeAus;
    if (aus) for (let k = 0; k < aus.length; k++) if (aus[k] < A.n) A.tAus[aus[k]] = 1;
    const bO = bereichNach.waffenOben, bU = bereichNach.waffenUnten, q = 4.5 * f, rl = 7 * f;
    for (let i = 0; i < A.n; i++) {
      const b = A.tOben[i] ? bO : bU, istAus = A.tAus[i] === 1;
      const fb = istAus ? (an ? ROT : ROT_AUS) : !b || b.zustand >= TAFEL.gut ? TURM : farbeVon(b, an);
      const t = A.tuerme[i], gier = t.gier ?? 0, nick = t.nick ?? 0;
      // Rohr im Schiffsrahmen: oben (sin g, ·, cos g) · unten montiert (−x, −y, z) — wie flak.js muendungLokal
      const rx = (A.tOben[i] ? 1 : -1) * Math.sin(gier), rz = Math.cos(gier);
      // Draufsicht: +z → rechts, +x → oben; Seite (von Steuerbord): +z → rechts, +y → oben
      turmSymbol(ctx, A.tX[i], A.tYo[i], q, rl, Math.atan2(-rx, rz), fb, A.tOben[i] === 1, istAus, f);
      const sy = (A.tOben[i] ? 1 : -1) * Math.sin(nick), sz = Math.cos(nick) * rz;
      turmSymbol(ctx, A.tX[i], A.tYs[i], q * 0.8, rl * 0.8, Math.atan2(-sy, sz), fb, true, istAus, f);
    }

    // 4) Einschläge (R28): Brandfleck + Rost-Stern (abgekühlt), darüber additiv Glut + Stern (frisch pulsierend → kleiner)
    const E = Zs.einschlaege ?? null;
    const liste = Array.isArray(E) ? E : E?.liste ?? null;
    let neu = null;
    if (liste) {
      for (let p = 0; p < 2; p++) {
        if (p === 1) ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < liste.length; i++) {
          const e = liste[i]; if (!e || !e.nr) continue;
          const alter = (Zs.takt - e.takt) / 60; if (alter < 0) continue;
          if (p === 0 && (!neu || e.nr > neu.nr)) neu = e;
          const r0 = (6 + 1.2 * Math.sqrt(Math.max(0, e.schaden ?? 10))) * f;
          const kalt = klemme((alter - TAFEL.frisch) / (TAFEL.brand - TAFEL.frisch), 0, 1);
          const x = A.pxZ(e.lz), yo = A.pyX(e.lx), ys = A.pyY(e.ly);
          if (!(x > R.x && x < R.x + A.Rw)) continue;
          const inO = yo > T.y && yo < T.y + Th, inS = ys > S.y && ys < S.y + Sh;
          if (p === 0) {
            if (kalt <= 0) continue;
            // Instand gesetzter Bereich → Fleck verblasst (verschweißt), sonst bleibt die Narbe sichtbar
            const b = typeof e.bereich === 'number' ? Zs.bereiche[e.bereich] : bereichNach[e.bereich];
            const a = kalt * (b && b.zustand >= 0.999 && b.rumpfSchaden <= 0 ? 0.3 : 0.92), r = r0 * 0.9;
            ctx.globalAlpha = a;
            if (inO) { ctx.drawImage(A.brand, x - r, yo - r, 2 * r, 2 * r); stern(ctx, x, yo, r * 0.6, ROST); }
            if (inS) { ctx.drawImage(A.brand, x - r * 0.8, ys - r * 0.8, 1.6 * r, 1.6 * r); stern(ctx, x, ys, r * 0.5, ROST); }
          } else {
            if (kalt >= 1) continue;
            const heiss = alter < TAFEL.frisch;
            const puls = heiss ? 1.9 - 0.5 * alter + 0.18 * Math.sin(zeit * 18 + i) : 1.1 - 0.4 * kalt;
            const r = r0 * puls, rs = r0 * (heiss ? 1.05 + 0.12 * Math.sin(zeit * 18 + i) : 0.9 - 0.4 * kalt);
            ctx.globalAlpha = heiss ? 1 : 1 - kalt;
            const sf = heiss ? HEISS : ORANGE;
            if (inO) { ctx.drawImage(A.glut, x - r, yo - r, 2 * r, 2 * r); stern(ctx, x, yo, rs, sf); }
            if (inS) { ctx.drawImage(A.glut, x - r * 0.8, ys - r * 0.8, 1.6 * r, 1.6 * r); stern(ctx, x, ys, rs * 0.8, sf); }
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    // Frischester Treffer: Ring + Bereichsname für TAFEL.markeDauer s (Draufsicht)
    A.neuester = null;
    if (neu) {
      const alter = (Zs.takt - neu.takt) / 60, x = A.pxZ(neu.lz), yo = A.pyX(neu.lx);
      if (alter < TAFEL.markeDauer && x > R.x && x < R.x + A.Rw && yo > T.y && yo < T.y + Th) {
        A.neuester = neu;
        const rr = (16 + 5 * Math.sin(zeit * 9)) * f, ga = alter < TAFEL.markeDauer - 1 ? 1 : TAFEL.markeDauer - alter;
        ctx.globalAlpha = ga; ctx.strokeStyle = HEISS; ctx.lineWidth = Math.max(2, 2 * f);
        ctx.beginPath(); ctx.arc(x, yo, rr, 0, Math.PI * 2); ctx.stroke();
        const name = LISTE_NAME[neu.bereich] ?? '';
        if (name) {
          ctx.font = 'bold ' + fs + SCHRIFT; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
          const w = ctx.measureText(name).width + 10 * f, hy = yo - rr - 25 * f < T.y ? yo + rr + 14 * f : yo - rr - 14 * f;
          const hx = klemme(x, R.x + w / 2 + 2, R.x + A.Rw - w / 2 - 2);
          ctx.fillStyle = GRUND; ctx.fillRect(hx - w / 2, hy - 11 * f, w, 22 * f);
          ctx.strokeStyle = HEISS; ctx.lineWidth = 1; ctx.strokeRect(hx - w / 2 + 0.5, hy - 11 * f + 0.5, w - 1, 22 * f - 1);
          ctx.fillStyle = HEISS; ctx.fillText(name, hx, hy + 1);
        }
        ctx.globalAlpha = 1;
      }
    }
    // Batterie-Kürzel in der Seitenansicht (Zustandsfarbe)
    ctx.font = fs + SCHRIFT; ctx.textAlign = 'right';
    if (A.n) {
      ctx.fillStyle = farbeVon(bO, an); ctx.fillText('BAT-O', A.bat.waffenOben.x, A.bat.waffenOben.y);
      ctx.fillStyle = farbeVon(bU, an); ctx.fillText('BAT-U', A.bat.waffenUnten.x, A.bat.waffenUnten.y);
    }

    // 5) Reparaturtrupps (nummerierte Marken im Bereich)
    const trupps = Zs.trupps ?? [];
    A.truppZahl.fill(0); A.truppLauf.fill(0);
    for (let k = 0; k < trupps.length; k++) { const j = A.bereichIndex[trupps[k].bereich]; if (j !== undefined) A.truppZahl[j]++; }
    const m = 13 * f;
    ctx.font = 'bold ' + fs + SCHRIFT; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.lineWidth = Math.max(2, 2 * f);
    for (let k = 0; k < trupps.length; k++) {
      const t = trupps[k], j = A.bereichIndex[t.bereich]; if (j === undefined) continue;
      const nr = A.truppLauf[j]++, versatz = (nr - (A.truppZahl[j] - 1) / 2) * 2.3 * m;
      let x, y;
      if (t.bereich === 'waffenOben' || t.bereich === 'waffenUnten') {
        const P = A.bat[t.bereich]; x = P.x - 72 * f - nr * 2.3 * m; y = P.y; // links neben dem Kürzel
      } else {
        x = 0; for (let q = 0; q < A.abschnitte.length; q++) if (A.abschnitte[q].id === t.bereich) { x = A.abschnitte[q].mitte; break; }
        x += versatz; y = A.pyX(0);
      }
      const unterwegs = t.arbeit === 'unterwegs';
      ctx.globalAlpha = unterwegs && !an ? 0.45 : 1;
      ctx.fillStyle = GRUND; ctx.fillRect(x - m, y - m, 2 * m, 2 * m);
      if (t.arbeit === 'repariert') { ctx.fillStyle = TRUPP; ctx.fillRect(x - m, y - m, 2 * m, 2 * m); ctx.fillStyle = GRUND; }
      else { ctx.strokeStyle = TRUPP; ctx.strokeRect(x - m, y - m, 2 * m, 2 * m); ctx.fillStyle = TRUPP; }
      ctx.fillText(NUMMER[t.nr % 10], x, y + 1);
    }
    ctx.globalAlpha = 1;

    // 6) Kopf: Rumpf-% und Trefferzahl
    const z = gefecht.schiff?.z, hpMax = gefecht.welt?.werte?.hpMax ?? 0;
    const anteil = z && hpMax > 0 ? klemme(z.hp / hpMax, 0, 1) : 1, pr = Math.round(anteil * 100);
    ctx.font = 'bold ' + A.ft + SCHRIFT; ctx.textAlign = 'right';
    ctx.fillStyle = anteil >= TAFEL.gut ? GRUEN : anteil >= TAFEL.krit ? BERN : an ? ROT : ROT_AUS;
    ctx.fillText(RUMPF[pr], A.W - 14 * f, TAFEL.kopf * f / 2 - 2);
    const rumpfB = ctx.measureText(RUMPF[pr]).width;
    let treffer = 0;
    for (let k = 0; k < Zs.bereiche.length; k++) treffer += Zs.bereiche[k].treffer;
    if (E && !Array.isArray(E) && E.anzahl > treffer) treffer = E.anzahl;
    if (treffer !== A.trefferZahl) { A.trefferZahl = treffer; A.trefferText = 'TREFFER ' + treffer; } // nur bei Änderung
    ctx.font = fs + SCHRIFT; ctx.fillStyle = MATT;
    ctx.fillText(A.trefferText, A.W - 14 * f - rumpfB - 22 * f, TAFEL.kopf * f / 2 - 2);

    // 7) Bereichsliste: Prozent, Balken, Trupp-Nummern
    const bx = A.Lx + 10 * f, bw = A.Lw - 20 * f, bh = 10 * f;
    for (let k = 0; k < A.listenIds.length; k++) {
      const b = bereichNach[A.listenIds[k]]; if (!b) continue;
      const y0 = A.Ly + k * A.Lzh, fb = farbeVon(b, an), p = klemme(Math.round(b.zustand * 100), 0, 100);
      ctx.font = fs + SCHRIFT; ctx.textAlign = 'right'; ctx.fillStyle = fb; ctx.fillText(PROZ[p], A.Lx + A.Lw - 10 * f, y0 + A.Lzh * 0.32);
      ctx.strokeStyle = RAHMEN; ctx.lineWidth = 1; ctx.strokeRect(bx, y0 + A.Lzh * 0.62, bw * 0.7, bh);
      ctx.fillStyle = fb; ctx.fillRect(bx + 1, y0 + A.Lzh * 0.62 + 1, Math.max(0, (bw * 0.7 - 2) * b.zustand), bh - 2);
      let tx = bx + bw * 0.7 + 14 * f;
      ctx.font = 'bold ' + fs + SCHRIFT; ctx.textAlign = 'center';
      for (let j = 0; j < trupps.length; j++) {
        if (trupps[j].bereich !== b.id) continue;
        ctx.fillStyle = TRUPP; ctx.fillText(NUMMER[trupps[j].nr % 10], tx, y0 + A.Lzh * 0.62 + bh / 2); tx += 16 * f;
      }
    }

    if (z?.zerstoert && an) {
      ctx.font = 'bold ' + A.ft + SCHRIFT; ctx.textAlign = 'center'; ctx.fillStyle = ROT;
      ctx.fillText('SCHIFF VERLOREN', R.x + A.Rw / 2, T.y + Th + TAFEL.luecke * f / 2);
    }
  }

  // ======================================================================================================
  // Klick → Bereich
  // ======================================================================================================
  function bereichAm(u, v) {
    if (!A || A.W !== canvas.width || A.H !== canvas.height || A.daten !== gefecht.daten) baue();
    if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
    const x = u * A.W, y = (1 - v) * A.H, f = A.f, { R, T, S, Rw, Th, Sh } = A;
    // Bereichsliste
    if (x >= A.Lx && x <= A.Lx + A.Lw && y >= A.Ly && y < A.Ly + A.Lzh * A.listenIds.length) return A.listenIds[Math.floor((y - A.Ly) / A.Lzh)];
    // Turm-Punkte (beide Ansichten) → Batterie des Turms
    let best = -1, bd = (TAFEL.pickTurm * f) ** 2;
    for (let i = 0; i < A.n; i++) {
      const dx = x - A.tX[i], d1 = dx * dx + (y - A.tYo[i]) ** 2, d2 = dx * dx + (y - A.tYs[i]) ** 2, d = Math.min(d1, d2);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) return A.tOben[best] ? 'waffenOben' : 'waffenUnten';
    // Batterie-Kürzel (rechtsbündig, ≈ 5 Zeichen) samt Trupp-Marken links davon
    for (const id of BATTERIEN) {
      const P = A.bat[id];
      if (x <= P.x && x >= P.x - 72 * f - 3 * 2.3 * 13 * f && Math.abs(y - P.y) <= 13 * f) return id;
    }
    const c = Math.floor(x - R.x);
    if (c < 0 || c >= Rw) return null;
    const rf = Math.max(1, Math.round(TAFEL.pickRand * f));
    const nahe = (belegt, h, r) => {
      for (let dr = -rf; dr <= rf; dr++) for (let dc = -rf; dc <= rf; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < h && cc >= 0 && cc < Rw && belegt[rr * Rw + cc]) return true;
      }
      return false;
    };
    if (y >= T.y && y < T.y + Th) return nahe(A.belegtO, Th, Math.floor(y - T.y)) ? A.spalteBand[c] : null;
    if (y >= S.y - TAFEL.pickBatterie * f && y < S.y + Sh + TAFEL.pickBatterie * f) {
      const r = Math.floor(y - S.y);
      if (nahe(A.belegtS, Sh, r)) return A.spalteBand[c];
      if (A.oberkante[c] < 0) return null;
      const fang = TAFEL.pickBatterie * f;
      if (r < A.oberkante[c] && A.oberkante[c] - r <= fang) return 'waffenOben';
      if (r > A.unterkante[c] && r - A.unterkante[c] <= fang) return 'waffenUnten';
    }
    return null;
  }

  /** Schiffs-Lokalpunkt → UV (v = 1 oben) in der Draufsicht ('oben') bzw. Seitenansicht ('seite'); null = außerhalb. */
  function uvVon(lx, ly, lz, sicht = 'oben') {
    if (!A || A.W !== canvas.width || A.H !== canvas.height || A.daten !== gefecht.daten) baue();
    const x = A.pxZ(lz), y = sicht === 'seite' ? A.pyY(ly) : A.pyX(lx);
    if (x < 0 || x > A.W || y < 0 || y > A.H) return null;
    ergebnisUV.u = x / A.W; ergebnisUV.v = 1 - y / A.H;
    return ergebnisUV;
  }

  baue();
  return {
    zeichne, bereichAm, uvVon,
    /** Aufbau-Kennzahlen (nur lesen): Quelle des Umrisses, Maßstab px/m, Rechtecke (feld = Masken-Ursprung), Bänder. */
    get ansicht() { return { quelle: A.quelle, massstab: A.s, feld: A.R, oben: A.T, seite: A.S, liste: { x: A.Lx, y: A.Ly, w: A.Lw, h: A.Lzh * A.listenIds.length }, abschnitte: A.abschnitte.map((a) => ({ id: a.id, c0: a.c0, c1: a.c1 })) }; },
  };
}
