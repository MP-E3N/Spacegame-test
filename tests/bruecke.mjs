// ZWECK: Prüfungen ohne Browser für den Brückenraum (R24, umgebaut R25, `node tests/bruecke.mjs`) gegen die
//        Schnittstelle (Protokoll R24 Abschnitt D + R25 Abschnitt D'):
//   1) Form der Rückgabe (posten × { stand, blick, schirm }, uebersicht, lagetisch, begehbar, eingang, kapitaenRing,
//      funken, rauch, stoerung, Funktionen).
//   2) Leistung: Draw-Calls ≤ 40, Lichter fest, Kleinteile < 60, Schirmfarbe ≤ 1,0 (Bloom), Tischglas matt.
//   3) Licht fest: Anzahl/Typen gleich nach allen Alarmstufen + Störungen; HDR ≤ 30; keine neuen Objekte.
//   4) Alarm: Bänder grün/gelb/rot, Rot pulsiert, Grün ruhig; unbekannte Stufe wird abgelehnt.
//   5) Störung: Licht bricht ein und erholt sich, Stöße gedeckelt, Objektzahl gleich.
//   6) Begehbar: jeder stand ≥ 0,4 m von Hindernissen, eingang ≥ 0,3 m; alles vom Eingang erreichbar; Weg (Dijkstra
//      auf 5-cm-Raster, Körper r 0,3) vom Kapitänsring und vom Kapitänsplatz zu jeder Station; Kapitänsring frei
//      (alle 5°) und mit Blick auf den Tisch.
//   7) Schirme: Bildseite zum Bediener, Bild oben = oben, Sichtlinie frei; Übersicht ≥ 4,5 × 2,5 m, Unterkante über
//      Kopfhöhe, Mitte + 4 Ecken frei vom Kapitän (gebeugt, Draufsicht) und vom Eingang; Holo nicht verdeckt.
//   8) Funken/Rauch-Anker liegen auf Oberflächen.
//   R27 (Schnittstelle B): 9) Lageschirme waffen/technik (Format, Größe, gleiche Neigung/Höhe wie der Hauptschirm,
//      innerhalb der Wangen, beide zusammen im Bild vom Stand und gebeugt), 10) huelle enthält Pult + Schirme,
//      verdecker gegen Raycaster (Kapitän gebeugt + Ring), 11) Ambiente: stoerung = Teilmenge, flackern = eine Gruppe,
//      stromausfall (Notlicht rot, Schirme gedimmt, Anlauf versetzt) — alles kehrt auf die Grundwerte zurück.
//   R28 (Schnittstelle G): beide Varianten (A „Hufeisen“, B „Gefechtsstand“) laufen durch ALLE Prüfungen; dazu
//      gleiche Schlüssel in beiden, navigator.lage (≈ 2,2:1, ≥ 1,0 m), B-Hängeschirme mit Übersichts-Material,
//      Augpunkte hinter den Pulten, von denen etwas verdeckt sein MUSS.
//   R29 (Schnittstelle N): 13) navigator.regler gier/nick/roll — je unter seinem Fluglage-Drittel, Ø 7–9 cm, in huelle
//      und schirmfeld, vom Stand und aus der Rahmen-Ansicht frei und im Bild, setze() dreht im Uhrzeigersinn ohne
//      neue Objekte.
//   R30 (E-R30-2): 14) projektion — Form/Material (additiv, ohne Tiefe, beidseitig, Rückseite gespiegelt), Maße 3,2–4 m
//      in 880:480, Normale = Geometrie, lesbar vom Kapitän (gebeugt/Stand) + Ring + Eingang (Vorderseite, Proben frei),
//      nie über der Übersicht, keine Sichtlinie zu Übersicht/Pult-/Lageschirmen durch Fläche oder Kegel, Hüllen frei,
//      Kegel frei, Projektor-Kopf ohne fremde Geometrie, Uniforms ≤ 1, folgt schirmHell/Störung, genau 1 Draw-Call.
//   R31 (E-R31-1): 15) Drehsirene — an/aus (Uniform, Heck-Licht rot auf der Bahn im Takt der Phase, ~1 U/s, danach
//      exakt zurück), Kuppel deckend rot, Ausgabe ≤ 1, Notstrom (Stromausfall/Flackern), HDR in Rot; Pendelleuchten —
//      Stoß (Richtung, Spitze 8–15°, nach 8 s < 10 %), Licht folgt, Neigung lenkt aus (+ = +X) und kehrt zurück, Deckel
//      15°, kein Anschlag bei 15° in 24 Richtungen, verdecken Übersicht/Projektion nicht; 600 Bilder ohne neue Objekte;
//      Draw-Calls vorher → nachher.
//   R34 (E-R34-4/5/6): 16) Aufsatz-Monitore (3:1) + Geschützkamera am Schwenkarm (16:9, unter der Haube, im Hindernis),
//      S1 posten.*.bedien (Form, ganzer Weg ohne Anstoßen, Klemmen, keine neuen Objekte), Übersicht im 21 × 11-Raster frei
//      (Gegenprobe R33e-Monitore), Bedien-Bildausschnitt aus schirmfeld, Außen-Schirm (Form, lesbar, verdeckt nichts,
//      Gehäuse frei, dimmt mit); Pendel-Sicht auch auf den Außen-Schirm.
//   R35 (E-R35-4/5): 17) Waffen-Kamera fest im Feld (Reihe, Ebene, Feld, Pult-Ecken ≥ 0,1 m frei, Haube), Navigator
//      halbe Tafel + Schubhebel im Fach (5 Stellungen im Feld/Rahmen, Strahlen Stand/Rahmen → Tafel/Lage/Regler 0 am Hebel),
//      Kapitänsschirm + Schalter über dem Gradring (platte + 3 mm), Q-Ansicht Schild/Griff frei.
//   R39 (E-R39-3): 18) Kapitänspult auf Sockel + Steg — seitlich kein Durchblick, Boden unter dem Pult von 7 Augen
//      unsichtbar, tiefste Ecke 0, nichts von pult/rahmen/spanten über y 1,02 innerhalb r 1,856 (Gradring).
//   R48 (E-R48-1, nur C): Laufebene mit Höhe — Rasterflutung vom Eingang mit begehbar.boden (Stufe je Schritt ≤ stufe,
//      Boden unter dem Körper eben genug) erreicht alle Stände, den ganzen Kapitänsring auf dem Podest und den Holotisch-
//      Stand; Weg führt über die Treppe; Gehprobe mit grafik/bruecke/laufebene.js (= bruecke.js); Laufwege ≥ 1,5 m zwischen
//      den Möbelgruppen; jede Netz-Ecke und jedes Gehäuse innerhalb aller raumEbenen; 19) Glas mit 7 Facetten.
//   Jede Gegenprobe füttert die Prüfung mit absichtlich falschen Daten und MUSS anschlagen.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“ je Variante; Exit-Code 1 bei FEHLER.
//   `node tests/bruecke.mjs` = Vergleich + beide Varianten (je ein Kindprozess) · `node tests/bruecke.mjs b` = nur B ·
//   `node tests/bruecke.mjs --vorschau <ordner>` = Grundriss + zwei Blicke je Variante als PNG (Raycast, three-mesh-bvh).
import * as THREE from 'three';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const START = performance.now();
let M;
try { M = await import('../src/grafik/bruecke/raum.js'); }
catch (e) { console.error('tests/bruecke.mjs — src/grafik/bruecke/raum.js lädt nicht: ' + String(e.message).split('\n')[0]); process.exit(1); }
/** Fester Zufall (LCG) → reproduzierbare Gruppenwahl. */
const lcg = (saat) => () => ((saat = (Math.imul(saat, 1664525) + 1013904223) >>> 0) / 4294967296);

if (process.argv[2] === '--vorschau') {
  await vorschau(M, process.argv[3] ?? '.', lcg);
  process.exit(0);
}
if (!process.argv[2]) {
  // ---------- Elternlauf: Varianten-Liste + gleiche Schlüssel, dann jede Variante als eigener Prozess ----------
  const V = M.BRUECKEN_VARIANTEN, fehl = [];
  if (!Array.isArray(V) || V.map((v) => v.id).join() !== 'a,b,c' || !V.every((v) => typeof v.name === 'string' && v.name)) fehl.push('BRUECKEN_VARIANTEN ≠ [{a,…},{b,…},{c,…}]');
  if (V?.find((v) => v.id === 'c')?.anker !== true || V.some((v) => v.id !== 'c' && v.anker)) fehl.push('anker: nur C braucht den Brückenanker');
  const R = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, M.erstelleBruecke({ zufall: lcg(27), variante: id })]));
  /** Schlüssel-Gerüst (Funktionen/Box3/Vector3/Mesh als Typ, Objekte rekursiv bis Tiefe 3). */
  const geruest = (o, tiefe = 0) => {
    if (o === null) return 'null';
    if (typeof o === 'function') return 'fn';
    if (o?.isVector3) return 'v3'; if (o?.isBox3) return 'box3'; if (o?.isMesh) return 'mesh'; if (o?.isScene) return 'scene';
    if (Array.isArray(o)) return 'array';
    if (typeof o !== 'object' || tiefe >= 3) return typeof o;
    return '{' + Object.keys(o).sort().map((k) => k + ':' + (k === 'netze' ? 'obj' : geruest(o[k], tiefe + 1))).join(',') + '}';
  };
  const gA = geruest(R.a).replace('haengeschirme:null', 'haengeschirme:mesh'), gB = geruest(R.b);
  if (gA !== gB) {
    const a = gA.split(','), b = gB.split(',');
    fehl.push('Schlüssel ungleich: nur A ' + a.filter((x) => !b.includes(x)).join(' ') + ' · nur B ' + b.filter((x) => !a.includes(x)).join(' '));
  }
  // R47: C hat alle Schlüssel von A/B; dazu (nur C) glas, aussenLicht, podest, kapitaenAuge, begehbar.boden/ebenen, kapitaenRing.hoehe
  // R48: + holoStand, raumEbenen, rahmenBoxen, begehbar.stufe/gruppen
  const C_EXTRA = ['glas', 'aussenLicht', 'podest', 'kapitaenAuge', 'holoStand', 'raumEbenen', 'rahmenBoxen'];
  const ohneExtra = (r) => {
    const o = Object.fromEntries(Object.keys(r).filter((k) => !C_EXTRA.includes(k)).map((k) => [k, r[k]]));
    o.begehbar = { grenze: r.begehbar.grenze, hindernisse: r.begehbar.hindernisse };
    o.kapitaenRing = Object.fromEntries(Object.entries(r.kapitaenRing).filter(([k]) => k !== 'hoehe'));
    return o;
  };
  const gC = geruest(ohneExtra(R.c)).replace('haengeschirme:null', 'haengeschirme:mesh');
  if (gC !== gB) {
    const c = gC.split(','), b = gB.split(',');
    fehl.push('Schlüssel C ungleich: nur C ' + c.filter((x) => !b.includes(x)).join(' ') + ' · nur B ' + b.filter((x) => !c.includes(x)).join(' '));
  }
  if (!C_EXTRA.every((k) => k in R.c) || typeof R.c.begehbar.boden !== 'function' || !Array.isArray(R.c.begehbar.ebenen) || !(R.c.begehbar.stufe > 0) || !Array.isArray(R.c.begehbar.gruppen)) fehl.push('C: glas/aussenLicht/podest/holoStand/raumEbenen/begehbar.boden/ebenen/stufe/gruppen fehlen');
  // R47: A und B bitgleich zum Stand vor R47 (Fingerabdruck über Szene-Geometrie, Matrizen, Materialien, Lichter und die
  // Schnittstellen-Zahlen). WARUM fest eingetragen: C teilt Bausteine mit A/B (station() mit Pultform) — eine
  // Ergänzung dort darf A/B nicht verschieben. Ändert eine spätere Runde A/B ABSICHTLICH, neuen Wert hier eintragen.
  const FINGERABDRUCK = { a: '2824194fa47aa1cc', b: '868cb10e5b7c5ce5' };
  const fp = fingerabdruck(R.a), fpB = fingerabdruck(R.b);
  if (fp !== FINGERABDRUCK.a || fpB !== FINGERABDRUCK.b) fehl.push(`A/B nicht bitgleich: a ${fp} (soll ${FINGERABDRUCK.a}) · b ${fpB} (soll ${FINGERABDRUCK.b})`);
  // Gegenprobe Fingerabdruck: ein um 1 mm verschobener Schirm MUSS auffallen
  R.b.posten.navigator.schirm.position.x += 0.001;
  const fpGegen = fingerabdruck(R.b) !== fpB;
  R.b.posten.navigator.schirm.position.x -= 0.001; R.b.szene.updateMatrixWorld(true);
  const unbekannt = M.erstelleBruecke({ zufall: lcg(27), variante: 'xyz' });
  if (unbekannt.variante !== 'a') fehl.push('unbekannte Variante ≠ a');
  if (R.a.variante !== 'a' || R.b.variante !== 'b' || R.c.variante !== 'c') fehl.push('variante-Feld falsch');
  if (R.a.haengeschirme !== null || R.b.haengeschirme?.material !== R.b.uebersicht.material) fehl.push('haengeschirme: A null, B Material der Übersicht');
  // Gegenprobe: ein fehlender Schlüssel MUSS auffallen
  const kaputt = { ...R.b, posten: { ...R.b.posten, navigator: { ...R.b.posten.navigator, lage: undefined } } };
  const gegen = geruest(kaputt) !== gB;
  for (const r of [...Object.values(R), unbekannt]) r.entsorge();
  console.log(`\nVarianten: ${V?.map((v) => v.id + ' „' + v.name + '“').join(' · ')} · Schlüssel-Gerüst ${gA === gB && gC === gB ? 'gleich (A/B/C)' : 'UNGLEICH'} (${gB.length} Zeichen) · Gegenprobe fehlendes navigator.lage ${gegen ? 'erkannt' : 'NICHT erkannt'}`);
  console.log(`R47 A/B bitgleich: a ${fp} · b ${fpB} ${fp === FINGERABDRUCK.a && fpB === FINGERABDRUCK.b ? 'gleich' : 'UNGLEICH'} · Gegenprobe Schirm +1 mm ${fpGegen ? 'erkannt' : 'NICHT erkannt'}`);
  if (fehl.length || !gegen || !fpGegen) console.log('FEHLER: ' + fehl.join('; '));
  let code = fehl.length || !gegen || !fpGegen ? 1 : 0;
  const datei = fileURLToPath(import.meta.url);
  for (const v of ['a', 'b', 'c']) {
    const r = spawnSync(process.execPath, [datei, v], { encoding: 'utf8' });
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    if (r.status !== 0) code = 1;
  }
  console.log(`bruecke.mjs gesamt: ${code ? 'FEHLER' : 'alles ok'} · ${((performance.now() - START) / 1000).toFixed(1)} s`);
  process.exit(code);
}
const VARIANTE = process.argv[2];

const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const f2 = (v) => v.toArray().map((x) => x.toFixed(2)).join(' ');
const grad = (r) => (r * 180 / Math.PI).toFixed(0) + '°';

const t0 = performance.now();
const B = M.erstelleBruecke({ zufall: lcg(27), variante: VARIANTE });
const bauMs = performance.now() - t0;
if (B.variante !== VARIANTE) { console.error('Variante ' + VARIANTE + ' nicht gebaut (' + B.variante + ')'); process.exit(1); }

// ---------------- 1) Form ----------------
const POSTEN = ['navigator', 'waffen', 'technik', 'kapitaen'];
const formFehler = [];
for (const k of ['szene', 'posten', 'uebersicht', 'lagetisch', 'begehbar', 'eingang', 'setzeAlarm', 'aktualisiere', 'stoerung', 'kapitaenRing', 'funken', 'rauch', 'lichter']) if (!(k in B)) formFehler.push(k + ' fehlt');
if (!B.szene?.isScene) formFehler.push('szene ist keine Scene');
const istSchirm = (m) => m?.isMesh && m.material?.isMeshBasicMaterial && m.geometry?.type === 'PlaneGeometry' && !!m.material.map;
for (const p of POSTEN) {
  const x = B.posten?.[p];
  if (!x) { formFehler.push(p + ' fehlt'); continue; }
  if (!x.stand?.isVector3 || !x.blick?.isVector3) formFehler.push(p + ': stand/blick kein Vector3');
  if (!istSchirm(x.schirm)) formFehler.push(p + ': schirm keine Plane mit MeshBasicMaterial + Karte');
  if (x.schirm && x.schirm.parent !== B.szene) formFehler.push(p + ': schirm nicht in der Szene');
}
if (!istSchirm(B.uebersicht)) formFehler.push('uebersicht keine Plane mit MeshBasicMaterial + Karte');
const L = B.lagetisch;
if (!L?.mitte?.isVector3 || !(L.radius > 0) || !(L.hoehe > 0) || !(L.platte > 0)) formFehler.push('lagetisch unvollständig');
if (!B.eingang?.pos?.isVector3 || !B.eingang?.blick?.isVector3) formFehler.push('eingang unvollständig');
const G = B.begehbar?.grenze, H = B.begehbar?.hindernisse ?? [];
if (!G || !Array.isArray(H) || !H.length) formFehler.push('begehbar unvollständig');
const KR = B.kapitaenRing;
// R36: Vorbeugen je Kapitänsansicht aus der Schnittstelle (Augpunkte fest trotz größerem Ring); alte Werte als Rückfall
const VOR = KR?.vorbeugen ?? { gebeugt: 0.45, draufsicht: 1.5 };
if (!KR?.mitte?.isVector3 || !(KR.radius > 0) || !(KR.winkelMax > KR.winkelMin)) formFehler.push('kapitaenRing unvollständig');
if (typeof B.stoerung !== 'function') formFehler.push('stoerung keine Funktion');
zeile('Rückgabe nach Protokoll D/D\'', 'vollständig', formFehler.length ? formFehler.join('; ') : 'ok', !formFehler.length);
// R27 Schnittstelle B
const LAGE = ['navigator', 'waffen', 'technik']; // R28: navigator.lage = Fluglage
const bFehler = [];
for (const p of LAGE) {
  const s = B.posten[p]?.lage;
  if (!istSchirm(s)) bFehler.push(p + '.lage keine Plane mit MeshBasicMaterial + Karte');
  else if (s.parent !== B.szene) bFehler.push(p + '.lage nicht in der Szene');
  else if (s === B.posten[p].schirm || s.material === B.posten[p].schirm.material) bFehler.push(p + '.lage = Hauptschirm');
}
for (const p of POSTEN) {
  if (!B.posten[p].huelle?.isBox3 || B.posten[p].huelle.isEmpty()) bFehler.push(p + '.huelle keine Box3');
  const f = B.posten[p].schirmfeld;
  if (!f?.mitte?.isVector3 || !f?.normal?.isVector3 || !(f.breite > 0) || !(f.hoehe > 0)) bFehler.push(p + '.schirmfeld unvollständig');
}
if (!Array.isArray(B.verdecker) || B.verdecker.length < 10 || !B.verdecker.every((b) => b?.isBox3 && !b.isEmpty())) bFehler.push('verdecker keine Liste ≥ 10 Box3');
else for (const p of POSTEN) if (!B.verdecker.includes(B.posten[p].huelle)) bFehler.push('verdecker ohne ' + p + '.huelle');
for (const k of ['flackern', 'stromausfall']) if (typeof B[k] !== 'function') bFehler.push(k + ' keine Funktion');
if (B.schirmHell !== 1) bFehler.push('schirmHell ' + B.schirmHell + ' ≠ 1 in Ruhe');
if (B.stromAus !== false) bFehler.push('stromAus in Ruhe nicht false');
if (B.gruppen?.length !== 5) bFehler.push('gruppen ≠ 5');
zeile('R27 B: lage-Schirme, huelle, schirmfeld, verdecker, flackern/stromausfall/schirmHell/stromAus', 'vollständig', bFehler.length ? bFehler.join('; ') : `ok · ${B.verdecker.length} Verdecker · Gruppen ${B.gruppen.join('/')}`, !bFehler.length);
const schirmMats = new Set([...POSTEN.map((p) => B.posten[p].schirm.material), ...LAGE.map((p) => B.posten[p].lage.material), B.uebersicht.material]);
zeile('Jeder Schirm eigenes Material (map einzeln setzbar)', '8', schirmMats.size, schirmMats.size === 8);

// ---------------- 2) Leistung ----------------
const zaehle = () => {
  let dc = 0, dreiecke = 0, objekte = 0, lichter = [];
  B.szene.traverse((o) => {
    objekte++;
    if (o.isLight) lichter.push(o.type + (o.castShadow ? '+Schatten' : ''));
    if ((o.isMesh || o.isInstancedMesh) && o.visible) {
      dc++;
      const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      dreiecke += n * (o.isInstancedMesh ? o.count : 1);
    }
  });
  return { dc, dreiecke, objekte, lichter: lichter.sort().join(',') };
};
const z0 = zaehle();
const DC_MAX = { a: 40, b: 60, c: 55 }[VARIANTE]; // R47: C ≤ 55 (Auftrag PL)
zeile('Draw-Calls (ohne Holo, keine Schatten; R26: 24, R27: 28)', '≤ ' + DC_MAX, z0.dc, z0.dc <= DC_MAX);
zeile('Dreiecke (Instanzen mitgezählt)', '≤ 60 000', z0.dreiecke, z0.dreiecke <= 60000, false);
zeile('Bauzeit erstelleBruecke (node, ohne Umgebung)', '< 1500 ms', bauMs.toFixed(0) + ' ms', bauMs < 1500, false);
zeile('Lichter', '1 Halbkugel + 4 Punkt, ohne Schatten', z0.lichter,
  z0.lichter === 'HemisphereLight,PointLight,PointLight,PointLight,PointLight');
const instanzen = B.szene.getObjectByName('raum:lampen')?.count ?? 0; // R31: nur Status-Lampen (Pendelleuchten sind keine Kleinteile)
zeile('Kleinteile (Bedienelemente + Lampen)', '< 60 (R24: 571)', `${B.kleinteile} (davon Lampen-Instanzen ${instanzen})`, B.kleinteile < 60 && B.kleinteile >= instanzen);
const hellSchirm = [...schirmMats].map((m) => Math.max(m.color.r, m.color.g, m.color.b));
zeile('Schirmfarbe (Bloom-Schwelle 1,1)', '≤ 1,0', Math.max(...hellSchirm).toFixed(2), Math.max(...hellSchirm) <= 1.0);
const glas = B.szene.getObjectByName('raum:glas')?.material;
zeile('Tischglas matt', 'roughness ≥ 0,8', glas?.roughness, glas?.roughness >= 0.8);

// ---------------- 3) + 4) Alarm ----------------
const band = B.szene.getObjectByName('raum:band')?.material;
const hdrFehler = [];
const pruefeHdr = (wann) => {
  B.szene.traverse((o) => {
    if (o.isLight && !(o.intensity <= 30)) hdrFehler.push(wann + ' ' + o.type + ' ' + o.intensity);
    const m = o.material;
    if (m?.isMeshBasicMaterial && Math.max(m.color.r, m.color.g, m.color.b) > 30) hdrFehler.push(wann + ' ' + o.name);
    if (m?.emissive && m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 30) hdrFehler.push(wann + ' ' + o.name);
  });
};
const farbe = {}, pulsSpanne = {};
let tZeit = 0;
const schritt = (n = 1) => { for (let i = 0; i < n; i++) { tZeit += 1 / 60; B.aktualisiere(tZeit, 1 / 60); } };
const tA = performance.now(); let aufrufe = 0;
for (const st of M.ALARMSTUFEN) {
  const ok = B.setzeAlarm(st);
  schritt(180); aufrufe += 180;
  farbe[st] = band.color.clone();
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 120; i++) { schritt(); aufrufe++; const v = Math.max(band.color.r, band.color.g, band.color.b); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  pulsSpanne[st] = hi - lo;
  pruefeHdr(st);
  if (!ok) hdrFehler.push(st + ' abgelehnt');
}
const msJe = (performance.now() - tA) / aufrufe;
const fg = farbe.gruen, fy = farbe.gelb, fr = farbe.rot;
zeile('Bandfarbe grün / gelb / rot', 'g > r,b · r > g > b · r ≫ g', [fg, fy, fr].map((c) => c.toArray().map((x) => x.toFixed(2)).join('/')).join(' · '),
  fg.g > fg.r * 2 && fg.g > fg.b && fy.r > fy.g && fy.g > fy.b * 2 && fr.r > fr.g * 5);
zeile('Puls (Spanne der Bandhelligkeit in 2 s)', 'rot > 0,3 · grün/gelb < 0,01', `rot ${pulsSpanne.rot.toFixed(2)} · grün ${pulsSpanne.gruen.toFixed(3)} · gelb ${pulsSpanne.gelb.toFixed(3)}`,
  pulsSpanne.rot > 0.3 && pulsSpanne.gruen < 0.01 && pulsSpanne.gelb < 0.01);
zeile('Unbekannte Stufe', 'abgelehnt', B.setzeAlarm('lila') === false ? 'abgelehnt' : 'angenommen', B.setzeAlarm('lila') === false);
zeile('Rechenzeit aktualisiere', '< 0,05 ms', msJe.toFixed(4) + ' ms', msJe < 0.05, false);

// ---------------- 5) Störung ----------------
B.setzeAlarm('gruen'); schritt(240);
// Je Leuchtgruppe ein Messwert: 0–2 Raumlicht, 3 Tischlicht, 4 Band (grün-Anteil) — R27: Störung = Teilmenge
const punktLichter = B.lichter.filter((l) => l.isPointLight); // [tisch, backbord, steuerbord, heck]
const gruppenWert = (g) => (g < 3 ? punktLichter[g + 1].intensity : g === 3 ? punktLichter[0].intensity : band.color.g);
const NG = B.gruppen.length;
/** s Sekunden laufen; je Gruppe min/max der Werte. */
const messeG = (s) => {
  const lo = new Array(NG).fill(Infinity), hi = new Array(NG).fill(-Infinity);
  for (let i = 0; i < s * 60; i++) { schritt(); for (let g = 0; g < NG; g++) { const v = gruppenWert(g); lo[g] = Math.min(lo[g], v); hi[g] = Math.max(hi[g], v); } }
  return { lo, hi };
};
const ruheG = messeG(0.5);
const anteil = (m, g, w = 'lo') => m[w][g] / ruheG.hi[g];
const eingebrochen = (m) => [...Array(NG).keys()].filter((g) => anteil(m, g) < 0.5);
const ruhig = (m, tol = 0.995) => [...Array(NG).keys()].filter((g) => anteil(m, g) >= tol);
B.stoerung(0); const nullStoss = messeG(0.5);
const nStoss = B.stoerung(1); const stoss = messeG(0.5);
schritt(240); const danach = messeG(0.5);
const nKlein = B.stoerung(0.1); const klein = messeG(0.5); schritt(240);
for (let i = 0; i < 8; i++) B.stoerung(1);
const gedeckelt = B.alarm.stoer;
pruefeHdr('Störung');
const pz = (m) => [...Array(NG).keys()].map((g) => (anteil(m, g) * 100).toFixed(0)).join('/');
zeile('Störung(1): Teilmenge bricht ein (0,5 s), Rest ruhig — Gruppen ' + B.gruppen.join('/'), '3–4 < 50 % · ≥ 1 ≥ 99,5 %',
  `${pz(stoss)} % (${eingebrochen(stoss).length} von ${NG}, gemeldet ${nStoss})`, eingebrochen(stoss).length >= 3 && ruhig(stoss).length >= 1 && nStoss === NG - 1);
zeile('Störung(0,1): genau eine Gruppe', '1 betroffen · 4 ruhig', `${[...Array(NG).keys()].map((g) => (anteil(klein, g) * 100).toFixed(0)).join('/')} % (gemeldet ${nKlein})`,
  nKlein === 1 && ruhig(klein).length === NG - 1);
zeile('Störung: erholt nach 4 s · ohne Stoß ruhig', 'alle ±2 % · ±0,5 %', `min ${Math.min(...[...Array(NG).keys()].map((g) => anteil(danach, g) * 100)).toFixed(1)} % · ${Math.min(...[...Array(NG).keys()].map((g) => anteil(nullStoss, g) * 100)).toFixed(1)} %`,
  [...Array(NG).keys()].every((g) => anteil(danach, g) >= 0.98 && anteil(nullStoss, g) >= 0.995));
zeile('Störung: 8 Stöße addieren gedeckelt', '≤ 1', gedeckelt.toFixed(2), gedeckelt <= 1 && gedeckelt > 0.9);
schritt(300);

