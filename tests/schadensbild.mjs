// ZWECK: Prüfung der Schadenskontroll-Tafel (R27, Schnittstelle E, `node tests/schadensbild.mjs`) ohne DOM:
//        Attrappen-Leinwand mit 2D-Kontext-Stub (zählt Aufrufe, merkt Schriftgrößen, fängt die gerasterte Maske ab).
//   1) Bollwerk (Umriss aus teile): Aufbau, Maske belegt + spiegelgleich zur Mittellinie, Bänder antrieb→heck→mitte→bug
//      von links nach rechts (Bug rechts), bereichAm an Bug/Heck/Mitte/Antrieb-UV, Außen/Kopf → null, Liste → id,
//      Turm-Punkt → Batterie, über/unter dem Rumpf in der Seitenansicht → Batterie oben/unten, Stichprobe gegen ordneZu.
//   2) Treffer über zentrale.schritt (lage.treffer), Einschläge aus zentrale.zustand.einschlaege — fehlt das Feld
//      (KI baut es parallel), eine Attrappe im vereinbarten Format; zeichne() ohne Fehler, frisch / nach 25 s, mit
//      Einschlägen null; Gefecht 20 s echt laufen lassen und zeichnen.
//   3) Silberlanze (Form, Umriss aus gefecht.hoehenfeld): bereichAm Bug/Heck; Notlösung nur Kugeln.
//   R28: Einschlag-Ring der Zentrale (Lage/Bereich/Nummern, nicht in pruefsumme, zuruecksetzen leert, Gefecht: anzahl =
//      Bereichstreffer, alle am Rumpf) · Formen: Treffer = Sterne, Türme = Sockel-Rechtecke, kein Punkt-Bogen; Bereichsname.
//   4) Regeln: Schrift ≥ 18 px, gleiche Aufrufzahl je Bild (keine wachsenden Listen), Zeichnen < 2 ms (JS-Anteil).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { performance } from 'node:perf_hooks';
import { Vector3 } from 'three';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { BEISPIEL_SCHIFFE } from '../src/sim/form/beispiele.js';
import { normalisiere } from '../src/sim/form/form.js';
import { formZuSchiff } from '../src/sim/form/bauteile.js';

const START = performance.now(), DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};

// ---------- Attrappe: Leinwand + 2D-Kontext ----------
const statistik = { aufrufe: 0, minSchrift: Infinity, masken: [], fuellungen: [], rechtecke: [], boegen: 0, texte: [] };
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
    fillText(t) { statistik.aufrufe++; const px = Number(/(\d+)px/.exec(font)?.[1] ?? 0); if (px < statistik.minSchrift) statistik.minSchrift = px; if (leinwand.haupt) statistik.texte.push(t); },
  };
  for (const n of ['strokeRect', 'clearRect', 'drawImage', 'moveTo', 'stroke', 'setLineDash', 'save', 'restore', 'closePath'])
    c[n] = () => { statistik.aufrufe++; };
  // R28: Formen der Hauptleinwand merken (Pfad-Ecken je fill, Rechteck-Farben, Bögen) — Turm ≠ Treffer prüfen
  let ecken = 0;
  c.beginPath = () => { statistik.aufrufe++; ecken = 0; };
  c.lineTo = () => { statistik.aufrufe++; ecken++; };
  c.arc = () => { statistik.aufrufe++; if (leinwand.haupt) statistik.boegen++; };
  c.fill = () => { statistik.aufrufe++; if (leinwand.haupt) statistik.fuellungen.push({ ecken, farbe: c.fillStyle }); };
  c.fillRect = () => { statistik.aufrufe++; if (leinwand.haupt) statistik.rechtecke.push(c.fillStyle); };
  return c;
}
class Leinwand {
  constructor(w = 300, h = 150) { this.width = w; this.height = h; this._c = null; }
  getContext() { return (this._c ??= kontext(this)); }
}
globalThis.OffscreenCanvas = Leinwand; // Offscreen-Leinwände der Tafel (kein DOM in Node)

const { erstelleSchadensbild } = await import('../src/bruecke/schadensbild.js');

