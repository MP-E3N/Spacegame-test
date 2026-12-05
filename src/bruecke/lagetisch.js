// ZWECK: Lagetisch des Kapitäns in der Brücke (R24, Nutzer: „das macht der Captain an seinem Lagetisch per Wegpunkte —
//        das Navigationssystem von BSG Deadlock übernehmen, nur fortlaufend“). Holo-Anzeige über der runden Tischplatte:
//        Raster-Ebene in Schiffshöhe mit Entfernungsringen, eigenes Schiff in der Mitte, Kontakte mit Höhenstielen zur
//        Ebene, Kapitäns-Route (Wegpunkte mit Stiel + Ausrichtungspfeil) und die laufend nachgerechnete Bahn
//        (grün fliegbar · gelb gedrosselt · rot nicht erreicht). Geste zum Setzen (Protokoll R24):
//          Maus bewegen = Geist auf der Ebene · linke Taste drücken = Ort fest, ziehen = Endausrichtung, loslassen =
//          gesetzt (Klick = neue Route, Strg + Klick = anhängen) · Rechtsklick auf einen Wegpunkt = löschen · Entf =
//          letzten löschen · + / − = Maßstab. R25 (Nutzer): Navigation „erst nur 2D“ — Wegpunkte liegen auf Schiffshöhe
//          (keine Höhengeste mehr); Klick auf einen Kontakt = Ziel-Priorität für die Waffen; Kontakte und Wegpunkte
//          tragen scharfe Schilder (Kennung, Typ, Leben %, Abstand).
//        R28 (Nutzer: „der Kapitänstisch soll sich auch mit dem Schiff drehen und Gradzahlen haben; die Entfernung will ich
//          einstellen — die max. Entfernung ist nicht weit genug, bitte Regler“): KURS OBEN (Bug zeigt zur Bugseite des Tisches,
//          die Welt dreht) ↔ NORD OBEN (Taste K / Knopf), Gradring 000–355° am Tischrand (dreht mit der Welt), Bereich stufenlos
//          0,5–30 km per Regler (Tafel „LAGETISCH“ rechts unten) oder + / −, Ringe in runden Abständen.
//        R31 (Nutzer: „per Taste R kann ich immer noch keinen Kurs auf dem Lagetisch zeichnen — finde eine andere Alternative“):
//          KURS ZEICHNEN ohne Modus — linke Taste auf leerem Tisch halten und ziehen: die Linie leuchtet mit, beim Loslassen wird
//          sie in bis zu ROUTE_MAX gleich weit verteilte Wegpunkte umgerechnet (neue Route, letzte Richtung = Endausrichtung).
//          Kurzer Klick ohne Ziehen tut außerhalb des Navigationsmodus weiter nichts. Knopf „ROUTE PLANEN (R)“ in der Tafel.
// LIEFERT: erstelleLagetisch({ szene, tisch, gefecht, zentrale, sende, leinwand, kamera, meldung? }) →
//          { gruppe, aktualisiere(dt), setzeEingabe(an), setzeSchilder(an), beiTaste(e), massstabSchritt(d), get massstab,
//            get geist, setzeTest(...), waehleKontakt(id) }
//          tisch = raum.lagetisch { mitte (Vector3, Raum), radius (m), hoehe (m) }
// REGEL: gruppe ist WELTPARALLEL (lokal = Welt-Versatz × s); NORD OBEN: gruppe ungedreht (Welt +Z = Bugseite des Tisches),
//        KURS OBEN: gruppe.rotation.y = −Kurswinkel. Umrechnung Bild ↔ Holo NUR über gruppe.localToWorld/worldToLocal. Mitte = eigenes Schiff, Ebene =
//        Höhe des Schiffs (Entscheidung E3). Liest Sim-Zustand nur; jede Änderung geht als Befehl über sende().
//        Leistung: feste Puffer, keine neuen Objekte je Bild; Vorhersage ≤ 2 Hz (Route) bzw. ≤ 5 Hz (Geist).
import * as THREE from 'three';
import { ROUTE_MAX } from '../netz/stationsbefehle.js';
import { erstelleVorhersage } from '../sim/route.js';

const RINGE_MAX = 6;
const BEREICH = { min: 500, max: 30000, start: 3500 }; // m Tischradius (R28: Regler, vorher 1,2 / 2,2 / 3,5 km)
/** Runde Ringabstände (1-2-2,5-5 × 10^n), so dass 3–5 Ringe auf den Tisch passen. */
function ringSchritt(bereich) {
  const roh = bereich / 4, e = Math.pow(10, Math.floor(Math.log10(roh)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * e >= roh) return m * e;
  return 10 * e;
}
const HELL = 1.6; // WARUM > 1: Holo-Linien sollen leicht im Bloom glimmen (Schwelle 1,1), nicht weiß ausbrennen
// WARUM gesättigt und ohne HELL (Spieltest R24, Muss): AgX entsättigt helle Farben — mit HELL 1,6 sah die Bahn weiß aus
// R33e (Nutzer: „die Linien, die ich zeichne, sind noch grün — bitte blau“): Bahn fliegbar BLAU, gedrosselt HELLBLAU,
// nicht erreicht VIOLETT (Rot gehört jetzt dem priorisierten Ziel)
const ART_FARBE = [[0.12, 0.45, 1.0], [0.45, 0.85, 1.0], [0.6, 0.2, 0.95]];
const TAKT = { route: 0.5, geist: 0.2 };
// R33d (Nutzer: „Wegpunkte kaum von den Feinden zu unterscheiden — gleiche Farbe“): Route/Wegpunkte BLAU, priorisiertes Ziel ROT
const ROUTE_FARBE = 0x4aa8ff, ROUTE_HELL = 0x9ad0ff, FEIND_FARBE = new THREE.Color(0xff7a3a).multiplyScalar(HELL),
  PANZER_FARBE = new THREE.Color(0xffb040).multiplyScalar(HELL), PRIO_FARBE = new THREE.Color(0xff1a10).multiplyScalar(HELL * 1.3);
const WP_TEXT = Array.from({ length: ROUTE_MAX }, (_, i) => 'WP' + (i + 1)); // fest — keine Zeichenkette je Bild (Kann R25)

function linienMat(farbe, deck = 0.85) {
  return new THREE.LineBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(HELL), transparent: true, opacity: deck,
    blending: THREE.AdditiveBlending, depthWrite: false });
}
function flaechenMat(farbe, deck = 0.9, draht = false) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(HELL), transparent: true, opacity: deck,
    blending: THREE.AdditiveBlending, depthWrite: false, wireframe: draht });
}
function segmente(n, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  g.setDrawRange(0, 0);
  const l = new THREE.LineSegments(g, mat); l.frustumCulled = false;
  return l;
}

