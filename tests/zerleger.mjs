// ZWECK: Messungen der Zerleger-Flak (R40) ohne Browser (`node tests/zerleger.mjs`) — nur die Waffen-Mechanik (Sim).
//   1) eine Granate → 1 Zerlegung + 6 Detonationen Sorte 8 (gleiche gruppe), Zerlegepunkt am Befehlspunkt
//   2) Fächermaße je Teil (längs/quer exakt nach WAFFEN_TYP.zerleger.teil), Azimut 60°-Teilung, Ø und Vorlauf gegen
//      zerlegerFaecher() (die KI liest diese Zahlen) · 3) Einzelrohr: immer Rohr 0, Abstand 20 Schritte (3 Schuss/s)
//   4) Ereignisfelder (zerlegungen, Detonation vel/gruppe, geschosse.zuender) · 5) Gleichlauf + Neustart = frisch
//   6) Labor mit allen Typen (LABOR_LAFETTEN + Turm-KI, 5 min Sperr/Ziel): Pool-Spitzen, verworfen 0,
//      splitter.ueberschrieben 0, ms/Schritt; dieselbe Last mit den alten Vorräten 256/96 (Gegenprobe)
//   7) Mindestabstand 150 m am Schiff auch für Teile · 8) Schaden einer Granate (Mitte/Rand/daneben), Panzerung,
//      Vergleich Gatling-Sperrgranate · 9) Labor-Gatling (Kadenz, Sorte 3) + Zündergrenze ohne Schiff (Regler 6000 m).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
// REGEL: Ersatz-Befehle hier sind NUR Messhilfen — die Zielwahl der Zerleger macht die Turm-KI (turmziel.js, R40 Teil B).
import { erstelleFlak, FLAK, WAFFEN_TYP, zerlegerFaecher, SORTE_ZERLEGER, SORTE_TEIL, TEILE_ANZAHL } from '../src/sim/waffen/flak.js';
import { LABOR_LAFETTEN, LABOR_VORRAT, schiffsLafetten } from '../src/sim/waffen/lafetten.js';
import { SCHIFFSDATEN, rumpfSperre } from '../src/sim/schiffe/index.js';
import { muendungenFuer } from '../src/sim/schiffe/turm.js';
import { erstelleZieldrohnen } from '../src/sim/ki/zieldrohnen.js';
import { erstelleTurmKi } from '../src/sim/ki/turmziel.js';

const DT = 1 / 60, t0 = performance.now();
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert, ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const f1 = (x, n = 1) => x.toFixed(n);
const ZL = LABOR_LAFETTEN.find((l) => l.art === 'zerleger'), GL = LABOR_LAFETTEN.find((l) => l.art === 'gatling');
const SL = LABOR_LAFETTEN.find((l) => l.art === 'schwer'), ZW = LABOR_LAFETTEN.find((l) => l.art === 'zwilling');
const ohneStreu = (fn) => { // Zünder- und Rohrstreuung aus (nur Messung), danach zurück
  const alt = { a: FLAK.zuenderStreu, b: FLAK.zuenderStreuSperr, c: FLAK.zuenderStreuKugel };
  FLAK.zuenderStreu = FLAK.zuenderStreuSperr = FLAK.zuenderStreuKugel = 0;
  try { return fn(); } finally { FLAK.zuenderStreu = alt.a; FLAK.zuenderStreuSperr = alt.b; FLAK.zuenderStreuKugel = alt.c; }
};
/** Befehl auf Punkt p mit Zünder genau auf p (Strecke Mündung → p / v0). */
const befehlAuf = (p, zielId = 1) => ({ turmId: 0, zielId, punkt: { ...p }, feuer: true, toleranz: 0.0002, streuKugel: 0 });
const zuenderSetzen = (flak, befehle) => flak.tuerme.forEach((t, i) => { const b = befehle[i]; if (!b) return; const m = t.muendung;
  b.zuender = Math.hypot(b.punkt.x - m.x, b.punkt.y - m.y, b.punkt.z - m.z) / t.v0; });

