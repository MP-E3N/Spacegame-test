// ZWECK: Prüfungen ohne Browser für den Glasblick der Glasfront-Brücke (R47, `node tests/glasblick.mjs`):
//   1) Renderer: zeichnen() verhält sich wie vor R47 (Aufruf-Protokoll gegen die wörtliche Alt-Fassung, echter
//      EffectComposer + RenderPass, Attrappen-Renderer), zeichnenGlas(): Außen → Innen (nur Tiefe gelöscht, kein
//      Farb-Löschen, Hintergrund null, keine Schatten) → EIN Bloom → Ausgabe; danach alles zurück (auch bei Fehler).
//   2) Glasblick-Kamera: Ersatz-Anker → Kamera am Anker + Augenhöhe im Schiffs-Lokal, Blick +Z, folgt Schiffsdrehung,
//      gleicher Bildwinkel/Seitenverhältnis, near/far; Matrix = Schiff · Anker · Kopf; Vordeckpunkt steht für jede
//      Schiffslage an DERSELBEN Bildstelle wie im Raum (kein Zittern gegen den Rahmen).
//   3) zeichneDurchGlas mit Ersatz-Raum (Glasöffnung) + Ersatz-Modell (bruecke, turmkopf): Turmkopf nur im Durchgang
//      aus, danach zurück (auch bei Fehler); ohne Glas/Anker → alter Weg; Außenlicht höchstens 1× je Bild, gedeckelt.
//   4) F8/Start-Variante (brueckenwahl.js): alte Schiffe sehen nie eine Anker-Variante, Träger startet darin.
// REGEL: nur Attrappen — kein WebGL, keine Spiel-Dateien anderer Rollen geändert.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { baueZeichner, GlasInnenPass, FLAK_LICHT } from '../src/grafik/renderer.js';
import { erstelleGlasblick, zeichneDurchGlas, ankerDrehung, NAH_MIN } from '../src/grafik/glasblick.js';
import { startVariante, naechsteVariante, erlaubt, schluesselFuer, WAHL_SCHLUESSEL } from '../src/gefecht/brueckenwahl.js';
import { BRUECKEN_VARIANTEN } from '../src/grafik/bruecke/raum.js';

let fehler = 0, geprueft = 0;
function pruefe(ok, text) { geprueft++; if (!ok) { fehler++; console.log('  FEHLER: ' + text); } }
const nah = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const vNah = (a, b, eps = 1e-6) => a.distanceTo(b) <= eps;

