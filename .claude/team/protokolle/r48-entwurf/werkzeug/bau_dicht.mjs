const W = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront-wt/schiffbauer/src/';
const { BEISPIEL_SCHIFFE } = await import(W + 'sim/form/beispiele.js');
const { normalisiere } = await import(W + 'sim/form/form.js');
const { formGeometrie, offeneKanten } = await import(W + 'grafik/form/schweissen.js');
const form = normalisiere(BEISPIEL_SCHIFFE[2]);
console.log('ganz', offeneKanten(formGeometrie(form, { pruefen: false })).kanten);
if (process.argv[2]) for (let i = 0; i < form.koerper.length; i++) { if (form.koerper[i].op !== 'minus') continue;
  console.log('ohne', i, offeneKanten(formGeometrie({ ...form, koerper: form.koerper.filter((_, j) => j !== i) }, { pruefen: false })).kanten); }
