// ZWECK: Fluglage-Tafel am Navigator-Posten (R28, Nutzer: „Der Navigator-Platz soll aktuelle Anzeigen bekommen: Gier-/
//        Roll-Bewegungen des Schiffs in allen drei Ansichten, mit 360-Grad-Indikatoren.“). Röhrenschirm wie die
//        Schadenstafel: drei runde Felder nebeneinander, in jedem die Silhouette des AKTUELLEN Schiffs, die sich mit dreht:
//          DRAUFSICHT · GIER  — Silhouette von oben dreht auf einer weltfesten 360°-Kompassrose (000 oben, Uhrzeigersinn,
//                               wie der Lageschirm); Marke Ist-Kurs (gefüllt), Navigator-Sollkurs (hohl, bernstein)
//          SEITE · NICK       — Silhouette von Steuerbord (Bug rechts) um den Nickwinkel geneigt; 360°-Skala (0 = Bug
//                               waagerecht, +90 oben), Horizontlinie, Marke Ist-Nick
//          HECK · ROLL        — Silhouette von achtern (Backbord links) um die Rolle gekippt; 360°-Skala (0 oben, R/L),
//                               Horizontlinie, Marke Ist-Neigung (z.neigung) und hohle Marke KURVE (Soll der Kurvenneigung)
//        Am Ring je ein Trendbogen (bernstein): wohin der Winkel in FLUGLAGE.trend s mit der jetzigen Drehrate läuft.
//        Darunter groß Winkel (°) und Drehrate (°/s). Kopfüber (|Roll| > 90°) spiegeln Draufsicht und Seite (man sieht
//        die Unterseite bzw. die andere Flanke).
// LIEFERT: erstelleFluglage({ canvas, gefecht }) → { zeichne(zeit), get werte, get ansicht }   (Schnittstelle H, R28)
//          werte (EIN festes Objekt, nach jedem zeichne()): { kurs, nick, roll (rad), gier, nickRate, rollRate (rad/s),
//                 neigung (rad, = z.neigung), kurveSoll (rad, Roll-Sinn), kopfueber (bool) } — siehe lageAus
//          lageAus(z, werte, aus) → aus (reine Rechnung, für Tests/Anzeigen)
//   WINKEL (Anzeige): kurs 0..2π = Peilung des Bugs wie der Lageschirm (atan2(−bug.x, bug.z), 0 = Welt +Z, Uhrzeigersinn);
//          nick −π/2..π/2 (+ = Bug hoch); roll −π..π (+ = rechts, Steuerbord tiefer) — Euler-Folge Gier → Nick → Roll.
//          WARUM Nick nur ±90°: der Kurs ist die Bugpeilung (gleich dem Lageschirm) — über die Senkrechte hinaus springt
//          dann der Kurs um 180° und die Rolle zeigt kopfüber; die Skala bleibt trotzdem ein voller Kreis.
//          Raten: gier = −dreh.y (dreh.y > 0 = Nase nach links), nickRate = −dreh.x (dreh.x > 0 = Nase runter),
//          rollRate = dreh.z (dreh.z > 0 = Rolle nach rechts) — Vorzeichen aus src/sim/schiff.js.
// QUELLEN: gefecht.schiff.z (rot, dreh, neigung, zerstoert), gefecht.welt.werte (drehMax, kurvenNeigung),
//          gefecht.zentrale.zustand.navigator (kursAktiv, peilung) — alles optional; Umriss wie die Schadenstafel
//          (umriss.js: teile → Höhenfeld → Kugeln).
// REGEL: liest nur. Silhouetten, Skalen, Beschriftung EINMAL beim Aufbau in Offscreen-Leinwände; je Bild nur 3 gedrehte
//        drawImage, wenige Pfade (Marken, Trendbögen) und 6 Texte aus festen Tabellen — keine neuen Objekte in zeichne().
//        Schrift ≥ 18 px, Werte ≥ 34 px, Raten ≥ 24 px (Ich-Sicht aus ~1 m). Baut sich neu bei neuer Leinwandgröße
//        oder neuen gefecht.daten.
import { neueLeinwand, quelleVon, grenzenVon, rastereSicht, maskeAus } from './umriss.js';
import { neigungsGewicht } from '../sim/schiff.js';