export function erstelleLagetisch({ szene, tisch, gefecht, zentrale, sende, leinwand, kamera, meldung = () => {} }) {
  const R = tisch.radius, H = tisch.hoehe;
  const gruppe = new THREE.Group();
  gruppe.position.copy(tisch.mitte);
  szene.add(gruppe);
  let bereich = BEREICH.start, s = R / bereich, kursOben = true, drehung = 0;
  let eingabe = false;

  // ---------- Raster ----------
  const kreis = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2; return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); }));
  const ringMat = linienMat(0x2f9a58, 0.55);
  const ringe = Array.from({ length: RINGE_MAX }, () => { const l = new THREE.LineLoop(kreis, ringMat); gruppe.add(l); return l; });
  // R34: Flak-Reichweite als gestrichelter Bernstein-Ring (Regler im ⚙-Feld / Schieber am Waffen-Pult)
  const flakKreis = kreis.clone(); const flakRing = new THREE.LineLoop(flakKreis, new THREE.LineDashedMaterial({ color: new THREE.Color(0xffb040).multiplyScalar(HELL * 1.6), dashSize: 0.025, gapSize: 0.02, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
  flakRing.computeLineDistances(); flakRing.frustumCulled = false; gruppe.add(flakRing);
  // Gradring (R28): Leinwand-Textur auf einer flachen Scheibe um den Tisch, 000 = Welt +Z (Bugseite bei NORD OBEN), Uhrzeigersinn
  const gradRing = (() => {
    const N = 1024, c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (!c) return null;
    c.width = c.height = N;
    const g = c.getContext('2d'), m = N / 2, aussen = m - 4, innen = aussen * (R / (R * 1.16));
    g.strokeStyle = 'rgba(110,255,160,0.9)'; g.fillStyle = 'rgba(140,255,180,0.95)';
    g.lineWidth = 3; g.beginPath(); g.arc(m, m, innen, 0, Math.PI * 2); g.stroke();
    g.font = 'bold 46px Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let gr = 0; gr < 360; gr += 5) {
      const p = gr * Math.PI / 180, dx = -Math.sin(p), dy = Math.cos(p); // Leinwand: rechts = Welt +X, unten = Welt +Z
      const l = gr % 30 === 0 ? 30 : gr % 10 === 0 ? 18 : 9;
      g.lineWidth = gr % 30 === 0 ? 4 : 2;
      g.beginPath(); g.moveTo(m + dx * innen, m + dy * innen); g.lineTo(m + dx * (innen + l), m + dy * (innen + l)); g.stroke();
      if (gr % 30 === 0) {
        const rt = innen + 52; // R36: +58 schnitt 000/090/180/270 am Leinwandrand ~7 px ab
        g.save(); g.translate(m + dx * rt, m + dy * rt); g.rotate(p + Math.PI); // Schrift-Oberkante zeigt nach außen
        g.fillText(String(gr).padStart(3, '0'), 0, 0); g.restore();
      }
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * R * 1.16, 2 * R * 1.16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    // R36 (Nutzer: „die Gradzahlen sind nicht mehr sichtbar, mach es wie davor“): zurück auf Holo-Höhe. R35 lag der Ring auf
    // platte + 3 mm — das ist IM Tischrand-Drehkörper (y 0,84–1,00), darum unsichtbar. Den Schalter (R35-Grund) gibt jetzt die
    // Kapitänskonsole frei: Setbauer rückt sie 0,33 m nach außen, ganz außerhalb des Ring-Außenrads 1,856 (E-R36-1).
    mesh.position.y = -0.004; gruppe.add(mesh);
    return mesh;
  })();
  const randMat = linienMat(0x5ae088, 0.9);
  const rand = new THREE.LineLoop(kreis, randMat); rand.scale.setScalar(R); gruppe.add(rand);
  // R26 (Nutzer: „der Navi-Modus als Kapitän soll getoggelt werden — ich will nicht aus Versehen die Route neu planen“):
  // Wegpunkte setzen/löschen nur im Navigationsmodus (Taste R / Knopf), sonst wählt ein Klick nur Kontakte.
  let navModus = false;
  const RAND_FARBE = { aus: new THREE.Color(0x5ae088).multiplyScalar(HELL), an: new THREE.Color(ROUTE_FARBE).multiplyScalar(HELL) }; // R33d: Navigationsmodus = blauer Rand
  function setzeNavModus(an) {
    navModus = !!an; geist.sichtbar = false; geist.zieht = false;
    randMat.color.copy(navModus ? RAND_FARBE.an : RAND_FARBE.aus);
    leinwand.style.cursor = '';
    knopfNav?.classList.toggle('an', navModus);
  }
  const speichen = segmente(12, linienMat(0x2f9a58, 0.3));
  { const p = speichen.geometry.attributes.position.array; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; p.set([0, 0, 0, Math.sin(a) * R, 0, Math.cos(a) * R], i * 6); } speichen.geometry.setDrawRange(0, 24); }
  gruppe.add(speichen);
  const scheibe = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), flaechenMat(0x0a3018, 0.35));
  gruppe.add(scheibe);
  // Bugmarke (Welt +Z = Tischseite zum Bug-Schott): kleines Dreieck am Rand
  const marke = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 3).rotateX(Math.PI / 2), flaechenMat(0x8affa8, 0.9));
  marke.position.set(0, 0, R + 0.06); gruppe.add(marke);

  // ---------- Eigenes Schiff ----------
  const schiffMesh = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 4).rotateX(Math.PI / 2), flaechenMat(0xa8ffc0, 0.95));
  gruppe.add(schiffMesh);
  const fahrtLinie = segmente(1, linienMat(0xa8ffc0, 0.7)); gruppe.add(fahrtLinie);

  // ---------- Kontakte ----------
  const ziele = gefecht.angreifer.ziele;
  const feindMat = flaechenMat(0xffffff, 0.95); // Farbe je Exemplar (setColorAt) — R33d
  const feinde = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.028), feindMat, ziele.length);
  feinde.frustumCulled = false; feinde.count = 0; gruppe.add(feinde);
  for (let i = 0; i < ziele.length; i++) feinde.setColorAt(i, FEIND_FARBE); // WARUM vorab: Farbattribut vor dem ersten Bild (Shader mit Exemplar-Farbe)
  const feindStiele = segmente(ziele.length * 3, linienMat(0xff7a3a, 0.55)); gruppe.add(feindStiele);

  // Ziel-Priorität: roter Ring um den vorgegebenen Kontakt
  const prioRing = new THREE.LineLoop(kreis, linienMat(0xff3a2a, 1)); prioRing.visible = false; gruppe.add(prioRing);

  // ---------- Schilder (R25, Nutzer: „die Kontakte am Tisch sollen beschriftet sein … Leben in Prozent“) ----------
  // WARUM DOM statt Textur: scharf in jeder Größe, keine Draw-Calls; Lage je Bild aus der Projektion (nur transform).
  const schildWurzel = document.createElement('div'); schildWurzel.id = 'holo-schilder'; document.body.append(schildWurzel);
  const schild = (cls) => { const d = document.createElement('div'); d.className = 'holo-schild ' + cls; d.style.display = 'none'; schildWurzel.append(d); return { d, t: '', an: false, x: -1, y: -1 }; };
  const feindSchilder = ziele.map(() => schild('feind')), wpSchilder = Array.from({ length: ROUTE_MAX }, () => schild('wp'));
  // Spieltest R25 (Muss): auch ein Klick aufs SCHILD wählt den Kontakt als Ziel-Priorität (Raute allein war zu klein)
  feindSchilder.forEach((sch, i) => {
    sch.d.addEventListener('pointerdown', (e) => {
      if (!eingabe || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      if (ziele[i].aktiv) waehleKontakt(ziele[i].id);
    });
  });
  let schilderAn = false, schildUhr = 0;
  const pr = new THREE.Vector3();
  function stelle(sch, x, y, z, text, cls, breite, hoehe) {
    gruppe.localToWorld(pr.set(x, y, z)).project(kamera);
    const sicht = pr.z < 1 && Math.abs(pr.x) < 1.1 && Math.abs(pr.y) < 1.1;
    if (sch.an !== sicht) { sch.d.style.display = sicht ? '' : 'none'; sch.an = sicht; }
    if (!sicht) return;
    const px = Math.round((pr.x + 1) / 2 * breite), py = Math.round((1 - pr.y) / 2 * hoehe);
    if (px !== sch.x || py !== sch.y) { sch.d.style.transform = 'translate(' + (px + 9) + 'px,' + (py - 8) + 'px)'; sch.x = px; sch.y = py; }
    if (text !== null && sch.t !== text) { sch.d.textContent = text; sch.t = text; }
    if (cls !== undefined && sch.cls !== cls) { sch.d.classList.toggle('prio', cls === 'prio'); sch.cls = cls; }
  }
  const aus = (sch) => { if (sch.an) { sch.d.style.display = 'none'; sch.an = false; } };
  function setzeSchilder(an) {
    an = !!an;
    if (an !== schilderAn && tafel) tafel.style.display = an ? '' : 'none';
    schilderAn = an; if (!schilderAn) { feindSchilder.forEach(aus); wpSchilder.forEach(aus); }
  }
  // R28: Tafel rechts unten am Tisch — Kurs, KURS OBEN / NORD OBEN, Bereichsregler (log. 0,5–30 km)
  let tafel = null, regler = null, kursText = null, bereichText = null, knopfKurs = null, knopfNord = null, knopfNav = null, navUmschalter = null;
  if (typeof document !== 'undefined') {
    tafel = document.createElement('div'); tafel.id = 'tisch-tafel'; tafel.style.display = 'none';
    tafel.innerHTML = '<b class="t">LAGETISCH</b><div class="z"><span>KURS</span><b class="kurs">000°</b></div>' +
      '<div class="z k"><button type="button" class="cic-knopf kurs-oben">KURS OBEN (K)</button><button type="button" class="cic-knopf nord-oben">NORD OBEN</button></div>' +
      '<div class="z"><span>BEREICH</span><b class="bereich">3,5 km</b></div><input type="range" min="0" max="1000" step="1" class="regler">' +
      '<div class="z k"><button type="button" class="cic-knopf nav-knopf">ROUTE PLANEN (R)</button></div>' +
      '<div class="hinweis">Kurs zeichnen: Maustaste auf dem Tisch halten und ziehen</div>';
    document.body.append(tafel);
    regler = tafel.querySelector('.regler'); kursText = tafel.querySelector('.kurs'); bereichText = tafel.querySelector('.bereich');
    knopfKurs = tafel.querySelector('.kurs-oben'); knopfNord = tafel.querySelector('.nord-oben');
    knopfKurs.addEventListener('click', () => { if (!kursOben) setzeKursOben(true); });
    knopfNav = tafel.querySelector('.nav-knopf');
    knopfNav.addEventListener('click', () => { if (navUmschalter) navUmschalter(); else setzeNavModus(!navModus); });
    knopfNord.addEventListener('click', () => { if (kursOben) setzeKursOben(false); });
    regler.addEventListener('input', () => setzeBereich(BEREICH.min * Math.pow(BEREICH.max / BEREICH.min, +regler.value / 1000)));
    // Startwert direkt (setzeBereich fasst geist an, das hier noch nicht angelegt ist)
    regler.value = String(Math.round(Math.log(bereich / BEREICH.min) / Math.log(BEREICH.max / BEREICH.min) * 1000));
  }
  let tafelUhr = 0;

  // ---------- Route + Geist ----------
  const wpMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.032), flaechenMat(ROUTE_FARBE, 0.95), ROUTE_MAX);
  wpMesh.frustumCulled = false; wpMesh.count = 0; gruppe.add(wpMesh);
  const wpStiele = segmente(ROUTE_MAX * 4, linienMat(ROUTE_FARBE, 0.7)); gruppe.add(wpStiele); // Stiel + Fußkreuz
  const wpPfeile = segmente(ROUTE_MAX * 3, linienMat(ROUTE_HELL, 0.95)); gruppe.add(wpPfeile);
  const geistMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), flaechenMat(ROUTE_HELL, 0.9, true)); geistMesh.visible = false; gruppe.add(geistMesh);
  const geistStiel = segmente(4, linienMat(ROUTE_HELL, 0.8)); gruppe.add(geistStiel);
  const geistPfeil = segmente(3, linienMat(0xffffff, 0.9)); gruppe.add(geistPfeil);
  // R33 (Nutzer: „wenn ich per Strg neue Punkte setze, wird keine Linie gezeichnet, nur die ersten beiden“): die
  // Bahn-Vorhersage reicht nur 120 s und endet am Tischrand — darum zusätzlich die Schenkel Schiff → WP → WP als feste Linie
  const schenkel = segmente(ROUTE_MAX, linienMat(ROUTE_FARBE, 0.7)); gruppe.add(schenkel);
  // R31: gezeichneter Kurs (fester Puffer, ZEICHNEN_MAX Punkte)
  const ZEICHNEN_MAX = 160;
  const zeichenGeo = new THREE.BufferGeometry();
  zeichenGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ZEICHNEN_MAX * 3), 3)); zeichenGeo.setDrawRange(0, 0);
  const zeichenLinie = new THREE.Line(zeichenGeo, linienMat(ROUTE_HELL, 1)); zeichenLinie.frustumCulled = false; gruppe.add(zeichenLinie);
  const zeichnen = { aktiv: false, n: 0, xs: new Float32Array(ZEICHNEN_MAX), zs: new Float32Array(ZEICHNEN_MAX) };

  // Bahn als flaches Leuchtband (Spieltest R24: die 1-px-Linie war zu dünn, um grün/gelb/rot zu erkennen).
  // Je Bahnpunkt zwei Ecken quer zur Flugrichtung; Index-Streifen einmal vorab gebaut.
  function bahnLinie(deck, breite) {
    const v = erstelleVorhersage(), n = v.art.length + 1;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const idx = new Uint16Array((n - 1) * 6);
    for (let k = 0; k < n - 1; k++) idx.set([2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2], k * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setDrawRange(0, 0);
    const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: deck, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide }));
    l.frustumCulled = false; gruppe.add(l);
    return { linie: l, v, uhr: 0, gueltig: false, punkte: new Float32Array(n * 3), farben: new Float32Array(n * 3), breite };
  }
  const bahn = bahnLinie(0.95, 0.016), geistBahn = bahnLinie(0.5, 0.01);

  // ---------- Umrechnung Welt ↔ Holo ----------
  const sz = () => gefecht.schiff.z;
  const hx = (wx) => (wx - sz().pos.x) * s, hz = (wz) => (wz - sz().pos.z) * s;
  const hy = (wy) => Math.max(-H, Math.min(H, (wy - sz().pos.y) * s));
  const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q0 = new THREE.Quaternion(), eins = new THREE.Vector3(1, 1, 1), groessePrio = new THREE.Vector3(1.6, 1.6, 1.6);

  function stiel(p, o, x, y, z, kreuz = 0.025) {
    // senkrechter Stiel vom Punkt zur Ebene + kleines Fußkreuz auf der Ebene
    p.set([x, y, z, x, 0, z, x - kreuz, 0, z, x + kreuz, 0, z, x, 0, z - kreuz, x, 0, z + kreuz], o);
    return o + 18;
  }
  /** Strecke a→b, auf die Tischscheibe (Radius R) gekürzt; ganz außerhalb → nichts. → neuer Versatz. */
  function schenkelStueck(p, o, ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dz = bz - az, A = dx * dx + dz * dz;
    if (A < 1e-12) return o;
    // t, an denen |a + t·d| = R (Schnitt mit dem Rand)
    const B = 2 * (ax * dx + az * dz), C = ax * ax + az * az - R * R, D = B * B - 4 * A * C;
    if (D <= 0) return o;
    const w = Math.sqrt(D), t0 = Math.max(0, (-B - w) / (2 * A)), t1 = Math.min(1, (-B + w) / (2 * A));
    if (t1 <= t0) return o;
    p.set([ax + dx * t0, ay + (by - ay) * t0, az + dz * t0, ax + dx * t1, ay + (by - ay) * t1, az + dz * t1], o);
    return o + 6;
  }
  /** R39: wie weit man von (x, z) in Richtung (dx, dz) (Einheitsvektor) gehen kann, bis der Tischrand (Radius rr) kommt. */
  function bisRand(x, z, dx, dz, rr = R) {
    const b = x * dx + z * dz, c = x * x + z * z - rr * rr, D = b * b - c;
    return D <= 0 ? 0 : Math.max(0, -b + Math.sqrt(D));
  }
  function pfeil(p, o, x, y, z, peil, l = 0.12) {
    // R39 (Nutzer: „nichts soll über den Tischrand ragen“): Pfeil endet spätestens 5 mm vor dem Rand
    const dx = -Math.sin(peil), dz = Math.cos(peil);
    l = Math.min(l, bisRand(x, z, dx, dz, R - 0.005));
    if (l < 0.02) return o;
    const ex = x + dx * l, ez = z + dz * l, k = l * 0.35;
    p.set([x, y, z, ex, y, ez,
      ex, y, ez, ex - dx * k + dz * k * 0.7, y, ez - dz * k - dx * k * 0.7,
      ex, y, ez, ex - dx * k - dz * k * 0.7, y, ez - dz * k + dx * k * 0.7], o);
    return o + 18;
  }

  // ---------- Geste ----------
  const geist = { sichtbar: false, x: 0, z: 0, y: 0, ausrichtung: null, zieht: false, anhaengen: false, schmutzig: false };
  // R39 (Nutzer: „Wegpunkte nur innerhalb der Tischfläche setzen, Klick außerhalb landet am Rand“): Zeiger zwischen Tischrand
  // und Außenkante des Gradrings (1,16 · R) wird an den Rand gezogen; weiter außen wirkt der Tisch nicht (WARUM: sonst
  // setzte jeder Klick irgendwo in die Brücke einen Wegpunkt). WP_RAND = Mitte einer Raute, die noch ganz auf dem Tisch liegt.
  const RAND_FANG = 1.16, WP_RAND = R - 0.035;
  /** Holo-Punkt t (x, z) auf den Tisch holen: innerhalb bleibt er, im Fangband → an WP_RAND, sonst false. */
  function aufTisch(t) {
    const d = Math.hypot(t.x, t.z);
    if (d > R * RAND_FANG) return false;
    if (d > WP_RAND) { t.x *= WP_RAND / d; t.z *= WP_RAND / d; }
    return true;
  }
  const maus = new THREE.Vector2(), strahl = new THREE.Raycaster(), ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), treffer = new THREE.Vector3();
  let umschalt = false;

  function aufEbene(e, hoehe) {
    const r = leinwand.getBoundingClientRect();
    maus.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    strahl.setFromCamera(maus, kamera);
    ebene.constant = -(tisch.mitte.y + hoehe);
    if (!strahl.ray.intersectPlane(ebene, treffer)) return null;
    gruppe.worldToLocal(treffer); // R28: Holo-Koordinaten (gedreht bei KURS OBEN)
    return treffer;
  }
  /** Rest der aktuellen Route (ab dem angeflogenen Punkt) als Befehlspunkte. */
  function restRoute() {
    const Rt = zentrale.zustand.route, aus = [];
    if (!Rt) return aus;
    for (let i = Rt.ziel; i < Rt.anzahl; i++) { const p = Rt.punkte[i]; aus.push({ x: p.x, y: p.y, z: p.z, ausrichtung: p.ausrichtung }); }
    return aus;
  }
  /** R33 (Nutzer: „das Schiff soll immer auf einer Ebene sein“): EINE Höhe je Route — Anhängen nimmt die Höhe der
   *  bestehenden Route, eine neue Route die des Schiffs. WARUM: vorher bekam jeder Punkt die Schiffshöhe beim Setzen. */
  function routenHoehe(anhaengen) {
    const Rt = zentrale.zustand.route;
    return anhaengen && Rt && Rt.anzahl > Rt.ziel ? Rt.punkte[Rt.anzahl - 1].y : sz().pos.y;
  }
  function geistPunkt() {
    const z = sz();
    // R25 (Nutzer: „Navigation erstmal nur auf 2D beschränken“): Wegpunkt auf der Ebene der Route
    return { x: z.pos.x + geist.x / s, y: routenHoehe(geist.anhaengen), z: z.pos.z + geist.z / s, ausrichtung: geist.ausrichtung };
  }
  function vorschlag() {
    const liste = geist.anhaengen ? restRoute() : [];
    if (liste.length >= ROUTE_MAX) return null;
    liste.push(geistPunkt());
    return liste;
  }
  function schicke(punkte, text) {
    const r = sende({ station: 'kapitaen', art: 'route', punkte });
    if (r && r.ok === false) meldung('Route abgewiesen: ' + r.grund); else if (text) meldung(text);
    bahn.uhr = TAKT.route; // gleich neu vorhersagen
    return r;
  }

  function beiBewegung(e) {
    if (!eingabe) return;
    if (zeichnen.aktiv) { zeichnePunkt(e); return; }
    if (!geist.zieht) geist.anhaengen = e.ctrlKey; // Kann R24: Strg vor der Maustaste loslassen macht kein „neu“ daraus
    const t = aufEbene(e, geist.zieht ? geist.y : 0);
    if (geist.zieht) {
      if (t) {
        const dx = t.x - geist.x, dz = t.z - geist.z;
        geist.ausrichtung = Math.hypot(dx, dz) > 0.05 ? Math.atan2(-dx, dz) : null;
        geist.schmutzig = true;
      }
      return;
    }
    if (!t || !aufTisch(t)) { geist.sichtbar = false; leinwand.style.cursor = ''; return; }
    if ((!e.ctrlKey || !navModus) && kontaktAm(e) !== null) { geist.sichtbar = false; leinwand.style.cursor = 'pointer'; return; }
    leinwand.style.cursor = navModus ? 'crosshair' : '';
    if (!navModus) { geist.sichtbar = false; return; }
    geist.sichtbar = true; geist.x = t.x; geist.z = t.z; geist.ausrichtung = null; geist.schmutzig = true;
  }
  function beiDruck(e) {
    if (!eingabe || e.button !== 0) return;
    // Spieltest R24 (Muss): nach „E“ steht der Zeiger still — ohne eigenen Zielstrahl ging der erste Klick verloren
    // R25: Klick auf einen Kontakt = Ziel-Priorität (Kapitän hat Befehlsgewalt über die Waffen)
    if (!geist.zieht && !(e.ctrlKey && navModus)) { const id = kontaktAm(e); if (id !== null) { waehleKontakt(id); return; } } // Strg = Wegpunkt (Kann R25)
    if (!navModus) { starteZeichnen(e); return; } // R26: ohne Navigationsmodus setzt ein Klick keine Route — R31: Ziehen zeichnet
    if (!geist.zieht) {
      const t = aufEbene(e, 0);
      if (t && aufTisch(t)) { geist.sichtbar = true; geist.x = t.x; geist.z = t.z; geist.schmutzig = true; }
    }
    if (!geist.sichtbar) return;
    geist.zieht = true; geist.anhaengen = e.ctrlKey; geist.ausrichtung = null;
    try { leinwand.setPointerCapture?.(e.pointerId); } catch { /* R27: nachgestellter Klick am Fadenkreuz — kein Fang nötig */ }
  }
  // ---------- R31: Kurs zeichnen ----------
  function starteZeichnen(e) {
    const t = aufEbene(e, 0);
    if (!t || !aufTisch(t)) return;
    zeichnen.aktiv = true; zeichnen.n = 0; geist.sichtbar = false;
    zeichnePunkt(e, true);
    try { leinwand.setPointerCapture?.(e.pointerId); } catch { /* nachgestellter Klick am Fadenkreuz */ }
  }
  function zeichnePunkt(e, erster = false) {
    const t = aufEbene(e, 0);
    if (!t) return;
    let x = t.x, z = t.z; const d = Math.hypot(x, z);
    if (d > WP_RAND) { x *= WP_RAND / d; z *= WP_RAND / d; } // am Tischrand festhalten (R39: Raute bleibt ganz auf dem Tisch)
    const n = zeichnen.n;
    if (!erster && n > 0 && Math.hypot(x - zeichnen.xs[n - 1], z - zeichnen.zs[n - 1]) < R * 0.015) return;
    if (n >= ZEICHNEN_MAX) return;
    zeichnen.xs[n] = x; zeichnen.zs[n] = z; zeichnen.n = n + 1;
    const pos = zeichenGeo.attributes.position; pos.setXYZ(n, x, 0.004, z); pos.needsUpdate = true;
    zeichenGeo.setDrawRange(0, zeichnen.n);
  }
  /** Linie → gleich weit verteilte Wegpunkte (Bogenlänge), Holo → Welt. */
  function beendeZeichnen() {
    zeichnen.aktiv = false;
    const n = zeichnen.n, xs = zeichnen.xs, zs = zeichnen.zs;
    let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
    zeichenGeo.setDrawRange(0, 0);
    if (n < 2 || L < R * 0.08) { meldung('Kurs zeichnen: Maustaste auf dem Tisch halten und ziehen (oder R = Wegpunkte einzeln setzen)'); return; }
    const anzahl = Math.max(1, Math.min(ROUTE_MAX, Math.round(L / (R * 0.18))));
    const z0 = sz(), liste = [];
    let i = 1, lauf = 0;
    for (let k = 1; k <= anzahl; k++) {
      const ziel = L * k / anzahl;
      while (i < n - 1 && lauf + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]) < ziel) { lauf += Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]); i++; }
      const seg = Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]) || 1, f = Math.max(0, Math.min(1, (ziel - lauf) / seg));
      const hx0 = xs[i - 1] + (xs[i] - xs[i - 1]) * f, hz0 = zs[i - 1] + (zs[i] - zs[i - 1]) * f;
      liste.push({ x: z0.pos.x + hx0 / s, y: z0.pos.y, z: z0.pos.z + hz0 / s, ausrichtung: null });
    }
    const dx = xs[n - 1] - xs[Math.max(0, n - 4)], dz = zs[n - 1] - zs[Math.max(0, n - 4)];
    if (Math.hypot(dx, dz) > 1e-4) liste[liste.length - 1].ausrichtung = Math.atan2(-dx, dz);
    schicke(liste, 'Kurs gezeichnet · ' + liste.length + ' Wegpunkt' + (liste.length > 1 ? 'e' : '') + ' · ' + (L / s / 1000).toFixed(2) + ' km');
  }

  function beiLoslassen(e) {
    if (zeichnen.aktiv && e.button === 0) { beendeZeichnen(); return; }
    if (!geist.zieht || e.button !== 0) return;
    geist.zieht = false;
    const liste = vorschlag();
    if (!liste) { meldung('Route voll (' + ROUTE_MAX + ' Wegpunkte) — Rechtsklick löscht einen'); return; }
    const p = liste[liste.length - 1];
    const d = Math.hypot(p.x - sz().pos.x, p.z - sz().pos.z);
    schicke(liste, (geist.anhaengen ? 'Wegpunkt ' + liste.length + ' angehängt' : 'Neues Ziel') + ' · ' + (d / 1000).toFixed(2) + ' km' +
      (Math.abs(p.y - sz().pos.y) > 20 ? ' · ' + (p.y > sz().pos.y ? '+' : '−') + Math.round(Math.abs(p.y - sz().pos.y)) + ' m' : '') +
      (p.ausrichtung !== null ? ' · Ausrichtung ' + String(Math.round(((p.ausrichtung * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0') + '°' : ''));
    // WARUM ausblenden: sonst läge die Geist-Bahn genau auf der neuen Route (doppelt additiv = weiß); die nächste Mausbewegung zeigt ihn wieder
    geist.ausrichtung = null; geist.sichtbar = false;
  }
  const proj = new THREE.Vector3();
  /** Kontakt unter der Maus (≤ 16 px) oder null. */
  function kontaktAm(e) {
    const r = leinwand.getBoundingClientRect(), z = sz(), rs = zentrale.wirkung.sensorReichweite;
    let best = null, bestD = 24 * 24; // R25: 24 px — die Raute ist klein, Fehlklicks setzten Wegpunkte
    for (const g of ziele) {
      if (!g.aktiv) continue;
      const dx = g.pos.x - z.pos.x, dzw = g.pos.z - z.pos.z;
      if (Math.hypot(dx, g.pos.y - z.pos.y, dzw) > rs || (dx * dx + dzw * dzw) * s * s > R * R) continue;
      gruppe.localToWorld(proj.set(dx * s, hy(g.pos.y), dzw * s)).project(kamera);
      if (proj.z > 1) continue;
      const px = (proj.x + 1) / 2 * r.width + r.left, py = (1 - proj.y) / 2 * r.height + r.top;
      const d = (px - e.clientX) ** 2 + (py - e.clientY) ** 2;
      if (d < bestD) { bestD = d; best = g.id; }
    }
    return best;
  }
  function waehleKontakt(id) {
    const W = zentrale.zustand.waffen, neu = W.zielVorgabe === id ? null : id;
    const r = sende({ station: 'waffen', art: 'zielVorgabe', zielId: neu });
    if (r && r.ok === false) meldung('Ziel abgewiesen: ' + r.grund);
    else meldung(neu === null ? 'Ziel-Priorität aufgehoben' : 'Ziel-Priorität: Kontakt ' + String(id).padStart(2, '0') + ' — Türme richten sich darauf');
    geist.sichtbar = false;
  }
  function wegpunktAm(e) {
    const Rt = zentrale.zustand.route; if (!Rt) return -1;
    const r = leinwand.getBoundingClientRect();
    let best = -1, bestD = 22 * 22;
    for (let i = Rt.ziel; i < Rt.anzahl; i++) {
      const p = Rt.punkte[i];
      gruppe.localToWorld(proj.set(hx(p.x), hy(p.y), hz(p.z))).project(kamera);
      const px = (proj.x + 1) / 2 * r.width + r.left, py = (1 - proj.y) / 2 * r.height + r.top;
      const d = (px - e.clientX) ** 2 + (py - e.clientY) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }
  function loesche(i) {
    const Rt = zentrale.zustand.route;
    const liste = restRoute(); liste.splice(i - Rt.ziel, 1);
    schicke(liste, liste.length ? 'Wegpunkt ' + (i + 1) + ' gelöscht' : 'Route gelöscht');
  }
  function beiKontext(e) {
    if (!eingabe) return;
    e.preventDefault();
    if (!navModus) return;
    if (geist.zieht) { geist.zieht = false; geist.ausrichtung = null; return; }
    const i = wegpunktAm(e);
    if (i >= 0) loesche(i);
  }
  // R25: das Rad zoomt die Kamera (bruecke.js); der Maßstab liegt auf + / −
  function setzeBereich(m, melden = false) {
    bereich = Math.max(BEREICH.min, Math.min(BEREICH.max, m));
    s = R / bereich; geist.sichtbar = false;
    if (regler && document.activeElement !== regler) regler.value = String(Math.round(Math.log(bereich / BEREICH.min) / Math.log(BEREICH.max / BEREICH.min) * 1000));
    if (melden) meldung('Lagetisch: Bereich ' + (bereich / 1000).toFixed(1) + ' km');
  }
  function massstabSchritt(d) { setzeBereich(bereich * Math.pow(1.4, d), true); }
  function setzeKursOben(an = !kursOben) {
    kursOben = !!an; geist.sichtbar = false;
    meldung('Lagetisch: ' + (kursOben ? 'KURS OBEN — Bug zeigt nach vorn, die Welt dreht' : 'NORD OBEN — 000° zeigt nach vorn'));
  }
  function beiTaste(e) {
    if (!eingabe) return false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') umschalt = e.type === 'keydown';
    if (e.type !== 'keydown') return false;
    if (e.key === '+' || e.code === 'NumpadAdd') { massstabSchritt(-1); return true; }
    if (e.key === '-' || e.code === 'NumpadSubtract') { massstabSchritt(1); return true; }
    if (e.code === 'KeyK') { setzeKursOben(); return true; }
    if (navModus && (e.code === 'Delete' || e.code === 'Backspace')) {
      const Rt = zentrale.zustand.route;
      if (Rt && Rt.anzahl > Rt.ziel) loesche(Rt.anzahl - 1);
      return true;
    }
    return false;
  }
  leinwand.addEventListener('pointermove', beiBewegung);
  leinwand.addEventListener('pointerdown', beiDruck);
  addEventListener('pointerup', beiLoslassen);
  leinwand.addEventListener('contextmenu', beiKontext);

  function setzeEingabe(an) {
    eingabe = !!an;
    if (!eingabe) { geist.sichtbar = false; geist.zieht = false; zeichnen.aktiv = false; zeichenGeo.setDrawRange(0, 0); }
  }

  // ---------- Bahn zeichnen ----------
  function fuelleBahn(b, an) {
    const g = b.linie.geometry, p = b.punkte, c = b.farben, v = b.v;
    if (!an || !b.gueltig || v.n === 0) { g.setDrawRange(0, 0); return; }
    // erster Punkt = Schiff (die Vorhersage beginnt beim zuletzt gesehenen Zustand — WARUM: keine Lücke an der Spitze)
    p[0] = 0; p[1] = 0; p[2] = 0; { const f = ART_FARBE[v.art[0]] ?? ART_FARBE[0]; c[0] = f[0]; c[1] = f[1]; c[2] = f[2]; }
    let m = 1;
    // R39: das Band ist b.breite breit — seine Mittellinie endet um die halbe Breite vor dem Rand, sonst steht eine Ecke über
    const rb = R - b.breite;
    for (let i = 0; i < v.n; i++) {
      const wx = v.pos[i * 3], wy = v.pos[i * 3 + 1], wz = v.pos[i * 3 + 2];
      let x = hx(wx), z = hz(wz), y = hy(wy), raus = false;
      if (x * x + z * z > rb * rb) {
        // R39 (Nutzer: „keine Linie ragt über den Tischrand“): letztes Stück genau am Rand abschneiden (vorher bis 1 % darüber)
        const ax = p[(m - 1) * 3], ay = p[(m - 1) * 3 + 1], az = p[(m - 1) * 3 + 2], dx = x - ax, dz = z - az, L = Math.hypot(dx, dz);
        if (L < 1e-9) break;
        const t = Math.min(1, bisRand(ax, az, dx / L, dz / L, rb) / L);
        x = ax + dx * t; z = az + dz * t; y = ay + (y - ay) * t; raus = true;
      }
      p[m * 3] = x; p[m * 3 + 1] = y; p[m * 3 + 2] = z;
      const f = ART_FARBE[v.art[i]] ?? ART_FARBE[0];
      c[m * 3] = f[0]; c[m * 3 + 1] = f[1]; c[m * 3 + 2] = f[2];
      m++;
      if (raus) break;
    }
    // Band: Ecken quer zur Richtung (vorheriger → nächster Punkt) in der Waagerechten
    const P = g.attributes.position.array, C = g.attributes.color.array, w = b.breite / 2;
    for (let k = 0; k < m; k++) {
      const a = Math.max(0, k - 1), e = Math.min(m - 1, k + 1);
      let dx = p[e * 3] - p[a * 3], dz = p[e * 3 + 2] - p[a * 3 + 2];
      const l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
      const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2];
      P[k * 6] = x - dz * w; P[k * 6 + 1] = y; P[k * 6 + 2] = z + dx * w;
      P[k * 6 + 3] = x + dz * w; P[k * 6 + 4] = y; P[k * 6 + 5] = z - dx * w;
      C[k * 6] = C[k * 6 + 3] = c[k * 3]; C[k * 6 + 1] = C[k * 6 + 4] = c[k * 3 + 1]; C[k * 6 + 2] = C[k * 6 + 5] = c[k * 3 + 2];
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.setDrawRange(0, Math.max(0, m - 1) * 6);
  }

  const bugW = new THREE.Vector3();
  function aktualisiere(dt) {
    const z = sz(), Rt = zentrale.zustand.route;
    // R28: Kurs des Schiffs (0 = Welt +Z, Uhrzeigersinn) und Drehung der Holo-Welt
    bugW.set(0, 0, 1).applyQuaternion(z.rot);
    const kurs = Math.atan2(-bugW.x, bugW.z);
    drehung = kursOben && Math.hypot(bugW.x, bugW.z) > 0.05 ? -Math.atan2(bugW.x, bugW.z) : 0;
    gruppe.rotation.y = drehung; gruppe.updateMatrixWorld(true);
    // Ringe in runden Abständen
    const schritt = ringSchritt(bereich);
    for (let i = 0; i < RINGE_MAX; i++) { const rr = (i + 1) * schritt; ringe[i].visible = rr <= bereich * 1.001; ringe[i].scale.setScalar(rr * s); }
    const rwFlak = zentrale.zustand.waffen.reichweite ?? 2500;
    flakRing.visible = rwFlak <= bereich * 1.001; flakRing.scale.setScalar(rwFlak * s);
    // WARUM neu messen: die Striche sollen auf dem Tisch gleich lang bleiben, egal wie groß der Ring ist
    if (flakRing.visible && flakRing.userData.r !== rwFlak * s) { flakRing.userData.r = rwFlak * s; flakRing.material.dashSize = flakRing.material.gapSize = 0.025 / Math.max(0.05, rwFlak * s); }
    if (tafel && schilderAn && (tafelUhr += dt) >= 0.15) {
      tafelUhr = 0;
      const kt = String(Math.round(((kurs * 180 / Math.PI) % 360 + 360) % 360) % 360).padStart(3, '0') + '°';
      if (kursText._t !== kt) { kursText.textContent = kt; kursText._t = kt; }
      const bt = (bereich / 1000).toFixed(1).replace('.', ',') + ' km · Ring ' + (schritt >= 1000 ? (schritt / 1000).toString().replace('.', ',') + ' km' : schritt + ' m');
      if (bereichText._t !== bt) { bereichText.textContent = bt; bereichText._t = bt; }
      knopfKurs.classList.toggle('an', kursOben); knopfNord.classList.toggle('an', !kursOben);
    }
    // Schiff
    schiffMesh.quaternion.copy(z.rot);
    { const p = fahrtLinie.geometry.attributes.position.array; let k = s * 8; // 8 s Fahrt voraus
      // R39: Fahrtstrich höchstens bis zum Tischrand (kleiner Bereich + hohe Fahrt ragte sonst hinaus)
      const vh = Math.hypot(z.vel.x, z.vel.z) * k; if (vh > R) k *= R / vh;
      p[0] = 0; p[1] = 0; p[2] = 0; p[3] = z.vel.x * k; p[4] = Math.max(-H, Math.min(H, z.vel.y * k)); p[5] = z.vel.z * k;
      fahrtLinie.geometry.attributes.position.needsUpdate = true; fahrtLinie.geometry.setDrawRange(0, 2); }
    // Kontakte (nur in Sensorreichweite und auf dem Tisch)
    const rs = zentrale.wirkung.sensorReichweite, vorgabe = zentrale.zustand.waffen.zielVorgabe;
    let n = 0, o = 0;
    const sp = feindStiele.geometry.attributes.position.array;
    const neuText = schilderAn && (schildUhr += dt) >= 0.2;
    if (neuText) schildUhr = 0;
    const bw = leinwand.clientWidth || innerWidth, bh = leinwand.clientHeight || innerHeight;
    prioRing.visible = false;
    for (let i = 0; i < ziele.length; i++) {
      const g = ziele[i];
      const dx = g.pos.x - z.pos.x, dy = g.pos.y - z.pos.y, dzw = g.pos.z - z.pos.z;
      const d = Math.hypot(dx, dy, dzw), x = dx * s, zz = dzw * s;
      if (!g.aktiv || d > rs || x * x + zz * zz > R * R) { aus(feindSchilder[i]); continue; }
      const y = hy(g.pos.y);
      m4.compose(v3.set(x, y, zz), q0, g.id === vorgabe ? groessePrio : eins); feinde.setColorAt(n, g.id === vorgabe ? PRIO_FARBE : g.art === 'panzer' || (g.panzer ?? 0) >= 0.5 ? PANZER_FARBE : FEIND_FARBE); feinde.setMatrixAt(n++, m4);
      o = stiel(sp, o, x, y, zz, 0.018);
      const prio = g.id === vorgabe;
      if (prio) { prioRing.visible = true; prioRing.position.set(x, y, zz); prioRing.scale.setScalar(0.055 + 0.01 * Math.sin(performance.now() / 160)); }
      if (schilderAn) {
        const panzer = g.art === 'panzer' || (g.panzer ?? 0) >= 0.5;
        const text = neuText || !feindSchilder[i].t ? String(g.id).padStart(2, '0') + ' ' + (panzer ? 'PANZERBOOT' : 'KANONENBOOT') + ' · ' +
          Math.round(Math.max(0, g.hp) / (g.hpMax || 1) * 100) + ' % · ' + (d / 1000).toFixed(1) + ' km' + (prio ? ' · PRIORITÄT' : '') : null;
        stelle(feindSchilder[i], x, y, zz, text, prio ? 'prio' : '', bw, bh);
      }
    }
    feinde.count = n; feinde.instanceMatrix.needsUpdate = true; if (feinde.instanceColor) feinde.instanceColor.needsUpdate = true;
    feindStiele.geometry.attributes.position.needsUpdate = true; feindStiele.geometry.setDrawRange(0, o / 3);
    // Wegpunkte
    let w = 0, ow = 0, op = 0;
    const ps = wpStiele.geometry.attributes.position.array, pp = wpPfeile.geometry.attributes.position.array;
    if (Rt) for (let i = Rt.ziel; i < Rt.anzahl; i++) {
      const p = Rt.punkte[i], y = hy(p.y);
      let x = hx(p.x), zz = hz(p.z);
      // R39 (Nutzer: „kein Wegpunkt ragt über den Tischrand“): Punkte jenseits des Rands (Bereich verkleinert, Schiff
      // weitergeflogen) zeigt der Tisch nicht — ihr Schenkel endet am Rand und zeigt die Richtung. Knapp am Rand wird die
      // Raute nach innen gerückt (Mitte auf WP_RAND), damit sie nicht übersteht.
      const d = Math.hypot(x, zz);
      if (d > R) { aus(wpSchilder[i]); continue; }
      if (d > WP_RAND) { x *= WP_RAND / d; zz *= WP_RAND / d; }
      m4.compose(v3.set(x, y, zz), q0, eins); wpMesh.setMatrixAt(w++, m4);
      ow = stiel(ps, ow, x, y, zz);
      if (p.ausrichtung !== null && p.ausrichtung !== undefined) op = pfeil(pp, op, x, y, zz, p.ausrichtung);
      if (schilderAn) stelle(wpSchilder[i], x, y, zz, WP_TEXT[i], undefined, bw, bh);
    }
    for (let i = 0; i < ROUTE_MAX; i++) if (!schilderAn || !Rt || i < Rt.ziel || i >= Rt.anzahl) aus(wpSchilder[i]);
    // Schenkel (R33): vom Schiff zum angeflogenen Punkt, dann Punkt zu Punkt; am Tischrand abgeschnitten
    let os = 0;
    const sp2 = schenkel.geometry.attributes.position.array;
    if (Rt && Rt.anzahl > Rt.ziel) {
      let ax = 0, ay = 0, az = 0;
      for (let i = Rt.ziel; i < Rt.anzahl; i++) {
        const p = Rt.punkte[i], bx = hx(p.x), by = hy(p.y), bz = hz(p.z);
        os = schenkelStueck(sp2, os, ax, ay, az, bx, by, bz);
        ax = bx; ay = by; az = bz;
      }
    }
    schenkel.geometry.attributes.position.needsUpdate = true; schenkel.geometry.setDrawRange(0, os / 3);
    wpMesh.count = w; wpMesh.instanceMatrix.needsUpdate = true;
    wpStiele.geometry.attributes.position.needsUpdate = true; wpStiele.geometry.setDrawRange(0, ow / 3);
    wpPfeile.geometry.attributes.position.needsUpdate = true; wpPfeile.geometry.setDrawRange(0, op / 3);
    // Geist
    const zeigeGeist = eingabe && geist.sichtbar;
    geistMesh.visible = zeigeGeist;
    if (zeigeGeist) {
      geistMesh.position.set(geist.x, geist.y, geist.z);
      geistMesh.rotation.y += dt * 1.5;
      const gs = geistStiel.geometry.attributes.position.array;
      geistStiel.geometry.setDrawRange(0, stiel(gs, 0, geist.x, geist.y, geist.z) / 3); geistStiel.geometry.attributes.position.needsUpdate = true;
      const gp = geistPfeil.geometry.attributes.position.array;
      geistPfeil.geometry.setDrawRange(0, geist.ausrichtung !== null ? pfeil(gp, 0, geist.x, geist.y, geist.z, geist.ausrichtung, 0.16) / 3 : 0);
      geistPfeil.geometry.attributes.position.needsUpdate = true;
    } else { geistStiel.geometry.setDrawRange(0, 0); geistPfeil.geometry.setDrawRange(0, 0); }
    // Vorhersagen
    // Befund Prüfer R24 (Soll 5): angehaltene Route (Ruder von Hand) zeigt keine Bahn — das Schiff folgt ihr ja nicht
    const routeAn = !!Rt && Rt.folgt && Rt.anzahl > Rt.ziel;
    let routeGerechnet = false;
    if (routeAn && (bahn.uhr += dt) >= TAKT.route) { bahn.uhr = 0; zentrale.vorhersage(bahn.v); bahn.gueltig = true; routeGerechnet = true; }
    if (!routeAn) bahn.gueltig = false;
    if (zeigeGeist && geist.schmutzig && (geistBahn.uhr += dt) >= TAKT.geist && !routeGerechnet) { // nie beide in einem Bild (Spitze ~5 ms)
      geistBahn.uhr = 0; geist.schmutzig = false;
      const liste = vorschlag();
      if (liste) { zentrale.vorhersage(geistBahn.v, liste); geistBahn.gueltig = true; } else geistBahn.gueltig = false;
    }
    fuelleBahn(bahn, true);
    fuelleBahn(geistBahn, zeigeGeist);
  }

  return {
    gruppe, aktualisiere, setzeEingabe, setzeSchilder, beiTaste, massstabSchritt, waehleKontakt, setzeNavModus, setzeBereich, setzeKursOben,
    get kursOben() { return kursOben; }, get bereich() { return bereich; }, get tafel() { return tafel; },
    get navModus() { return navModus; },
    /** R31: Knopf „ROUTE PLANEN“ der Tafel ruft denselben Umschalter wie R (bruecke.js: Meldung + Pult-Knopf). */
    setzeNavUmschalter(fn) { navUmschalter = fn; },
    get massstab() { return bereich; },
    get geist() { return geist; },
    get umschalt() { return umschalt; },
    /** Testhilfe: Ziel in Holo-Metern setzen wie mit der Maus (x, z, y, ausrichtung rad | null, anhaengen). */
    setzeTest(x, zz, y = 0, ausrichtung = null, anhaengen = false) { // Testhilfe — setzt unabhängig vom Navigationsmodus
      Object.assign(geist, { sichtbar: true, x, z: zz, y, ausrichtung, anhaengen });
      const liste = vorschlag(); return liste ? schicke(liste) : null;
    },
  };
}
