// ZWECK: Prüfungen der Flak-Grafik R40 ohne Browser (`node tests/flakgrafik.mjs`) — Lichtsetzer, Runde 40.
//   1) Zerleger mit NACHGESTELLTEN Ereignissen (Feldnamen nach Protokoll R40, die Sim liefert sie erst nach dem Merge):
//      Schuss Sorte 7 → Einzelrohr-Rückstoß, kein Hauptbatterie-Rauch; Zerlegung → Blitz/Puff/Funken; 6 Teil-Detonationen
//      (Sorte 8) → genau 1 + 6 Wolken je Granate (keine Zusatz-Explosionen); Teil-Spuren (geschosse.sorte 8) immer sichtbar,
//      auch wenn der Spur-Vorrat voll mit Gatling-Spuren ist (Reserve); ohne Feld `vel`/`gruppe` robust.
//   2) Funken mit eigenem Zufall: Rauch-Puffer mit funken 0 und 3 bitgleich (die rnd-Folge der Wolken bleibt).
//   3) Zerleger-Effekte verschieben die übrigen Wolken nicht (Saat-Werte der Gatling-Wolken bleiben erhalten).
//   4) Vorräte: überschrieben 0, Funken verdrängt 0; Draw-Calls der Flak-Grafik 4 (Rauch, Glühen, Funken, Spur).
//   5) Rumpf-Licht: Ruf an scene.userData.setzeFlakLicht, Stärke > 0 nahe am Schiff, klingt nach dem Feuer ab;
//      renderer.flakLichtWerte: Stärke 0 = Stimmungswerte exakt, Stärke 1 = wärmer und zur Glut gedreht.
//   6) Shader-Optionen: alte Varianten unverändert (Raketen/Angreifer), neue Uniforms nur mit Option; Regler-Standards.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import * as THREE from 'three';
import { readFileSync, readdirSync } from 'node:fs';
import { erstelleFlakGrafik, GRAFIK_REGLER } from '../src/grafik/waffen/flakgrafik.js';
import { rauchMaterial, gluehMaterial, spurMaterial } from '../src/grafik/waffen/shader.js';
import { flakLichtWerte, STIMMUNGEN, FLAK_LICHT } from '../src/grafik/renderer.js';
import { erstelleFlak } from '../src/sim/waffen/flak.js';
import { LAFETTEN } from '../src/sim/waffen/lafetten.js';

const DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
globalThis.innerHeight = 1080;

/** Nachgestellte Flak mit einem Zerleger-Turm (Index 0) und einem Gatling-Turm (Index 1): Pool + Ereignisse von Hand. */
function falscheFlak(max = 1200) {
  const gs = { max, aktiv: new Uint8Array(max), leucht: new Uint8Array(max), sorte: new Uint8Array(max), alter: new Float32Array(max),
    pos: new Float64Array(max * 3), vorPos: new Float64Array(max * 3), vel: new Float64Array(max * 3) };
  const t = (typ) => ({ typ, gier: 0, vorGier: 0, nick: 0.3, vorNick: 0.3, spin: 0 });
  return { tuerme: [t('zerleger'), t('flak')], geschosse: gs, rahmen: { aktiv: false },
    ereignisse: { schuesse: [], detonationen: [], einschlaege: [], zerlegungen: [] } };
}
const leeren = (e) => { e.schuesse.length = 0; e.detonationen.length = 0; e.einschlaege.length = 0; e.zerlegungen.length = 0; };
function modelle() {
  return [{ drehkranz: new THREE.Object3D(), wiege: new THREE.Object3D(), rohre: [new THREE.Object3D()], muendungen: [new THREE.Object3D()], buendel: [] },
    { drehkranz: new THREE.Object3D(), wiege: new THREE.Object3D(), rohre: [new THREE.Object3D(), new THREE.Object3D()], buendel: [new THREE.Object3D(), new THREE.Object3D()] }];
}
const kamera = () => { const c = new THREE.PerspectiveCamera(55, 16 / 9, 1, 60000); c.position.set(0, 50, -300); c.lookAt(0, 300, 900); c.updateMatrixWorld(); return c; };

