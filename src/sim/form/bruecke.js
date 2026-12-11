// ZWECK: Bauteil „Brücke“ (Runde 48, E-R48-3, Nutzer Punkt 5: „Brücke frei auf der Hülle verschiebbar“) — die
//        Kommandokanzel als geschlossenes Modul, das auf einer Oberseiten-Fläche steht. Katalog-Eintrag, Körper der Kanzel
//        (Form-Koordinaten, teil 'kopf') und der Brückenanker aus dem Bauteil.
// LIEFERT: BRUECKE_TEILE = { bruecke } (Katalog wie ANTRIEBE, art 'bruecke') · KANZEL (Maße, Setbauer R48)
//          · KANZEL_GLAS = { unten: [[x, z] …], oben: [[x, z] …] } Glas-Innenkante relativ zum Anker
//          · brueckenEintraege(form) → bauteilListe-Einträge vom Typ bruecke · gueltigeBruecke(form) → Eintrag | null
//          · ankerAus(eintrag) → [x, y, z] Boden-Mitte · brueckenKoerper(eintrag, idStart) → [Körper]
//          · mitBruecke(form) → Form mit angehängten Kanzel-Körpern (gleiche Form, wenn es keine gültige Brücke gibt)
//          · brueckenMeldungen(form) → [{ code, stufe, text, bauteil }]
// REGEL: rein (kein three, kein DOM). Bauteil p = Fußpunkt AUF der Fläche (wie alle Bauteile), n = +Y. Anker (Boden-Mitte
//        der Kanzel, wie das alte Formfeld bruecke.pos) = p + 0,4 m nach oben; die Unterkante des Moduls liegt auf p —
//        WARUM: so steht die Kanzel überall flach auf der Hülle, auf einer Stufe genauso wie auf einem ebenen Deck.
//        Blick = +Z (das Bauteil hat noch keine Gier, siehe Bericht R48). Höchstens EINE Brücke je Schiff: weitere
//        Einträge (auch Spiegelkopien) sind ein Fehler und werden nicht gebaut.
//        Die Körper sind KEINE Formkörper: normalisiere() und die Werkstatt sehen nur das Bauteil. mitBruecke() hängt sie
//        für Grafik (eigene Gruppe modell.turmkopf), Kollisionskugeln und Rumpf-Sperre der Türme an. Masse: Katalog.
import { bauteilListe, normalisiere } from './form.js';

/** Maße der Kanzel um den Anker (Setbauer R48, Raum C „doppelt so groß“): +Z Bug, +X Backbord. */
export const KANZEL = {
  aussen: { x: 15.7, zHinten: -11.7, unten: -0.4, oben: 5.1 },   // Außenkasten (vorn folgt er dem Glas + Haut)
  raum: { x: 15, zHinten: -11, decke: 4.6 },                       // Innenraum (Boden y 0)
  glas: { unten: 0.1, oben: 4.0, neigung: 15, haut: 0.6, facette: 4 }, // Unter-/Oberkante, Neigung nach außen (°), Haut vor dem Glas
  auge: [0, 2.3, 1.9],                                              // Kapitän auf dem Podest, Ringpunkt 0°
  fuss: 0.4,                                                         // Anker über dem Fußpunkt
};

/** Katalog-Eintrag (BAUTEILE). r: halbe Breite / 1,25 — die Werkstatt rastet damit auf x = 0 und spiegelt nicht. */
export const BRUECKE_TEILE = {
  bruecke: { art: 'bruecke', name: 'Brücke (Kanzel)', masse: 260, flaeche: ['oben'], max: 1, r: 12.6 },
};