// ---------- Hilfen ----------
const tafelFuer = (g, w = 896, h = 448) => {
  statistik.masken.length = 0;
  const canvas = new Leinwand(w, h); canvas.haupt = true;
  const t0 = performance.now();
  const tafel = erstelleSchadensbild({ canvas, gefecht: g, zentrale: g.zentrale });
  return { canvas, tafel, bauMs: performance.now() - t0, maske: statistik.masken.find((m) => m.img.width === Math.round(tafel.ansicht.oben.w)) };
};
const uv = (tafel, lx, ly, lz, sicht = 'oben') => { const r = tafel.uvVon(lx, ly, lz, sicht); return r && { u: r.u, v: r.v }; };
const bandMitte = (g, id) => { // z-Mitte eines Bandes aus ordneZu (unabhängig von der Tafel)
  const { zMin, zMax } = g.zentrale.rumpf; let a = Infinity, b = -Infinity;
  for (let z = zMin; z <= zMax; z += 0.5) if (g.zentrale.ordneZu(0, 0, z, null).bereich === id) { a = Math.min(a, z); b = Math.max(b, z); }
  return (a + b) / 2;
};
/** x-Lage auf der Mittellinie-nahen Rumpfdecke ohne Turm in der Nähe (Fangkreis der Türme meiden). */
function freierPunkt(g, tafel, z) {
  const T = tafel.ansicht.oben, W = 896, H = 448;
  // WARUM bis ±30 m: bei der Silberlanze liegt im Antriebsband nur Material in den Auslegern (Mittellinie leer)
  for (let k = 0; k <= 60; k++) {
    const x = (k % 2 ? -1 : 1) * Math.ceil(k / 2);
    if (!tafel.bereichAm(uv(tafel, x, 0, z).u, uv(tafel, x, 0, z).v)) continue;
    const p = uv(tafel, x, 0, z); if (!p) continue;
    const px = p.u * W, py = (1 - p.v) * H;
    let frei = true;
    for (const t of g.flak.tuerme) { const q = uv(tafel, t.lafette.x, 0, t.lafette.z); if (Math.hypot(q.u * W - px, (1 - q.v) * H - py) < 14) frei = false; }
    if (frei && py > T.y && py < T.y + T.h) return p;
  }
  return null;
}
function pruefeBaender(name, g, tafel) {
  // Draufsicht spaltenweise von links nach rechts abtasten (je Spalte erster Rumpf-Treffer) → Reihenfolge der Bänder
  const T = tafel.ansicht.oben, folge = [];
  for (let px = T.x + 1; px < T.x + T.w - 1; px += 2) {
    let id = null;
    for (let py = T.y + 1; py < T.y + T.h - 1 && !id; py += 2) { id = tafel.bereichAm(px / 896, 1 - py / 448); if (id === 'waffenOben' || id === 'waffenUnten') id = null; }
    if (id && ['bug', 'mitte', 'heck', 'antrieb'].includes(id) && folge[folge.length - 1] !== id) folge.push(id);
  }
  zeile(name + ': Bänder in der Draufsicht links → rechts', 'antrieb heck mitte bug', folge.join(' '), folge.join(' ') === 'antrieb heck mitte bug');
  for (const id of ['bug', 'heck', 'mitte', 'antrieb']) {
    const p = freierPunkt(g, tafel, bandMitte(g, id));
    const ist = p ? tafel.bereichAm(p.u, p.v) : 'kein freier Punkt';
    zeile(name + ': bereichAm(Mitte Band ' + id + ')', id, ist + (p ? ` (u ${p.u.toFixed(3)} v ${p.v.toFixed(3)})` : ''), ist === id);
  }
}

