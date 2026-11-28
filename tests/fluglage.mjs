// ZWECK: Prüfung der Fluglage-Tafel am Navigator-Posten (R28, Schnittstelle H, `node tests/fluglage.mjs`) ohne DOM:
//        Attrappen-Leinwand mit 2D-Kontext-Stub (zählt Aufrufe, merkt Texte/Schriftgrößen/setTransform, fängt Masken ab).
//   1) Bollwerk (Umriss aus teile): drei Silhouetten belegt, Draufsicht/Heck spiegelgleich, passen in den Ring.
//   2) lageAus gegen bekannte Lagen (Euler Gier → Nick → Roll), Kurs = Lageschirm-Formel, kopfüber spiegelt.
//   3) Echtes Gefecht: Kurvenflug (gieren 1) → Kurs fällt (Backbordkurve), Gierrate ≈ −drehMax, Rolle links ≈ Soll der
//      Kurvenneigung, Silhouetten drehen um Kurs bzw. Rolle (setTransform); Nicken (nicken 1) → Nick +, Seite dreht.
//   4) Silberlanze (Höhenfeld) + Kugel-Notlösung; Leinwandwechsel.
//   5) Regeln: Schrift ≥ 18 px, Werte ≥ 20 px, gleiche Aufrufzahl je Bild, zeichne() < 2 ms (JS-Anteil).
//   6) R29 Schnittstelle O: Soll-Marken nur bei kursAktiv (Winkel am Ring), SOLL-/EINST-Zeilen, Vorschau gestrichelt,
//      rolle fehlt → 0, Teil-Vorschau, Regler-Hinweis, KURVE entfällt bei Soll-Rolle ≠ 0.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { performance } from 'node:perf_hooks';
import { Quaternion, Euler, Vector3 } from 'three';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { BEISPIEL_SCHIFFE } from '../src/sim/form/beispiele.js';
import { normalisiere } from '../src/sim/form/form.js';
import { formZuSchiff } from '../src/sim/form/bauteile.js';
import { zuWelt } from '../src/sim/ki/schiffsrahmen.js';

const START = performance.now(), DT = 1 / 60, GRAD = Math.PI / 180;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};

