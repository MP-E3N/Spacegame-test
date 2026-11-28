// ZWECK: Prüfungen ohne Browser für den Brückenraum (Runde 24, `node tests/bruecke.mjs`) gegen die Schnittstelle
//        (Protokoll R24, Abschnitt D):
//   1) Form der Rückgabe (posten × { stand, blick, schirm }, uebersicht, lagetisch, begehbar, eingang, Funktionen).
//   2) Leistung: Draw-Calls ≤ 70 (ohne Schatten: die Lichter werfen keine), Dreiecke, Bauzeit.
//   3) Licht fest: Anzahl/Typen gleich nach allen Alarmstufen + 10 s aktualisiere; HDR ≤ 30; keine neuen Objekte.
//   4) Alarm: Bänder grün/gelb/rot, Rot pulsiert, Grün ruhig; unbekannte Stufe wird abgelehnt.
//   5) Begehbar: jeder stand und der eingang im Grenzkasten und ≥ 0,3 m von jedem Hindernis; alle Posten und ein
//      Ring um den Tisch vom Eingang aus erreichbar (Rasterflutung, Körperradius 0,3 m).
//   6) Schirme: Bildseite zum Bediener, Bild-Oberseite (v = 1) oben, Sichtlinie Auge → Schirm frei (Strahltest gegen
//      alle Netze); Übersichtsschirm vom Kapitänsplatz sichtbar.
//   Jede Gegenprobe füttert die Prüfung mit absichtlich falschen Daten und MUSS anschlagen.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import * as THREE from 'three';

const START = performance.now();
let M;
try { M = await import('../src/grafik/bruecke/raum.js'); }
catch (e) { console.error('tests/bruecke.mjs — src/grafik/bruecke/raum.js lädt nicht: ' + String(e.message).split('\n')[0]); process.exit(1); }

const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const f2 = (v) => v.toArray().map((x) => x.toFixed(2)).join(' ');

const t0 = performance.now();
const B = M.erstelleBruecke({});
const bauMs = performance.now() - t0;

// ---------------- 1) Form ----------------
const POSTEN = ['navigator', 'waffen', 'technik', 'kapitaen'];
const formFehler = [];
for (const k of ['szene', 'posten', 'uebersicht', 'lagetisch', 'begehbar', 'eingang', 'setzeAlarm', 'aktualisiere']) if (!(k in B)) formFehler.push(k + ' fehlt');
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
if (!L?.mitte?.isVector3 || !(L.radius > 0) || !(L.hoehe > 0)) formFehler.push('lagetisch unvollständig');
if (!B.eingang?.pos?.isVector3 || !B.eingang?.blick?.isVector3) formFehler.push('eingang unvollständig');
const G = B.begehbar?.grenze, H = B.begehbar?.hindernisse ?? [];
if (!G || !Array.isArray(H) || !H.length) formFehler.push('begehbar unvollständig');
zeile('Rückgabe nach Protokoll D', 'vollständig', formFehler.length ? formFehler.join('; ') : 'ok', !formFehler.length);
const schirmMats = new Set([...POSTEN.map((p) => B.posten[p].schirm.material), B.uebersicht.material]);
zeile('Jeder Schirm eigenes Material (map einzeln setzbar)', '5', schirmMats.size, schirmMats.size === 5);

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
zeile('Draw-Calls (ohne Holo, keine Schatten)', '≤ 70', z0.dc, z0.dc <= 70);
zeile('Dreiecke (Instanzen mitgezählt)', '≤ 60 000', z0.dreiecke, z0.dreiecke <= 60000, false);
zeile('Bauzeit erstelleBruecke (node, ohne Umgebung)', '< 1500 ms', bauMs.toFixed(0) + ' ms', bauMs < 1500, false);
zeile('Lichter', '1 Halbkugel + 3..5 Punkt/Spot, ohne Schatten', z0.lichter,
  /^HemisphereLight,(PointLight,){2,4}PointLight$/.test(z0.lichter) && !z0.lichter.includes('Schatten'));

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
const aktualisiereStrecke = (s) => { for (let i = 0; i < s * 60; i++) { tZeit += 1 / 60; B.aktualisiere(tZeit, 1 / 60); } };
const tA = performance.now(); let aufrufe = 0;
for (const st of M.ALARMSTUFEN) {
  const ok = B.setzeAlarm(st);
  aktualisiereStrecke(3); aufrufe += 180;
  farbe[st] = band.color.clone();
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 120; i++) { tZeit += 1 / 60; B.aktualisiere(tZeit, 1 / 60); aufrufe++; const v = Math.max(band.color.r, band.color.g, band.color.b); lo = Math.min(lo, v); hi = Math.max(hi, v); }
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
zeile('HDR-Deckel (Lichter, Basis-Farben, Leuchtkarten)', '≤ 30', hdrFehler.length ? hdrFehler.join('; ') : 'ok', !hdrFehler.length);
const z1 = zaehle();
zeile('Nach Alarmwechseln + 10 s aktualisiere: Objekte/Lichter gleich', z0.objekte + ' / ' + z0.lichter.split(',').length, z1.objekte + ' / ' + z1.lichter.split(',').length,
  z1.objekte === z0.objekte && z1.lichter === z0.lichter && z1.dc === z0.dc);