// ---------------------------------------------------------------- 1) Renderer
console.log('1) Renderer: zeichnen() unverändert, zeichnenGlas()');
function attrappenRenderer() {
  const log = [];
  const r = {
    log, autoClear: true, autoClearColor: true, autoClearDepth: true, autoClearStencil: true,
    shadowMap: { autoUpdate: true }, info: { render: { calls: 0 }, reset() { log.push(['reset']); this.render.calls = 0; } },
    ziel: null,
    getPixelRatio: () => 1, getSize: (v) => v.set(64, 32),
    setRenderTarget(z) { this.ziel = z; log.push(['ziel', z === null ? 'bildschirm' : z.name ?? 'puffer']); },
    getRenderTarget() { return this.ziel; },
    clear(c, d, s) { log.push(['clear', c, d, s]); },
    clearDepth() { log.push(['clearDepth', this.ziel?.name ?? 'bildschirm']); },
    render(szene, kam) {
      if (szene.userData.wirf) throw new Error('Testfehler im Durchgang');
      this.info.render.calls += szene.userData.calls ?? 1;
      log.push(['render', szene.name, kam.name, { autoClear: this.autoClear, hg: szene.background, schatten: this.shadowMap.autoUpdate, ziel: this.ziel?.name }]);
    },
  };
  return r;
}
class AttrappenPass extends Pass {
  constructor(name, swap) { super(); this.name = name; this.needsSwap = swap; }
  render(r, w, rd) { r.log.push([this.name, this.renderToScreen ? 'bildschirm' : 'puffer', rd.name]); }
}
function baueAufbau({ mitInnen = true } = {}) {
  const renderer = attrappenRenderer();
  const ziel = new THREE.WebGLRenderTarget(1, 1); ziel.texture.name = 'hdr';
  const komponist = new EffectComposer(renderer, ziel);
  komponist.renderTarget1.name = 'A'; komponist.renderTarget2.name = 'B';
  const scene = new THREE.Scene(); scene.name = 'aussen'; scene.background = new THREE.Color(0); scene.userData.calls = 200;
  const camera = new THREE.PerspectiveCamera(55, 2, 1, 60000); camera.name = 'aussenAnsicht'; camera.position.set(10, 20, 30);
  const renderPass = new RenderPass(scene, camera);
  komponist.addPass(renderPass);
  const innenPass = new GlasInnenPass();
  if (mitInnen) komponist.addPass(innenPass);
  komponist.addPass(new AttrappenPass('bloom', false));
  komponist.addPass(new AttrappenPass('ausgabe', true));
  const himmel = { pos: null, folge(p) { this.pos = p.clone(); renderer.log.push(['himmel', p.x, p.y, p.z]); } };
  const groesse = () => renderer.log.push(['groesse']);
  return { renderer, komponist, renderPass, innenPass, himmel, scene, camera, groesse };
}
/** zeichnen() WÖRTLICH aus renderer.js vor R47 (Stand 4ec77df) — Referenz für „bitgleich“. */
function zeichnenAlt({ renderer, komponist, renderPass, himmel, scene, camera, groesse }, szene = null, kam = null) {
  groesse();
  renderer.info.reset();
  if (szene) {
    renderPass.scene = szene; renderPass.camera = kam;
    komponist.render();
    renderPass.scene = scene; renderPass.camera = camera;
    return;
  }
  himmel.folge(camera.position);
  komponist.render();
}
const raumSzene = new THREE.Scene(); raumSzene.name = 'raum'; raumSzene.background = new THREE.Color(0); raumSzene.userData.calls = 50;
const raumKam = new THREE.PerspectiveCamera(70, 2, 0.05, 80); raumKam.name = 'innen';
const glasKam = new THREE.PerspectiveCamera(70, 2, 5, 60000); glasKam.name = 'glas'; glasKam.position.set(1, 2, 3);
const text = (l) => JSON.stringify(l, (k, v) => (v && v.isColor ? 'farbe' : v));
{
  const alt = baueAufbau({ mitInnen: false }), neu = baueAufbau();
  const z = baueZeichner(neu);
  for (const [name, args] of [['Außenansicht', []], ['Brücke ohne Glas', [raumSzene, raumKam]], ['Außenansicht 2', []]]) {
    alt.renderer.log.length = 0; neu.renderer.log.length = 0;
    zeichnenAlt(alt, ...args); z.zeichnen(...args);
    pruefe(text(alt.renderer.log) === text(neu.renderer.log), `zeichnen() ${name}: Aufruf-Protokoll weicht von der Alt-Fassung ab\n    alt ${text(alt.renderer.log)}\n    neu ${text(neu.renderer.log)}`);
    pruefe(!neu.renderer.log.some((e) => e[0] === 'clearDepth'), `zeichnen() ${name}: Innen-Durchgang lief`);
  }
  // zeichnenGlas
  neu.renderer.log.length = 0;
  const kinder = [neu.scene.children.length, raumSzene.children.length];
  z.zeichnenGlas(neu.scene, glasKam, raumSzene, raumKam);
  const L = neu.renderer.log, idx = (f) => L.findIndex(f);
  const iAussen = idx((e) => e[0] === 'render' && e[1] === 'aussen'), iInnen = idx((e) => e[0] === 'render' && e[1] === 'raum');
  const iTiefe = idx((e) => e[0] === 'clearDepth'), iBloom = idx((e) => e[0] === 'bloom'), iAus = idx((e) => e[0] === 'ausgabe');
  pruefe(iAussen >= 0 && iInnen > iAussen && iBloom > iInnen && iAus > iBloom, 'zeichnenGlas: Reihenfolge Außen → Innen → Bloom → Ausgabe ' + text(L));
  pruefe(L[iAussen]?.[2] === 'glas', 'Außen-Durchgang mit der Glasblick-Kamera');
  pruefe(L[iInnen]?.[2] === 'innen', 'Innen-Durchgang mit der Brückenkamera');
  pruefe(iTiefe > iAussen && iTiefe < iInnen, 'Tiefe zwischen den Durchgängen gelöscht');
  pruefe(L[iTiefe]?.[1] === L[iAussen]?.[3].ziel && L[iInnen]?.[3].ziel === L[iAussen]?.[3].ziel, 'Tiefe im selben HDR-Puffer gelöscht, in den beide zeichnen');
  pruefe(!L.slice(iAussen + 1, iInnen + 1).some((e) => e[0] === 'clear'), 'kein Farb-Löschen zwischen Außen und Innen');
  pruefe(L[iInnen]?.[3].hg === null && L[iInnen]?.[3].autoClear === false, 'Innen: Hintergrund null + autoClear aus (sonst erzwingt three ein Farb-Löschen)');
  pruefe(L[iInnen]?.[3].schatten === false && L[iAussen]?.[3].schatten === true, 'Sonnenschatten nur im Außen-Durchgang');
  pruefe(L.filter((e) => e[0] === 'bloom').length === 1 && L.filter((e) => e[0] === 'ausgabe').length === 1, 'genau EIN Bloom + EINE Ausgabe');
  pruefe(L.filter((e) => e[0] === 'reset').length === 1, 'info.reset genau einmal (Draw-Calls zählen beide Durchgänge)');
  pruefe(neu.himmel.pos && vNah(neu.himmel.pos, glasKam.position), 'Himmel folgt der Glasblick-Kamera');
  pruefe(neu.innenPass.calls === 50 && neu.renderer.info.render.calls === 250, `Messung innen 50 / gesamt 250 (ist ${neu.innenPass.calls} / ${neu.renderer.info.render.calls})`);
  pruefe(neu.renderPass.scene === neu.scene && neu.renderPass.camera === neu.camera && !neu.innenPass.enabled && neu.innenPass.szene === null, 'nach zeichnenGlas: Pässe zurückgesetzt');
  pruefe(raumSzene.background?.isColor && neu.renderer.autoClear === true && neu.renderer.shadowMap.autoUpdate === true, 'nach zeichnenGlas: Hintergrund, autoClear, Schatten zurück');
  pruefe(kinder[0] === neu.scene.children.length && kinder[1] === raumSzene.children.length, 'keine Objekte/Lichter in den Szenen dazugekommen');
  // danach wieder bitgleich. WARUM zuerst ein Alt-Bild nachholen: der Komponist tauscht je Bild seine zwei Puffer (Ausgabe
  // needsSwap) — das Glas-Bild war ein Bild, also braucht die Alt-Seite auch eins, sonst stehen die Puffer nur vertauscht.
  zeichnenAlt(alt);
  alt.renderer.log.length = 0; neu.renderer.log.length = 0;
  zeichnenAlt(alt); z.zeichnen();
  pruefe(text(alt.renderer.log) === text(neu.renderer.log), `zeichnen() nach zeichnenGlas wie die Alt-Fassung\n    alt ${text(alt.renderer.log)}\n    neu ${text(neu.renderer.log)}`);
  // Fehler im Innen-Durchgang → trotzdem alles zurück
  raumSzene.userData.wirf = true;
  let geworfen = false;
  try { z.zeichnenGlas(neu.scene, glasKam, raumSzene, raumKam); } catch { geworfen = true; }
  raumSzene.userData.wirf = false;
  pruefe(geworfen, 'Fehler wird weitergereicht');
  pruefe(!neu.innenPass.enabled && neu.renderPass.scene === neu.scene && neu.renderPass.camera === neu.camera && raumSzene.background?.isColor && neu.renderer.autoClear === true && neu.renderer.shadowMap.autoUpdate === true,
    'nach Fehler: Pässe, Hintergrund, autoClear, Schatten zurück');
  const p = new GlasInnenPass();
  pruefe(p.enabled === false && p.needsSwap === false, 'GlasInnenPass: standardmäßig aus, ohne Tausch');
}