// ---------- Attrappe: Leinwand + 2D-Kontext ----------
const statistik = { aufrufe: 0, minSchrift: Infinity, masken: [], texte: [], transf: [], striche: [] };
function kontext(leinwand) {
  let font = '10px sans-serif';
  const c = {
    canvas: leinwand, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, globalCompositeOperation: 'source-over',
    textAlign: 'left', textBaseline: 'alphabetic',
    get font() { return font; },
    set font(v) { font = v; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData(img) { statistik.masken.push({ leinwand, img }); },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(t) { const px = Number(/(\d+)px/.exec(font)?.[1] ?? 10); return { width: t.length * px * 0.55 }; },
    fillText(t) {
      statistik.aufrufe++; const px = Number(/(\d+)px/.exec(font)?.[1] ?? 0); if (px < statistik.minSchrift) statistik.minSchrift = px;
      if (leinwand.haupt) statistik.texte.push({ t, px, x: arguments[1], y: arguments[2], farbe: c.fillStyle, ausr: c.textAlign });
    },
    setTransform(a, b, cc, d, e, f) { statistik.aufrufe++; if (leinwand.haupt && !(a === 1 && b === 0 && cc === 0 && d === 1)) statistik.transf.push({ a, b, c: cc, d, e, f }); },
  };
  // R29: Pfad-Punkte + Striche (Farbe, Breite, Strichmuster) der Hauptleinwand mitschreiben — für die Soll-/Vorschau-Marken
  let pfad = [], muster = [];
  c.beginPath = () => { statistik.aufrufe++; pfad = []; };
  c.moveTo = c.lineTo = (x, y) => { statistik.aufrufe++; pfad.push([x, y]); };
  c.setLineDash = (m) => { statistik.aufrufe++; muster = m; };
  c.stroke = () => { statistik.aufrufe++; if (leinwand.haupt) statistik.striche.push({ farbe: c.strokeStyle, breite: c.lineWidth, gestrichelt: muster.length > 0, pfad }); };
  for (const n of ['fillRect', 'strokeRect', 'clearRect', 'drawImage', 'arc', 'fill', 'save', 'restore', 'closePath'])
    c[n] = () => { statistik.aufrufe++; };
  return c;
}
class Leinwand {
  constructor(w = 300, h = 150) { this.width = w; this.height = h; this._c = null; this.haupt = false; }
  getContext() { return (this._c ??= kontext(this)); }
}
globalThis.OffscreenCanvas = Leinwand;

const { erstelleFluglage, lageAus } = await import('../src/bruecke/fluglage.js');

const tafelFuer = (g, w = 1056, h = 480) => {
  statistik.masken.length = 0;
  const canvas = new Leinwand(w, h); canvas.haupt = true;
  const t0 = performance.now();
  const tafel = erstelleFluglage({ canvas, gefecht: g });
  const ms = performance.now() - t0, A = tafel.ansicht;
  const maske = (s) => statistik.masken.find((m) => m.img.width === A[s].b && m.img.height === A[s].h)?.img;
  return { canvas, tafel, bauMs: ms, masken: { oben: maske('oben'), seite: maske('seite'), heck: maske('heck') } };
};
function bild(tafel, zeit = 0) {
  statistik.texte.length = 0; statistik.transf.length = 0; statistik.striche.length = 0; tafel.zeichne(zeit);
  return { texte: statistik.texte.slice(), transf: statistik.transf.slice(), striche: statistik.striche.slice() };
}
const winkel = (t) => Math.atan2(t.b, t.a); // Drehwinkel einer setTransform-Matrix (Uhrzeigersinn, y nach unten)
const umbruch = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const transfIn = (B, tafel, k) => B.transf.find((t) => Math.abs(t.e - tafel.ansicht.felder[k].cx) < 0.5);

// =====================================================================================================
// 1) Bollwerk: Silhouetten
// =====================================================================================================
const g = erstelleGefecht();
const BW = tafelFuer(g);
{
  const A = BW.tafel.ansicht;
  zeile('Bollwerk: Umriss-Quelle | Aufbau', 'teile | < 300 ms', `${A.quelle} | ${BW.bauMs.toFixed(0)} ms`, A.quelle === 'teile' && BW.bauMs < 300);
  zeile('Bollwerk: Ring | Silhouetten-Radius (px)', '≥ 140 | ≥ 95', `${A.ring.toFixed(0)} | ${A.silhouetteRadius.toFixed(0)}`, A.ring >= 140 && A.silhouetteRadius >= 95);
  for (const s of ['oben', 'seite', 'heck']) {
    const m = BW.masken[s], S = A[s];
    let belegt = 0, gleich = 0, vergleich = 0, aussen = 0;
    const a = (c, r) => m.data[(r * m.width + c) * 4 + 3];
    for (let r = 0; r < m.height; r++) for (let c = 0; c < m.width; c++) {
      if (!a(c, r)) continue; belegt++;
      if (Math.hypot(c + 0.5 - m.width / 2, r + 0.5 - m.height / 2) > A.silhouetteRadius + 2) aussen++;
      if (s !== 'seite') { vergleich++; if (a(m.width - 1 - c, r) > 0) gleich++; }
    }
    const fl = s === 'heck' ? 2000 : 4000;
    zeile(`Bollwerk: Silhouette ${s} belegt | außerhalb Silhouetten-Kreis`, `> ${fl} | 0`, `${belegt} (${S.b}×${S.h}) | ${aussen}`, belegt > fl && aussen === 0);
    if (s !== 'seite') zeile(`Bollwerk: Silhouette ${s} spiegelgleich (Backbord ↔ Steuerbord)`, '≥ 97 %', (100 * gleich / vergleich).toFixed(1) + ' %', gleich / vergleich >= 0.97);
  }
  // Bug oben in der Draufsicht-Silhouette: obere Hälfte schmaler zum Rand hin? → Bug = +z = Zeile klein: z-Mitte der Belegung
  const m = BW.masken.oben, A2 = BW.tafel.ansicht;
  zeile('Bollwerk: Draufsicht hochkant (Bug oben) | Seite liegend (Bug rechts)', 'h > b | b > h', `${A2.oben.b}×${A2.oben.h} | ${A2.seite.b}×${A2.seite.h}`, A2.oben.h > A2.oben.b && A2.seite.b > A2.seite.h);
  void m;
}

// =====================================================================================================
// 2) lageAus gegen bekannte Lagen
// =====================================================================================================
{
  const w = {}, z = { rot: new Quaternion(), dreh: new Vector3(), neigung: 0 };
  const probe = (ex, ey, ez) => { z.rot.setFromEuler(new Euler(ex, ey, ez, 'YXZ')); lageAus(z, null, w); return w; };
  let r = probe(0, 0, 0);
  zeile('lageAus Ruhelage: Kurs | Nick | Roll', '0 | 0 | 0', `${r.kurs} | ${r.nick} | ${r.roll}`, r.kurs === 0 && r.nick === 0 && r.roll === 0);
  r = probe(-0.3, 1.0, 0.4);
  const erw = [2 * Math.PI - 1.0, 0.3, 0.4];
  const fehl = Math.max(Math.abs(r.kurs - erw[0]), Math.abs(r.nick - erw[1]), Math.abs(r.roll - erw[2]));
  zeile('lageAus Euler(Gier 1,0 links, Nick 0,3 hoch, Roll 0,4 rechts)', `Kurs ${(erw[0] / GRAD).toFixed(1)}° Nick 17,2° Roll 22,9°`, `${(r.kurs / GRAD).toFixed(1)}° ${(r.nick / GRAD).toFixed(1)}° ${(r.roll / GRAD).toFixed(1)}° (Fehler ${fehl.toExponential(1)})`, fehl < 1e-9);
  // Kurs = Lageschirm-Formel (atan2(−bug.x, bug.z)) für 200 Zufallslagen (feste Folge)
  let s = 7, maxF = 0;
  const zuf = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bug = { x: 0, y: 0, z: 0 }, VOR = { x: 0, y: 0, z: 1 };
  for (let k = 0; k < 200; k++) {
    z.rot.set(zuf() - 0.5, zuf() - 0.5, zuf() - 0.5, zuf() - 0.5).normalize(); lageAus(z, null, w);
    zuWelt(z, VOR, bug);
    const p = ((Math.atan2(-bug.x, bug.z) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    maxF = Math.max(maxF, Math.abs(umbruch(p - w.kurs)), Math.abs(Math.asin(bug.y) - w.nick));
  }
  zeile('lageAus: Kurs/Nick = Lageschirm-Peilung/Bughöhe (200 Lagen)', '< 1e-9', maxF.toExponential(1), maxF < 1e-9);
  r = probe(0, 0, 120 * GRAD);
  zeile('lageAus Roll 120° rechts → kopfüber', 'Roll 120 | kopfüber', `${(r.roll / GRAD).toFixed(1)} | ${r.kopfueber}`, Math.abs(r.roll / GRAD - 120) < 1e-6 && r.kopfueber);
  r = probe(-Math.PI / 2, 0.7, 0); // Bug senkrecht nach oben
  zeile('lageAus Bug senkrecht (Nick 90°): endlich, Roll 0', 'Nick 90 | Roll 0', `${(r.nick / GRAD).toFixed(1)} | ${r.roll.toFixed(3)} | Kurs ${(r.kurs / GRAD).toFixed(1)}`, Math.abs(r.nick / GRAD - 90) < 1e-3 && Number.isFinite(r.kurs) && r.roll === 0);
  lageAus(null, null, w);
  zeile('lageAus ohne Schiff', 'alles 0', `${w.kurs} ${w.nick} ${w.roll}`, w.kurs === 0 && w.nick === 0 && w.roll === 0);
}

// =====================================================================================================
// 3) Echtes Gefecht: Kurvenflug, Nicken, Kopfüber
// =====================================================================================================
const fb = { modus: 'sperrfeuer', feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
{
  const B0 = bild(BW.tafel, 0);
  const t0 = B0.texte.map((t) => t.t).join(' · ');
  zeile('Bollwerk Ruhelage: Texte', 'KURS 000° · NICK 0° · ROLL 0°', t0.slice(0, 80), t0.includes('KURS 000°') && t0.includes('NICK 0°') && t0.includes('ROLL 0°'));
  // Kurvenflug: Backbordkurve (gieren +1 = Nase nach links) mit etwas Fahrt
  const verlauf = [];
  for (let k = 0; k < 8 * 60; k++) {
    g.schritt(DT, { hebel: k < 60 ? 1 : 0, gieren: 1 }, fb);
    if (k % 60 === 59) { bild(BW.tafel, k * DT); verlauf.push(BW.tafel.werte.kurs / GRAD); }
  }
  const B = bild(BW.tafel, 8), w = BW.tafel.werte, M = g.welt.werte.drehMax.gieren;
  let faellt = true;
  for (let k = 1; k < verlauf.length; k++) if (!(umbruch((verlauf[k] - verlauf[k - 1]) * GRAD) < 0)) faellt = false;
  zeile('Kurvenflug 8 s: Kurs fällt jede Sekunde (Backbord)', 'ja, 280..359°', verlauf.map((x) => x.toFixed(0)).join(' '), faellt && w.kurs / GRAD > 280 && w.kurs / GRAD < 359);
  zeile('Kurvenflug: Gierrate | −drehMax', `≈ ${(-M / GRAD).toFixed(1)} °/s (± 10 %)`, `${(w.gier / GRAD).toFixed(2)} °/s`, Math.abs(w.gier / -M - 1) < 0.1);
  const soll = -g.welt.werte.kurvenNeigung * Math.min(1, g.schiff.z.dreh.y / M);
  zeile('Kurvenflug: Roll links | Soll Kurvenneigung | z.neigung', `≈ Soll ${(soll / GRAD).toFixed(1)}° (± 2°), = −neigung`,
    `${(w.roll / GRAD).toFixed(2)}° | ${(w.kurveSoll / GRAD).toFixed(2)}° | ${(g.schiff.z.neigung / GRAD).toFixed(2)}°`,
    w.roll < -3 * GRAD && Math.abs(w.roll - w.kurveSoll) < 2 * GRAD && Math.abs(w.roll + g.schiff.z.neigung) < 1e-6);
  const texte = B.texte.map((t) => t.t);
  const kursText = 'KURS ' + String(Math.round(w.kurs / GRAD) % 360).padStart(3, '0') + '°';
  zeile('Kurvenflug: Anzeige Kurs | Roll | Gier', `${kursText} | ROLL L … | GIER −…`, texte.filter((t) => /^(KURS|ROLL L|GIER)/.test(t)).join(' | '),
    texte.includes(kursText) && texte.some((t) => t.startsWith('ROLL L ')) && texte.some((t) => t.startsWith('GIER −')));
  const tO = transfIn(B, BW.tafel, 0), tH = transfIn(B, BW.tafel, 2), tS = transfIn(B, BW.tafel, 1);
  const dO = tO ? Math.abs(umbruch(winkel(tO) - w.kurs)) : NaN, dH = tH ? Math.abs(umbruch(winkel(tH) - w.roll)) : NaN;
  zeile('Kurvenflug: Silhouette Draufsicht dreht um Kurs | Heck um Roll', 'Abweichung < 1e-9', `${dO.toExponential(1)} | ${dH.toExponential(1)} (Heck ${(winkel(tH) / GRAD).toFixed(2)}°)`, dO < 1e-9 && dH < 1e-9);
  zeile('Kurvenflug: Seite (Nick ≈ 0) fast ungedreht', '|Winkel| < 3°', tS ? (winkel(tS) / GRAD).toFixed(2) + '°' : 'keine Drehung (0°)', !tS || Math.abs(winkel(tS)) < 3 * GRAD);
}
{
  const g2 = erstelleGefecht(), T2 = tafelFuer(g2);
  for (let k = 0; k < 3 * 60; k++) g2.schritt(DT, { hebel: 0, nicken: 1 }, fb);
  const B = bild(T2.tafel, 3), w = T2.tafel.werte, tS = transfIn(B, T2.tafel, 1);
  const nt = B.texte.find((t) => t.t.startsWith('NICK +'));
  zeile('Nicken 3 s (nicken 1): Nick | Nickrate | Text', '> +5° | > 0 | NICK +…', `${(w.nick / GRAD).toFixed(1)}° | ${(w.nickRate / GRAD).toFixed(1)} °/s | ${nt?.t}`, w.nick > 5 * GRAD && w.nickRate > 0 && !!nt);
  zeile('Nicken: Seiten-Silhouette dreht gegen den Uhrzeigersinn um den Nick', 'Winkel = −Nick', tS ? `${(winkel(tS) / GRAD).toFixed(2)}° / −${(w.nick / GRAD).toFixed(2)}°` : '—', !!tS && Math.abs(umbruch(winkel(tS) + w.nick)) < 1e-9);
  // Kopfüber: Lage von Hand auf 150° Rolle → Draufsicht gespiegelt (Determinante < 0), Seite gespiegelt
  g2.schiff.z.rot.setFromEuler(new Euler(0, 0.5, 150 * GRAD, 'YXZ')); g2.schiff.z.neigung = -150 * GRAD; g2.schiff.z.dreh.set(0, 0, 0);
  const K = bild(T2.tafel, 4), kO = transfIn(K, T2.tafel, 0), kS = transfIn(K, T2.tafel, 1);
  const det = (t) => t.a * t.d - t.b * t.c;
  zeile('Kopfüber (Roll 150°): Draufsicht + Seite gespiegelt', 'det < 0 | det < 0', `${kO ? det(kO).toFixed(2) : '—'} | ${kS ? det(kS).toFixed(2) : '—'}`, !!kO && det(kO) < 0 && !!kS && det(kS) < 0);
  const rt = K.texte.find((t) => t.t.startsWith('ROLL'));
  zeile('Kopfüber: Text Roll', 'ROLL R 150°', rt?.t, rt?.t === 'ROLL R 150°');
}

// =====================================================================================================
// 4) Silberlanze, Kugeln, Leinwandwechsel
// =====================================================================================================
{
  const roh = BEISPIEL_SCHIFFE.find((f) => f.name === 'SL-01 Silberlanze');
  const daten = formZuSchiff(normalisiere(roh));
  const gs = erstelleGefecht({ typ: 'form:SL-01-fluglage', daten, werte: daten.werte });
  const SL = tafelFuer(gs), A = SL.tafel.ansicht;
  let e = null; try { bild(SL.tafel, 0.5); } catch (x) { e = x; }
  zeile('Silberlanze: Quelle | belegt oben/seite/heck | zeichne', 'feld | alle > 1500 | ok', `${A.quelle} | ${A.oben.belegt}/${A.seite.belegt}/${A.heck.belegt} | ${e ? e.message : 'ok'}`,
    A.quelle === 'feld' && A.oben.belegt > 1500 && A.seite.belegt > 1500 && A.heck.belegt > 1500 && !e);
  const nur = { daten: { name: 'KUGELN', kennung: 'K-1', kugeln: daten.kugeln, tuerme: daten.tuerme }, hoehenfeld: null, flak: gs.flak, schiff: gs.schiff, welt: gs.welt };
  const K = tafelFuer(nur), AK = K.tafel.ansicht;
  let ek = null; try { bild(K.tafel, 0.5); } catch (x) { ek = x; }
  zeile('Kugel-Notlösung: Quelle | belegt oben/seite/heck | zeichne', 'kugeln | alle > 1500 | ok', `${AK.quelle} | ${AK.oben.belegt}/${AK.seite.belegt}/${AK.heck.belegt} | ${ek ? ek.message : 'ok'}`,
    AK.quelle === 'kugeln' && AK.oben.belegt > 1500 && AK.seite.belegt > 1500 && AK.heck.belegt > 1500 && !ek);
  const ohne = { daten: null, schiff: null };
  let eo = null; try { const T0 = tafelFuer(ohne); bild(T0.tafel, 0); } catch (x) { eo = x; }
  zeile('Ohne Schiff / Daten: Aufbau + zeichne', 'ohne Fehler', eo ? eo.message : 'ok', !eo);
  BW.canvas.width = 1320; BW.canvas.height = 600;
  let el = null; try { bild(BW.tafel, 9); } catch (x) { el = x; }
  zeile('Leinwand 1320×600: Neuaufbau', 'ok | Ring größer', `${el ? el.message : 'ok'} | ${BW.tafel.ansicht.ring.toFixed(0)} px`, !el && BW.tafel.ansicht.ring > 180);
  BW.canvas.width = 1056; BW.canvas.height = 480;
}

// =====================================================================================================
// 5) Regeln
// =====================================================================================================
{
  statistik.minSchrift = Infinity;
  const B = bild(BW.tafel, 10);
  statistik.aufrufe = 0; BW.tafel.zeichne(10.1); const n1 = statistik.aufrufe;
  statistik.aufrufe = 0; BW.tafel.zeichne(10.2); const n2 = statistik.aufrufe;
  zeile('Aufrufe je Bild gleich', 'gleich', `${n1} / ${n2}`, n1 === n2);
  const werteTexte = B.texte.filter((t) => /^(KURS|NICK|ROLL|GIER)/.test(t.t));
  const minWert = Math.min(...werteTexte.map((t) => t.px));
  zeile('Schrift kleinste | Winkel/Raten kleinste', '≥ 18 px | ≥ 20 px', `${statistik.minSchrift} px | ${minWert} px (${werteTexte.length} Texte)`, statistik.minSchrift >= 18 && minWert >= 20 && werteTexte.length === 6);
  const t0 = performance.now(); for (let k = 0; k < 300; k++) BW.tafel.zeichne(11 + k * 0.016); const ms = (performance.now() - t0) / 300;
  zeile('zeichne() je Bild (JS-Anteil, Attrappe)', '< 2 ms', ms.toFixed(3) + ' ms', ms < 2);
}

// =====================================================================================================
// 6) R29 Schnittstelle O: Soll-Marken (nur bei kursAktiv), Vorschau (Knopf), rolle fehlt → 0, Regler-Hinweis
// =====================================================================================================
{
  const BERN = '#e0a040', HELL = '#e8fff0';
  const T = BW.tafel, A = T.ansicht, N = g.zentrale.zustand.navigator;
  const LW = (k, a) => (k === 1 ? -a : a - Math.PI / 2);
  // Marke → Feld (Abstand der Spitze zur Feldmitte ≈ Ring − 3) und Leinwand-Winkel der Spitze
  const marken = (B, farbe, gestrichelt) => B.striche.filter((s) => s.farbe === farbe && s.gestrichelt === gestrichelt && s.breite === 3 && s.pfad.length === 5)
    .map((s) => {
      const [x, y] = s.pfad[0];
      const k = A.felder.findIndex((F) => Math.abs(Math.hypot(x - F.cx, y - F.cy) - (A.ring - 3)) < 0.5);
      return { k, a: k < 0 ? NaN : Math.atan2(y - A.felder[k].cy, x - A.felder[k].cx) };
    });
  const passt = (M, erw) => M.length === erw.length && erw.every(([k, a]) => M.some((m) => m.k === k && Math.abs(umbruch(m.a - LW(k, a))) < 1e-9));
  const text = (B, t) => B.texte.find((x) => x.t === t);
  const alt = { kursAktiv: N.kursAktiv, peilung: N.peilung, hoehe: N.hoehe, rolle: N.rolle };

  // a) Kurs aus → keine Soll-Marken, keine SOLL-/EINST-Texte
  N.kursAktiv = false; N.peilung = 45 * GRAD; N.hoehe = 10 * GRAD; T.vorschau = null;
  let B = bild(T, 20);
  const nS = marken(B, BERN, false).length, nE = marken(B, HELL, true).length, nT = B.texte.filter((x) => /^(SOLL|EINST)/.test(x.t)).length;
  zeile('O: kursAktiv aus → Soll-Marken | Vorschau | SOLL/EINST-Texte', '0 | 0 | 0', `${nS} | ${nE} | ${nT}`, nS === 0 && nE === 0 && nT === 0);

  // b) Kurs an, rolle fehlt (alter Stand) → Roll-Soll 0
  delete N.rolle; N.kursAktiv = true;
  B = bild(T, 20.1);
  let M = marken(B, BERN, false);
  const t0 = text(B, 'SOLL 0°');
  zeile('O: rolle fehlt → Roll-Soll 0 (Marke oben, „SOLL 0°“ im Heckfeld)', '3 Marken | Text im Feld 3',
    `${M.length} Marken | ${t0 ? 'x ' + t0.x.toFixed(0) : 'nein'}`, passt(M, [[0, 45 * GRAD], [1, 10 * GRAD], [2, 0]]) && !!t0 && Math.abs(t0.x - A.felder[2].cx) < 0.5);

  // c) Kurs an: Gier 45°, Nick +10°, Roll R 15° → Marken an der richtigen Stelle, Texte bernstein, ≥ 18 px
  N.rolle = 15 * GRAD;
  B = bild(T, 20.2); M = marken(B, BERN, false);
  const tS = ['SOLL 045°', 'SOLL +10°', 'SOLL R 15°'].map((t) => text(B, t));
  zeile('O: Soll-Marken Gier 45° | Nick +10° | Roll R 15° (Winkel am Ring)', '3, Fehler < 1e-9', `${M.length} | ${M.map((m) => m.k + ':' + (m.a / GRAD).toFixed(1)).join(' ')}`,
    passt(M, [[0, 45 * GRAD], [1, 10 * GRAD], [2, 15 * GRAD]]));
  const istY = (k) => B.texte.find((x) => x.t.startsWith(['KURS', 'NICK', 'ROLL'][k]) && x.px >= 34)?.y ?? Infinity;
  zeile('O: SOLL-Zeilen (Feld, bernstein, mittig, ≥ 18 px, unter dem Ist-Wert)', 'SOLL 045° · SOLL +10° · SOLL R 15°', tS.map((t) => (t ? `${t.t} ${t.px}px` : '—')).join(' · '),
    tS.every((t, k) => t && Math.abs(t.x - A.felder[k].cx) < 0.5 && t.farbe === BERN && t.ausr === 'center' && t.px >= 18 && t.y > istY(k)));

  // d) Vorschau: gestrichelt hell + EINST-Zeile, SOLL links / EINST rechts, Regler-Hinweis hell
  T.vorschau = { gier: 50 * GRAD, nick: -5 * GRAD, roll: -20 * GRAD };
  B = bild(T, 20.3);
  const MV = marken(B, HELL, true), tE = ['EINST 050°', 'EINST −5°', 'EINST L 20°'].map((t) => text(B, t));
  zeile('O: Vorschau-Marken (hell, gestrichelt) Gier 50° | Nick −5° | Roll L 20°', '3, Fehler < 1e-9 (+3 Soll)', `${MV.length} | ${MV.map((m) => m.k + ':' + (m.a / GRAD).toFixed(1)).join(' ')}`,
    passt(MV, [[0, 50 * GRAD], [1, -5 * GRAD], [2, -20 * GRAD]]) && marken(B, BERN, false).length === 3);
  zeile('O: EINST-Zeilen hell rechts der Mitte, SOLL links (gleiche Zeile)', 'je Feld', tE.map((t) => (t ? t.t : '—')).join(' · '),
    tE.every((t, k) => t && t.farbe === HELL && t.ausr === 'left' && t.x > A.felder[k].cx && Math.abs(t.y - tS[k].y) < 0.5)
    && ['SOLL 045°', 'SOLL +10°', 'SOLL R 15°'].every((s, k) => { const t = text(B, s); return t && t.ausr === 'right' && t.x < A.felder[k].cx; }));
  const RH = B.texte.filter((x) => x.t === '◄ REGLER ►');
  zeile('O: Regler-Hinweis hell je Feld (während Vorschau) | Schrift', '3 | ≥ 18 px', `${RH.length} | ${RH.map((x) => x.px).join('/')} px`, RH.length === 3 && RH.every((x) => x.farbe === HELL && x.px >= 18));
  statistik.aufrufe = 0; T.zeichne(20.4); const v1 = statistik.aufrufe; statistik.aufrufe = 0; T.zeichne(20.5); const v2 = statistik.aufrufe;
  zeile('O: Aufrufe je Bild gleich (Soll + Vorschau)', 'gleich', `${v1} / ${v2}`, v1 === v2);

  // e) Vorschau ohne Kurs: nur EINST, mittig; Teil-Vorschau nur im eigenen Feld; unendlich → nichts
  N.kursAktiv = false; T.vorschau = { gier: 359.6 * GRAD, nick: Infinity };
  B = bild(T, 20.6);
  const e1 = B.texte.filter((x) => /^(SOLL|EINST)/.test(x.t)), MV2 = marken(B, HELL, true);
  zeile('O: Vorschau ohne Kurs, nur Gier (359,6° → 000°), Nick ∞', 'EINST 000° mittig | 1 Marke | 0 SOLL', `${e1.map((x) => x.t + ' ' + x.ausr).join(', ')} | ${MV2.length}`,
    e1.length === 1 && e1[0].t === 'EINST 000°' && e1[0].ausr === 'center' && Math.abs(e1[0].x - A.felder[0].cx) < 0.5 && MV2.length === 1 && MV2[0].k === 0
    && B.texte.filter((x) => x.t === '◄ REGLER ►').length === 1);
  T.vorschau = null;
  B = bild(T, 20.7);
  zeile('O: vorschau = null → keine Vorschau, Regler-Hinweis nur matt im Grund', '0 | 0', `${marken(B, HELL, true).length} | ${B.texte.filter((x) => x.t === '◄ REGLER ►').length}`,
    marken(B, HELL, true).length === 0 && B.texte.filter((x) => x.t === '◄ REGLER ►').length === 0);

  // f) KURVE-Marke entfällt bei Soll-Rolle ≠ 0 (Autopilot regelt die Rolle selbst, Schnittstelle P)
  const g2 = erstelleGefecht(), K2 = tafelFuer(g2), N2 = g2.zentrale.zustand.navigator;
  for (let k = 0; k < 3 * 60; k++) g2.schritt(DT, { hebel: k < 60 ? 1 : 0, gieren: 1 }, fb);
  const kurve = (B0) => B0.striche.filter((s) => s.farbe === BERN && s.breite === 2 && s.pfad.length === 3).length;
  N2.kursAktiv = false; const k0 = kurve(bild(K2.tafel, 1));
  N2.kursAktiv = true; N2.rolle = 0; const k1 = kurve(bild(K2.tafel, 1.1));
  N2.rolle = 20 * GRAD; const k2 = kurve(bild(K2.tafel, 1.2));
  zeile('O: KURVE-Marke im Kurvenflug: Kurs aus | Soll-Rolle 0 | Soll-Rolle R 20°', '1 | 1 | 0', `${k0} | ${k1} | ${k2}`, k0 === 1 && k1 === 1 && k2 === 0);

  Object.assign(N, alt); if (alt.rolle === undefined) delete N.rolle;
}

// ---------- Ausgabe ----------
const b = [0, 0, 0, 0];
for (const z0 of zeilen) { b[0] = Math.max(b[0], z0.groesse.length); b[1] = Math.max(b[1], z0.ziel.length); b[2] = Math.max(b[2], Math.min(80, z0.wert.length)); }
console.log('Messgröße'.padEnd(b[0]) + ' | ' + 'Ziel'.padEnd(b[1]) + ' | ' + 'Wert'.padEnd(b[2]) + ' | ok');
for (const z0 of zeilen) console.log(z0.groesse.padEnd(b[0]) + ' | ' + z0.ziel.padEnd(b[1]) + ' | ' + z0.wert.padEnd(b[2]) + ' | ' + z0.ok);
console.log(`\ntests/fluglage.mjs: ${harte ? harte + ' FEHLER' : 'alles ok'} (${((performance.now() - START) / 1000).toFixed(1)} s)`);
process.exit(harte ? 1 : 0);