// ---------------- 11) Ambiente: flackern + stromausfall (R27) ----------------
{
  // flackern: nur die genannte Gruppe, danach genau zurück
  const gH = B.flackern(1, 0.6, 'heck');
  const fl = messeG(0.6); const flDanach = messeG(0.3);
  const nurHeck = eingebrochen(fl).join(',') === String(gH) && ruhig(fl).length === NG - 1;
  zeile('flackern(1, 0,6 s, \'heck\'): nur diese Gruppe, danach zurück', 'Heck < 50 %, Rest ±0,5 % · danach ±0,5 %',
    `${pz(fl)} % · danach min ${Math.min(...[...Array(NG).keys()].map((g) => anteil(flDanach, g) * 100)).toFixed(1)} %`,
    gH === 2 && nurHeck && ruhig(flDanach).length === NG);
  const zuf = new Set(); for (let i = 0; i < 30; i++) zuf.add(B.flackern(0.3, 0.05));
  const ungueltig = [B.flackern(1, 1, 'xyz'), B.flackern(0, 1), B.flackern(1, 0), B.flackern(1, 1, 7)];
  schritt(30);
  zeile('flackern ohne Gruppe: zufällig verteilt · ungültig → −1', '≥ 3 Gruppen · 4× −1', `${[...zuf].sort().join(',')} · ${ungueltig.join(',')}`,
    zuf.size >= 3 && [...zuf].every((g) => g >= 0 && g < NG) && ungueltig.every((g) => g === -1));

  // stromausfall: PL-Farbe 1,15 auf einem Schirm simulieren (schirme.js) → muss genau zurückkommen
  const S = B.posten.waffen.lage.material, H0 = B.posten.navigator.schirm.material;
  S.color.setRGB(1.15, 1.15, 1.15);
  const himmel = B.lichter.find((l) => l.isHemisphereLight);
  const ruheHimmel = { r: himmel.color.r, g: himmel.color.g, I: himmel.intensity };
  const tafel = B.szene.getObjectByName('raum:tafel').material, tafel0 = tafel.emissiveIntensity;
  const DAUER = 1.5;
  B.stromausfall(DAUER);
  const imAus = { an: B.stromAus }; schritt(30);
  Object.assign(imAus, { werte: [...Array(NG).keys()].map((g) => gruppenWert(g) / ruheG.hi[g]), hell: B.schirmHell, s: S.color.r, h0: H0.color.r, hr: himmel.color.r, hg: himmel.color.g, hI: himmel.intensity, tafel: tafel.emissiveIntensity / tafel0 });
  schritt(Math.round((DAUER - 0.5) * 60) + 1); // Ausfall vorbei → Anlauf
  // Anlauf: je Gruppe Zeitpunkt, ab dem sie dauerhaft ≥ 90 % ist; Schaltwechsel zählen
  const fest = new Array(NG).fill(0), wechsel = new Array(NG).fill(0), war = new Array(NG).fill(false);
  let hellFest = 0, hellMin = 1;
  for (let i = 0; i < 90; i++) {
    schritt();
    for (let g = 0; g < NG; g++) { const v = gruppenWert(g) / ruheG.hi[g], an = v >= 0.4; if (an !== war[g]) { wechsel[g]++; war[g] = an; } if (v < 0.9) fest[g] = (i + 1) / 60; }
    if (B.schirmHell < 1) hellFest = (i + 1) / 60;
    hellMin = Math.min(hellMin, B.schirmHell);
  }
  const spanne = Math.max(...fest) - Math.min(...fest);
  const nachher = { werte: [...Array(NG).keys()].map((g) => gruppenWert(g) / ruheG.hi[g]), hell: B.schirmHell, s: S.color.r, h0: H0.color.r, an: B.stromAus, hr: himmel.color.r, hI: himmel.intensity, tafel: tafel.emissiveIntensity / tafel0 };
  pruefeHdr('Stromausfall');
  zeile('stromausfall(1,5 s) nach 0,5 s: Gruppen · Schirme · Tafel', '≤ 5 % · schirmHell ≤ 0,2, Farbe × hell · ≤ 0,2',
    `${imAus.werte.map((v) => (v * 100).toFixed(1)).join('/')} % · ${imAus.hell.toFixed(2)} (1,15 → ${imAus.s.toFixed(3)}, 1,0 → ${imAus.h0.toFixed(3)}) · ${imAus.tafel.toFixed(2)}`,
    imAus.an && imAus.werte.every((v) => v <= 0.05) && imAus.hell <= 0.2 && Math.abs(imAus.s - 1.15 * imAus.hell) < 1e-4 && Math.abs(imAus.h0 - imAus.hell) < 1e-4 && imAus.tafel <= 0.2);
  zeile('stromausfall: Notlicht (Halbkugel) rot, nicht schwarz', 'r > 4·g · I ≥ 0,3', `r ${imAus.hr.toFixed(2)} g ${imAus.hg.toFixed(3)} · I ${imAus.hI.toFixed(2)} (Ruhe r ${ruheHimmel.r.toFixed(2)} g ${ruheHimmel.g.toFixed(2)} I ${ruheHimmel.I.toFixed(2)})`,
    imAus.hr > 4 * imAus.hg && imAus.hI >= 0.3);
  zeile('Wiederanlauf: gruppenweise versetzt, flackernd · Schirme flackern mit', 'Spanne ≥ 0,1 s · ≥ 1 Gruppe ≥ 3 Wechsel · Schirm < 1 im Anlauf',
    `fest ${fest.map((t) => t.toFixed(2)).join('/')} s (Spanne ${spanne.toFixed(2)}) · Wechsel ${wechsel.join('/')} · Schirm bis ${hellFest.toFixed(2)} s, min ${hellMin.toFixed(2)}`,
    spanne >= 0.1 && wechsel.some((w) => w >= 3) && hellFest > 0);
  zeile('Nach Ausfall + 1,5 s: alles auf Grundwert, Farbe genau zurück', '±0,5 % · schirmHell 1 · 1,15/1,0 · stromAus false',
    `${nachher.werte.map((v) => (v * 100).toFixed(1)).join('/')} % · ${nachher.hell} · ${nachher.s}/${nachher.h0} · Himmel r ${nachher.hr.toFixed(2)} I ${nachher.hI.toFixed(2)} · ${nachher.an}`,
    nachher.werte.every((v) => v >= 0.995 && v <= 1.005) && nachher.hell === 1 && Math.abs(nachher.s - 1.15) < 1e-6 && Math.abs(nachher.h0 - 1) < 1e-6
      && !nachher.an && Math.abs(nachher.hr - ruheHimmel.r) < 1e-3 && Math.abs(nachher.hI - ruheHimmel.I) < 1e-3 && Math.abs(nachher.tafel - 1) < 1e-6);
  S.color.setRGB(1, 1, 1);
  // Gegenprobe: ohne Aufruf bleibt alles hell (kein Dauer-Dunkel durch Reste)
  const leer = messeG(2);
  zeile('Gegenprobe: 2 s ohne Ambiente-Aufruf', 'alle ±0,5 %, schirmHell 1', `min ${Math.min(...[...Array(NG).keys()].map((g) => anteil(leer, g) * 100)).toFixed(1)} % · ${B.schirmHell}`, ruhig(leer).length === NG && B.schirmHell === 1);
  // Dauerbetrieb: 60 s mit zufälligem Ambiente → keine neuen Objekte, Zeit je Bild
  const tD = performance.now();
  for (let i = 0; i < 3600; i++) { if (i % 97 === 0) B.flackern(0.7, 0.4); if (i % 211 === 0) B.stoerung(0.6); if (i === 1200) B.stromausfall(1); schritt(); }
  zeile('Rechenzeit aktualisiere mit Ambiente (60 s)', '< 0,05 ms', ((performance.now() - tD) / 3600).toFixed(4) + ' ms', (performance.now() - tD) / 3600 < 0.05, false);
}
schritt(300);
zeile('HDR-Deckel (Lichter, Basis-Farben, Leuchtkarten)', '≤ 30', hdrFehler.length ? hdrFehler.join('; ') : 'ok', !hdrFehler.length);
const z1 = zaehle();
zeile('Nach Alarm + Störung + 20 s aktualisiere: Objekte/Lichter/DC gleich', z0.objekte + ' / ' + z0.lichter.split(',').length + ' / ' + z0.dc,
  z1.objekte + ' / ' + z1.lichter.split(',').length + ' / ' + z1.dc, z1.objekte === z0.objekte && z1.lichter === z0.lichter && z1.dc === z0.dc);

// ---------------- 6) Begehbar ----------------
const RADIUS = 0.3;
// R47 C: flache Pulte (Feld 65° aus der Senkrechten, Oberkante ≤ 1,15 m) — vom Stand (Auge 1,7 m) liegt die Normale der
// Schirme flacher zum Blick; die Rahmen-Ansicht (tafeln.rahmen) schaut senkrecht darauf. Grenzen dafür etwas tiefer.
const N_FLACH = VARIANTE === 'c' ? 0.65 : 0.7, N_FLACH_AUF = VARIANTE === 'c' ? 0.58 : 0.7, AUG_MAX = VARIANTE === 'c' ? 2.25 : 2.1;
const abstandKasten = (x, z, k) => Math.hypot(Math.max(k.minX - x, 0, x - k.maxX), Math.max(k.minZ - z, 0, z - k.maxZ));
const freiheit = (x, z, hind = H) => {
  let d = Math.min(x - G.minX, G.maxX - x, z - G.minZ, G.maxZ - z);
  for (const k of hind) d = Math.min(d, abstandKasten(x, z, k));
  return d;
};
const stande = Object.fromEntries(POSTEN.map((p) => [p, B.posten[p].stand]));
// R47/R48: in C steht der Kapitän auf dem Podest (R48 begehbar); posten.kapitaen.stand ist der Ringpunkt 0° auf dem Podest
// (Auge 0,6 + 1,7 m = B.kapitaenAuge). Alle Blick- und Augprüfungen des Kapitäns gehen von dort aus.
const kapPlatz = VARIANTE === 'c' ? B.kapitaenAuge.clone() : stande.kapitaen;
const standText = Object.entries(stande).map(([k, v]) => `${k} ${freiheit(v.x, v.z).toFixed(2)}`).join(' · ') + ` · eingang ${freiheit(B.eingang.pos.x, B.eingang.pos.z).toFixed(2)}`;
zeile('Abstand stand → Wand/Hindernis (eingang ≥ 0,3)', '≥ 0,40 m', standText,
  Object.values(stande).every((v) => freiheit(v.x, v.z) >= 0.4) && freiheit(B.eingang.pos.x, B.eingang.pos.z) >= RADIUS);
const s0 = B.posten.waffen.stand, kisteW = { minX: s0.x - 0.1, maxX: s0.x + 0.1, minZ: s0.z - 0.1, maxZ: s0.z + 0.1 };
zeile('Gegenprobe: Kiste auf dem Waffen-stand', '< 0,40 m', freiheit(s0.x, s0.z, [...H, kisteW]).toFixed(2), freiheit(s0.x, s0.z, [...H, kisteW]) < 0.4);

// Dijkstra auf 5-cm-Raster (8 Nachbarn, √2 diagonal) → Weglänge in m von beliebigen Startpunkten
// R48 (E-R48-1): mit Laufebene (C: begehbar.boden) ist eine Zelle nur frei, wenn der Boden unter dem Körper (Mitte + 8
// Randpunkte, r 0,3) um ≤ begehbar.stufe von der Mitte abweicht (Regel wie grafik/bruecke/laufebene.js, hier mit r 0,3
// statt 0,28 — strenger), und ein Rasterschritt darf höchstens stufe steigen/fallen. wege().stufeMax = größter Schritt.
const BODEN = typeof B.begehbar?.boden === 'function' ? B.begehbar.boden : null, STUFE = B.begehbar?.stufe ?? 0.25;
const RAND8 = [...Array(8).keys()].map((i) => [Math.cos(i * Math.PI / 4) * RADIUS, Math.sin(i * Math.PI / 4) * RADIUS]);
const bodenOk = (x, z, boden = BODEN) => { if (!boden) return true; const b0 = boden(x, z); for (const [dx, dz] of RAND8) if (Math.abs(boden(x + dx, z + dz) - b0) > STUFE) return false; return true; };
const Z = 0.05, NX = Math.round((G.maxX - G.minX) / Z) + 1, NZ = Math.round((G.maxZ - G.minZ) / Z) + 1;
const zelle = (v) => Math.round((v.z - G.minZ) / Z) * NX + Math.round((v.x - G.minX) / Z);
const freiRaster = (hind, boden = BODEN) => { const f = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = G.minX + i * Z, z = G.minZ + j * Z; f[j * NX + i] = freiheit(x, z, hind) >= RADIUS && bodenOk(x, z, boden) ? 1 : 0; } return f; };
const wege = (frei, starts, boden = BODEN) => {
  const d = new Float64Array(NX * NZ).fill(Infinity), heap = []; // Float64: Float32 rundete ab → w > d[c] verwarf Knoten
  const hb = boden ? new Float64Array(NX * NZ) : null, vor = new Int32Array(NX * NZ).fill(-1);
  if (hb) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) hb[j * NX + i] = boden(G.minX + i * Z, G.minZ + j * Z);
  const push = (c, w) => { heap.push([w, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (const s of starts) { const c = zelle(s); if (frei[c]) { d[c] = 0; push(c, 0); } }
  const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const [w, c] = pop(); if (w > d[c]) continue;
    const i = c % NX, j = (c / NX) | 0;
    for (const [di, dj, k] of N8) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue;
      const n = b * NX + a; if (!frei[n]) continue;
      if (di && dj && (!frei[j * NX + a] || !frei[b * NX + i])) continue; // keine Ecke schneiden
      if (hb && Math.abs(hb[n] - hb[c]) > STUFE) continue;                // R48: keine Stufe > stufe je Schritt
      const nw = w + k * Z; if (nw < d[n]) { d[n] = nw; vor[n] = c; push(n, nw); }
    }
  }
  const f = (v) => d[zelle(v)];
  let sm = 0; if (hb) for (let c = 0; c < d.length; c++) if (vor[c] >= 0) sm = Math.max(sm, Math.abs(hb[c] - hb[vor[c]]));
  f.stufeMax = sm;
  /** Rasterweg Start → v als Punkte (x, z), jeder n-te. */
  f.pfad = (v, n = 6) => { const p = []; let c = zelle(v), k = 0; if (!isFinite(d[c])) return null; while (c >= 0) { if (k++ % n === 0 || vor[c] < 0) p.push([G.minX + (c % NX) * Z, G.minZ + ((c / NX) | 0) * Z]); c = vor[c]; } return p.reverse(); };
  return f;
};
const FREI = freiRaster(H);
const vomEingang = wege(FREI, [B.eingang.pos]);
const ringPunkte = [];
for (let w = KR.winkelMin; w <= KR.winkelMax + 1e-9; w += 5 * Math.PI / 180) ringPunkte.push({ w, p: KR.punkt ? KR.punkt(w) : new THREE.Vector3(KR.mitte.x - Math.sin(w) * KR.radius, 0, KR.mitte.z - Math.cos(w) * KR.radius) });
// R48 C: das Podest ist begehbar (E-R48-1) — Geländer zählen als Hindernis wie alles andere, der Ring muss zu Fuß erreichbar sein
const ringFrei = ringPunkte.filter(({ p }) => freiheit(p.x, p.z, H) < RADIUS || !bodenOk(p.x, p.z)).map(({ w }) => grad(w));
const HOLO = VARIANTE === 'c' ? B.holoStand?.stand : null;
const nichtErreicht = [...Object.entries(stande).filter(([, v]) => !isFinite(vomEingang(v))).map(([k]) => k),
  ...ringPunkte.filter(({ p }) => !isFinite(vomEingang(p))).map(({ w }) => 'Ring ' + grad(w)),
  ...(VARIANTE === 'c' && !(HOLO && isFinite(vomEingang(HOLO))) ? ['Holotisch-Stand'] : [])];
zeile(VARIANTE === 'c' ? 'Vom Eingang erreichbar (C: Laufebene mit Höhe): alle stand + ganzer Kapitänsring auf dem Podest + Holotisch-Stand (Körper r 0,3)' : 'Vom Eingang erreichbar: alle stand + ganzer Kapitänsring (Körper r 0,3)', 'alle', nichtErreicht.length ? nichtErreicht.join(', ') : 'alle', !nichtErreicht.length);
const sperre = wege(freiRaster([...H, { minX: G.minX, maxX: G.maxX, minZ: B.eingang.pos.z + 0.5, maxZ: B.eingang.pos.z + 0.7 }]), [B.eingang.pos]);
zeile('Gegenprobe: Querwand hinter dem Eingang', 'Navigator unerreichbar', isFinite(sperre(B.posten.navigator.stand)) ? 'erreichbar' : 'unerreichbar', !isFinite(sperre(B.posten.navigator.stand)));
zeile('Kapitänsring frei (alle 5°, Körper r 0,3)', `${grad(KR.winkelMin)} … ${grad(KR.winkelMax)}, r ${KR.radius}`, ringFrei.length ? 'blockiert bei ' + ringFrei.join(', ') : `${ringPunkte.length} Punkte frei`,
  !ringFrei.length && KR.winkelMax >= (VARIANTE === 'c' ? 75 : 100) * Math.PI / 180 && KR.winkelMin <= -(VARIANTE === 'c' ? 75 : 100) * Math.PI / 180);
const ringKiste = KR.punkt ? KR.punkt(Math.PI / 2) : null;
zeile('Gegenprobe: Kiste auf dem Ring bei +90°', 'blockiert', ringKiste && freiheit(ringKiste.x, ringKiste.z, [...H, { minX: ringKiste.x - 0.1, maxX: ringKiste.x + 0.1, minZ: ringKiste.z - 0.1, maxZ: ringKiste.z + 0.1 }]) < RADIUS ? 'blockiert' : 'frei',
  !!ringKiste && freiheit(ringKiste.x, ringKiste.z, [...H, { minX: ringKiste.x - 0.1, maxX: ringKiste.x + 0.1, minZ: ringKiste.z - 0.1, maxZ: ringKiste.z + 0.1 }]) < RADIUS);
// Wege
const vomRing = wege(FREI, ringPunkte.map(({ p }) => p));
const vomKap = wege(FREI, [stande.kapitaen]);
const STATIONEN = ['navigator', 'waffen', 'technik'];
if (VARIANTE === 'c') {
  // ---- R48 (E-R48-1) Laufebene mit Höhe: Podest, Treppen, Kapitänsring, Holotisch, Laufwege ----
  const PH = B.podest.hoehe, R48 = [];
  // Ring + Kapitäns-stand auf dem Podest, Augenhöhe = Boden + 1,7 an allen Ständen
  const ringHoch = ringPunkte.filter(({ p }) => Math.abs(BODEN(p.x, p.z) - PH) > 1e-9).map(({ w }) => grad(w));
  const augeFehl = POSTEN.filter((p) => Math.abs(stande[p].y - (BODEN(stande[p].x, stande[p].z) + 1.7)) > 1e-6);
  zeile('C: Kapitänsring ganz auf dem Podest (Boden 0,6) · Augenhöhe stand = Boden + 1,7 (Kapitän 2,3 m, Ringpunkt 0°)', 'alle',
    `${ringHoch.length ? 'Ring tief bei ' + ringHoch.join(',') : 'Ring ' + ringPunkte.length + ' Punkte auf 0,6'} · ${augeFehl.length ? 'Auge falsch: ' + augeFehl.join(',') : POSTEN.map((p) => p + ' ' + stande[p].y.toFixed(2)).join(' / ')}`,
    !ringHoch.length && !augeFehl.length && stande.kapitaen.distanceTo(kapPlatz) < 1e-6);
  // Treppen als Weg: kürzester Weg Eingang → Ring 0° führt über eine Treppe (höchster Punkt 0,6, Zwischenstufen
  // betreten), keine Stufe > stufe je Rasterschritt; Gegenprobe: ohne Treppen (Boden nur 0 | 0,6) ist der Ring unerreichbar
  const ring0 = KR.punkt(0), weg0 = vomEingang.pfad(ring0, 1) ?? [];
  const hoehen = new Set(weg0.map(([x, z]) => BODEN(x, z).toFixed(2)));
  const ohneTreppe = (x, z) => (BODEN(x, z) >= PH - 1e-9 ? PH : 0);
  const sperrT = wege(freiRaster(H, ohneTreppe), [B.eingang.pos], ohneTreppe);
  zeile('C: Treppen als Weg — Eingang → Ring 0° über Stufen (Höhen auf dem Weg) · größte Stufe je Rasterschritt ≤ begehbar.stufe · Weglänge', `0,15/0,30/0,45 dabei · ≤ ${STUFE}`,
    `Höhen ${[...hoehen].sort().join('/')} · Stufe max ${vomEingang.stufeMax.toFixed(3)} m · ${vomEingang(ring0).toFixed(1)} m`,
    ['0.15', '0.30', '0.45', '0.60'].every((h) => hoehen.has(h)) && vomEingang.stufeMax <= STUFE + 1e-9 && isFinite(vomEingang(ring0)));
  zeile('Gegenprobe: Boden ohne Treppen (nur 0 | 0,6)', 'Ring unerreichbar', isFinite(sperrT(ring0)) ? 'erreichbar' : 'unerreichbar', !isFinite(sperrT(ring0)));
  // Gehprobe mit der Regel aus grafik/bruecke/laufebene.js (dieselbe wie bruecke.js, Körper 0,28 m, 60 Hz, 2,2 m/s):
  // (1) Rasterweg Eingang → Ring 0° abgehen: kommt an, Auge 1,7 → 2,3 ohne Sprung > 0,05 m je Bild;
  // (2) vom Ring geradeaus zum Tisch: bleibt vor der Podestkante stehen (r ≥ Bogen + Körper), Auge bleibt 2,3;
  // (3) vom Hauptboden quer gegen die Podest-Seite: bleibt vor dem Geländer stehen, Auge bleibt 1,7.
  const { laufebene } = await import('../src/grafik/bruecke/laufebene.js');
  const LE = laufebene(B.begehbar, 0.28), DT = 1 / 60, V0 = 2.2;
  const gehe = (start, punkte, maxS = 90) => {
    const p = { x: start[0], z: start[1] }; let aug = LE.auge(p.x, p.z), sprung = 0, i = 0, t = 0, steck = 0, augMin = aug, augMax = aug;
    while (i < punkte.length && t < maxS) {
      const [zx, zz] = punkte[i], dx = zx - p.x, dz = zz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.12) { i++; continue; }
      const v = Math.min(V0, d / DT), ax = p.x, az = p.z;
      LE.schritt(p, dx / d * v, dz / d * v, DT);
      const neu = LE.augeNach(aug, p.x, p.z, DT); sprung = Math.max(sprung, Math.abs(neu - aug)); aug = neu;
      augMin = Math.min(augMin, aug); augMax = Math.max(augMax, aug);
      steck = Math.hypot(p.x - ax, p.z - az) < 1e-4 ? steck + DT : 0; if (steck > 1) break;
      t += DT;
    }
    for (let k = 0; k < 30; k++) aug = LE.augeNach(aug, p.x, p.z, DT);
    return { p, aug, sprung, an: i >= punkte.length, t, augMin, augMax };
  };
  const g1 = gehe([B.eingang.pos.x, B.eingang.pos.z], vomEingang.pfad(ring0, 8) ?? []);
  const geradeaus = (start, richt, s) => gehe(start, [[start[0] + richt[0] * s, start[1] + richt[1] * s]], 4);
  // (2) am Ringpunkt, wo OHNE Bodenregel nichts im Weg steht (das Kapitänspult deckt die Mitte ab) — mit Regel muss die
  //     Podestkante allein stoppen
  const LEo = laufebene({ grenze: B.begehbar.grenze, hindernisse: B.begehbar.hindernisse }, 0.28);
  const radial = (le, w) => { const s = KR.punkt(w), d = [L.mitte.x - s.x, L.mitte.z - s.z], n = Math.hypot(...d), p = { x: s.x, z: s.z }; for (let k = 0; k < 180; k++) le.schritt(p, d[0] / n * V0, d[1] / n * V0, DT); return Math.hypot(p.x - L.mitte.x, p.z - L.mitte.z); };
  const w2 = ringPunkte.map(({ w }) => w).find((w) => radial(LEo, w) < 2.25) ?? 0, s2 = KR.punkt(w2);
  const g2 = gehe([s2.x, s2.z], [[L.mitte.x, L.mitte.z]], 4);
  const kanteR = Math.hypot(g2.p.x - L.mitte.x, g2.p.z - L.mitte.z);
  const tStart = [stande.technik.x, stande.technik.z], g3 = geradeaus(tStart, [1, 0], 3);
  const g1Ok = g1.an && Math.abs(g1.aug - (PH + 1.7)) < 0.01 && g1.sprung <= 0.05;
  const g2Ok = kanteR >= 2.25 + 0.27 && g2.augMin > PH + 1.7 - 1e-6;
  const g3Ok = g3.p.x < -M.RAUM_C.podestX && g3.augMax < 1.7 + 1e-6;
  zeile('C: Gehprobe (laufebene.js = bruecke.js-Regel, 60 Hz) — Eingang → Treppe → Ring 0° · vom Ring zum Tisch · vom Technik-Stand gegen das Podest', 'an, Auge 2,3, Sprung ≤ 0,05 · stoppt vor der Kante · stoppt am Geländer',
    `(1) ${g1.an ? 'an' : 'NICHT an'} nach ${g1.t.toFixed(1)} s, Auge ${g1.aug.toFixed(3)} m, Sprung ${g1.sprung.toFixed(3)} m/Bild · (2) Ring ${grad(w2)} stoppt bei r ${kanteR.toFixed(2)} m, Auge ≥ ${g2.augMin.toFixed(2)} · (3) stoppt bei x ${g3.p.x.toFixed(2)}, Auge ≤ ${g3.augMax.toFixed(2)}`,
    g1Ok && g2Ok && g3Ok);
  // Gegenprobe: ohne Bodenregel (Boden ignoriert) liefe man vom Ring über die Kante bis an den Tisch
  const rO = radial(LEo, w2);
  zeile('Gegenprobe: Gehprobe (2) ohne begehbar.boden (Ringpunkt ' + grad(w2) + ')', 'läuft über die Kante (r < 2,25)', `r ${rO.toFixed(2)} m`, rO < 2.25);
  // Holotisch: Stand an der Bugseite frei (≥ 0,4), erreichbar, nicht eingeklemmt (freie Fläche im Umkreis 1 m ≥ 60 %),
  // Blick auf die Tischmitte
  const HS = B.holoStand, hf = freiheit(HS.stand.x, HS.stand.z);
  let nFrei = 0, nAlle = 0;
  for (let dx = -1; dx <= 1 + 1e-9; dx += 0.1) for (let dz = -1; dz <= 1 + 1e-9; dz += 0.1) if (Math.hypot(dx, dz) <= 1) { nAlle++; if (FREI[zelle({ x: HS.stand.x + dx, z: HS.stand.z + dz })]) nFrei++; }
  const hBlick = HS.blick.clone().sub(HS.stand), hDist = Math.hypot(HS.stand.x - L.mitte.x, HS.stand.z - L.mitte.z) - M.TISCH.rand;
  zeile('C: Holotisch-Stand (Bugseite) — frei ≥ 0,4 · erreichbar · Fläche im Umkreis 1 m frei ≥ 60 % · Abstand zur Tischkante 0,3–0,8 · Blick zur Tischmitte', 'alle',
    `frei ${hf.toFixed(2)} m · Weg ${vomEingang(HS.stand).toFixed(1)} m · Umkreis ${(100 * nFrei / nAlle).toFixed(0)} % · Kante ${hDist.toFixed(2)} m · Blick ${f2(hBlick.normalize())}`,
    hf >= 0.4 && isFinite(vomEingang(HS.stand)) && nFrei / nAlle >= 0.6 && hDist >= 0.3 && hDist <= 0.8 && HS.blick.y < HS.stand.y);
  // Laufwege: kleinster Abstand zwischen den Hindernis-Kästen je zweier Möbelgruppen (Pulte, Insel = Tisch + Kapitänspult
  // + Geländer, Brüstung) und von jeder Gruppe zu allem übrigen (Schränke, Wandpulte, Wände) ≥ 1,5 m
  const GR = B.begehbar.gruppen ?? [];
  const abK = (a, b) => Math.hypot(Math.max(a.minX - b.maxX, 0, b.minX - a.maxX), Math.max(a.minZ - b.maxZ, 0, b.minZ - a.maxZ));
  const minAb = (A, Bs) => { let m = Infinity; for (const a of A) for (const b of Bs) m = Math.min(m, abK(a, b)); return m; };
  const inGruppe = new Set(GR.flatMap((g) => g.hindernisse)), rest = H.filter((h) => !inGruppe.has(h));
  const paare = [];
  for (let i = 0; i < GR.length; i++) for (let j = i + 1; j < GR.length; j++) paare.push([GR[i].name + '|' + GR[j].name, minAb(GR[i].hindernisse, GR[j].hindernisse)]);
  for (const g of GR.filter((g) => g.name !== 'bruestung' && g.name !== 'insel')) {
    const wand = Math.min(g.hindernisse.reduce((m, h) => Math.min(m, h.minX - G.minX, G.maxX - h.maxX, h.minZ - G.minZ), Infinity) + 0.3);
    paare.push([g.name + '|rest', Math.min(minAb(g.hindernisse, rest), wand)]);
  }
  const eng = paare.filter(([, d]) => d < 1.5);
  const minPaar = paare.reduce((a, b) => (b[1] < a[1] ? b : a), ['', Infinity]);
  zeile('C: Laufwege — kleinster Abstand der Hindernis-Kästen je zweier Möbelgruppen (Pulte, Insel, Brüstung) und Pult → übrige Möbel/Wände', '≥ 1,5 m',
    `${paare.length} Paare · min ${minPaar[1].toFixed(2)} m (${minPaar[0]})${eng.length ? ' · ENG: ' + eng.map(([n, d]) => n + ' ' + d.toFixed(2)).join(', ') : ''} · ${paare.map(([n, d]) => n + ' ' + d.toFixed(2)).join(' · ')}`,
    GR.length === 5 && !eng.length);
  // Gegenprobe: Navigator 1 m Richtung Tisch verschoben → Laufweg zur Insel < 1,5
  const navG = GR.find((g) => g.name === 'navigator')?.hindernisse ?? [], insel = GR.find((g) => g.name === 'insel')?.hindernisse ?? [];
  const dx0 = -Math.sign(stande.navigator.x) * 1.0;
  const navV = navG.map((h) => ({ minX: h.minX + dx0, maxX: h.maxX + dx0, minZ: h.minZ, maxZ: h.maxZ }));
  zeile('Gegenprobe: Navigator-Kästen 1 m zur Insel geschoben', '< 1,5 m', minAb(navV, insel).toFixed(2) + ' m', minAb(navV, insel) < 1.5);
} else zeile('Weg Kapitänsring (A/D) → Station', '≤ 1,0 m', STATIONEN.map((s) => `${s} ${vomRing(stande[s]).toFixed(2)}`).join(' · '), STATIONEN.every((s) => vomRing(stande[s]) <= 1.0));
zeile('Weg Kapitänsplatz (fest, Heck) → Station', '≤ 3,5 m (Navigator geometrisch ≥ 6 m)', STATIONEN.map((s) => `${s} ${vomKap(stande[s]).toFixed(2)}`).join(' · '),
  STATIONEN.every((s) => vomKap(stande[s]) <= 3.5), false);
