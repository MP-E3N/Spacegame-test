// Draufsicht/Seite/Front der echten Form (Körper + Kanzel) als SVG — nur zur Sichtprüfung.
import { writeFileSync } from 'node:fs';
const W = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront-wt/schiffbauer/src/';
const { BEISPIEL_SCHIFFE } = await import(W + 'sim/form/beispiele.js');
const { normalisiere, koerperListe, profilPunkte, wendeK } = await import(W + 'sim/form/form.js');
const { mitBruecke } = await import(W + 'sim/form/bruecke.js');
const { formZuSchiff } = await import(W + 'sim/form/bauteile.js');
const roh = BEISPIEL_SCHIFFE[2], form = mitBruecke(normalisiere(roh)), d = formZuSchiff(roh), v = d.versatz;
const FARBE = { rumpf: '#5b6878', dunkel: '#2f3842', glas: '#49c6e5', warn: '#e0a020', schacht: '#111' };
function huell(pts) { pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const p of pts) { while (lo.length >= 2 && kr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length >= 2 && kr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return [...lo.slice(0, -1), ...up.slice(0, -1)]; }
function ansicht(proj, ord) {
  const polys = [];
  for (const { k, lage } of koerperListe(form)) {
    const ringe = k.spanten.map((s) => profilPunkte(s).map(([x, y]) => wendeK(lage, [x, y, s.z])));
    for (let i = 0; i < ringe.length - 1; i++) polys.push({ k, tiefe: ord([...ringe[i], ...ringe[i + 1]]), pts: huell([...ringe[i], ...ringe[i + 1]].map(proj)) });
  }
  polys.sort((a, b) => a.tiefe - b.tiefe);
  return polys.map(({ k, pts }) => `<polygon points="${pts.map((p) => p.map((q) => q.toFixed(1)).join(',')).join(' ')}" fill="${k.op === 'minus' ? FARBE[k.mat] ?? '#111' : FARBE[k.mat]}" stroke="${k.op === 'minus' ? 'none' : '#8fa0b2'}" stroke-width="0.4" opacity="${k.op === 'minus' ? 0.9 : 1}"/>`).join('');
}
const S = 2.2;
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1000"><rect width="1200" height="1000" fill="#0c1016"/>`;
// Draufsicht: Bug rechts
s += ansicht(([x, y, z]) => [80 + (z + 235) * S * 0.98, 230 - x * S], (P) => Math.max(...P.map((p) => p[1])));
for (const t of d.tuerme) s += `<circle cx="${(80 + (t.z - v[2] + 235) * S * 0.98).toFixed(1)}" cy="${(230 - (t.x - v[0]) * S).toFixed(1)}" r="${t.oben ? 3 : 2}" fill="${t.oben ? '#f5c542' : 'none'}" stroke="#f5c542"/>`;
// Seite: von Steuerbord, Bug rechts
s += ansicht(([x, y, z]) => [80 + (z + 235) * S * 0.98, 590 - y * S], (P) => -Math.max(...P.map((p) => p[0])));
// Front (von vorn) und Heck (von hinten)
s += ansicht(([x, y, z]) => [300 - x * S, 850 - y * S], (P) => Math.max(...P.map((p) => p[2])) * -1);
s += ansicht(([x, y, z]) => [800 + x * S, 850 - y * S], (P) => Math.min(...P.map((p) => p[2])));
s += '</svg>';
writeFileSync(process.argv[2], s);
console.log('ok');