// ---------- 1–4) Eine Batterie aus EINEM Zerleger auf dem Prüfstand ----------
const P = { x: -30 + 300, y: 500, z: 800 }; // ~900 m vor dem Turm (x −30)
const lauf1 = ohneStreu(() => {
  const flak = erstelleFlak({ startwert: 11, lafetten: [ZL] });
  flak.tuerme[0].streuung = 0;
  const befehle = [befehlAuf(P)];
  const zerl = [], det = [], schuesse = [], felder = { zuenderSinkt: true, vorher: null };
  for (let i = 0; i < 60 * 6; i++) {
    befehle[0].feuer = i < 60 * 3; zuenderSetzen(flak, befehle);
    flak.schritt(DT, befehle, []);
    const E = flak.ereignisse;
    for (const s of E.schuesse) schuesse.push({ i, rohr: s.rohr, sorte: s.sorte });
    for (const e of E.zerlegungen) zerl.push({ i, pos: { ...e.pos }, richtung: { ...e.richtung }, vel: { ...e.vel }, turmIndex: e.turmIndex, turmId: e.turmId, gruppe: e.gruppe });
    for (const d of E.detonationen) det.push({ i, pos: { ...d.pos }, vel: { ...d.vel }, sorte: d.sorte, gruppe: d.gruppe, gewicht: d.gewicht });
    // geschosse.zuender: Restzeit fällt je Schritt um dt (erste aktive Granate verfolgen)
    const g = flak.geschosse; let k = -1;
    for (let j = 0; j < g.max; j++) if (g.aktiv[j] && g.sorte[j] === SORTE_ZERLEGER) { k = j; break; }
    if (k >= 0) { if (felder.vorher && felder.vorher.k === k && Math.abs(felder.vorher.z - g.zuender[k] - DT) > 1e-4) felder.zuenderSinkt = false; felder.vorher = { k, z: g.zuender[k] }; }
  }
  return { flak, zerl, det, schuesse, felder };
});
{
  const { flak, zerl, det, schuesse } = lauf1;
  const proGruppe = new Map();
  for (const d of det) { if (!proGruppe.has(d.gruppe)) proGruppe.set(d.gruppe, []); proGruppe.get(d.gruppe).push(d); }
  const anz = zerl.map((e) => (proGruppe.get(e.gruppe) ?? []).length);
  const alleSorte8 = det.every((d) => d.sorte === SORTE_TEIL), gruppenFremd = [...proGruppe.keys()].filter((g) => !zerl.some((e) => e.gruppe === g)).length;
  zeile('1) Granaten 3 s Feuer (erster Schuss nach dem Richten): Schüsse / Zerlegungen / Detonationen je Granate (Sorte 8, gleiche gruppe)', `≥ 8, gleich / alle ${TEILE_ANZAHL}`,
    `${schuesse.length} / ${zerl.length} / ${[...new Set(anz)].join(',')} (Sorte 8: ${alleSorte8 ? 'ja' : 'nein'}, fremde Gruppen ${gruppenFremd})`,
    schuesse.length >= 8 && zerl.length === schuesse.length && anz.every((n) => n === TEILE_ANZAHL) && alleSorte8 && gruppenFremd === 0 && det.length === zerl.length * TEILE_ANZAHL);
  const ab = Math.max(...zerl.map((e) => Math.hypot(e.pos.x - P.x, e.pos.y - P.y, e.pos.z - P.z)));
  zeile('1) Zerlegepunkt ohne Streuung: größter Abstand zum Befehlspunkt', '< 1 m', `${ab.toFixed(3)} m`, ab < 1);
  zeile('1) Granate selbst: keine Detonation/Treffer der Sorte 7, verworfen', '0 / 0', `${det.filter((d) => d.sorte === SORTE_ZERLEGER).length} / ${flak.geschosse.verworfen}`,
    det.every((d) => d.sorte !== SORTE_ZERLEGER) && flak.geschosse.verworfen === 0);

  // 2) Fächermaße: jedes Teil exakt nach Kegel und Teilzünder; Azimut 60° geteilt
  const T = WAFFEN_TYP.zerleger.teil;
  let fehlerMax = 0, azFehler = 0, oMax = 0, laengsSum = 0, laengsN = 0, querAussen = [], querInnen = [], laengsAlle = [];
  for (const e of zerl) {
    const ds = proGruppe.get(e.gruppe), f = e.richtung, vt = Math.hypot(e.vel.x, e.vel.y, e.vel.z) * T.k;
    const soll = []; for (let n = 0; n < T.anzahl; n++) { const kg = n & 1 ? T.kegelAussen : T.kegelInnen, s = T.schritte[n % T.schritte.length] * DT;
      soll.push({ l: vt * Math.cos(kg) * s, q: vt * Math.sin(kg) * s, aussen: !!(n & 1) }); }
    const quer = [];
    for (const d of ds) {
      const rx = d.pos.x - e.pos.x, ry = d.pos.y - e.pos.y, rz = d.pos.z - e.pos.z, l = rx * f.x + ry * f.y + rz * f.z;
      const qx = rx - l * f.x, qy = ry - l * f.y, qz = rz - l * f.z, q = Math.hypot(qx, qy, qz);
      let best = Infinity, bi = -1; soll.forEach((s, k) => { const w = Math.hypot(s.l - l, s.q - q); if (w < best) { best = w; bi = k; } });
      fehlerMax = Math.max(fehlerMax, best); soll[bi].l = NaN; // jeder Sollplatz nur einmal
      (bi & 1 ? querAussen : querInnen).push(q); laengsAlle.push(l); laengsSum += l; laengsN++;
      quer.push({ x: qx, y: qy, z: qz, q });
    }
    // Azimut: Winkel zwischen den Querrichtungen sind Vielfache von 60°
    for (let a = 0; a < quer.length; a++) for (let b = a + 1; b < quer.length; b++) {
      const A = quer[a], B = quer[b], w = Math.acos(Math.max(-1, Math.min(1, (A.x * B.x + A.y * B.y + A.z * B.z) / (A.q * B.q)))) * 180 / Math.PI;
      azFehler = Math.max(azFehler, Math.abs(w - 60 * Math.round(w / 60)));
      oMax = Math.max(oMax, Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z));
    }
  }
  const F = zerlegerFaecher(WAFFEN_TYP.zerleger.v0), mw = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  zeile('2) Teil-Zündorte gegen Sollwert (Kegel 12°/25° · Teilzünder 15/18/21 Schritte · k 0,45) — größter Fehler', '< 0,01 m', `${fehlerMax.toExponential(2)} m`, fehlerMax < 0.01);
  zeile('2) Azimut der Teile: Abweichung von 60°-Teilung', '< 0,01°', `${azFehler.toExponential(2)}°`, azFehler < 0.01);
  const vl = laengsSum / laengsN;
  zeile('2) Fächer: Vorlauf (Mittel längs) / zerlegerFaecher().vorlauf', '±3 %', `${f1(vl)} / ${f1(F.vorlauf)} m`, Math.abs(vl / F.vorlauf - 1) < 0.03);
  zeile('2) Fächer: Radius außen (Mittel) / .radius · innen (Mittel)', '±1 % · —', `${f1(mw(querAussen))} / ${f1(F.radius)} m · ${f1(mw(querInnen))} m`, Math.abs(mw(querAussen) / F.radius - 1) < 0.01);
  zeile('2) Fächer: Ø quer (größter Abstand zweier Teile) · Tiefe längs min–max (± .tiefe)', '80–150 m · —',
    `${f1(oMax)} m · ${f1(Math.min(...laengsAlle))}–${f1(Math.max(...laengsAlle))} m (±${f1(F.tiefe)})`, oMax >= 80 && oMax <= 150);

  // 3) Einzelrohr, Kadenz
  const abst = schuesse.slice(1).map((s, k) => s.i - schuesse[k].i);
  zeile('3) Einzelrohr: Rohr je Schuss / Abstand (Schritte) / Ereignis-Sorte', '0 / 20 / 7', `${[...new Set(schuesse.map((s) => s.rohr))]} / ${[...new Set(abst)]} / ${[...new Set(schuesse.map((s) => s.sorte))]}`,
    schuesse.every((s) => s.rohr === 0 && s.sorte === SORTE_ZERLEGER) && abst.every((a) => a === WAFFEN_TYP.zerleger.schussAbstand));
  // 4) Ereignisfelder
  const e0 = zerl[0], d0 = det[0];
  const richtOk = Math.abs(Math.hypot(e0.richtung.x, e0.richtung.y, e0.richtung.z) - 1) < 1e-9 && Math.abs(Math.hypot(e0.vel.x, e0.vel.y, e0.vel.z) - WAFFEN_TYP.zerleger.v0) < 1e-6;
  const dvOk = det.every((d) => Math.abs(Math.hypot(d.vel.x, d.vel.y, d.vel.z) - WAFFEN_TYP.zerleger.v0 * WAFFEN_TYP.zerleger.teil.k) < 1e-6);
  zeile('4) Ereignisse: zerlegung richtung (Einheit) + vel (950) + turmIndex/turmId · Detonation vel (= Teiltempo) + gewicht · zuender sinkt je Schritt um dt',
    'ja · ja · ja', `${richtOk && e0.turmIndex === 0 && e0.turmId === ZL.id ? 'ja' : 'nein'} · ${dvOk && d0.gewicht === WAFFEN_TYP.zerleger.gewicht ? 'ja' : 'nein'} · ${lauf1.felder.zuenderSinkt ? 'ja' : 'nein'}`,
    richtOk && e0.turmIndex === 0 && e0.turmId === ZL.id && dvOk && d0.gewicht === WAFFEN_TYP.zerleger.gewicht && lauf1.felder.zuenderSinkt);
}