const luft = STATIONEN.map((s) => stande[s].distanceTo(stande.kapitaen)).map((d) => d.toFixed(2)).join(' / ');
zeile('Luftlinie Kapitänsplatz → Station (R24: 6,5 m Wandpulte)', 'Info', luft + ' m', true);
const tischAbstand = Math.hypot(kapPlatz.x - L.mitte.x, kapPlatz.z - L.mitte.z) - L.radius;
// R36: das Kapitänspult steht jetzt ZWISCHEN Ring und Tisch (r 1,87–2,19) → aufrecht 1,05 m; gemessen wird zusätzlich das
// Arbeitsauge (gebeugt, r = Ring − vorbeugen.gebeugt), das wie vor R36 nah über dem Rand liegt.
const beugAbstand = KR.radius - VOR.gebeugt - L.radius;
zeile('Kapitän: Abstand Auge → Plattenrand (waagrecht) · aufrecht / gebeugt', '≤ 1,1 / 0,2 … 1,0 m', tischAbstand.toFixed(2) + ' / ' + beugAbstand.toFixed(2) + ' m', tischAbstand >= 0.4 && tischAbstand <= 1.1 && beugAbstand >= 0.2 && beugAbstand <= 1.0);
zeile('Lagetisch: radius / hoehe / mitte über Platte', '1,5–1,8 / ≈0,6 / 0,3–0,4 m', `${L.radius} / ${L.hoehe} / ${(L.mitte.y - L.platte).toFixed(2)}`,
  L.radius >= 1.5 && L.radius <= 1.8 && Math.abs(L.hoehe - 0.6) < 0.15 && L.mitte.y - L.platte > 0.3 && L.mitte.y - L.platte < 0.4);
// Pultabstand zur Tischkante (Hufeisen): nächster Hindernispunkt der Station vom Tischmittelpunkt − Tischrand 1,83
const tischM = new THREE.Vector3(L.mitte.x, 0, L.mitte.z);
const pultAbstand = STATIONEN.map((s) => {
  const st = stande[s], rStand = Math.hypot(st.x - tischM.x, st.z - tischM.z);
  return rStand + 0.6 - 1.83;
});
// R48 C: Pulte stehen NEBEN der Insel (Laufwege ≥ 1,5 m, eigene Zeile „C: Laufwege“) — Hufeisen-Abstand dort nur Info
zeile(VARIANTE === 'c' ? 'Pultfront → Tischkante (C: Info, Pulte neben der Insel)' : 'Pultfront → Tischkante (Hufeisen)', VARIANTE === 'c' ? 'Info' : '1,2 … 1,8 m', pultAbstand.map((d) => d.toFixed(2)).join(' / '), VARIANTE === 'c' || pultAbstand.every((d) => d >= 1.2 && d <= 1.8));

// ---------------- 7) Schirme und Sichtlinien ----------------
B.szene.updateMatrixWorld(true);
const ziele = [];
B.szene.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.geometry.computeBoundingSphere(); ziele.push(o); } });
const ray = new THREE.Raycaster();
/** Erster Treffer auf dem Weg auge → punkt; frei = nichts davor (bzw. erster Treffer ist das Zielobjekt). */
const sichtAuf = (auge, punkt, zielObj = null) => {
  const r = punkt.clone().sub(auge), d = r.length();
  ray.set(auge, r.normalize()); ray.near = 0; ray.far = zielObj ? d + 0.05 : d - 0.01;
  const t = ray.intersectObjects(ziele, false)[0];
  if (!t) return zielObj ? 'kein Treffer' : 'frei';
  return t.object === zielObj ? 'frei' : t.object.name + ' @' + t.distance.toFixed(2) + '/' + d.toFixed(2);
};
const sicht = (auge, schirm) => sichtAuf(auge, schirm.getWorldPosition(new THREE.Vector3()), schirm);
const lageText = (schirm, auge) => {
  const g = schirm.geometry, pos = g.attributes.position, uv = g.attributes.uv;
  let oben = new THREE.Vector3(), unten = new THREE.Vector3(), no = 0, nu = 0;
  for (let i = 0; i < pos.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(schirm.matrixWorld);
    if (uv.getY(i) > 0.5) { oben.add(p); no++; } else { unten.add(p); nu++; }
  }
  oben.divideScalar(no); unten.divideScalar(nu);
  const n = new THREE.Vector3(0, 0, 1).transformDirection(schirm.matrixWorld);
  const mitte = new THREE.Vector3(); schirm.getWorldPosition(mitte);
  const zumAuge = auge.clone().sub(mitte).normalize();
  const hoch = oben.y - unten.y, weg = Math.hypot(oben.x - auge.x, oben.z - auge.z) - Math.hypot(unten.x - auge.x, unten.z - auge.z);
  return { zumBediener: n.dot(zumAuge), obenOk: hoch > 0.02 && (hoch > 0.1 || weg > 0) };
};
// Augpunkte des Kapitäns wie die Projektleitung (bruecke.js): gebeugt 2,02 m, Draufsicht 3,15 m, je kapitaenRing.vorbeugen
// vor stand Richtung Tisch (R36: 0,75 / 1,80 m bei Ring 2,65 → Augpunkte wie vor R36 bei r 1,90 / 0,85)
const zumTisch = new THREE.Vector3(tischM.x - kapPlatz.x, 0, tischM.z - kapPlatz.z).normalize();
const auge = {
  gebeugt: kapPlatz.clone().addScaledVector(zumTisch, VOR.gebeugt).setY(2.02),
  draufsicht: kapPlatz.clone().addScaledVector(zumTisch, VOR.draufsicht).setY(3.15),
  eingang: B.eingang.pos.clone(),
};
const schirmFehler = [], schirmText = [];
for (const p of POSTEN) {
  const s = B.posten[p].schirm, a = p === 'kapitaen' ? kapPlatz : B.posten[p].stand;
  const l = lageText(s, a), v = sicht(a, s);
  schirmText.push(`${p} ${l.zumBediener.toFixed(2)}${l.obenOk ? '' : ' KOPF'} ${v}`);
  if (l.zumBediener < (p === 'kapitaen' ? 0.7 : N_FLACH) || !l.obenOk || v !== 'frei') schirmFehler.push(p);
}
zeile('Pultschirme: Normale·Blick ≥ 0,7, Bild oben = oben, Sichtlinie frei', 'alle', schirmText.join(' · '), !schirmFehler.length);
const hauptGr = STATIONEN.map((s) => { const g = B.posten[s].schirm.geometry.parameters; return `${g.width.toFixed(2)}×${g.height.toFixed(2)}`; });
// R35 (Nutzer: „Bildschirm halbieren“): Navigator-Tafel 0,45 breit, daneben der Schubhebel im Fach
zeile('Hauptschirm je Station (R24: 0,90×0,50 · R35 Navigator halbiert)', 'Navigator ≥ 0,45 × 0,5 · sonst ≥ 0,8 × 0,5 m', hauptGr.join(' / '), STATIONEN.every((s) => { const g = B.posten[s].schirm.geometry.parameters; return g.width >= (s === 'navigator' ? 0.45 : 0.8) && g.height >= 0.5; }));
const blickFehler = POSTEN.filter((p) => { const d = B.posten[p].blick.distanceTo(B.posten[p].stand); return !(d > 0.4 && d < 3.5); });
zeile('blick 0,4–3,5 m vor stand', 'alle', blickFehler.length ? blickFehler.join(', ') : 'alle', !blickFehler.length);

// Übersicht: Größe, Unterkante, Ecken
const U = B.uebersicht, up = U.geometry.parameters;
const ecke = (fx, fy) => new THREE.Vector3(fx * up.width / 2 * 0.97, fy * up.height / 2 * 0.97, 0).applyMatrix4(U.matrixWorld);
const uPunkte = { mitte: ecke(0, 0), lo: ecke(-1, 1), ro: ecke(1, 1), lu: ecke(-1, -1), ru: ecke(1, -1) };
const unterkante = Math.min(uPunkte.lu.y, uPunkte.ru.y);
// R47 C: Übersicht als Ersatz an der Backbord-Wand (vorn ist Glas) — 3,6 m statt 4,6 m
const UE_MIN = VARIANTE === 'c' ? { b: 3.5, h: 1.95, w: 25 } : { b: 4.5, h: 2.5, w: 31 };
zeile('Übersicht: Größe · Unterkante', `≥ ${UE_MIN.b} × ${UE_MIN.h} m · ≥ 1,95 m`, `${up.width.toFixed(2)} × ${up.height.toFixed(3)} · ${unterkante.toFixed(2)} m`,
  up.width >= UE_MIN.b && up.height >= UE_MIN.h && Math.abs(up.width / up.height - 16 / 9) < 0.01 && unterkante >= 1.95);
const ueText = [], ueFehler = [];
for (const [an, a] of Object.entries(auge)) {
  const l = lageText(U, a);
  const zu = Object.entries(uPunkte).map(([k, p]) => [k, sichtAuf(a, p, U)]).filter(([, v]) => v !== 'frei');
  ueText.push(`${an} ${l.zumBediener.toFixed(2)} ${zu.length ? zu.map(([k, v]) => k + ':' + v).join(',') : '5/5 frei'}`);
  if (zu.length || l.zumBediener < 0.7 || !l.obenOk) ueFehler.push(an);
}
zeile('Übersicht: Mitte + 4 Ecken frei, Normale·Blick ≥ 0,7 (Kapitän gebeugt / Draufsicht / Eingang)', 'alle', ueText.join(' · '), !ueFehler.length);
// Bildwinkel der Übersicht vom gebeugten Kapitän (R24: 3,0 m breit in 5,4 m ≈ 31°)
const breiteWinkel = uPunkte.lo.clone().sub(auge.gebeugt).angleTo(uPunkte.ro.clone().sub(auge.gebeugt));
zeile('Übersicht: Bildbreite vom Kapitän (gebeugt)', `> ${UE_MIN.w}° (R24; C Ersatz an der Wand)`, grad(breiteWinkel), breiteWinkel > UE_MIN.w * Math.PI / 180);
// Holo nicht verdeckt: Punkte über der Platte (0,16 und 0,66 m) in Mitte und am fernen Rand
const holo = [];
for (const h of [0.16, 0.66]) {
  holo.push(new THREE.Vector3(tischM.x, L.platte + h, tischM.z));
  for (const w of [-60, 0, 60]) { const a = w * Math.PI / 180; holo.push(new THREE.Vector3(tischM.x + Math.sin(a) * 1.45, L.platte + h, tischM.z + Math.cos(a) * 1.45)); }
}
const holoZu = [];
for (const an of ['gebeugt', 'draufsicht']) for (const p of holo) { const v = sichtAuf(auge[an], p); if (v !== 'frei') holoZu.push(an + ' ' + f2(p) + ' ' + v); }
zeile('Holo (Platte + 0,16 / 0,66 m, Mitte + ferner Rand) vom Kapitän frei', '16/16', holoZu.length ? holoZu.join('; ') : '16/16 frei', !holoZu.length);
// Kapitänsring: von jedem Ringpunkt (gebeugt) Blick auf die Holo-Mitte frei
const ringBlick = ringPunkte.filter(({ p }) => {
  const r = new THREE.Vector3(tischM.x - p.x, 0, tischM.z - p.z).normalize();
  return sichtAuf(p.clone().addScaledVector(r, VOR.gebeugt).setY(2.02), new THREE.Vector3(tischM.x, L.platte + 0.16, tischM.z)) !== 'frei';
}).map(({ w }) => grad(w));
zeile('Kapitänsring: Blick (gebeugt) auf die Holo-Mitte frei', 'alle', ringBlick.length ? 'verdeckt bei ' + ringBlick.join(', ') : `${ringPunkte.length}/${ringPunkte.length}`, !ringBlick.length);
// Gegenprobe Sichtlinie: Kiste zwischen Kapitän und Übersicht
const kiste = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2)); kiste.name = 'Gegenprobe';
kiste.position.copy(auge.gebeugt).lerp(uPunkte.mitte, 0.5); kiste.updateMatrixWorld();
ziele.push(kiste);
const vg = sichtAuf(auge.gebeugt, uPunkte.mitte, U);
ziele.pop();
zeile('Gegenprobe: Kiste vor dem Übersichtsschirm', 'verdeckt', vg, vg !== 'frei');

// ---------------- 9) Lageschirme (R27) ----------------
{
  const text = [], fehl = [];
  for (const p of LAGE) {
    const P = B.posten[p], H = P.schirm, S = P.lage, g = S.geometry.parameters, gh = H.geometry.parameters;
    const l = lageText(S, P.stand), v = sicht(P.stand, S);
    const nH = new THREE.Vector3(0, 0, 1).transformDirection(H.matrixWorld), nS = new THREE.Vector3(0, 0, 1).transformDirection(S.matrixWorld);
    const r = new THREE.Vector3(1, 0, 0).transformDirection(H.matrixWorld);
    const mH = H.getWorldPosition(new THREE.Vector3()), mS = S.getWorldPosition(new THREE.Vector3()), f = P.schirmfeld;
    const abstand = Math.abs(r.dot(mS.clone().sub(mH))), luecke = abstand - (g.width + gh.width) / 2 - 0.06;
    // R35: gemessen ab der Feldmitte (= Pultmitte: die Schirmreihe liegt mittig im Pult; der Waffen-Stand steht seitlich)
    // gegen die halbe Pultbreite innen (PULT_BREITE: Waffen 2,75 m für die Geschützkamera im Feld)
    const aussen = Math.max(Math.abs(r.dot(mS.clone().sub(f.mitte))) + g.width / 2, Math.abs(r.dot(mH.clone().sub(f.mitte))) + gh.width / 2) + 0.03;
    const format = g.width / g.height, okF = p === 'waffen' ? Math.abs(format - 4 / 3) < 0.05 && g.width >= 0.6
      : p === 'navigator' ? Math.abs(format - 2.2) < 0.1 && g.width >= 1.0 : format >= 16 / 9 - 0.01 && format <= 2.01 && g.width >= 0.7;
    const gleich = nH.dot(nS) > 0.9999 && Math.abs(mH.y - mS.y) < 0.001;
    text.push(`${p} ${g.width.toFixed(2)}×${g.height.toFixed(2)} (${format.toFixed(2)}:1) Normale·Blick ${l.zumBediener.toFixed(2)} ${v} · Neigung gleich ${gleich ? 'ja' : 'NEIN'} · Rahmenlücke ${(luecke * 100).toFixed(0)} cm · außen ${aussen.toFixed(3)} m`);
    if (!okF || !gleich || l.zumBediener < N_FLACH || !l.obenOk || v !== 'frei' || luecke < 0.02 || aussen > M.PULT_BREITE[p] / 2) fehl.push(p);
  }
  zeile('Lageschirme: Format, gleiche Neigung/Höhe wie Haupt, Sicht frei, Rahmen nicht über den Wangen (≤ halbe PULT_BREITE)', 'Navigator 2,2:1 ≥ 1,0 · Waffen 4:3 ≥ 0,6 · Technik 16:9–2:1 ≥ 0,7', text.join(' | '), !fehl.length);
  // Bildanteil beider Schirme (mit Rahmen): vom Stand und gebeugt (Abstand wie tafeln.rahmen: 88 % × 86 % füllen)
  const kam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 50);
  const ecken = (m, w, h) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3(a * (w / 2 + 0.03), b * (h / 2 + 0.03), 0).applyMatrix4(m.matrixWorld));
  const anteilVon = (auge, ziel, punkte) => {
    kam.position.copy(auge); kam.lookAt(ziel); kam.updateMatrixWorld(); kam.updateProjectionMatrix();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of punkte) { const n = q.clone().project(kam); x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
    return { b: (x1 - x0) / 2, h: (y1 - y0) / 2, drin: x0 >= -1 && x1 <= 1 && y0 >= -1 && y1 <= 1 };
  };
  const tv = Math.tan(35 * Math.PI / 180), th = tv * 16 / 9;
  const bild = [], bFehl = [];
  for (const p of LAGE) {
    const P = B.posten[p], f = P.schirmfeld, gh = P.schirm.geometry.parameters;
    const pts = [...ecken(P.schirm, gh.width, gh.height)];
    if (P.lage) { const g = P.lage.geometry.parameters; pts.push(...ecken(P.lage, g.width, g.height)); }
    const st = anteilVon(P.stand, P.blick, pts); // R34: Blick vom Stand = posten.blick (ohne Schwenkarm-Monitor)
    const d = Math.max((f.breite / 2 / 0.88) / th, (f.hoehe / 2 / 0.86) / tv);
    const aug = f.mitte.clone().addScaledVector(f.normal, d);
    const ge = anteilVon(aug, f.mitte, pts);
    // Lage des gebeugten Auges zur Pultfront (Stand = 0,6 m vor der Front, waagrecht)
    const vor = new THREE.Vector3(f.normal.x, 0, f.normal.z).normalize(), front = P.stand.clone().addScaledVector(vor, -0.6);
    const vorFront = vor.dot(aug.clone().sub(front));
    const frei = [P.schirm, P.lage].filter(Boolean).every((s) => sicht(aug, s) === 'frei');
    bild.push(`${p}: Stand ${(st.b * 100).toFixed(0)} × ${(st.h * 100).toFixed(0)} %${st.drin ? '' : ' RAUS'} · gebeugt d ${d.toFixed(2)} m, Auge y ${aug.y.toFixed(2)}, ${vorFront >= 0 ? vorFront.toFixed(2) + ' m vor' : (-vorFront).toFixed(2) + ' m über'} der Front, ${(ge.b * 100).toFixed(0)} × ${(ge.h * 100).toFixed(0)} %${frei ? '' : ' VERDECKT'}`);
    if (!st.drin || !ge.drin || !frei || aug.y < 1.3 || aug.y > AUG_MAX || vorFront < -0.45) bFehl.push(p);
  }
  zeile('Haupt + Lage zusammen im Bild (70°, 16:9): vom Stand · gebeugt (Feld 88 × 86 %)', 'ganz drin · Auge 1,3–2,1 m, ≤ 0,45 m über der Front', bild.join(' | '), !bFehl.length);
}

// ---------------- 10) Hüllen + Verdecker (R27) ----------------
{
  const eckenVon = (s) => { const g = s.geometry.parameters; return [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => new THREE.Vector3(a * g.width / 2, b * g.height / 2, 0).applyMatrix4(s.matrixWorld)); };
  const hFehl = [], hText = [];
  for (const p of POSTEN) {
    const P = B.posten[p], hb = P.huelle;
    const drin = [P.schirm, P.lage].filter(Boolean).every((s) => eckenVon(s).every((q) => hb.containsPoint(q)));
    const standDraussen = !hb.containsPoint(P.stand);
    const gr = hb.getSize(new THREE.Vector3());
    hText.push(`${p} ${gr.x.toFixed(2)}×${gr.y.toFixed(2)}×${gr.z.toFixed(2)} (y ${hb.min.y.toFixed(2)}–${hb.max.y.toFixed(2)})`);
    if (!drin || !standDraussen || hb.min.y > 0.001) hFehl.push(p);
  }
  zeile('huelle: Schirme (Ecken + Mitte) drin, Boden bis Haube, stand draußen', 'alle', hText.join(' · '), !hFehl.length);
  const gegen = B.posten.technik.huelle.containsPoint(B.posten.waffen.lage.getWorldPosition(new THREE.Vector3()));
  zeile('Gegenprobe: Waffen-Lageschirm in der Technik-Hülle', 'nein', gegen ? 'ja' : 'nein', !gegen);
  // Sichtprüfung mit Boxen (wie die Projektleitung sie machen wird) gegen den Raycaster
  const rr = new THREE.Ray(), tp = new THREE.Vector3();
  const boxZu = (a, z, eigene, liste = B.verdecker) => {
    const d = a.distanceTo(z); rr.origin.copy(a); rr.direction.copy(z).sub(a).normalize();
    return liste.some((b) => b !== eigene && rr.intersectBox(b, tp) && tp.distanceTo(a) < d - 0.02);
  };
  const augen = [['gebeugt', auge.gebeugt]];
  for (const { w, p } of ringPunkte) if (Math.round(w * 180 / Math.PI) % 20 === 0) {
    const r = new THREE.Vector3(tischM.x - p.x, 0, tischM.z - p.z).normalize();
    augen.push(['Ring ' + grad(w), p.clone().addScaledVector(r, VOR.gebeugt).setY(2.02)]);
  }
  // Gegenseite: Eingang, die Stände, Punkte hinter/neben den Pulten (dort MUSS etwas verdecken)
  augen.push(['eingang', B.eingang.pos.clone()], ...STATIONEN.map((s) => [s + '-stand', stande[s].clone()]));
  if (VARIANTE === 'a') for (const [x, z] of [[4.9, 1.6], [-4.9, 1.6], [0, 4.7], [4.6, 3.8], [-4.6, 3.8], [5.3, -0.5]]) augen.push([`(${x}|${z})`, new THREE.Vector3(x, 1.7, z)]);
  // R28 (Lehre R27): je Station ein Augpunkt 15 cm HINTER der Pult-Rückwand auf 1,2 m (unter der Haube) — von dort MUSS
  // mindestens ein Schirm verdeckt sein (Strahl UND Box), sonst prüft die Sichtprüfung nichts
  const hinter = STATIONEN.map((s) => {
    // R47 C: Pult 1,44 m tief und nur 1,15–1,29 m hoch → Punkt 6 cm hinter der Rückwand auf 0,8 m (sonst sieht man darüber)
    const d = new THREE.Vector3(stande[s].x - tischM.x, 0, stande[s].z - tischM.z), r = d.length() + 0.6 + (VARIANTE === 'c' ? 1.5 : 1.15);
    return ['hinter-' + s, tischM.clone().addScaledVector(d.normalize(), r).setY(VARIANTE === 'c' ? 0.8 : 1.2)];
  });
  augen.push(...hinter);
  const zuJe = {};
  const ziele2 = [];
  for (const p of POSTEN) { ziele2.push([p, B.posten[p].schirm, B.posten[p].huelle]); if (B.posten[p].lage) ziele2.push([p + '.lage', B.posten[p].lage, B.posten[p].huelle]); }
  let beideFrei = 0, beideZu = 0, fehlalarm = 0, eigenZu = 0; const durch = [];
  for (const [an, a] of augen) for (const [zn, s, h] of ziele2) {
    if (an !== 'gebeugt' && zn === 'kapitaen') continue; // eigenes Pult vom Ring aus: Q-Ansicht
    const m = s.getWorldPosition(new THREE.Vector3());
    const n = new THREE.Vector3(0, 0, 1).transformDirection(s.matrixWorld);
    if (n.dot(a.clone().sub(m).normalize()) < 0.1) continue; // Rückseite: zeigt die Projektleitung ohnehin nicht
    const bz = boxZu(a, m, h), sa = sichtAuf(a, m, s), rz = sa !== 'frei';
    // R48: trifft der Strahl das EIGENE Pult (Treffer in der eigenen huelle, z. B. die Tischkante vor dem Lageschirm aus
    // 16 m vom Eingang), kann kein Kasten das abbilden — die eigene Hülle zählt nie (tafeln.js „eigene“). Eigenverdeckung.
    const tr = rz && !bz ? /@([\d.]+)\//.exec(sa) : null;
    if (tr && h.containsPoint(a.clone().addScaledVector(m.clone().sub(a).normalize(), +tr[1]))) { eigenZu++; continue; }
    if (!bz && !rz) beideFrei++; else if (bz && rz) { beideZu++; zuJe[an] = (zuJe[an] ?? 0) + 1; } else if (bz) fehlalarm++; else durch.push(`${an}→${zn} (${sa})`);
  }
  zeile('verdecker gegen Raycaster (Kapitän gebeugt, Ring alle 20°, Eingang, Stände, Punkte hinter den Pulten; Schirm-Mitten)', 'Durchscheinen 0',
    `frei ${beideFrei} · beide zu ${beideZu} · nur Box zu ${fehlalarm} · eigenes Pult ${eigenZu} · nur Strahl zu ${durch.length}${durch.length ? ': ' + durch.join(', ') : ''}`, !durch.length);
  const ohneZu = hinter.filter(([an]) => !(zuJe[an] >= 1)).map(([an]) => an);
  zeile('Augpunkte hinter den Pulten (1,2 m): je ≥ 1 Schirm verdeckt (Strahl + Box)', 'alle 3', hinter.map(([an, p]) => `${an} (${p.x.toFixed(2)}|${p.z.toFixed(2)}) ${zuJe[an] ?? 0}`).join(' · '), !ohneZu.length);
  const mW = B.posten.waffen.lage.getWorldPosition(new THREE.Vector3());
  const kisteB = new THREE.Box3().setFromCenterAndSize(auge.gebeugt.clone().lerp(mW, 0.5), new THREE.Vector3(0.5, 0.5, 0.5));
  const vorher = boxZu(auge.gebeugt, mW, B.posten.waffen.huelle), mitKiste = boxZu(auge.gebeugt, mW, B.posten.waffen.huelle, [...B.verdecker, kisteB]);
  zeile('Gegenprobe: Kiste zwischen Kapitän und Waffen-Lageschirm', 'vorher frei, mit Kiste zu', `${vorher ? 'zu' : 'frei'} → ${mitKiste ? 'zu' : 'frei'}`, !vorher && mitKiste);
}