// ---------------------------------------------------------------- 2) Glasblick-Kamera
console.log('2) Glasblick-Kamera');
const ANKER = { pos: [0, 58, -110], blick: [0, 0, 1] }; // Ersatz-Anker (Wert aus dem Protokoll, TR-30)
function innenKamera({ x = 0, y = 2.3, z = -3, gier = Math.PI, nick = 0, roll = 0, fov = 70, aspect = 16 / 9 } = {}) {
  const k = new THREE.PerspectiveCamera(fov, aspect, 0.05, 80); k.rotation.order = 'YXZ';
  k.position.set(x, y, z); k.rotation.set(nick, gier, roll); k.updateProjectionMatrix(); k.updateMatrixWorld();
  return k;
}
const blickVon = (k) => k.getWorldDirection(new THREE.Vector3());
{
  const gb = erstelleGlasblick({ nah: 5, fern: 60000 });
  const innen = innenKamera(); // Kapitän: 2,3 m Augenhöhe, 3 m hinter dem Anker, Blick zum Bug (+Z)
  const k = gb.stelle(innen, new THREE.Vector3(), new THREE.Quaternion(), ANKER);
  pruefe(k === gb.kamera, 'stelle() gibt immer DIESELBE Kamera zurück (keine Objekte je Bild)');
  pruefe(vNah(k.position, new THREE.Vector3(0, 60.3, -113)), 'Schiff in Ruhe: Kamera = Anker + Augenhöhe ' + k.position.toArray());
  pruefe(vNah(blickVon(k), new THREE.Vector3(0, 0, 1)), 'Blick +Z (Bug) ' + blickVon(k).toArray());
  pruefe(k.fov === 70 && nah(k.aspect, 16 / 9) && k.near === 5 && k.far === 60000, 'Bildwinkel/Seitenverhältnis wie innen, near 5, far 60000');
  // Schiff gedreht + verschoben
  const sPos = new THREE.Vector3(1234.5, -50, 8000), sRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -0.4, 'YXZ'));
  gb.stelle(innen, sPos, sRot, ANKER);
  const soll = new THREE.Vector3(0, 60.3, -113).applyQuaternion(sRot).add(sPos);
  pruefe(vNah(k.position, soll, 1e-6), 'gedrehtes Schiff: Ort = Schiff · (Anker + Auge)');
  pruefe(vNah(blickVon(k), new THREE.Vector3(0, 0, 1).applyQuaternion(sRot)), 'gedrehtes Schiff: Blick = Schiffs-Bug');
  pruefe(vNah(new THREE.Vector3(0, 1, 0).applyQuaternion(k.quaternion), new THREE.Vector3(0, 1, 0).applyQuaternion(sRot)), 'Rollen/Nicken: Kamera-Oben = Schiffs-Oben');
  // Matrix-Gegenprobe mit beliebigem Kopf (nick, roll wie Treffer-Stoß/Neigung)
  const kopf = innenKamera({ x: 1.2, y: 1.7, z: 2.4, gier: 2.4, nick: -0.3, roll: 0.05, fov: 52, aspect: 1.3 });
  kopf.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.04)); kopf.updateMatrixWorld();
  for (const blick of [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-0.6, 0, 0.8]]) {
    const anker = { pos: new THREE.Vector3(3, 40, -90), blick };
    gb.stelle(kopf, sPos, sRot, anker);
    const S = new THREE.Matrix4().compose(sPos, sRot, new THREE.Vector3(1, 1, 1));
    const A = new THREE.Matrix4().compose(anker.pos, ankerDrehung(blick, new THREE.Quaternion()), new THREE.Vector3(1, 1, 1));
    const M = S.multiply(A).multiply(kopf.matrixWorld);
    pruefe(M.elements.every((e, i) => nah(e, k.matrixWorld.elements[i], 1e-6)), `Matrix = Schiff · Anker · Kopf (blick ${blick})`);
    pruefe(nah(new THREE.Vector3(0, 1, 0).applyQuaternion(ankerDrehung(blick, new THREE.Quaternion())).y, 1), `Anker-Drehung nur um +Y (blick ${blick}, nie kopfüber)`);
  }
  pruefe(k.fov === 52 && nah(k.aspect, 1.3), 'Zoom/Fenster: Bildwinkel + Seitenverhältnis folgen der Innenkamera');
  // Kein Zittern: ein Punkt auf dem Vordeck steht für JEDE Schiffslage an derselben Bildstelle wie im Raum gesehen
  const modell = new THREE.Group(); // Ersatz-Modell: Lage wie modell.darstellen (gruppe.position/quaternion = pos/rot)
  const deckLokal = new THREE.Vector3(8, 14, 120); // Vordeck (Schiffs-Lokal)
  const imRaum = deckLokal.clone().sub(new THREE.Vector3(...ANKER.pos)); // Blick +Z → Raum-Achsen = Schiffs-Achsen
  const ndcInnen = imRaum.clone().project(kopf);
  let maxAbw = 0;
  for (let i = 0; i < 40; i++) {
    const t = i / 39;
    const p = new THREE.Vector3(5000 * Math.sin(t * 7), 300 * t, -12000 * t), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 5) * 0.8, t * 6, Math.cos(t * 3) * 0.5, 'YXZ'));
    modell.position.copy(p); modell.quaternion.copy(q); modell.updateMatrixWorld();
    gb.stelle(kopf, p, q, ANKER);
    const ndc = deckLokal.clone().applyMatrix4(modell.matrixWorld).project(k);
    maxAbw = Math.max(maxAbw, Math.abs(ndc.x - ndcInnen.x), Math.abs(ndc.y - ndcInnen.y));
  }
  pruefe(maxAbw < 1e-6, `Vordeck steht fest im Rahmen über 40 Schiffslagen (max. Abweichung ${maxAbw.toExponential(1)} NDC)`);
}
// 2b) Teil 2: near je Bild aus dem echten Raum 'c' (raum.glas.nahVon) — kleiner als der feste Wert, nie zu klein
{
  const { erstelleBruecke } = await import('../src/grafik/bruecke/raum.js');
  const raum = erstelleBruecke({ variante: 'c', zufall: () => 0.5 });
  const G = raum.glas;
  const gb = erstelleGlasblick({ nah: G.nah, nahVon: G.nahVon });
  const auge = raum.kapitaenAuge ?? raum.posten.kapitaen.stand;
  const kap = innenKamera({ x: auge.x, y: auge.y, z: auge.z, gier: Math.PI }); // Kapitän geradeaus (+Z)
  gb.stelle(kap, new THREE.Vector3(), new THREE.Quaternion(), ANKER);
  const nGerade = gb.kamera.near;
  pruefe(nGerade < G.nah && nGerade > 2, `Kapitän geradeaus: near ${nGerade} m < fest ${G.nah} m`);
  // nie zu klein: jede Glasecke liegt höchstens auf der near-Ebene (Tiefe ≤ near) — sonst zeichnete der Außen-Durchgang
  // Außenwelt-Teile zwischen Auge und Glas (Turmkopf-Haut), die der Raum nicht abdeckt
  const fwd = new THREE.Vector3(0, 0, 1);
  const tiefeMax = Math.max(...G.facetten.flatMap((f) => f.ecken.map((e) => e.clone().sub(auge).dot(fwd))));
  pruefe(nGerade >= tiefeMax, `near ${nGerade} ≥ tiefste Glasecke ${tiefeMax.toFixed(2)} m`);
  const zurueck = innenKamera({ x: auge.x, y: auge.y, z: auge.z, gier: 0 }); // Blick zum Heck: kein Glas im Bild
  gb.stelle(zurueck, new THREE.Vector3(), new THREE.Quaternion(), ANKER);
  pruefe(gb.kamera.near === NAH_MIN, `Blick weg vom Glas → near ${NAH_MIN} (ist ${gb.kamera.near})`);
  const pm = gb.kamera.projectionMatrix.elements.slice();
  gb.stelle(zurueck, new THREE.Vector3(), new THREE.Quaternion(), ANKER);
  pruefe(gb.kamera.projectionMatrix.elements.every((e, i) => e === pm[i]), 'gleiche Lage → Projektion unverändert');
  console.log(`   near Kapitän geradeaus ${nGerade} m (fest wäre ${G.nah} m)`);
}