// ---------- 5) Gleichlauf + Neustart ----------
function sperrLauf(flak, takte) {
  const befehle = flak.tuerme.map((t, k) => ({ turmId: t.id, zielId: null, feuer: true, toleranz: 0.05, streuKugel: 120, streuTiefe: 150,
    punkt: { x: (k - 1) * 200, y: 600, z: 1200 } }));
  for (let i = 0; i < takte; i++) flak.schritt(DT, befehle, []);
  return flak.pruefsumme();
}
{
  const laf = [ZL, LABOR_LAFETTEN.filter((l) => l.art === 'zerleger')[1]];
  const a = sperrLauf(erstelleFlak({ startwert: 5, lafetten: laf }), 1200), b = sperrLauf(erstelleFlak({ startwert: 5, lafetten: laf }), 1200);
  const c = sperrLauf(erstelleFlak({ startwert: 6, lafetten: laf }), 1200);
  zeile('5) Gleichlauf: 2 Zerleger 20 s Sperrfeuer, Prüfsumme zweimal / anderer Startwert', 'gleich / anders', `${a} / ${b} / ${c}`, a === b && a !== c);
  // Neustart = frisch (ganzer Zustand, Lehre R22): nach 10 s Feuer zurücksetzen, dann gegen eine frische Instanz
  const alt = erstelleFlak({ startwert: 5, lafetten: laf }); sperrLauf(alt, 600); alt.zuruecksetzen();
  const neu = erstelleFlak({ startwert: 5, lafetten: laf });
  const bild = (f) => JSON.stringify({ g: Object.fromEntries(Object.entries(f.geschosse).map(([k, v]) => [k, ArrayBuffer.isView(v) ? Array.from(v) : v])),
    s: Object.fromEntries(Object.entries(f.splitter).map(([k, v]) => [k, ArrayBuffer.isView(v) ? Array.from(v) : v])),
    t: f.tuerme.map((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'rnd' && k !== 'lafette' && k !== 'sperrzonen'))),
    e: Object.fromEntries(Object.entries(f.ereignisse).map(([k, v]) => [k, v.length])) });
  const gleichDirekt = bild(alt) === bild(neu);
  const h1 = sperrLauf(alt, 1200), h2 = sperrLauf(neu, 1200);
  zeile('5) Neustart: ganzer Zustand direkt nach zuruecksetzen() | Prüfsumme weitere 20 s = frische Instanz', 'gleich | gleich', `${gleichDirekt ? 'gleich' : 'ANDERS'} | ${h1} / ${h2}`, gleichDirekt && h1 === h2);
}

