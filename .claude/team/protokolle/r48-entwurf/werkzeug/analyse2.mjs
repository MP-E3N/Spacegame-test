// Messung A1/A2 (zusammengesetzte Woge): Masse, Flugprüfung, Kugeln (heute + Flachmodus), Sicht mit Setbauer-Glas/-Auge.
const base = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront/src/sim/form/';
const { normalisiere, koerperListe } = await import(base + 'form.js');
const { flugwerte } = await import(base + 'flug.js');
const { BAUTEILE, pruefeSchiff } = await import(base + 'bauteile.js');
const { formKugeln, punktInForm } = await import(base + 'kugeln.js');
const V = await import('./varianten.mjs');
const V2 = await import('./varianten2.mjs');
const KF = await import('./kugeln_flach.mjs');

export function baue(v) {
  const roh = { name: v.name, version: 1, art: 'rumpf', koerper: v.koerper, andock: [], bauteile: [] };
  const liste = koerperListe(normalisiere(roh));
  const innen = (p) => punktInForm(roh, p, liste);
  const oberkante = (x, z, von = 45, bis = -40) => {
    let y = von; while (y > bis && !innen([x, y, z])) y -= 1;
    if (y <= bis) return null;
    let a = y, b = y + 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (innen([x, m, z])) a = m; else b = m; }
    return a;
  };
  const unterkante = (x, z) => { let y = -45; while (y < 45 && !innen([x, y, z])) y += 1; if (y >= 45) return null;
    let a = y, b = y - 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (innen([x, m, z])) a = m; else b = m; } return a; };
  const bauteile = [], turmInfo = [];
  for (const [typ, x, z, w] of v.tuerme) {
    const oben = w[0] === 'o', ein = w[1] === '1';
    const y = oben ? oberkante(x, z) : unterkante(x, z);
    if (y === null) throw new Error(`${v.kurz}: kein Rumpf unter ${typ} @ ${x},${z}`);
    const f = oben ? oberkante : unterkante, yr = [f(x + 3, z), f(x - 3, z), f(x, z + 3), f(x, z - 3)];
    const neig = Math.max(...yr.map((q) => Math.abs((q ?? y) - y))) / 3;
    bauteile.push(V.T(typ, [x, Math.round(y * 100) / 100, z], oben ? V.OBEN : V.UNTEN, ein || x === 0 ? [] : ['x']));
    turmInfo.push({ typ, x, z, oben, y, neig: Math.atan(neig) * 180 / Math.PI, anzahl: ein || x === 0 ? 1 : 2 });
  }
  for (const [x, z, w] of v.steuer) {
    const oben = w === 'o'; const y = oben ? oberkante(x, z) : unterkante(x, z);
    bauteile.push(V.T('steuer', [x, Math.round(y * 100) / 100, z], oben ? V.OBEN : V.UNTEN, ['x']));
  }
  const f0 = flugwerte({ ...roh, bauteile }, BAUTEILE), spY = f0.schwerpunkt[1];
  const reihen = [spY + 5.5, spY - 5.5], wt = [];
  for (const y of reihen) for (const g of v.triebwerke) for (const x of g.x) wt.push(V.T('triebwerk_l', [x, Math.round(y * 100) / 100, g.z], V.HECK, x ? ['x'] : []));
  const form = { ...roh, bauteile: [...bauteile, ...wt], bruecke: { pos: [0, v.yK, v.zA], blick: [0, 0, 1] } };
  return { form, liste, innen, oberkante, unterkante, turmInfo, spY, reihen };
}