// ---------- Glaslinie ----------
// Untere Knickpunkte der Glas-Innenseite (Setbauer): 7 Facetten à 4 m, je 10° geknickt, Mitte bei z 9,4
const G0 = [[13.16, 5.34], [9.70, 7.34], [5.94, 8.71], [2, 9.4], [-2, 9.4], [-5.94, 8.71], [-9.70, 7.34], [-13.16, 5.34]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, s) => [a[0] * s, a[1] * s];
const norm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
/** Außen-Normale einer Kante a → b der Glaslinie (Lauf von Backbord nach Steuerbord, außen = vorn). */
const kantenNormale = (a, b) => { const d = norm(sub(b, a)); return [d[1], -d[0]]; };
/** Polylinie um d nach außen versetzen (Gehrung an den Knicken). */
function versetzeLinie(L, d) {
  return L.map((p, i) => {
    const n0 = i > 0 ? kantenNormale(L[i - 1], p) : null, n1 = i < L.length - 1 ? kantenNormale(p, L[i + 1]) : null;
    if (!n0) return add(p, mul(n1, d));
    if (!n1) return add(p, mul(n0, d));
    const m = norm(add(n0, n1)), c = m[0] * n0[0] + m[1] * n0[1];
    return add(p, mul(m, d / c));
  });
}
const T15 = (KANZEL.glas.oben - KANZEL.glas.unten) * Math.tan(KANZEL.glas.neigung * Math.PI / 180); // 1,045 m
/** Glas-Innenkante unten (y 0,1) und oben (y 4,0, 15° nach außen) — Oberkante endet bei ±13,68 | 6,24 (Setbauer). */
export const KANZEL_GLAS = { unten: G0.map((p) => [...p]), oben: versetzeLinie(G0, T15) };

// ---------- Körper ----------
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
/**
 * Spant eines senkrecht stehenden Körpers (dreh −90° um X: Körper-Z → Form-+Y, Körper-Y → Form-−Z) aus einem Umriss in
 * Form-Koordinaten [[x, z] …] (relativ zum Anker) auf der Höhe y. Eigener Umriss p wie in der Werkstatt (−0,5 … 0,5).
 */