// ---------- 6) Labor mit allen Typen: Pools, Rechenzeit ----------
function laborLauf(modus, takte, vorrat) {
  const drohnen = erstelleZieldrohnen({ startwert: 101 }), ki = erstelleTurmKi({ startwert: 202, lafetten: LABOR_LAFETTEN });
  const flak = erstelleFlak({ startwert: 303, lafetten: LABOR_LAFETTEN, vorrat });
  const befehl = { modus, feuerFrei: true, schirmAbstand: 800 };
  let gMax = 0, sMax = 0, ms = 0, schuesse = [0, 0, 0, 0, 0, 0, 0, 0, 0], det = 0, abschuesse = 0;
  for (let i = 0; i < takte; i++) {
    const d = drohnen.schritt(DT, flak.ereignisse); abschuesse += d?.abschuesse?.length ?? 0;
    const befehle = ki.schritt(DT, befehl, drohnen.ziele, flak.tuerme);
    const a = performance.now(); flak.schritt(DT, befehle, drohnen.ziele); ms += performance.now() - a;
    for (const s of flak.ereignisse.schuesse) schuesse[s.sorte]++;
    det += flak.ereignisse.detonationen.length;
    gMax = Math.max(gMax, flak.geschosse.anzahlAktiv); sMax = Math.max(sMax, flak.splitter.anzahlAktiv);
  }
  return { flak, gMax, sMax, ms: ms / takte, schuesse, det, abschuesse };
}
{
  const TAKTE = 5 * 60 * 60;
  for (const modus of ['sperrfeuer', 'zielfeuer']) {
    const r = laborLauf(modus, TAKTE, LABOR_VORRAT), g = r.flak.geschosse;
    zeile(`6) Labor alle Typen 5 min ${modus} (Vorrat ${LABOR_VORRAT.geschosse}/${LABOR_VORRAT.splitter}): Spitze Geschosse / Splitter · verworfen · überschrieben`,
      '≤ 75 % · 0 · 0', `${r.gMax} / ${r.sMax} · ${g.verworfen} (Teile ${g.teileVerworfen}) · ${r.flak.splitter.ueberschrieben}`,
      g.verworfen === 0 && r.flak.splitter.ueberschrieben === 0 && r.gMax <= 0.75 * LABOR_VORRAT.geschosse && r.sMax <= 0.75 * LABOR_VORRAT.splitter);
    zeile(`6) … Schüsse je Sorte 0/1 · 2/3 · 4 · 7 | Zerlegungen · Teile | Detonationen | Abschüsse | ms/Schritt (Flak)`, '—',
      `${r.schuesse[0]}/${r.schuesse[1]} · ${r.schuesse[2]}/${r.schuesse[3]} · ${r.schuesse[4]} · ${r.schuesse[7]} | ${g.zerlegungen} · ${g.teile} | ${r.det} | ${r.abschuesse} | ${r.ms.toFixed(3)}`,
      r.schuesse[7] > 0 && g.teile === g.zerlegungen * TEILE_ANZAHL && r.ms < 0.5);
  }
  const alt = laborLauf('sperrfeuer', 60 * 60, null);
  zeile('6) Gegenprobe: dieselbe Last mit den Prüfstand-Vorräten 256/96 (1 min) — verworfen · überschrieben', '> 0 (darum LABOR_VORRAT)',
    `${alt.flak.geschosse.verworfen} · ${alt.flak.splitter.ueberschrieben}`, alt.flak.geschosse.verworfen + alt.flak.splitter.ueberschrieben > 0, false);
}