// ---------------------------------------------------------------- 3) zeichneDurchGlas mit Ersatz-Raum + Ersatz-Modell
console.log('3) zeichneDurchGlas (Ersatz-Raum mit Glasöffnung, Ersatz-Modell mit Turmkopf)');
{
  // Ersatz-Raum: Wand mit Öffnung 4 × 3 m bei z +5,5 (wie V2-Mittelfacette), Scheibe in der Öffnung — nur zum Prüfen
  const szene = new THREE.Scene(); szene.name = 'raum-c-attrappe';
  const scheibe = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.08, depthWrite: false }));
  scheibe.position.set(0, 2.2, 5.5); scheibe.rotation.y = Math.PI; szene.add(scheibe);
  const lichtRufe = [];
  const raum = { szene, glas: { netze: [scheibe], facetten: [{ mitte: scheibe.position.clone(), normal: new THREE.Vector3(0, 0, -1), breite: 4, hoehe: 3 }], nah: 5 },
    aussenLicht: (s, f) => lichtRufe.push([s, f]) };
  const turmkopf = new THREE.Group(); turmkopf.name = 'turmkopf';
  const modell = { bruecke: { pos: [0, 58, -110], blick: [0, 0, 1] }, turmkopf };
  const lagePos = new THREE.Vector3(10, 20, 30), lageRot = new THREE.Quaternion();
  const rufe = [];
  const bild = { scene: new THREE.Scene(), flakLicht: 0,
    zeichnen: (s, k) => rufe.push(['zeichnen', s.name, k.name]),
    zeichnenGlas: (as, ak, is, ik) => { rufe.push(['glas', ak.name, is.name, ik === kam, turmkopf.visible]); if (bild.wirf) throw new Error('Testfehler'); } };
  const kam = innenKamera(); kam.name = 'innen';
  const gb = erstelleGlasblick({ nah: raum.glas.nah, fern: 60000 });
  let vorK = null;
  const aussen = { get pos() { return lagePos; }, get rot() { return lageRot; }, modell, vorZeichnen: (k) => { vorK = k; rufe.push(['vor']); } };
  pruefe(zeichneDurchGlas({ bild, glasblick: gb, raum, innenKamera: kam, aussen }) === true, 'mit Glas + Anker → Glas-Weg');
  pruefe(text(rufe) === text([['vor'], ['glas', 'glasblick', 'raum-c-attrappe', true, false]]), 'vorZeichnen vor dem Zeichnen, Turmkopf im Durchgang unsichtbar ' + text(rufe));
  pruefe(turmkopf.visible === true, 'Turmkopf danach wieder sichtbar');
  pruefe(vorK === gb.kamera && vNah(gb.kamera.position, new THREE.Vector3(10, 80.3, -83)), 'Kamera am Anker der aktuellen Schiffslage');
  pruefe(gb.kamera.near === 5, 'near = raum.glas.nah');
  turmkopf.visible = false; rufe.length = 0;
  zeichneDurchGlas({ bild, glasblick: gb, raum, innenKamera: kam, aussen });
  pruefe(turmkopf.visible === false, 'schon ausgeblendeter Turmkopf bleibt aus');
  turmkopf.visible = true; bild.wirf = true;
  try { zeichneDurchGlas({ bild, glasblick: gb, raum, innenKamera: kam, aussen }); } catch { /* erwartet */ }
  bild.wirf = false;
  pruefe(turmkopf.visible === true, 'Fehler im Zeichnen: Turmkopf trotzdem zurück');
  rufe.length = 0;
  const ohneGlas = { ...raum, glas: null };
  pruefe(zeichneDurchGlas({ bild, glasblick: gb, raum: ohneGlas, innenKamera: kam, aussen }) === false && rufe.length === 0, 'Raum ohne Glas → alter Weg (nichts gezeichnet, Aufrufer zeichnet)');
  pruefe(zeichneDurchGlas({ bild, glasblick: gb, raum, innenKamera: kam, aussen: { ...aussen, modell: { turmkopf } } }) === false, 'Schiff ohne Anker → alter Weg');
  pruefe(zeichneDurchGlas({ bild, glasblick: null, raum, innenKamera: kam, aussen }) === false, 'ohne Glasblick → alter Weg');
  pruefe(zeichneDurchGlas({ bild, glasblick: gb, raum, innenKamera: kam, aussen: { pos: lagePos, rot: lageRot, modell: { bruecke: modell.bruecke } } }) === true, 'Modell ohne Turmkopf geht auch');
  // Außenlicht: höchstens 1× je Bild, nur bei Änderung, gedeckelt, 0 kommt an
  lichtRufe.length = 0;
  const gb2 = erstelleGlasblick();
  const folge = [0, 0, 0.5, 0.5, 0.502, 0.9, 5, Number.NaN, 0, 0];
  let maxJeBild = 0;
  for (const s of folge) { const vor = lichtRufe.length; bild.flakLicht = s; zeichneDurchGlas({ bild, glasblick: gb2, raum, innenKamera: kam, aussen }); maxJeBild = Math.max(maxJeBild, lichtRufe.length - vor); }
  pruefe(maxJeBild <= 1, 'Außenlicht höchstens einmal je Bild');
  pruefe(text(lichtRufe.map((r) => r[0])) === text([0, 0.5, 0.9, FLAK_LICHT.max, 0]), 'Außenlicht nur bei Änderung, gedeckelt auf FLAK_LICHT.max, NaN → 0: ' + text(lichtRufe.map((r) => r[0])));
  pruefe(lichtRufe.every((r) => r[1] === FLAK_LICHT.farbe), 'Außenlicht-Farbe = Flak-Glut');
  pruefe(gb2.aussenLicht({}, 1) === false, 'Raum ohne aussenLicht: kein Aufruf');
}