// ---------------- 13) Drehregler unter der Fluglage (R29, Schnittstelle N) ----------------
{
  const P = B.posten.navigator, R = P.regler, S = P.lage, f = P.schirmfeld, g = S.geometry.parameters;
  const fehl = [];
  if (!Array.isArray(R) || R.map((r) => r?.name).join() !== 'gier,nick,roll') fehl.push('regler ≠ [gier, nick, roll]');
  const reg = Array.isArray(R) ? R.filter((r) => r?.mesh?.isMesh && typeof r.setze === 'function') : [];
  if (reg.length !== 3) fehl.push(reg.length + '/3 mit mesh + setze');
  for (const r of reg) if (r.mesh.parent !== B.szene || !r.mesh.visible) fehl.push(r.name + ' nicht sichtbar in der Szene');
  // Lage in Lageschirm-Koordinaten (x = Bildbreite, y = Bildhöhe, z = Normale): je Knopf unter „seinem“ Drittel
  const inv = new THREE.Matrix4();
  /** → { x, y, z } der Knopfmitte relativ zum Schirm s (Mitte 0, Einheiten m) */
  const lokal = (r, s) => { inv.copy(s.matrixWorld).invert(); return r.mesh.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); };
  const unterDrittel = (r, k, s) => {
    const q = lokal(r, s), w = s.geometry.parameters.width, h = s.geometry.parameters.height, xk = -w / 2 + (k + 0.5) * w / 3;
    return { q, ok: Math.abs(q.x - xk) <= w / 3 * 0.1 && q.y < -h / 2 - 0.03 && q.y > -h / 2 - 0.25 };
  };
  const lagen = reg.map((r, k) => unterDrittel(r, k, S));
  lagen.forEach(({ ok }, k) => { if (!ok) fehl.push(reg[k].name + ' nicht unter Drittel ' + (k + 1)); });
  // Größe (Durchmesser quer zur Achse)
  const bb = reg[0]?.mesh.geometry.boundingBox ?? new THREE.Box3();
  const dm = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
  if (!(dm >= 0.07 && dm <= 0.09)) fehl.push('Ø ' + dm.toFixed(3));
  // Hülle + Schirmfeld enthalten die Knöpfe
  for (const r of reg) if (!P.huelle.containsBox(new THREE.Box3().setFromObject(r.mesh))) fehl.push(r.name + ' nicht in der huelle');
  const fr = new THREE.Vector3(1, 0, 0).transformDirection(S.matrixWorld), fo = new THREE.Vector3().crossVectors(f.normal, fr).normalize();
  for (const r of reg) {
    const d = r.mesh.getWorldPosition(new THREE.Vector3()).sub(f.mitte);
    if (Math.abs(d.dot(fr)) > f.breite / 2 || Math.abs(d.dot(fo)) + r.radius > f.hoehe / 2) fehl.push(r.name + ' außerhalb schirmfeld');
  }
  zeile('R29 N: Drehregler gier/nick/roll (Mesh + setze), je unter seinem Fluglage-Drittel, Ø 7–9 cm, in huelle + schirmfeld', 'alle 3',
    fehl.length ? fehl.join('; ') : lagen.map(({ q }, k) => `${reg[k].name} x ${q.x.toFixed(3)} y ${q.y.toFixed(3)}`).join(' · ') + ` · Ø ${(dm * 100).toFixed(1)} cm`, !fehl.length);
  const gegen = reg.length === 3 && unterDrittel(reg[0], 0, B.posten.technik.lage).ok;
  zeile('Gegenprobe: Gier-Regler unter dem Technik-Lageschirm', 'nein', gegen ? 'ja' : 'nein', !gegen);

  // Sicht: Griffmarke (Spitze) + Knopfmitte vom Stand und aus der Rahmen-Ansicht (wie tafeln.rahmen, 70°, 16:9) frei
  // und im Bild; Bildgröße in px bei 1080 Zeilen
  const tv = Math.tan(35 * Math.PI / 180), th = tv * 16 / 9;
  const dR = Math.max((f.breite / 2 / 0.88) / th, (f.hoehe / 2 / 0.86) / tv);
  const rahmenAuge = f.mitte.clone().addScaledVector(f.normal, dR);
  const kam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 50);
  /** Spitze der Griffmarke (Knopf lokal: Achse +Y, Marke Richtung −Z, Deckel ~4 cm hoch) in Welt. */
  const marke = (r) => new THREE.Vector3(0, 0.041, -0.03).applyMatrix4(r.mesh.matrixWorld);
  const sText = [], sFehl = [];
  for (const [an, a, ziel] of [['Stand', P.stand, f.mitte], ['Rahmen', rahmenAuge, f.mitte]]) {
    kam.position.copy(a); kam.lookAt(ziel); kam.updateMatrixWorld(); kam.updateProjectionMatrix();
    const je = reg.map((r) => {
      const m = r.mesh.getWorldPosition(new THREE.Vector3()).addScaledVector(r.normal, 0.02), sp = marke(r);
      const frei = [m, sp].every((p) => sichtAuf(a, p, r.mesh) === 'frei');
      const n = m.clone().project(kam), drin = Math.abs(n.x) <= 0.98 && Math.abs(n.y) <= 0.98;
      const rechts = new THREE.Vector3(1, 0, 0).transformDirection(kam.matrixWorld);
      const px = (m.clone().addScaledVector(rechts, r.radius).project(kam).x - m.clone().addScaledVector(rechts, -r.radius).project(kam).x) / 2 * 1920;
      if (!frei || !drin) sFehl.push(an + ' ' + r.name + (frei ? ' raus' : ' verdeckt: ' + sichtAuf(a, sp, r.mesh)));
      return `${r.name} ${px.toFixed(0)} px`;
    });
    sText.push(`${an}: ${je.join(' / ')}`);
  }
  zeile('R29 N: Regler vom Navigator frei sichtbar und im Bild (Stand · Rahmen-Ansicht; Ø in px bei 1920×1080)', 'alle 3 × 2',
    sFehl.length ? sFehl.join('; ') : sText.join(' · ') + ` · Rahmen-Auge d ${dR.toFixed(2)} m`, !sFehl.length);
  // Gegenprobe Sicht: Kiste zwischen Rahmen-Auge und Nick-Regler
  if (reg.length === 3) {
    const mN = reg[1].mesh.getWorldPosition(new THREE.Vector3());
    const kisteR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2)); kisteR.name = 'Gegenprobe';
    kisteR.position.copy(rahmenAuge).lerp(mN, 0.5); kisteR.updateMatrixWorld(); ziele.push(kisteR);
    const v = sichtAuf(rahmenAuge, mN, reg[1].mesh); ziele.pop();
    zeile('Gegenprobe: Kiste vor dem Nick-Regler', 'verdeckt', v, v !== 'frei');
  }

  // setze(w): dreht um die eigene Achse (Marke wandert im Uhrzeigersinn), Mitte bleibt, keine neuen Objekte, 0 = zurück
  const dFehl = [], dText = [];
  const inSchirm = (p) => { inv.copy(S.matrixWorld).invert(); return p.clone().applyMatrix4(inv); };
  let objekte = 0; B.szene.traverse(() => objekte++);
  for (const r of reg) {
    const m0 = r.mesh.getWorldPosition(new THREE.Vector3()), p0 = marke(r);
    const q0 = inSchirm(p0);
    r.setze(Math.PI / 2);
    const p1 = marke(r), m1 = r.mesh.getWorldPosition(new THREE.Vector3());
    const q1 = inSchirm(p1);
    r.setze(0);
    const p2 = marke(r);
    // Uhrzeigersinn vom Bediener: Marke oben (y groß) → rechts (x groß)
    const ok = m0.distanceTo(m1) < 1e-6 && q1.x - q0.x > 0.02 && q0.y - q1.y > 0.02 && p2.distanceTo(p0) < 1e-6 && Math.abs(r.winkel) < 1e-9;
    dText.push(`${r.name} Marke Δx ${((q1.x - q0.x) * 1000).toFixed(0)} mm Δy ${((q1.y - q0.y) * 1000).toFixed(0)} mm`);
    if (!ok) dFehl.push(r.name);
  }
  let objekte2 = 0; B.szene.traverse(() => objekte2++);
  if (objekte2 !== objekte) dFehl.push('Objekte ' + objekte + ' → ' + objekte2);
  zeile('R29 N: setze(π/2) dreht die Marke von oben nach rechts (Uhrzeigersinn), Mitte fest, setze(0) zurück, keine neuen Objekte', 'alle 3',
    dFehl.length ? dFehl.join('; ') : dText.join(' · '), !dFehl.length);
  // Gegenprobe: falsche Drehrichtung (setze(−π/2)) MUSS die Uhrzeigersinn-Prüfung verfehlen
  if (reg.length) {
    const r = reg[0], a = inSchirm(marke(r)); r.setze(-Math.PI / 2); const b = inSchirm(marke(r)); r.setze(0);
    const faelschlich = b.x - a.x > 0.02;
    zeile('Gegenprobe: setze(−π/2) gilt nicht als Uhrzeigersinn', 'erkannt', faelschlich ? 'NICHT erkannt' : 'erkannt (Δx ' + ((b.x - a.x) * 1000).toFixed(0) + ' mm)', !faelschlich);
  }
}

// ---------------- 14) Große Schadens-Projektion (R30, Schnittstelle E-R30-2) ----------------
{
  const PJ = B.projektion, mesh = PJ?.mesh, mat = mesh?.material, U14 = mat?.uniforms ?? {};
  // Form
  const fFehl = [];
  if (!mesh?.isMesh || mesh.parent !== B.szene || !mesh.visible) fFehl.push('mesh nicht sichtbar in der Szene');
  if (typeof PJ?.setzeKarte !== 'function') fFehl.push('setzeKarte fehlt');
  if (!PJ?.mitte?.isVector3 || !PJ?.normal?.isVector3 || !(PJ?.breite > 0) || !(PJ?.hoehe > 0)) fFehl.push('mitte/normal/breite/hoehe');
  if (!mat?.isShaderMaterial || !mat.transparent || mat.depthWrite || mat.blending !== THREE.AdditiveBlending || mat.side !== THREE.DoubleSide) fFehl.push('Material nicht additiv/transparent/ohne Tiefe/beidseitig');
  if (!U14.karte?.value?.isTexture) fFehl.push('keine Platzhalter-Karte');
  if (PJ?.mitte && B.verdecker.some((b) => b.containsPoint(PJ.mitte))) fFehl.push('Fläche steht in einem Verdecker (Licht ≠ Verdecker)');
  // setzeKarte: dieselbe Textur landet im Shader, null ändert nichts
  const platz = U14.karte?.value, probe = new THREE.Texture();
  PJ?.setzeKarte?.(probe); const gesetzt = U14.karte?.value === probe; PJ?.setzeKarte?.(null); const bleibt = U14.karte?.value === probe; PJ?.setzeKarte?.(platz); probe.dispose();
  if (!gesetzt || !bleibt) fFehl.push('setzeKarte setzt die Karte nicht');
  if (!/gl_FrontFacing/.test(mat?.fragmentShader ?? '') || !/1\.0 - uv\.x/.test(mat?.fragmentShader ?? '')) fFehl.push('Rückseite nicht gespiegelt');
  if (!/min\(c \* hell/.test(mat?.fragmentShader ?? '')) fFehl.push('Ausgabe ungedeckelt');
  zeile('R30: projektion { mesh, setzeKarte, mitte, normal, breite, hoehe } · ShaderMaterial additiv, depthWrite aus, beidseitig, Rückseite gespiegelt', 'vollständig',
    fFehl.length ? fFehl.join('; ') : `ok · ${mesh.name} · ${mesh.geometry.attributes.position.count / 3} Dreiecke`, !fFehl.length);
  if (!fFehl.length) {
    // Fläche aus der Geometrie (art 0): Ecken nach UV, Maße, Normale, Bild oben = oben
    const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv, art = g.attributes.art;
    const ecke = {};
    for (let i = 0; i < pos.count; i++) if (art.getX(i) === 0) ecke[uv.getX(i) + '' + uv.getY(i)] = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    const b = ecke['00'].distanceTo(ecke['10']), h = ecke['00'].distanceTo(ecke['01']);
    const nGeo = new THREE.Vector3().subVectors(ecke['10'], ecke['00']).cross(new THREE.Vector3().subVectors(ecke['01'], ecke['00'])).normalize();
    const mGeo = Object.values(ecke).reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(4);
    const unten = Math.min(...Object.values(ecke).map((q) => q.y)), oben = Math.max(...Object.values(ecke).map((q) => q.y));
    const mOk = b >= 3.2 && b <= 4.0 && Math.abs(b / h - 880 / 480) < 0.005 && Math.abs(b - PJ.breite) < 1e-3 && Math.abs(h - PJ.hoehe) < 1e-3
      && nGeo.dot(PJ.normal) > 0.9999 && mGeo.distanceTo(PJ.mitte) < 1e-3 && ecke['01'].y > ecke['00'].y + 0.5 && ecke['11'].y > ecke['10'].y + 0.5 && unten >= 1.85;
    zeile('R30: Fläche ' + VARIANTE.toUpperCase() + ' — Breite 3,2–4 m, 880:480, Mitte/Normale = Geometrie, v = 1 oben, Unterkante ≥ 1,85 m', 'alle',
      `${b.toFixed(2)} × ${h.toFixed(3)} m (${(b / h).toFixed(4)}:1) · Mitte ${f2(PJ.mitte)} · Normale ${f2(PJ.normal)} · y ${unten.toFixed(2)}–${oben.toFixed(2)} m`, mOk);

    // Lesbarkeit: Kapitän (gebeugt/Stand), Ring alle 20° (gebeugt), Eingang → Vorderseite, Proben (11 × 6) frei
    const ohne = ziele.filter((o) => o !== mesh);
    const x = new THREE.Vector3().subVectors(ecke['10'], ecke['00']).normalize(), y = new THREE.Vector3().subVectors(ecke['01'], ecke['00']).normalize();
    const proben = [];
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 5; j++) proben.push(ecke['00'].clone().addScaledVector(x, b * (0.005 + 0.99 * i / 10)).addScaledVector(y, h * (0.005 + 0.99 * j / 5)));
    const rr = new THREE.Raycaster();
    const freiZu = (a, p, liste = ohne) => { const r = p.clone().sub(a), d = r.length(); rr.set(a, r.normalize()); rr.near = 0; rr.far = d - 0.02; return !rr.intersectObjects(liste, false)[0]; };
    const lAugen = [['Kapitän gebeugt', auge.gebeugt], ['Kapitän Stand', kapPlatz], ['Eingang', B.eingang.pos]];
    for (const { w, p } of ringPunkte) if (Math.round(w * 180 / Math.PI) % 20 === 0) {
      const r = new THREE.Vector3(tischM.x - p.x, 0, tischM.z - p.z).normalize();
      lAugen.push(['Ring ' + grad(w), p.clone().addScaledVector(r, VOR.gebeugt).setY(2.02)]);
    }
    const lese = (n, mitFrei = true) => lAugen.map(([an, a]) => {
      const zu = a.clone().sub(PJ.mitte).normalize(), d = a.distanceTo(PJ.mitte);
      return { an, nd: n.dot(zu), frei: mitFrei ? proben.filter((p) => freiZu(a, p)).length : 0, hoch: 2 * Math.atan(h / 2 / d) * 180 / Math.PI, d };
    });
    const L14 = lese(PJ.normal);
    const kap = L14.slice(0, 2), rest = L14.slice(2);
    // R48 C: der Eingang liegt hinter der Projektion (Heck, 12 m hinter dem Podest) → er sieht die Rückseite; die ist mit
    // gespiegeltem u lesbar (bausteine.js PROJ_FRAG gl_FrontFacing) → für C zählt dort |n·Blick|.
    const ndL = (l) => (VARIANTE === 'c' && l.an === 'Eingang' ? Math.abs(l.nd) : l.nd);
    const lOk = kap.every((l) => l.nd >= 0.95) && L14.every((l) => ndL(l) >= 0.3 && l.frei >= proben.length * 0.95);
    // Schrift 18 px (von 480) aus dem gebeugten Kapitän bei 1080 Bildzeilen, 70° senkrecht
    const pxJeGrad = 1080 / 70, schrift = 18 / 480 * L14[0].hoch * pxJeGrad;
    zeile('R30: lesbar — Normale·Blick Kapitän ≥ 0,95 · Ring/Eingang ≥ 0,3 (Vorderseite; C-Eingang: Rückseite gespiegelt) · Proben frei ≥ 95 %', 'alle',
      `${kap.map((l) => `${l.an} ${l.nd.toFixed(3)} ${l.frei}/${proben.length} ${l.d.toFixed(1)} m ${l.hoch.toFixed(1)}°`).join(' · ')} · Ring/Eingang n·Blick ≥ ${Math.min(...rest.map(ndL)).toFixed(2)}, frei ≥ ${Math.min(...rest.map((l) => l.frei))}/${proben.length} · Schrift 18 px ≈ ${schrift.toFixed(1)} px Bild`, lOk);
    // Gegenproben: umgedrehte Normale MUSS durchfallen, Kiste vor der Fläche MUSS Proben verdecken
    const umgedreht = lese(PJ.normal.clone().negate(), false).slice(0, 2).every((l) => l.nd >= 0.95);
    const kiste14 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2)); kiste14.position.copy(auge.gebeugt).lerp(PJ.mitte, 0.6); kiste14.updateMatrixWorld();
    const mitKiste = proben.filter((p) => freiZu(auge.gebeugt, p, [...ohne, kiste14])).length;
    zeile('Gegenprobe: umgedrehte Normale · Kiste vor der Projektion', 'nicht lesbar · < 95 % frei', `${umgedreht ? 'LESBAR' : 'nicht lesbar'} · ${mitKiste}/${proben.length}`, !umgedreht && mitKiste < proben.length * 0.95);

    // Nichts verdecken: Blick durch die Proben trifft nie die Übersicht (Rahmen +3 %); Sichtlinien von allen Augen und
    // Ständen zur Übersicht (Mitte + Ecken) und zu allen Pult-/Lageschirmen schneiden die Projektion (Fläche + Kegel) nicht
    const ueGross = new THREE.Mesh(B.uebersicht.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); B.uebersicht.matrixWorld.decompose(ueGross.position, ueGross.quaternion, ueGross.scale);
    ueGross.scale.set(1.03 + 0.14 / up.width, 1.03 + 0.14 / up.height, 1); ueGross.updateMatrixWorld(true);
    const ueZiele = [ueGross, ...(B.haengeschirme ? [B.haengeschirme] : [])]; // B: Hängeschirme zeigen dasselbe Bild
    const vAugen = [...lAugen, ...STATIONEN.map((s) => [s + '-stand', stande[s]])];
    let ueber = 0; const ueberWo = [];
    for (const [an, a] of lAugen) for (const p of proben) { rr.set(a, p.clone().sub(a).normalize()); rr.near = 0; rr.far = 50; if (rr.intersectObjects(ueZiele, false)[0]) { ueber++; ueberWo.push(an); } }
    const sZiele = [...Object.entries(uPunkte).map(([k, p]) => ['Übersicht ' + k, p])];
    for (const p of POSTEN) { sZiele.push([p, B.posten[p].schirm.getWorldPosition(new THREE.Vector3())]); if (B.posten[p].lage) sZiele.push([p + '.lage', B.posten[p].lage.getWorldPosition(new THREE.Vector3())]); }
    for (const s of STATIONEN) sZiele.push([s + '.feld', B.posten[s].schirmfeld.mitte]);
    const durch14 = [];
    for (const [an, a] of vAugen) for (const [zn, z] of sZiele) { const r = z.clone().sub(a), d = r.length(); rr.set(a, r.normalize()); rr.near = 0; rr.far = d; if (rr.intersectObject(mesh, false)[0]) durch14.push(an + '→' + zn); }
    zeile('R30: verdeckt nichts — Projektion nie über der Übersicht/den Hängeschirmen · keine Sichtlinie (Kapitän, Ring, Eingang, Stände → Übersicht, Pult-/Lageschirme) durch Fläche/Kegel', '0 · 0',
      `${ueber}${ueber ? ' (' + [...new Set(ueberWo)].join(', ') + ')' : ''} · ${durch14.length}${durch14.length ? ': ' + durch14.slice(0, 6).join(', ') : ''} von ${vAugen.length * sZiele.length} Linien`, !ueber && !durch14.length);
    // Gegenprobe: Projektion vor die Übersicht geschoben MUSS sie überdecken
    const vorUe = uPunkte.mitte.clone().lerp(auge.gebeugt, 0.3);
    const verschoben = proben.map((p) => p.clone().sub(PJ.mitte).add(vorUe));
    let gegenUe = 0; for (const p of verschoben) { rr.set(auge.gebeugt, p.clone().sub(auge.gebeugt).normalize()); rr.near = 0; rr.far = 50; if (rr.intersectObjects(ueZiele, false)[0]) gegenUe++; }
    zeile('Gegenprobe: Projektion vor die Übersicht verschoben', 'überdeckt', gegenUe ? `überdeckt (${gegenUe}/${proben.length})` : 'NICHT erkannt', gegenUe > 0);

    // Hüllen: Box der Projektion (Fläche + Kegel + Linse) schneidet keine Pult-Hülle und nicht die Übersicht (+15 cm);
    // Fläche schneidet keine Geometrie (Raster-Strecken); Kegel Linse → 4 Ecken + Mitte frei, Öffnung ≤ kegelMax
    const pb = new THREE.Box3().setFromObject(mesh), ueBox = new THREE.Box3().setFromObject(B.uebersicht).expandByScalar(0.15);
    const huellenZu = POSTEN.filter((p) => B.posten[p].huelle.intersectsBox(pb)).concat(ueBox.intersectsBox(pb) ? ['uebersicht'] : []);
    const schnitt = [];
    const strecke = (p, q) => { const r = q.clone().sub(p), d = r.length(); rr.set(p, r.normalize()); rr.near = 0; rr.far = d; const t = rr.intersectObjects(ohne, false)[0]; if (t) schnitt.push(t.object.name); };
    const pk = (i, j) => ecke['00'].clone().addScaledVector(x, b * i).addScaledVector(y, h * j);
    for (let k = 0; k <= 10; k++) { strecke(pk(0, k / 10), pk(1, k / 10)); strecke(pk(1, k / 10), pk(0, k / 10)); strecke(pk(k / 10, 0), pk(k / 10, 1)); strecke(pk(k / 10, 1), pk(k / 10, 0)); }
    const linse = PJ.projektor.linse, achse = PJ.mitte.clone().sub(linse).normalize();
    const kegelZiele = [ecke['00'], ecke['10'], ecke['11'], ecke['01'], PJ.mitte];
    const kegelZu = kegelZiele.filter((p) => { const r = p.clone().sub(linse), d = r.length(); rr.set(linse, r.normalize()); rr.near = 0.12; rr.far = d - 0.02; return !!rr.intersectObjects(ohne, false)[0]; });
    const oeffnung = Math.max(...kegelZiele.map((p) => p.clone().sub(linse).angleTo(achse))) * 180 / Math.PI;
    zeile('R30: Hüllen frei (Pulte, Übersicht +15 cm) · Fläche schneidet nichts · Kegel Linse → Ecken + Mitte frei, Öffnung ≤ ' + M.PROJEKTOR.kegelMax + '°', 'alle',
      `Hüllen ${huellenZu.length ? huellenZu.join(',') : 'frei'} · Schnitt ${schnitt.length ? [...new Set(schnitt)].join(',') : 'keiner'} (44 Strecken) · Kegel ${kegelZu.length ? kegelZu.length + ' zu' : '5/5 frei'}, Öffnung ${oeffnung.toFixed(0)}° · Linse ${f2(linse)}`,
      !huellenZu.length && !schnitt.length && !kegelZu.length && oeffnung <= M.PROJEKTOR.kegelMax);

    // Projektor-Kopf: in verdecker, keine fremde Geometrie im Umkreis 10 cm (Strahlengitter; erlaubt: der Kopf selbst und
    // seine senkrechte Abhängung), Abstand zu den Punktlichtern ≥ 0,45 m
    const kopf = PJ.projektor.huelle, haenger = PJ.projektor.haenger, um = kopf.clone().expandByScalar(0.1);
    const fremdIn = (liste) => {
      const fremd = [];
      const erlaubt = (q) => kopf.clone().expandByScalar(0.005).containsPoint(q) || haenger.some((a) => q.y >= a.y - 0.01 && Math.hypot(q.x - a.x, q.z - a.z) <= M.PROJEKTOR.rohr + 0.012);
      const N = 8, s = um.getSize(new THREE.Vector3());
      for (const [ax, bx, cx] of [['x', 'y', 'z'], ['y', 'z', 'x'], ['z', 'x', 'y']]) for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
        const o = um.min.clone(); o[bx] += s[bx] * i / N; o[cx] += s[cx] * j / N;
        const dir = new THREE.Vector3(); dir[ax] = 1;
        rr.set(o, dir); rr.near = 0; rr.far = s[ax];
        for (const t of rr.intersectObjects(liste, false)) if (um.containsPoint(t.point) && !erlaubt(t.point)) fremd.push(t.object.name);
      }
      return fremd;
    };
    const fremd = fremdIn(ohne);
    const lichtAb = B.lichter.filter((l) => l.isPointLight).map((l) => kopf.distanceToPoint(l.position));
    zeile('R30: Projektor-Kopf in verdecker · keine fremde Geometrie ≤ 10 cm (Gitter 3 × 9 × 9 Strahlen) · Punktlichter ≥ 0,45 m', 'alle',
      `${B.verdecker.includes(kopf) ? 'in verdecker' : 'NICHT in verdecker'} · fremd ${fremd.length ? [...new Set(fremd)].join(',') + ' ×' + fremd.length : '0'} · Lichter ${lichtAb.map((d) => d.toFixed(2)).join('/')} m`,
      B.verdecker.includes(kopf) && !fremd.length && lichtAb.every((d) => d >= 0.45));
    const kisteP = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06)); kisteP.name = 'Gegenprobe';
    kisteP.position.set(kopf.max.x + 0.05, (kopf.min.y + kopf.max.y) / 2, (kopf.min.z + kopf.max.z) / 2); kisteP.updateMatrixWorld();
    const fremdGegen = fremdIn([...ohne, kisteP]).filter((n) => n === 'Gegenprobe').length;
    zeile('Gegenprobe: Würfel 5 cm neben dem Projektor-Kopf', 'erkannt', fremdGegen ? `erkannt (${fremdGegen} Treffer)` : 'NICHT erkannt', fremdGegen > 0);

    // Licht-Verhalten: Farben ≤ 1, folgt schirmHell (Stromausfall fast weg), Treffer-Störung erreicht den Shader, Zahlen
    // statt Objekte; Draw-Calls: genau EIN Mesh „projektion:*“ (Kopf + Abhängung in den bestehenden Netzen)
    const maxU = Math.max(U14.staerke.value, U14.strahl.value, U14.linse.value, U14.raster.value, U14.gitter.value, U14.kante.value, U14.tint.value.r, U14.tint.value.g, U14.tint.value.b);
    let objektzahl = 0; B.szene.traverse(() => objektzahl++);
    B.setzeAlarm('gruen'); schritt(30); const hellRuhe = U14.hell.value;
    B.stromausfall(1.0); schritt(30); const hellAus = U14.hell.value;
    schritt(60 * 2.6); const hellDanach = U14.hell.value;
    B.stoerung(1); schritt(2); const stoerAn = U14.stoer.value; schritt(300); const stoerAus = U14.stoer.value;
    let objektzahl2 = 0; B.szene.traverse(() => objektzahl2++);
    let projNetze = 0; B.szene.traverse((o) => { if (o.isMesh && o.name.startsWith('projektion:')) projNetze++; });
    zeile('R30: Uniforms ≤ 1 · hell Ruhe 1 → Stromausfall ≤ 0,05 → wieder 1 · Störung > 0 → abgeklungen · Objekte gleich · 1 Draw-Call', 'alle',
      `max ${maxU.toFixed(2)} · hell ${hellRuhe.toFixed(2)} → ${hellAus.toFixed(3)} → ${hellDanach.toFixed(2)} · stoer ${stoerAn.toFixed(2)} → ${stoerAus.toFixed(3)} · Objekte ${objektzahl} → ${objektzahl2} · ${projNetze} Mesh, DC ${z0.dc} (vor R30 ${z0.dc - projNetze})`,
      maxU <= 1 && Math.abs(hellRuhe - 1) < 1e-9 && hellAus <= 0.05 && Math.abs(hellDanach - 1) < 1e-9 && stoerAn > 0.5 && stoerAus < 0.01 && objektzahl === objektzahl2 && projNetze === 1);
  }
}

// ---------------- 12) Variante B: Hängeschirme, Galerie (R28) ----------------
if (VARIANTE === 'b') {
  const K = B.haengeschirme, pos = K?.geometry?.attributes?.position;
  const flaechen = [];
  for (let i = 0; pos && i + 5 < pos.count; i += 6) { // je Ebene 2 Dreiecke = 6 Ecken
    const p = [...Array(6).keys()].map((j) => new THREE.Vector3().fromBufferAttribute(pos, i + j).applyMatrix4(K.matrixWorld));
    const mitte = p.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(6);
    const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).normalize();
    flaechen.push({ mitte, n, unten: Math.min(...p.map((q) => q.y)) });
  }
  const kFehl = [];
  if (!K?.isMesh || K.parent !== B.szene) kFehl.push('kein Mesh in der Szene');
  else if (K.material !== B.uebersicht.material) kFehl.push('Material ≠ uebersicht.material');
  if (flaechen.length !== 3) kFehl.push(flaechen.length + ' Flächen');
  const unten = Math.min(...flaechen.map((f) => f.unten));
  if (!(unten >= 3.5)) kFehl.push('Unterkante ' + unten.toFixed(2));
  if (!flaechen.every((f) => f.n.y < -0.2 && Math.hypot(f.n.x, f.n.z) > 0.8)) kFehl.push('Bildseite nicht nach außen-unten');
  const kb = new THREE.Box3().setFromObject(K);
  if (!B.verdecker.some((b) => b.containsBox(kb))) kFehl.push('kein Verdecker um den Kranz');
  // sichtbar: Heck-Schirm vom Eingang, Backbord-Schirm vom Waffen-Stand, Steuerbord-Schirm vom Technik-Stand
  const von = (fl) => (fl.n.z < -0.5 ? ['eingang', B.eingang.pos] : fl.n.x > 0.5 ? ['waffen-stand', stande.waffen] : ['technik-stand', stande.technik]);
  const sichtK = flaechen.map((fl) => { const [an, a] = von(fl); return an + ' ' + sichtAuf(a, fl.mitte, K); });
  if (sichtK.some((t) => !t.endsWith(' frei'))) kFehl.push('verdeckt');
  zeile('B: Hängeschirme (3 Flächen, Material der Übersicht, ≥ 3,5 m, nach außen-unten, sichtbar, im Verdecker)', 'alle',
    kFehl.length ? kFehl.join('; ') : `Unterkante ${unten.toFixed(2)} m · ${sichtK.join(' · ')}`, !kFehl.length);
  // Galerie: auf r 5,3 je Seite (außer Heck) nicht begehbar · Senke an den Heck-Diagonalen (r 4,1) frei
  const seite = (k, d) => { const f = k * Math.PI / 4; return [d * Math.sin(f), d * Math.cos(f)]; };
  const galerieFrei = [0, 1, 2, 3, 5, 6, 7].filter((k) => { const [x, z] = seite(k, 5.3); return freiheit(x, z) >= RADIUS; });
  const senke = [3, 5].map((k) => { const [x, z] = seite(k, 4.1); return freiheit(x, z); });
  zeile('B: Galerie (r 5,3, 7 Seiten) gesperrt · Senke (Heck-Diagonalen r 4,1) frei', '0 begehbar · ≥ 0,3 m',
    `${galerieFrei.length ? 'begehbar: Seite ' + galerieFrei.join(',') : '0 begehbar'} · ${senke.map((d) => d.toFixed(2)).join(' / ')} m`, !galerieFrei.length && senke.every((d) => d >= RADIUS));
}

