// Messung der Entwürfe: Masse, Beschleunigung, Schwerpunkt, Kugeln, Turmplätze, Sicht aus der Kanzel.
const base = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront/src/sim/form/';
const { normalisiere, koerperListe } = await import(base + 'form.js');
const { flugwerte } = await import(base + 'flug.js');
const { BAUTEILE, pruefeSchiff } = await import(base + 'bauteile.js');
const { formKugeln, punktInForm } = await import(base + 'kugeln.js');
const V = await import('./varianten.mjs');
import { writeFileSync } from 'node:fs';

const OBEN = V.OBEN, UNTEN = V.UNTEN, HECK = V.HECK;

export function baue(v) {
  const roh = { name: v.name, version: 1, art: 'rumpf', koerper: v.koerper, andock: [], bauteile: [] };
  const liste = koerperListe(normalisiere(roh));
  const innen = (p) => punktInForm(roh, p, liste);
  const oberkante = (x, z, von = 45, bis = -40) => { // erste Oberfläche von oben
    let y = von; while (y > bis && !innen([x, y, z])) y -= 1;
    if (y <= bis) return null;
    let a = y, b = y + 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (innen([x, m, z])) a = m; else b = m; }
    return a;
  };
  const unterkante = (x, z) => { let y = -45; while (y < 45 && !innen([x, y, z])) y += 1; if (y >= 45) return null;
    let a = y, b = y - 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (innen([x, m, z])) a = m; else b = m; } return a; };
  // Türme auf die Fläche setzen
  const bauteile = [], turmInfo = [];
  for (const [typ, x, z, w] of v.tuerme) {
    const oben = w[0] === 'o', ein = w[1] === '1';
    const y = oben ? oberkante(x, z) : unterkante(x, z);
    const yr = oben ? [oberkante(x + 3, z), oberkante(x - 3, z), oberkante(x, z + 3), oberkante(x, z - 3)] : [unterkante(x + 3, z), unterkante(x - 3, z), unterkante(x, z + 3), unterkante(x, z - 3)];
    const neig = Math.max(...yr.map((q) => Math.abs((q ?? y) - y))) / 3;
    bauteile.push(V.T(typ, [x, Math.round(y * 100) / 100, z], oben ? OBEN : UNTEN, ein || x === 0 ? [] : ['x']));
    turmInfo.push({ typ, x, z, oben, y, neig: Math.atan(neig) * 180 / Math.PI, anzahl: ein || x === 0 ? 1 : 2 });
  }
  for (const [x, z, w] of v.steuer) {
    const oben = w === 'o'; const y = oben ? oberkante(x, z) : unterkante(x, z);
    bauteile.push(V.T('steuer', [x, Math.round(y * 100) / 100, z], oben ? OBEN : UNTEN, ['x']));
  }
  // Schwerpunkt ohne Haupttriebwerke → Reihen symmetrisch darum
  const ohne = { ...roh, bauteile };
  const f0 = flugwerte(ohne, BAUTEILE), spY = f0.schwerpunkt[1];
  const reihen = v.wtReihen === 2 ? [spY + 5.5, spY - 5.5] : [spY + 11, spY, spY - 11];
  const wt = [];
  for (const y of reihen) for (const x of v.wtX) wt.push(V.T('triebwerk_l', [x, Math.round(y * 100) / 100, v.zHeck], HECK, x ? ['x'] : []));
  const form = { ...roh, bauteile: [...bauteile, ...wt], bruecke: { pos: [0, v.yK, v.zG - 11], blick: [0, 0, 1] } };
  return { form, liste, innen, oberkante, unterkante, turmInfo, spY, reihen };
}