// Röhrenschirm-Farben wie schadensbild.js / schirme.js
const GRUEN = '#8affa8', GRUEN_RGB = [138, 255, 168], MATT = '#4f9a66', DUNKEL = '#1d3826', RAHMEN = '#2c4a34';
const BERN = '#e0a040', ROT = '#ff5a3a', GRUND = '#030805', SCHEIBE = '#06100a', SCHRIFT = 'px Consolas, monospace';

export const FLUGLAGE = {
  basisB: 1056, basisH: 480, // Bezugsgröße der Maße (px); andere Leinwände skalieren mit min(B/basisB, H/basisH)
  kopf: 44, fuss: 124,       // px Titelzeile oben, Zahlenfeld unten
  titel: 22, skala: 18, wert: 34, rate: 24, // px Schrift — WARUM ≥ 18: Schirm wird aus ~1 m gelesen
  innen: 48,                 // px vom Ring nach innen frei für Striche + Beschriftung (Silhouette bleibt darin)
  trend: 5,                  // s: Trendbogen = Drehrate × trend
  trendMax: 120,             // ° höchstens (sonst Kreis voll)
  sollMin: 0.5,              // ° KURVE-Marke erst ab diesem Soll
};

const GRAD = Math.PI / 180, ZWEI_PI = Math.PI * 2;
const vz = (g) => (g > 0 ? '+' : g < 0 ? '−' : '');
// Texte als feste Tabellen (keine Zeichenketten je Bild)
const KURS_T = Array.from({ length: 360 }, (_, i) => 'KURS ' + String(i).padStart(3, '0') + '°');
const NICK_T = Array.from({ length: 361 }, (_, i) => 'NICK ' + vz(i - 180) + Math.abs(i - 180) + '°');           // −180..180
const ROLL_T = Array.from({ length: 361 }, (_, i) => 'ROLL ' + (i > 180 ? 'R ' : i < 180 ? 'L ' : '') + Math.abs(i - 180) + '°');
const RATE_MAX = 999; // Zehntel °/s
const rateTafel = (name) => Array.from({ length: 2 * RATE_MAX + 1 }, (_, i) => {
  const z = (i - RATE_MAX) / 10;
  return name + ' ' + (z > 0 ? '+' : z < 0 ? '−' : '±') + Math.abs(z).toFixed(1).replace('.', ',') + ' °/s';
});
const GIER_T = rateTafel('GIER'), NICKR_T = rateTafel('NICK'), ROLLR_T = rateTafel('ROLL');
const SKALA_OBEN = Array.from({ length: 12 }, (_, k) => String(k * 30).padStart(3, '0'));
const SKALA_NICK = Array.from({ length: 12 }, (_, k) => { const g = k <= 6 ? k * 30 : k * 30 - 360; return g === 180 ? '180' : vz(g) + Math.abs(g); });
const SKALA_ROLL = Array.from({ length: 12 }, (_, k) => { const g = k <= 6 ? k * 30 : k * 30 - 360; return g === 0 ? '0' : g === 180 ? '180' : (g > 0 ? 'R' : 'L') + Math.abs(g); });
const OHNE_STRICH = [];
const klemme = (x, a, b) => (x < a ? a : x > b ? b : x);
const tabelle = (T, zehntel) => T[klemme(Math.round(zehntel), -RATE_MAX, RATE_MAX) + RATE_MAX];

/**
 * Lage des Schiffs als Anzeige-Winkel (siehe Kopf WINKEL). z = schiff.z (rot Quaternion, dreh, neigung), werte =
 * welt.werte (drehMax.gieren, kurvenNeigung; optional). Schreibt in aus (festes Objekt) und gibt es zurück.
 */
