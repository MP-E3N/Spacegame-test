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
const grad = (r) => (r * 180 / Math.PI).toFixed(0) + '°';

const t0 = performance.now();
const B = M.erstelleBruecke({});
const bauMs = performance.now() - t0;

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
if (!KR?.mitte?.isVector3 || !(KR.radius > 0) || !(KR.winkelMax > KR.winkelMin)) formFehler.push('kapitaenRing unvollständig');
if (typeof B.stoerung !== 'function') formFehler.push('stoerung keine Funktion');
zeile('Rückgabe nach Protokoll D/D\'', 'vollständig', formFehler.length ? formFehler.join('; ') : 'ok', !formFehler.length);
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
zeile('Draw-Calls (ohne Holo, keine Schatten)', '≤ 40', z0.dc, z0.dc <= 40);
zeile('Dreiecke (Instanzen mitgezählt)', '≤ 60 000', z0.dreiecke, z0.dreiecke <= 60000, false);
zeile('Bauzeit erstelleBruecke (node, ohne Umgebung)', '< 1500 ms', bauMs.toFixed(0) + ' ms', bauMs < 1500, false);
zeile('Lichter', '1 Halbkugel + 4 Punkt, ohne Schatten', z0.lichter,
  z0.lichter === 'HemisphereLight,PointLight,PointLight,PointLight,PointLight');
let instanzen = 0; B.szene.traverse((o) => { if (o.isInstancedMesh) instanzen += o.count; });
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
const raumLicht = B.lichter.filter((l) => l.isPointLight)[1];
const messe = (s) => { let lo = Infinity, hi = -Infinity, bandLo = Infinity; for (let i = 0; i < s * 60; i++) { schritt(); lo = Math.min(lo, raumLicht.intensity); hi = Math.max(hi, raumLicht.intensity); bandLo = Math.min(bandLo, band.color.g); } return { lo, hi, bandLo }; };
const ruhe = messe(0.5);
B.stoerung(0); const nullStoss = messe(0.5);
B.stoerung(1); const stoss = messe(0.5);
schritt(240); const danach = messe(0.5);
for (let i = 0; i < 8; i++) B.stoerung(1);
const gedeckelt = B.alarm.stoer;
pruefeHdr('Störung');
zeile('Störung: Licht bricht ein (0,5 s nach stoerung(1))', 'min < 50 % · Band min < 50 %', `${(stoss.lo / ruhe.hi * 100).toFixed(0)} % · Band ${(stoss.bandLo / ruhe.bandLo * 100).toFixed(0)} %`,
  stoss.lo < ruhe.hi * 0.5 && stoss.bandLo < ruhe.bandLo * 0.5);
zeile('Störung: erholt nach 4 s · ohne Stoß ruhig', '±2 % · ±0,5 %', `${(danach.lo / ruhe.hi * 100).toFixed(1)} % · ${(nullStoss.lo / ruhe.hi * 100).toFixed(1)} %`,
  danach.lo >= ruhe.hi * 0.98 && nullStoss.lo >= ruhe.hi * 0.995);
zeile('Störung: 8 Stöße addieren gedeckelt', '≤ 1', gedeckelt.toFixed(2), gedeckelt <= 1 && gedeckelt > 0.9);
schritt(300);
zeile('HDR-Deckel (Lichter, Basis-Farben, Leuchtkarten)', '≤ 30', hdrFehler.length ? hdrFehler.join('; ') : 'ok', !hdrFehler.length);
const z1 = zaehle();
zeile('Nach Alarm + Störung + 20 s aktualisiere: Objekte/Lichter/DC gleich', z0.objekte + ' / ' + z0.lichter.split(',').length + ' / ' + z0.dc,
  z1.objekte + ' / ' + z1.lichter.split(',').length + ' / ' + z1.dc, z1.objekte === z0.objekte && z1.lichter === z0.lichter && z1.dc === z0.dc);