// =====================================================================================================
// 1) Bollwerk
// =====================================================================================================
const g = erstelleGefecht();
const B = tafelFuer(g);
zeile('Bollwerk: Umriss-Quelle | Aufbau', 'teile | < 300 ms', `${B.tafel.ansicht.quelle} | ${B.bauMs.toFixed(0)} ms`, B.tafel.ansicht.quelle === 'teile' && B.bauMs < 300);
{
  // Maske: belegt, Umriss, und Draufsicht spiegelgleich zur Mittellinie (x = 0 ↔ Zeile pyX(0))
  const { img } = B.maske, A0 = B.tafel.ansicht, w = img.width, h = img.height, a = (c, r) => img.data[(r * w + c) * 4 + 3];
  let belegt = 0, umriss = 0, gleich = 0, vergleich = 0;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const v = a(c, r); if (v) { belegt++; if (v === 255) umriss++; } }
  const mitte = (1 - B.tafel.uvVon(0, 0, 0).v) * 448 - A0.feld.y; // Mittellinie in Masken-Zeilen (fließend)
  for (let k = 0; k < A0.oben.h / 2 - 1; k++) for (let c = 0; c < w; c++) {
    const ro = Math.floor(mitte - 0.5 - k), ru = Math.floor(mitte - 0.5 + k + 1);
    if (ro < 0 || ru >= h) continue;
    const p1 = a(c, ro) > 0, p2 = a(c, ru) > 0; if (p1 || p2) { vergleich++; if (p1 === p2) gleich++; }
  }
  zeile('Bollwerk: Maske belegt | Umriss-Pixel', '> 20 000 | > 1 000', `${belegt} | ${umriss}`, belegt > 20000 && umriss > 1000);
  zeile('Bollwerk: Draufsicht spiegelgleich zur Mittellinie', '≥ 97 %', (100 * gleich / Math.max(1, vergleich)).toFixed(1) + ' %', gleich / Math.max(1, vergleich) >= 0.97);
}
pruefeBaender('Bollwerk', g, B.tafel);
{
  const t = B.tafel, L = t.ansicht.liste;
  zeile('Bollwerk: bereichAm außen (u 0,002 v 0,5) | Kopfzeile', 'null | null', `${t.bereichAm(0.002, 0.5)} | ${t.bereichAm(0.3, 0.98)}`, t.bereichAm(0.002, 0.5) === null && t.bereichAm(0.3, 0.98) === null);
  zeile('Bollwerk: bereichAm außerhalb 0..1', 'null', `${t.bereichAm(-0.1, 0.5)} ${t.bereichAm(0.5, 1.2)} ${t.bereichAm(NaN, 0.5)}`, t.bereichAm(-0.1, 0.5) === null && t.bereichAm(0.5, 1.2) === null && t.bereichAm(NaN, 0.5) === null);
  const ids = [];
  for (let k = 0; k < 6; k++) ids.push(t.bereichAm((L.x + L.w / 2) / 896, 1 - (L.y + (k + 0.5) * L.h / 6) / 448));
  zeile('Bollwerk: Bereichsliste rechts (6 Zeilen)', 'bug mitte heck antrieb waffenOben waffenUnten', ids.join(' '), ids.join(' ') === 'bug mitte heck antrieb waffenOben waffenUnten');
  const tO = g.flak.tuerme.findIndex((x) => x.lafette.oben !== false), tU = g.flak.tuerme.findIndex((x) => x.lafette.oben === false);
  const pO = uv(t, g.flak.tuerme[tO].lafette.x, 0, g.flak.tuerme[tO].lafette.z), pU = tU >= 0 ? uv(t, 0, g.flak.tuerme[tU].lafette.y, g.flak.tuerme[tU].lafette.z, 'seite') : null;
  const iO = t.bereichAm(pO.u, pO.v), iU = pU ? t.bereichAm(pU.u, pU.v) : 'waffenUnten';
  zeile('Bollwerk: Turm-Punkt oben (Draufsicht) | unten (Seite)', 'waffenOben | waffenUnten', `${iO} | ${iU}`, iO === 'waffenOben' && iU === 'waffenUnten');
  // Seitenansicht: knapp über dem Rumpf mittschiffs (ohne Turm) → Batterie oben, knapp darunter → unten
  const zM = bandMitte(g, 'mitte');
  let ueber = null, unter = null;
  for (let y = 40; y > -40; y -= 0.25) { const p = uv(t, 0, y, zM, 'seite'); const id = t.bereichAm(p.u, p.v); if (id === 'mitte') break; ueber = id; }
  for (let y = -40; y < 40; y += 0.25) { const p = uv(t, 0, y, zM, 'seite'); const id = t.bereichAm(p.u, p.v); if (id === 'mitte') break; unter = id; }
  const S0 = t.ansicht.seite, kO = t.bereichAm((S0.x + S0.w - 30) / 896, 1 - (S0.y + 12) / 448), kU = t.bereichAm((S0.x + S0.w - 30) / 896, 1 - (S0.y + S0.h - 12) / 448);
  zeile('Bollwerk: Klick auf Kürzel BAT-O | BAT-U', 'waffenOben | waffenUnten', `${kO} | ${kU}`, kO === 'waffenOben' && kU === 'waffenUnten');
  zeile('Bollwerk: Seite knapp über | unter dem Rumpf (mittschiffs)', 'waffenOben | waffenUnten', `${ueber} | ${unter}`, ueber === 'waffenOben' && unter === 'waffenUnten');
  // Stichprobe: Rumpfpunkte (Kugelmitten, Lofts) → bereichAm = ordneZu-Band, sofern kein Turm-Fang
  let n = 0, ok = 0;
  for (let z = g.zentrale.rumpf.zMin + 3; z < g.zentrale.rumpf.zMax - 3; z += 3.7) {
    const p = freierPunkt(g, t, z); if (!p) continue;
    const id = t.bereichAm(p.u, p.v); if (!id) continue;
    n++; if (id === g.zentrale.ordneZu(0, 0, z, null).bereich) ok++;
  }
  zeile('Bollwerk: Stichprobe Rumpf → Band wie ordneZu', '≥ 97 % von ≥ 50', `${ok}/${n}`, n >= 50 && ok / n >= 0.97);
}