export function lageAus(z, werte, aus) {
  const q = z?.rot, d = z?.dreh;
  if (!q) { aus.kurs = aus.nick = aus.roll = aus.gier = aus.nickRate = aus.rollRate = aus.neigung = aus.kurveSoll = 0; aus.kopfueber = false; return aus; }
  const x = q.x, y = q.y, zz = q.z, w = q.w;
  // Spalten der Drehmatrix: links = R·X, oben = R·Y, bug = R·Z
  const lx = 1 - 2 * (y * y + zz * zz), ly = 2 * (x * y + w * zz), lz = 2 * (x * zz - w * y);
  const oy = 1 - 2 * (x * x + zz * zz);
  const bx = 2 * (x * zz + w * y), by = 2 * (y * zz - w * x), bz = 1 - 2 * (x * x + y * y);
  aus.nick = Math.asin(klemme(by, -1, 1));
  if (Math.abs(by) < 0.9999999) { aus.kurs = Math.atan2(-bx, bz); aus.roll = Math.atan2(ly, oy); }
  else { aus.kurs = Math.atan2(lz, lx); aus.roll = 0; } // Bug senkrecht: Kurs aus der Backbord-Achse (Rolle gilt als 0)
  if (aus.kurs < 0) aus.kurs += ZWEI_PI;
  aus.gier = d ? -d.y : 0; aus.nickRate = d ? -d.x : 0; aus.rollRate = d ? d.z : 0;
  aus.neigung = z.neigung ?? -aus.roll;
  const M = werte?.drehMax?.gieren ?? 0, kn = werte?.kurvenNeigung ?? 0;
  // Soll der Kurvenneigung wie schiff.js (Backbord tiefer = +) → im Roll-Sinn (+ = rechts) negiert
  aus.kurveSoll = M > 0 && kn > 0 && d ? -kn * klemme(d.y / M, -1, 1) : 0;
  aus.kopfueber = Math.abs(aus.roll) > Math.PI / 2;
  return aus;
}