// ---------- 7) Mindestabstand 150 m am Schiff, auch für die Teile ----------
{
  const BW = SCHIFFSDATEN.bollwerk;
  const { lafetten: roh, hindernisse } = schiffsLafetten(BW);
  // Messhilfe: alle Flak-Türme des Bollwerks als Zerleger (Einzelrohr-Mündung) — die echten Plätze baut der Schiffbauer
  const lafetten = roh.map((l) => (l.typ === 'flak' ? { ...l, typ: 'zerleger', muendungen: muendungenFuer('zerleger', l.s) } : l));
  const flak = erstelleFlak({ startwert: 71, lafetten, schiff: { hindernisse, rumpf: (l) => rumpfSperre(l, BW.teile) } });
  const ang = 0.7, q = { x: 0, y: Math.sin(ang / 2), z: 0, w: Math.cos(ang / 2) }, vs = { x: 0, y: 0, z: 300 }, pos = { x: 0, y: 0, z: 0 };
  const befehle = flak.tuerme.map((t, k) => ({ turmId: t.id, zielId: null, feuer: t.typ === 'zerleger', toleranz: 0.05, streuKugel: 0,
    punkt: { x: (t.lafette.x > 0 ? 1 : -1) * 70, y: (t.lafette.oben === false ? -1 : 1) * 70, z: t.lafette.z + 10 * k } }));
  let minT = Infinity, minZ = Infinity, nT = 0, nZ = 0;
  for (let i = 0; i < 900; i++) {
    pos.z += vs.z * DT; flak.setzeRahmen({ pos, rot: q, vel: vs });
    zuenderSetzen(flak, befehle);
    flak.schritt(DT, befehle, []);
    // WARUM + |vs|·dt: das Schiff steht am Schrittende, gezündet wird im Bruch des Schritts (Test 22 in waffen.mjs)
    for (const d of flak.ereignisse.detonationen) if (d.sorte === SORTE_TEIL) { nT++; minT = Math.min(minT, Math.hypot(d.pos.x - pos.x, d.pos.y - pos.y, d.pos.z - pos.z) + 300 * DT); }
    for (const e of flak.ereignisse.zerlegungen) { nZ++; minZ = Math.min(minZ, Math.hypot(e.pos.x - pos.x, e.pos.y - pos.y, e.pos.z - pos.z) + 300 * DT); }
  }
  zeile('7) Am Schiff (Befehle 70 m neben dem Rumpf): kleinster Abstand Zerlegepunkt / Teil-Zündort zur Schiffsmitte',
    '≥ 150 m / ≥ 150 m', `${f1(minZ)} / ${f1(minT)} m (${nZ} Zerl., ${nT} Teile, ${flak.geschosse.teilAbstand} Teilzünder verlängert)`,
    nZ > 20 && flak.geschosse.teile === nZ * TEILE_ANZAHL && flak.geschosse.teileVerworfen === 0 && minZ >= 150 - 1e-6 && minT >= 150 - 1e-6);
  // Gezielter Fall: Granate fliegt 151 m neben der Schiffsmitte vorbei (ruhendes Schiff), die nach innen gerichteten
  // Teile kämen bis ~110 m an die Mitte → sie zünden beim Eintritt in die 150-m-Kugel.
  const L = { ...ZL, id: 0, x: 151, y: 0, z: -400, gier: [0, Math.PI] };
  const f2 = erstelleFlak({ startwert: 5, lafetten: [L], schiff: { hindernisse: [L], rumpf: null, mitte: { x: 0, y: 0, z: 0 } } });
  const b2 = [{ turmId: 0, zielId: 1, punkt: { x: 151, y: L.zapfen.y, z: -60 }, feuer: true, toleranz: 0.001, streuKugel: 0 }];
  let m2 = Infinity, n2 = 0, innen = 0;
  ohneStreu(() => { f2.tuerme[0].streuung = 0;
    for (let i = 0; i < 60 * 4; i++) { f2.setzeRahmen({ pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 } });
      zuenderSetzen(f2, b2); b2[0].feuer = i < 120; f2.schritt(DT, b2, []);
      for (const d of f2.ereignisse.detonationen) { n2++; const r = Math.hypot(d.pos.x, d.pos.y, d.pos.z); m2 = Math.min(m2, r); if (r < 150.5) innen++; } } });
  zeile('7) Gezielt: Granate 151 m an der Schiffsmitte vorbei — kleinster Teil-Zündort · Teilzünder angepasst · Teile genau auf der Kugel',
    '≥ 150 m · > 0 · > 0', `${f1(m2, 2)} m (${n2} Teile) · ${f2.geschosse.teilAbstand} · ${innen}`, n2 > 0 && m2 >= 150 - 1e-6 && f2.geschosse.teilAbstand > 0 && innen > 0);
}

