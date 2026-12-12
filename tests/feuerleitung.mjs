// ZWECK: Prüfung des Feuerleit-Schirms (R32, Schnittstelle E-R32-1, `node tests/feuerleitung.mjs`) ohne DOM:
//        Attrappen-Leinwand mit 2D-Kontext-Stub (zählt Aufrufe, merkt Schriftgrößen).
//   1) Trefferflächen: Bollwerk UND Silberlanze — Klick auf jede Symbol-Mitte und 8 Randpunkte (0,95 × Trefferradius)
//      trifft genau diesen Turm; Trefferradius ≥ 18 px; Mitten ≥ 2 × Trefferradius auseinander; Symbole im Feld.
//   2) Bedienung: Klick = nur dieser, Strg/Umschalt = dazu/ab, Leere = leeren, Rechtsklick = Automatik (weiseZu(null, [i])),
//      Gruppenknöpfe = richtige Indizes (unabhängig aus den Turmdaten gerechnet), Strg + Gruppe = dazu.
//   3) Kurs oben mit gedrehtem Schiff (Gier + Nick + Roll): voraus = oben, Backbord = links, Steuerbord = rechts, achtern =
//      unten; außerhalb der Sensorreichweite unsichtbar. Klick auf Kontakt → weiseZu(id, Auswahl), Auswahl bleibt; ohne
//      Auswahl → kein Aufruf + Hinweis; Rechtsklick Kontakt → weiseZu(null, Türme dieses Ziels). Maßstabsknopf.
//   4) Farben: ≥ 6, unterscheidbar, kein Rot/Grün/Bernstein/Orange; Zuordnung stabil (Ziel behält Farbe, frei → neu).
//   5) Regeln: Schrift ≥ 18 px, gleiche Aufrufzahl je Bild, zeichne()-Abschnitt ohne new / => / map / Spread,
//      Zeichenzeit je Bild (JS-Anteil) < 2 ms, echtes Gefecht 20 s mit Zeichnen ohne Fehler, neue Leinwandgröße.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { Quaternion, Vector3, Euler } from 'three';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { BEISPIEL_SCHIFFE } from '../src/sim/form/beispiele.js';
import { normalisiere } from '../src/sim/form/form.js';
import { formZuSchiff } from '../src/sim/form/bauteile.js';
import { geschuetzgruppen, gruppeVon } from '../src/bruecke/geschuetzgruppen.js';
// R49: Klick auf einen Turm wählt immer seine ganze Geschützgruppe
const gruppeMenge = (g, i) => { const G = geschuetzgruppen(g.flak.tuerme); return new Set(G[gruppeVon(G, i)].tuerme); };

const START = performance.now(), DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};