// ---------- 1) Zerleger ----------
{
  const scene = new THREE.Scene(), flak = falscheFlak(), M = modelle();
  const grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: M });
  grafik.regler.spurImmer = false; // Teile müssen auch ohne „Leuchtspur dauerhaft“ zu sehen sein
  const e = flak.ereignisse;
  // a) Schuss Sorte 7: Einzelrohr-Rückstoß, Blitz, KEIN Hauptbatterie-Rauch (Sorte 7 ≥ 4 darf nicht in den schweren Zweig)
  e.schuesse.push({ pos: { x: 0, y: 3, z: 5 }, richtung: { x: 0, y: 0.3, z: 0.95 }, turmIndex: 0, turmId: 17, rohr: 0, sorte: 7 });
  grafik.nachSchritt(flak); leeren(e);
  let rueckMax = 0, gluehen0 = 0, wolken0 = 0;
  for (let i = 0; i < 6; i++) { grafik.aktualisiere(flak, 1, DT, i * DT, null); rueckMax = Math.max(rueckMax, -M[0].rohre[0].position.z);
    gluehen0 = Math.max(gluehen0, grafik.zaehler.gluehen); wolken0 = Math.max(wolken0, grafik.zaehler.wolken); }
  zeile('Zerleger-Schuss (Sorte 7): Rückstoß Einzelrohr / Mündungsblitz / Rauch (erst jeder 2. Schuss)', '0,9–1,1 m / 1 / 0',
    `${rueckMax.toFixed(2)} m / ${gluehen0} / ${wolken0}`, rueckMax > 0.9 && rueckMax <= 1.1 && gluehen0 === 1 && wolken0 === 0);

  // b) Zerlegung + 6 Teile (Pool) + 6 Teil-Detonationen 18 Schritte später → Wolken je Granate
  for (let i = 0; i < 120; i++) grafik.aktualisiere(flak, 1, DT, 0, null); // Mündungseffekte ausklingen lassen
  const Z = { x: 100, y: 400, z: 900 }, gs = flak.geschosse;
  e.zerlegungen.push({ pos: Z, richtung: { x: 0, y: 0, z: 1 }, vel: { x: 0, y: 0, z: 950 }, turmIndex: 0, turmId: 17 });
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, j = (500 + k) * 3; gs.aktiv[500 + k] = 1; gs.sorte[500 + k] = 8; gs.alter[500 + k] = 0;
    gs.vel[j] = Math.cos(a) * 90; gs.vel[j + 1] = Math.sin(a) * 90; gs.vel[j + 2] = 420;
    gs.pos[j] = gs.vorPos[j] = Z.x; gs.pos[j + 1] = gs.vorPos[j + 1] = Z.y; gs.pos[j + 2] = gs.vorPos[j + 2] = Z.z; }
  let teilMax = 0, funkenMax = 0, belegtMax = 0, laengeMax = 0;
  for (let s = 0; s < 18; s++) {
    grafik.nachSchritt(flak); leeren(e);
    for (let k = 0; k < 6; k++) { const i = 500 + k, j = i * 3; gs.alter[i]++; for (let c = 0; c < 3; c++) { gs.vorPos[j + c] = gs.pos[j + c]; gs.pos[j + c] += gs.vel[j + c] * DT; } }
    grafik.aktualisiere(flak, 0.5, DT, s * DT, null);
    teilMax = Math.max(teilMax, grafik.zaehler.teilSpuren); funkenMax = Math.max(funkenMax, grafik.zaehler.funken);
    const A = scene.getObjectByName('flak-spur').geometry.attributes;
    for (let n = 0; n < grafik.zaehler.spuren; n++) laengeMax = Math.max(laengeMax, Math.hypot(A.aKopf.array[n * 3] - A.aSchweif.array[n * 3],
      A.aKopf.array[n * 3 + 1] - A.aSchweif.array[n * 3 + 1], A.aKopf.array[n * 3 + 2] - A.aSchweif.array[n * 3 + 2]));
  }
  const nachZerlegung = grafik.zaehler.belegt;
  for (let k = 0; k < 6; k++) { const i = 500 + k, j = i * 3; gs.aktiv[i] = 0;
    // abwechselnd mit und ohne vel/gruppe (Robustheit: die Felder sind optional)
    e.detonationen.push(k % 2 ? { pos: { x: gs.pos[j], y: gs.pos[j + 1], z: gs.pos[j + 2] }, sorte: 8, gewicht: 0.8, streu: 0, art: 'zeit' }
      : { pos: { x: gs.pos[j], y: gs.pos[j + 1], z: gs.pos[j + 2] }, sorte: 8, gewicht: 0.8, streu: 0, art: 'zeit', vel: { x: gs.vel[j], y: gs.vel[j + 1], z: gs.vel[j + 2] }, gruppe: 1 }); }
  grafik.nachSchritt(flak); leeren(e);
  for (let s = 0; s < 3; s++) { grafik.aktualisiere(flak, 1, DT, 0, null); belegtMax = Math.max(belegtMax, grafik.zaehler.belegt); funkenMax = Math.max(funkenMax, grafik.zaehler.funken); }
  zeile('Zerlegung: Teil-Spuren (Sorte 8, spurImmer aus) / längste Spur / Wolken nach Zerlegung / nach 6 Teil-Det. (je Granate)', '6 / ≤ 9 m / 1 / 7',
    `${teilMax} / ${laengeMax.toFixed(1)} m / ${nachZerlegung} / ${belegtMax}`, teilMax === 6 && laengeMax <= 9.001 && laengeMax > 3 && nachZerlegung === 1 && belegtMax === 7);
  zeile('Zerlegung + Teil-Detonationen: Funken (Kegel + Teile) / Zähler zerlegungen / überschrieben', '> 40 / 1 / 0',
    `${funkenMax} / ${grafik.zaehler.zerlegungen} / ${grafik.zaehler.ueberschrieben}`, funkenMax > 40 && grafik.zaehler.zerlegungen === 1 && grafik.zaehler.ueberschrieben === 0);

  // c) Reserve: Pool voller Leuchtspur-Granaten (1100 aktiv, echt, Sorte 0 — jede wird gezeichnet) + 6 Teile → Teile trotzdem da
  for (let i = 0; i < 1100; i++) { const j = i * 3; gs.aktiv[i] = 1; gs.leucht[i] = 1; gs.sorte[i] = 0; gs.alter[i] = 40; gs.vel[j + 2] = 1000;
    gs.pos[j] = gs.vorPos[j] = i; gs.pos[j + 2] = 600; gs.vorPos[j + 2] = 583; }
  for (let k = 0; k < 6; k++) { const i = 1110 + k, j = i * 3; gs.aktiv[i] = 1; gs.sorte[i] = 8; gs.alter[i] = 5; gs.vel[j + 2] = 420; gs.pos[j + 2] = 900 + k; gs.vorPos[j + 2] = 893 + k; }
  e.zerlegungen.push({ pos: Z, richtung: { x: 0, y: 0, z: 1 }, turmIndex: 0 }); // ohne vel
  grafik.nachSchritt(flak); leeren(e);
  grafik.aktualisiere(flak, 1, DT, 0, null);
  zeile('Spur-Vorrat voll (1100 Leuchtspuren): Spuren gesamt / davon Teile (übrige ≥ 896 > 640 vor R40)', '902 / 6', `${grafik.zaehler.spuren} / ${grafik.zaehler.teilSpuren}`,
    grafik.zaehler.spuren === 902 && grafik.zaehler.teilSpuren === 6);
}

