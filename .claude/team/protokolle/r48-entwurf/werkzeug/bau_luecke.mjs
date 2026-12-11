const W = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront-wt/schiffbauer/src/';
const { BEISPIEL_SCHIFFE } = await import(W + 'sim/form/beispiele.js');
const { formZuSchiff } = await import(W + 'sim/form/bauteile.js');
const d = formZuSchiff(BEISPIEL_SCHIFFE[2]), v = d.versatz, ku = d.kugeln;
const inK = (p) => ku.filter((k) => Math.hypot(p[0] + v[0] - k.x, p[1] + v[1] - k.y, p[2] + v[2] - k.z) <= k.r);
const zs = new Map();
for (let z = -200; z <= 110; z += 2) for (const x of [44, 46, 48]) for (const y of [-10, 0, 10]) { const h = inK([x, y, z]); if (h.length) zs.set(z, (zs.get(z) ?? 0) + 1); }
console.log([...zs].map(([z, n]) => z + ':' + n).join(' '));
console.log(ku.map((k) => `${(k.x - v[0]).toFixed(0)}/${(k.y - v[1]).toFixed(0)}/${(k.z - v[2]).toFixed(0)} r${k.r.toFixed(1)}`).join('  '));