// ---------------- 8) Funken/Rauch-Anker ----------------
const aufFlaeche = (a) => {
  const n = (a.normal ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
  ray.set(a.pos.clone().addScaledVector(n, 0.05), n.clone().negate()); ray.near = 0; ray.far = 0.13;
  const t = ray.intersectObjects(ziele, false)[0];
  return t ? Math.abs(t.distance - 0.05) : Infinity;
};
const fAb = B.funken.map(aufFlaeche), rAb = B.rauch.map(aufFlaeche);
const fehlAnker = [...fAb.map((d, i) => d > 0.03 ? 'funken' + i + ' ' + d.toFixed(2) : null), ...rAb.map((d, i) => d > 0.03 ? 'rauch' + i + ' ' + d.toFixed(2) : null)].filter(Boolean);
zeile('Funken ≥ 8 / Rauch ≥ 4, je ≤ 3 cm über einer Fläche', 'alle', `${B.funken.length} / ${B.rauch.length}` + (fehlAnker.length ? ' · ' + fehlAnker.join(', ') : ' · alle auf Fläche'),
  B.funken.length >= 8 && B.rauch.length >= 4 && !fehlAnker.length);
const schwebt = aufFlaeche({ pos: new THREE.Vector3(L.mitte.x, 2.5, L.mitte.z), normal: new THREE.Vector3(0, -1, 0) });
zeile('Gegenprobe: Anker frei im Raum (über dem Tisch)', 'nicht auf Fläche', isFinite(schwebt) ? schwebt.toFixed(2) : 'kein Treffer', !(schwebt <= 0.03));

// ---------------- 15) R31 (E-R31-1): Drehsirene + Pendelleuchten ----------------
{
  const LS = B.leuchten, SI = B.sirenen, PD = M.PENDEL, SZ = M.SIRENE, GRAD = Math.PI / 180;
  const heck = B.lichter[4]; // geliehenes Licht = Heck-Hängeleuchte (Gruppe 2)
  const nL = LS?.gehaeuse?.count ?? 0;
  const fFehl = [];
  for (const k of ['sirene', 'schwinge', 'setzeNeigung']) if (typeof B[k] !== 'function') fFehl.push(k + ' keine Funktion');
  if (!LS?.gehaeuse?.isInstancedMesh || !LS?.flaeche?.isInstancedMesh || nL !== 3 || LS.flaeche.count !== 3) fFehl.push('leuchten: 2 InstancedMesh × 3');
  const sm = SI?.mesh?.material;
  if (!sm?.isShaderMaterial || sm.blending !== THREE.AdditiveBlending || sm.depthWrite || !SI.zentren?.length || SI.zentren.length > 2) fFehl.push('sirenen.mesh: ShaderMaterial additiv, ohne Tiefe, 1–2 Sirenen');
  if (SI?.licht !== heck || !heck?.isPointLight) fFehl.push('sirenen.licht ≠ Heck-Punktlicht');
  if (!SI.gehaeuse?.every((b) => B.verdecker.includes(b))) fFehl.push('Sirenen-Gehäuse nicht in verdecker');
  const meshe = []; B.szene.traverse((o) => { if (/^sirene:/.test(o.name)) meshe.push(o.name); if (/^leuchten:/.test(o.name)) meshe.push(o.name); });
  const DC_VOR = { a: 33, b: 34, c: 45 }[VARIANTE]; // R47: C neu — 45 + 10 = Grenze 55 aus Abschnitt 2
  const zR = zaehle();
  zeile('R31: Form — sirene/schwinge/setzeNeigung · leuchten 2 × InstancedMesh (3) · Sirenen-Licht additiv · Gehäuse in verdecker', 'vollständig',
    (fFehl.length ? fFehl.join('; ') : 'ok') + ` · ${SI.zentren.length} Sirenen · Netze ${meshe.join(', ')}`, !fFehl.length);
  // R33e: + 2 Piloten-Monitore (Route, Bugkamera) · R34: + Waffen-Status, Geschützkamera, Reaktor, Außen-Schirm, Griffe
  const PILOT = 2, R34 = 5;
  zeile('R31: Draw-Calls vorher → nachher (Sirenen = 1 Licht-Mesh, Leuchten = 2 Instanz-Netze statt Leuchtgruppen-Netzen; R33e + 2 Piloten-Monitore; R34 + 5)', '≤ vorher + 3 + 2 + 5',
    `${DC_VOR} → ${zR.dc}`, zR.dc <= DC_VOR + 3 + PILOT + R34 && meshe.filter((n) => n.startsWith('sirene:')).length === 1);

  // Ruhe: grün, Leuchten in Ruhe, Sirene aus
  B.sirene(false); B.setzeNeigung(0); B.setzeAlarm('gruen'); schritt(300);
  const ruhePos = heck.position.clone(), ruheFarbe = heck.color.clone(), ruheI = heck.intensity;
  const objVor = zaehle();
  const u = sm.uniforms;
  // Gegenprobe: ohne Aufruf 1 s → aus, Licht bleibt
  schritt(60);
  const gegenAus = u.an.value === 0 && heck.position.distanceTo(ruhePos) < 1e-9 && Math.abs(heck.intensity - ruheI) < 1e-9;
  // Kuppel deckend rot: waagrechter Strahl auf Reflektorhöhe trifft zuerst die Kuppel (raum:griffRot) im Abstand ≈ r
  const kuppel = SI.zentren.map((c) => {
    const d = new THREE.Vector3(Math.cos(22.5 * GRAD), 0, Math.sin(22.5 * GRAD));
    ray.set(c.clone().addScaledVector(d, 0.5), d.clone().negate()); ray.near = 0; ray.far = 0.5;
    const t = ray.intersectObjects(ziele, false)[0];
    return t ? `${t.object.name.replace('raum:', '')} ${(0.5 - t.distance).toFixed(3)}` : 'nichts';
  });
  const kuppelOk = kuppel.every((k) => k.startsWith('griffRot') && Math.abs(+k.split(' ')[1] - SZ.r) < 0.01);
  // An: nach 0,5 s voll, Licht rot auf der Bahn, kreist ~1/s im Takt der Phase
  B.sirene(true); schritt(45);
  const mitte = SI.zentren.reduce((a, c) => a.add(c), new THREE.Vector3()).divideScalar(SI.zentren.length); mitte.y -= SZ.lichtTiefer;
  const anA = SI.an, uAn = u.an.value, rotAn = heck.color.r > 10 * heck.color.g && heck.intensity >= SZ.licht * 0.99;
  // Im Takt: x = R·cos φ (nie begrenzt), z = −R·sin φ bzw. an der Raumgrenze zum Bug hin gekappt (Variante A: Bugwand)
  let weg = 0, phAlt = null, gleich = 0, gekappt = 0, bahnMax = 0;
  for (let i = 0; i < 60; i++) {
    schritt();
    const ph = SI.phase, dx = heck.position.x - mitte.x, dz = heck.position.z - mitte.z, zSoll = -SZ.lichtR * Math.sin(ph);
    if (phAlt !== null) { let d = ph - phAlt; if (d < -Math.PI) d += 2 * Math.PI; weg += d; }
    phAlt = ph;
    bahnMax = Math.max(bahnMax, Math.hypot(dx, dz));
    const xOk = Math.abs(dx - SZ.lichtR * Math.cos(ph)) < 1e-4, zFrei = Math.abs(dz - zSoll) < 1e-4, zKapp = dz < zSoll - 1e-4 && zSoll > 0;
    if (xOk && (zFrei || zKapp)) gleich++;
    if (zKapp) gekappt++;
  }
  const umdrehungen = weg / (2 * Math.PI) * 60 / 59;
  zeile('R31: sirene(true) — nach 0,75 s an · Licht rot · kreist um die Sirenen-Mitte im Takt der Finger (Phase)', 'an 1 · r > 10 g · 0,95–1,05 U/s · Bahn ≤ ' + SZ.lichtR + ' m · 60/60',
    `an ${anA.toFixed(3)} (Uniform ${uAn.toFixed(3)}) · rgb ${heck.color.toArray().map((x) => x.toFixed(2)).join('/')} I ${heck.intensity.toFixed(1)} · ${umdrehungen.toFixed(3)} U/s · Bahn ≤ ${bahnMax.toFixed(2)} m · im Takt ${gleich}/60 (davon an der Wand gekappt ${gekappt})`,
    anA === 1 && Math.abs(uAn - anA) < 1e-9 && rotAn && umdrehungen > 0.95 && umdrehungen < 1.05 && bahnMax <= SZ.lichtR + 1e-6 && gleich === 60);
  // Kuppel/Finger-Werte (Shader-Ausgabe ≤ 1) — an: glüht, aus: 0
  const kMax = Math.max(...SZ.farbe) * (SZ.grund + SZ.kuppel), sMax = Math.max(...SZ.farbe) * SZ.strahl;
  // Notstrom: Stromausfall + Flackern der Heck-Gruppe ändern Sirene und Sirenenlicht nicht
  B.stromausfall(1.2); B.flackern(1, 1, 'heck'); schritt(30);
  const notI = heck.intensity, notAn = SI.an, seitI = B.lichter[2].intensity / ruheG.hi[0];
  schritt(150);
  // Alarm Rot + Sirene: HDR, Lichtzahl
  B.setzeAlarm('rot'); schritt(120); pruefeHdr('Sirene+Rot');
  const lichtZahl = zaehle().lichter;
  zeile('R31: Sirene auf Notstrom — Stromausfall + Heck-Flackern: Sirene an, Licht voll, Rest dunkel · Rot: HDR ≤ 30, Lichter fest', 'an 1 · I ≥ 0,99·' + SZ.licht + ' · Backbord ≤ 5 % · 1+4',
    `an ${notAn.toFixed(2)} · I ${notI.toFixed(1)} · Backbord ${(seitI * 100).toFixed(1)} % · ${lichtZahl}`,
    notAn >= 0.999 && notI >= SZ.licht * 0.99 && seitI <= 0.05 && lichtZahl === objVor.lichter);
  // Aus: nach 0,5 s wieder Heck-Leuchte (Ort, Farbe, Stärke wie vorher)
  B.setzeAlarm('gruen'); schritt(240); B.sirene(false); schritt(45);
  const ausOk = SI.an === 0 && u.an.value === 0 && heck.position.distanceTo(ruhePos) < 1e-6 && Math.abs(heck.color.r - ruheFarbe.r) < 1e-4 && Math.abs(heck.color.g - ruheFarbe.g) < 1e-4 && Math.abs(heck.intensity / ruheI - 1) < 0.005;
  zeile('R31: sirene(false) — nach 0,75 s aus, Heck-Licht zurück (Ort/Farbe/Stärke) · Kuppel deckend rot (Strahl trifft griffRot bei r) · Ausgabe ≤ 1 · Gegenprobe ohne Aufruf aus', 'alle',
    `an ${SI.an} · Ort ±${heck.position.distanceTo(ruhePos).toExponential(1)} m · I ${(heck.intensity / ruheI * 100).toFixed(1)} % · Kuppel ${kuppel.join(' / ')} · max Kuppel ${kMax.toFixed(2)} Finger ${sMax.toFixed(2)} · Gegenprobe ${gegenAus ? 'aus' : 'AN'}`,
    ausOk && kuppelOk && kMax <= 1 && sMax <= 1 && gegenAus);

  // ---- Pendel: Stoß ----
  const pivot = LS.drehpunkte, lichtAb = (i) => B.lichter[2 + i].position.distanceTo(pivot[i]);
  const lRuhe = [0, 1, 2].map((i) => B.lichter[2 + i].position.clone()), lAbRuhe = [0, 1, 2].map(lichtAb);
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), w = [0, 0];
  const ruheAus = LS.ausschlag();
  B.schwinge(1, 1, 0);
  let spitze = 0, spaet = 0, richtungOk = true, lichtWeg = 0, lichtFest = 0, gleichM = true, phasen = 0;
  for (let i = 1; i <= 9 * 60; i++) {
    schritt(); const a = LS.ausschlag();
    if (i <= 120) spitze = Math.max(spitze, a);
    if (i >= 8 * 60) spaet = Math.max(spaet, a);
    if (i === 15) for (let k = 0; k < nL; k++) { LS.winkel(k, w); if (!(w[0] > 0 && Math.abs(w[1]) < w[0])) richtungOk = false; }
    if (i === 24) for (let k = 0; k < nL; k++) {
      lichtWeg = Math.max(lichtWeg, B.lichter[2 + k].position.distanceTo(lRuhe[k])); lichtFest = Math.max(lichtFest, Math.abs(lichtAb(k) - lAbRuhe[k]));
      LS.gehaeuse.getMatrixAt(k, mA); LS.flaeche.getMatrixAt(k, mB); if (!mA.equals(mB)) gleichM = false;
    }
    if (i === 180) { const xs = [0, 1, 2].map((k) => LS.winkel(k, [0, 0])[0]); phasen = Math.max(...xs) - Math.min(...xs); }
  }
  zeile('R31: schwinge(1, +X) — Ausschlag zuerst nach +X, Spitze 8–15°, nach 8 s < 10 % · Licht folgt der Leuchte (Abstand zum Gelenk fest) · Gehäuse = Fläche', 'alle',
    `Ruhe ${(ruheAus / GRAD).toFixed(2)}° · Spitze ${(spitze / GRAD).toFixed(1)}° · 8–9 s ${(spaet / GRAD).toFixed(2)}° (${(spaet / spitze * 100).toFixed(1)} %) · Richtung ${richtungOk ? '+X' : 'FALSCH'} · Licht ${lichtWeg.toFixed(2)} m bewegt, Abstand ±${lichtFest.toExponential(1)} · Phasen-Spreizung nach 3 s ${(phasen / GRAD).toFixed(1)}°`,
    ruheAus < 1e-9 && spitze >= 8 * GRAD && spitze <= PD.max + 1e-9 && spaet < 0.1 * spitze && richtungOk && lichtWeg >= 0.1 && lichtFest < 1e-5 && gleichM);
  // Richtung −Z und zufällig
  B.schwinge(0.6, 0, -1); schritt(15);
  let zOk = true; for (let k = 0; k < nL; k++) { LS.winkel(k, w); if (!(w[1] < 0 && Math.abs(w[0]) < -w[1])) zOk = false; }
  schritt(600);
  const zufR = []; for (let j = 0; j < 4; j++) { B.schwinge(0.5); schritt(15); LS.winkel(0, w); zufR.push(Math.atan2(w[1], w[0]) / GRAD); schritt(600); }
  const vorNull = LS.ausschlag(), nullStoss = B.schwinge(0); schritt(1); const nullAus = Math.abs(LS.ausschlag() - vorNull);
  zeile('R31: schwinge(0,6, 0, −1) → −Z · ohne Richtung zufällig · schwinge(0) wirkungslos', '−Z · ≥ 2 Richtungen · 0',
    `${zOk ? '−Z' : 'FALSCH'} · ${zufR.map((r) => r.toFixed(0) + '°').join(' ')} · ${nullStoss} (Δ ${(nullAus / GRAD).toFixed(4)}°)`,
    zOk && new Set(zufR.map((r) => Math.round(r / 30))).size >= 2 && nullStoss === 0 && nullAus < 0.002 * GRAD);

  // ---- Pendel: Neigung ----
  B.setzeNeigung(10 * GRAD);
  let neigSpitze = 0; for (let i = 0; i < 90; i++) { schritt(); neigSpitze = Math.max(neigSpitze, LS.ausschlag()); }
  schritt(8 * 60 - 90);
  const neig = [0, 1, 2].map((k) => LS.winkel(k, [0, 0]));
  B.setzeNeigung(0); schritt(8 * 60);
  const zurueck = LS.ausschlag();
  B.setzeNeigung(-6 * GRAD); schritt(8 * 60); const neigMinus = LS.winkel(0, [0, 0])[0]; B.setzeNeigung(0); schritt(8 * 60);
  zeile('R31: setzeNeigung(+10°, Backbord tiefer) → Leuchten pendeln nach und hängen nach +X (10° ± 0,5) · −6° → −X · Neigung 0 → zurück < 0,5°', 'alle',
    `Spitze ${(neigSpitze / GRAD).toFixed(1)}° · nach 8 s ${neig.map(([x, z]) => (x / GRAD).toFixed(2) + '/' + (z / GRAD).toFixed(2)).join(' · ')}° · −6° → ${(neigMinus / GRAD).toFixed(2)}° · zurück ${(zurueck / GRAD).toFixed(2)}°`,
    neigSpitze > 10.5 * GRAD && neig.every(([x, z]) => Math.abs(x - 10 * GRAD) < 0.5 * GRAD && Math.abs(z) < 0.1 * GRAD) && Math.abs(neigMinus + 6 * GRAD) < 0.5 * GRAD && zurueck < 0.5 * GRAD);

  // ---- Pendel: Deckel ----
  B.setzeNeigung(1); let deckel = 0;
  for (let i = 0; i < 180; i++) { if (i % 20 === 0) B.schwinge(1, 1, 0.3); schritt(); deckel = Math.max(deckel, LS.ausschlag()); }
  B.setzeNeigung(0); schritt(12 * 60);
  zeile('R31: Maximalausschlag gedeckelt (Neigung 1 rad + 9 Stöße in 3 s)', '≤ ' + (PD.max / GRAD).toFixed(0) + '°', (deckel / GRAD).toFixed(2) + '°', deckel <= PD.max + 1e-9 && deckel > PD.max - 0.01);

  // ---- Pendel: Anschlag bei Maximalausschlag (24 Richtungen) ----
  const eigene = new Set([LS.gehaeuse, LS.flaeche]), fremd = ziele.filter((o) => !eigene.has(o));
  const kb = LS.koerper.clone().expandByScalar(0.02);
  const kantenTreffer = (i, mat, liste = fremd) => {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => new THREE.Vector3(k & 1 ? kb.max.x : kb.min.x, k & 2 ? kb.max.y : kb.min.y, k & 4 ? kb.max.z : kb.min.z).applyMatrix4(mat));
    const kanten = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7], [0, 7], [1, 6], [2, 5], [3, 4]];
    const st = new THREE.Vector3(0, -0.07, 0).applyMatrix4(mat), sk = new THREE.Vector3(0, kb.max.y, 0).applyMatrix4(mat);
    const tr = [];
    for (const [p, q] of [...kanten.map(([a, b]) => [c[a], c[b]]), [st, sk]]) {
      const r = q.clone().sub(p), d = r.length(); ray.set(p, r.normalize()); ray.near = 0; ray.far = d;
      const t = ray.intersectObjects(liste, false)[0]; if (t) tr.push(t.object.name);
    }
    return tr;
  };
  const anschlag = [], m = new THREE.Matrix4();
  let lichtProj = Infinity;
  const kopf = B.projektion.projektor.huelle;
  for (let j = 0; j < 24; j++) {
    const b = j * 15 * GRAD;
    for (let k = 0; k < nL; k++) LS.stelle(k, PD.max * Math.cos(b), PD.max * Math.sin(b));
    B.aktualisiere(tZeit, 0);
    for (let k = 0; k < nL; k++) {
      LS.gehaeuse.getMatrixAt(k, m);
      for (const n of kantenTreffer(k, m)) anschlag.push(`L${k}@${j * 15}°:${n.replace('raum:', '')}`);
      lichtProj = Math.min(lichtProj, kopf.distanceToPoint(B.lichter[2 + k].position));
    }
  }
  // Gegenprobe: Leuchte 0,95 m höher (Körper steckt in der Decke) MUSS anschlagen
  for (let k = 0; k < nL; k++) LS.stelle(k, 0, 0);
  B.aktualisiere(tZeit, 0);
  LS.gehaeuse.getMatrixAt(0, m); m.premultiply(new THREE.Matrix4().makeTranslation(0, 0.95, 0));
  const gegenAn = kantenTreffer(0, m);
  zeile('R31: Leuchten bei 15° in 24 Richtungen frei — Körper (+2 cm, 16 Kanten) + Abhängung treffen nichts (Projektion, Übersicht, Rohre …) · Gegenprobe 0,95 m höher', '0 · Treffer',
    `${anschlag.length ? anschlag.slice(0, 6).join(', ') + ' (' + anschlag.length + ')' : '0'} · Gegenprobe ${gegenAn.length ? [...new Set(gegenAn)].join(',') : 'NICHT erkannt'} · Licht ↔ Projektor-Kopf ≥ ${lichtProj.toFixed(2)} m`,
    !anschlag.length && gegenAn.length > 0);
  // Sicht: alle Leuchten gleichzeitig bei 15° (8 Richtungen) verdecken Übersicht (Mitte + Ecken) und Projektion
  // (Mitte + Ecken) vom Kapitän (gebeugt, Draufsicht) und vom Eingang nicht
  const pj = B.projektion.mesh.geometry.attributes.position, pjPunkte = [0, 1, 2, 5].map((i) => new THREE.Vector3().fromBufferAttribute(pj, i).lerp(B.projektion.mitte, 0.03)).concat([B.projektion.mitte]);
  // R34: + Außen-Schirm (Mitte + Ecken, 3 % nach innen)
  const asM = B.aussenSchirm.mesh, asG = asM.geometry.parameters;
  const asPunkte = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * asG.width / 2 * 0.97, b * asG.height / 2 * 0.97, 0).applyMatrix4(asM.matrixWorld));
  const sZiele = [...Object.values(uPunkte), ...pjPunkte, ...asPunkte];
  const zu = [];
  for (let j = 0; j < 8; j++) {
    const b = j * 45 * GRAD;
    for (let k = 0; k < nL; k++) LS.stelle(k, PD.max * Math.cos(b), PD.max * Math.sin(b));
    B.aktualisiere(tZeit, 0);
    for (const [an, a] of Object.entries(auge)) for (const p of sZiele) {
      const r = p.clone().sub(a), d = r.length(); ray.set(a, r.normalize()); ray.near = 0; ray.far = d;
      if (ray.intersectObjects([LS.gehaeuse, LS.flaeche], false)[0]) zu.push(an + '@' + j * 45 + '°');
    }
  }
  for (let k = 0; k < nL; k++) LS.stelle(k, 0, 0);
  B.aktualisiere(tZeit, 0);
  zeile('R31: schwingende Leuchten (15°, 8 Richtungen) verdecken Übersicht + Projektion + Außen-Schirm (R34) nicht (Kapitän gebeugt/Draufsicht, Eingang)', '0',
    zu.length ? zu.slice(0, 6).join(', ') + ' (' + zu.length + ')' : `0 von ${8 * 3 * sZiele.length} Linien`, !zu.length);

  // ---- Dauerbetrieb: 600 Bilder Sirene + Schwingen + Neigung → keine neuen Objekte ----
  B.sirene(true);
  const tD = performance.now();
  for (let i = 0; i < 600; i++) { if (i % 50 === 0) B.schwinge(0.7, Math.sin(i), Math.cos(i)); if (i % 97 === 0) B.stoerung(0.5); B.setzeNeigung(0.15 * Math.sin(i / 60)); schritt(); }
  const msD = (performance.now() - tD) / 600;
  B.sirene(false); B.setzeNeigung(0); schritt(12 * 60);
  const objNach = zaehle();
  zeile('R31: 600 Bilder Sirene + Schwingen + Neigung + Störung: Objekte/Lichter/DC gleich · danach Ruhe', `${objVor.objekte} / ${objVor.lichter.split(',').length} / ${objVor.dc} · < 0,5°`,
    `${objNach.objekte} / ${objNach.lichter.split(',').length} / ${objNach.dc} · ${(LS.ausschlag() / GRAD).toFixed(2)}° · ${msD.toFixed(4)} ms/Bild`,
    objNach.objekte === objVor.objekte && objNach.lichter === objVor.lichter && objNach.dc === objVor.dc && LS.ausschlag() < 0.5 * GRAD);
  zeile('R31: Rechenzeit aktualisiere mit Sirene + Pendeln', '< 0,05 ms', msD.toFixed(4) + ' ms', msD < 0.05, false);
}