export function analysiere(v) {
  const b = baue(v), { form, innen, oberkante } = b;
  const fw = flugwerte(form, BAUTEILE), ps = pruefeSchiff(form);
  // Kugeln heute und im Versuch „flach“
  const kug = (ku) => { let ueber = 0, rmax = 0; for (const k of ku) { rmax = Math.max(rmax, k.r); const o = oberkante(k.x, k.z); if (o !== null) ueber = Math.max(ueber, k.y + k.r - o); }
    let n = 0, drin = 0; for (let z = -228; z <= 248; z += 4) for (let x = -90; x <= 90; x += 4) { const o = oberkante(x, z); if (o === null) continue; n++; if (ku.some((k) => Math.hypot(k.x - x, k.y - o, k.z - z) <= k.r)) drin++; }
    return { n: ku.length, rmax, ueber, deckung: 100 * drin / n }; };
  const kHeute = kug(formKugeln(form)); KF.setzeFlach(true); const kFlach = kug(KF.formKugeln(form)); KF.setzeFlach(false);
  // Sicht: Auge des Setbauers, Glas = Polylinie der Unterkante (Höhe 0,1 … 4,0 über dem Boden)
  const auge = [V2.AUGE[0], v.yK + V2.AUGE[1], v.zA + V2.AUGE[2]];
  const G = V2.GLAS.map(([x, z]) => [x, v.zA + z]);
  const durchGlas = (d) => {
    for (let i = 0; i < G.length - 1; i++) {
      const [ax, az] = G[i], [bx, bz] = G[i + 1], ex = bx - ax, ez = bz - az;
      const den = d[0] * ez - d[2] * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - auge[0]) * ez - (az - auge[2]) * ex) / den, u = ((ax - auge[0]) * d[2] - (az - auge[2]) * d[0]) / den;
      if (t > 0 && u >= 0 && u <= 1) { const y = auge[1] + t * d[1]; return y >= v.yK + 0.1 && y <= v.yK + 4.0; }
    }
    return false;
  };
  const frei = (p) => {
    const d = p.map((q, i) => q - auge[i]), L = Math.hypot(...d), n = d.map((q) => q / L);
    if (!durchGlas(n)) return false;
    for (let s = 9; s < L - 2; s += 1.5) if (innen(auge.map((q, i) => q + n[i] * s))) return false;
    return true;
  };
  const zGlas = v.zA + 9.4, zellen = [];
  for (let z = -225; z <= 245; z += 10) for (let x = -105; x <= 105; x += 10) {
    const o = oberkante(x, z); if (o === null) continue;
    zellen.push({ x, z, o, ok: z > zGlas && frei([x, o + 0.3, z]) });
  }
  let nah = null; for (let z = zGlas + 1; z < 250; z += 1) { const o = oberkante(0, z); if (o !== null && frei([0, o + 0.3, z])) { nah = z; break; } }
  const vorne = zellen.filter((c) => c.z > zGlas), vorneSicht = vorne.filter((c) => c.ok).length;
  const unterGlas = Math.atan2(2.2, 9.4 - V2.AUGE[2]) * 180 / Math.PI;
  const deckVorn = oberkante(0, zGlas + 12);
  return { b, fw, ps, kHeute, kFlach, zellen, nah, vorne: vorne.length, vorneSicht, auge, zGlas, unterGlas, deckVorn,
    gesamt: zellen.length, sicht: zellen.filter((c) => c.ok).length };
}

if (process.argv[1].endsWith('analyse2.mjs')) {
  for (const f of [V2.varianteA1, V2.varianteA2]) {
    const v = f(), a = analysiere(v);
    console.log('\n===', v.name, '· Körper', v.koerper.length, '· mit Spiegelkopien', koerperListe(normalisiere(a.b.form)).length);
    console.log('Masse', Math.round(a.fw.masse), 't · a', (a.fw.schub / a.fw.masse).toFixed(2), '· SP', a.fw.schwerpunkt.map((q) => q.toFixed(1)).join('/'), '· Reihen', a.b.reihen.map((q) => q.toFixed(1)));
    console.log('Türme', a.b.turmInfo.reduce((s, t) => s + t.anzahl, 0), '· Triebwerke', a.b.form.bauteile.filter((x) => x.typ === 'triebwerk_l').reduce((s, x) => s + (x.spiegel.length ? 2 : 1), 0));
    console.log('Meldungen:', a.ps.meldungen.map((m) => m.code + ' ' + m.text).join(' | ') || 'keine');
    console.log('Kugeln heute', a.kHeute.n, 'r', a.kHeute.rmax.toFixed(1), 'Überstand', a.kHeute.ueber.toFixed(1), 'Deckung', a.kHeute.deckung.toFixed(1), '· flach', a.kFlach.n, 'r', a.kFlach.rmax.toFixed(1), 'Überstand', a.kFlach.ueber.toFixed(1), 'Deckung', a.kFlach.deckung.toFixed(1));
    console.log('Sicht: unter Glaskante', a.unterGlas.toFixed(1) + '°', '· Vordeck', a.vorneSicht, '/', a.vorne, '(' + Math.round(100 * a.vorneSicht / a.vorne) + ' %) · alles', a.sicht, '/', a.gesamt, '· Mittellinie ab', a.nah === null ? '-' : (a.nah - a.zGlas).toFixed(0) + ' m vor Glas', '· Deck 12 m vor Glas y', a.deckVorn?.toFixed(1), 'Boden', v.yK);
    console.log('Neigung > 6°:', a.b.turmInfo.filter((t) => t.neig > 6).map((t) => `${t.typ}@${t.x},${t.z} ${t.neig.toFixed(0)}°`).join(', ') || 'keine');
  }
}