zeile('Rechenzeit aktualisiere', '< 0,05 ms', msJe.toFixed(4) + ' ms', msJe < 0.05, false);

// ---------------- 5) Begehbar ----------------
const RADIUS = 0.3;
const abstandKasten = (x, z, k) => Math.hypot(Math.max(k.minX - x, 0, x - k.maxX), Math.max(k.minZ - z, 0, z - k.maxZ));
const freiheit = (x, z, hind = H) => {
  let d = Math.min(x - G.minX, G.maxX - x, z - G.minZ, G.maxZ - z);
  for (const k of hind) d = Math.min(d, abstandKasten(x, z, k));
  return d;
};
const punkte = { ...Object.fromEntries(POSTEN.map((p) => [p, B.posten[p].stand])), eingang: B.eingang.pos };
const standText = Object.entries(punkte).map(([k, v]) => `${k} ${freiheit(v.x, v.z).toFixed(2)}`).join(' · ');
zeile('Abstand stand/eingang → Wand/Hindernis', '≥ 0,30 m', standText, Object.values(punkte).every((v) => freiheit(v.x, v.z) >= RADIUS));
const s0 = B.posten.waffen.stand;
zeile('Gegenprobe: Kiste auf dem Waffen-stand', '< 0,30 m', freiheit(s0.x, s0.z, [...H, { minX: s0.x - 0.1, maxX: s0.x + 0.1, minZ: s0.z - 0.1, maxZ: s0.z + 0.1 }]).toFixed(2),
  freiheit(s0.x, s0.z, [...H, { minX: s0.x - 0.1, maxX: s0.x + 0.1, minZ: s0.z - 0.1, maxZ: s0.z + 0.1 }]) < RADIUS);
// Rasterflutung 5 cm
const flute = (hind) => {
  const Z = 0.05, nx = Math.round((G.maxX - G.minX) / Z) + 1, nz = Math.round((G.maxZ - G.minZ) / Z) + 1;
  const frei = new Uint8Array(nx * nz), weg = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) frei[j * nx + i] = freiheit(G.minX + i * Z, G.minZ + j * Z, hind) >= RADIUS ? 1 : 0;
  const zelle = (v) => Math.round((v.z - G.minZ) / Z) * nx + Math.round((v.x - G.minX) / Z);
  const st = [zelle(B.eingang.pos)]; if (frei[st[0]]) weg[st[0]] = 1; else st.length = 0;
  while (st.length) {
    const c = st.pop(), i = c % nx, j = (c / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a; if (frei[n] && !weg[n]) { weg[n] = 1; st.push(n); }
    }
  }
  return (v) => weg[zelle(v)] === 1;
};
const erreichbar = flute(H);
const ring = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(Math.sin(i * Math.PI / 6) * 2.3, 0, Math.cos(i * Math.PI / 6) * 2.3));
const nichtErreicht = [...Object.entries(punkte).filter(([, v]) => !erreichbar(v)).map(([k]) => k), ...ring.filter((v) => !erreichbar(v)).map((v) => 'Ring ' + f2(v))];
zeile('Vom Eingang erreichbar: alle stand + Ring r 2,3 m um den Tisch (Körper r 0,3)', 'alle', nichtErreicht.length ? nichtErreicht.join(', ') : 'alle', !nichtErreicht.length);
const sperre = flute([...H, { minX: G.minX, maxX: G.maxX, minZ: -4.6, maxZ: -4.4 }]);
zeile('Gegenprobe: Querwand hinter dem Eingang', 'Navigator unerreichbar', sperre(B.posten.navigator.stand) ? 'erreichbar' : 'unerreichbar', !sperre(B.posten.navigator.stand));
const tischAbstand = B.posten.kapitaen.stand.distanceTo(new THREE.Vector3(L.mitte.x, B.posten.kapitaen.stand.y, L.mitte.z)) - L.radius;
zeile('Kapitän: Abstand Auge → Plattenrand (waagrecht)', '0,4 … 1,0 m', tischAbstand.toFixed(2) + ' m', tischAbstand >= 0.4 && tischAbstand <= 1.0);
zeile('Lagetisch: radius / hoehe / mitte über Platte', '1,5–1,8 / ≈0,6 / 0,3–0,4 m', `${L.radius} / ${L.hoehe} / ${(L.mitte.y - (L.platte ?? 0.965)).toFixed(2)}`,
  L.radius >= 1.5 && L.radius <= 1.8 && Math.abs(L.hoehe - 0.6) < 0.15 && L.mitte.y - (L.platte ?? 0.965) > 0.3 && L.mitte.y - (L.platte ?? 0.965) < 0.4);