// ---------------- 16) R34 (E-R34-4/5/6): Aufsatz, Schwenkarm-Monitor, Bedienelemente (S1), Außen-Schirm ----------------
{
  const GRAD = Math.PI / 180;
  const istFlaeche = (m) => m?.isMesh && m.material?.isMeshBasicMaterial && m.geometry?.type === 'PlaneGeometry' && m.parent === B.szene;
  const masz = (m) => m.geometry.parameters;
  const normalVon = (m) => new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
  const eckenVon = (m, rand = 0) => { const g = masz(m); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * (g.width / 2 + rand), b * (g.height / 2 + rand), 0).applyMatrix4(m.matrixWorld)); };
  // ---- Form S1 ----
  const SOLL = { navigator: { oben: { route: 3, voraus: 3 }, bedien: ['schub'] }, waffen: { oben: { status: 3, kamera: 16 / 9 }, bedien: ['reichweite'] },
    technik: { oben: { reaktor: 3 }, bedien: ['antrieb', 'waffen', 'reparatur'] }, kapitaen: { oben: {}, bedien: ['feed'] } };
  const formS1 = (raum) => {
    const fehl = [];
    for (const [p, soll] of Object.entries(SOLL)) {
      const P = raum.posten[p];
      for (const [n, format] of Object.entries(soll.oben)) {
        const m = P.oben?.[n];
        if (!istFlaeche(m)) { fehl.push(p + '.oben.' + n + ' keine Fläche in der Szene'); continue; }
        const g = masz(m);
        if (Math.abs(g.width / g.height - format) > 0.01) fehl.push(p + '.oben.' + n + ' Format ' + (g.width / g.height).toFixed(2));
        if (!P.huelle.containsBox(new THREE.Box3().setFromObject(m))) fehl.push(p + '.oben.' + n + ' nicht in der huelle');
      }
      for (const n of soll.bedien) {
        const e = P.bedien?.[n];
        if (!e) { fehl.push(p + '.bedien.' + n + ' fehlt'); continue; }
        if (typeof e.setze !== 'function' || !Number.isFinite(e.wert) || !['hebel', 'schieber', 'kipp'].includes(e.art) || !(e.max > e.min)) fehl.push(p + '.' + n + ': setze/wert/art/min/max');
        if (!(e.rasten === null || Array.isArray(e.rasten)) || !e.mitte?.isVector3 || !e.achse?.isVector3 || Math.abs(e.achse.length() - 1) > 1e-6 || !(e.weg > 0.02) || !e.treffer?.isBox3) fehl.push(p + '.' + n + ': rasten/mitte/achse/weg/treffer');
      }
    }
    const A = raum.aussenSchirm;
    if (!A || !istFlaeche(A.mesh) || !A.mitte?.isVector3 || !A.normal?.isVector3 || !(A.breite > 0) || !(A.hoehe > 0)) fehl.push('aussenSchirm unvollständig');
    return fehl;
  };
  const fehlForm = formS1(B);
  const navS = B.posten.navigator.bedien?.schub, wR = B.posten.waffen.bedien?.reichweite, feedS = B.posten.kapitaen.bedien?.feed;
  const STUFEN = [-0.25, 0, 0.33, 0.66, 1];
  if (navS && (navS.art !== 'hebel' || navS.min !== -0.25 || navS.max !== 1 || navS.rasten?.join() !== STUFEN.join() || navS.wert !== 0)) fehlForm.push('schub ≠ Hebel −0,25…1, Rasten = Fahrtstufen, Start 0');
  if (wR && (wR.art !== 'schieber' || wR.min !== 1000 || wR.max !== 6000 || wR.wert !== 2500)) fehlForm.push('reichweite ≠ Schieber 1000…6000, Start 2500');
  for (const n of ['antrieb', 'waffen', 'reparatur']) { const e = B.posten.technik.bedien?.[n]; if (e && (e.art !== 'schieber' || e.min !== 0 || e.max !== 1)) fehlForm.push(n + ' ≠ Schieber 0…1'); }
  if (feedS && (feedS.art !== 'kipp' || feedS.rasten?.join() !== '0,1' || feedS.wert !== 1)) fehlForm.push('feed ≠ Kipp 0/1, Start 1');
  const griffe = B.griffe;
  if (!griffe?.isInstancedMesh || griffe.parent !== B.szene) fehlForm.push('griffe kein InstancedMesh in der Szene');
  zeile('R34 S1: posten.*.oben (Format 3:1 bzw. Kamera 16:9, in huelle) · posten.*.bedien (setze, wert, art, min/max, rasten, mitte, achse, weg, treffer) · aussenSchirm · griffe', 'vollständig',
    fehlForm.length ? fehlForm.join('; ') : `ok · ${Object.values(B.posten).reduce((n, P) => n + Object.keys(P.bedien ?? {}).length, 0)} Elemente · ${griffe.count} Griff-Instanzen · Aufsatz ${['navigator', 'waffen', 'technik'].map((p) => Object.entries(B.posten[p].oben).map(([n, m]) => n + ' ' + masz(m).width.toFixed(2) + '×' + masz(m).height.toFixed(2)).join('/')).join(' · ')}`,
    !fehlForm.length);
  const kaputt = { ...B, posten: { ...B.posten, technik: { ...B.posten.technik, bedien: { ...B.posten.technik.bedien, waffen: { ...B.posten.technik.bedien.waffen, treffer: null } } } } };
  const gegenForm = formS1(kaputt).length > 0;
  zeile('Gegenprobe: technik.bedien.waffen ohne treffer', 'erkannt', gegenForm ? 'erkannt' : 'NICHT erkannt', gegenForm);

  // ---- Übersicht im 21 × 11-Raster (R34 Frühwarnung: die 5 Punkte sahen die R33e-Monitore nicht) ----
  const kapAugen = { gebeugt: auge.gebeugt, stand: kapPlatz, draufsicht: auge.draufsicht, eingang: auge.eingang };
  const raster = [];
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) raster.push(new THREE.Vector3((i / 20 - 0.5) * up.width * 0.98, (j / 10 - 0.5) * up.height * 0.98, 0).applyMatrix4(U.matrixWorld));
  const zaehleUe = (liste) => {
    const je = {};
    for (const [an, a] of Object.entries(kapAugen)) {
      let n = 0;
      for (const q of raster) { const r = q.clone().sub(a), d = r.length(); ray.set(a, r.normalize()); ray.near = 0; ray.far = d + 0.05; const t = ray.intersectObjects(liste, false)[0]; if (t && t.object !== U) n++; }
      je[an] = n;
    }
    return je;
  };
  const ueJe = zaehleUe(ziele);
  // Gegenprobe: die R33e-Monitore (0,96 × 0,46 m, Mitte y 2,04, 0,76 m hinter der Navigator-Front, 0,24 rad gekippt) zurück
  const nSt = stande.navigator, vorN = new THREE.Vector3(tischM.x - nSt.x, 0, tischM.z - nSt.z).normalize();   // zum Tisch
  const rechtsN = new THREE.Vector3(-vorN.z, 0, vorN.x);
  const alt = [-1, 1].map((sx) => {
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.46, 0.05)); k.name = 'Gegenprobe';
    k.position.copy(nSt).addScaledVector(vorN, -(0.6 + 0.76)).addScaledVector(rechtsN, sx * 0.49).setY(2.04);
    k.lookAt(k.position.clone().add(vorN)); k.rotateX(0.24); k.updateMatrixWorld(); return k;
  });
  // R47 C: die Navigator-Monitore stünden dort nicht in der Blicklinie zur Seitenwand → Gegenprobe = je Auge ein Kasten
  // (0,8 × 0,6 × 0,8 m) auf halbem Weg zur Übersichts-Mitte
  if (VARIANTE === 'c') alt.splice(0, alt.length, ...Object.values(kapAugen).map((a) => {
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8)); k.name = 'Gegenprobe';
    k.position.copy(a).lerp(U.getWorldPosition(new THREE.Vector3()), 0.5); k.updateMatrixWorld(); return k;
  }));
  const ueAlt = zaehleUe([...ziele, ...alt]);
  const ueSumme = Object.values(ueJe).reduce((a, b) => a + b, 0), altSumme = Object.values(ueAlt).reduce((a, b) => a + b, 0);
  zeile('R34: Übersicht 21 × 11 Punkte frei (Kapitän gebeugt/Stand/Draufsicht, Eingang) · Gegenprobe R33e-Monitore', '0 · ≥ 10 je Auge (R33e: 16)',
    `${Object.entries(ueJe).map(([k, v]) => k + ' ' + v).join(' / ')} von ${raster.length} · Gegenprobe ${Object.values(ueAlt).join('/')}`,
    ueSumme === 0 && Object.entries(ueAlt).filter(([k]) => k !== 'draufsicht').every(([, v]) => v >= 10));

  // ---- Bedien-Bildausschnitt (wie tafeln.rahmen: 70°, 16:9, Feld 88 × 86 %): alle Schirme + Aufsatz + Kamera im Bild, frei ----
  const tv = Math.tan(35 * GRAD), th = tv * 16 / 9;
  const kam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 50);
  const rahmenText = [], rahmenFehl = [];
  const rahmenAuge = (f) => f.mitte.clone().addScaledVector(f.normal, Math.max((f.breite / 2 / 0.88) / th, (f.hoehe / 2 / 0.86) / tv));
  const imBild = (P, f) => {
    const a = rahmenAuge(f);
    kam.position.copy(a); kam.lookAt(f.mitte); kam.updateMatrixWorld(); kam.updateProjectionMatrix();
    const flaechen = [P.schirm, P.lage, ...Object.values(P.oben ?? {})].filter(Boolean);
    let maxN = 0, zu = [];
    for (const s of flaechen) {
      for (const q of eckenVon(s)) { const n = q.clone().project(kam); maxN = Math.max(maxN, Math.abs(n.x), Math.abs(n.y)); }
      const m = s.getWorldPosition(new THREE.Vector3()).addScaledVector(normalVon(s), 0.005);
      if (sichtAuf(a, m, s) !== 'frei') zu.push(s.name || 'schirm');
    }
    const breite = (q) => { const l = eckenVon(q).map((p) => p.clone().project(kam).x); return (Math.max(...l) - Math.min(...l)) / 2; };
    return { a, maxN, zu, tafel: breite(P.schirm) };
  };
  for (const p of ['navigator', 'waffen', 'technik', 'kapitaen']) {
    const P = B.posten[p], r = imBild(P, P.schirmfeld);
    rahmenText.push(`${p} ${P.schirmfeld.breite.toFixed(2)}×${P.schirmfeld.hoehe.toFixed(2)} m, d ${r.a.distanceTo(P.schirmfeld.mitte).toFixed(2)} m, Rand ${r.maxN.toFixed(2)}, Tafel ${(r.tafel * 100).toFixed(0)} %${r.zu.length ? ' VERDECKT ' + r.zu.join(',') : ''}`);
    if (r.maxN > 0.98 || r.zu.length) rahmenFehl.push(p);
  }
  zeile('R34: Bedien-Bildausschnitt aus schirmfeld (70°, 16:9): Haupt-/Lage-/Aufsatz-/Kamera-Ecken im Bild, Mitten frei', 'alle |NDC| ≤ 0,98',
    rahmenText.join(' · '), !rahmenFehl.length);
  { // Gegenprobe: Waffen-Feld ohne den Arm-Monitor (halb so breit) MUSS die Kamera abschneiden
    const f = B.posten.waffen.schirmfeld, g = { ...f, breite: f.breite * 0.55 }, r = imBild(B.posten.waffen, g);
    zeile('Gegenprobe: Waffen-Schirmfeld auf 55 % Breite', 'Ecken außerhalb', r.maxN.toFixed(2), r.maxN > 1);
  }

  // ---- Aufsatz: Bildseite zum Bediener, Oberkante der Haube, Geschützkamera unter der Haube, Hindernis ----
  const aText = [], aFehl = [];
  for (const p of ['navigator', 'waffen', 'technik']) {
    const P = B.posten[p];
    for (const [n, m] of Object.entries(P.oben)) {
      const l = lageText(m, P.stand), oben = Math.max(...eckenVon(m, 0.025).map((q) => q.y));
      aText.push(`${p}.${n} n·Blick ${l.zumBediener.toFixed(2)} ↑${oben.toFixed(2)}`);
      if (l.zumBediener < N_FLACH_AUF || !l.obenOk) aFehl.push(p + '.' + n);
    }
  }
  const kamM = B.posten.waffen.oben.kamera, kamOben = Math.max(...eckenVon(kamM, 0.03).map((q) => q.y)), kamP = kamM.getWorldPosition(new THREE.Vector3());
  const kamHind = freiheit(kamP.x, kamP.z);
  if (kamOben > 1.86) aFehl.push('Kamera über der Haube');
  if (kamHind > 0.001) aFehl.push('Kamera nicht im Hindernis');
  zeile(`R34: Aufsatz/Kamera — Bildseite zum Stand (≥ ${N_FLACH_AUF}), Bild oben = oben · Kamera-Oberkante ≤ 1,86 m · Kamera im Hindernis`, 'alle',
    aText.join(' · ') + ` · Kamera ↑${kamOben.toFixed(2)} m, Freiheit ${kamHind.toFixed(2)}`, !aFehl.length);

  // ---- Bewegliche Teile: ganzer Weg (17 Stellungen) — Griff auf der Achse, im treffer, kein Anstoßen, keine neuen Objekte ----
  const IM = griffe, statisch = ziele.filter((o) => o !== IM && o.name !== 'Gegenprobe');
  const mI = new THREE.Matrix4();
  const kantenZu = (inst, liste = statisch, versatz = null) => {
    IM.getMatrixAt(inst, mI); if (versatz) mI.premultiply(versatz);
    const c = [...Array(8).keys()].map((k) => new THREE.Vector3(k & 1 ? 0.49 : -0.49, k & 2 ? 0.49 : -0.49, k & 4 ? 0.49 : -0.49).applyMatrix4(mI));
    const kanten = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7], [0, 7], [1, 6], [2, 5], [3, 4]];
    const tr = [];
    for (const [i, j] of kanten) { const r = c[j].clone().sub(c[i]), d = r.length(); ray.set(c[i], r.normalize()); ray.near = 0; ray.far = d; const t = ray.intersectObjects(liste, false)[0]; if (t) tr.push(t.object.name); }
    return tr;
  };
  let objekte = 0; B.szene.traverse(() => objekte++);
  const vorher = IM.instanceMatrix.array.slice();
  const wText = [], wFehl = [];
  const alle = Object.entries(B.posten).flatMap(([p, P]) => Object.values(P.bedien ?? {}).map((e) => [p, e]));
  for (const [p, e] of alle) {
    const start = e.wert, g0 = new THREE.Vector3(), g = new THREE.Vector3();
    e.setze(e.min); e.griff(g0);
    let achsFehler = 0, draussen = 0; const stoss = [];
    for (let k = 0; k <= 16; k++) {
      const w = e.min + (e.max - e.min) * k / 16;
      if (Math.abs(e.setze(w) - w) > 1e-9) achsFehler = 1;
      e.griff(g);
      if (e.art !== 'kipp') achsFehler = Math.max(achsFehler, g.distanceTo(g0.clone().addScaledVector(e.achse, e.weg * k / 16)));
      if (!e.treffer.containsPoint(g)) draussen++;
      for (const i of e.instanzen) for (const n of kantenZu(i)) stoss.push(k + ':' + n.replace('raum:', ''));
    }
    const mitteOk = (e.setze((e.min + e.max) / 2), e.griff(g).distanceTo(e.mitte) < 1e-6);
    const klemm = e.setze(e.max + 999) === e.max && e.setze(e.min - 999) === e.min && e.setze(NaN) === e.min;
    e.setze(start);
    wText.push(`${p}.${e.name} ${e.art} ${(e.weg * 100).toFixed(1)} cm${stoss.length ? ' STOSS ' + [...new Set(stoss)].slice(0, 3).join(',') : ''}`);
    if (achsFehler > 1e-6 || draussen || stoss.length || !mitteOk || !klemm) wFehl.push(`${p}.${e.name} (Achse ${achsFehler.toExponential(1)}, raus ${draussen}, Mitte ${mitteOk}, Klemme ${klemm})`);
  }
  let objekte2 = 0; B.szene.traverse(() => objekte2++);
  const zurueck = IM.instanceMatrix.array.every((v, i) => Math.abs(v - vorher[i]) < 1e-9);
  if (objekte2 !== objekte) wFehl.push('Objekte ' + objekte + ' → ' + objekte2);
  if (!zurueck) wFehl.push('Instanzmatrizen nach setze(start) nicht zurück');
  zeile('R34: setze() über den ganzen Weg (17 Stellungen): Griff auf achse·weg, in treffer, kein Anstoßen (16 Kanten je Teil), Mitte = mitte, Klemmen, Objekte gleich, zurück', 'alle',
    wFehl.length ? wFehl.join('; ') : wText.join(' · '), !wFehl.length);
  { // Gegenprobe: Schubhebel-Stange 3 cm in die Kulisse gedrückt MUSS anstoßen
    const v = new THREE.Matrix4().makeTranslation(0, -0.03, 0), tr = navS ? kantenZu(navS.instanzen[0], statisch, v) : [];
    zeile('Gegenprobe: Schubhebel-Stange 3 cm tiefer', 'stößt an', tr.length ? 'stößt an (' + [...new Set(tr)].join(',') + ')' : 'NICHT erkannt', tr.length > 0);
  }
  { // Feed-Schalter im Kapitäns-Feld (Q-Ansicht) und in der Kapitäns-Hülle
    const f = B.posten.kapitaen.schirmfeld, d = feedS.mitte.clone().sub(f.mitte);
    const r = new THREE.Vector3(1, 0, 0).transformDirection(B.posten.kapitaen.schirm.matrixWorld), o = new THREE.Vector3().crossVectors(f.normal, r).normalize();
    const drin = Math.abs(d.dot(r)) <= f.breite / 2 && Math.abs(d.dot(o)) <= f.hoehe / 2 + 0.05 && B.posten.kapitaen.huelle.containsPoint(feedS.mitte);
    zeile('R34: Feed-Schalter im Kapitäns-Schirmfeld (Q-Ansicht) und in der Kapitäns-Hülle', 'ja', `${drin ? 'ja' : 'NEIN'} · quer ${d.dot(r).toFixed(3)} / ${(f.breite / 2).toFixed(3)} m`, drin);
  }

  // ---- Außen-Schirm (E-R34-6) ----
  const AS = B.aussenSchirm, ASm = AS.mesh, g = masz(ASm);
  const nGeo = normalVon(ASm), mGeo = ASm.getWorldPosition(new THREE.Vector3()), eA = eckenVon(ASm);
  const unten = Math.min(...eA.map((q) => q.y)), oben = Math.max(...eA.map((q) => q.y));
  const lk = lageText(ASm, auge.gebeugt);
  const formOk = Math.abs(g.width - 3.0) < 1e-6 && Math.abs(g.width / g.height - 16 / 9) < 1e-6 && Math.abs(AS.breite - g.width) < 1e-9 && Math.abs(AS.hoehe - g.height) < 1e-9
    && nGeo.dot(AS.normal) > 0.9999 && mGeo.distanceTo(AS.mitte) < 1e-6 && lk.obenOk && unten >= 1.85 && ASm.material.map?.isTexture;
  // rechts vom Kapitän (gebeugt, Blick zur Tischmitte): Winkel der Mitte
  const zuT = new THREE.Vector3(tischM.x - auge.gebeugt.x, 0, tischM.z - auge.gebeugt.z).normalize(), zuA = new THREE.Vector3(AS.mitte.x - auge.gebeugt.x, 0, AS.mitte.z - auge.gebeugt.z).normalize();
  const winkelRechts = Math.atan2(zuT.x * zuA.z - zuT.z * zuA.x, zuT.dot(zuA)) / GRAD; // + = rechts (−X)
  zeile('R34: Außen-Schirm — 3,0 m 16:9, Mitte/Normale = Geometrie, Bild oben = oben, Unterkante ≥ 1,85 m, Karte gesetzt, rechts vom Kapitän', VARIANTE === 'c' ? 'alle · 20–100° rechts (C: Seitenwand, vorn Glas)' : 'alle · 20–60° rechts',
    `${g.width.toFixed(2)} × ${g.height.toFixed(3)} · Mitte ${f2(AS.mitte)} · Normale ${f2(AS.normal)} · y ${unten.toFixed(2)}–${oben.toFixed(2)} · ${winkelRechts.toFixed(0)}° rechts`, formOk && winkelRechts > 20 && winkelRechts < (VARIANTE === 'c' ? 100 : 60));
  // lesbar: Proben 11 × 6 frei ≥ 95 % (Kapitän gebeugt/Stand, Eingang, Ring alle 20° mit Vorderseite)
  const pX = new THREE.Vector3().subVectors(eA[1], eA[0]).normalize(), pY = new THREE.Vector3().subVectors(eA[3], eA[0]).normalize();
  const proben = [];
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 5; j++) proben.push(eA[0].clone().addScaledVector(pX, g.width * (0.005 + 0.99 * i / 10)).addScaledVector(pY, g.height * (0.005 + 0.99 * j / 5)));
  const ohne = ziele.filter((o) => o !== ASm);
  const freiZu = (a, p, liste = ohne) => { const r = p.clone().sub(a), d = r.length(); ray.set(a, r.normalize()); ray.near = 0; ray.far = d - 0.02; return !ray.intersectObjects(liste, false)[0]; };
  const lAugen = [['Kapitän gebeugt', auge.gebeugt], ['Kapitän Stand', kapPlatz], ['Eingang', B.eingang.pos]];
  for (const { w, p } of ringPunkte) if (Math.round(w / GRAD) % 20 === 0) { const r = new THREE.Vector3(tischM.x - p.x, 0, tischM.z - p.z).normalize(); lAugen.push(['Ring ' + grad(w), p.clone().addScaledVector(r, VOR.gebeugt).setY(2.02)]); }
  const L16 = lAugen.map(([an, a]) => ({ an, nd: AS.normal.dot(a.clone().sub(AS.mitte).normalize()), frei: proben.filter((p) => freiZu(a, p)).length }));
  const vorn = L16.filter((l) => l.nd >= 0.3);
  const lOk = L16[0].nd >= 0.95 && L16[1].nd >= 0.9 && vorn.every((l) => l.frei >= proben.length * 0.95);
  zeile('R34: Außen-Schirm lesbar — Normale·Blick gebeugt ≥ 0,95 · Proben frei ≥ 95 % (Kapitän, Eingang, Ring mit Vorderseite)', 'alle',
    `${L16.slice(0, 2).map((l) => `${l.an} ${l.nd.toFixed(3)} ${l.frei}/${proben.length}`).join(' · ')} · ${vorn.length} Augen von vorn, frei ≥ ${Math.min(...vorn.map((l) => l.frei))}/${proben.length}`, lOk);
  const kiste16 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0)); kiste16.position.copy(auge.gebeugt).lerp(AS.mitte, 0.6); kiste16.updateMatrixWorld();
  const mitKiste = proben.filter((p) => freiZu(auge.gebeugt, p, [...ohne, kiste16])).length;
  zeile('Gegenprobe: Kiste vor dem Außen-Schirm', '< 95 % frei', `${mitKiste}/${proben.length}`, mitKiste < proben.length * 0.95);
  // verdeckt nichts: Sichtlinien (Kapitän, Ring, Eingang, Stände) zur Übersicht (Mitte + Ecken), zur Projektion (Mitte + Ecken)
  // und zu allen Pult-/Lage-/Aufsatzschirmen schneiden das Gehäuse (lokale Box) nicht
  const inv = ASm.matrixWorld.clone().invert(), R = M.AUSSEN.rahmen, TI = M.AUSSEN.tiefe;
  const eigenBox = new THREE.Box3(new THREE.Vector3(-g.width / 2 - R - 0.005, -g.height / 2 - R - 0.005, -TI - 0.012), new THREE.Vector3(g.width / 2 + R + 0.005, g.height / 2 + R + 0.065, 0.015));
  const lr = new THREE.Ray(), lp = new THREE.Vector3();
  const schneidet = (a, z) => { lr.origin.copy(a).applyMatrix4(inv); lr.direction.copy(z).applyMatrix4(inv).sub(lr.origin); const d = lr.direction.length(); lr.direction.normalize(); return lr.intersectBox(eigenBox, lp) && lp.distanceTo(lr.origin) < d - 0.01; };
  const pjE = [0, 1, 2, 5].map((i) => new THREE.Vector3().fromBufferAttribute(B.projektion.mesh.geometry.attributes.position, i).lerp(B.projektion.mitte, 0.03));
  const sZ = [...Object.entries(uPunkte).map(([k, p]) => ['Übersicht ' + k, p]), ['Projektion', B.projektion.mitte], ...pjE.map((p, i) => ['Projektion ' + i, p])];
  for (const p of POSTEN) for (const s of [B.posten[p].schirm, B.posten[p].lage, ...Object.values(B.posten[p].oben ?? {})].filter(Boolean)) sZ.push([p + ':' + (s.name || 'schirm'), s.getWorldPosition(new THREE.Vector3())]);
  const vA = [...lAugen, ...STATIONEN.map((s) => [s + '-stand', stande[s]])];
  const durch = [];
  for (const [an, a] of vA) for (const [zn, z] of sZ) if (schneidet(a, z)) durch.push(an + '→' + zn);
  zeile('R34: Außen-Schirm verdeckt nichts — keine Sichtlinie (Kapitän, Ring, Eingang, Stände → Übersicht, Projektion, Pult-/Lage-/Aufsatzschirme) durch das Gehäuse', '0',
    durch.length ? durch.slice(0, 6).join(', ') + ' (' + durch.length + ')' : `0 von ${vA.length * sZ.length} Linien`, !durch.length);
  const gegenS = schneidet(auge.gebeugt, AS.mitte.clone().addScaledVector(AS.normal, -0.5));
  zeile('Gegenprobe: Linie vom Kapitän zu einem Punkt hinter dem Außen-Schirm', 'schneidet', gegenS ? 'schneidet' : 'NICHT erkannt', gegenS);
  // Gehäuse ohne fremde Geometrie im Umkreis 3 cm (Strahlengitter im lokalen Rahmen, Rückseite = Ausleger ausgenommen) ·
  // Abstand zu Sirenen ≥ 0,3 m · Verdecker-Streifen decken das Gehäuse
  // Gehäuse ohne Kühlleiste (nur innere Hälfte, 6 cm hoch) — die Leiste ist eigenes Teil, die Schale gilt fürs Gehäuse
  const gehaeuse = eigenBox.clone(); gehaeuse.max.y = g.height / 2 + R + 0.005;
  const kuehl = new THREE.Box3(new THREE.Vector3(-g.width * 0.435 - 0.005, g.height / 2 + R - 0.005, -TI * 0.85 - 0.005), new THREE.Vector3(-g.width * 0.085 + 0.005, g.height / 2 + R + 0.065, -TI * 0.25 + 0.005));
  const um = gehaeuse.clone().expandByScalar(0.03), sU = um.getSize(new THREE.Vector3());
  const fremdIn = (liste) => {
    const fremd = [];
    for (const [ax, bx, cx] of [['x', 'y', 'z'], ['y', 'z', 'x'], ['z', 'x', 'y']]) for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) {
      const o = um.min.clone(); o[bx] += sU[bx] * i / 40; o[cx] += sU[cx] * j / 40;
      const dir = new THREE.Vector3(); dir[ax] = 1;
      const wo = o.clone().applyMatrix4(ASm.matrixWorld), wd = dir.clone().transformDirection(ASm.matrixWorld);
      ray.set(wo, wd); ray.near = 0; ray.far = sU[ax];
      for (const t of ray.intersectObjects(liste, false)) {
        if (t.object === ASm) continue;
        const q = t.point.clone().applyMatrix4(inv);
        if (um.containsPoint(q) && !gehaeuse.containsPoint(q) && !kuehl.containsPoint(q) && q.z >= -TI) fremd.push(t.object.name);
      }
    }
    return fremd;
  };
  // EIN Durchlauf mit dem Gegenprobe-Würfel (6 cm, 0,5 cm neben dem Gehäuse) — WARUM: das Gitter ist teuer (3 × 41² Strahlen)
  const wuerfel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06)); wuerfel.name = 'Gegenprobe';
  wuerfel.position.set(g.width / 2 + R + 0.035, 0, -0.05).applyMatrix4(ASm.matrixWorld); wuerfel.updateMatrixWorld();
  const treffer16 = fremdIn([...ziele.filter((o) => o.name !== 'Gegenprobe'), wuerfel]);
  const fremd = treffer16.filter((n) => n !== 'Gegenprobe'), fremdG = treffer16.length - fremd.length;
  const sirAb = B.sirenen.gehaeuse.map((b) => Math.min(...[...Array(8).keys()].map((k) => new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(inv)).map((q) => eigenBox.distanceToPoint(q))));
  const gehBox = eigenBox.clone(); const deckt = [...Array(8).keys()].every((k) => { const q = new THREE.Vector3(k & 1 ? gehBox.max.x - 0.01 : gehBox.min.x + 0.01, k & 2 ? gehBox.max.y - 0.07 : gehBox.min.y + 0.01, k & 4 ? -0.001 : -TI + 0.01).applyMatrix4(ASm.matrixWorld); return B.verdecker.some((b) => b.containsPoint(q)); });
  zeile('R34: Außen-Gehäuse — keine fremde Geometrie ≤ 3 cm (Gitter 3 × 41 × 41) · Sirenen ≥ 0,3 m · Ecken in verdecker', 'alle',
    `fremd ${fremd.length ? [...new Set(fremd)].join(',') + ' ×' + fremd.length : '0'} · Sirenen ${sirAb.map((d) => d.toFixed(2)).join('/')} m · verdecker ${deckt ? 'ja' : 'NEIN'}`, !fremd.length && sirAb.every((d) => d >= 0.3) && deckt);
  zeile('Gegenprobe: Würfel 6 cm, 0,5 cm neben dem Außen-Gehäuse', 'erkannt', fremdG ? `erkannt (${fremdG} Treffer)` : 'NICHT erkannt', fremdG > 0);
  // dimmt mit (Stromausfall) und kehrt genau zurück
  const c0 = ASm.material.color.r;
  B.stromausfall(0.8); schritt(20); const cAus = ASm.material.color.r, hAus = B.schirmHell; schritt(200);
  const dimmOk = Math.abs(cAus - c0 * hAus) < 1e-4 && hAus < 0.5 && Math.abs(ASm.material.color.r - c0) < 1e-9;
  zeile('R34: Außen-Schirm dimmt im Stromausfall mit und kehrt genau zurück', 'Farbe × schirmHell · danach 1', `${c0} → ${cAus.toFixed(3)} (hell ${hAus.toFixed(2)}) → ${ASm.material.color.r}`, dimmOk);
}

