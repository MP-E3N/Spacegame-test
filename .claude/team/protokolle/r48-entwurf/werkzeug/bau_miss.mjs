// Messung der TR-30 Woge im Worktree: Flug, Meldungen, Kugeln (Lücke, Deckung), Sicht, Höhen der Bauteile.
const W = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront-wt/schiffbauer/src/';
const { BEISPIEL_SCHIFFE } = await import(W + 'sim/form/beispiele.js');
const { normalisiere, koerperListe } = await import(W + 'sim/form/form.js');
const { formZuSchiff, BAUTEILE } = await import(W + 'sim/form/bauteile.js');
const { punktInForm } = await import(W + 'sim/form/kugeln.js');
const { mitBruecke, KANZEL_GLAS, KANZEL } = await import(W + 'sim/form/bruecke.js');
const roh = BEISPIEL_SCHIFFE.find((f) => f.name === 'TR-30 Woge');
const form = normalisiere(roh), d = formZuSchiff(form), v = d.versatz;
console.log('Masse', Math.round(d.masse), 't · a', (d.schub / d.masse).toFixed(2), '· hp', d.werte.hpMax, '· SP', d.schwerpunkt.map((x) => x.toFixed(2)).join('/'), '· Länge', d.laenge.toFixed(1));
console.log('Meldungen:', d.meldungen.map((m) => `${m.stufe} ${m.code}:${m.bauteil ?? m.koerper ?? ''} ${m.text}`).join('\n  ') || 'keine');
console.log('Türme', d.tuerme.length, '· Düsen', d.duesen.filter((x) => x.art === 'haupt').length, '+', d.duesen.filter((x) => x.art === 'steuer').length, '· bruecke', JSON.stringify(d.bruecke));
// Oberflächenhöhen an den Bauteilen
const liste = koerperListe(form), drin = (p) => punktInForm(null, p, liste);
const kante = (x, z, oben) => { let y = oben ? 40 : -40; const s = oben ? -1 : 1; while (Math.abs(y) <= 40 && !drin([x, y, z])) y += s * 0.5; if (Math.abs(y) > 40) return null;
  let a = y, b = y - s * 0.5; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (drin([x, m, z])) a = m; else b = m; } return a; };
const falsch = [];
for (const b of form.bauteile) { if (b.typ.startsWith('triebwerk')) continue; const o = b.n[1] > 0, y = kante(b.p[0], b.p[2], o);
  if (y === null || Math.abs(y - b.p[1]) > 0.06) falsch.push(`${b.id} ${b.typ} [${b.p}] Fläche ${y?.toFixed(2)}`); }
console.log('Bauteil-Höhen falsch:', falsch.join(' | ') || 'keine');
// Kugeln
const ku = d.kugeln, inK = (p) => ku.some((k) => Math.hypot(p[0] + v[0] - k.x, p[1] + v[1] - k.y, p[2] + v[2] - k.z) <= k.r);
console.log('Kugeln', ku.length, 'rmax', Math.max(...ku.map((k) => k.r)).toFixed(1));
// Lücke Kern ↔ Kapseln: x 40 … 52 (Kern-Rand 32, Kapsel-Innenkante 59), Stege ± 12 m ausgenommen
const stege = [60, -125], lz = []; let ln = 0, lt = 0;
for (let z = -200; z <= 110; z += 2) { if (stege.some((s) => Math.abs(z - s) < 20) || z < -180) continue; for (const x of [44, 46, 48]) for (const y of [-10, -5, 0, 5, 10]) { ln++; if (inK([x, y, z]) || inK([-x, y, z])) { lt++; if (lz.length < 6) lz.push(`${x}/${y}/${z}`); } } }
console.log('Lücke getroffen', lt, 'von', ln, lz.join(' '));
// freie Strecke je x-Spalte bei y 0, z −30 (Gap-Breite frei)
for (const z of [-30, 0, 100, -160]) { const frei = []; for (let x = 30; x <= 62; x += 1) if (!inK([x, 0, z])) frei.push(x); console.log(`z ${z}: frei x`, frei.length ? frei[0] + '…' + frei[frei.length - 1] : '-'); }
// Deckung: Haut der Formkörper (Rasterpunkte innen mit leerem Nachbarn) — grob 2 m
let haut = 0, hd = 0; const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
for (let x = -96; x <= 96; x += 2) for (let y = -20; y <= 30; y += 2) for (let z = -232; z <= 252; z += 2) {
  if (!drin([x, y, z]) || NB.every((q) => drin([x + q[0], y + q[1], z + q[2]]))) continue; haut++; if (inK([x, y, z])) hd++; }
console.log('Deckung Haut', (100 * hd / haut).toFixed(2), '%', haut);
// Überstand über die Oberkante
let ue = 0; for (const k of ku) { const o = kante(k.x - v[0], k.z - v[2], true); if (o !== null) ue = Math.max(ue, k.y - v[1] + k.r - o); }
console.log('Überstand max', ue.toFixed(1));
// Sicht aus dem Kapitänsauge (Anker + 0|2,3|1,9) durch die Glas-Unterkante: erster Deckpunkt der Mittellinie
const A = d.bruecke.pos.map((x, i) => x - v[i]), auge = [A[0], A[1] + KANZEL.auge[1], A[2] + KANZEL.auge[2]];
const gz = A[2] + 9.4, gy = A[1] + KANZEL.glas.unten, winkel = Math.atan2(auge[1] - gy, gz - auge[2]) * 180 / Math.PI;
let nah = null; for (let z = gz + 1; z < 250; z += 1) { const o = kante(0, z, true); if (o === null) continue; const dir = [0, o + 0.3 - auge[1], z - auge[2]], L = Math.hypot(...dir);
  const nw = -Math.atan2(dir[1], dir[2]) * 180 / Math.PI; if (nw > winkel) continue; let frei = true; for (let s = 1; s < L - 1.5; s += 0.5) if (drin([0, auge[1] + dir[1] * s / L, auge[2] + dir[2] * s / L])) { frei = false; break; } if (frei) { nah = z; break; } }
console.log('Glaskante', winkel.toFixed(1), '° · Deck sichtbar ab', nah === null ? '-' : (nah - gz).toFixed(0), 'm vor dem Glas · Deck dort y', nah !== null ? kante(0, nah, true).toFixed(1) : '-', '· Boden', A[1]);
// Rumpf vor dem Glas (bis 3 m davor, y 0,1 … 4,0)
let vor = 0; for (let i = 0; i < 7; i++) for (const t of [0.1, 0.5, 0.9]) for (const yy of [0.1, 2, 4]) for (const dd of [0.2, 1, 2, 3]) {
  const L = yy > 3 ? KANZEL_GLAS.oben : KANZEL_GLAS.unten, a = L[i], b = L[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez), n = [ez / l, -ex / l];
  const p = [A[0] + a[0] + ex * t + n[0] * dd, A[1] + yy, A[2] + a[1] + ez * t + n[1] * dd]; if (drin(p)) vor++; }
let innen = 0; for (let x = -14.5; x <= 14.5; x += 1) for (let z = -10.5; z <= 9; z += 1) for (const yy of [0.2, 2, 4.4]) if (drin([A[0] + x, A[1] + yy, A[2] + z])) innen++;
console.log('Rumpfpunkte vor dem Glas', vor, '· im Kanzelraum', innen);