// ---------- 8) Schaden einer Granate ----------
/** Eine Granate aus `laf` mit Zerlege-/Zündpunkt p; Ziel (r 6, ortsfest) an zielPos; Summe aller Treffer in 3 s. */
function einSchuss(laf, p, zielPos, panzer = 0, zielId = null) {
  return ohneStreu(() => {
    const flak = erstelleFlak({ startwert: 3, lafetten: [laf] }); flak.tuerme[0].streuung = 0;
    const z = { id: 1, pos: { ...zielPos }, vorPos: { ...zielPos }, vel: { x: 0, y: 0, z: 0 }, r: 6, hp: 1e9, hpMax: 1e9, aktiv: true, panzer };
    const befehle = [befehlAuf(p, zielId)]; let geschossen = false, schaden = 0;
    for (let i = 0; i < 60 * 8; i++) {
      befehle[0].feuer = !geschossen; zuenderSetzen(flak, befehle);
      flak.schritt(DT, befehle, [z]);
      if (flak.ereignisse.schuesse.length) geschossen = true;
      for (const t of flak.ereignisse.treffer) schaden += t.schaden;
    }
    return schaden;
  });
}
{
  const F = zerlegerFaecher(), m = ZL, d = Math.hypot(P.x - m.x, P.y - m.y, P.z - m.z);
  const f = { x: (P.x - m.x) / d, y: (P.y - m.y) / d, z: (P.z - m.z) / d };
  // Querachse ⊥ f (waagrecht)
  const ql = Math.hypot(f.z, f.x), qa = { x: f.z / ql, y: 0, z: -f.x / ql };
  const mitte = { x: P.x + f.x * F.vorlauf, y: P.y + f.y * F.vorlauf, z: P.z + f.z * F.vorlauf };
  const neben = (w) => ({ x: mitte.x + qa.x * w, y: mitte.y + qa.y * w, z: mitte.z + qa.z * w });
  const w = [0, 30, F.radius, 100].map((x) => einSchuss(ZL, P, neben(x)));
  const wp = einSchuss(ZL, P, neben(0), 0.5);
  // Gatling-Sperrgranate (Sorte 3, Labor-Gatling) mit Zündpunkt = Ziel-Mitte und 30 / 54 / 100 m daneben
  const gP = mitte, gw = [0, 30, F.radius, 100].map((x) => einSchuss(GL, gP, neben(x)));
  zeile('8) Schaden EINER Zerleger-Granate, Ziel in der Fächermitte / 30 m / Fächerrand / 100 m quer', '> 0 … , Rand ≥ 30 % Mitte',
    w.map((x) => f1(x)).join(' / ') + ' HP', w[0] > 0 && w[2] >= 0.3 * w[0]);
  zeile('8) Panzerung 0,5: Schaden Mitte mit / ohne', '× 0,5', `${f1(wp, 2)} / ${f1(w[0], 2)} = ${(wp / w[0]).toFixed(4)}`, Math.abs(wp / w[0] - 0.5) < 1e-9);
  // Wirkvolumen: ∫ Schaden dV einer Granate (Gitter aus ortsfesten Zielen, 15 m Abstand — Schaden ist je Ziel unabhängig)
  const volumen = (laf, p, mitteW) => ohneStreu(() => {
    const fl = erstelleFlak({ startwert: 3, lafetten: [laf] }); fl.tuerme[0].streuung = 0;
    const A = 15, H = 165, ziele = []; let id = 1;
    for (let x = -H; x <= H; x += A) for (let y = -H; y <= H; y += A) for (let z = -H; z <= H; z += A) {
      const q = { x: mitteW.x + x, y: mitteW.y + y, z: mitteW.z + z }; ziele.push({ id: id++, pos: q, vorPos: { ...q }, vel: { x: 0, y: 0, z: 0 }, r: 6, hp: 1e9, hpMax: 1e9, aktiv: true }); }
    const b = [befehlAuf(p, null)]; let geschossen = false, summe = 0;
    for (let i = 0; i < 60 * 8; i++) { b[0].feuer = !geschossen; zuenderSetzen(fl, b); fl.schritt(DT, b, ziele);
      if (fl.ereignisse.schuesse.length) geschossen = true; for (const t of fl.ereignisse.treffer) summe += t.schaden; }
    return summe * A * A * A; // HP · m³
  });
  const vz = volumen(ZL, P, mitte), vg = volumen(GL, mitte, mitte);
  zeile('8) Wirkvolumen ∫ Schaden dV je Granate Zerleger / Gatling-Sperr · je Turm und s (×3 / ×36) · Verhältnis', '—',
    `${(vz / 1e6).toFixed(2)} / ${(vg / 1e6).toFixed(3)} Mio. HP·m³ · ${(3 * vz / 1e6).toFixed(1)} / ${(36 * vg / 1e6).toFixed(1)} · ${(3 * vz / (36 * vg)).toFixed(2)}`, vz > 0 && vg > 0);
  zeile('8) Bezug: EINE Gatling-Sperrgranate (Sorte 3, × 0,2) am Punkt / 30 m / 54 m / 100 m · Zerleger-Turm 3/s gegen Gatling 36/s (Mitte, HP/s)', '—',
    gw.map((x) => f1(x, 2)).join(' / ') + ` HP · ${f1(3 * w[0])} gegen ${f1(36 * gw[0])} HP/s (Fächerrand ${f1(3 * w[2])} gegen ${f1(36 * gw[2])})`, true);
}