// ---------------- 17) R35 (E-R35-4/5): Waffen-Kamera im Feld, Navigator-Fach + Schubhebel, Kapitänsschalter ----------------
{
  const BS = await import('../src/grafik/bruecke/bausteine.js');
  const tv = Math.tan(35 * Math.PI / 180), th = tv * 16 / 9;
  const kam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 50);
  const rahmenAuge = (f) => f.mitte.clone().addScaledVector(f.normal, Math.max((f.breite / 2 / 0.88) / th, (f.hoehe / 2 / 0.86) / tv));
  const ecken8 = (b) => [...Array(8).keys()].map((k) => new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z));
  const eckenR = (m, rand = 0) => { const g = m.geometry.parameters; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * (g.width / 2 + rand), b * (g.height / 2 + rand), 0).applyMatrix4(m.matrixWorld)); };
  /** Lage eines Punkts in der Feldebene (u quer, s hoch ab Feldmitte); rechts = x-Achse eines Schirms im Feld. */
  const feldLage = (f, rechts, p) => { const d = p.clone().sub(f.mitte), o = new THREE.Vector3().crossVectors(f.normal, rechts).normalize(); return { u: d.dot(rechts), s: d.dot(o) }; };
  const imFeld = (f, rechts, pts) => pts.every((p) => { const l = feldLage(f, rechts, p); return Math.abs(l.u) <= f.breite / 2 + 1e-6 && Math.abs(l.s) <= f.hoehe / 2 + 1e-6; });
  const ndcMax = (auge, ziel, pts) => { kam.position.copy(auge); kam.lookAt(ziel); kam.updateMatrixWorld(); kam.updateProjectionMatrix(); return Math.max(...pts.map((q) => { const n = q.clone().project(kam); return Math.max(Math.abs(n.x), Math.abs(n.y)); })); };

  // ---- Waffen: Geschützkamera als fester Schirm im Feld (Kamera | Tafel | Lage), Pult nur zum Heck verbreitert ----
  {
    const P = B.posten.waffen, f = P.schirmfeld, km = P.oben.kamera, g = km.geometry.parameters;
    const rechts = new THREE.Vector3(1, 0, 0).transformDirection(P.schirm.matrixWorld);
    const nK = new THREE.Vector3(0, 0, 1).transformDirection(km.matrixWorld);
    const u = (m) => feldLage(f, rechts, m.getWorldPosition(new THREE.Vector3())).u;
    const reihe = u(km) < u(P.schirm) && u(P.schirm) < u(P.lage);
    const drin = imFeld(f, rechts, [P.schirm, P.lage, km].flatMap((m) => eckenR(m, 0.03)));
    // Pult-Ecken hinten (Welt) → Abstand zu fremden Hindernissen (Galerie in B, Spinde in A …); eigene Streifen ausgenommen
    const basis = BS.hufeisenM(-BS.HUFEISEN.seite, L.mitte.z);
    const pultEcken = (breite) => { const v = (BS.HUFEISEN.breite - breite) / 2, hb = breite / 2 + 0.07; return [[-hb, -1.08], [hb, -1.08], [-hb, 0.02], [hb, 0.02]].map(([x, z]) => new THREE.Vector3(v + x, 0, z).applyMatrix4(basis)); };
    const eigen = (h) => P.huelle.containsPoint(new THREE.Vector3((h.minX + h.maxX) / 2, 0.5, (h.minZ + h.maxZ) / 2));
    const abstand = (pts, extra = []) => Math.min(...[...H, ...extra].filter((h) => !eigen(h)).flatMap((h) => pts.map((p) => Math.hypot(Math.max(h.minX - p.x, 0, p.x - h.maxX), Math.max(h.minZ - p.z, 0, p.z - h.maxZ)))));
    const ecken = pultEcken(M.PULT_BREITE.waffen), frei = abstand(ecken);
    // Gegenprobe: 20-cm-Klotz, 5 cm außen neben der hinteren Heck-Ecke, MUSS auffallen
    const aussen = ecken[0].clone().sub(ecken[1]).normalize(), c = ecken[0].clone().addScaledVector(aussen, 0.15);
    const gegen = abstand(ecken, [{ minX: c.x - 0.1, maxX: c.x + 0.1, minZ: c.z - 0.1, maxZ: c.z + 0.1 }]);
    const haube = P.huelle.max.y;
    const ok = Math.abs(g.width - 0.8) < 1e-6 && Math.abs(g.width / g.height - 16 / 9) < 0.01 && nK.dot(f.normal) > 0.9999 && reihe && drin && frei >= 0.1 && haube <= 1.861 && km.name === 'oben:kamera';
    zeile('R35: Waffen-Kamera fest im Feld (0,80 × 0,45, Ebene = Feld, Kamera | Tafel | Lage, ganz im schirmfeld) · Pult-Ecken ≥ 0,1 m frei · Haube ≤ 1,86 m', 'alle',
      `${g.width.toFixed(2)}×${g.height.toFixed(2)} · n·Feld ${nK.dot(f.normal).toFixed(4)} · Reihe ${reihe ? 'ok' : 'FALSCH'} · im Feld ${drin ? 'ja' : 'NEIN'} · Feld ${f.breite.toFixed(2)} m · Ecken frei ${frei.toFixed(2)} m · Haube ${haube.toFixed(2)} m · Mitte ${f2(km.getWorldPosition(new THREE.Vector3()))}`, ok);
    zeile('Gegenprobe: Klotz 5 cm neben der hinteren Heck-Ecke', '< 0,1 m', gegen.toFixed(2), gegen < 0.1);
  }

  // ---- Navigator: halbe Tafel + Schubhebel im Fach (oben = mehr Schub), über 5 Stellungen im Feld, verdeckt nichts ----
  {
    const P = B.posten.navigator, f = P.schirmfeld, T = P.schirm, g = T.geometry.parameters, e = P.bedien.schub, IM = B.griffe;
    const rechts = new THREE.Vector3(1, 0, 0).transformDirection(T.matrixWorld), oben = new THREE.Vector3(0, 1, 0).transformDirection(T.matrixWorld);
    const start = e.wert, aR = rahmenAuge(f), fText = [], fehl = [];
    let ndc = 0;
    for (const w of e.rasten) {
      e.setze(w);
      const pts = [e.griff(new THREE.Vector3()), ...ecken8(e.schilder)];
      if (!imFeld(f, rechts, pts)) fehl.push('Stellung ' + w + ' außerhalb des Felds');
      ndc = Math.max(ndc, ndcMax(aR, f.mitte, pts));
    }
    if (!imFeld(f, rechts, ecken8(e.treffer))) fehl.push('treffer außerhalb des Felds');
    if (ndc > 0.98) fehl.push('Rahmen-Ansicht NDC ' + ndc.toFixed(2));
    if (e.achse.dot(oben) < 0.99) fehl.push('achse nicht „oben“');
    e.setze(start);
    const schildH = e.schilder.max.y - e.schilder.min.y;
    zeile('R35: Navigator-Tafel 0,45 × 0,56 · Schubhebel + Schilder über 5 Stellungen ganz im Feld und in der Rahmen-Ansicht · achse = oben in der Schirmebene', 'alle · NDC ≤ 0,98',
      fehl.length ? fehl.join('; ') : `Tafel ${g.width.toFixed(2)}×${g.height.toFixed(2)} Mitte ${f2(T.getWorldPosition(new THREE.Vector3()))} · Weg ${(e.weg * 100).toFixed(0)} cm · achse·oben ${e.achse.dot(oben).toFixed(3)} · NDC ${ndc.toFixed(2)} · Schilderfeld ${(schildH * 100).toFixed(1)} cm hoch`,
      !fehl.length && Math.abs(g.width - 0.45) < 1e-6 && e.weg >= 0.3 && e.weg <= 0.36);
    // R35 Nachbesserung (Spieltest PL: „schwarz in schwarz, Schilder unlesbar“): Schrift ≥ 3,5 cm, in der Rahmen-Ansicht
    // (wie tafeln.rahmen, 70°, 4:3 und 16:9) ≥ 10 px bei 768 px Bildhöhe, Schilder zwischen Lage- und Tafelrahmen
    {
      const pxBei = (schildH, aspekt) => {
        const tvA = Math.tan(35 * Math.PI / 180), thA = tvA * aspekt, d = Math.max((f.breite / 2 / 0.88) / thA, (f.hoehe / 2 / 0.86) / tvA);
        const k = new THREE.PerspectiveCamera(70, aspekt, 0.05, 50); k.position.copy(f.mitte).addScaledVector(f.normal, d); k.lookAt(f.mitte); k.updateMatrixWorld(); k.updateProjectionMatrix();
        const mS = e.schilder.getCenter(new THREE.Vector3()), schrift = schildH * 14 / 18;
        const a = mS.clone().addScaledVector(oben, schrift / 2).project(k), b = mS.clone().addScaledVector(oben, -schrift / 2).project(k);
        return Math.abs(a.y - b.y) / 2 * 768;
      };
      const px43 = pxBei(e.schildH, 4 / 3), px169 = pxBei(e.schildH, 16 / 9), alt = pxBei(0.017, 4 / 3);
      const uL = feldLage(f, rechts, P.lage.getWorldPosition(new THREE.Vector3())).u, uT = feldLage(f, rechts, T.getWorldPosition(new THREE.Vector3())).u;
      const lagG = P.lage.geometry.parameters.width, randL = uL + Math.sign(uT - uL) * (lagG / 2 + 0.03), randT = uT - Math.sign(uT - uL) * (g.width / 2 + 0.03);
      // R47 C: Pult schräg im Raum (140°) → die Welt-Box der Schilder ist viel größer als die Schilder; dort zählen die
      // Schild-Mitten ± halbe Schildhöhe quer
      const us = (VARIANTE === 'c' ? e.schildFlaechen.flatMap((q) => [-1, 1].map((sg) => feldLage(f, rechts, q.mitte).u + sg * e.schildH / 2)) : ecken8(e.schilder).map((p) => feldLage(f, rechts, p).u)), lo = Math.min(randL, randT), hi = Math.max(randL, randT);
      const imFach = us.every((u) => u >= lo && u <= hi);
      const hell = B.netze.bedien.material.emissiveIntensity;
      zeile('R35: Schub-Schilder — Schrift ≥ 3,5 cm · Rahmen-Ansicht ≥ 10 px bei 768 px (4:3 / 16:9) · im Fach zwischen Lage- und Tafelrahmen · hinterleuchtet', 'alle',
        `Schrift ${(e.schildH * 14 / 18 * 100).toFixed(1)} cm · ${px43.toFixed(1)} / ${px169.toFixed(1)} px · Fach ${lo.toFixed(3)}…${hi.toFixed(3)}, Schilder ${Math.min(...us).toFixed(3)}…${Math.max(...us).toFixed(3)} m · Leuchtkraft ${hell.toFixed(2)}`,
        e.schildH * 14 / 18 >= 0.035 && px43 >= 10 && px169 >= 10 && imFach && hell > 0.5);
      zeile('Gegenprobe: Schild 1,7 cm (vor R35) in der Rahmen-Ansicht 4:3', '< 10 px', alt.toFixed(1) + ' px', alt < 10);
    }
    // R35 (Browser-Befund PL: Schilder ohne Schrift — sie lagen 1,5 mm über der Feldebene IN der 12-mm-Fach-Rückwand):
    // je Schild vom Stand und aus der Rahmen-Ansicht: Schriftseite zum Auge, erster Strahltreffer = bedien-Netz (in der
    // Szene, sichtbar) mit UV im Atlas-Feld GENAU dieses Schilds, und die Leuchtkarte trägt dort Schrift
    {
      const TX = await import('../src/grafik/bruecke/texturen.js');
      const netz = B.netze.bedien, bild = netz.material.emissiveMap?.image;
      const schrift = (r) => {
        let n = 0;
        for (let y = Math.floor(r.v0 * bild.height); y < Math.ceil(r.v1 * bild.height); y++) for (let x = Math.floor(r.u0 * bild.width); x < Math.ceil(r.u1 * bild.width); x++) if (bild.data[(y * bild.width + x) * 4] > 128) n++;
        return n;
      };
      const pruefeSchilder = (extra = []) => {
        const fehl = [];
        for (const [an, a] of [['Stand', P.stand], ['Rahmen', aR]]) for (const sf of e.schildFlaechen) {
          const r = TX.schildUV(sf.text), d = sf.mitte.clone().sub(a);
          if (sf.normal.dot(d) >= 0) { fehl.push(an + ' ' + sf.text + ' Rückseite'); continue; }
          ray.set(a, d.clone().normalize()); ray.near = 0; ray.far = d.length() + 0.01;
          const t = ray.intersectObjects([...ziele, ...extra], false)[0];
          if (!t || t.object !== netz) { fehl.push(an + ' ' + sf.text + ' verdeckt von ' + (t?.object.name ?? 'nichts')); continue; }
          if (!(t.uv.x >= r.u0 - 1e-4 && t.uv.x <= r.u1 + 1e-4 && t.uv.y >= r.v0 - 1e-4 && t.uv.y <= r.v1 + 1e-4)) fehl.push(an + ' ' + sf.text + ' UV daneben');
        }
        return fehl;
      };
      const inSzene = netz.parent === B.szene && netz.visible && netz.material.visible && !!bild;
      const ohneSchrift = e.schildFlaechen.filter((sf) => schrift(TX.schildUV(sf.text)) < 20).map((sf) => sf.text);
      const fehl = pruefeSchilder();
      zeile('R35: Schub-Schilder sichtbar — bedien-Netz in der Szene · je Schild (6) vom Stand + Rahmen: Schriftseite zum Auge, erster Treffer = Schild-UV, Leuchtkarte mit Schrift', 'alle',
        fehl.length || ohneSchrift.length || !inSzene ? [...fehl, ...ohneSchrift.map((x) => x + ' ohne Schrift'), inSzene ? '' : 'Netz nicht in der Szene'].filter(Boolean).join('; ') : `${e.schildFlaechen.map((sf) => sf.text).join('/')} · 12/12 frei`,
        !fehl.length && !ohneSchrift.length && inSzene);
      // Gegenprobe: 12-mm-Blech 5 mm vor dem HALT-Schild (wie die Fach-Rückwand vorher)
      const sf = e.schildFlaechen.find((x) => x.text === 'HALT');
      const blech = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.012)); blech.name = 'Gegenprobe';
      blech.position.copy(sf.mitte).addScaledVector(sf.normal, 0.011); blech.lookAt(blech.position.clone().add(sf.normal)); blech.updateMatrixWorld();
      const gegen = pruefeSchilder([blech]).filter((x) => x.includes('HALT')).length;
      zeile('Gegenprobe: Blech vor dem HALT-Schild', 'verdeckt', gegen ? gegen + '× erkannt' : 'NICHT erkannt', gegen > 0);
    }
    const weg = e.schilder.clone().translate(new THREE.Vector3(0, -0.5, 0));
    zeile('Gegenprobe: Schilder 0,5 m tiefer (auf der Platte)', 'außerhalb', imFeld(f, rechts, ecken8(weg)) ? 'drin' : 'außerhalb', !imFeld(f, rechts, ecken8(weg)));
    // Sicht Stand / Rahmen-Auge → Tafel + Lage (je 21 × 11) + Regler: kein Strahl darf zuerst den Hebel treffen
    const punkte = [];
    for (const s of [T, P.lage]) for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) { const q = s.geometry.parameters; punkte.push(new THREE.Vector3((i / 20 - 0.5) * q.width * 0.98, (j / 10 - 0.5) * q.height * 0.98, 0).applyMatrix4(s.matrixWorld)); }
    for (const r of P.regler) punkte.push(r.mitte.clone());
    const amHebel = () => {
      let n = 0;
      for (const a of [P.stand, aR]) for (const q of punkte) { const r = q.clone().sub(a), d = r.length(); ray.set(a, r.normalize()); ray.near = 0; ray.far = d - 0.005; const t = ray.intersectObjects(ziele, false)[0]; if (t && t.object === IM && e.instanzen.includes(t.instanceId)) n++; }
      return n;
    };
    let treffer = 0;
    for (const w of e.rasten) { e.setze(w); treffer += amHebel(); }
    e.setze(start);
    zeile('R35: Sicht Stand + Rahmen-Auge → Tafel/Lage (je 21 × 11) + Regler bei 5 Hebelstellungen: Strahlen am Hebel', '0', `${treffer} von ${punkte.length * 2 * e.rasten.length}`, treffer === 0);
    { // Gegenprobe: Hebel-Instanzen vor die Tafelmitte gerückt
      const mI = new THREE.Matrix4(), v = new THREE.Matrix4().makeTranslation(T.getWorldPosition(new THREE.Vector3()).addScaledVector(f.normal, 0.1).sub(e.griff(new THREE.Vector3())));
      const alt = e.instanzen.map((i) => { IM.getMatrixAt(i, mI); const k = mI.clone(); IM.setMatrixAt(i, mI.premultiply(v)); return k; });
      const kugel = IM.boundingSphere; IM.boundingSphere = null; IM.computeBoundingSphere();
      const n = amHebel();
      e.instanzen.forEach((i, k) => IM.setMatrixAt(i, alt[k])); IM.boundingSphere = kugel;
      zeile('Gegenprobe: Hebel vor die Tafelmitte gerückt', '> 0', n, n > 0);
    }
  }

  // ---- R36 (E-R36-1): Kapitänspult 0,33 m nach außen, Gradring zurück auf Holo-Höhe (y 1,121) — ersetzt den R35-Höhentest ----
  // Ersatz-Ringscheibe = Gradring der PL (lagetisch.js: Fläche 2·R·1,16, Strichkreis innen R·1,16·508/512/1,16): in Node gibt es
  // keine Leinwand, der echte Ring ist dort null. WARUM RingGeometry statt der quadratischen Fläche: deren Ecken sind durchsichtig.
  {
    const P = B.posten.kapitaen, e = P.bedien.feed, S = P.schirm, TM = L.mitte;
    const RING_Y = L.platte + 0.16 - 0.004, RING_I = 1.588, RING_A = L.radius * 1.16, ALT = 0.33; // ALT = Verschiebung R36
    const scheibe = new THREE.Mesh(new THREE.RingGeometry(RING_I, RING_A, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    scheibe.position.set(TM.x, RING_Y, TM.z); scheibe.updateMatrixWorld(true);
    const rS = new THREE.Raycaster();
    /** Strahl auge → punkt schneidet die Ringscheibe vor dem Punkt? */
    const ueberRing = (a, p) => { const d = p.clone().sub(a), l = d.length(); rS.set(a, d.normalize()); rS.near = 0; rS.far = l - 0.002; return rS.intersectObject(scheibe, false).length > 0; };
    // Ziele: Kapitänsschirm 21 × 11, Schalter-Treffer + Schild AUSSEN (je 8 Ecken), Griff in beiden Stellungen
    const ziele36 = () => {
      const pts = [...ecken8(e.treffer), ...ecken8(e.schilder)], q = S.geometry.parameters, start = e.wert;
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) pts.push(new THREE.Vector3((i / 20 - 0.5) * q.width, (j / 10 - 0.5) * q.height, 0).applyMatrix4(S.matrixWorld));
      for (const w of [0, 1]) { e.setze(w); pts.push(e.griff(new THREE.Vector3())); }
      e.setze(start);
      return pts;
    };
    const zum = new THREE.Vector3(TM.x - kapPlatz.x, 0, TM.z - kapPlatz.z).normalize(); // Heck → Tischmitte
    const aQ = rahmenAuge(P.schirmfeld), pts = ziele36();
    const augen36 = [['gebeugt', auge.gebeugt], ['Stand', kapPlatz], ['Q', aQ]];
    const treffer = augen36.map(([n, a]) => [n, pts.filter((p) => ueberRing(a, p)).length]);
    // Gegenprobe: Pult (Ziele + Q-Auge) um ALT zurück zum Tisch, Stand auf dem alten Ring (2,35), gebeugtes Auge unverändert
    const ptsAlt = pts.map((p) => p.clone().addScaledVector(zum, ALT));
    const standAlt = TM.clone().setY(kapPlatz.y).addScaledVector(zum, -2.35);
    const augenAlt = [['gebeugt', auge.gebeugt], ['Stand', standAlt], ['Q', aQ.clone().addScaledVector(zum, ALT)]];
    const trefferAlt = augenAlt.map(([n, a]) => [n, ptsAlt.filter((p) => ueberRing(a, p)).length]);
    zeile(`R36: Ring-Treffer (Ersatzscheibe r ${RING_I}–${RING_A.toFixed(3)}, y ${RING_Y.toFixed(3)}) auf Kapitänsschirm 21 × 11 + Schalter/Schild AUSSEN + Griff an/aus — gebeugt / Stand / Q`,
      '0 je Auge', treffer.map(([n, k]) => `${n} ${k}`).join(' · ') + ` von ${pts.length}`, treffer.every(([, k]) => k === 0));
    zeile('Gegenprobe: Pult an der alten Lage (0,33 m tischwärts, Stand r 2,35)', '> 100 je gebeugt/Stand', trefferAlt.map(([n, k]) => `${n} ${k}`).join(' · '),
      trefferAlt[0][1] > 100 && trefferAlt[1][1] > 100);

    // Kantenabstand: alle Ecken (auch Instanzen) über dem Tischrand (y > 1,005: Rand ≤ 1,00, Band ≤ 0,93) im Pult-Streifen
    // |x| ≤ 0,5 auf der Heckseite → kleinster Längsabstand zur Tischmitte (≤ radialer Abstand, also streng). WARUM Ecken statt huelle: die Hülle ist absichtlich 2 cm größer.
    const v = new THREE.Vector3(), mI = new THREE.Matrix4(), mW = new THREE.Matrix4();
    let rMin = Infinity, rMinVon = '';
    B.szene.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position || o === scheibe) return;
      const pos = o.geometry.attributes.position, n = o.isInstancedMesh ? o.count : 1;
      for (let k = 0; k < n; k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, mI); mW.multiplyMatrices(o.matrixWorld, mI); } else mW.copy(o.matrixWorld);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(mW);
          if (v.y <= 1.005 || v.y > 1.4 || Math.abs(v.x - TM.x) > 0.5 || v.z > TM.z) continue;
          const r = TM.z - v.z; // längs zum Heck (≤ radial): die Pult-Vorderkante hat bei x 0 keine Ecke
          if (r > 1.5 && r < 2.5 && r < rMin) { rMin = r; rMinVon = o.name; }
        }
      }
    });
    zeile('R36: Kantenabstand Kapitänspult (alle Ecken über dem Tischrand, |x| ≤ 0,5, Heck) ↔ Tischmitte, längs', '≥ 1,866 (Ring außen 1,856 + 1 cm)', `${rMin.toFixed(3)} m (${rMinVon})`, rMin >= 1.866);
    zeile('Gegenprobe: dieselben Ecken 0,33 m tischwärts', '< 1,856', (rMin - ALT).toFixed(3) + ' m', rMin - ALT < RING_A);

    // Zahlen: 12 Punkte (alle 30°) auf r 1,80 in Ringhöhe — vom gebeugten und vom Stand-Auge ohne Verdeckung durch Geometrie
    const zahl = (y) => [...Array(12).keys()].map((k) => { const p = k * Math.PI / 6; return new THREE.Vector3(TM.x - Math.sin(p) * 1.8, y, TM.z + Math.cos(p) * 1.8); });
    const zahlZu = (y) => { const zu = []; for (const [n, a] of [['gebeugt', auge.gebeugt], ['Stand', kapPlatz]]) zahl(y).forEach((p, k) => { const s = sichtAuf(a, p); if (s !== 'frei') zu.push(`${n} ${String(k * 30).padStart(3, '0')} ${s}`); }); return zu; };
    const zuZ = zahlZu(RING_Y), zuR35 = zahlZu(L.platte + 0.003);
    zeile('R36: Gradring-Zahlen (12 × r 1,80, y 1,121) frei vom gebeugten + Stand-Auge', '0 von 24', zuZ.length ? zuZ.join(', ') : '0 von 24', !zuZ.length);
    zeile('Gegenprobe: Zahlen auf R35-Höhe (platte + 3 mm, im Tischrand)', '≥ 20 von 24 verdeckt', zuR35.length + ' verdeckt', zuR35.length >= 20);

    // Kapitänsring ↔ Stationsstände (±112°): waagrechter Abstand Stand → Ringlinie (Info; der Kapitän läuft auf Schienen)
    const stAb = ['waffen', 'technik'].map((s) => { const p = stande[s]; return `${s} ${(Math.hypot(p.x - TM.x, p.z - TM.z) - KR.radius).toFixed(2)}`; });
    zeile('R36: Stationsstand − Ringradius (+ = außerhalb des Rings)', 'Info', stAb.join(' · ') + ` m (Ring ${KR.radius})`, true);
    // Q-Ansicht (Rahmen-Auge des Kapitäns-Schirmfelds): Schild (5 Punkte längs) + Griff in beiden Stellungen ohne Fremdkörper
    const mS = e.schilder.getCenter(new THREE.Vector3()), dx = (e.schilder.max.x - e.schilder.min.x) / 2;
    const ziel = [-0.8, -0.4, 0, 0.4, 0.8].map((k) => [mS.clone().add(new THREE.Vector3(k * dx, 0, 0)), B.netze.bedien]);
    const start = e.wert;
    const pruefe = () => {
      const zu = [];
      for (const [p, o] of ziel) { const s = sichtAuf(aQ, p, o); if (s !== 'frei') zu.push('Schild ' + s); }
      for (const w of [0, 1]) { e.setze(w); const s = sichtAuf(aQ, e.griff(new THREE.Vector3()), B.griffe); if (s !== 'frei') zu.push('Griff ' + w + ' ' + s); }
      e.setze(start);
      return zu;
    };
    const zu = pruefe();
    zeile('R35: Q-Ansicht — Schild AUSSEN (5 Punkte) + Schaltergriff (an/aus) frei, nichts davor (Befund PL: rote Klappe)', '0', zu.length ? zu.join(', ') : '0 von 7', !zu.length);
    const kiste = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.004)); kiste.name = 'Gegenprobe';
    kiste.position.copy(aQ).lerp(mS, 0.97); kiste.lookAt(aQ); kiste.updateMatrixWorld(); ziele.push(kiste);
    const zuG = pruefe(); ziele.pop();
    zeile('Gegenprobe: Klappen-großes Blech 3 % vor dem Schild', 'verdeckt', zuG.length ? zuG.length + ' verdeckt' : 'NICHT erkannt', zuG.length > 0);
  }
}

// ---- R39 (E-R39-3): Kapitänspult steht auf dem Boden und geht in den Tischkörper über (Sockel + Steg) ----
// Vorher (R36–R38): Pult schwebte bei y 0,86–1,16 über r 1,87–2,19; seitlich 6770 von 7044 Strahlen frei durch, Boden unter
// dem Pult vom Stand-Auge 361/760 und vom gebeugten 31/760 Rasterpunkten sichtbar (Messskript R39, feineres Raster).
{
  const TM = L.mitte, heck = new THREE.Vector3(kapPlatz.x - TM.x, 0, kapPlatz.z - TM.z).normalize();
  const quer = new THREE.Vector3(-heck.z, 0, heck.x);
  /** Punkt quer x, Höhe y, Abstand r von der Tischmitte zur Heckseite (Pult-Achse). */
  const P = (x, y, r) => TM.clone().setY(y).addScaledVector(heck, r).addScaledVector(quer, x);
  const rTisch = (y) => (y < 0.1 ? 1.3 : y < 0.84 ? 1.05 + (y - 0.1) / 0.76 * 0.45 : 1.83); // Rahmenfuß · Konus · Rand
  // 1) Seitlich (quer, beide Richtungen) zwischen Tischkörper und Fußnische (r ≤ 2,08), y 0,02–0,97: kein Durchblick
  const seitlich = (r0, r1, mitTisch, y0 = 0.02) => {
    let frei = 0, n = 0;
    for (let y = y0; y <= 0.971; y += 0.05) for (let r = r0; r <= r1 + 1e-9; r += 0.03) {
      if (mitTisch && r < rTisch(y) + 0.01) continue;
      for (const s of [1, -1]) { n++; if (sichtAuf(P(s * 0.6, y, r), P(-s * 0.6, y, r)) === 'frei') frei++; }
    }
    return { frei, n };
  };
  // R47 C: hinter dem Pult beginnt bei r 2,25 das Podest (0,6 m) und bei r 2,36 die Lehne → Gegenprobe dort über dem Podest
  const s1 = seitlich(1.0, 2.08, true), s1G = VARIANTE === 'c' ? seitlich(2.27, 2.33, false, 0.67) : seitlich(2.27, 2.45, false);
  zeile('R39: Durchblick seitlich unter dem Kapitänspult und zwischen Pult und Tischkörper (y 0,02–0,97, bis r 2,08)', '0', `${s1.frei} von ${s1.n}`, s1.n > 300 && s1.frei === 0);
  zeile('Gegenprobe: dieselben Strahlen hinter dem Pult (r 2,27–2,45, Kapitänsseite)', '≥ 90 % frei', `${s1G.frei} von ${s1G.n}`, s1G.frei >= 0.9 * s1G.n);
  // 2) Boden in der Sockel-Grundfläche (|x| ≤ 0,36, r 1,30–2,08) von gebeugt, Stand, vorn, beiden Seiten (tief/hoch): unsichtbar
  const augen39 = { gebeugt: auge.gebeugt, Stand: kapPlatz, vorn: P(0, 1.0, 3.2), 'links tief': P(1.6, 0.5, 1.9),
    'rechts tief': P(-1.6, 0.5, 1.9), 'links hoch': P(1.6, 1.4, 1.9), 'rechts hoch': P(-1.6, 1.4, 1.9) };
  const boden = (xs, rs) => Object.entries(augen39).map(([n, a]) => {
    let k = 0; for (const x of xs) for (const r of rs) if (sichtAuf(a, P(x, 0.0005, r)) === 'frei') k++;
    return [n, k];
  });
  const reihe = (a, b, d) => { const o = []; for (let v = a; v <= b + 1e-9; v += d) o.push(v); return o; };
  const b1 = boden(reihe(-0.36, 0.36, 0.08), reihe(1.30, 2.08, 0.06));
  const bG = boden([-0.55, 0.55], reihe(1.90, 2.10, 0.05));
  zeile('R39: Boden unter Kapitänspult/Steg sichtbar (10 × 14 Punkte je Auge) — ' + b1.map(([n]) => n).join(' / '), '0 je Auge',
    b1.map(([, k]) => k).join(' / '), b1.every(([, k]) => k === 0));
  // R47 C: Podestkante und Lehne verdecken den Spalt Tisch | Podest von Stand und den hohen Seitenaugen — dort genügt
  // ein Auge, das den Boden neben dem Pult sieht (die Prüfung oben kann also anschlagen)
  zeile('Gegenprobe: Boden 0,55 m neben der Pult-Achse (2 × 5 Punkte) von denselben Augen', VARIANTE === 'c' ? '> 0 bei ≥ 1 Auge (C: Podest)' : '> 0 bei Stand + Seiten hoch',
    bG.map(([, k]) => k).join(' / '), VARIANTE === 'c' ? bG.some(([, k]) => k > 0) : bG[1][1] > 0 && bG[5][1] > 0 && bG[6][1] > 0);
  // 3) Gradring-Regel (E-R39-3): keine Ecke der Netze pult/rahmen/spanten innerhalb r 1,856 zwischen y 1,02 und 1,5
  let hoch = 0, sockelY = Infinity; const v = new THREE.Vector3();
  B.szene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !/^raum:(pult|rahmen|spanten)$/.test(o.name)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const d = v.clone().sub(TM).setY(0), r = d.dot(heck), x = d.dot(quer);
      if (Math.hypot(d.x, d.z) < 1.856 && v.y > 1.02 && v.y < 1.5) hoch++;
      if (Math.abs(x) < 0.39 && r > 1.87 && r < 2.19) sockelY = Math.min(sockelY, v.y);
    }
  });
  zeile('R39: Ecken pult/rahmen/spanten über dem Gradring-Bereich (r < 1,856, y 1,02–1,5)', '0', hoch, hoch === 0);
  zeile('R39: tiefste Ecke unter dem Kapitänspult (|x| < 0,39, r 1,87–2,19) = Abstand zum Boden', '0,000 m', sockelY.toFixed(3) + ' m', sockelY < 0.001);
}