// ---------------- 6) Schirme ----------------
B.szene.updateMatrixWorld(true);
const ziele = [];
B.szene.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.geometry.computeBoundingSphere(); ziele.push(o); } });
const ray = new THREE.Raycaster();
const sicht = (auge, schirm) => {
  const ziel = new THREE.Vector3(); schirm.getWorldPosition(ziel);
  const r = ziel.clone().sub(auge), d = r.length();
  ray.set(auge, r.normalize()); ray.near = 0; ray.far = d + 0.05;
  const t = ray.intersectObjects(ziele, false)[0];
  return t ? (t.object === schirm ? 'frei' : t.object.name + ' @' + t.distance.toFixed(2) + '/' + d.toFixed(2)) : 'kein Treffer';
};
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
  // „oben“: höher ODER (bei flach liegenden Schirmen) weiter vom Bediener weg
  const hoch = oben.y - unten.y, weg = Math.hypot(oben.x - auge.x, oben.z - auge.z) - Math.hypot(unten.x - auge.x, unten.z - auge.z);
  return { zumBediener: n.dot(zumAuge), obenOk: hoch > 0.02 && (hoch > 0.1 || weg > 0) };
};
const schirmFehler = [], schirmText = [];
for (const p of [...POSTEN, 'uebersicht']) {
  const s = p === 'uebersicht' ? B.uebersicht : B.posten[p].schirm, auge = p === 'uebersicht' ? B.posten.kapitaen.stand : B.posten[p].stand;
  const l = lageText(s, auge), v = sicht(auge, s);
  schirmText.push(`${p} ${l.zumBediener.toFixed(2)}${l.obenOk ? '' : ' KOPF'} ${v}`);
  if (l.zumBediener < 0.7 || !l.obenOk || v !== 'frei') schirmFehler.push(p);
}
zeile('Schirme: Normale·Blick ≥ 0,7, Bild oben = oben, Sichtlinie frei', 'alle', schirmText.join(' · '), !schirmFehler.length);
const blickFehler = POSTEN.filter((p) => { const d = B.posten[p].blick.distanceTo(B.posten[p].stand); return !(d > 0.4 && d < 3.5); });
zeile('blick 0,4–3,5 m vor stand', 'alle', blickFehler.length ? blickFehler.join(', ') : 'alle', !blickFehler.length);
// Gegenprobe Sichtlinie: Kiste zwischen Kapitän und Übersicht
const kiste = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2)); kiste.name = 'Gegenprobe'; kiste.position.set(0, 2.2, 0.5); kiste.updateMatrixWorld();
ziele.push(kiste);
const vg = sicht(B.posten.kapitaen.stand, B.uebersicht);
ziele.pop();
zeile('Gegenprobe: Kiste vor dem Übersichtsschirm', 'verdeckt', vg, vg !== 'frei');

// ---------------- Ausgabe ----------------
console.log('\nKoordinaten: ' + POSTEN.map((p) => `${p} stand ${f2(B.posten[p].stand)} blick ${f2(B.posten[p].blick)}`).join(' | ')
  + ` | uebersicht ${f2(B.uebersicht.position)} | lagetisch ${f2(L.mitte)} r ${L.radius} | eingang ${f2(B.eingang.pos)} → ${f2(B.eingang.blick)}\n`);
const w1 = Math.max(...zeilen.map((z) => z.groesse.length)), w2 = Math.max(...zeilen.map((z) => z.ziel.length));
console.log('Messgröße'.padEnd(w1) + ' | ' + 'Ziel'.padEnd(w2) + ' | Wert | ok');
for (const z of zeilen) console.log(z.groesse.padEnd(w1) + ' | ' + z.ziel.padEnd(w2) + ' | ' + z.wert + ' | ' + z.ok);
B.entsorge?.();
console.log(`\nbruecke.mjs: ${harte ? harte + ' FEHLER' : 'alles ok'} · ${((performance.now() - START) / 1000).toFixed(1)} s`);
process.exit(harte ? 1 : 0);