// ---------------- 6) Begehbar ----------------
const RADIUS = 0.3;
const abstandKasten = (x, z, k) => Math.hypot(Math.max(k.minX - x, 0, x - k.maxX), Math.max(k.minZ - z, 0, z - k.maxZ));
const freiheit = (x, z, hind = H) => {
  let d = Math.min(x - G.minX, G.maxX - x, z - G.minZ, G.maxZ - z);
  for (const k of hind) d = Math.min(d, abstandKasten(x, z, k));
  return d;
};
const stande = Object.fromEntries(POSTEN.map((p) => [p, B.posten[p].stand]));
const standText = Object.entries(stande).map(([k, v]) => `${k} ${freiheit(v.x, v.z).toFixed(2)}`).join(' · ') + ` · eingang ${freiheit(B.eingang.pos.x, B.eingang.pos.z).toFixed(2)}`;
zeile('Abstand stand → Wand/Hindernis (eingang ≥ 0,3)', '≥ 0,40 m', standText,
  Object.values(stande).every((v) => freiheit(v.x, v.z) >= 0.4) && freiheit(B.eingang.pos.x, B.eingang.pos.z) >= RADIUS);
const s0 = B.posten.waffen.stand, kisteW = { minX: s0.x - 0.1, maxX: s0.x + 0.1, minZ: s0.z - 0.1, maxZ: s0.z + 0.1 };
zeile('Gegenprobe: Kiste auf dem Waffen-stand', '< 0,40 m', freiheit(s0.x, s0.z, [...H, kisteW]).toFixed(2), freiheit(s0.x, s0.z, [...H, kisteW]) < 0.4);

// Dijkstra auf 5-cm-Raster (8 Nachbarn, √2 diagonal) → Weglänge in m von beliebigen Startpunkten
const Z = 0.05, NX = Math.round((G.maxX - G.minX) / Z) + 1, NZ = Math.round((G.maxZ - G.minZ) / Z) + 1;
const zelle = (v) => Math.round((v.z - G.minZ) / Z) * NX + Math.round((v.x - G.minX) / Z);
const freiRaster = (hind) => { const f = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) f[j * NX + i] = freiheit(G.minX + i * Z, G.minZ + j * Z, hind) >= RADIUS ? 1 : 0; return f; };
const wege = (frei, starts) => {
  const d = new Float64Array(NX * NZ).fill(Infinity), heap = []; // Float64: Float32 rundete ab → w > d[c] verwarf Knoten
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
      const nw = w + k * Z; if (nw < d[n]) { d[n] = nw; push(n, nw); }
    }
  }
  return (v) => d[zelle(v)];
};
const FREI = freiRaster(H);
const vomEingang = wege(FREI, [B.eingang.pos]);
const ringPunkte = [];
for (let w = KR.winkelMin; w <= KR.winkelMax + 1e-9; w += 5 * Math.PI / 180) ringPunkte.push({ w, p: KR.punkt ? KR.punkt(w) : new THREE.Vector3(KR.mitte.x - Math.sin(w) * KR.radius, 0, KR.mitte.z - Math.cos(w) * KR.radius) });
const ringFrei = ringPunkte.filter(({ p }) => freiheit(p.x, p.z) < RADIUS).map(({ w }) => grad(w));
const nichtErreicht = [...Object.entries(stande).filter(([, v]) => !isFinite(vomEingang(v))).map(([k]) => k),
  ...ringPunkte.filter(({ p }) => !isFinite(vomEingang(p))).map(({ w }) => 'Ring ' + grad(w))];
zeile('Vom Eingang erreichbar: alle stand + ganzer Kapitänsring (Körper r 0,3)', 'alle', nichtErreicht.length ? nichtErreicht.join(', ') : 'alle', !nichtErreicht.length);
const sperre = wege(freiRaster([...H, { minX: G.minX, maxX: G.maxX, minZ: B.eingang.pos.z + 0.5, maxZ: B.eingang.pos.z + 0.7 }]), [B.eingang.pos]);
zeile('Gegenprobe: Querwand hinter dem Eingang', 'Navigator unerreichbar', isFinite(sperre(B.posten.navigator.stand)) ? 'erreichbar' : 'unerreichbar', !isFinite(sperre(B.posten.navigator.stand)));
zeile('Kapitänsring frei (alle 5°, Körper r 0,3)', `${grad(KR.winkelMin)} … ${grad(KR.winkelMax)}, r ${KR.radius}`, ringFrei.length ? 'blockiert bei ' + ringFrei.join(', ') : `${ringPunkte.length} Punkte frei`,
  !ringFrei.length && KR.winkelMax >= 100 * Math.PI / 180 && KR.winkelMin <= -100 * Math.PI / 180);