// ---------------------------------------------------------------- 4) F8 / Start-Variante
console.log('4) Brücken-Variante: Start + F8');
{
  const V = [{ id: 'a', name: 'Hufeisen' }, { id: 'b', name: 'Gefechtsstand' }, { id: 'c', name: 'Kommandokanzel', anker: true }];
  pruefe(startVariante(V, null, false) === 'b', 'altes Schiff ohne Wahl → B');
  pruefe(startVariante(V, 'c', false) === 'b', 'altes Schiff, gemerkt c → B (c wird nicht erzwungen)');
  pruefe(startVariante(V, 'a', false) === 'a', 'altes Schiff, gemerkt a → a');
  pruefe(startVariante(V, null, true) === 'c', 'Träger ohne Wahl → c („man sitzt dort“)');
  pruefe(startVariante(V, 'a', true) === 'a' && startVariante(V, 'quatsch', true) === 'c', 'Träger: gemerkte F8-Wahl gilt, Unsinn → c');
  for (const start of ['a', 'b', 'c', 'x']) {
    let v = startVariante(V, start, false), gesehen = new Set([v]);
    for (let i = 0; i < 12; i++) { v = naechsteVariante(V, v, false); gesehen.add(v); }
    pruefe(!gesehen.has('c') && gesehen.has('a') && gesehen.has('b'), `altes Schiff (Start ${start}): F8 nur A/B, nie C — ${[...gesehen]}`);
  }
  pruefe(naechsteVariante(V, 'a', true) === 'b' && naechsteVariante(V, 'b', true) === 'c' && naechsteVariante(V, 'c', true) === 'a', 'Träger: F8 A → B → C → A');
  pruefe(naechsteVariante(V, 'c', false) === 'a', 'altes Schiff steht (warum auch immer) auf c → F8 verlässt c');
  pruefe(naechsteVariante([{ id: 'c', anker: true }], 'c', false) === 'c', 'keine erlaubte Variante → bleibt');
  pruefe(!erlaubt(V[2], false) && erlaubt(V[2], true) && erlaubt(V[0], false), 'erlaubt()');
  pruefe(schluesselFuer(false) === 'schwarmfront.brueckeVariante' && schluesselFuer(true) === WAHL_SCHLUESSEL.anker && WAHL_SCHLUESSEL.anker !== WAHL_SCHLUESSEL.normal, 'alter Merk-Schlüssel unverändert, Träger eigener');
  // echter Stand der Liste (vor dem Zusammenführen ohne c, danach mit)
  pruefe(startVariante(BRUECKEN_VARIANTEN, null, false) === 'b', 'echte Liste: altes Schiff → B');
  const anker = BRUECKEN_VARIANTEN.find((v) => v.anker);
  pruefe(startVariante(BRUECKEN_VARIANTEN, null, true) === (anker ? anker.id : 'b'), 'echte Liste: Träger → ' + (anker ? anker.id : 'b (noch keine Anker-Variante)'));
}

console.log(`\n${geprueft - fehler}/${geprueft} Prüfungen bestanden` + (fehler ? ` — ${fehler} FEHLER` : ''));
if (fehler) process.exit(1);