// ---------- 2) + 3) Zufall: Funken und Zerleger verschieben die rnd-Folge der Wolken nicht ----------
/** Prüfstand-Lauf (6 Zwillinge, echte Sim) → Rauch-Puffer am Ende; optional Funken-Regler und nachgestellte Zerlegungen. */
function rauchLauf(funken, mitZerleger) {
  const scene = new THREE.Scene();
  const M = LAFETTEN.map(() => ({ drehkranz: new THREE.Object3D(), wiege: new THREE.Object3D(), rohre: [new THREE.Object3D(), new THREE.Object3D()], buendel: [] }));
  const grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: M });
  grafik.regler.funken = funken; grafik.regler.fuellen = 0;
  const flak = erstelleFlak({ startwert: 71 });
  const bef = LAFETTEN.map((l) => ({ turmId: l.id, zielId: null, punkt: { x: 0, y: 500, z: 900 }, feuer: true, toleranz: 0.03, zuender: 1.6, streuKugel: 150 }));
  for (let i = 0; i < 300; i++) {
    flak.schritt(DT, bef, []);
    // WARUM leeren()/neu() statt neuer Liste (Prüfer R40): die Sim ruft im nächsten Schritt zerlegungen.leeren() auf —
    // ein ersetztes Array hat diese Methode nicht (TypeError, npm test brach hier ab)
    const Z = flak.ereignisse.zerlegungen; Z.leeren();
    if (mitZerleger && i % 20 === 0) {
      const e = Z.neu();
      e.pos.x = 0; e.pos.y = 500; e.pos.z = 700; e.richtung.x = 0; e.richtung.y = 0; e.richtung.z = 1;
      e.vel.x = 0; e.vel.y = 0; e.vel.z = 950; e.turmIndex = 0;
    }
    grafik.nachSchritt(flak); grafik.aktualisiere(flak, 1, DT, i * DT, null);
  }
  const A = scene.getObjectByName('flak-rauch').geometry.attributes, n = grafik.zaehler.wolken;
  return { pos: Array.from(A.aPos.array.slice(0, n * 3)), saat: Array.from(A.aSaat.array.slice(0, n)), radius: Array.from(A.aRadius.array.slice(0, n)), n, z: grafik.zaehler };
}
{
  const a = rauchLauf(0, false), b = rauchLauf(3, false);
  const gleich = a.n === b.n && a.pos.every((v, i) => Object.is(v, b.pos[i])) && a.saat.every((v, i) => Object.is(v, b.saat[i])) && a.radius.every((v, i) => Object.is(v, b.radius[i]));
  zeile('Funken 0 ↔ 3: Rauch-Puffer (Lage, Saat, Radius) bitgleich / Funken bei 3', 'gleich / > 0', `${gleich ? 'gleich' : 'ANDERS'} (${a.n} Wolken) / ${b.z.funken}`, gleich && b.z.funken > 0);
  const c = rauchLauf(1, true), satz = new Set(c.saat);
  const fehlt = rauchLauf(1, false).saat.filter((s) => !satz.has(s)).length;
  zeile('Zerlegungen dazu: Saat-Werte der übrigen Wolken bleiben erhalten (fehlende)', '0', `${fehlt} (mit Zerleger ${c.n} Wolken)`, fehlt === 0 && c.n > a.n);
  zeile('Vorräte im Prüfstand-Lauf: überschrieben / Funken verdrängt', '0 / 0', `${c.z.ueberschrieben} / ${c.z.funkenVerdraengt}`, c.z.ueberschrieben === 0 && c.z.funkenVerdraengt === 0);
}

