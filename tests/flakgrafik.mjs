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
//   7) R41 (Lichtsetzer): Breite/Länge je Sorte (4/5/7 schwer 0,7 m · 2 px · 25/18/25 m, 9 Schrot 0,25 m · 5 m, Gatling 2/3/6
//      und Teil 8 als Menge gleich), Rauchschweif (Länge ≈ Tempo × Leben, lückenlos bis zum Kopf, Platzwechsel ohne Querlinie),
//      Schrot-Ladung/-Detonation (keine Zusatz-Explosionen, Wolken-Konto, eigener Zufall, Füll-Flak schläft), 60 s Dauerfeuer
//      nachgestellt (Bollwerk R41) ohne Überlauf. Sorte 9 kommt aus der Sim erst nach dem Merge → Ereignisse/Pool von Hand.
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
  // R41: + Rauchschweif, schwere Spur, Schrot-Spur (E-R41-6: 4 → 7)
  const soll = ['flak-rauch', 'flak-gluehen', 'flak-funken', 'flak-spur', 'flak-rauchschweif', 'flak-spur-schwer', 'flak-spur-schrot'];
  zeile('Effekt-Netze der Flak-Grafik (Draw-Calls ohne Türme)', '7: rauch, gluehen, funken, spur, rauchschweif, spur-schwer, spur-schrot', `${netze.length}: ${netze.map((n) => n.slice(5)).join(', ')}`,
    netze.length === 7 && soll.every((s) => netze.includes(s)) && grafik.maxFunken === 12288);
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