// ---------- Attrappe: Leinwand + 2D-Kontext ----------
const statistik = { aufrufe: 0, minSchrift: Infinity };
function kontext(leinwand) {
  let font = '10px sans-serif';
  const c = {
    canvas: leinwand, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, globalCompositeOperation: 'source-over',
    textAlign: 'left', textBaseline: 'alphabetic',
    get font() { return font; }, set font(v) { font = v; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(t) { const px = Number(/(\d+)px/.exec(font)?.[1] ?? 10); return { width: t.length * px * 0.55 }; },
    fillText() { statistik.aufrufe++; const px = Number(/(\d+)px/.exec(font)?.[1] ?? 0); if (leinwand.haupt && px < statistik.minSchrift) statistik.minSchrift = px; },
  };
  for (const n of ['putImageData', 'strokeRect', 'fillRect', 'clearRect', 'drawImage', 'beginPath', 'moveTo', 'lineTo', 'arc', 'fill',
    'stroke', 'setLineDash', 'save', 'restore', 'closePath', 'setTransform', 'translate', 'rotate'])
    c[n] = () => { statistik.aufrufe++; };
  return c;
}
class Leinwand {
  constructor(w = 300, h = 150) { this.width = w; this.height = h; this._c = null; }
  getContext() { return (this._c ??= kontext(this)); }
}
globalThis.OffscreenCanvas = Leinwand;

const { erstelleFeuerleitung, ZIEL_FARBEN, FL } = await import('../src/bruecke/feuerleitung.js');

// ---------- Hilfen ----------
function aufbau(g, w = 768, h = 576) {
  const canvas = new Leinwand(w, h); canvas.haupt = true;
  const wahl = new Set(), rufe = [], meld = [];
  const weiseZu = (id, tuerme) => {
    rufe.push({ id, tuerme: tuerme.slice() });
    const Z = g.zentrale.zustand.waffen.zuweisung; for (const t of tuerme) Z[t] = id ?? -1; // wie waffen.zuweisung
  };
  const t0 = performance.now();
  const fl = erstelleFeuerleitung({ canvas, gefecht: g, zentrale: g.zentrale, wahl, weiseZu, meldung: (t) => meld.push(t) });
  return { canvas, wahl, rufe, meld, fl, bauMs: performance.now() - t0 };
}
const px2uv = (S, x, y) => [x / S.canvas.width, 1 - y / S.canvas.height];
const klickPx = (S, x, y, taste = 0, mods = {}) => S.fl.klick(...px2uv(S, x, y), taste, mods);
const mengeText = (s) => '{' + [...s].sort((a, b) => a - b).join(',') + '}';
const gleicheMenge = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const zeichneSicher = (S, zeit) => { try { S.fl.zeichne(zeit); return null; } catch (e) { return e; } };

/** 1) Trefferflächen eines Schiffs. */
function pruefeTreffer(name, g) {
  const S = aufbau(g), A = S.fl.ansicht, n = g.flak.tuerme.length;
  zeile(name + ': Aufbau | Türme', '< 300 ms | ' + n, `${S.bauMs.toFixed(0)} ms | ${A.tuerme.length} (${A.quelle})`, S.bauMs < 300 && A.tuerme.length === n);
  zeile(name + ': Trefferradius | Mindestabstand', '≥ 18 px | ≥ 2 × Radius', `${A.trefferRadius.toFixed(1)} | ${A.minAbstand.toFixed(1)} px`,
    A.trefferRadius >= 18 && A.minAbstand >= 2 * A.trefferRadius);
  let fehl = 0, drin = 0, abw = 0;
  const L = A.draufsicht;
  A.tuerme.forEach((t, i) => {
    if (t.x - t.r >= L.x && t.x + t.r <= L.x + L.w && t.y - t.r >= L.y && t.y + t.r <= L.y + L.h) drin++;
    abw = Math.max(abw, Math.hypot(t.x - t.ankerX, t.y - t.ankerY));
    const pkt = [[t.x, t.y]];
    for (let k = 0; k < 8; k++) pkt.push([t.x + Math.cos(k * Math.PI / 4) * 0.95 * A.trefferRadius, t.y + Math.sin(k * Math.PI / 4) * 0.95 * A.trefferRadius]);
    for (const [x, y] of pkt) if (S.fl.turmAm(...px2uv(S, x, y)) !== i) fehl++;
    S.wahl.clear(); klickPx(S, t.x, t.y);
    if (!gleicheMenge(S.wahl, gruppeMenge(g, i))) fehl++;
  });
  zeile(name + ': Klick auf jedes Symbol (Mitte + 8 Randpunkte)', '0 Fehltreffer', `${fehl} von ${n * 10}`, fehl === 0);
  zeile(name + ': Symbole im Feld | größte Verschiebung', `${n}/${n} | Info`, `${drin}/${n} | ${abw.toFixed(0)} px`, drin === n);
  return S;
}

// =====================================================================================================
// 1) Trefferflächen
// =====================================================================================================
const g = erstelleGefecht();
const B = pruefeTreffer('Bollwerk', g);
const roh = BEISPIEL_SCHIFFE.find((f) => f.name === 'SL-01 Silberlanze');
const daten = formZuSchiff(normalisiere(roh));
const gs = erstelleGefecht({ typ: 'form:SL-01-feuerleitung', daten, werte: daten.werte });
pruefeTreffer('Silberlanze', gs);

// =====================================================================================================
// 2) Bedienung (Bollwerk)
// =====================================================================================================
{
  const S = B, A = S.fl.ansicht, T = A.tuerme;
  S.wahl.clear(); S.rufe.length = 0;
  // R49: zwei Türme aus verschiedenen Gruppen
  const G = geschuetzgruppen(g.flak.tuerme), i1 = G[0].tuerme[0], i2 = G[1].tuerme[0];
  const g1 = G[0].tuerme, g2 = G[1].tuerme;
  klickPx(S, T[i1].x, T[i1].y);
  klickPx(S, T[i2].x, T[i2].y, 0, { strg: true });
  const a = mengeText(S.wahl);
  klickPx(S, T[i1].x, T[i1].y, 0, { umschalt: true });
  const b = mengeText(S.wahl);
  // freie Stelle in der Draufsicht (weit weg von allen Symbolen)
  let frei = null;
  for (let y = A.draufsicht.y + 10; y < A.draufsicht.y + A.draufsicht.h - 10 && !frei; y += 4)
    for (let x = A.draufsicht.x + 10; x < A.draufsicht.x + A.draufsicht.w - 10; x += 4)
      if (T.every((t) => Math.hypot(t.x - x, t.y - y) > 40)) { frei = [x, y]; break; }
  klickPx(S, frei[0], frei[1]);
  const c = mengeText(S.wahl);
  const sa = mengeText(new Set([...g1, ...g2])), sb = mengeText(new Set(g2));
  zeile('Gruppe | Strg + 2. Gruppe | Umschalt 1. Gruppe | Leere', sa + ' → ' + sb + ' → {}', `${a} → ${b} → ${c}`, a === sa && b === sb && c === '{}');
  klickPx(S, T[4].x, T[4].y, 2);
  const r = S.rufe.at(-1), g4 = [...gruppeMenge(g, 4)].join();
  zeile('Rechtsklick Turm 4 = ganze Gruppe', 'weiseZu(null, [' + g4 + ']), Auswahl unverändert', r ? `(${r.id}, [${r.tuerme}]) ${mengeText(S.wahl)}` : 'kein Aufruf',
    r && r.id === null && r.tuerme.join() === g4 && S.wahl.size === 0);
  // Gruppen — Erwartung unabhängig aus den Turmdaten
  // R49: Sektor-Gruppen — Erwartung unabhängig aus Turmdaten (Bug/Heck an der Mitte der Leichten, Backbord = x ≥ 0)
  const tu = g.flak.tuerme, schwer = (t) => t.typ === 'schwer', L = (t) => t.lafette ?? t;
  const zs = tu.filter((t) => !schwer(t)).map((t) => L(t).z), zm = (Math.min(...zs) + Math.max(...zs)) / 2;
  const menge = (f) => new Set(tu.map((t, i) => (f(t) ? i : -1)).filter((i) => i >= 0));
  const soll = {
    'bug-bb': menge((t) => !schwer(t) && L(t).z >= zm && L(t).x >= 0),
    'bug-stb': menge((t) => !schwer(t) && L(t).z >= zm && L(t).x < 0),
    'heck-bb': menge((t) => !schwer(t) && L(t).z < zm && L(t).x >= 0),
    'heck-stb': menge((t) => !schwer(t) && L(t).z < zm && L(t).x < 0),
    haupt: menge(schwer),
    alle: new Set(tu.map((_, i) => i)),
  };
  zeile('Gruppen (Knöpfe)', 'BUG BB … HAUPTB. + ALLE', A.knoepfe.map((k) => k.text).join(' · '), A.knoepfe.length === Object.values(soll).filter((m) => m.size).length);
  for (const k of A.knoepfe) {
    S.wahl.clear(); S.wahl.add(99);
    klickPx(S, k.x + k.w / 2, k.y + k.h / 2);
    zeile('Gruppe ' + k.id, mengeText(soll[k.id]), mengeText(S.wahl), gleicheMenge(S.wahl, soll[k.id]));
  }
  S.wahl.clear(); S.wahl.add(0);
  const kS = A.knoepfe.find((k) => k.id === 'haupt');
  klickPx(S, kS.x + kS.w / 2, kS.y + kS.h / 2, 0, { strg: true });
  const sollDazu = new Set([0, ...soll.haupt]);
  zeile('Strg + HAUPTBATT. bei Auswahl {0}', mengeText(sollDazu), mengeText(S.wahl), gleicheMenge(S.wahl, sollDazu));
}

// =====================================================================================================
// 3) Kurs oben, Kontakte, Zuweisung
// =====================================================================================================
{
  const S = B, z = g.schiff.z;
  z.pos.set(400, -120, 900);
  z.rot.setFromEuler(new Euler(0.35, 1.1, -0.6, 'YXZ')); // gedreht: Gier 63°, Nick 20°, Roll −34°
  const R = new Quaternion(z.rot.x, z.rot.y, z.rot.z, z.rot.w);
  const setze = (slot, id, lokal, art = 'boot') => {
    const p = new Vector3(...lokal).applyQuaternion(R).add(z.pos), G = g.angreifer.ziele[slot];
    G.id = id; G.aktiv = true; G.art = art; G.panzer = art === 'panzer' ? 1 : 0; G.pos.x = p.x; G.pos.y = p.y; G.pos.z = p.z;
  };
  for (const G of g.angreifer.ziele) G.aktiv = false;
  setze(0, 11, [0, 0, 1500]); setze(1, 12, [1500, 0, 0]); setze(2, 13, [-1500, 0, 0], 'panzer'); setze(3, 14, [0, 0, -1500]);
  setze(4, 15, [0, 0, 3600]); // außerhalb der Sensorreichweite (3400 m)
  setze(5, 16, [600, 300, 900]);
  S.fl.massstab = 3000;
  const Ra = S.fl.ansicht.radar, kk = Ra.r / 3000;
  const lage = (id) => { const p = S.fl.uvVonKontakt(id); return p && { x: p.u * 768, y: (1 - p.v) * 576 }; };
  const v = lage(11), bb = lage(12), sb = lage(13), ach = lage(14), weg = lage(15), schraeg = lage(16);
  const nah = (p, x, y) => p && Math.hypot(p.x - x, p.y - y) < 0.5;
  const fmt = (p) => (p ? `(${(p.x - Ra.cx).toFixed(1)}, ${(p.y - Ra.cy).toFixed(1)})` : 'null');
  zeile('Kurs oben: voraus 1,5 km (Schiff gedreht)', `(0, ${(-1500 * kk).toFixed(1)}) oben`, fmt(v), nah(v, Ra.cx, Ra.cy - 1500 * kk));
  zeile('Kurs oben: Backbord 1,5 km', `(${(-1500 * kk).toFixed(1)}, 0) links`, fmt(bb), nah(bb, Ra.cx - 1500 * kk, Ra.cy));
  zeile('Kurs oben: Steuerbord | achtern', 'rechts | unten', `${fmt(sb)} | ${fmt(ach)}`, nah(sb, Ra.cx + 1500 * kk, Ra.cy) && nah(ach, Ra.cx, Ra.cy + 1500 * kk));
  zeile('Kurs oben: vorn-links-oben (600, 300, 900)', `(${(-600 * kk).toFixed(1)}, ${(-900 * kk).toFixed(1)})`, fmt(schraeg), nah(schraeg, Ra.cx - 600 * kk, Ra.cy - 900 * kk));
  zeile('Kontakt hinter der Sensorgrenze', 'unsichtbar (null)', weg ? 'sichtbar' : 'null', weg === null);

  // Zuweisen
  S.wahl.clear(); S.wahl.add(0); S.wahl.add(2); S.rufe.length = 0; S.meld.length = 0;
  g.zentrale.zustand.waffen.zuweisung.fill(-1);
  klickPx(S, v.x + 5, v.y - 4);
  const r1 = S.rufe.at(-1);
  zeile('Klick Kontakt 11 mit Auswahl {0,2}', 'weiseZu(11, [0,2]), Auswahl bleibt', r1 ? `(${r1.id}, [${r1.tuerme}]) ${mengeText(S.wahl)}` : 'kein Aufruf',
    r1 && r1.id === 11 && r1.tuerme.sort().join() === '0,2' && mengeText(S.wahl) === '{0,2}');
  S.wahl.clear(); const vorher = S.rufe.length;
  klickPx(S, bb.x, bb.y);
  zeile('Klick Kontakt 12 ohne Auswahl', 'kein weiseZu + Hinweis', `${S.rufe.length - vorher} Aufrufe · „${S.meld.at(-1)}“`,
    S.rufe.length === vorher && /erst eine geschützgruppe/i.test(S.meld.at(-1) ?? ''));
  S.wahl.add(7); klickPx(S, sb.x, sb.y); // Turm 7 → 13
  klickPx(S, v.x, v.y, 2);
  const r2 = S.rufe.at(-1);
  zeile('Rechtsklick Kontakt 11', 'weiseZu(null, [0,2])', r2 ? `(${r2.id}, [${r2.tuerme}])` : 'kein Aufruf', r2 && r2.id === null && r2.tuerme.join() === '0,2');
  const Z = g.zentrale.zustand.waffen.zuweisung;
  zeile('Zuweisung danach', 'T0 −1 · T2 −1 · T7 13', `${Z[0]} · ${Z[2]} · ${Z[7]}`, Z[0] === -1 && Z[2] === -1 && Z[7] === 13);
  // Maßstab
  const mk = S.fl.ansicht.massKnopf;
  klickPx(S, mk.x + mk.w / 2, mk.y + mk.h / 2);
  const v2 = lage(11);
  zeile('Maßstabsknopf → 1,5 km: voraus 1,5 km am Rand', `massstab 1500 · (0, ${(-Ra.r).toFixed(1)})`, `${S.fl.massstab} · ${fmt(v2)}`, S.fl.massstab === 1500 && nah(v2, Ra.cx, Ra.cy - Ra.r));
  klickPx(S, mk.x + mk.w / 2, mk.y + mk.h / 2);
  // Zeiger: Hover ohne Fehler, weg = null
  S.fl.zeiger(...px2uv(S, v.x, v.y)); const e1 = zeichneSicher(S, 1); S.fl.zeiger(null, null); const e2 = zeichneSicher(S, 1.1);
  zeile('zeiger(u, v) auf Kontakt / zeiger(null)', 'ohne Fehler', e1?.message ?? e2?.message ?? 'ok', !e1 && !e2);
}

// =====================================================================================================
// 4) Farben
// =====================================================================================================
{
  const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
  const hsl = (h) => {
    const [r, g2, b] = rgb(h), mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2, d = mx - mn;
    if (d < 1e-6) return { h: 0, s: 0, l };
    const s = d / (1 - Math.abs(2 * l - 1));
    let hh = mx === r ? ((g2 - b) / d) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4;
    return { h: (hh * 60 + 360) % 360, s, l };
  };
  const verboten = ZIEL_FARBEN.filter((c) => { const { h, s } = hsl(c); return s > 0.25 && (h < 50 || h > 335 || (h > 75 && h < 165)); });
  let minD = Infinity;
  for (let i = 0; i < ZIEL_FARBEN.length; i++) for (let j = i + 1; j < ZIEL_FARBEN.length; j++) {
    const a = rgb(ZIEL_FARBEN[i]), b = rgb(ZIEL_FARBEN[j]); minD = Math.min(minD, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 255);
  }
  zeile('Zielfarben: Anzahl | kleinster RGB-Abstand', '≥ 6 | ≥ 100', `${ZIEL_FARBEN.length} | ${minD.toFixed(0)}`, ZIEL_FARBEN.length >= 6 && minD >= 100);
  zeile('Zielfarben ohne Rot/Orange/Bernstein/Grün', 'keine', verboten.join(' ') || 'keine', verboten.length === 0);

  const S = B, Z = g.zentrale.zustand.waffen.zuweisung;
  Z.fill(-1);
  Z[0] = 11; Z[1] = 11; Z[2] = 12; S.fl.zeichne(2);
  const a = [S.fl.farbeVon(11), S.fl.farbeVon(12)];
  Z[0] = -1; Z[1] = -1; S.fl.zeichne(2.1);
  const b = [S.fl.farbeVon(11), S.fl.farbeVon(12)];
  Z[5] = 13; Z[6] = 14; S.fl.zeichne(2.2);
  const c = [S.fl.farbeVon(12), S.fl.farbeVon(13), S.fl.farbeVon(14)];
  Z[3] = 11; S.fl.zeichne(2.3);
  const d = [S.fl.farbeVon(12), S.fl.farbeVon(13), S.fl.farbeVon(14), S.fl.farbeVon(11)];
  zeile('Farbplätze: 11,12 → 11 weg → +13,14 → +11', '[0,1] → [−1,1] → [1,0,2] → [1,0,2,3]', `[${a}] → [${b}] → [${c}] → [${d}]`,
    a.join() === '0,1' && b.join() === '-1,1' && c.join() === '1,0,2' && d.join() === '1,0,2,3');
  // mehr Ziele als Farben: kein Fehler, geteilte Farbe
  Z.fill(-1); for (let i = 0; i < 9; i++) Z[i] = 20 + i;
  const e = zeichneSicher(S, 2.4);
  const f9 = Array.from({ length: 9 }, (_, i) => S.fl.farbeVon(20 + i));
  zeile('9 Ziele bei 6 Farben', 'ohne Fehler, jede Farbe ≥ 0', e?.message ?? `[${f9}]`, !e && f9.every((x) => x >= 0));
  Z.fill(-1);
}

// =====================================================================================================
// 5) Regeln: Schrift, Aufrufzahl, Quelltext, Zeit, echtes Gefecht, Größe
// =====================================================================================================
{
  const S = B, Z = g.zentrale.zustand.waffen.zuweisung;
  Z[0] = 11; Z[1] = 11; Z[4] = 14; Z[9] = 16;
  S.wahl.clear(); S.wahl.add(1); S.wahl.add(2);
  g.zentrale.wirkung.tuermeAus.push(3);
  g.flak.tuerme[0].schuesse++;
  statistik.minSchrift = Infinity;
  S.fl.zeichne(5); // Blitz setzt ein
  statistik.aufrufe = 0; S.fl.zeichne(5); const n1 = statistik.aufrufe;
  statistik.aufrufe = 0; S.fl.zeichne(5); const n2 = statistik.aufrufe;
  zeile('Aufrufe je Bild (2 gleiche Bilder)', 'gleich', `${n1} / ${n2}`, n1 === n2 && n1 > 0);
  zeile('kleinste Schrift auf dem Schirm', '≥ 18 px', statistik.minSchrift + ' px', statistik.minSchrift >= 18);
  // Quelltext: zeichne()-Abschnitt ohne Erzeugung (grobe Prüfung)
  const q = readFileSync(new URL('../src/bruecke/feuerleitung.js', import.meta.url), 'utf8');
  const ab = q.slice(q.indexOf('function zeichne('), q.indexOf('// Bedienung'));
  const funde = ['new ', '=>', '.map(', '.filter(', '.forEach(', '[...', '{ x:', 'Array.from'].filter((m) => ab.includes(m));
  zeile('zeichne(): keine Erzeugung im Quelltext', 'keine Funde', funde.join(' ') || 'keine', funde.length === 0 && ab.length > 2000);
  // Zeit (JS-Anteil, Attrappe)
  for (let k = 0; k < 50; k++) S.fl.zeichne(6 + k / 30);
  const t0 = performance.now(), N = 600;
  for (let k = 0; k < N; k++) S.fl.zeichne(8 + k / 30);
  const ms = (performance.now() - t0) / N;
  zeile(`Zeichenzeit je Bild (${g.flak.tuerme.length} Türme, 5 Kontakte)`, '< 2 ms', ms.toFixed(3) + ' ms', ms < 2);
  const h0 = process.memoryUsage().heapUsed;
  for (let k = 0; k < 3000; k++) S.fl.zeichne(30 + k / 30);
  const mb = (process.memoryUsage().heapUsed - h0) / 1048576;
  zeile('Speicherzuwachs über 3000 Bilder (grob, GC)', '< 8 MB', mb.toFixed(2) + ' MB', mb < 8, false);
  g.zentrale.wirkung.tuermeAus.length = 0; Z.fill(-1);

  // echtes Gefecht: 20 s laufen lassen, alle 5 Schritte zeichnen, zwischendurch Zuweisen per Klick
  const ge = erstelleGefecht(), E = aufbau(ge);
  let fehler = null, kontakte = 0, gezeichnet = 0;
  const kA = E.fl.ansicht.knoepfe.find((k) => k.id === 'alle');
  E.fl.klick(...px2uv(E, kA.x + 4, kA.y + 4)); // ALLE
  for (let k = 0; k < 20 * 60 && !fehler; k++) {
    ge.schritt(DT, { hebel: 0.3 }, { feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 });
    if (k % 5) continue;
    try { E.fl.zeichne(k * DT); gezeichnet++; } catch (e) { fehler = e; }
    if (k % 120 === 0) {
      const id = ge.angreifer.ziele.find((t) => t.aktiv)?.id;
      const p = id !== undefined && E.fl.uvVonKontakt(id);
      if (p) { kontakte++; E.fl.klick(p.u, p.v, 0); }
    }
  }
  zeile('Gefecht 20 s, zeichnen alle 5 Schritte + Zuweisen per Klick', 'ohne Fehler', fehler ? fehler.message : `${gezeichnet} Bilder · ${kontakte} Klicks · ${E.rufe.length} weiseZu`, !fehler);

  // neue Leinwandgröße → Aufbau neu, Trefferflächen weiter richtig
  E.canvas.width = 1024; E.canvas.height = 768;
  E.fl.zeichne(1);
  const A2 = E.fl.ansicht;
  let fehl = 0;
  A2.tuerme.forEach((t, i) => { if (E.fl.turmAm(t.x / 1024, 1 - t.y / 768) !== i) fehl++; });
  zeile('Leinwand 1024 × 768: Neuaufbau + Treffer', 'Radius ≥ 18 · 0 Fehl', `${A2.trefferRadius.toFixed(1)} · ${fehl}`, A2.trefferRadius >= 18 && fehl === 0);
}

// ---------- Ausgabe ----------
const b = [0, 0, 0];
for (const z0 of zeilen) { b[0] = Math.max(b[0], z0.groesse.length); b[1] = Math.max(b[1], z0.ziel.length); b[2] = Math.max(b[2], Math.min(70, z0.wert.length)); }
console.log('Messgröße'.padEnd(b[0]) + ' | ' + 'Ziel'.padEnd(b[1]) + ' | ' + 'Wert'.padEnd(b[2]) + ' | ok');
for (const z0 of zeilen) console.log(z0.groesse.padEnd(b[0]) + ' | ' + z0.ziel.padEnd(b[1]) + ' | ' + z0.wert.padEnd(b[2]) + ' | ' + z0.ok);
console.log(`\ntests/feuerleitung.mjs: ${harte ? harte + ' FEHLER' : 'alles ok'} (${((performance.now() - START) / 1000).toFixed(1)} s)`);
process.exit(harte ? 1 : 0);