const ringKiste = KR.punkt ? KR.punkt(Math.PI / 2) : null;
zeile('Gegenprobe: Kiste auf dem Ring bei +90°', 'blockiert', ringKiste && freiheit(ringKiste.x, ringKiste.z, [...H, { minX: ringKiste.x - 0.1, maxX: ringKiste.x + 0.1, minZ: ringKiste.z - 0.1, maxZ: ringKiste.z + 0.1 }]) < RADIUS ? 'blockiert' : 'frei',
  !!ringKiste && freiheit(ringKiste.x, ringKiste.z, [...H, { minX: ringKiste.x - 0.1, maxX: ringKiste.x + 0.1, minZ: ringKiste.z - 0.1, maxZ: ringKiste.z + 0.1 }]) < RADIUS);
// Wege
const vomRing = wege(FREI, ringPunkte.map(({ p }) => p));
const vomKap = wege(FREI, [stande.kapitaen]);
const STATIONEN = ['navigator', 'waffen', 'technik'];
zeile('Weg Kapitänsring (A/D) → Station', '≤ 1,0 m', STATIONEN.map((s) => `${s} ${vomRing(stande[s]).toFixed(2)}`).join(' · '), STATIONEN.every((s) => vomRing(stande[s]) <= 1.0));
zeile('Weg Kapitänsplatz (fest, Heck) → Station', '≤ 3,5 m (Navigator geometrisch ≥ 6 m)', STATIONEN.map((s) => `${s} ${vomKap(stande[s]).toFixed(2)}`).join(' · '),
  STATIONEN.every((s) => vomKap(stande[s]) <= 3.5), false);
const luft = STATIONEN.map((s) => stande[s].distanceTo(stande.kapitaen)).map((d) => d.toFixed(2)).join(' / ');
zeile('Luftlinie Kapitänsplatz → Station (R24: 6,5 m Wandpulte)', 'Info', luft + ' m', true);
const tischAbstand = Math.hypot(stande.kapitaen.x - L.mitte.x, stande.kapitaen.z - L.mitte.z) - L.radius;
zeile('Kapitän: Abstand Auge → Plattenrand (waagrecht)', '0,4 … 1,0 m', tischAbstand.toFixed(2) + ' m', tischAbstand >= 0.4 && tischAbstand <= 1.0);
zeile('Lagetisch: radius / hoehe / mitte über Platte', '1,5–1,8 / ≈0,6 / 0,3–0,4 m', `${L.radius} / ${L.hoehe} / ${(L.mitte.y - L.platte).toFixed(2)}`,
  L.radius >= 1.5 && L.radius <= 1.8 && Math.abs(L.hoehe - 0.6) < 0.15 && L.mitte.y - L.platte > 0.3 && L.mitte.y - L.platte < 0.4);