// ---------- 7) R41: schwere Granaten größer + Rauchschweif, Schrot (Sorte 9) ----------
/** Länge der Spur n in einem Spur-Netz. */
const spurLaenge = (A, n) => Math.hypot(A.aKopf.array[n * 3] - A.aSchweif.array[n * 3], A.aKopf.array[n * 3 + 1] - A.aSchweif.array[n * 3 + 1], A.aKopf.array[n * 3 + 2] - A.aSchweif.array[n * 3 + 2]);
/** Pool mit je einer Granate der Sorten (Platz → Sorte), alle 40 Schritte alt, 1000 m/s längs (+z), Leuchtspur aus. */
function poolMit(belegung, max = 64) {
  const flak = falscheFlak(max), gs = flak.geschosse;
  for (const [i, so] of belegung) { const j = i * 3; gs.aktiv[i] = 1; gs.sorte[i] = so; gs.alter[i] = 40; gs.vel[j + 2] = 1000;
    gs.pos[j] = gs.vorPos[j] = i * 10; gs.pos[j + 1] = gs.vorPos[j + 1] = 200; gs.pos[j + 2] = 700; gs.vorPos[j + 2] = 700 - 1000 * DT; }
  return flak;
}
{
  // a) Breite/Länge je Sorte. Plätze 0/3/6 = Gatling 2/3/6 (jede 3. Granate zeichnet), 13 = Teil 8, 10/11/12 = 4/5/7, 14 = 9
  const belegung = [[0, 2], [3, 3], [6, 6], [13, 8], [10, 4], [11, 5], [12, 7], [14, 9]];
  const lauf = (bel) => {
    const scene = new THREE.Scene(), flak = poolMit(bel), grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: modelle() });
    flak.ereignisse.zerlegungen.push({ pos: { x: 0, y: 200, z: 600 }, richtung: { x: 0, y: 0, z: 1 }, turmIndex: 0 }); // Teile-Schleife an
    grafik.nachSchritt(flak); leeren(flak.ereignisse);
    grafik.aktualisiere(flak, 1, DT, 0, null);
    const netz = (n) => scene.getObjectByName(n), A = (n) => netz(n).geometry.attributes;
    return { scene, grafik, netz, A };
  };
  const r = lauf(belegung), H = r.A('flak-spur'), Sw = r.A('flak-spur-schwer'), Q = r.A('flak-spur-schrot');
  const hp = r.grafik.zaehler, hl = [0, 1, 2, 3].map((n) => spurLaenge(H, n).toFixed(1)).join('/');
  const sl = [0, 1, 2].map((n) => spurLaenge(Sw, n).toFixed(1)).join('/');
  const ub = (n) => r.netz(n).material.uniforms;
  zeile('Hauptspur (Gatling 2/3/6 + Teil 8): Anzahl / Längen / Breite (unverändert R40: 16,7 m mit Brücke, Teil 9 m, 0,35 m)', '4 / 16.7/16.7/16.7/9.0 / 0,35',
    `${hp.spuren} / ${hl} / ${ub('flak-spur').uBreite.value}`, hp.spuren === 4 && hl === '16.7/16.7/16.7/9.0' && ub('flak-spur').uBreite.value === 0.35 && !('uMinPx' in ub('flak-spur')));
  zeile('Schwere Spur (Sorten 4/5/7): Anzahl / Längen / Breite / Mindest-px (R40: 0,35 m, 1 px, 25/9/25 m)', '3 / 25.0/18.0/25.0 / 0,7 / 2',
    `${hp.schwerSpuren} / ${sl} / ${ub('flak-spur-schwer').uBreite.value} / ${ub('flak-spur-schwer').uMinPx.value}`,
    hp.schwerSpuren === 3 && sl === '25.0/18.0/25.0' && ub('flak-spur-schwer').uBreite.value === 0.7 && ub('flak-spur-schwer').uMinPx.value === 2);
  zeile('Schrot-Spur (Sorte 9): Anzahl / Länge / Breite / Rauchschweif-Segmente (nur 4/5/7 → 3 lebende)', '1 / 5.0 / 0,25 / 3',
    `${hp.schrotSpuren} / ${spurLaenge(Q, 0).toFixed(1)} / ${ub('flak-spur-schrot').uBreite.value} / ${hp.baender}`,
    hp.schrotSpuren === 1 && spurLaenge(Q, 0).toFixed(1) === '5.0' && ub('flak-spur-schrot').uBreite.value === 0.25 && hp.baender === 3);
  // Gatling/Teile als Menge gleich, ob schwere Granaten + Schrot dazukommen oder nicht (und ohne spurImmer bleiben 4/5/7 sichtbar)
  const ohne = lauf(belegung.filter(([, s]) => ![4, 5, 7, 9].includes(s)));
  const menge = (x) => { const a = x.A('flak-spur'), s = new Set(); for (let n = 0; n < x.grafik.zaehler.spuren; n++)
    s.add([...a.aKopf.array.slice(n * 3, n * 3 + 3), ...a.aSchweif.array.slice(n * 3, n * 3 + 3), a.aHell.array[n], a.aAnteil.array[n]].join(',')); return s; };
  const m1 = menge(r), m2 = menge(ohne), gleich = m1.size === m2.size && [...m1].every((k) => m2.has(k));
  const scene3 = new THREE.Scene(), f3 = poolMit(belegung), g3 = erstelleFlakGrafik(scene3, kamera(), { turmModelle: modelle() });
  g3.regler.spurImmer = false; g3.aktualisiere(f3, 1, DT, 0, null);
  zeile('Hauptspur als Menge gleich mit/ohne Sorten 4/5/7/9 | spurImmer aus: schwere Spuren / Gatling-Spuren', 'gleich | 3 / 0',
    `${gleich ? 'gleich' : 'ANDERS'} (${m1.size}) | ${g3.zaehler.schwerSpuren} / ${g3.zaehler.spuren}`, gleich && g3.zaehler.schwerSpuren === 3 && g3.zaehler.spuren === 0);

  // b) Rauchschweif: eine Großgranate (echt) 2 s mit 950 m/s → Schweif ≈ Tempo × Leben, Segmente lückenlos bis zum Kopf
  const scene = new THREE.Scene(), flak = poolMit([]), gs = flak.geschosse, grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: modelle() });
  gs.aktiv[5] = 1; gs.sorte[5] = 4; gs.leucht[5] = 1; gs.alter[5] = 0; gs.vel[17] = 950; gs.pos[15] = gs.vorPos[15] = 0; gs.pos[16] = gs.vorPos[16] = 100; gs.pos[17] = gs.vorPos[17] = 10;
  let bMax = 0;
  for (let s = 0; s < 120; s++) { gs.alter[5]++; gs.vorPos[17] = gs.pos[17]; gs.pos[17] += 950 * DT; grafik.aktualisiere(flak, 1, DT, s * DT, null); bMax = Math.max(bMax, grafik.zaehler.baender); }
  const B = scene.getObjectByName('flak-rauchschweif').geometry.attributes, nb = grafik.zaehler.baender;
  let zMin = Infinity, zMax = -Infinity, wMin = Infinity, wMax = 0, aMax = 0, luecke = 0;
  const enden = new Set(); for (let n = 0; n < nb; n++) enden.add(B.aB.array[n * 3 + 2].toFixed(2));
  for (let n = 0; n < nb; n++) { zMin = Math.min(zMin, B.aA.array[n * 3 + 2]); zMax = Math.max(zMax, B.aB.array[n * 3 + 2]); wMin = Math.min(wMin, B.aBreite.array[n]); wMax = Math.max(wMax, B.aBreite.array[n]); aMax = Math.max(aMax, B.aAlpha.array[n]);
    if (B.aA.array[n * 3 + 2] > zMin + 1 && !enden.has(B.aA.array[n * 3 + 2].toFixed(2))) luecke++; }
  const lang = zMax - zMin, kopf = gs.pos[17];
  zeile('Rauchschweif 1 Großgranate (950 m/s, 2 s): Länge / bis zum Kopf / Lücken / Breite / Deckkraft max / überschrieben', '600–700 m / ja / 0 / 1,2–4 m / 0,42 / 0',
    `${lang.toFixed(0)} m / ${Math.abs(zMax - kopf) < 0.01 ? 'ja' : 'nein'} / ${luecke} / ${wMin.toFixed(1)}–${wMax.toFixed(1)} m / ${aMax.toFixed(2)} / ${grafik.zaehler.bandUeberschrieben}`,
    lang > 600 && lang < 700 && Math.abs(zMax - kopf) < 0.01 && luecke === 0 && wMin >= 1.2 - 1e-6 && wMax <= 4 && grafik.zaehler.bandUeberschrieben === 0);
  // Platz neu belegt (Alter springt zurück) → neuer Schweif beginnt am neuen Ort, keine Linie quer durchs Bild
  gs.alter[5] = 0; gs.pos[15] = gs.vorPos[15] = 5000; gs.vorPos[17] = gs.pos[17] = 0;
  grafik.aktualisiere(flak, 1, DT, 0, null);
  let quer = 0; for (let n = 0; n < grafik.zaehler.baender; n++) if (Math.abs(B.aA.array[n * 3] - B.aB.array[n * 3]) > 100) quer++;
  zeile('Rauchschweif: Pool-Platz neu belegt → Segmente quer zum alten Ort', '0', `${quer}`, quer === 0);
}
{
  // c) Schrot-Schuss (EIN Ereignis je Ladung): Blitz, kein Hauptbatterie-Rauch, Rückstoß ≤ 0,3 m, Hauch jede 4. Ladung,
  //    Füll-Flak wacht nicht auf (Regler fuellen Standard 2)
  const scene = new THREE.Scene(), flak = falscheFlak(16);
  flak.tuerme = [{ typ: 'schrot', gier: 0, vorGier: 0, nick: 0.3, vorNick: 0.3, spin: 0 }];
  const M = [{ drehkranz: new THREE.Object3D(), wiege: new THREE.Object3D(), rohre: [new THREE.Object3D()], buendel: [new THREE.Object3D()] }];
  const grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: M }), e = flak.ereignisse;
  let rueckMax = 0, gl = 0, wo = 0, dreh = 0;
  for (let s = 0; s < 60; s++) {
    if (s % 15 === 0) e.schuesse.push({ pos: { x: 0, y: 3, z: 5 }, richtung: { x: 0, y: 0.3, z: 0.95 }, turmIndex: 0, rohr: 0, sorte: 9 });
    grafik.nachSchritt(flak); leeren(e); grafik.aktualisiere(flak, 1, DT, s * DT, null);
    rueckMax = Math.max(rueckMax, -M[0].rohre[0].position.z); gl = Math.max(gl, grafik.zaehler.gluehen); wo = Math.max(wo, grafik.zaehler.belegt);
    dreh = Math.max(dreh, Math.abs(M[0].buendel[0].rotation.z));
    if (s === 14) zeile('Schrot-Ladung 1: Mündungsblitze / Wolken (Hauch erst jede 4. Ladung)', '1 / 0', `${gl} / ${wo}`, gl === 1 && wo === 0);
  }
  zeile('Schrot 4 Ladungen: Rückstoß / Hauch-Wolken / Bündel dreht nicht / Füll-Wolken', '0,25–0,3 m / 1 / 0 / 0',
    `${rueckMax.toFixed(2)} m / ${wo} / ${dreh} / ${grafik.zaehler.fuellGesetzt}`, rueckMax >= 0.25 && rueckMax <= 0.3 && wo === 1 && dreh === 0 && grafik.zaehler.fuellGesetzt === 0);

  // d) Schrot-Detonation: 1 Kern + 1 Wolke + ~6 Funken, KEINE Zusatz-Explosionen; 300 auf einmal → Wolken über das Konto ausgedünnt
  const s2 = new THREE.Scene(), f2 = falscheFlak(16), g2 = erstelleFlakGrafik(s2, kamera(), { turmModelle: modelle() });
  f2.ereignisse.detonationen.push({ pos: { x: 0, y: 150, z: 150 }, sorte: 9, gewicht: 0.25, streu: 0, art: 'zeit' });
  g2.nachSchritt(f2); leeren(f2.ereignisse);
  let k = 0, w = 0, fu = 0;
  for (let s = 0; s < 30; s++) { g2.aktualisiere(f2, 1, DT, s * DT, null); k = Math.max(k, g2.zaehler.gluehen); w = Math.max(w, g2.zaehler.belegt); fu = Math.max(fu, g2.zaehler.funken); }
  const R = s2.getObjectByName('flak-rauch').geometry.attributes.aRadius.array[0];
  zeile('Schrot-Detonation: Kerne / Wolken (keine Zusatz) / Funken / Wolkenradius nach 0,5 s (Wirkradius 12 m)', '1 / 1 / 5–7 / 8–20 m',
    `${k} / ${w} / ${fu} / ${R.toFixed(1)} m`, k === 1 && w === 1 && fu >= 5 && fu <= 7 && R > 8 && R < 20);
  for (let n = 0; n < 300; n++) f2.ereignisse.detonationen.push({ pos: { x: n, y: 150, z: 150 }, sorte: 9, gewicht: 0.25, streu: 0, art: 'zeit' });
  const vorher = g2.zaehler.schrotOhneWolke;
  g2.nachSchritt(f2); leeren(f2.ereignisse); g2.aktualisiere(f2, 1, DT, 0, null);
  zeile('300 Schrot-Detonationen in einem Schritt: mit Wolke / ohne (Konto-Deckel 20)', '20 / 280', `${300 - (g2.zaehler.schrotOhneWolke - vorher)} / ${g2.zaehler.schrotOhneWolke - vorher}`,
    g2.zaehler.schrotOhneWolke - vorher === 280);
}
{
  // e) Schrot verschiebt die rnd-Folge der übrigen Wolken nicht (eigener Zufall rndQ): Prüfstand-Lauf mit/ohne Schrot-Detonationen
  const lauf = (mitSchrot) => {
    const scene = new THREE.Scene();
    const M = LAFETTEN.map(() => ({ drehkranz: new THREE.Object3D(), wiege: new THREE.Object3D(), rohre: [new THREE.Object3D(), new THREE.Object3D()], buendel: [] }));
    const grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: M });
    grafik.regler.fuellen = 0;
    const flak = erstelleFlak({ startwert: 71 });
    const bef = LAFETTEN.map((l) => ({ turmId: l.id, zielId: null, punkt: { x: 0, y: 500, z: 900 }, feuer: true, toleranz: 0.03, zuender: 1.6, streuKugel: 150 }));
    for (let i = 0; i < 240; i++) {
      flak.schritt(DT, bef, []);
      if (mitSchrot && i % 3 === 0) { const d = flak.ereignisse.detonationen.neu(); d.pos.x = i; d.pos.y = 120; d.pos.z = 80; d.sorte = 9; d.gewicht = 0.25; d.streu = 0; d.art = 'zeit'; }
      grafik.nachSchritt(flak); grafik.aktualisiere(flak, 1, DT, i * DT, null);
    }
    return { saat: Array.from(scene.getObjectByName('flak-rauch').geometry.attributes.aSaat.array.slice(0, grafik.zaehler.wolken)), z: grafik.zaehler };
  };
  const a = lauf(false), b = lauf(true), satz = new Set(b.saat), fehlt = a.saat.filter((s) => !satz.has(s)).length;
  zeile('Schrot-Detonationen dazu: Saat-Werte der übrigen Wolken bleiben erhalten (fehlende) / Schrot-Detonationen', '0 / 80',
    `${fehlt} (${a.saat.length} → ${b.saat.length} Wolken) / ${b.z.schrotDetonationen}`, fehlt === 0 && b.z.schrotDetonationen === 80 && b.saat.length > a.saat.length);
}
{
  // f) 60 s Dauerfeuer, nachgestellt (Bollwerk R41: 2 Hauptbatterien Großgranate + 1 Panzer, 4 Zerleger, 4 Schrot-Türme,
  //    Gatling-Last ~200 Det./s): Vorräte ohne Überlauf. Zahlen vom Waffentechniker (Startstand 1735b4c).
  const max = 4096, flak = falscheFlak(max), gs = flak.geschosse, e = flak.ereignisse;
  const tt = (typ) => ({ typ, gier: 0, vorGier: 0, nick: 0.3, vorNick: 0.3, spin: 0 });
  flak.tuerme = [tt('schwer'), tt('schwer'), tt('schwer'), tt('zerleger'), tt('zerleger'), tt('zerleger'), tt('zerleger'), tt('schrot'), tt('schrot'), tt('schrot'), tt('schrot'), tt('flak')];
  const M = flak.tuerme.map((t) => ({ drehkranz: new THREE.Object3D(), wiege: new THREE.Object3D(), rohre: [new THREE.Object3D(), new THREE.Object3D()], buendel: t.typ === 'flak' ? [new THREE.Object3D()] : [] }));
  const scene = new THREE.Scene(), grafik = erstelleFlakGrafik(scene, kamera(), { turmModelle: M });
  let saat = 12345; const zuf = () => ((saat = (saat * 1103515245 + 12345) % 2147483648) / 2147483648);
  const rest = new Int32Array(max); let frei = 0;
  const GEWICHT = { 2: 0.35, 4: 2.2, 8: 0.8, 9: 0.25 };
  function feuer(so, v, schritte, ox, oy, oz, dx, dy, dz, leucht = 0) {
    for (let n = 0; n < max; n++) { const i = (frei + n) % max; if (gs.aktiv[i]) continue; frei = (i + 1) % max;
      const l = Math.hypot(dx, dy, dz), j = i * 3; gs.aktiv[i] = 1; gs.sorte[i] = so; gs.leucht[i] = leucht; gs.alter[i] = 0; rest[i] = schritte;
      gs.pos[j] = gs.vorPos[j] = ox; gs.pos[j + 1] = gs.vorPos[j + 1] = oy; gs.pos[j + 2] = gs.vorPos[j + 2] = oz;
      gs.vel[j] = dx / l * v; gs.vel[j + 1] = dy / l * v; gs.vel[j + 2] = dz / l * v; return i; }
    return -1;
  }
  const schuss = (k, so, x, y, z, dx, dy, dz, rohr = 0) => e.schuesse.push({ pos: { x, y, z }, richtung: { x: dx, y: dy, z: dz }, turmIndex: k, rohr, sorte: so });
  const spitze = { schwer: 0, schrot: 0, baender: 0, funken: 0, gluehen: 0, belegt: 0 };
  let detSchrot = 0, t0 = performance.now();
  for (let s = 0; s < 3600; s++) {
    // Flug + Zünder
    for (let i = 0; i < max; i++) {
      if (!gs.aktiv[i]) continue;
      const j = i * 3; gs.alter[i]++;
      for (let c = 0; c < 3; c++) { gs.vorPos[j + c] = gs.pos[j + c]; gs.pos[j + c] += gs.vel[j + c] * DT; }
      if (--rest[i] > 0) continue;
      gs.aktiv[i] = 0; const so = gs.sorte[i], p = { x: gs.pos[j], y: gs.pos[j + 1], z: gs.pos[j + 2] };
      if (so === 7) { // Zerlegung → 6 Teile (Sorte 8, 18 Schritte)
        e.zerlegungen.push({ pos: p, richtung: { x: 0, y: 0, z: 1 }, vel: { x: gs.vel[j], y: gs.vel[j + 1], z: gs.vel[j + 2] }, turmIndex: 3 });
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; feuer(8, 420, 18, p.x, p.y, p.z, gs.vel[j] / 950 + Math.cos(a) * 0.2, gs.vel[j + 1] / 950 + Math.sin(a) * 0.2, gs.vel[j + 2] / 950); }
      } else if (so !== 5) { e.detonationen.push({ pos: p, sorte: so, gewicht: GEWICHT[so] ?? 1, streu: so === 4 ? 150 : 0, art: 'zeit' }); if (so === 9) detSchrot++; }
    }
    // Hauptbatterie: Salve 2 Großgranaten alle 2 s (Turm 0, 1), Panzer-Salve alle 2,5 s (Turm 2)
    for (const k of [0, 1]) if ((s + k * 40) % 120 === 0) for (let r = 0; r < 2; r++) { const dx = zuf() - 0.5, dy = 0.5 + zuf() * 0.5; schuss(k, 4, k * 40, 10, 0, dx, dy, 1, r); feuer(4, 950, 150 + (zuf() * 40 | 0), k * 40, 10, 0, dx, dy, 1); }
    if (s % 150 === 0) for (let r = 0; r < 2; r++) { schuss(2, 5, 0, 10, 60, 0.2, 0.4, 1, r); feuer(5, 1600, 115, 0, 10, 60, 0.2 + r * 0.01, 0.4, 1); }
    // Zerleger: alle 20 Schritte je Turm, Zerlegung nach ~1,1 s
    for (let k = 3; k < 7; k++) if ((s + k * 5) % 20 === 0) { const dx = zuf() - 0.5, dy = zuf() * 0.6; schuss(k, 7, 0, 10, 0, dx, dy, 1); feuer(7, 950, 60 + (zuf() * 20 | 0), (k - 5) * 30, 10, 0, dx, dy, 1); }
    // Schrot: Ladung 16 Kugeln alle 15 Schritte je Turm, Kegel, Zünder 0,15–0,7 s (EIN Schuss-Ereignis je Ladung)
    for (let k = 7; k < 11; k++) if ((s + k * 4) % 15 === 0) {
      const ax = zuf() * 2 - 1, ay = zuf() * 2 - 1, az = zuf() * 2 - 1, ox = (k - 9) * 40, oy = k % 2 ? 12 : -12;
      schuss(k, 9, ox, oy, 0, ax, ay, az);
      for (let m = 0; m < 16; m++) feuer(9, 600, 9 + (zuf() * 33 | 0), ox, oy, 0, ax + (zuf() - 0.5) * 0.5, ay + (zuf() - 0.5) * 0.5, az + (zuf() - 0.5) * 0.5);
    }
    // Gatling-Last: ~200 Granaten/s (jede ~2 s im Flug), Blitz je 6. Granate als Schuss
    for (let m = 0; m < 3 + (s % 3 === 0 ? 1 : 0); m++) { const dx = zuf() - 0.5, dy = zuf() * 0.8, dz = 0.6 + zuf() * 0.4; if (m === 0 && s % 2 === 0) schuss(11, 2, 0, 15, 0, dx, dy, dz); feuer(2, 1100, 90 + (zuf() * 60 | 0), 0, 15, 0, dx, dy, dz); }
    grafik.nachSchritt(flak); leeren(e);
    grafik.aktualisiere(flak, 1, DT, s * DT, null);
    const z = grafik.zaehler;
    spitze.schwer = Math.max(spitze.schwer, z.schwerSpuren); spitze.schrot = Math.max(spitze.schrot, z.schrotSpuren); spitze.baender = Math.max(spitze.baender, z.baender);
    spitze.funken = Math.max(spitze.funken, z.funken); spitze.gluehen = Math.max(spitze.gluehen, z.gluehen); spitze.belegt = Math.max(spitze.belegt, z.belegt);
  }
  const ms = (performance.now() - t0) / 3600, z = grafik.zaehler;
  zeile('60 s Dauerfeuer: Spitzen schwere Spuren / Schrot-Spuren / Schweif-Segmente (Vorräte 256 / 512 / 2048+256)', '≤ 256 / ≤ 512 / ≤ 2304',
    `${spitze.schwer} / ${spitze.schrot} / ${spitze.baender}`, spitze.schwer < 256 && spitze.schrot < 512 && spitze.baender <= 2304 && spitze.schrot > 100 && spitze.schwer > 10);
  zeile('60 s Dauerfeuer: Schweif überschrieben / Schrot verworfen / Funken verdrängt / Effekte überschrieben', '0 / 0 / 0 / 0',
    `${z.bandUeberschrieben} / ${z.schrotVerworfen} / ${z.funkenVerdraengt} / ${z.ueberschrieben}`, z.bandUeberschrieben === 0 && z.schrotVerworfen === 0 && z.funkenVerdraengt === 0 && z.ueberschrieben === 0);
  zeile('60 s Dauerfeuer: Schrot-Det./s / davon mit Wolke / Spitzen Funken, Glühen, Wolken (Vorräte 12288 / 1280 / 3072)', '~256 / ~150 / unter Vorrat',
    `${(detSchrot / 60).toFixed(0)} / ${((z.schrotDetonationen - z.schrotOhneWolke) / 60).toFixed(0)} / ${spitze.funken}, ${spitze.gluehen}, ${spitze.belegt}`,
    spitze.funken < 12288 && spitze.gluehen < 1280 && spitze.belegt < 3072 && z.schrotDetonationen === detSchrot);
  zeile('60 s Dauerfeuer: Node-Zeit je Bild nachSchritt + aktualisiere (nur Hinweis, Browser misst die PL)', '–', `${ms.toFixed(2)} ms`, true, false);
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