// =====================================================================================================
// 2) Treffer + Zeichnen
// =====================================================================================================
const z = g.schiff.z; // Schiff im Ursprung, Lage = Einheit → Welt = Lokal
const tuerme = g.flak.tuerme;
const trefferListe = [[0, 12, 110, 15], [10, 0, 95, 30], [-12, 4, 20, 15], [0, -9, -30, 45], [0, 10, -100, 15], [15, 0, -118, 60], [0, 13, -5, 15]];
const lage = (tr) => ({ schiffZ: z, treffer: tr, tuerme, ziele: [], werte: null });
const kiFeld = 'einschlaege' in g.zentrale.zustand;
const attrappe = !kiFeld;
if (attrappe) g.zentrale.zustand.einschlaege = { liste: Array.from({ length: 48 }, () => ({ nr: 0, takt: 0, lx: 0, ly: 0, lz: 0, schaden: 0, bereich: '' })), anzahl: 0 };
for (const [x, y, zz, s] of trefferListe) {
  for (let k = 0; k < 6; k++) g.zentrale.schritt(DT, lage([{ pos: new Vector3(x, y, zz), schaden: s }]));
  if (attrappe) {
    const E = g.zentrale.zustand.einschlaege, e = E.liste[E.anzahl % 48];
    E.anzahl++; Object.assign(e, { nr: E.anzahl, takt: g.zentrale.zustand.takt, lx: x, ly: y, lz: zz, schaden: s, bereich: g.zentrale.ordneZu(x, y, zz, tuerme).bereich });
  }
}
g.zentrale.befehl({ station: 'technik', art: 'trupp', nr: 1, bereich: 'bug' });
g.zentrale.befehl({ station: 'technik', art: 'trupp', nr: 2, bereich: 'waffenOben' });
g.zentrale.befehl({ station: 'technik', art: 'trupp', nr: 3, bereich: 'heck' });
g.zentrale.schritt(DT, lage([]));
const E = g.zentrale.zustand.einschlaege, EL = Array.isArray(E) ? E : E?.liste;
zeile('Einschläge: Quelle | belegte Plätze', 'KI-Feld (sonst Attrappe) | ≥ 7', `${attrappe ? 'Attrappe (Feld fehlt noch)' : 'KI-Feld'} | ${EL ? EL.filter((e) => e.nr).length : '—'}`, !!EL && EL.filter((e) => e.nr).length >= 7, !attrappe);
const truppeBereiche = g.zentrale.zustand.trupps.map((t) => t.bereich ?? '—').join(' ');
zeile('Trupps (Befehl technik.trupp angenommen)', 'bug waffenOben heck', truppeBereiche, truppeBereiche === 'bug waffenOben heck', false);
const zustaende = g.zentrale.zustand.bereiche.map((b) => b.id + ' ' + Math.round(b.zustand * 100)).join(', ');
zeile('Bereiche nach Beschuss (Info)', 'Info', zustaende, true);