// Pultabstand zur Tischkante (Hufeisen): nächster Hindernispunkt der Station vom Tischmittelpunkt − Tischrand 1,83
const tischM = new THREE.Vector3(L.mitte.x, 0, L.mitte.z);
const pultAbstand = STATIONEN.map((s) => {
  const st = stande[s], rStand = Math.hypot(st.x - tischM.x, st.z - tischM.z);
  return rStand + 0.6 - 1.83;
});
zeile('Pultfront → Tischkante (Hufeisen)', '1,2 … 1,8 m', pultAbstand.map((d) => d.toFixed(2)).join(' / '), pultAbstand.every((d) => d >= 1.2 && d <= 1.8));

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
// Augpunkte des Kapitäns wie die Projektleitung (bruecke.js): gebeugt 2,02 m, 0,45 m vor stand Richtung Tisch;
// Draufsicht 3,15 m, 1,5 m vor stand
const zumTisch = new THREE.Vector3(tischM.x - stande.kapitaen.x, 0, tischM.z - stande.kapitaen.z).normalize();
const auge = {
  gebeugt: stande.kapitaen.clone().addScaledVector(zumTisch, 0.45).setY(2.02),
  draufsicht: stande.kapitaen.clone().addScaledVector(zumTisch, 1.5).setY(3.15),
  eingang: B.eingang.pos.clone(),
};
const schirmFehler = [], schirmText = [];
for (const p of POSTEN) {
  const s = B.posten[p].schirm, a = B.posten[p].stand;
  const l = lageText(s, a), v = sicht(a, s);
  schirmText.push(`${p} ${l.zumBediener.toFixed(2)}${l.obenOk ? '' : ' KOPF'} ${v}`);
  if (l.zumBediener < 0.7 || !l.obenOk || v !== 'frei') schirmFehler.push(p);
}
zeile('Pultschirme: Normale·Blick ≥ 0,7, Bild oben = oben, Sichtlinie frei', 'alle', schirmText.join(' · '), !schirmFehler.length);
const hauptGr = STATIONEN.map((s) => { const g = B.posten[s].schirm.geometry.parameters; return `${g.width.toFixed(2)}×${g.height.toFixed(2)}`; });
zeile('Hauptschirm je Station (R24: 0,90×0,50)', '≥ 0,8 × 0,5 m', hauptGr.join(' / '), STATIONEN.every((s) => { const g = B.posten[s].schirm.geometry.parameters; return g.width >= 0.8 && g.height >= 0.5; }));
const blickFehler = POSTEN.filter((p) => { const d = B.posten[p].blick.distanceTo(B.posten[p].stand); return !(d > 0.4 && d < 3.5); });
zeile('blick 0,4–3,5 m vor stand', 'alle', blickFehler.length ? blickFehler.join(', ') : 'alle', !blickFehler.length);

// Übersicht: Größe, Unterkante, Ecken
const U = B.uebersicht, up = U.geometry.parameters;
const ecke = (fx, fy) => new THREE.Vector3(fx * up.width / 2 * 0.97, fy * up.height / 2 * 0.97, 0).applyMatrix4(U.matrixWorld);
const uPunkte = { mitte: ecke(0, 0), lo: ecke(-1, 1), ro: ecke(1, 1), lu: ecke(-1, -1), ru: ecke(1, -1) };
const unterkante = Math.min(uPunkte.lu.y, uPunkte.ru.y);
zeile('Übersicht: Größe · Unterkante', '≥ 4,5 × 2,5 m · ≥ 1,95 m', `${up.width.toFixed(2)} × ${up.height.toFixed(3)} · ${unterkante.toFixed(2)} m`,
  up.width >= 4.5 && up.height >= 2.5 && Math.abs(up.width / up.height - 16 / 9) < 0.01 && unterkante >= 1.95);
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
zeile('Übersicht: Bildbreite vom Kapitän (gebeugt)', '> 31° (R24)', grad(breiteWinkel), breiteWinkel > 31 * Math.PI / 180);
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
  return sichtAuf(p.clone().addScaledVector(r, 0.45).setY(2.02), new THREE.Vector3(tischM.x, L.platte + 0.16, tischM.z)) !== 'frei';
}).map(({ w }) => grad(w));
zeile('Kapitänsring: Blick (gebeugt) auf die Holo-Mitte frei', 'alle', ringBlick.length ? 'verdeckt bei ' + ringBlick.join(', ') : `${ringPunkte.length}/${ringPunkte.length}`, !ringBlick.length);
// Gegenprobe Sichtlinie: Kiste zwischen Kapitän und Übersicht
const kiste = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2)); kiste.name = 'Gegenprobe';
kiste.position.copy(auge.gebeugt).lerp(uPunkte.mitte, 0.5); kiste.updateMatrixWorld();
ziele.push(kiste);
const vg = sichtAuf(auge.gebeugt, uPunkte.mitte, U);
ziele.pop();
zeile('Gegenprobe: Kiste vor dem Übersichtsschirm', 'verdeckt', vg, vg !== 'frei');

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
const schwebt = aufFlaeche({ pos: new THREE.Vector3(0, 2.5, 0.55), normal: new THREE.Vector3(0, -1, 0) });
zeile('Gegenprobe: Anker frei im Raum (über dem Tisch)', 'nicht auf Fläche', isFinite(schwebt) ? schwebt.toFixed(2) : 'kein Treffer', !(schwebt <= 0.03));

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
