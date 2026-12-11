// Überlappung zwischen Plus-Teilkörpern: Volumen (doppelt gezählte Masse) und kleinste Ausdehnung je Paar.
const base = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront/src/sim/form/';
const { normalisiere, koerperListe } = await import(base + 'form.js');
const { punktInForm } = await import(base + 'kugeln.js');
const V2 = await import('./varianten2.mjs');
for (const f of [V2.varianteA1, V2.varianteA2]) {
  const v = f(), plus = v.koerper.filter((k) => k.op !== 'minus');
  const einz = plus.map((k) => { const roh = { name: 'x', version: 1, art: 'rumpf', koerper: [k], andock: [], bauteile: [] }; return { k, roh, liste: koerperListe(normalisiere(roh)) }; });
  const paare = new Map(); const h = 1;
  for (let z = -232; z <= 252; z += h) for (let x = -100; x <= 100; x += h) for (let y = -20; y <= 30; y += h) {
    const drin = []; for (let i = 0; i < einz.length; i++) if (punktInForm(einz[i].roh, [x, y, z], einz[i].liste)) drin.push(i);
    if (drin.length < 2) continue;
    for (let a = 0; a < drin.length; a++) for (let b = a + 1; b < drin.length; b++) {
      const key = drin[a] + '-' + drin[b]; const p = paare.get(key) ?? { n: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
      p.n++; [x, y, z].forEach((q, i) => { p.min[i] = Math.min(p.min[i], q); p.max[i] = Math.max(p.max[i], q); }); paare.set(key, p);
    }
  }
  let vol = 0; console.log('\n===', v.kurz);
  for (const [key, p] of paare) { vol += p.n * h ** 3; const [a, b] = key.split('-').map(Number);
    const aus = p.max.map((q, i) => q - p.min[i] + h);
    console.log(`${einz[a].k.rolle}#${a} × ${einz[b].k.rolle}#${b}: ${p.n} m³, Ausdehnung x${aus[0]} y${aus[1]} z${aus[2]}`); }
  console.log('Überlappung gesamt', vol, 'm³ =', Math.round(vol * 0.08), 't');
}