export function erstelleFluglage({ canvas, gefecht }) {
  const ctx = canvas.getContext('2d');
  const werte = { kurs: 0, nick: 0, roll: 0, gier: 0, nickRate: 0, rollRate: 0, neigung: 0, kurveSoll: 0, kopfueber: false };
  let A = null;

  // ======================================================================================================
  // Aufbau (einmal; erneut bei neuer Größe / neuem Schiff)
  // ======================================================================================================
  function baue() {
    const W = canvas.width, H = canvas.height, f = Math.min(W / FLUGLAGE.basisB, H / FLUGLAGE.basisH);
    const px = (n) => Math.max(n, Math.round(n * f)); // Schriftgröße nie unter dem Bezugswert
    const ft = px(FLUGLAGE.titel), fsk = px(FLUGLAGE.skala), fw = px(FLUGLAGE.wert), fr = px(FLUGLAGE.rate);
    const pw = W / 3, kopf = FLUGLAGE.kopf * f, fuss = FLUGLAGE.fuss * f;
    const Rr = Math.max(20, Math.min(pw / 2 - 22 * f, (H - kopf - fuss) / 2 - 2 * f));
    const cy = kopf + 2 * f + Rr, Rs = Math.max(8, Rr - FLUGLAGE.innen * f);
    const felder = [0, 1, 2].map((k) => ({ cx: k * pw + pw / 2, cy, x0: k * pw }));

    // ---------- Silhouetten (Phosphorgrün vorgefärbt) ----------
    const tuerme = gefecht.flak?.tuerme ?? (gefecht.daten?.tuerme ?? []).map((t) => ({ lafette: t }));
    const q = quelleVon(gefecht), g = grenzenVon(q, tuerme.map((t) => t.lafette ?? t));
    const Bx = g.x1 - g.x0, By = g.y1 - g.y0, Bz = g.z1 - g.z0;
    const halb = { oben: Math.hypot(Bx, Bz) / 2, seite: Math.hypot(By, Bz) / 2, heck: Math.hypot(Bx, By) / 2 };
    const silhouette = {};
    for (const sicht of ['oben', 'seite', 'heck']) {
      const s = Rs / Math.max(1, halb[sicht]);
      const R = rastereSicht(q, g, sicht, s);
      const c = neueLeinwand(canvas, R.b, R.h), cc = c.getContext('2d');
      const bild = cc.createImageData(R.b, R.h);
      const belegt = maskeAus(R, bild.data, R.b, 0, GRUEN_RGB);
      cc.putImageData(bild, 0, 0);
      silhouette[sicht] = { leinwand: c, b: R.b, h: R.h, massstab: s, belegt };
    }

    // ---------- Grund: Felder, Titel, Skalen, Horizont ----------
    const grund = neueLeinwand(canvas, W, H), gc = grund.getContext('2d');
    gc.fillStyle = GRUND; gc.fillRect(0, 0, W, H);
    gc.fillStyle = 'rgba(40, 90, 55, 0.25)'; gc.fillRect(0, 0, W, kopf - 4 * f);
    const TITEL = ['DRAUFSICHT · GIER', 'SEITE · NICK', 'HECK · ROLL'];
    // Skalenwinkel → Leinwand-Winkel (arc-Sinn: ab +x im Uhrzeigersinn): oben/heck 0 = oben, Uhrzeigersinn; seite 0 = rechts, Gegenuhrzeigersinn
    const leinwandWinkel = (k, a) => (k === 1 ? -a : a - Math.PI / 2);
    felder.forEach((F, k) => {
      if (k > 0) { gc.strokeStyle = RAHMEN; gc.lineWidth = 2; gc.beginPath(); gc.moveTo(Math.round(F.x0) + 0.5, 6 * f); gc.lineTo(Math.round(F.x0) + 0.5, H - 6 * f); gc.stroke(); }
      gc.textBaseline = 'middle'; gc.textAlign = 'center';
      gc.font = 'bold ' + ft + SCHRIFT; gc.fillStyle = BERN; gc.fillText(TITEL[k], F.cx, kopf / 2 - 2 * f);
      gc.fillStyle = SCHEIBE; gc.beginPath(); gc.arc(F.cx, F.cy, Rr, 0, ZWEI_PI); gc.fill();
      // Horizont (Seite, Heck) bzw. Achsenkreuz (Draufsicht)
      gc.strokeStyle = k === 0 ? DUNKEL : MATT; gc.lineWidth = k === 0 ? 1 : 2; gc.setLineDash([6 * f, 5 * f]); gc.beginPath();
      gc.moveTo(F.cx - Rr + 2, F.cy); gc.lineTo(F.cx + Rr - 2, F.cy);
      if (k === 0) { gc.moveTo(F.cx, F.cy - Rr + 2); gc.lineTo(F.cx, F.cy + Rr - 2); }
      gc.stroke(); gc.setLineDash(OHNE_STRICH);
      // Striche alle 5° / 10° / 30° nach innen
      for (let gr = 0; gr < 360; gr += 5) {
        const a = leinwandWinkel(k, gr * GRAD), ca = Math.cos(a), sa = Math.sin(a);
        const l = gr % 30 === 0 ? 15 * f : gr % 10 === 0 ? 9 * f : 5 * f;
        gc.strokeStyle = gr % 30 === 0 ? GRUEN : MATT; gc.lineWidth = gr % 30 === 0 ? 2 : 1;
        gc.beginPath(); gc.moveTo(F.cx + ca * Rr, F.cy + sa * Rr); gc.lineTo(F.cx + ca * (Rr - l), F.cy + sa * (Rr - l)); gc.stroke();
      }
      gc.font = fsk + SCHRIFT; gc.textAlign = 'center';
      const SK = k === 0 ? SKALA_OBEN : k === 1 ? SKALA_NICK : SKALA_ROLL;
      for (let j = 0; j < 12; j++) {
        const a = leinwandWinkel(k, j * 30 * GRAD), r = Rr - 30 * f;
        gc.fillStyle = j % 3 === 0 ? GRUEN : MATT;
        gc.fillText(SK[j], F.cx + Math.cos(a) * r, F.cy + Math.sin(a) * r);
      }
      gc.strokeStyle = RAHMEN; gc.lineWidth = 2; gc.beginPath(); gc.arc(F.cx, F.cy, Rr, 0, ZWEI_PI); gc.stroke();
    });
    // Zahlenfeld-Trennlinie
    gc.strokeStyle = RAHMEN; gc.lineWidth = 1; gc.beginPath(); gc.moveTo(8 * f, H - fuss + 6 * f); gc.lineTo(W - 8 * f, H - fuss + 6 * f); gc.stroke();
    // Kennung klein rechts oben im Draufsichtfeld
    const kenn = [gefecht.daten?.kennung, gefecht.daten?.name].filter(Boolean).join(' ').toUpperCase();
    if (kenn) { gc.font = fsk + SCHRIFT; gc.fillStyle = MATT; gc.textAlign = 'left'; gc.fillText(kenn.slice(0, 18), 10 * f, H - 14 * f); }

    // ---------- Zeilenraster (über allem) ----------
    const ober = neueLeinwand(canvas, W, H), oc = ober.getContext('2d');
    oc.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < H; y += 3) oc.fillRect(0, y, W, 1);

    A = { W, H, f, ft, fsk, fw, fr, pw, Rr, Rs, felder, silhouette, grund, ober, quelle: q.art, daten: gefecht.daten,
      yWert: H - fuss + 6 * f + 40 * f, yRate: H - fuss + 6 * f + 84 * f, leinwandWinkel };
  }

  // ======================================================================================================
  // Zeichnen (je Bild)
  // ======================================================================================================
  /** Dreieck-Marke am Ring: Spitze auf dem Ring (nach innen), Basis außen; gefuellt = Ist, sonst Soll (hohl). */
  function marke(F, a, farbe, gefuellt) {
    const { Rr, f } = A, ca = Math.cos(a), sa = Math.sin(a), r1 = Rr + 17 * f, hb = 8 * f;
    ctx.beginPath();
    ctx.moveTo(F.cx + ca * (Rr - 2 * f), F.cy + sa * (Rr - 2 * f));
    ctx.lineTo(F.cx + ca * r1 - sa * hb, F.cy + sa * r1 + ca * hb);
    ctx.lineTo(F.cx + ca * r1 + sa * hb, F.cy + sa * r1 - ca * hb);
    ctx.closePath?.();
    if (gefuellt) { ctx.fillStyle = farbe; ctx.fill(); } else { ctx.strokeStyle = farbe; ctx.lineWidth = Math.max(2, 2 * f); ctx.stroke(); }
  }
  /** Trendbogen (bernstein) am Ring von Winkel a (Leinwand) um da (Leinwand-Sinn). */
  function trend(F, a, da) {
    if (Math.abs(da) < 0.004) return;
    ctx.strokeStyle = BERN; ctx.lineWidth = Math.max(3, 5 * A.f);
    ctx.beginPath(); ctx.arc(F.cx, F.cy, A.Rr + 5 * A.f, a, a + da, da < 0); ctx.stroke();
  }
  /** Silhouette um (cx, cy) um Winkel a (Uhrzeigersinn) gedreht, fx/fy = ±1 spiegeln. */
  function silhouette(S, F, a, fx, fy) {
    const c = Math.cos(a), s = Math.sin(a);
    ctx.setTransform(c * fx, s * fx, -s * fy, c * fy, F.cx, F.cy);
    ctx.drawImage(S.leinwand, -S.b / 2, -S.h / 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function zeichne(zeit = 0) {
    if (!A || A.W !== canvas.width || A.H !== canvas.height || A.daten !== gefecht.daten) baue();
    const z = gefecht.schiff?.z;
    lageAus(z, gefecht.welt?.werte, werte);
    const { f, felder, silhouette: SIL, leinwandWinkel: LW } = A, w = werte;
    const fx = w.kopfueber ? -1 : 1, tr = FLUGLAGE.trend, tmax = FLUGLAGE.trendMax * GRAD;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash?.(OHNE_STRICH);
    ctx.setTransform?.(1, 0, 0, 1, 0, 0);
    ctx.drawImage(A.grund, 0, 0);

    // Draufsicht: Bug zeigt im Sprite nach oben → um den Kurs (Uhrzeigersinn) drehen; kopfüber Backbord rechts
    const F0 = felder[0];
    silhouette(SIL.oben, F0, w.kurs, fx, 1);
    trend(F0, LW(0, w.kurs), klemme(w.gier * tr, -tmax, tmax));
    const N = gefecht.zentrale?.zustand?.navigator;
    if (N?.kursAktiv) marke(F0, LW(0, N.peilung ?? 0), BERN, false);
    marke(F0, LW(0, w.kurs), GRUEN, true);

    // Seite: Bug zeigt nach rechts → Bug hoch = Gegenuhrzeigersinn; kopfüber oben/unten gespiegelt
    const F1 = felder[1];
    silhouette(SIL.seite, F1, -w.nick, 1, w.kopfueber ? -1 : 1);
    trend(F1, LW(1, w.nick), -klemme(w.nickRate * tr, -tmax, tmax));
    marke(F1, LW(1, w.nick), GRUEN, true);

    // Heck: Rolle rechts (Steuerbord tiefer) = Uhrzeigersinn
    const F2 = felder[2];
    silhouette(SIL.heck, F2, w.roll, 1, 1);
    trend(F2, LW(2, w.roll), klemme(w.rollRate * tr, -tmax, tmax));
    // KURVE nur, solange die Kurvenneigung greift (schiff.js neigungsGewicht > 0) — kopfüber/steil wäre die Marke falsch
    if (Math.abs(w.kurveSoll) >= FLUGLAGE.sollMin * GRAD && z && neigungsGewicht(z, gefecht.welt?.werte) > 0) marke(F2, LW(2, w.kurveSoll), BERN, false);
    marke(F2, LW(2, -w.neigung), GRUEN, true); // z.neigung: + = Backbord tiefer = Rolle links

    // Zahlen
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = 'bold ' + A.fw + SCHRIFT; ctx.fillStyle = GRUEN;
    ctx.fillText(KURS_T[Math.round(w.kurs / GRAD) % 360], F0.cx, A.yWert);
    ctx.fillText(NICK_T[klemme(Math.round(w.nick / GRAD), -180, 180) + 180], F1.cx, A.yWert);
    ctx.fillText(ROLL_T[klemme(Math.round(w.roll / GRAD), -180, 180) + 180], F2.cx, A.yWert);
    ctx.font = A.fr + SCHRIFT; ctx.fillStyle = BERN;
    ctx.fillText(tabelle(GIER_T, w.gier / GRAD * 10), F0.cx, A.yRate);
    ctx.fillText(tabelle(NICKR_T, w.nickRate / GRAD * 10), F1.cx, A.yRate);
    ctx.fillText(tabelle(ROLLR_T, w.rollRate / GRAD * 10), F2.cx, A.yRate);

    ctx.drawImage(A.ober, 0, 0);
    if (z?.zerstoert && Math.floor(zeit * 3) % 2 === 0) {
      ctx.font = 'bold ' + A.fw + SCHRIFT; ctx.fillStyle = ROT; ctx.fillText('SCHIFF VERLOREN', A.W / 2, A.felder[0].cy);
    }
  }

  baue();
  return {
    zeichne,
    /** Zuletzt angezeigte Lage (festes Objekt, siehe lageAus). */
    get werte() { return werte; },
    /** Aufbau-Kennzahlen (nur lesen): Umriss-Quelle, Ringradius, Feldmitten, Silhouetten (Größe, Maßstab, belegte Pixel). */
    get ansicht() {
      const S = A.silhouette, k = (s) => ({ b: s.b, h: s.h, massstab: s.massstab, belegt: s.belegt });
      return { quelle: A.quelle, ring: A.Rr, silhouetteRadius: A.Rs, felder: A.felder.map((F) => ({ cx: F.cx, cy: F.cy })),
        oben: k(S.oben), seite: k(S.seite), heck: k(S.heck) };
    },
  };
}