function spantAus(umriss, y) {
  const xs = umriss.map((q) => q[0]), vs = umriss.map((q) => -q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const b = x1 - x0, h = v1 - v0, cx = (x0 + x1) / 2, cy = (v0 + v1) / 2;
  return { z: y, b: r3(b), h: r3(h), x: r3(cx), y: r3(cy), rundung: 0, fase: 0,
    p: umriss.map((q, i) => [r3((q[0] - cx) / b), r3((vs[i] - cy) / h)]) };
}
/** Umriss der Hülle: Heck, Seiten, dann die Glaslinie + Haut (von Backbord nach Steuerbord), 12 Punkte. */
function huellUmriss(glasLinie, einzug = 0) {
  const A = KANZEL.aussen, x = A.x - einzug, zh = A.zHinten + einzug, zs = 3.4 - einzug * 0.4;
  const vorn = versetzeLinie(glasLinie, KANZEL.glas.haut - einzug);
  return [[-x, zh], [x, zh], [x, zs], ...vorn, [-x, zs]];
}
let kid = 0;
const KB = (spanten, { op = 'plus', mat = 'rumpf' } = {}, pos) => ({ id: kid++, typ: 'skizze', op, mat, pos, dreh: [270, 0, 0], spiegel: [], teil: 'kopf', spanten });

/**
 * Körper der Kanzel für einen Bauteil-Eintrag (bauteilListe), Form-Koordinaten. Hülle mit geneigter Glasfront und Dachfase,
 * Dachplatte, je Facette eine Glasfläche (Aussparung bis zur Glas-Innenebene, Material glas) und ein dunkler Rahmen
 * 0,25 m tief — dazwischen bleiben 0,3-m-Pfosten stehen (wie der Turmkopf R47).
 */
export function brueckenKoerper(eintrag, idStart = 1000) {
  kid = idStart;
  const pos = ankerAus(eintrag), A = KANZEL.aussen, Gl = KANZEL.glas;
  const unten = huellUmriss(KANZEL_GLAS.unten), oben = huellUmriss(KANZEL_GLAS.oben), dach = huellUmriss(KANZEL_GLAS.oben, 0.8);
  const aus = [
    // Hülle: Brüstung senkrecht bis zur Glas-Unterkante, Glasfront geneigt, Dachfase 0,5 m
    KB([spantAus(unten, A.unten), spantAus(unten, Gl.unten), spantAus(oben, Gl.oben), spantAus(oben, Gl.oben + 0.6), spantAus(dach, A.oben)], {}, pos),
    // Dachplatte (Geräte), hinten
    KB([spantAus([[-9, -10.5], [9, -10.5], [9, 1], [-9, 1]], A.oben - 0.1), spantAus([[-8.6, -10.1], [8.6, -10.1], [8.6, 0.6], [-8.6, 0.6]], A.oben + 0.45)], { mat: 'dunkel' }, pos),
  ];
  // Rahmen: Band von 0,35 m vor dem Glas bis 2,5 m davor, über die Glasenden hinaus verlängert
  const verl = (L, d) => { const a = norm(sub(L[0], L[1])), b = norm(sub(L[L.length - 1], L[L.length - 2])); return [add(L[0], mul(a, d)), ...L.slice(1, -1), add(L[L.length - 1], mul(b, d))]; };
  const band = (L) => { const l = verl(L, 0.3); return [...versetzeLinie(l, 0.35), ...versetzeLinie(l, 2.5).reverse()]; };
  aus.push(KB([spantAus(band(KANZEL_GLAS.unten), Gl.unten - 0.15), spantAus(band(KANZEL_GLAS.oben), Gl.oben + 0.15)], { op: 'minus', mat: 'dunkel' }, pos));
  // Glasflächen je Facette (0,15 m an jedem Ende bleiben Pfosten)
  for (let i = 0; i < G0.length - 1; i++) {
    const q = (L) => { const a = L[i], b = L[i + 1], d = norm(sub(b, a)), n = kantenNormale(a, b), a1 = add(a, mul(d, 0.15)), b1 = sub(b, mul(d, 0.15));
      return [a1, b1, add(b1, mul(n, 2)), add(a1, mul(n, 2))]; };
    aus.push(KB([spantAus(q(KANZEL_GLAS.unten), Gl.unten), spantAus(q(KANZEL_GLAS.oben), Gl.oben)], { op: 'minus', mat: 'glas' }, pos));
  }
  // WARUM normalisiere: Umläufe gegen den Uhrzeigersinn und Zahlen geklemmt wie bei jedem Formkörper (Loft, Innen-Test)
  return normalisiere({ koerper: aus }).koerper;
}

// ---------- Bauteil-Einträge, Anker, Meldungen ----------
export const brueckenEintraege = (form) => bauteilListe(form).filter((e) => e.b.typ === 'bruecke');
const obenAuf = (e) => e.n[0] === 0 && e.n[1] === 1 && e.n[2] === 0;
/** Die eine gültige Brücke (genau ein Eintrag, auf einer Oberseite) oder null. */
export function gueltigeBruecke(form) {
  const l = brueckenEintraege(form);
  return l.length === 1 && obenAuf(l[0]) ? l[0] : null;
}
/** Anker (Boden-Mitte) = Fußpunkt + 0,4 m nach oben. */
export const ankerAus = (e) => [e.p[0], e.p[1] + KANZEL.fuss, e.p[2]];
/** Form mit angehängten Kanzel-Körpern (Form-Objekt unverändert, wenn keine gültige Brücke da ist). */
export function mitBruecke(form) {
  const e = gueltigeBruecke(form);
  if (!e) return form;
  const start = form.koerper.reduce((m, k) => Math.max(m, k.id), 999) + 1;
  return { ...form, koerper: [...form.koerper, ...brueckenKoerper(e, start)] };
}
/** Prüfliste: höchstens eine Brücke, nur auf Oberseiten. */
export function brueckenMeldungen(form) {
  const l = brueckenEintraege(form), m = [];
  if (l.length > 1) for (const e of l.filter((x) => !x.kopie)) m.push({ code: 'bruecke_mehrfach', stufe: 'fehler', text: `Höchstens eine Brücke je Schiff — ${l.length} gesetzt (Spiegelkopie zählt mit)`, bauteil: e.b.id });
  for (const e of l.filter((x) => !x.kopie && !obenAuf(x))) m.push({ code: 'bruecke_flaeche', stufe: 'fehler', text: 'Die Brücke steht nur auf einer Oberseite (Fläche nach oben)', bauteil: e.b.id });
  return m;
}
