const W = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront-wt/schiffbauer/src/';
const { brueckenKoerper } = await import(W + 'sim/form/bruecke.js');
const { formGeometrie, offeneKanten } = await import(W + 'grafik/form/schweissen.js');
const e = { b: { id: 0, typ: 'bruecke' }, p: [0, 10, -40], n: [0, 1, 0], kopie: 0 };
const t = performance.now();
const g = formGeometrie({ name: 'K', koerper: brueckenKoerper(e) }, { pruefen: false });
const tri = (x) => (x ? (x.index?.count ?? x.attributes.position.count) / 3 : 0);
console.log('ms', (performance.now() - t).toFixed(0), Object.fromEntries(Object.entries(g).map(([k, v]) => [k, tri(v)])), 'offen', offeneKanten(g).kanten);
for (const [k, v] of Object.entries(g)) { v.computeBoundingBox(); console.log(k, v.boundingBox.min.toArray().map((q) => q.toFixed(2)).join(' '), '|', v.boundingBox.max.toArray().map((q) => q.toFixed(2)).join(' ')); }