// ---------- 4) Draw-Calls ----------
{
  const scene = new THREE.Scene(), grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: modelle() });
  const netze = []; scene.traverse((o) => { if (o.isMesh && o.name.startsWith('flak-')) netze.push(o.name); });
  zeile('Effekt-Netze der Flak-Grafik (Draw-Calls ohne Türme)', '4: rauch, gluehen, funken, spur', `${netze.length}: ${netze.map((n) => n.slice(5)).join(', ')}`,
    netze.length === 4 && netze.includes('flak-funken') && grafik.maxFunken === 12288);
}

// ---------- 5) Rumpf-Licht ----------
{
  const scene = new THREE.Scene(), flak = falscheFlak(16), rufe = [];
  scene.userData.setzeFlakLicht = (x, y, z, s) => rufe.push([x, y, z, s]);
  const grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: modelle() });
  flak.ereignisse.detonationen.push({ pos: { x: 0, y: 200, z: 200 }, sorte: 0, gewicht: 1, streu: 0, art: 'zeit' });
  grafik.nachSchritt(flak); leeren(flak.ereignisse);
  let max = 0, rx = 0, ry = 0, rz = 0;
  for (let i = 0; i < 300; i++) { grafik.aktualisiere(flak, 1, DT, i * DT, null); const r = rufe[rufe.length - 1]; if (r[3] > max) { max = r[3]; [rx, ry, rz] = r; } }
  const ende = rufe[rufe.length - 1][3], richtungOk = ry > 0.5 && rz > 0.5;
  zeile('Rumpf-Licht: Detonation 283 m schräg vor/über der Mitte → Spitze / Richtung (y, z) / nach 5 s', '> 0,05 / beide > 0,5 / < 0,001',
    `${max.toFixed(3)} / ${ry.toFixed(2)}, ${rz.toFixed(2)} / ${ende.toExponential(1)}`, max > 0.05 && richtungOk && ende < 1e-3 && rufe.length === 300);
  const basis = STIMMUNGEN.weltall.streu, aus = new THREE.HemisphereLight();
  const i0 = flakLichtWerte(basis, 0, 0, 1, 0, aus);
  const c0 = new THREE.Color(basis.oben), g0 = new THREE.Color(basis.unten);
  const exakt = i0 === basis.staerke && aus.color.equals(c0) && aus.groundColor.equals(g0) && aus.position.x === 0 && aus.position.y === 1 && aus.position.z === 0;
  const i1 = flakLichtWerte(basis, 0, 0, 1, 1, aus);
  const warm = aus.color.r / Math.max(aus.color.b, 1e-6) > 2 * (c0.r / c0.b), gedreht = aus.position.z > 0.3;
  const bodenGleich = Math.abs(aus.groundColor.r * i1 - g0.r * basis.staerke) < 1e-9;
  zeile('flakLichtWerte: Stärke 0 = Stimmung exakt | Stärke 1: wärmer, zur Glut gedreht, Boden gleich hell, Gesamtstärke', `ja | ja, ja, ja, ${(STIMMUNGEN.weltall.streu.staerke + FLAK_LICHT.staerke).toFixed(2)}`,
    `${exakt ? 'ja' : 'NEIN'} | ${warm ? 'ja' : 'nein'}, ${gedreht ? 'ja' : 'nein'}, ${bodenGleich ? 'ja' : 'nein'}, ${i1.toFixed(2)}`, exakt && warm && gedreht && bodenGleich && Math.abs(i1 - STIMMUNGEN.weltall.streu.staerke - FLAK_LICHT.staerke) < 1e-9);
}