// ---------- 9) Labor-Gatling + Zündergrenze ohne Schiff ----------
{
  const flak = erstelleFlak({ startwert: 9, lafetten: [GL] }), t = flak.tuerme[0];
  const befehle = [{ turmId: GL.id, zielId: null, punkt: { x: GL.x, y: 500, z: 900 }, feuer: true, toleranz: 0.05, streuKugel: 0 }];
  let schuesse = 0; const sorten = new Set(), rohre = [];
  for (let i = 0; i < 60 * 4; i++) { zuenderSetzen(flak, befehle); flak.schritt(DT, befehle, []);
    if (i >= 120) for (const s of flak.ereignisse.schuesse) { schuesse++; sorten.add(s.sorte); rohre.push(s.rohr); } }
  const wechsel = rohre.every((r, k) => k === 0 || r !== rohre[k - 1]);
  zeile('9) Labor-Gatling (ohne Schiff): gatling / spin / Schuss/s (2 s nach Anlauf) / Sorte / Rohre abwechselnd', 'ja / 1 / 36 / 3 / ja',
    `${t.gatling ? 'ja' : 'nein'} / ${t.spin} / ${f1(schuesse / 2)} / ${[...sorten]} / ${wechsel ? 'ja' : 'nein'}`,
    t.gatling && t.spin === 1 && Math.abs(schuesse / 2 - 36) <= 1 && sorten.size === 1 && sorten.has(3) && wechsel);
  // Zündergrenze: Reichweite 6000 m, Punkt 5000 m — Hauptbatterie und Zerleger erreichen ihn, der alte Zwilling nicht (4 s)
  const weit = (laf) => ohneStreu(() => {
    const fl = erstelleFlak({ startwert: 9, lafetten: [laf] }); fl.setzeReichweite(6000); fl.tuerme[0].streuung = 0;
    const p = { x: laf.x, y: 2500, z: laf.z + 4330 }, b = [{ turmId: laf.id, zielId: null, punkt: p, feuer: true, toleranz: 0.01, streuKugel: 0 }];
    let weiteste = 0;
    for (let i = 0; i < 60 * 12; i++) { zuenderSetzen(fl, b); b[0].feuer = i < 60 * 4; fl.schritt(DT, b, []);
      for (const d of fl.ereignisse.detonationen) if (d.sorte !== SORTE_TEIL) weiteste = Math.max(weiteste, Math.hypot(d.pos.x - laf.x, d.pos.y, d.pos.z - laf.z));
      for (const e of fl.ereignisse.zerlegungen) weiteste = Math.max(weiteste, Math.hypot(e.pos.x - laf.x, e.pos.y, e.pos.z - laf.z)); }
    return weiteste;
  });
  const ws = weit(SL), wz = weit(ZL), ww = weit(ZW);
  zeile('9) Ohne Schiff, Reichweite 6000 m, Punkt 5000 m: weitester Zünd-/Zerlegeort Hauptbatterie / Zerleger / alter Zwilling', '≈ 5000 / ≈ 5000 / ≈ 4400 (4 s)',
    `${f1(ws, 0)} / ${f1(wz, 0)} / ${f1(ww, 0)} m`, Math.abs(ws - 5000) < 30 && Math.abs(wz - 5000) < 30 && Math.abs(ww - 4400) < 30);
}

const dauer = (performance.now() - t0) / 1000;
zeile('Dauer der ganzen Datei', '≤ 90 s', `${f1(dauer)} s`, dauer <= 90, false);
console.table(zeilen);
if (harte) { console.log(`zerleger.mjs: ${harte} FEHLER`); process.exit(1); }
console.log('zerleger.mjs: alles ok');
