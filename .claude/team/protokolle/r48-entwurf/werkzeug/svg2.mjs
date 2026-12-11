// Skizzen der TR-30-Entwürfe (R48) aus den groben Formdaten: Draufsicht, Seite, Blick aus der Kanzel, Vergleich.
const base = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront/src/sim/form/';
const { normalisiere, koerperListe, profilPunkte, wendeK } = await import(base + 'form.js');
const { BEISPIEL_SCHIFFE } = await import(base + 'beispiele.js');
const V = await import('./varianten.mjs');
const V2 = await import('./varianten2.mjs');
const AN1 = await import('./analyse.mjs');
const AN2 = await import('./analyse2.mjs');
const NEU = (v) => v.zA !== undefined;
const ZGL = (v) => (NEU(v) ? v.zA + 9.4 : v.zG);
import { writeFileSync, mkdirSync } from 'node:fs';

const ZIEL = new URL('../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
mkdirSync(ZIEL, { recursive: true });

// ---------- Farben ----------
const C = {
  bg: '#0d1117', panel: '#141a22', rahmen: '#2a3442', text: '#d6dde6', dim: '#8593a3', fein: '#3a4656',
  rumpf: '#2b343f', rumpfL: '#9fb0c2', woge: '#3a4655', wogeL: '#d4dee9', kiel: '#232b35',
  loch: '#07090c', warn: '#e0a63a', kanzel: '#43d4ff', glas: '#7fe7ff', sicht: '#43d4ff',
  schwer: '#f0b24a', flak: '#e8edf2', pdc: '#86b4d8', zerleger: '#c79cf0', schrot: '#e6d46a', duese: '#ff8a3d', steuer: '#9aa7b4',
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const de = (v, n = 0) => v.toFixed(n).replace('.', ',');

// ---------- Geometrie ----------
function konvex(pts) { // Andrew monotone chain
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const u = [], l = [];
  for (const q of p) { while (l.length >= 2 && kreuz(l[l.length - 2], l[l.length - 1], q) <= 0) l.pop(); l.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (u.length >= 2 && kreuz(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); }
  return l.slice(0, -1).concat(u.slice(0, -1));
}
const poly = (pts) => pts.map((q) => `${f1(q[0])},${f1(q[1])}`).join(' ');
/** Ringe (Form-Koordinaten) eines Körpers je Spant; optional unterteilt (schritt m). */
function ringe(k, lage, schritt = 0) {
  const sp = k.spanten, aus = [];
  for (let i = 0; i < sp.length; i++) {
    const A = profilPunkte(sp[i]);
    aus.push({ z: sp[i].z, pts: A.map(([x, y]) => wendeK(lage, [x, y, sp[i].z])) });
    if (schritt && i < sp.length - 1) {
      const B = profilPunkte(sp[i + 1]), n = Math.floor((sp[i + 1].z - sp[i].z) / schritt);
      for (let s = 1; s < n; s++) { const t = s / n, z = sp[i].z + (sp[i + 1].z - sp[i].z) * t;
        aus.push({ z, pts: A.map((a, j) => wendeK(lage, [a[0] + (B[j][0] - a[0]) * t, a[1] + (B[j][1] - a[1]) * t, z])) }); }
    }
  }
  return aus;
}
/** Projektion eines Körpers: Polygone (je Abschnitt konvexe Hülle). proj: [x,y,z] → [sx,sy] | null */
function koerperPolys(k, lage, proj, schritt = 0) {
  const r = ringe(k, lage, schritt), aus = [];
  for (let i = 0; i < r.length - 1; i++) {
    const q = [...r[i].pts, ...r[i + 1].pts].map(proj);
    if (q.some((x) => !x)) continue;
    const h = konvex(q); h.z = (r[i].pts[0][2] + r[i + 1].pts[0][2]) / 2; h.ringe = [r[i].pts, r[i + 1].pts];
    aus.push(h);
  }
  return aus;
}
/** Querschnitt bei z: Ringe aller Körper (Form-Koordinaten), die z enthalten. */
function schnittRinge(form, z) {
  const aus = [];
  for (const { k, lage } of koerperListe(normalisiere(form))) {
    const sp = k.spanten; if (z < sp[0].z || z > sp[sp.length - 1].z) continue;
    let i = 0; while (i < sp.length - 2 && z > sp[i + 1].z) i++;
    const t = (z - sp[i].z) / ((sp[i + 1].z - sp[i].z) || 1), A = profilPunkte(sp[i]), B = profilPunkte(sp[i + 1]);
    aus.push({ k, pts: A.map((a, j) => wendeK(lage, [a[0] + (B[j][0] - a[0]) * t, a[1] + (B[j][1] - a[1]) * t, z])) });
  }
  return aus;
}
const rolleVon = (v) => new Map(v.koerper.map((k) => [k.id, k.rolle ?? 'rumpf']));

// ---------- Bausteine der Zeichnung ----------
function turmSymbol(typ, sx, sy, oben, s = 1, dreh = 0) {
  const r = { schwer: 5.2, flak: 3.6, pdc: 2.8, zerleger: 4.2, schrot: 3.4 }[typ] * s, c = C[typ];
  const rohr = { schwer: 9, flak: 6, pdc: 4.5, zerleger: 8, schrot: 5 }[typ] * s;
  const dx = Math.cos(dreh) * rohr, dy = Math.sin(dreh) * rohr;
  if (oben) return `<g><line x1="${f1(sx)}" y1="${f1(sy)}" x2="${f1(sx + dx)}" y2="${f1(sy + dy)}" stroke="${c}" stroke-width="${f1(1.6 * s)}"/>`
    + `<circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(r)}" fill="${c}" stroke="#0d1117" stroke-width="0.8"/></g>`;
  return `<circle cx="${f1(sx)}" cy="${f1(sy)}" r="${f1(r)}" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="2 1.5"/>`;
}
const text = (x, y, s, { g = 12, c = C.text, a = 'start', w = 400, it = false } = {}) =>
  `<text x="${f1(x)}" y="${f1(y)}" font-size="${g}" fill="${c}" text-anchor="${a}" font-weight="${w}"${it ? ' font-style="italic"' : ''}>${esc(s)}</text>`;

/** Rumpf-Schicht einer Ansicht: Plus-Körper als Flächen, Minus-Körper (Graben, Hangars) als dunkle Flächen/Strichlinien. */
function rumpfSchicht(v, form, proj, ansicht, { umriss = true, schritt = 0 } = {}) {
  const rolle = rolleVon(v), liste = koerperListe(normalisiere(form));
  const stil = (r) => r === 'woge' ? [C.woge, C.wogeL] : r === 'kiel' ? [C.kiel, C.rumpfL] : r === 'steg' || r === 'klammer' ? ['#1c232b', '#7f8fa1']
    : r === 'kanzelmodul' ? ['#16485a', C.kanzel] : [C.rumpf, C.rumpfL];
  let aus = '';
  const plus = liste.filter((x) => x.k.op === 'plus');
  // Reihenfolge: Seite → Kiel/Rumpf/Woge; oben → Kiel, Rumpf, Woge
  const ord = { kiel: 0, steg: 0.5, rumpf: 1, kern: 1, hals: 1, kopf: 1, gondel: 1, segment: 1, heck: 1, klammer: 1.5, woge: 2, kanzelmodul: 3 };
  plus.sort((a, b) => (ord[rolle.get(a.k.id)] ?? 1) - (ord[rolle.get(b.k.id)] ?? 1));
  for (const { k, lage } of plus) {
    const r = rolle.get(k.id), [f, l] = stil(r);
    const ps = koerperPolys(k, lage, proj, schritt);
    // erst Kontur (dicker Strich unter der Füllung = Umriss), dann Füllung
    if (umriss) aus += `<g fill="none" stroke="${l}" stroke-width="2.2" stroke-linejoin="round">${ps.map((p) => `<polygon points="${poly(p)}"/>`).join('')}</g>`;
    aus += `<g fill="${f}" stroke="${f}" stroke-width="0.8" stroke-linejoin="round">${ps.map((p) => `<polygon points="${poly(p)}"/>`).join('')}</g>`;
  }
  // Minus-Körper
  for (const { k, lage } of liste.filter((x) => x.k.op === 'minus')) {
    const r = rolle.get(k.id); if (r === 'kanzel') continue;
    const ps = koerperPolys(k, lage, proj);
    const offen = (ansicht === 'oben' && (r === 'graben' || r === 'bahn')) || (ansicht === 'seite' && r === 'hangar' && v.kurz === 'A');
    if (offen) aus += `<g fill="${r === 'bahn' ? '#1a2029' : C.loch}" stroke="${C.warn}" stroke-width="1" stroke-dasharray="${r === 'bahn' ? '5 3' : '0'}">${ps.map((p) => `<polygon points="${poly(p)}"/>`).join('')}</g>`;
    else aus += `<g fill="none" stroke="${C.warn}" stroke-width="1" stroke-dasharray="4 3" opacity="0.75">${ps.map((p) => `<polygon points="${poly(p)}"/>`).join('')}</g>`;
  }
  return aus;
}

function kanzelOben(v, P) { // Draufsicht: Kanzelkasten + Glasbogen
  if (NEU(v)) { const g = V2.GLAS.map(([x, z]) => P([x, 0, v.zA + z + 0.6]));
    const an = P([0, 0, v.zA]);
    return `<polyline points="${poly(g)}" fill="none" stroke="${C.glas}" stroke-width="3"/><circle cx="${f1(an[0])}" cy="${f1(an[1])}" r="2.4" fill="#fff"/>`; }
  const z0 = v.zG - 26, z1 = v.zG; const a = P([17, 0, z1]), b = P([-17, 0, z0]);
  let s = `<rect x="${f1(Math.min(a[0], b[0]))}" y="${f1(Math.min(a[1], b[1]))}" width="${f1(Math.abs(a[0] - b[0]))}" height="${f1(Math.abs(a[1] - b[1]))}" fill="${C.kanzel}" fill-opacity="0.28" stroke="${C.kanzel}" stroke-width="1.4"/>`;
  const R = (169 + 20.25) / 9, zc = v.zG - R, bogen = [];
  for (let x = -13; x <= 13.01; x += 1) bogen.push(P([x, 0, zc + Math.sqrt(R * R - x * x)]));
  s += `<polyline points="${poly(bogen)}" fill="none" stroke="${C.glas}" stroke-width="3"/>`;
  const an = P([0, 0, v.zG - 11]); s += `<circle cx="${f1(an[0])}" cy="${f1(an[1])}" r="2.4" fill="#fff"/>`;
  return s;
}
function kanzelSeite(v, P) {
  if (NEU(v)) { const g0 = P([0, v.yK + 0.1, v.zA + 10]), g1 = P([0, v.yK + 4.0, v.zA + 11.05]);
    return `<line x1="${f1(g0[0])}" y1="${f1(g0[1])}" x2="${f1(g1[0])}" y2="${f1(g1[1])}" stroke="${C.glas}" stroke-width="3.2"/>`; }
  const a = P([0, v.yK + 6, v.zG]), b = P([0, v.yK - 1, v.zG - 26]);
  let s = `<rect x="${f1(Math.min(a[0], b[0]))}" y="${f1(Math.min(a[1], b[1]))}" width="${f1(Math.abs(a[0] - b[0]))}" height="${f1(Math.abs(a[1] - b[1]))}" fill="${C.kanzel}" fill-opacity="0.35" stroke="${C.kanzel}" stroke-width="1.4"/>`;
  const g0 = P([0, v.yK + 0.1, v.zG]), g1 = P([0, v.yK + 4.5, v.zG + 1.2]);
  s += `<line x1="${f1(g0[0])}" y1="${f1(g0[1])}" x2="${f1(g1[0])}" y2="${f1(g1[1])}" stroke="${C.glas}" stroke-width="3.2"/>`;
  return s;
}

// ---------- Blick aus der Kanzel (Winkelprojektion: Azimut → x, Elevation → y) ----------
function kanzelBlick(v, form, a, X, Y, W, H) {
  const auge = a.auge, AZ = 78, EL0 = -36, EL1 = 20, sx = W / (2 * AZ), sy = H / (EL1 - EL0);
  const P = ([x, y, z], min = 1.5) => { const dx = x - auge[0], dy = y - auge[1], dz = z - auge[2]; if (dz < min) return null;
    const az = Math.atan2(-dx, dz) * 180 / Math.PI, el = Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
    return [X + W / 2 + az * sx, Y + (EL1 - el) * sy]; };
  let s = `<defs><clipPath id="kb${v.kurz}"><rect x="${X}" y="${Y}" width="${W}" height="${H}"/></clipPath></defs>`;
  s += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="#05070a"/>`;
  s += `<g clip-path="url(#kb${v.kurz})">`;
  // Sterne (fest, deterministisch)
  let h = 7; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) s += `<circle cx="${f1(X + rnd() * W)}" cy="${f1(Y + rnd() * H)}" r="${f1(0.4 + rnd() * 0.8)}" fill="#c9d6e6" opacity="${f1(0.3 + rnd() * 0.5)}"/>`;
  // Rumpf vor dem Auge (Abschnitte alle 3 m, konvexe Hülle in Winkelkoordinaten)
  const rolle = rolleVon(v), liste = koerperListe(normalisiere(form));
  const alle = [];
  for (const { k, lage } of liste.filter((x) => x.k.op === 'plus' && !['woge', 'kiel', 'kanzelmodul'].includes(rolle.get(x.k.id) ?? 'rumpf'))) { // WARUM nur Rumpf: Kiel liegt unter dem Deck, Woge/Schale hinter dem Auge — Maler-Reihenfolge würde sie sonst überdecken
    const r = rolle.get(k.id);
    for (const p of koerperPolys(k, lage, P, 3)) { p.rolle = r; alle.push(p); }
  }
  // fern → nah, nah heller (Tiefe)
  const mix = (a1, b1, t) => '#' + [0, 2, 4].map((i) => Math.round(parseInt(a1.slice(1 + i, 3 + i), 16) * (1 - t) + parseInt(b1.slice(1 + i, 3 + i), 16) * t).toString(16).padStart(2, '0')).join('');
  alle.sort((p, q) => Math.abs(q.z - auge[2]) - Math.abs(p.z - auge[2]));
  for (const p of alle) {
    const t = Math.max(0, Math.min(1, 1 - Math.abs(p.z - auge[2]) / 280));
    const f = p.rolle === 'kiel' ? '#2a323c' : mix('#343e4a', '#6a7888', t);
    s += `<polygon points="${poly(p)}" fill="${f}" stroke="${f}" stroke-width="0.7"/>`;
  }
  // Schulterlinien: je Ring der Punkt, der am weitesten schräg nach oben-außen liegt (Übergang Deck → runde Flanke)
  const { oberkante } = a.b;
  for (const { k, lage } of liste.filter((x) => x.k.op === 'plus' && ['rumpf', 'kern', 'segment', 'gondel', 'kopf', 'heck'].includes(rolle.get(x.k.id)))) {
    for (const [sgn, w] of [[1, 0.6], [-1, 0.6], [1, 0.25], [-1, 0.25]]) {
      const lin = [];
      for (const r of ringe(k, lage, 3)) { if (r.z < auge[2] + 2) continue;
        let best = null, bw = -Infinity; for (const q of r.pts) { const val = sgn * q[0] * w + q[1]; if (val > bw) { bw = val; best = q; } }
        const p = P(best); if (p) lin.push(p); }
      if (lin.length > 1) s += `<polyline points="${poly(lin)}" fill="none" stroke="#dbe4ee" stroke-width="${w > 0.5 ? 1.5 : 0.9}" opacity="${w > 0.5 ? 0.9 : 0.55}"/>`;
    }
  }
  // Mittellinie und Querlinien alle 50 m auf dem Deck (Maßstab)
  for (let z = Math.ceil((ZGL(v) + 10) / 50) * 50; z < 250; z += 50) {
    const q = []; for (let x = -100; x <= 100; x += 4) { const o = oberkante(x, z); if (o !== null) { const p = P([x, o + 0.1, z]); if (p) q.push(p); } }
    if (q.length > 1) { s += `<polyline points="${poly(q)}" fill="none" stroke="#7d8b9b" stroke-width="0.7" stroke-dasharray="3 3"/>`;
      const m = q[Math.floor(q.length / 2)]; s += text(m[0] + 4, m[1] - 3, `${Math.round(z - ZGL(v))} m`, { g: 9, c: C.dim }); }
  }
  // Graben/Bahnen/Schächte (Öffnungen oben)
  for (const { k, lage } of liste.filter((x) => x.k.op === 'minus')) {
    const r = rolle.get(k.id); if (!['graben', 'bahn', 'hangar'].includes(r)) continue;
    if (r === 'hangar' && !['B', 'A1'].includes(v.kurz)) continue;
    let ps = koerperPolys(k, lage, P, 3);
    if (r === 'hangar') { // nur das Maul: Abschnitt, in dem die Vorderkante den Schacht schneidet
      const xm = Math.abs(k.spanten[0].x ?? 0); let zm = 250; while (zm > 0 && oberkante(xm, zm) === null) zm -= 1;
      ps = ps.filter((p) => p.z > zm - 14);
    }
    s += `<g fill="${r === 'bahn' ? '#262e38' : '#0a0d11'}" stroke="${r === 'bahn' ? C.warn : '#0a0d11'}" stroke-width="0.5">${ps.map((p) => `<polygon points="${poly(p)}"/>`).join('')}</g>`;
  }
  // Türme oben
  for (const t of a.b.turmInfo) {
    if (!t.oben) continue;
    for (const sgn of t.anzahl === 2 ? [1, -1] : [1]) {
      const p = P([sgn * t.x, t.y + 2, t.z]); if (!p) continue;
      const d = Math.hypot(sgn * t.x - auge[0], t.y - auge[1], t.z - auge[2]);
      s += turmSymbol(t.typ, p[0], p[1], true, Math.max(0.35, Math.min(1.4, 90 / d)), -Math.PI / 2);
    }
  }
  // Beschriftungen im Blick
  const BL = { A: [[0, 120, 'Startgraben'], [30, 150, 'Hauptbatterie'], [-48, 70, 'Flak']], B: [[40, 175, 'Startschacht'], [-30, 110, 'Hauptbatterie'], [-80, 20, 'Rand der Schwinge']],
    C: [[25, 150, 'Bahn'], [-30, 170, 'Hauptbatterie'], [40, 110, 'Flak']],
    A1: [[66, 100, 'Hangarkapsel'], [16, 115, 'Hauptbatterie'], [-44, 60, 'Bogensteg']],
    A2: [[40, 25, 'S2 Hangar'], [40, 115, 'Hauptbatterie'], [-58, 92, 'Schwinge S1']] }[v.kurz];
  for (const [x, z, t] of BL) { const o = oberkante(x, z); if (o === null) continue; const p = P([x, o + 2, z]); if (!p) continue;
    s += `<line x1="${f1(p[0])}" y1="${f1(p[1] - 3)}" x2="${f1(p[0])}" y2="${f1(p[1] - 28)}" stroke="#e8eef5" stroke-width="0.8"/>` + text(p[0], p[1] - 32, t, { g: 10, c: '#e8eef5', a: 'middle', w: 600 }); }
  // Linien: Horizont, 16° nach unten
  const yH = Y + EL1 * sy, y16 = Y + (EL1 + 16) * sy;
  s += `<line x1="${X}" y1="${f1(yH)}" x2="${X + W}" y2="${f1(yH)}" stroke="${C.dim}" stroke-width="0.8" stroke-dasharray="6 4"/>`;
  s += `<line x1="${X}" y1="${f1(y16)}" x2="${X + W}" y2="${f1(y16)}" stroke="${C.sicht}" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.8"/>`;
  // Glasöffnung als Maske (Innenraum dunkel), Pfosten
  if (NEU(v)) {
    const G = V2.GLAS, aus = (i) => { const a = G[Math.max(0, i - 1)], b = G[Math.min(G.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; };
    const unten = G.map(([x, z]) => P([x, v.yK + 0.1, v.zA + z], 0.05)), oben = G.map(([x, z], i) => { const n = aus(i); return P([x + n[0] * 1.05, v.yK + 4.0, v.zA + z + n[1] * 1.05], 0.05); });
    const ap = [...oben, ...unten.slice().reverse()];
    s += `<path d="M${X - 5},${Y - 5} H${X + W + 5} V${Y + H + 5} H${X - 5} Z M${poly(ap).split(' ').join(' L')} Z" fill="#161c24" fill-opacity="0.94" fill-rule="evenodd"/>`;
    s += `<polygon points="${poly(ap)}" fill="none" stroke="#5f6f80" stroke-width="2.2"/>`;
    for (let i = 1; i < G.length - 1; i++) s += `<line x1="${f1(unten[i][0])}" y1="${f1(unten[i][1])}" x2="${f1(oben[i][0])}" y2="${f1(oben[i][1])}" stroke="#5f6f80" stroke-width="2"/>`;
  } else {
  const R = (169 + 20.25) / 9, zc = v.zG - R, oben = [], unten = [];
  for (let x = -13; x <= 13.001; x += 0.5) { const z = zc + Math.sqrt(R * R - x * x);
    const nz = (z - zc) / R, nx = x / R; // Neigung 15° nach außen oben
    oben.push(P([x + nx * 1.2, v.yK + 4.5, z + nz * 1.2], 0.05)); unten.push(P([x, v.yK + 0.1, z], 0.05)); }
  const ap = [...oben, ...unten.reverse()];
  s += `<path d="M${X - 5},${Y - 5} H${X + W + 5} V${Y + H + 5} H${X - 5} Z M${poly(ap).split(' ').join(' L')} Z" fill="#161c24" fill-opacity="0.94" fill-rule="evenodd"/>`;
  s += `<polygon points="${poly(ap)}" fill="none" stroke="#5f6f80" stroke-width="2.2"/>`;
  for (let i = 1; i < 7; i++) { const x = -13 + (26 * i) / 7, z = zc + Math.sqrt(R * R - x * x), nz = (z - zc) / R, nx = x / R;
    const p0 = P([x, v.yK + 0.1, z], 0.05), p1 = P([x + nx * 1.2, v.yK + 4.5, z + nz * 1.2], 0.05);
    s += `<line x1="${f1(p0[0])}" y1="${f1(p0[1])}" x2="${f1(p1[0])}" y2="${f1(p1[1])}" stroke="#5f6f80" stroke-width="2"/>`; }
  }
  s += '</g>';
  // Achsen
  s += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="none" stroke="${C.rahmen}"/>`;
  for (const az of [-60, -30, 0, 30, 60]) s += text(X + W / 2 + az * sx, Y + H + 12, `${az > 0 ? '+' : ''}${az}°`, { g: 9, c: C.dim, a: 'middle' });
  s += text(X + W - 4, yH - 4, 'Horizont', { g: 9, c: C.dim, a: 'end' });
  s += text(X + W - 4, y16 - 4, '16° nach unten', { g: 9, c: C.sicht, a: 'end' });
  s += text(X + 6, Y + H + 12, 'Backbord ←', { g: 9, c: C.dim });
  s += text(X + W - 6, Y + H + 12, '→ Steuerbord', { g: 9, c: C.dim, a: 'end' });
  return s;
}

// ---------- Ein Blatt je Variante ----------
const TEXTE = {
  A: { titel: 'Variante A — TR-30 „Woge“', idee: ['Ein flacher Linsenrumpf mit runden Wulstflanken (Tropfen in der Draufsicht).',
    'Im hinteren Drittel schwillt der Rücken als weiche Welle 13 m an; die Kanzel sitzt im Wellenkamm.',
    'Die Stufe läuft im Bogen nach hinten zu den Flanken aus.'] },
  B: { titel: 'Variante B — TR-30 „Schwinge“', idee: ['Ein einziger flacher Linsenkörper: dicke Mitte, dünne runde Ränder, Spitzen nach hinten gezogen.',
    'Ab der Kanzel läuft ein breiter Rückengrat zum Heck.',
    'Zwei flache Startschächte öffnen sich in der Vorderkante.'] },
  C: { titel: 'Variante C — TR-30 „Harnisch“', idee: ['Unten eine flache, runde Unterschale (vorn offenes Startdeck), hinten darüber eine gewölbte',
    'Panzerschale, die seitlich 21 m übersteht. Die Kanzel sitzt in der Stirn der Schale,',
    'links und rechts davon die Hangarmäuler.'] },
  A1: { titel: 'Variante A1 — TR-30 „Woge“: Kern + Kapselgondeln an Bogenstegen', idee: ['Flacher, rundum runder Linsenkern mit Sensorkopf am Hals und eigenem Heckmodul.',
    'Je Seite eine Hangar- und eine Triebwerkskapsel an Bogenstegen, durch eine Stange verbunden; dazwischen offener Raum.',
    'Woge = eigene Rückenschale, Kanzel = eigenes Modul auf dem Stufenkinn.'] },
  A2: { titel: 'Variante A2 — TR-30 „Woge“: Segmentkette', idee: ['Ein flaches, rundes Rückgrat verbindet fünf verschiedene Module hintereinander:',
    'Kopf, Schwinge S1, Hangarsegment S2, Woge mit Kanzelmodul, Heckmodul.',
    'Rückgrat in vier Gliedern mit Muffen an den Modulen; dazwischen offene Lücken.'] },
};

function blatt(v, a) {
  const form = a.b.form, W = 1200, H = 900, S = 1.75; // px je m
  const xMin = -235, xL = 30;
  const halb = { A: 66, B: 99, C: 77, A1: 82, A2: 76 }[v.kurz];
  const yTop = 84 + halb * S;                        // Mittellinie Draufsicht
  const Pt = ([x, y, z]) => [xL + (z - xMin) * S, yTop - x * S];
  const ySeite = yTop + halb * S + 52 + 25 * S;     // y = 0 in der Seitenansicht
  const Ps = ([x, y, z]) => [xL + (z - xMin) * S, ySeite - y * S];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">`;
  s += `<rect width="${W}" height="${H}" fill="${C.bg}"/>`;
  const T = TEXTE[v.kurz];
  s += text(30, 32, T.titel, { g: 22, w: 600 });
  s += text(30, 52, T.idee[0] + ' ' + T.idee[1], { g: 11, c: C.text });
  s += text(30, 66, T.idee[2] + '  ·  Maße aus groben Formdaten gemessen (Masse, Flugprüfung, Sicht).', { g: 11, c: C.dim });
  // --- Draufsicht
  s += text(xL, yTop - halb * S - 6, 'DRAUFSICHT', { g: 11, c: C.dim, w: 600 }) + text(xL + 84, yTop - halb * S - 6, 'Bug rechts · Backbord (+X) oben', { g: 10, c: C.dim });
  s += rumpfSchicht(v, form, Pt, 'oben');
  s += `<g fill="${C.sicht}" fill-opacity="0.2">`;
  for (const c of a.zellen) if (c.ok) { const p = Pt([c.x + 5.15, 0, c.z - 5.15]); s += `<rect x="${f1(p[0])}" y="${f1(p[1])}" width="${f1(10.3 * S)}" height="${f1(10.3 * S)}"/>`; }
  s += '</g>';
  const au = a.auge, e0 = Pt(au);
  for (const g of [75, -75]) { const r = g * Math.PI / 180, L = 55; const e1 = Pt([au[0] + Math.sin(r) * L, 0, au[2] + Math.cos(r) * L]);
    s += `<line x1="${f1(e0[0])}" y1="${f1(e0[1])}" x2="${f1(e1[0])}" y2="${f1(e1[1])}" stroke="${C.sicht}" stroke-width="1" stroke-dasharray="5 4" opacity="0.8"/>`; }
  s += kanzelOben(v, Pt);
  for (const t of a.b.turmInfo) for (const sgn of t.anzahl === 2 ? [1, -1] : [1]) { const p = Pt([sgn * t.x, 0, t.z]); s += turmSymbol(t.typ, p[0], p[1], t.oben, 1, 0); }
  for (const b of form.bauteile.filter((x) => x.typ === 'triebwerk_l')) for (const sgn of b.spiegel.length ? [1, -1] : [1]) {
    const p = Pt([sgn * b.p[0], 0, b.p[2]]); s += `<rect x="${f1(p[0] - 7)}" y="${f1(p[1] - 4.6 * S)}" width="7" height="${f1(9.2 * S)}" fill="${C.duese}" opacity="0.85"/>`; }
  for (const b of form.bauteile.filter((x) => x.typ === 'steuer' && x.n[1] > 0)) for (const sgn of [1, -1]) {
    const p = Pt([sgn * b.p[0], 0, b.p[2]]); s += `<rect x="${f1(p[0] - 2.5)}" y="${f1(p[1] - 2.5)}" width="5" height="5" transform="rotate(45 ${f1(p[0])} ${f1(p[1])})" fill="${C.steuer}"/>`; }
  // Beschriftungen in der Draufsicht
  const lab = {
    A: [[0, -150, 'Woge (Achterdeck, y 23)'], [0, 120, 'Startgraben'], [-58, -10, 'Seitenhangar (Maul in der Flanke)']],
    B: [[0, -150, 'Rückengrat (y 24)'], [-44, 120, 'Startschacht'], [80, -60, 'dünner runder Rand']],
    C: [[0, -150, 'Panzerschale (y 24)'], [0, 140, 'Startdeck, 2 Bahnen'], [-70, -60, 'Schale steht 21 m über'], [-40, 20, 'Hangarmaul']],
    A1: [[0, -125, 'Woge'], [0, 40, 'Kern'], [66, 30, 'Hangarkapsel'], [-66, -140, 'Triebwerkskapsel'], [-66, -30, 'Stange'], [0, 228, 'Kopf'], [0, -212, 'Heck'], [-45, 82, 'Bogensteg']],
    A2: [[0, -112, 'Woge'], [0, 228, 'Kopf'], [0, 18, 'Hangarsegment S2'], [0, -212, 'Heckmodul'], [-52, 108, 'Schwinge S1'], [26, 60, 'Rückgrat']],
  }[v.kurz];
  for (const [x, z, t] of lab) { const p = Pt([x, 0, z]); s += text(p[0], p[1] + 4, t, { g: 10, c: '#e8eef5', a: 'middle', w: 600 }); }
  // --- Seitenansicht
  s += text(xL, ySeite - 26 * S - 8, 'SEITENANSICHT', { g: 11, c: C.dim, w: 600 }) + text(xL + 100, ySeite - 26 * S - 8, 'von Steuerbord · Höhen nicht überhöht', { g: 10, c: C.dim });
  s += rumpfSchicht(v, form, Ps, 'seite');
  s += kanzelSeite(v, Ps);
  for (const b of form.bauteile.filter((x) => x.typ === 'triebwerk_l')) { const p = Ps([0, b.p[1], b.p[2]]);
    s += `<circle cx="${f1(p[0] - 2)}" cy="${f1(p[1])}" r="${f1(4.6 * S)}" fill="${C.duese}" opacity="0.8"/>`; }
  for (const t of a.b.turmInfo) { const p = Ps([0, t.y, t.z]); const k = { schwer: 4.5, flak: 3.5, pdc: 2.6, zerleger: 4, schrot: 3 }[t.typ];
    s += `<rect x="${f1(p[0] - k * 1.4)}" y="${f1(t.oben ? p[1] - k * 1.5 : p[1])}" width="${f1(k * 2.8)}" height="${f1(k * 1.5)}" fill="${C[t.typ]}" opacity="${t.oben ? 0.95 : 0.6}"/>`; }
  const eye = Ps([0, au[1], au[2]]), deckZ = a.nah, deckP = Ps([0, a.b.oberkante(0, deckZ), deckZ]);
  s += `<line x1="${f1(eye[0])}" y1="${f1(eye[1])}" x2="${f1(deckP[0])}" y2="${f1(deckP[1])}" stroke="${C.sicht}" stroke-width="1.3"/>`;
  const fern = Ps([0, au[1], 250]); s += `<line x1="${f1(eye[0])}" y1="${f1(eye[1])}" x2="${f1(fern[0])}" y2="${f1(fern[1])}" stroke="${C.sicht}" stroke-width="1" stroke-dasharray="6 4" opacity="0.7"/>`;
  s += `<circle cx="${f1(eye[0])}" cy="${f1(eye[1])}" r="2.6" fill="#fff"/>`;
  s += text(deckP[0] + 8, deckP[1] + 16, `Deck sichtbar ab ${Math.round(deckZ - ZGL(v))} m vor dem Glas`, { g: 10, c: C.sicht });
  const deckY = a.deckVorn, dv = Ps([0, deckY, ZGL(v) + 6]), dk = Ps([0, v.yK, ZGL(v) + 6]);
  s += `<line x1="${f1(dv[0])}" y1="${f1(dv[1])}" x2="${f1(dk[0])}" y2="${f1(dk[1])}" stroke="${C.text}" stroke-width="0.8"/>`;
  s += text(dv[0] + 4, (dv[1] + dk[1]) / 2 + 4, `Stufe ${de(v.yK - deckY)} m`, { g: 10 });
  const yAx = ySeite + 20 * S;
  s += `<line x1="${xL}" y1="${f1(yAx)}" x2="${f1(xL + 485 * S)}" y2="${f1(yAx)}" stroke="${C.fein}"/>`;
  for (let z = -200; z <= 250; z += 50) { const p = Ps([0, 0, z]); s += `<line x1="${f1(p[0])}" y1="${f1(yAx)}" x2="${f1(p[0])}" y2="${f1(yAx + 4)}" stroke="${C.dim}"/>` + text(p[0], yAx + 15, `z ${z}`, { g: 9, c: C.dim, a: 'middle' }); }
  const mx = xL + 10, my = yAx + 26;
  s += `<rect x="${f1(mx)}" y="${my}" width="${f1(50 * S)}" height="5" fill="${C.text}"/><rect x="${f1(mx + 50 * S)}" y="${my}" width="${f1(50 * S)}" height="5" fill="none" stroke="${C.text}"/>`;
  s += text(mx, my + 17, '0', { g: 9, c: C.dim, a: 'middle' }) + text(mx + 50 * S, my + 17, '50', { g: 9, c: C.dim, a: 'middle' }) + text(mx + 100 * S, my + 17, '100 m', { g: 9, c: C.dim, a: 'middle' });
  s += text(mx + 100 * S + 26, my + 6, 'Maßstab Draufsicht und Seite: 1,75 px = 1 m', { g: 9, c: C.dim });
  // --- rechte Spalte: Kennzahlen, Querschnitte, Legende
  const ix = 892, ir = W - 20; let y = 92;
  const box = (y0, y1) => `<rect x="${ix - 10}" y="${y0}" width="${ir - ix + 20}" height="${y1 - y0}" fill="${C.panel}" stroke="${C.rahmen}" rx="6"/>`;
  let k = '';
  const zeile = (a1, w2) => { k += text(ix, y, a1, { g: 11, c: C.dim }) + text(ir - 10, y, w2, { g: 11, a: 'end' }); y += 16; };
  k += text(ix, y, 'KENNZAHLEN (gemessen)', { g: 11, c: C.dim, w: 600 }); y += 19;
  const fw = a.fw;
  zeile('Länge · Breite', `480 m · ${{ A: '128 m', B: '196 m', C: '152 m', A1: '164 m', A2: '150 m' }[v.kurz]}`);
  zeile('Höhe gesamt', { A: '39 m (y −16 … +23)', B: '40 m (y −16 … +24)', C: '40 m (y −16 … +24)', A1: '39 m (y −15 … +24)', A2: '39 m (y −15 … +24)' }[v.kurz]);
  zeile('Vordeck · Kanzelboden', `y ${de(a.deckVorn)} · y ${v.yK}`);
  zeile('Masse · Beschleunigung', `${de(fw.masse / 1000, 1)} kt · ${de(fw.schub / fw.masse, 2)} m/s²`);
  zeile('Triebwerke', v.kurz === 'A1' ? '16 × L (Heck 12, Gondeln 4)' : '16 × L (2 Reihen × 8)');
  zeile('Türme (HB·Flak·PDC·Z·S)', '34 (4·10·12·4·4)');
  zeile('Flugprüfung (grob)', a.ps.meldungen.length ? `${a.ps.meldungen.length} Meldungen` : '0 Fehler · 0 Warnungen');
  zeile('Vordeck sichtbar', `${Math.round(100 * a.vorneSicht / a.vorne)} % (Kapitän)`);
  zeile('Kanzelanker (Boden-Mitte)', `[0, ${v.yK}, ${NEU(v) ? v.zA : v.zG - 11}]`);
  if (NEU(v)) zeile('Teilkörper', `${v.koerper.filter((k) => k.op === 'plus').length} Plus · ${v.koerper.filter((k) => k.op === 'minus').length} Minus`);
  s += box(92 - 18, y - 6) + k;
  // Querschnitte
  y += 8; const q0 = y; k = '';
  k += text(ix, y + 6, 'QUERSCHNITTE', { g: 11, c: C.dim, w: 600 }) + text(ix + 96, y + 6, 'Blick nach vorn · 1 px = 1 m', { g: 10, c: C.dim });
  const schnitte = NEU(v) ? v.schnitte : [[v.zG - 13, 'an der Kanzel'], [100, 'Vordeck z +100']];
  let yq = y + 24; const QS = 1.0;
  for (const [z, name] of schnitte) {
    const cx = (ix + ir) / 2, cy = yq + 30;
    const Q = ([x, yy]) => [cx + x * QS, cy - yy * QS];
    const rr = schnittRinge(form, z);
    for (const { k: kk, pts } of rr.filter((r) => r.k.op === 'plus')) k += `<polygon points="${poly(pts.map((p) => Q(p)))}" fill="${C.rumpf}" stroke="${C.rumpfL}" stroke-width="1"/>`;
    for (const { k: kk, pts } of rr.filter((r) => r.k.op === 'minus')) k += `<polygon points="${poly(pts.map((p) => Q(p)))}" fill="${rolleVon(v).get(kk.id) === 'kanzel' ? C.kanzel : C.loch}" fill-opacity="${rolleVon(v).get(kk.id) === 'kanzel' ? 0.55 : 1}" stroke="none"/>`;
    k += text(ix, cy - 22, name, { g: 10, c: C.dim });
    yq += 64;
  }
  y = yq - 6;
  s += box(q0 - 8, y) + k;
  // Legende (zwei Spalten)
  y += 8; const l0 = y; k = ''; y += 14;
  k += text(ix, y, 'LEGENDE', { g: 11, c: C.dim, w: 600 }); y += 16;
  const L1 = [['schwer', 'Hauptbatterie'], ['flak', 'Flak'], ['pdc', 'PDC/Gatling'], ['zerleger', 'Zerleger'], ['schrot', 'Schrot']];
  L1.forEach(([typ, n], i) => { k += turmSymbol(typ, ix + 6, y - 4 + i * 14, true, 0.9, 0) + text(ix + 20, y + i * 14, n, { g: 10 }); });
  const x2 = ix + 120; let y2 = y;
  k += turmSymbol('flak', x2 + 6, y2 - 4, false, 0.9) + text(x2 + 20, y2, 'Turm unten', { g: 10 }); y2 += 14;
  k += `<rect x="${x2}" y="${y2 - 10}" width="12" height="9" fill="${C.kanzel}" fill-opacity="0.35" stroke="${C.kanzel}"/>` + text(x2 + 20, y2, 'Kanzel + Glas', { g: 10 }); y2 += 14;
  k += `<rect x="${x2}" y="${y2 - 10}" width="12" height="9" fill="${C.sicht}" fill-opacity="0.3"/>` + text(x2 + 20, y2, 'aus der Kanzel sichtbar', { g: 10 }); y2 += 14;
  k += `<rect x="${x2}" y="${y2 - 10}" width="12" height="9" fill="${C.loch}" stroke="${C.warn}"/>` + text(x2 + 20, y2, 'Graben/Hangar', { g: 10 }); y2 += 14;
  k += `<rect x="${x2}" y="${y2 - 10}" width="12" height="9" fill="none" stroke="${C.warn}" stroke-dasharray="3 2"/>` + text(x2 + 20, y2, '… verdeckt', { g: 10 }); y2 += 14;
  k += `<rect x="${x2}" y="${y2 - 10}" width="12" height="9" fill="${C.duese}"/>` + text(x2 + 20, y2, 'Triebwerk L', { g: 10 }); y2 += 14;
  y = Math.max(y + 5 * 14, y2) + 2;
  s += box(l0, y) + k;
  // --- Blick aus der Kanzel
  const by = Math.max(yAx + 64, y + 30), bx = 30, bw = 820, bh = H - by - 26;
  s += text(bx, by - 8, 'BLICK AUS DER KANZEL', { g: 11, c: C.dim, w: 600 }) + text(bx + 158, by - 8, (NEU(v) ? 'Kapitänsauge auf dem Podest (Setbauer): 2,3 m hoch, 7,5 m hinter der Glas-Unterkante · Winkelskizze (±78° quer)' : 'Kapitänsauge 2,3 m über dem Boden, 5 m hinter der Glasmitte · Winkelskizze (±78° quer)'), { g: 10, c: C.dim });
  s += kanzelBlick(v, form, a, bx, by, bw, bh);
  let ty = by + 6; const tx = bx + bw + 22;
  s += text(tx, ty, 'WAS MAN SIEHT', { g: 11, c: C.dim, w: 600 }); ty += 18;
  const sieht = {
    A: ['• Startgraben in voller Länge', '  gerade voraus', '• Hauptbatterien, Flak, PDC', '  des Vordecks, Schrot am Bug', '• runde Wulstflanken', '• Deck ab 16 m vor dem Glas', '',
      'NICHT sichtbar:', 'Achterdeck (Woge), Maul der', 'Seitenhangars, Unterseite'],
    B: ['• die vordere Schwinge bis', '  zu den dünnen Rändern', '• beide Startschächte in der', '  Vorderkante', '• Hauptbatterien, Flügel-Flak', '• Deck ab 16 m vor dem Glas', '',
      'NICHT sichtbar:', 'Flügelspitzen (hinter der', 'Kanzel), Grat, Unterseite'],
    C: ['• das ganze Startdeck mit', '  beiden Bahnen bis zum Bug', '• Hauptbatterien, Flak vorn', '• Deck ab 16 m vor dem Glas', '• Jäger beim Ausrollen', '', '',
      'NICHT sichtbar:', 'Hangarmäuler (neben der', 'Kanzel), Schale, Unterseite'],
    A1: ['• Kern-Vorderteil mit beiden', '  Hauptbatterien, Sensorkopf', '• beide Hangarkapseln mit', '  Maul und Flak, die Bogenstege', '• Lücken zwischen Kern und', '  Kapseln (Sterne dahinter)', '',
      'NICHT sichtbar:', 'Woge, Heckmodul, Unterseite', ''],
    A2: ['• Rückgrat-Glied mit Muffe,', '  Hangarsegment, Schwinge, Kopf', '• Lücken zwischen den Modulen', '• Hauptbatterien auf S1', '', '', '',
      'NICHT sichtbar:', 'Woge, Heckmodul, Unterseite,', 'Rückseite der Schwinge'],
  }[v.kurz];
  for (const l of sieht) { s += text(tx, ty, l, { g: 11, c: l.startsWith('NICHT') ? C.dim : C.text }); ty += 15; }
  s += '</svg>';
  return s;
}

// ---------- Vergleich (Bug oben, gleicher Maßstab) ----------
function vergleich(alle) {
  const W = 1200, H = 860, S = 1.12;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">`;
  s += `<rect width="${W}" height="${H}" fill="${C.bg}"/>`;
  s += text(30, 34, (alle.length === 3 && alle[1].v.kurz === 'A1' ? 'TR-30 „Woge“ — A (ein Rumpf) gegen A1 und A2 (Teilkörper), gleicher Maßstab, Bug oben' : 'TR-30 neu — drei Varianten im Vergleich (Draufsicht + Seite, gleicher Maßstab, Bug oben)'), { g: 20, w: 600 });
  s += text(30, 54, (alle[1]?.v.kurz === 'A1' ? 'je Variante links die Draufsicht, rechts daneben die Seitenansicht (Bug oben, Oberseite nach rechts) · Kanzel türkis · gleiche Messung wie die Einzelblätter' : 'je Variante links die Draufsicht, rechts daneben die Seitenansicht (Bug oben, Oberseite nach rechts) · ganz rechts der bisherige TR-30 „Warte“ (R47)'), { g: 11, c: C.dim });
  const yBug = 100; let x0 = 24;
  for (const e of alle) {
    const halb = e.halb, hx = x0 + halb * S;      // Mittellinie Draufsicht
    const Pt = ([x, y, z]) => [hx - x * S, yBug + (250 - z) * S];
    const sx = hx + halb * S + 22 + 26 * S;        // y = 0 der Seitenansicht
    const Ps = ([x, y, z]) => [sx + y * S, yBug + (250 - z) * S];
    s += text(x0, yBug - 22, e.titel, { g: 14, w: 600, c: e.alt ? C.dim : C.text });
    s += rumpfSchicht(e.v, e.form, Pt, 'oben', { umriss: true });
    s += rumpfSchicht(e.v, e.form, Ps, 'seite', { umriss: true });
    if (!e.alt) { s += kanzelOben(e.v, Pt); s += kanzelSeite(e.v, Ps); }
    else { // Turmkopf markieren
      const p = Ps([0, 60, -110]); s += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="8" fill="none" stroke="${C.kanzel}" stroke-width="1.4"/>`;
      const q = Pt([0, 0, -110]); s += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="8" fill="none" stroke="${C.kanzel}" stroke-width="1.4"/>`; }
    if (e.a) for (const t of e.a.b.turmInfo) for (const sg of t.anzahl === 2 ? [1, -1] : [1]) { const p = Pt([sg * t.x, 0, t.z]); s += turmSymbol(t.typ, p[0], p[1], t.oben, 0.7, -Math.PI / 2); }
    let y = yBug + 480 * S + 26;
    for (const l of e.zeilen) { s += text(x0, y, l, { g: 11, c: e.alt ? C.dim : C.text }); y += 15; }
    x0 = sx + 26 * S + 34;
  }
  // Maßstab
  // Vergleichstabelle
  const rows = alle[1]?.v.kurz === 'A1' ? [
    ['', 'A „Woge“ (alt)', 'A1 Kern + Gondeln', 'A2 Segmentkette'],
    ['Teilkörper (Plus)', '2 große + 0', `${alle[1].v.koerper.filter((k) => k.op === 'plus').length} (Kern, Kopf, Hälse, 4 Kapseln, Stangen, 2×2 Stege …)`, `${alle[2].v.koerper.filter((k) => k.op === 'plus').length} (4 Rückgratglieder, Kopf, S1, S2, Woge, Kinn, Kanzel, Heck)`],
    ['Silhouette oben', 'Tropfen mit Bug', 'Kern + 4 Kapseln, Lücken', 'Kette aus 5 Modulen, Lücken'],
    ['Silhouette Seite', 'Bordwand + Woge', 'Kern + Kapseln, Kopf am Hals', 'Rückgrat-Linie mit Linsen'],
    ...alle[1].tabelle,
  ] : [
    ['', 'A „Woge“', 'B „Schwinge“', 'C „Harnisch“'],
    ['Grundform', 'Linsenrumpf, Wulstflanken', 'eine flache Linse (Flügel)', 'Unterschale + Panzerschale'],
    ['Stufe / Kanzel', 'Welle im Rücken, z −40', 'Grat-Stirn, z −60', 'Schalen-Stirn, z +10'],
    ['Hangars', 'Startgraben + 2 Flankenhangars', '2 Schächte in der Vorderkante', '2 Mäuler neben der Kanzel'],
    ['Vordeck sichtbar', '84 % (290 m Vordeck)', '74 % (310 m, sehr breit)', '88 % (240 m Startdeck)'],
    ['Kugeln heute → flach', 'Überstand 42 → 25 m', 'Überstand 67 → 31 m', 'Überstand 46 → 22 m'],
    ['Bau-Aufwand', 'M (bekannte Körper)', 'L (eigene Umrisse p, Kugeln)', 'M–L (Kuppel-Umriss p)'],
  ];
  const cx = alle[1]?.v.kurz === 'A1' ? [30, 180, 400, 690] : [30, 200, 430, 660], ty0 = 712;
  rows.forEach((r, i) => r.forEach((c, j) => { s += text(cx[j], ty0 + i * 17, c, { g: 11, c: i === 0 || j === 0 ? C.dim : C.text, w: i === 0 ? 600 : 400 }); }));
  s += `<line x1="30" y1="${ty0 + 5}" x2="880" y2="${ty0 + 5}" stroke="${C.rahmen}"/>`;
  const mx = 30, my = H - 30;
  s += `<rect x="${mx}" y="${my}" width="${f1(50 * S)}" height="5" fill="${C.text}"/><rect x="${f1(mx + 50 * S)}" y="${my}" width="${f1(50 * S)}" height="5" fill="none" stroke="${C.text}"/>`;
  s += text(mx + 100 * S + 8, my + 6, '100 m · Maßstab 1,12 px = 1 m', { g: 10, c: C.dim });
  s += '</svg>';
  return s;
}

// ---------- los ----------
const MASS = (a, v) => ({ m: a.fw.masse, acc: a.fw.schub / a.fw.masse, hp: 5000 * Math.pow(a.fw.masse / 7186, 0.53) });
const vA = V.varianteA(), aA = AN1.analysiere(vA), alle = [];
alle.push({ v: vA, a: aA, form: aA.b.form, halb: 66, titel: 'A „Woge“ (bisheriger Entwurf)', zeilen: ['128 m breit · 121 kt · 1,68 m/s²', '2 große Körper — „zu sehr Schiff“'] });
const tab = [];
for (const f of [V2.varianteA1, V2.varianteA2]) {
  const v = f(), a = AN2.analysiere(v);
  v.schnitte = v.kurz === 'A1' ? [[v.zA, 'an der Kanzel'], [60, 'Bogensteg z +60']] : [[v.zA, 'an der Kanzel'], [16, 'Hangarsegment z +16']];
  writeFileSync(ZIEL + `variante-${v.kurz.toLowerCase()}.svg`, blatt(v, a));
  const m = MASS(a, v);
  alle.push({ v, a, form: a.b.form, halb: { A1: 82, A2: 76 }[v.kurz], titel: TEXTE[v.kurz].titel.replace('Variante ', '').replace(/ — TR-30 „Woge“: /, ' — '),
    zeilen: [`${{ A1: 164, A2: 150 }[v.kurz]} m breit · ${de(m.m / 1000, 0)} kt · ${de(m.acc, 2)} m/s²`, `Vordeck sichtbar ${Math.round(100 * a.vorneSicht / a.vorne)} % · Stufe ${de(v.yK - a.deckVorn)} m`] });
  tab.push({ m, a });
  console.log('geschrieben', v.kurz);
}
const mA = MASS(aA, vA);
alle[1].tabelle = [
  ['Masse · Beschl. · HP', `121 kt · 1,68 · ${Math.round(mA.hp / 100) / 10}k`, ...tab.map(({ m }) => `${de(m.m / 1000, 0)} kt · ${de(m.acc, 2)} · ${Math.round(m.hp / 100) / 10}k`)],
  ['Vordeck sichtbar', '84 % (Annahme-Auge)', ...tab.map(({ a }) => `${Math.round(100 * a.vorneSicht / a.vorne)} % (Setbauer-Auge)`)],
  ['Kugeln heute → flach', 'Überstand 42 → 25 m', ...tab.map(({ a }) => `Überstand ${Math.round(a.kHeute.ueber)} → ${Math.round(a.kFlach.ueber)} m`)],
];
writeFileSync(ZIEL + 'vergleich2.svg', vergleich(alle));
console.log('vergleich2 geschrieben');