export function analysiere(v) {
  const b = baue(v), { form, innen, oberkante } = b;
  const fw = flugwerte(form, BAUTEILE);
  const ps = pruefeSchiff(form);
  const ku = formKugeln(form);
  // Kugel-Überstand über der Oberkante (Mitte der Kugel)
  let ueber = 0, rmax = 0;
  for (const k of ku) { rmax = Math.max(rmax, k.r); const o = oberkante(k.x, k.z); if (o !== null) ueber = Math.max(ueber, k.y + k.r - o); }
  // Sicht: Auge Kapitän (5 m hinter Glasmitte, 2,3 m über Boden), Glasbogen Sehne 26 m, Stich 4,5 m, Glas 0,1 … 4,5 m
  const auge = [0, v.yK + 2.3, v.zG - 5], R = (13 * 13 + 4.5 * 4.5) / 9, zc = v.zG - R;
  const durchGlas = (d) => { // Strahl auge + t·d trifft den Glasbogen? (Kreis in xz um [0, zc])
    const ox = auge[0], oz = auge[2] - zc, a = d[0] ** 2 + d[2] ** 2, bb = 2 * (ox * d[0] + oz * d[2]), c = ox * ox + oz * oz - R * R;
    const disc = bb * bb - 4 * a * c; if (disc < 0) return false;
    const t = (-bb + Math.sqrt(disc)) / (2 * a); if (t <= 0) return false;
    const x = ox + t * d[0], y = auge[1] + t * d[1];
    return Math.abs(x) <= 13 && y >= v.yK + 0.1 && y <= v.yK + 4.5;
  };
  const frei = (p) => { // Weg Auge → p (bis 2 m davor) frei?
    const d = p.map((q, i) => q - auge[i]), L = Math.hypot(...d), n = d.map((q) => q / L);
    if (!durchGlas(n)) return false;
    for (let s = 6; s < L - 2; s += 1.5) if (innen(auge.map((q, i) => q + n[i] * s))) return false;
    return true;
  };
  const zellen = []; let gesamt = 0, sicht = 0;
  for (let z = -225; z <= 245; z += 10) for (let x = -105; x <= 105; x += 10) {
    const o = oberkante(x, z); if (o === null) continue;
    gesamt++; const ok = z > v.zG - 6 && frei([x, o + 0.3, z]); if (ok) sicht++;
    zellen.push({ x, z, o, ok });
  }
  // Mittellinie: erstes sichtbares Deck vor der Glasfront
  let nah = null; for (let z = v.zG + 1; z < 250; z += 1) { const o = oberkante(0, z); if (o !== null && frei([0, o + 0.3, z])) { nah = z; break; } }
  // Deckhöhe direkt vor dem Glas
  const deckVorn = oberkante(0, v.zG + 8), deckSeite = oberkante(20, v.zG + 8);
  const vorne = zellen.filter((c) => c.z > v.zG), vorneSicht = vorne.filter((c) => c.ok).length;
  return { b, fw, ps, ku, ueber, rmax, zellen, gesamt, sicht, nah, deckVorn, deckSeite, auge, vorne: vorne.length, vorneSicht };
}

if (process.argv[1].endsWith('analyse.mjs')) {
  const aus = {};
  for (const f of [V.varianteA, V.varianteB, V.varianteC]) {
    const v = f(), a = analysiere(v);
    const tuerme = a.b.turmInfo.reduce((s, t) => s + t.anzahl, 0);
    const wt = a.b.reihen.length * (a.b.form.bauteile.filter((x) => x.typ === 'triebwerk_l').length / a.b.reihen.length) ;
    console.log('\n===', v.name);
    console.log('Masse', Math.round(a.fw.masse), 't · Schub', a.fw.schub, 'kN · a', (a.fw.schub / a.fw.masse).toFixed(2), 'm/s² · SP', a.fw.schwerpunkt.map((q) => q.toFixed(1)).join('/'));
    console.log('Türme', tuerme, '· Triebwerks-Einträge', wt, '· Reihen y', a.b.reihen.map((q) => q.toFixed(1)));
    console.log('Meldungen', a.ps.meldungen.map((m) => m.code + ': ' + m.text).join('\n  '));
    console.log('Kugeln', a.ku.length, 'r max', a.rmax.toFixed(1), 'Überstand über Oberkante max', a.ueber.toFixed(1));
    console.log('Sicht: Deck vor der Glasfront', a.vorneSicht, '/', a.vorne, 'Zellen (10 m) · ganzes Oberdeck', a.sicht, '/', a.gesamt, '· Mittellinie sichtbar ab z', a.nah, '(', a.nah - v.zG, 'm vor Glas) · Deck vor Glas y', a.deckVorn?.toFixed(1), 'Boden', v.yK);
    console.log('Turm-Neigungen > 6°:', a.b.turmInfo.filter((t) => t.neig > 6).map((t) => `${t.typ}@${t.x},${t.z} ${t.neig.toFixed(1)}°`).join(', ') || 'keine');
    aus[v.kurz] = { masse: a.fw.masse, schub: a.fw.schub, sp: a.fw.schwerpunkt, kugeln: a.ku.length, rmax: a.rmax, ueber: a.ueber, sicht: [a.vorneSicht, a.vorne, a.sicht, a.gesamt], nah: a.nah };
  }
  writeFileSync(new URL('./mess.json', import.meta.url), JSON.stringify(aus, null, 1));
}