// ---------- 6) Shader-Optionen + Regler ----------
{
  const r0 = rauchMaterial(), r1 = rauchMaterial({ blumenkohl: true }), g0 = gluehMaterial(), g1 = gluehMaterial({ hof: true, minPx: 1.5 });
  const gr = gluehMaterial({ minPx: 2, rand: [0, 1, 0] }), sp = spurMaterial();
  const alt = !('uKlumpen' in r0.uniforms) && !('uHof' in g0.uniforms) && !('uHof' in gr.uniforms) && 'uKlumpen' in r1.uniforms && 'uHof' in g1.uniforms;
  // pow nur mit max(…) (Regel 5) in den neuen Shadern
  const quellen = [r1.fragmentShader, g1.fragmentShader, g1.vertexShader].join('\n');
  const powOhneMax = (quellen.match(/pow\((?!max\()/g) || []).length;
  zeile('Shader: Optionen nur mit Option (Raketen/Angreifer alt) / pow ohne max in neuen Shadern / Deckel 30', 'ja / 0 / ja',
    `${alt ? 'ja' : 'NEIN'} / ${powOhneMax} / ${r1.fragmentShader.includes('vec3(30.0)') && g1.fragmentShader.includes('vec3(30.0)') ? 'ja' : 'nein'}`,
    alt && powOhneMax === 0 && r1.fragmentShader.includes('vec3(30.0)') && g1.fragmentShader.includes('vec3(30.0)') && !!sp);
  const neu = ['ballenDeckkraft', 'glutDauer', 'klumpen', 'funken', 'lichthof', 'rumpfLicht'];
  const ok = neu.every((k) => GRAFIK_REGLER[k] && GRAFIK_REGLER[k].standard >= GRAFIK_REGLER[k].min && GRAFIK_REGLER[k].standard <= GRAFIK_REGLER[k].max);
  // alle gespeicherten Profile (im Repo liegt T1; T2/T3 nur lokal beim Nutzer — WARUM: die Ablage speichert nicht im Git)
  const ordner = new URL('../konfig/flak/', import.meta.url);
  const profile = readdirSync(ordner).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(new URL(n, ordner), 'utf8')));
  const altBekannt = profile.length > 0 && profile.every((p) => Object.keys(p.grafik ?? {}).every((k) => k in GRAFIK_REGLER));
  zeile('Regler: 6 neue Schlüssel mit Standard im Bereich / alle Grafik-Schlüssel der gespeicherten Profile bekannt', 'ja / ja',
    `${ok ? 'ja' : 'NEIN'} / ${altBekannt ? 'ja' : 'NEIN'} (${profile.length} Profile)`, ok && altBekannt);
}

// ---------- Ausgabe ----------
const breite = (k) => Math.max(k.length, ...zeilen.map((z) => String(z[k]).length));
const spalten = ['groesse', 'ziel', 'wert', 'ok'], kopf = { groesse: 'Messgröße', ziel: 'Ziel', wert: 'Wert', ok: 'ok' };
const w = Object.fromEntries(spalten.map((k) => [k, Math.max(breite(k), kopf[k].length)]));
const fmt = (z) => spalten.map((k) => String(z[k]).padEnd(w[k])).join(' | ');
console.log(fmt(kopf));
console.log(spalten.map((k) => '-'.repeat(w[k])).join('-|-'));
zeilen.forEach((z) => console.log(fmt(z)));
console.log(harte ? `\n${harte} FEHLER` : '\nalle Flak-Grafik-Messungen ok');
process.exit(harte ? 1 : 0);