// ---------------- 19) R47 Variante C „Kommandokanzel“: Glasfront, 16°-Blick, flache Pulte, Licht, aussenLicht ----------------
if (VARIANTE === 'c') {
  const GR = Math.PI / 180, GL = B.glas, F = GL?.facetten ?? [];
  const FM = (F.length - 1) >> 1; // R48: Mittelfacette (7 Facetten statt 5)
  B.szene.updateMatrixWorld(true);
  // ---- Glas: Netz, Material (MeshBasic, durchsichtig, ohne Tiefe schreiben, Schmutzkarte), Facetten ----
  const gm = GL?.netze?.[0], mat = gm?.material, karte = mat?.map?.image?.data;
  let aMin = 1, aMax = 0;
  if (karte) for (let i = 3; i < karte.length; i += 4) { aMin = Math.min(aMin, karte[i] / 255); aMax = Math.max(aMax, karte[i] / 255); }
  const wirkMin = aMin * (mat?.opacity ?? 0), wirkMax = aMax * (mat?.opacity ?? 0);
  const fOk = F.length === M.GLAS_C.facetten && F.length % 2 === 1 && F.every((f) => f.mitte?.isVector3 && f.normal?.isVector3 && Math.abs(f.normal.length() - 1) < 1e-6 && f.breite > 3 && f.hoehe > 3
    && f.normal.dot(f.mitte.clone().sub(tischM)) > 0);
  const glasOk = gm?.isMesh && gm.parent === B.szene && mat?.isMeshBasicMaterial && mat.transparent && mat.depthWrite === false && mat.map?.isDataTexture
    && wirkMin >= 0.06 - 1e-3 && wirkMax <= 0.10 + 1e-3 && gm.name !== 'raum:glas' && fOk && GL.nah > 0 && typeof GL.nahVon === 'function';
  zeile('C: Glas — 1 Netz, MeshBasic durchsichtig, depthWrite aus, Schmutzkarte (wirksam 0,06–0,10) · 7 Facetten (R48), Normale nach außen · nah', 'alle',
    `${GL?.netze?.length} Netz ${gm?.name} · wirksam ${wirkMin.toFixed(3)}–${wirkMax.toFixed(3)} · ${F.map((f) => `${f.breite.toFixed(2)}×${f.hoehe.toFixed(2)}`).join(' ')} · nah ${GL?.nah} m (Kapitän ${GL?.nahVon?.(B.kapitaenAuge).toFixed(1)} m)`, glasOk);
  // ---- Nichts vom Raum hinter der Scheibe: (1) jede Netz-Ecke (Welt) innerhalb aller Glasebenen (Raum ist konvex), (2) Strahlen
  // von 7 Augen durch 9 × 7 Punkte je Facette treffen hinter dem Glaspunkt nichts ----
  const ebenen = F.map((f) => ({ p: f.mitte, n: f.normal }));
  const v = new THREE.Vector3(), aussen = {};
  let ecken = 0;
  B.szene.traverse((o) => {
    if (!o.isMesh || o === gm || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position, inst = o.isInstancedMesh ? o.count : 1, im = new THREE.Matrix4();
    for (let k = 0; k < inst; k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, im);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i); if (o.isInstancedMesh) v.applyMatrix4(im); v.applyMatrix4(o.matrixWorld); ecken++;
        for (const e of ebenen) if (e.n.dot(v.clone().sub(e.p)) > 0.002) { aussen[o.name] = Math.max(aussen[o.name] ?? 0, e.n.dot(v.clone().sub(e.p))); break; }
      }
    }
  });
  const gAugen = [B.kapitaenAuge, auge.gebeugt, auge.draufsicht, B.eingang.pos, ...STATIONEN.map((s) => stande[s]), new THREE.Vector3(0, 1.7, F[FM].mitte.z - 1.5)];
  const andere = ziele.filter((o) => o !== gm);
  let strahlen = 0; const hinter = new Set();
  for (const a of gAugen) for (const f of F) {
    const [lu, ru, ro, lo] = f.ecken;
    for (let i = 1; i <= 9; i++) for (let j = 1; j <= 7; j++) {
      const u = i / 10, w = j / 8, q = lu.clone().lerp(ru, u).lerp(lo.clone().lerp(ro, u), w);
      const r = q.clone().sub(a), d = r.length(); ray.set(a, r.normalize()); ray.near = d + 0.002; ray.far = 200; strahlen++;
      const t = ray.intersectObjects(andere, false)[0]; if (t) hinter.add(t.object.name);
    }
  }
  ray.near = 0;
  zeile('C: hinter der Glasfront nichts vom Raum — Netz-Ecken außerhalb einer Glasebene · Strahlen hinter dem Glaspunkt', '0 · 0',
    `${Object.keys(aussen).length ? Object.entries(aussen).map(([k, d]) => k + ' ' + d.toFixed(3)).join(', ') : '0'} von ${ecken} Ecken · ${hinter.size ? [...hinter].join(',') : '0'} von ${strahlen} Strahlen`,
    !Object.keys(aussen).length && !hinter.size && strahlen > 2000);
  // ---- R48: nichts ragt durch Wand, Boden oder Decke (Nutzer R47: „Konsolen werden teilweise abgeschnitten“) — (1) jede
  // Netz-Ecke innerhalb ALLER raumEbenen (Glas, Seiten, Heck, Boden, Decke; 2 mm Toleranz), (2) jedes Gehäuse als Kasten
  // (Pult-Hüllen, Übersicht, Außen-Schirm, Projektor, Sirenen, alle verdecker) mit allen 8 Ecken im Raum ----
  const RE = B.raumEbenen ?? [], reRaus = {}, vR = new THREE.Vector3(), imR = new THREE.Matrix4();
  const ausserhalb = (p) => { let m = 0; for (const e of RE) m = Math.max(m, e.n.dot(vR.copy(p).sub(e.p))); return m; };
  let reEcken = 0;
  B.szene.traverse((o) => {
    if (!o.isMesh || o === gm || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position, inst = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < inst; k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, imR);
      for (let i = 0; i < pos.count; i++) {
        const p = new THREE.Vector3().fromBufferAttribute(pos, i); if (o.isInstancedMesh) p.applyMatrix4(imR); p.applyMatrix4(o.matrixWorld); reEcken++;
        const d = ausserhalb(p); if (d > 0.002) reRaus[o.name] = Math.max(reRaus[o.name] ?? 0, d);
      }
    }
  });
  const rahmenB = new Set(B.rahmenBoxen ?? []); // schräge Glaspfosten: Achsenkasten ragt prinzipbedingt über die geneigte Scheibe
  const kaesten = [...POSTEN.map((p) => [p, B.posten[p].huelle]), ...B.verdecker.filter((b) => !rahmenB.has(b)).map((b, i) => ['verdecker ' + i, b])];
  const kRaus = kaesten.filter(([, b]) => { for (let i = 0; i < 8; i++) { const c = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); if (ausserhalb(c) > 0.002) return true; } return false; });
  zeile('C: nichts ragt aus dem Raum — Netz-Ecken außerhalb einer Raumebene (Glas, Wände, Boden, Decke) · Gehäuse-Kästen (Hüllen + verdecker ohne Glaspfosten) mit einer Ecke draußen', '0 · 0',
    `${RE.length} Ebenen · ${Object.keys(reRaus).length ? Object.entries(reRaus).map(([k, d]) => k + ' ' + d.toFixed(3)).join(', ') : '0'} von ${reEcken} Ecken · ${kRaus.length ? kRaus.map(([n]) => n).join(', ') : '0'} von ${kaesten.length} Kästen`,
    RE.length >= F.length + 5 && !Object.keys(reRaus).length && !kRaus.length && rahmenB.size > 0 && rahmenB.size < 20);
  // Gegenprobe: ein Kasten 0,1 m durch die Seitenwand
  const kWand = new THREE.Box3(new THREE.Vector3(M.RAUM_C.hx - 0.5, 1, 0), new THREE.Vector3(M.RAUM_C.hx + 0.1, 2, 1));
  zeile('Gegenprobe: Kasten 0,1 m durch die Backbord-Wand', 'draußen', ausserhalb(kWand.max) > 0.002 ? 'draußen' : 'drin', ausserhalb(kWand.max) > 0.002);
  // Gegenprobe: Kasten 0,5 m vor der Mittelfacette (außen) MUSS anschlagen
  const kisteG = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5)); kisteG.position.copy(F[FM].mitte).addScaledVector(F[FM].normal, 0.5); kisteG.updateMatrixWorld();
  ray.set(B.kapitaenAuge, F[FM].mitte.clone().sub(B.kapitaenAuge).normalize()); ray.near = B.kapitaenAuge.distanceTo(F[FM].mitte) + 0.002; ray.far = 200;
  const gegenG = !!ray.intersectObjects([...andere, kisteG], false)[0]; ray.near = 0;
  zeile('Gegenprobe: Kasten 0,5 m vor der Mittelfacette', 'Treffer', gegenG ? 'Treffer' : 'NICHT erkannt', gegenG);
  // ---- 16°-Blick (PL R47): vom Kapitänsauge (2,3 m, Ringpunkt 0°) geradeaus und ±4° Gier — erster Treffer = Scheibe ----
  const ersterGlas = (a, gier, neig) => {
    const r = new THREE.Vector3(-Math.sin(gier) * 0 + Math.sin(gier), -Math.tan(neig), Math.cos(gier)).normalize();
    ray.set(a, r); ray.far = 30; const t = ray.intersectObjects(ziele, false)[0]; return t?.object === gm;
  };
  const steilster = (a, gier) => { let best = 0; for (let n = 5; n <= 35; n += 0.25) if (ersterGlas(a, gier, n * GR)) best = n; return best; };
  const kA = B.kapitaenAuge, blick16 = [-4, 0, 4].map((g) => ersterGlas(kA, g * GR, 16 * GR));
  const stK = steilster(kA, 0), stG = steilster(auge.gebeugt, 0), stD = steilster(auge.draufsicht, 0);
  const tischRand = Math.atan2(kA.y - 0.99, L.mitte.z + 1.83 - kA.z) / GR;
  zeile('C: Kapitän (Auge 2,3 m auf dem Podest) sieht ≥ 16° nach unten durchs Glas (geradeaus, ±4° Gier) · steilster freier Blick · ferner Tischrand', '16° frei · ≥ 16°',
    `16°: ${blick16.map((b) => (b ? 'frei' : 'ZU')).join('/')} · steilster ${stK.toFixed(2)}° (gebeugt ${stG.toFixed(2)}°, Draufsicht ${stD.toFixed(2)}°) · Tischrand ${tischRand.toFixed(1)}°`,
    blick16.every(Boolean) && stK >= 16 && tischRand >= 16);
  // Gegenprobe: Kasten 0,5 m hoch vor die Brüstung (Mittelgang) MUSS den 16°-Blick sperren
  const kisteB = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.3)); kisteB.position.set(0, 0.5, F[FM].ecken[0].z - 0.6); kisteB.updateMatrixWorld();
  ziele.push(kisteB); const gegen16 = !ersterGlas(kA, 0, 16 * GR); ziele.pop();
  zeile('Gegenprobe: 1 m hohe Kiste im Mittelgang vor der Brüstung', '16° gesperrt', gegen16 ? 'gesperrt' : 'NICHT erkannt', gegen16);
  // ---- Flache Pulte: Schirmreihe ≤ 1,15 m, Hülle (mit Aufsatz) ≤ 1,35 m ----
  const pText = [], pFehl = [];
  for (const s of STATIONEN) {
    const P = B.posten[s], g = (m) => { const p = m.geometry.parameters; return Math.max(...[[-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3(a * p.width / 2, b * p.height / 2, 0).applyMatrix4(m.matrixWorld).y)); };
    const reihe = Math.max(g(P.schirm), P.lage ? g(P.lage) : 0) + 0.03, oben = P.huelle.max.y;
    pText.push(`${s} ${reihe.toFixed(3)} / ${oben.toFixed(3)}`);
    if (reihe > 1.15 || oben > 1.35) pFehl.push(s);
  }
  zeile('C: Pult-Höhe — Schirmreihe (mit Rahmen) ≤ 1,15 m · Hülle mit Aufsatz ≤ 1,35 m', 'alle', pText.join(' · '), !pFehl.length);
  // ---- Licht: kein Punktlicht < 3 m an einer Glasfacette (Ruhe, Pendel 15° in 8 Richtungen, Sirenenlicht 1 Umlauf) ----
  const abQuad = (p, [a, b, c, d]) => { // Abstand Punkt → ebenes Viereck (konvex)
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize(), h = n.dot(p.clone().sub(a)), q = p.clone().addScaledVector(n, -h);
    const ecken4 = [a, b, c, d]; let innen = true;
    for (let i = 0; i < 4; i++) { const e0 = ecken4[i], e1 = ecken4[(i + 1) % 4]; if (new THREE.Vector3().subVectors(e1, e0).cross(new THREE.Vector3().subVectors(q, e0)).dot(n) < 0) innen = false; }
    if (innen) return Math.abs(h);
    let m = Infinity; for (let i = 0; i < 4; i++) { const l = new THREE.Line3(ecken4[i], ecken4[(i + 1) % 4]); m = Math.min(m, l.closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p)); }
    return m;
  };
  const glasAb = (p) => Math.min(...F.map((f) => abQuad(p, f.ecken)));
  const LS = B.leuchten; let tL = 50, minL = Infinity, wo = '';
  const miss = (was) => { for (const l of B.lichter) if (l.isPointLight) { const d = glasAb(l.position); if (d < minL) { minL = d; wo = was; } } };
  B.aktualisiere(tL, 0); miss('Ruhe');
  for (let j = 0; j < 8; j++) { const b = j * 45 * GR; for (let k = 0; k < 3; k++) LS.stelle(k, M.PENDEL.max * Math.cos(b), M.PENDEL.max * Math.sin(b)); B.aktualisiere(tL, 0); miss('Pendel ' + j * 45 + '°'); }
  for (let k = 0; k < 3; k++) LS.stelle(k, 0, 0);
  B.sirene(true); for (let i = 0; i < 120; i++) { tL += 1 / 60; B.aktualisiere(tL, 1 / 60); miss('Sirene'); }
  B.sirene(false); for (let i = 0; i < 60; i++) { tL += 1 / 60; B.aktualisiere(tL, 1 / 60); }
  zeile('C: Punktlichter ≥ 3 m von jeder Glasfacette (Ruhe, Pendel 15°, Sirenenlicht)', '≥ 3,0 m', `min ${minL.toFixed(2)} m (${wo})`, minL >= 3.0);
  // ---- Kein Hintergrund, kein Nebel ----
  zeile('C: Szene ohne background und Nebel (Innenraum über dem Außenbild)', 'null · null', `${B.szene.background} · ${B.szene.fog}`, B.szene.background == null && B.szene.fog == null);
  // ---- aussenLicht(staerke 0..2, sRGB-Hex): Halbkugel heller/wärmer, gedeckelt, Lichtanzahl fest, 0 = genau Ruhe ----
  const H0 = B.lichter[0]; const nLicht = B.lichter.length, typen = zaehle().lichter;
  B.aussenLicht(0); B.aktualisiere(tL, 0); const ruhe = { i: H0.intensity, r: H0.color.r, b: H0.color.b };
  const r1 = B.aussenLicht(1, 0xff8a3c); B.aktualisiere(tL, 0); const eins = { i: H0.intensity, r: H0.color.r, b: H0.color.b };
  const r2 = B.aussenLicht(5); B.aktualisiere(tL, 0); const zwei = { i: H0.intensity };
  B.aussenLicht(0); B.aktualisiere(tL, 0); const zurueck = { i: H0.intensity, r: H0.color.r, b: H0.color.b };
  const alOk = r1 === 1 && r2 === 2 && eins.i > ruhe.i && eins.r > eins.b && zwei.i > eins.i && zwei.i <= 30 && Math.abs(zurueck.i - ruhe.i) < 1e-9
    && Math.abs(zurueck.r - ruhe.r) < 1e-9 && B.lichter.length === nLicht && zaehle().lichter === typen;
  zeile('C: aussenLicht(1, 0xff8a3c) heller + wärmer · aussenLicht(5) → 2, ≤ 30 · aussenLicht(0) = Ruhe · Lichter gleich', 'alle',
    `Ruhe I ${ruhe.i.toFixed(2)} · 1: I ${eins.i.toFixed(2)} r/b ${eins.r.toFixed(2)}/${eins.b.toFixed(2)} · 2: I ${zwei.i.toFixed(2)} · zurück I ${zurueck.i.toFixed(2)} · ${typen}`, alOk);
}

// ---------------- Ausgabe ----------------
console.log('\nKoordinaten: ' + POSTEN.map((p) => `${p} stand ${f2(B.posten[p].stand)} blick ${f2(B.posten[p].blick)}`).join(' | ')
  + ` | uebersicht ${f2(B.uebersicht.position)} ${up.width}×${up.height.toFixed(3)} | lagetisch ${f2(L.mitte)} r ${L.radius} platte ${L.platte}`
  + ` | eingang ${f2(B.eingang.pos)} → ${f2(B.eingang.blick)} | ring ${f2(KR.mitte)} r ${KR.radius} ${grad(KR.winkelMin)}…${grad(KR.winkelMax)}\n`);
const w1 = Math.max(...zeilen.map((z) => z.groesse.length)), w2 = Math.max(...zeilen.map((z) => z.ziel.length));
console.log('Messgröße'.padEnd(w1) + ' | ' + 'Ziel'.padEnd(w2) + ' | Wert | ok');
for (const z of zeilen) console.log(z.groesse.padEnd(w1) + ' | ' + z.ziel.padEnd(w2) + ' | ' + z.wert + ' | ' + z.ok);
B.entsorge?.();
console.log(`\nbruecke.mjs: ${harte ? harte + ' FEHLER' : 'alles ok'} · ${((performance.now() - START) / 1000).toFixed(1)} s`);
process.exit(harte ? 1 : 0);

// ---------------- Vorschau (nur mit --vorschau): Grundriss + Blicke als PNG, ohne Browser ----------------
/** PNG (RGB, 8 bit) aus Float-Bild 0..1 schreiben. */
/** R47: Fingerabdruck einer Brücke (sha1, 16 Hex) — Szene (Typ, Name, Weltmatrix, Geometrie-Daten, Instanzen, Material-
 *  Zahlen + Karten-Bytes, Lichter) und die Schnittstelle (Posten, Tisch, Begehbar, Ring, Verdecker, Anker, Projektion,
 *  Außen-Schirm, Sirenen, Leuchten). WARUM eigene Serialisierung: toJSON() schreibt zufällige uuids. */
function fingerabdruck(R) {
  const h = createHash('sha1');
  const buf = (a) => h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  const ser = (v, t = 0) => {
    if (v === null || v === undefined || typeof v !== 'object') return typeof v === 'function' ? 'fn' : String(v);
    if (v.isVector3) return `v${v.x},${v.y},${v.z}`;
    if (v.isBox3) return `b${v.min.x},${v.min.y},${v.min.z},${v.max.x},${v.max.y},${v.max.z}`;
    if (v.isObject3D) return 'o:' + v.name;
    if (v.isMaterial || v.isTexture || v.isBufferGeometry) return v.type;
    if (t > 6) return '…';
    if (Array.isArray(v) || ArrayBuffer.isView(v)) return '[' + Array.from(v, (x) => ser(x, t + 1)).join() + ']';
    return '{' + Object.keys(v).map((k) => k + ':' + ser(v[k], t + 1)).join() + '}';
  };
  R.szene.updateMatrixWorld(true);
  R.szene.traverse((o) => {
    h.update(o.type + '|' + o.name + '|' + o.matrixWorld.elements.join(','));
    if (o.isLight) h.update([o.color.getHexString(), o.intensity, o.groundColor?.getHexString()].join());
    if (o.geometry) for (const [k, a] of Object.entries(o.geometry.attributes)) { h.update(k); buf(a.array); }
    if (o.geometry?.index) buf(o.geometry.index.array);
    if (o.isInstancedMesh) { buf(o.instanceMatrix.array); if (o.instanceColor) buf(o.instanceColor.array); }
    const m = o.material;
    if (m) { h.update(m.type + JSON.stringify({ c: m.color?.toArray(), e: m.emissive?.toArray(), r: m.roughness, me: m.metalness, ei: m.emissiveIntensity, t: m.transparent, o: m.opacity, s: m.side, b: m.blending, dw: m.depthWrite })); if (m.map?.image?.data) buf(m.map.image.data); }
  });
  h.update(ser({ posten: R.posten, lagetisch: R.lagetisch, begehbar: R.begehbar, eingang: R.eingang, ring: R.kapitaenRing, verdecker: R.verdecker, funken: R.funken, rauch: R.rauch, k: R.kleinteile, proj: R.projektion, aus: R.aussenSchirm, sir: R.sirenen, leu: R.leuchten, hell: R.schirmHell, dc: R.decke }));
  return h.digest('hex').slice(0, 16);
}

async function schreibePng(datei, b, h, rgb) {
  const { deflateSync } = await import('node:zlib'), fs = await import('node:fs');
  const roh = Buffer.alloc((b * 3 + 1) * h);
  for (let y = 0; y < h; y++) { roh[y * (b * 3 + 1)] = 0; for (let i = 0; i < b * 3; i++) roh[y * (b * 3 + 1) + 1 + i] = Math.max(0, Math.min(255, Math.round(rgb[y * b * 3 + i] * 255))); }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (buf) => { let c = -1; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const block = (typ, daten) => { const l = Buffer.alloc(4); l.writeUInt32BE(daten.length); const td = Buffer.concat([Buffer.from(typ), daten]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const kopf = Buffer.alloc(13); kopf.writeUInt32BE(b, 0); kopf.writeUInt32BE(h, 4); kopf[8] = 8; kopf[9] = 2;
  fs.writeFileSync(datei, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), block('IHDR', kopf), block('IDAT', deflateSync(roh)), block('IEND', Buffer.alloc(0))]));
}

/** Vorschau je Variante: Blick vom Eingang, vom gebeugten Kapitän, aus einer hohen Ecke + Grundriss (Schnitt 2,3 m).
 *  Licht wie im Spiel (feste Lichter, Lambert, ohne Schatten/Texturdetail) — zum Beurteilen der FORM, nicht der Optik. */
async function vorschau(MOD, ordner, zuf) {
  const bvh = await import('three-mesh-bvh'), fs = await import('node:fs'), path = await import('node:path');
  THREE.BufferGeometry.prototype.computeBoundsTree = bvh.computeBoundsTree;
  THREE.Mesh.prototype.raycast = bvh.acceleratedRaycast;
  fs.mkdirSync(ordner, { recursive: true });
  const lin = (u) => { const c = u / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const mittel = (tex) => { // Durchschnittsfarbe einer DataTexture (linear)
    const d = tex?.image?.data; if (!d) return [1, 1, 1];
    const s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 16) { s[0] += lin(d[i]); s[1] += lin(d[i + 1]); s[2] += lin(d[i + 2]); n++; }
    return s.map((v) => v / n);
  };
  for (const id of ['a', 'b']) {
    const R = MOD.erstelleBruecke({ zufall: zuf(27), variante: id });
    R.setzeAlarm('gruen'); for (let i = 0; i < 120; i++) R.aktualisiere(i / 60, 1 / 60);
    R.szene.updateMatrixWorld(true);
    const netze = [], farbe = new Map();
    R.szene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      o.geometry.computeBoundsTree(); netze.push(o);
      const m = o.material, c = m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1], t = mittel(m.map);
      const schirm = /^(schirm|lage|uebersicht)/.test(o.name);
      const em = m.emissive ? mittel(m.emissiveMap).map((v, i) => v * [m.emissive.r, m.emissive.g, m.emissive.b][i] * m.emissiveIntensity) : [0, 0, 0];
      farbe.set(o, { basis: c.map((v, i) => v * t[i]), unbeleuchtet: m.isMeshBasicMaterial, schirm, em });
    });
    const L = R.lichter, punkt = L.filter((l) => l.isPointLight), himmel = L.find((l) => l.isHemisphereLight);
    const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
    const nrm = new THREE.Vector3(), hp = new THREE.Vector3(), zl = new THREE.Vector3();
    /** Farbe am ersten Treffer (Lambert aus den festen Lichtern + Halbkugel, Schirme leuchten grün). */
    const schattiere = (treffer, richtung) => {
      const f = farbe.get(treffer.object);
      if (f.schirm) return [0.05, 0.42, 0.16];
      if (f.unbeleuchtet) return f.basis;
      nrm.copy(treffer.face.normal).transformDirection(treffer.object.matrixWorld);
      if (nrm.dot(richtung) > 0) nrm.negate();
      hp.copy(treffer.point);
      const k = 0.5 + 0.5 * nrm.y, hi = himmel.intensity;
      let r = (himmel.color.r * k + himmel.groundColor.r * (1 - k)) * hi, g = (himmel.color.g * k + himmel.groundColor.g * (1 - k)) * hi, b = (himmel.color.b * k + himmel.groundColor.b * (1 - k)) * hi;
      for (const l of punkt) {
        zl.copy(l.position).sub(hp); const d = zl.length(); zl.divideScalar(d);
        let w = l.intensity / (d * d) * Math.max(0, nrm.dot(zl));
        if (l.distance > 0) w *= Math.max(0, 1 - (d / l.distance) ** 4) ** 2;
        r += w * l.color.r; g += w * l.color.g; b += w * l.color.b;
      }
      return [f.basis[0] * r + f.em[0], f.basis[1] * g + f.em[1], f.basis[2] * b + f.em[2]];
    };
    const ton = (v) => Math.pow(Math.max(0, 1 - Math.exp(-v * 1.6)), 1 / 2.2);
    const blick = async (name, auge, ziel, B = 480, H = 270) => {
      const kam = new THREE.PerspectiveCamera(70, B / H, 0.05, 60); kam.position.copy(auge); kam.lookAt(ziel); kam.updateMatrixWorld(); kam.updateProjectionMatrix();
      const bild = new Float32Array(B * H * 3), v = new THREE.Vector2();
      ray.far = Infinity;
      for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
        v.set((x + 0.5) / B * 2 - 1, 1 - (y + 0.5) / H * 2); ray.setFromCamera(v, kam);
        const t = ray.intersectObjects(netze, false)[0], o = (y * B + x) * 3;
        const c = t ? schattiere(t, ray.ray.direction) : [0, 0, 0];
        bild[o] = ton(c[0]); bild[o + 1] = ton(c[1]); bild[o + 2] = ton(c[2]);
      }
      await schreibePng(path.join(ordner, `bruecke-${id}-${name}.png`), B, H, bild);
    };
    const T = R.lagetisch.mitte, kap = R.posten.kapitaen.stand;
    await blick('eingang', R.eingang.pos, R.eingang.blick);
    await blick('kapitaen', new THREE.Vector3(kap.x, 2.02, kap.z + R.kapitaenRing.vorbeugen.gebeugt), new THREE.Vector3(T.x, 2.2, T.z + 3));
    await blick('ecke', new THREE.Vector3(id === 'a' ? 4.4 : 3.7, id === 'a' ? 3.4 : 3.0, id === 'a' ? -3.9 : -3.7), new THREE.Vector3(T.x - 0.5, 0.9, T.z + 0.8));
    // Grundriss: Schnitt in 2,3 m Höhe, senkrecht von oben; Hindernisse rot, Stände blau, Kapitänsring gelb, Eingang weiß
    const PX = 40, S = 7, N = 2 * S * PX, bild = new Float32Array(N * N * 3), unten = new THREE.Vector3(0, -1, 0), start = new THREE.Vector3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = S - (i + 0.5) / PX, z = S - (j + 0.5) / PX; // Bug oben, Backbord (+X) links
      ray.set(start.set(x, 2.3, z), unten); ray.far = 3;
      const t = ray.intersectObjects(netze, false)[0], o = (j * N + i) * 3;
      const c = t ? schattiere(t, unten) : [0.02, 0.02, 0.03], h = t ? 0.55 + 0.45 * Math.min(1, t.point.y / 1.9) : 1;
      bild[o] = ton(c[0]) * h; bild[o + 1] = ton(c[1]) * h; bild[o + 2] = ton(c[2]) * h;
    }
    const setze = (x, z, f) => { const i = Math.round((S - x) * PX), j = Math.round((S - z) * PX); if (i >= 0 && j >= 0 && i < N && j < N) bild.set(f, (j * N + i) * 3); };
    for (const k of R.begehbar.hindernisse) for (let s = 0; s <= 1; s += 1 / 80) {
      setze(k.minX + (k.maxX - k.minX) * s, k.minZ, [0.9, 0.15, 0.1]); setze(k.minX + (k.maxX - k.minX) * s, k.maxZ, [0.9, 0.15, 0.1]);
      setze(k.minX, k.minZ + (k.maxZ - k.minZ) * s, [0.9, 0.15, 0.1]); setze(k.maxX, k.minZ + (k.maxZ - k.minZ) * s, [0.9, 0.15, 0.1]);
    }
    const KR = R.kapitaenRing, pp = new THREE.Vector3();
    for (let w = KR.winkelMin; w <= KR.winkelMax; w += 0.01) { KR.punkt(w, pp); setze(pp.x, pp.z, [1, 0.85, 0.1]); }
    for (const p of Object.values(R.posten)) for (let a = 0; a < 6.3; a += 0.3) for (const r of [0.05, 0.1]) setze(p.stand.x + r * Math.cos(a), p.stand.z + r * Math.sin(a), [0.2, 0.5, 1]);
    for (let a = 0; a < 6.3; a += 0.3) setze(R.eingang.pos.x + 0.1 * Math.cos(a), R.eingang.pos.z + 0.1 * Math.sin(a), [1, 1, 1]);
    await schreibePng(path.join(ordner, `bruecke-${id}-grundriss.png`), N, N, bild);
    console.log(`Vorschau ${id}: ${netze.length} Netze → ${path.join(ordner, 'bruecke-' + id + '-{eingang,kapitaen,ecke,grundriss}.png')}`);
    R.entsorge();
  }
}