function zeichneSicher(tafel, zeit) { try { tafel.zeichne(zeit); return null; } catch (e) { return e; } }
// ---------- R28: Einschlag-Ring der Zentrale ----------
const LISTE_NAME = { bug: 'BUG/SENSOREN', mitte: 'MITTE/REAKTOR', heck: 'HECK/STEUERUNG', antrieb: 'ANTRIEB', waffenOben: 'BATTERIE OBEN', waffenUnten: 'BATTERIE UNTEN' };
const TURM_FARBE = '#e4f2e8', TURM_FARBEN = [TURM_FARBE, '#e0a040', '#ff5a3a', '#5a1a10'], STERN_FARBEN = ['#fff0b0', '#ffa040'];
if (!attrappe) {
  const R = g.zentrale.zustand.einschlaege;
  let lageOk = 0, bereichOk = 0, nrOk = true;
  for (let i = 0; i < R.anzahl; i++) {
    const e = R.liste[i], [x, y, zz] = trefferListe[Math.floor(i / 6)];
    if (Math.abs(e.lx - x) < 1e-9 && Math.abs(e.ly - y) < 1e-9 && Math.abs(e.lz - zz) < 1e-9) lageOk++;
    if (e.bereich === g.zentrale.ordneZu(x, y, zz, tuerme).bereich) bereichOk++;
    if (e.nr !== i + 1) nrOk = false;
  }
  zeile('Ring: anzahl | Lage = Treffer (Schiff im Ursprung) | Bereich = ordneZu | nr fortlaufend', '42 | 42 | 42 | ja', `${R.anzahl} | ${lageOk} | ${bereichOk} | ${nrOk}`, R.anzahl === 42 && lageOk === 42 && bereichOk === 42 && nrOk);
  const s1 = g.zentrale.pruefsumme(), alt = { lz: R.liste[0].lz, n: R.anzahl };
  R.liste[0].lz = 999; R.anzahl = 0;
  const s2 = g.zentrale.pruefsumme();
  R.liste[0].lz = alt.lz; R.anzahl = alt.n;
  zeile('Ring geht nicht in pruefsumme() ein (Ring verändert → Summe gleich)', 'gleich', `${s1 === s2}`, s1 === s2);
}
{
  statistik.minSchrift = Infinity;
  statistik.fuellungen.length = 0; statistik.rechtecke.length = 0; statistik.boegen = 0; statistik.texte.length = 0;
  const f1 = zeichneSicher(B.tafel, 0.1);
  {
    // Turm ≠ Treffer: Treffer = 16-eckiger Stern (15 lineTo) in Glutfarbe, Türme = Rechtecke (Sockel) in Turmfarbe, keine Bögen
    const sterne = statistik.fuellungen.filter((x) => x.ecken === 15 && STERN_FARBEN.includes(x.farbe)).length;
    const sockel = statistik.rechtecke.filter((x) => TURM_FARBEN.includes(x)).length; // Batterie getroffen → bernstein/rot
    const sternInTurmFarbe = statistik.fuellungen.some((x) => x.ecken === 15 && x.farbe === TURM_FARBE);
    const nT = tuerme.length, nOben = tuerme.filter((t) => t.lafette.oben !== false).length;
    zeile('Formen frisch: Sterne (Treffer) | Turm-Sockel (gefüllt) | Bögen (nur Ring des frischesten)', `≥ 42 | ≥ ${nOben + nT} | 1`,
      `${sterne} | ${sockel} | ${statistik.boegen}`, sterne >= 42 && sockel >= nOben + nT && statistik.boegen === 1 && !sternInTurmFarbe);
    const R = g.zentrale.zustand.einschlaege, neu = R.liste[(R.anzahl - 1) % R.liste.length];
    const name = LISTE_NAME[neu.bereich];
    zeile('Frischester Treffer: Bereichsname auf der Tafel', name, statistik.texte.includes(name) ? name : '—', statistik.texte.includes(name), !attrappe);
  }
  const f2 = zeichneSicher(B.tafel, 0.45);
  zeile('Bollwerk: zeichne frisch (zwei Blinkphasen)', 'ohne Fehler', f1 || f2 ? String((f1 || f2).stack).split('\n').slice(0, 2).join(' ') : 'ok', !f1 && !f2);
  for (let k = 0; k < 25 * 60; k++) g.zentrale.schritt(DT, lage([])); // 25 s → Brandflecken, Trupps vor Ort
  statistik.aufrufe = 0; const f3 = zeichneSicher(B.tafel, 30.1); const n1 = statistik.aufrufe;
  statistik.aufrufe = 0; zeichneSicher(B.tafel, 30.1); const n2 = statistik.aufrufe;
  zeile('Bollwerk: zeichne nach 25 s (Brand) | Aufrufe je Bild gleich', 'ohne Fehler | gleich', `${f3 ? f3.message : 'ok'} | ${n1} / ${n2}`, !f3 && n1 === n2);
  const arbeit = g.zentrale.zustand.trupps.map((t) => t.arbeit).join(' ');
  zeile('Trupps nach 25 s (Info)', 'Info', arbeit, true);
  const gespeichert = g.zentrale.zustand.einschlaege;
  g.zentrale.zustand.einschlaege = null;
  const f4 = zeichneSicher(B.tafel, 31);
  g.zentrale.zustand.einschlaege = Array.isArray(gespeichert) ? gespeichert : gespeichert?.liste ?? null; // Format „Liste“
  const f5 = zeichneSicher(B.tafel, 31.2);
  g.zentrale.zustand.einschlaege = gespeichert;
  zeile('Bollwerk: zeichne mit einschlaege null | als reine Liste', 'ohne Fehler', `${f4 ? f4.message : 'ok'} | ${f5 ? f5.message : 'ok'}`, !f4 && !f5);
  // Leistung (JS-Anteil, Stub-Kontext)
  const t0 = performance.now(); for (let k = 0; k < 200; k++) B.tafel.zeichne(32 + k * 0.1); const ms = (performance.now() - t0) / 200;
  zeile('Bollwerk: zeichne() je Bild (JS-Anteil, Attrappe)', '< 2 ms', ms.toFixed(3) + ' ms', ms < 2);
  zeile('Schrift kleinste Größe', '≥ 18 px', statistik.minSchrift + ' px', statistik.minSchrift >= 18);
}
{
  // Echtes Gefecht 120 s (Angreifer, Flak, Zentrale) → zeichnen
  // R46 Prüfer: 60 → 120 s. WARUM: seit R44 treffen die Gatlings ~66 % (trefferPlus 8) — in 60 s kommt kein Jäger mehr
  // durch (0 Rumpftreffer, R42: 10); in 120 s gemessen 12 Treffer.
  const g2 = erstelleGefecht(), T2 = tafelFuer(g2);
  const fb = { modus: 'sperrfeuer', feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
  let fehler = null;
  for (let k = 0; k < 120 * 60; k++) {
    g2.schritt(DT, { hebel: k < 120 ? 1 : 0, gieren: 0 }, fb);
    if (k % 6 === 0) { const e = zeichneSicher(T2.tafel, k * DT); if (e && !fehler) fehler = e; }
  }
  {
    const R = g2.zentrale.zustand.einschlaege, sum = g2.zentrale.zustand.bereiche.reduce((s, b) => s + b.treffer, 0);
    const { zMin, zMax } = g2.zentrale.rumpf; let drin = 0;
    const n = Math.min(R.anzahl, R.liste.length);
    for (let i = 0; i < n; i++) { const e = R.liste[i]; if (e.lz > zMin - 20 && e.lz < zMax + 20 && Math.abs(e.lx) < 45 && Math.abs(e.ly) < 40) drin++; }
    zeile('Gefecht 120 s: Ring anzahl = Treffer der Bereiche | Einschläge am Rumpf (lokal)', `gleich, > 5 | alle ${n}`, `${R.anzahl} / ${sum} | ${drin}/${n}`, R.anzahl === sum && sum > 5 && drin === n);
  }
  zeile('Gefecht 120 s mit zeichne() alle 0,1 s', 'ohne Fehler', fehler ? fehler.message : `ok (Treffer ${g2.zentrale.zustand.bereiche.reduce((s, b) => s + b.treffer, 0)})`, !fehler);
  {
    const R = g2.zentrale.zustand.einschlaege;
    g2.zentrale.zuruecksetzen();
    zeile('zuruecksetzen() leert den Ring', 'anzahl 0, alle nr 0', `${R.anzahl} ${R.liste.every((e) => e.nr === 0 && e.bereich === '')}`, R.anzahl === 0 && R.liste.every((e) => e.nr === 0 && e.bereich === ''));
  }
  // Andere Leinwandgröße → Neuaufbau
  T2.canvas.width = 1024; T2.canvas.height = 512;
  const e = zeichneSicher(T2.tafel, 1);
  zeile('Leinwand 1024×512: Neuaufbau, zeichne', 'ohne Fehler | Maßstab größer', `${e ? e.message : 'ok'} | ${T2.tafel.ansicht.massstab.toFixed(2)} px/m`, !e && T2.tafel.ansicht.feld.w > 600);
}

// =====================================================================================================
// 3) Silberlanze (Form) + Kugel-Notlösung
// =====================================================================================================
{
  const roh = BEISPIEL_SCHIFFE.find((f) => f.name === 'SL-01 Silberlanze');
  const daten = formZuSchiff(normalisiere(roh));
  const gs = erstelleGefecht({ typ: 'form:SL-01-tafel', daten, werte: daten.werte });
  const SL = tafelFuer(gs);
  zeile('Silberlanze: Umriss-Quelle | Aufbau', 'feld | < 300 ms', `${SL.tafel.ansicht.quelle} | ${SL.bauMs.toFixed(0)} ms`, SL.tafel.ansicht.quelle === 'feld' && SL.bauMs < 300);
  pruefeBaender('Silberlanze', gs, SL.tafel);
  for (let k = 0; k < 5; k++) gs.zentrale.schritt(DT, { schiffZ: gs.schiff.z, treffer: [{ pos: new Vector3(0, 5, 150), schaden: 30 }], tuerme: gs.flak.tuerme });
  const e = zeichneSicher(SL.tafel, 0.2);
  zeile('Silberlanze: zeichne nach Treffern', 'ohne Fehler', e ? e.message : 'ok', !e);

  // Notlösung: nur Kugeln (keine teile, kein Höhenfeld) — z. B. künftige Schiffe ohne Form
  const nur = { daten: { name: 'KUGELN', kennung: 'K-1', kugeln: daten.kugeln, tuerme: daten.tuerme }, hoehenfeld: null,
    flak: gs.flak, zentrale: gs.zentrale, schiff: gs.schiff, welt: gs.welt };
  const K = tafelFuer(nur);
  const ek = zeichneSicher(K.tafel, 0.3);
  const pb = freierPunkt(gs, K.tafel, bandMitte(gs, 'bug')), ph = freierPunkt(gs, K.tafel, bandMitte(gs, 'heck'));
  const ib = pb && K.tafel.bereichAm(pb.u, pb.v), ih = ph && K.tafel.bereichAm(ph.u, ph.v);
  zeile('Kugel-Notlösung: Quelle | zeichne | Bug | Heck', 'kugeln | ok | bug | heck', `${K.tafel.ansicht.quelle} | ${ek ? ek.message : 'ok'} | ${ib} | ${ih}`,
    K.tafel.ansicht.quelle === 'kugeln' && !ek && ib === 'bug' && ih === 'heck');
}

// ---------- Ausgabe ----------
const b = [0, 0, 0, 0];
for (const z0 of zeilen) { b[0] = Math.max(b[0], z0.groesse.length); b[1] = Math.max(b[1], z0.ziel.length); b[2] = Math.max(b[2], Math.min(70, z0.wert.length)); }
console.log('Messgröße'.padEnd(b[0]) + ' | ' + 'Ziel'.padEnd(b[1]) + ' | ' + 'Wert'.padEnd(b[2]) + ' | ok');
for (const z0 of zeilen) console.log(z0.groesse.padEnd(b[0]) + ' | ' + z0.ziel.padEnd(b[1]) + ' | ' + z0.wert.padEnd(b[2]) + ' | ' + z0.ok);
console.log(`\ntests/schadensbild.mjs: ${harte ? harte + ' FEHLER' : 'alles ok'} (${((performance.now() - START) / 1000).toFixed(1)} s)`);
process.exit(harte ? 1 : 0);
