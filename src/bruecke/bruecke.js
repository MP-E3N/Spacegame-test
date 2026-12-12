// ZWECK: Begehbare Brücke / Gefechtszentrale in der Ich-Sicht (R24, Nutzer: „ein 3D-Raum, in dem die Stationen stehen,
//        an die man laufen kann, um diese zu bedienen per Interaktion — man soll per Tastendruck seinen Kopf im Raum
//        bewegen können, um herumzugucken“). Steuert Laufen, Umsehen, Posten übernehmen/verlassen, Tasten-Verteilung,
//        Lagetisch (lagetisch.js), Pult-Schirme (schirme.js) und die Posten-Tafeln der CIC (cic.zeigePosten).
// LIEFERT: erstelleBrueckenAnsicht({ bild, raum, gefecht, zentrale, cic, sende, leinwand, meldung, aussen? }) →
//          { get aktiv, umschalten(), aktualisiere(dt, zeit), zeichne(), get lenktSelbst, kamera, lagetisch, glasblick, test }
//          R47: aussen = { pos, rot, modell, vorZeichnen?(k) } (siehe grafik/glasblick.js) — hat der Raum eine Glasfront
//          (raum.glas) und das Modell einen Brückenanker (modell.bruecke), zeichnet zeichne() die Außenwelt durch die Scheibe.
// BEDIENUNG: Laufen: W A S D (Umschalt = schneller), Maus = Kopf (Klick fängt den Zeiger, Esc gibt ihn frei),
//        F am Pult = Posten übernehmen (R31, vorher E). Am Posten: Maus bedient Tafel/Tisch, Alt HALTEN = Kopf frei drehen (loslassen →
//        Blick zurück), E oder Esc = aufstehen, Rad = Zoom. An den übrigen Posten (R37): A/D = seitlich vor dem Pult. Am Lagetisch (R25): A/D = um den Tisch gehen, W/S = Fahrtstufe,
//        V = Draufsicht ↔ über den Tisch gebeugt. Laufen wackelt leicht; Treffer stoßen die Kamera (treffer(staerke)). Navigator mit „Ruder von Hand“: Flugtasten steuern das Schiff (E = rollen,
//        darum dort nur Esc zum Aufstehen). Tab = zurück in die Außenansicht (gefecht.js).
// REGEL: liest Sim-Zustand nur, Befehle nur über sende(). In der Brücke erreichen Tasten die Flugsteuerung (eingabe.js),
//        die Flak-Tasten und das Menü-Esc NICHT (Lauscher in der Einfang-Phase) — außer am Navigator mit Ruder von Hand.
//        Keine neuen Objekte je Bild (feste Vektoren).
import * as THREE from 'three';
import './bruecke.css';
import { erstelleLagetisch } from './lagetisch.js';
import { erstelleSchirme } from './schirme.js';
import { erstelleTafeln } from './tafeln.js';
import { erstelleZeiger } from './zeiger.js';
import { erstelleAmbiente } from './ambiente.js';
import { erstelleRegler } from './regler.js';
import { erstelleGlitch } from './glitch.js';
import { erstelleBugkamera } from './bugkamera.js';
import { erstelleGeschuetzkamera } from './geschuetzkamera.js';
import { erstelleAussenfeed } from './aussenfeed.js';
import { erstelleBrueckenEffekte } from '../grafik/bruecke/effekte.js';
import { erstelleGlasblick, zeichneDurchGlas } from '../grafik/glasblick.js';
import { laufebene } from '../grafik/bruecke/laufebene.js';
import { RAUM } from '../grafik/bruecke/raum.js';
import { STATIONEN, FAHRTSTUFEN } from '../netz/stationsbefehle.js';

const AUGE = 1.7, RADIUS = 0.28;
const TEMPO = { gehen: 2.2, laufen: 4.2, anlauf: 10 };
// R33b: Gehen um den Lagetisch — m/s auf dem Bogen, Anlauf/Auslauf (1/s), Blick-Vorhalt in Gehrichtung (rad ≈ 7°)
const KAP_GANG = { tempo: 1.5, schnell: 3.4, anlauf: 4, auslauf: 6, voraus: 0.12 }; // R33c: Umschalt = schnell
// R33c: Kopfschwanken (rad bei Regler 100 %): Gehen im Schrittakt, Ruhe am Posten (≈ 0,2–0,3°)
const SCHWANKEN = { gehRoll: 0.008, gehNick: 0.004, ruheNick: 0.0045, ruheGier: 0.005, ruheRoll: 0.0035 };
const MAUS = 0.0022;
const NAH = { abstand: 1.5, winkel: 75 * Math.PI / 180 };
const GLEITEN = 0.45;            // s zum Pult und zurück
// R31 (Nutzer: „wenn man Alt gedrückt hält zum Freischauen bitte 360 Grad erlauben“): gier ohne Grenze, nick ±1,35 wie beim Laufen
const KOPF = { nick: 1.35, zurueck: 6 }; // Umsehen am Posten: Nick-Grenze (rad) und Rückkehr (1/s)
// R37 (Nutzer: „an einer Konsole per A/D den Charakter vor den Bildschirmen positionieren — bei drei Bildschirmen hat man
// nicht alle im Fokus“): seitlich vor dem Pult gehen; Tempo m/s, Anlauf/Auslauf 1/s, Grenze = Anteil der halben Pultbreite
// R38 (Nutzer: „mit A und D laufen soll schneller gehen, es ist zu träge“): Tempo 0,9 → 2,2 m/s, Anlauf 6 → 14, Auslauf 8 → 16
// (ganze Strecke 2 m jetzt ~1 s statt ~2,5 s, steht nach ~0,15 s)
const SEIT_GANG = { tempo: 2.2, anlauf: 14, auslauf: 16, anteil: 0.6, max: 1.0 }; // 0.85 schob den Außenschirm über die Bildmitte, 0.7 zeigte am A-Ende halb Wand (R37-Bilder)
const RUHIG_AB = 0.006; // R35: Restversatz (rad) nach dem Umsehen, ab dem die Tafel wieder SCHARF gesetzt wird
const umPi = (w) => w - Math.round(w / (2 * Math.PI)) * 2 * Math.PI; // Winkel nach (−π, π] — Rückkehr auf dem kurzen Weg
// R31 (Nutzer: „Interaktion von E auf F setzen — Fehler, wenn man vom Pilotensitz weg möchte, weil man da mit E lenkt“):
// F = Interaktion (übernehmen/aufstehen) und gehört IMMER der Brücke — darum nicht in FLUGTASTEN; Sinken am Navigator-Pult
// geht in der Brücke über Y (dt. Tastatur, Code KeyZ, eingabe.js)
const INTERAKTION = 'KeyF';
const FLUGTASTEN = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyZ', 'KeyX', 'KeyT', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const LAUFTASTEN = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

// R34: Schild am Fadenkreuz über einem Bedienelement
const BEDIEN_TEXT = {
  schub: '⇕ SCHUBHEBEL — ziehen, rastet in den Fahrtstufen', reichweite: '⇔ FLAK-REICHWEITE 1–6 km — ziehen',
  antrieb: '⇔ ENERGIE ANTRIEB — ziehen', waffen: '⇔ ENERGIE WAFFEN — ziehen', reparatur: '⇔ ENERGIE REPARATUR — ziehen',
  feed: '⏻ AUSSEN-FEED ein/aus — Klick (oder O)',
};
const LAENGS = new THREE.Vector3(0, 0, 1), qNeig = new THREE.Quaternion(), NEIG_ANTEIL = 0.6, vLinks = new THREE.Vector3();
const winkelDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Blickrichtung → Kamera-Gier/Nick (Three-Kamera schaut nach −Z; rotation.y = g schaut nach (−sin g, 0, −cos g)). */
function blickWinkel(von, nach, aus) {
  const dx = nach.x - von.x, dy = nach.y - von.y, dz = nach.z - von.z;
  aus.gier = Math.atan2(-dx, -dz); aus.nick = Math.atan2(dy, Math.hypot(dx, dz));
  return aus;
}

export function erstelleBrueckenAnsicht({ bild, raum, gefecht, zentrale, cic, sende: sendeRoh, leinwand, meldung = () => {}, ton = null, turmModell = null, aussen = null }) {
  // R28 Ton: Befehle mit Klang quittieren (Wegpunkt, Priorität, Schalter) — nur, wenn angenommen
  const ALARM_NR = { gruen: 0, gelb: 1, rot: 2 };
  const sende = (b) => {
    const r = sendeRoh(b);
    if (ton && !(r && r.ok === false)) {
      if (b.art === 'route') ton.ereignis('wegpunkt'); else if (b.art === 'zielVorgabe') ton.ereignis('prio');
      else if (b.art === 'fahrt' || b.art === 'alarm') ton.ereignis('schalter');
    }
    return r;
  };
  const kamera = new THREE.PerspectiveCamera(70, 1, 0.05, 80);
  kamera.rotation.order = 'YXZ';
  // R47 Glasfront: Außenkamera am Brückenanker (nur bei Raum mit Glas); far wie die Außenansicht
  const glasblick = raum.glas ? erstelleGlasblick({ nah: raum.glas.nah ?? 5, fern: bild.camera?.far ?? 60000, nahVon: raum.glas.nahVon ?? null }) : null; // near je Bild aus nahVon
  const passeAn = () => { kamera.aspect = (leinwand.clientWidth || innerWidth) / (leinwand.clientHeight || innerHeight); kamera.updateProjectionMatrix(); };
  addEventListener('resize', passeAn); passeAn();

  // Holo-Ebene dicht über der Platte (Bildprüfung PL: 0,35 m darüber sah man sie vom Kapitänsplatz fast nur von der Kante)
  const T = raum.lagetisch, holoY = (T.platte ?? T.mitte.y - 0.35) + 0.16;
  const tisch = { mitte: new THREE.Vector3(T.mitte.x, holoY, T.mitte.z), radius: T.radius, hoehe: 0.5, platte: T.platte ?? T.mitte.y - 0.35 }; // R35: platte für den Gradring
  const lagetisch = erstelleLagetisch({ szene: raum.szene, tisch, gefecht, zentrale, sende, leinwand, kamera, meldung });
  // Sitz je Posten = Augpunkt + Blickziel. Kapitän: über den Tisch gebeugt (≈ 27° von oben) und mit V eine Draufsicht
  // (≈ 60°, wie eine Lagekarte) — WARUM eigene Punkte: aufrecht am Pult sähe er die Holo-Ebene fast nur von der Kante.
  // Blick leicht nach Steuerbord (−X) versetzt: der Tisch rückt im Bild nach links, die Tafeln rechts verdecken ihn nicht (Spieltest R24).
  // R25 (Nutzer: „am Kapitänstisch mit A und D um den Tisch bewegen“): der Sitz hängt am Winkel kapWinkel auf dem Gehbogen
  // (raum.kapitaenRing: Punkt = mitte + r·(−sin w, 0, −cos w), 0 = Heckseite, +90° = Steuerbord −X), beide Ansichten drehen mit.
  const kapSt = raum.posten.kapitaen.stand;
  const RING = raum.kapitaenRing ?? { mitte: new THREE.Vector3(T.mitte.x, 0, T.mitte.z), radius: Math.hypot(kapSt.x - T.mitte.x, kapSt.z - T.mitte.z), winkelMin: -1.75, winkelMax: 1.75 };
  // hoch: Blickziel über der Holo-Ebene — gebeugt zeigt damit Tisch UND großen Schirm (Spieltest R25: Schirm oben abgeschnitten)
  // R36 (Setbauer): Ring 2,65, Augen fest über raum.kapitaenRing.vorbeugen (sonst wandert das Auge mit dem größeren Ring nach hinten)
  const VORB = raum.kapitaenRing?.vorbeugen ?? { gebeugt: 0.45, draufsicht: 1.5 };
  const ANSICHT = [{ ab: VORB.gebeugt, auge: 2.02, seite: 0.35, vor: 0.75, hoch: 0.5 }, { ab: VORB.draufsicht, auge: 3.15, seite: 0.5, vor: 0.1, hoch: 0 }];
  let kapAnsicht = 0, kapWinkel = 0, kapV = 0, kapVoraus = 0; // R33b: Gehgeschwindigkeit (rad/s) und Blick-Vorhalt (rad)
  let schwanken = 1, kopfUhr = 0; // R33c: Regler Kopfschwanken (0..2) und eigene Uhr (läuft auch in der Pause)
  const sitzKap = { stand: new THREE.Vector3(), blick: new THREE.Vector3() };
  function rechneSitzKap() {
    if (kapAnsicht === 2) return tafeln.rahmen('kapitaen', kamera) ?? sitzKap; // Q: Blick aufs Kapitänspult
    const A = ANSICHT[kapAnsicht], ux = -Math.sin(kapWinkel), uz = -Math.cos(kapWinkel), d = Math.max(0.4, RING.radius - A.ab);
    // Bild-rechts bei Blick zur Tischmitte = (−cos w, 0, sin w); „vor“ = über die Mitte hinaus
    sitzKap.stand.set(T.mitte.x + ux * d, A.auge, T.mitte.z + uz * d);
    sitzKap.blick.set(T.mitte.x - Math.cos(kapWinkel) * A.seite - ux * A.vor, holoY + A.hoch, T.mitte.z + Math.sin(kapWinkel) * A.seite - uz * A.vor);
    return sitzKap;
  }
  // R26: Stationen = über das Pult gebeugt, so dass der Schirm mit der Tafel das Bild füllt (tafeln.rahmen)
  let nah = false;
  // R37: Seitversatz am Posten (m, + = Bild-rechts) um den Augpunkt seitBasis, den Übernehmen/G setzen
  let seit = 0, seitV = 0;
  const seitBasis = new THREE.Vector3();
  const sitzFuer = (id) => (id === 'kapitaen' ? rechneSitzKap() : (tafeln.rahmen(id, kamera, nah) ?? raum.posten[id]));
  /** G am Posten: nah an die Bedientafel ↔ Tafel + Lage-Schirm zusammen. */
  function schalteNah() {
    // R34: am Waffen-Pult drei Stufen — Gesamt → Tafel nah → Geschützkamera nah (der Arm-Monitor ist im Gesamtbild klein)
    nah = posten === 'waffen' && raum.posten.waffen?.oben?.kamera ? (nah === false ? true : nah === true ? 'kamera' : false) : !nah;
    const p = sitzFuer(posten);
    seit = seitV = 0;
    gleite(p.stand, p.blick, () => { modus = 'posten'; pos.copy(p.stand); seitBasis.copy(p.stand); blickWinkel(p.stand, p.blick, basis); kopf.gier = basis.gier; kopf.nick = basis.nick; versatz.gier = versatz.nick = 0; tafeln.zeige(tafelFuer()); });
    meldung(nah === 'kamera' ? 'Geschützkamera nah (G = zurück zum ganzen Pult)' : nah ? 'Nah an der Tafel (G = weiter)' : 'Tafel + Lage-Schirm (G = nah)');
  }
  const effekte = erstelleBrueckenEffekte({ szene: raum.szene, funken: raum.funken ?? [], rauch: raum.rauch ?? [], grenze: { ...raum.begehbar.grenze, decke: raum.decke ?? RAUM.decke } });
  const bildhoehe = () => effekte.bildhoehe?.(bild.renderer.domElement.height || innerHeight);
  addEventListener('resize', bildhoehe); bildhoehe();
  let fov = 70, fovZiel = 70, ruck = 0, schrittPhase = 0; // R33d: fovZiel = Rad-Ziel, fov gleitet hin
  const schirme = erstelleSchirme({ raum, gefecht, zentrale, sende, meldung, beiKontakt: (id) => cic.waehleKontakt?.(id), // R31: Radar-Klick am Waffen-Pult
    turmWahl: cic.turmWahl ?? null, weiseZu: cic.weiseZu ? (zielId, tuerme) => ({ ok: cic.weiseZu(zielId, tuerme) !== false }) : null }); // R32: Feuerleit-Schirm
  const tafeln = erstelleTafeln({ raum, cic });
  const ambiente = erstelleAmbiente({ raum, effekte, zentrale, ton });
  // R29: Drehregler unter der Fluglage am Navigator (Kurs, Nick, Roll → Autopilot)
  const regler = erstelleRegler({ raum, gefecht, zentrale, sende, fluglage: schirme.fluglage, meldung, ton });
  // R33e: Bugkamera auf dem rechten Piloten-Monitor (Navigator-Haube)
  const bugMesh = raum.posten.navigator?.oben?.voraus ?? null;
  const bugkamera = bugMesh ? erstelleBugkamera({ bild, gefecht, mesh: bugMesh }) : null;
  // R34 (Nutzer: „Waffentechnik-Station: neuer Bildschirm, über den man ein Geschütz auswählen und manuell feuern kann“)
  const gkMesh = raum.posten.waffen?.oben?.kamera ?? null;
  const geschuetz = gkMesh && turmModell ? erstelleGeschuetzkamera({ bild, gefecht, zentrale, mesh: gkMesh, turmModell, sende, turmWahl: cic.turmWahl ?? null, meldung, zeigerFrei: () => { eigenesLoesen = true; } }) : null;
  let ueberKamera = false; // Fadenkreuz liegt auf der Geschützkamera
  // R34 (Nutzer: „rechts einen großen Bildschirm für Außenaufnahmen, zum Ein- und Ausschalten an der Kapitänskonsole“)
  const feedMesh = raum.aussenSchirm?.mesh ?? raum.aussenSchirm ?? null; // Setbauer S1: { mesh, mitte, normal, breite, hoehe }
  const feed = feedMesh ? erstelleAussenfeed({ bild, gefecht, mesh: feedMesh }) : null;
  // R33c: digitale Glitches auf Schirmen, Pult-Tafeln und dem Holo (Knopf in gefecht.js)
  const glitch = erstelleGlitch({ leinwaende: [...(schirme.leinwaende ?? []), ...(bugkamera ? [bugkamera.leinwand] : []), ...(geschuetz ? [geschuetz.leinwand] : []), ...(feed ? [feed.leinwand] : [])], tafeln: Object.values(tafeln.tafeln ?? {}).map((t) => t.el),
    holo: lagetisch.gruppe, schilder: document.getElementById('holo-schilder') });
  const glitchLage = { alarm: 'gruen', schaden: 0, reaktor: 1 };
  addEventListener('pointerup', () => { if (regler.zieht) regler.ende(); bedienEnde(); geschuetz?.maus('los'); });
  // Tafel-Knöpfe klicken hörbar (auch die am Fadenkreuz nachgestellten Klicks)
  addEventListener('click', (e) => {
    if (!aktiv || !ton) return;
    const k = e.target?.closest?.('button'); if (!k) return;
    if (k.closest('#tafel-ebene, #tisch-tafel')) ton.ereignis('knopf', 1);
  }, true);
  // Knopf „ROUTE PLANEN“ auf dem Kapitänspult (R26) — gleiche Wirkung wie Taste R
  const navKnopf = document.createElement('button');
  navKnopf.type = 'button'; navKnopf.className = 'cic-knopf'; navKnopf.textContent = 'ROUTE PLANEN (R)';
  navKnopf.title = 'Navigationsmodus: erst dann setzt ein Klick auf den Tisch Wegpunkte';
  navKnopf.addEventListener('click', () => schalteNav());
  lagetisch.setzeNavUmschalter(() => schalteNav());
  cic.pulte?.kapitaen?.[0]?.querySelector('.cic-inhalt')?.prepend(navKnopf);
  function schalteNav(an = !lagetisch.navModus) {
    lagetisch.setzeNavModus(an);
    navKnopf.classList.toggle('an', an);
    meldung(an ? 'NAVIGATION — Klick auf den Tisch setzt Ziel, Strg+Klick hängt an, R beendet' : 'Navigation beendet — Klicks wählen nur noch Kontakte');
  }
  /** Welche Tafel sichtbar ist: am Posten die eigene; Kapitän nur in der Pult-Ansicht (Q). */
  const tafelFuer = () => (modus !== 'posten' ? null : posten === 'kapitaen' ? (kapAnsicht === 2 ? 'kapitaen' : null) : posten);
  // WARUM vorab übersetzen: sonst ruckelt das erste Betreten (eigene Szene = eigene Shader-Programme, Regel 5)
  try { bild.renderer.compile(raum.szene, kamera); } catch { /* ältere three-Versionen: übersetzt beim ersten Bild */ }

  // ---------- Anzeige-Elemente ----------
  const hinweis = document.createElement('div'); hinweis.id = 'br-hinweis'; document.body.append(hinweis);
  const ziel = document.createElement('div'); ziel.id = 'br-ziel'; document.body.append(ziel);
  const kreuz = document.createElement('div'); kreuz.id = 'br-kreuz'; document.body.append(kreuz);
  const setzeText = (e, t) => { if (e._t !== t) { e.textContent = t; e._t = t; } };
  const setzeHtml = (e, t) => { if (e._t !== t) { e.innerHTML = t; e._t = t; } };

  // ---------- Zustand ----------
  let aktiv = false, modus = 'laufen', posten = null, umsehen = false, alarmAlt = '', hinweisFuer = '';
  const pos = new THREE.Vector3().copy(raum.eingang.pos); pos.y = AUGE;
  const kopf = blickWinkel(raum.eingang.pos, raum.eingang.blick, { gier: 0, nick: 0 });
  kopf.nick = Math.max(-0.4, Math.min(0.4, kopf.nick));
  const versatz = { gier: 0, nick: 0 };              // Umsehen am Posten
  const basis = { gier: 0, nick: 0 };                // Blick aufs Pult
  const glt = { t: 1, von: new THREE.Vector3(), nach: new THREE.Vector3(), vonG: 0, vonN: 0, nachG: 0, nachN: 0, danach: null };
  const vel = new THREE.Vector2(), tasten = new Set(), fuss = new THREE.Vector3(), tonVor = new THREE.Vector3();
  let kandidat = null, zieht = false;

  // ---------- Bewegung mit Kollision (2D-Kästen) ----------
  const B = raum.begehbar;
  // R48 (E-R48-1, Setbauer; Nutzer: „ich komme nicht hoch zum Holotisch, Treppen sind versperrt“): Laufebene mit Höhe.
  // Hat der Raum begehbar.boden(x, z) (Variante C: Podest + Treppen), steht das Auge 1,7 m über dem Boden darunter
  // (beim Treppensteigen geglättet), und ein Ort ist nur frei, wenn der Boden unter dem Körper (Mitte + 8 Randpunkte im
  // Körperradius) um höchstens begehbar.stufe von der Mitte abweicht — Stufen 0,15 m gehen, die 0,6-m-Podestkante nicht.
  // Räume ohne boden (A, B) laufen wie vorher (feste Augenhöhe, keine Bodenprüfung). Regel in grafik/bruecke/laufebene.js
  // (dieselbe Funktion prüft tests/bruecke.mjs).
  const LE = laufebene(B, RADIUS), BODEN = LE.boden, frei = LE.frei;
  let augeY = AUGE;
  if (BODEN) { augeY = LE.auge(pos.x, pos.z); pos.y = augeY; }
  /** R48: Auge sofort auf den Boden unter pos setzen (Aufstehen, Springen) — nur mit boden. */
  function setzeAuge() { if (BODEN) { augeY = LE.auge(pos.x, pos.z); pos.y = augeY; } }
  function laufe(dt) {
    let vx = 0, vz = 0;
    for (const c of tasten) { const l = LAUFTASTEN[c]; if (l) { vx += l[0]; vz += l[1]; } }
    const len = Math.hypot(vx, vz), v = tasten.has('ShiftLeft') || tasten.has('ShiftRight') ? TEMPO.laufen : TEMPO.gehen;
    // vor/zurück entlang der Blickrichtung (Gier), seitlich quer dazu
    const sg = Math.sin(kopf.gier), cg = Math.cos(kopf.gier);
    let wx = 0, wz = 0;
    if (len > 0) { vx /= len; vz /= len; wx = (-sg * vz + cg * vx) * v; wz = (-cg * vz - sg * vx) * v; }
    const k = Math.min(1, TEMPO.anlauf * dt);
    vel.x += (wx - vel.x) * k; vel.y += (wz - vel.y) * k;
    const nx = pos.x + vel.x * dt, nz = pos.z + vel.y * dt;
    if (frei(nx, pos.z)) pos.x = nx; else vel.x = 0;
    if (frei(pos.x, nz)) pos.z = nz; else vel.y = 0;
    if (BODEN) { augeY = LE.augeNach(augeY, pos.x, pos.z, dt); pos.y = augeY; }
    // Schrittphase (R25, Nutzer: „beim Laufen ein leichtes Kamerawackeln“): 1,8 Schritte/s beim Gehen
    const alt = Math.floor(schrittPhase / Math.PI);
    schrittPhase += Math.hypot(vel.x, vel.y) / TEMPO.gehen * 1.8 * Math.PI * dt;
    if (ton && Math.floor(schrittPhase / Math.PI) !== alt) { fuss.set(pos.x, (BODEN ? BODEN(pos.x, pos.z) : 0) + 0.05, pos.z); ton.ereignis('schritt', Math.min(1, 0.6 + 0.3 * Math.hypot(vel.x, vel.y) / TEMPO.gehen), fuss); }
  }
  const POSTEN_IDS = Object.keys(raum.posten), wTmp = { gier: 0, nick: 0 }; // fest — Befund Prüfer R24 (Soll 6)
  function sucheKandidat() {
    let best = null, bestD = NAH.abstand;
    for (const id of POSTEN_IDS) {
      const p = raum.posten[id];
      let d = Math.hypot(p.stand.x - pos.x, p.stand.z - pos.z), blickZiel = p.blick;
      if (id === 'kapitaen') {
        // Befund Prüfer R25 (Soll 1): am ganzen Bogen um den Tisch einsteigen, nicht nur am Heck (±36°)
        const w = Math.atan2(-(pos.x - T.mitte.x), -(pos.z - T.mitte.z));
        if (w >= RING.winkelMin && w <= RING.winkelMax) { d = Math.min(d, Math.abs(Math.hypot(pos.x - T.mitte.x, pos.z - T.mitte.z) - RING.radius)); blickZiel = T.mitte; }
      }
      if (d > bestD) continue;
      const w = blickWinkel(pos, blickZiel, wTmp);
      if (Math.abs(winkelDiff(w.gier, kopf.gier)) > NAH.winkel) continue;
      best = id; bestD = d;
    }
    return best;
  }

  // ---------- Posten ----------
  const lenktSelbst = () => {
    if (posten !== 'navigator' || modus !== 'posten') return false;
    const Rt = zentrale.zustand.route, N = zentrale.zustand.navigator;
    return !(Rt && Rt.folgt && Rt.anzahl > 0) && !N.kursAktiv;
  };
  // R31 (Nutzer: „ab einer gewissen Schadensstufe bitte eine Licht-Sirene auslösen, rot, die sich dreht“): an, sobald der
  // Rumpf unter SIRENE_AB.rumpf fällt ODER ein Bereich ausgefallen ist (stufe 2); aus erst über rumpf + huelle (kein Flattern)
  const SIRENE_AB = { rumpf: 0.5, huelle: 0.05 };
  let sireneAn = false;
  function sireneSoll(jetzt) {
    const z = gefecht.schiff.z, hp = z.hp / (gefecht.welt.werte.hpMax || 1);
    let ausgefallen = false; for (const b of zentrale.zustand.bereiche) if (b.stufe === 2) { ausgefallen = true; break; }
    if (z.zerstoert || ausgefallen || hp < SIRENE_AB.rumpf) return true;
    return jetzt && hp < SIRENE_AB.rumpf + SIRENE_AB.huelle;
  }
  /** Ist-Rolle des Schiffs gegen die Welt-Waagerechte (rad, + = Backbord tiefer): z.neigung (Flugsystem R27) oder aus rot. */
  function neigung() {
    const z = gefecht.schiff.z;
    if (Number.isFinite(z.neigung)) return z.neigung;
    const q = z.rot; if (!q) return 0;
    const ly = 2 * (q.x * q.y + q.w * q.z); // Welt-Höhe der Backbord-Achse (+X lokal)
    return -Math.asin(Math.max(-1, Math.min(1, ly)));
  }
  function gleite(nachPos, nachBlick, danach) {
    glt.t = 0; glt.von.copy(pos); glt.nach.copy(nachPos);
    glt.vonG = kopf.gier + versatz.gier; glt.vonN = kopf.nick + versatz.nick;
    const w = blickWinkel(nachPos, nachBlick, { gier: 0, nick: 0 });
    glt.nachG = glt.vonG + winkelDiff(w.gier, glt.vonG); glt.nachN = w.nick;
    glt.danach = danach; modus = 'gleiten';
  }
  // Befund Prüfer R24 (Soll 3): beim Übernehmen gehaltene Tasten erst nach neuem Drücken als Flugtaste durchlassen —
  // sonst gäbe die Auto-Wiederholung eines gehaltenen W am Navigator (Ruder von Hand) ungewollt Schub
  const gesperrt = new Set();
  function uebernehme(id) {
    nah = false; // R34 Spieltest: G-Stufen beginnen an jedem Posten beim ganzen Pult
    if (id === 'kapitaen') {
      // am Tisch dort einsteigen, wo man steht (nächster Winkel auf dem Gehbogen)
      kapWinkel = Math.max(RING.winkelMin, Math.min(RING.winkelMax, Math.atan2(-(pos.x - T.mitte.x), -(pos.z - T.mitte.z))));
    }
    const p = sitzFuer(id);
    for (const c of tasten) gesperrt.add(c);
    tasten.clear(); vel.set(0, 0); seit = seitV = 0;
    // R27: Zeigerfang bleibt — am Posten wird das Fadenkreuz zum Mauszeiger (zeiger.js)
    zeiger.mitte();
    gleite(p.stand, p.blick, () => {
      modus = 'posten'; posten = id; pos.copy(p.stand); seitBasis.copy(p.stand);
      // R33: am Kapitänstisch KEIN Zeigerfang — echter (unsichtbarer) Mauszeiger + Fadenkreuz, Klicks nativ (zeiger.js FREI).
      // Ersetzt den R28-Kniff „Fadenkreuz auf die Tischmitte setzen“ (der war nur unter Fang nötig).
      if (id === 'kapitaen') gibZeigerFrei();
      blickWinkel(p.stand, p.blick, basis); kopf.gier = basis.gier; kopf.nick = basis.nick; versatz.gier = versatz.nick = 0;
      cic.zeigePosten(id);
      tafeln.zeige(tafelFuer());
      lagetisch.setzeEingabe(id === 'kapitaen' && kapAnsicht !== 2);
      meldung(STATIONEN[id] + ' übernommen');
      ton?.ereignis('posten', 1, p.stand);
    });
  }
  /** R27 (Nutzer: „am Kapitänstisch per Hover-Klick schnell zu den Stationen springen“): vom Posten direkt zum nächsten. */
  function springe(id) {
    if (modus === 'gleiten') return;
    if (modus === 'posten') {
      if (id === posten) return;
      if (tafeln.wurzel.contains(document.activeElement)) document.activeElement.blur();
      cic.zeigePosten(null); lagetisch.setzeEingabe(false); umsehen = false;
      tafeln.zeige(null); if (lagetisch.navModus) schalteNav(false);
      if (kapAnsicht === 2) kapAnsicht = 0;
      fov = fovZiel = 70; kamera.fov = fov; kamera.updateProjectionMatrix();
      kopf.gier += versatz.gier; kopf.nick += versatz.nick; versatz.gier = versatz.nick = 0;
      posten = null; modus = 'laufen'; seit = seitV = 0;
    }
    setzeSprung(null);
    uebernehme(id);
  }
  /** V: gebeugt ↔ Draufsicht · Q: Kapitänspult ↔ zurück (R26). */
  function wechsleAnsicht(ziel = kapAnsicht === 1 ? 0 : 1) {
    kapAnsicht = ziel;
    if (tafeln.wurzel.contains(document.activeElement)) document.activeElement.blur(); // R28: Fokus nicht im Pult lassen
    const p = rechneSitzKap();
    lagetisch.setzeEingabe(false); tafeln.zeige(null);
    gleite(p.stand, p.blick, () => {
      modus = 'posten'; pos.copy(p.stand);
      blickWinkel(p.stand, p.blick, basis); kopf.gier = basis.gier; kopf.nick = basis.nick; versatz.gier = versatz.nick = 0;
      lagetisch.setzeEingabe(kapAnsicht !== 2);
      tafeln.zeige(tafelFuer());
    });
  }
  function stehAuf() {
    if (modus !== 'posten') return;
    const id = posten;
    if (tafeln.wurzel.contains(document.activeElement)) document.activeElement.blur(); // Prüfer R27 (Muss 1)
    // zurück auf den Boden vor dem Pult (der Kapitäns-Sitz liegt über dem Tisch)
    const st = raum.posten[id].stand;
    const rx = T.mitte.x - Math.sin(kapWinkel) * RING.radius, rz = T.mitte.z - Math.cos(kapWinkel) * RING.radius;
    if (id === 'kapitaen' && frei(rx, rz)) { pos.x = rx; pos.z = rz; }
    else if (frei(st.x, st.z)) { pos.x = st.x; pos.z = st.z; }
    setzeAuge(); // R48: auf dem Podest 0,6 + 1,7 m
    fov = fovZiel = 70; kamera.fov = fov; kamera.updateProjectionMatrix();
    cic.zeigePosten(null); lagetisch.setzeEingabe(false); umsehen = false;
    tafeln.zeige(null); if (lagetisch.navModus) schalteNav(false);
    if (kapAnsicht === 2) kapAnsicht = 0;
    kopf.gier = basis.gier + versatz.gier; kopf.nick = Math.max(-0.5, Math.min(0.5, basis.nick + versatz.nick));
    versatz.gier = versatz.nick = 0;
    posten = null; modus = 'laufen'; seit = seitV = 0;
    tasten.clear();
    meldung(STATIONEN[id] + ' verlassen');
    ton?.ereignis('aufstehen', 1, pos);
  }

  // ---------- Tasten (Einfang-Phase, siehe REGEL) ----------
  // Nur Textfelder (Befund Prüfer R24, Soll 2: ein fokussierter Energie-Schieber schluckte sonst E/Esc)
  const TEXT = new Set(['text', 'search', 'number']);
  const DURCHLASSEN = new Set(['F8', 'Backquote', 'KeyM', 'KeyP', 'F9']); // Seiten-Tasten des Gefechtstests (gefecht.js, konsole.js; R33b P = Pause, F9 = Bildrauschen)
  const istFeld = (t) => (t instanceof HTMLInputElement && TEXT.has(t.type)) || t instanceof HTMLTextAreaElement;
  function taste(e) {
    if (!aktiv || e.code === 'Tab') return;
    // R30 (Nutzer: „ich kann per F8 nicht das CIC wechseln“): globale Tasten und alles in der Konsole durchlassen —
    // WARUM: taste() hängt in der Einfang-Phase am window und ist VOR den Lauschern in gefecht.js/konsole.js angemeldet;
    // das stopImmediatePropagation() unten schluckte F8 (CIC-Variante), ^ (Konsole), M (Ton) und sogar Enter im Konsolen-Feld
    if (DURCHLASSEN.has(e.code) || e.target?.closest?.('#konsole')) return;
    if (e.code === 'Escape' && document.getElementById('konsole')?.classList.contains('an')) return; // R31: Esc schließt erst das Cheat-Menü
    const runter = e.type === 'keydown';
    // Fokus nur in der Tafel behalten, die gerade bedienbar ist (R28) — sonst Fokus weg und die Taste normal verarbeiten
    const ae = document.activeElement;
    if (ae && ae !== document.body && tafeln.wurzel.contains(ae)) {
      const bed = modus === 'posten' && tafeln.sichtbar ? tafeln.tafeln[tafeln.sichtbar]?.el : null;
      if (!bed || !bed.contains(ae)) ae.blur();
    }
    if (istFeld(e.target) && document.activeElement === e.target) {
      if (runter && e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
      e.stopImmediatePropagation(); // Tippen: Zeichen kommen an (kein preventDefault), Flug/Flak/Menü nicht
      return;
    }
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault(); // WARUM: sonst springt der Fokus beim Loslassen in die Menüleiste des Browsers
      if (modus === 'posten' && umsehen !== runter) {
        umsehen = runter; lagetisch.setzeEingabe(!umsehen && posten === 'kapitaen');
        // R31 (Nutzer: „immer den Cursor in der Mitte des Bildschirms zentrieren, wenn man Alt gedrückt hält“)
        if (umsehen) zeiger.mitte(); else versatz.gier = umPi(versatz.gier);
        // R33b: am Kapitänstisch auch beim Umsehen KEIN Fang (Nutzer: „wenn ich R deaktiviere, habe ich keinen Mauscursor
        // mehr“ — ein verspätet greifender Fang blieb am Tisch hängen). 360° über den Bildrand, siehe aktualisiere().
      }
      e.stopImmediatePropagation(); return;
    }
    const selbst = lenktSelbst();
    if (!runter) { if (posten === 'waffen' && geschuetz?.taste(e.code, 'keyup')) e.stopImmediatePropagation(); tasten.delete(e.code); gesperrt.delete(e.code); lagetisch.beiTaste(e); return; } // keyup immer durch (eingabe.js braucht es)
    if (gesperrt.has(e.code)) { if (!e.repeat) gesperrt.delete(e.code); else { e.stopImmediatePropagation(); return; } }
    // Schieber/Knöpfe der Tafeln nicht fokussiert lassen — sonst bedient die Leertaste/Pfeile sie statt des Spiels
    if (document.activeElement instanceof HTMLInputElement && !istFeld(document.activeElement)) document.activeElement.blur();
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (modus === 'posten') stehAuf(); else if (document.pointerLockElement) document.exitPointerLock();
      return;
    }
    if (modus === 'posten' && selbst && FLUGTASTEN.has(e.code)) return; // Navigator fliegt von Hand: durchlassen
    e.stopImmediatePropagation();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (modus === 'laufen') {
      tasten.add(e.code);
      if (e.code === INTERAKTION && kandidat) uebernehme(kandidat);
    } else if (modus === 'posten') {
      if (e.code === INTERAKTION) { stehAuf(); zeiger.fange(); } // R33: vom Kapitänstisch aus war der Zeiger frei — im Laufen wieder fangen
      else if (posten === 'waffen' && geschuetz?.taste(e.code, 'keydown')) { /* R34: H, Leertaste, ←/→, Y behandelt */ }
      else if (posten !== 'kapitaen' && e.code === 'KeyG') schalteNah();
      else if (posten === 'kapitaen' && e.code === 'KeyV') wechsleAnsicht();
      else if (posten === 'kapitaen' && e.code === 'KeyQ') wechsleAnsicht(kapAnsicht === 2 ? 0 : 2);
      else if (posten === 'kapitaen' && e.code === 'KeyR') schalteNav();
      else if (posten === 'kapitaen' && e.code === 'KeyO') schalteFeed(); // R34 Außen-Feed
      else if (posten === 'kapitaen' && (e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
        tasten.add(e.code);
        if (e.code.startsWith('Shift')) lagetisch.beiTaste(e); // Umschalt-Zustand des Tisches weiter mitführen
      }
      else if (posten === 'kapitaen' && (e.code === 'KeyW' || e.code === 'KeyS')) fahrtStufe(e.code === 'KeyW' ? 1 : -1);
      // R37: an den übrigen Posten A/D = seitlich vor dem Pult gehen. Navigator „Ruder von Hand“ ist oben schon durchgelassen
      // (dort bleibt A/D Gieren); am Waffen-Pult gehören ←/→ dem Geschütz — darum nur A/D, nicht die Pfeile
      else if (e.code === 'KeyA' || e.code === 'KeyD') tasten.add(e.code);
      else lagetisch.beiTaste(e);
    }
  }
  addEventListener('keydown', taste, true);
  addEventListener('keyup', taste, true);
  // Befund Prüfer R24 (Soll 1): nach Alt+Tab kommt das Alt-Keyup nie an → hier ALLES zurückstellen, was Alt abschaltet
  addEventListener('blur', () => {
    tasten.clear(); gesperrt.clear(); umsehen = false; zieht = false; versatz.gier = umPi(versatz.gier);
    if (modus === 'posten') lagetisch.setzeEingabe(posten === 'kapitaen');
  });

  /** R25 (Nutzer: „an der Captain-Station muss ich beim Navigieren auch den Schub einstellen“): W/S = Fahrtstufe ±1. */
  function fahrtStufe(d) {
    const N = zentrale.zustand.navigator, jetzt = N.fahrtAktiv ? N.stufe : 0;
    // Kann R25: S hält bei „Halt“ an — „Zurück“ nur über den Knopf (sonst fährt ein S zu viel rückwärts)
    const neu = Math.max(jetzt < 0 ? -1 : 0, Math.min(3, jetzt + d));
    if (N.fahrtAktiv && neu === jetzt) return;
    const r = sende({ station: 'navigator', art: 'fahrt', stufe: neu });
    if (r && r.ok === false) meldung('Fahrt abgewiesen: ' + r.grund); else meldung('Fahrt: ' + FAHRTSTUFEN[neu + 1].name.toUpperCase());
  }
  // Rad am Posten = Kamera-Zoom (Bildwinkel) — R25 (Nutzer: „per Scrollen auch etwas zoomen“).
  // R27 (Nutzer: „wenn man Alt drückt, frei schaut und hereinzoomt, will der Browser die Seite verlassen“): das Rad geht in
  // der Brücke NIE an den Browser (Alt/Umschalt+Rad = Verlauf zurück/vor in manchen Browsern; Kipp-Rad = Wischgeste).
  addEventListener('wheel', (e) => {
    if (!aktiv) return;
    e.preventDefault();
    if (modus !== 'posten' || !e.deltaY) return;
    if (posten === 'waffen' && geschuetz && ueberKamera) { geschuetz.rad(e.deltaY, e.shiftKey); return; } // R34: Rad = Zünder, Umschalt = Tele
    if (posten === 'navigator' && regler.hoverI >= 0) { regler.rad(regler.hoverI, e.deltaY, e.shiftKey); zeigeReglerSchild(regler.hoverI, zeiger.gefangen ? zeiger.x : e.clientX, zeiger.gefangen ? zeiger.y : e.clientY); return; }
    // Befund Prüfer R27 (Soll 1): über einer überlaufenden Tafel scrollt das Rad die Tafel
    const px = zeiger.gefangen ? zeiger.x : e.clientX, py = zeiger.gefangen ? zeiger.y : e.clientY;
    const tafel = document.elementFromPoint(px, py)?.closest?.('.cic-schirmtafel.bedienbar');
    if (tafel && tafel.scrollHeight > tafel.clientHeight + 2) { tafel.scrollTop += e.deltaY; return; }
    // R33d (Nutzer: „das Hereinzoomen smoother machen, aktuell sehr zackig“): das Rad setzt nur das Ziel (stufenlos nach deltaY,
    // auch für Touchpads), aktualisiere() gleitet hin
    const d = Math.max(-300, Math.min(300, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY));
    fovZiel = Math.max(28, Math.min(75, fovZiel * Math.exp(d * 0.0008)));
  }, { passive: false, capture: true });

  // ---------- Zeiger (R27) + Sprung zu Stationen ----------
  // R33: am Kapitänsposten (alle Ansichten) ohne Zeigerfang — siehe zeiger.js „FREI“
  const tischFrei = () => aktiv && modus === 'posten' && posten === 'kapitaen';
  const zeiger = erstelleZeiger({ leinwand, istAktiv: () => aktiv, imPosten: () => modus === 'posten', umsehen: () => umsehen, beiLeinwand, frei: tischFrei });
  /** Zeigerfang lösen, ohne dass das als „aufstehen“ gilt (pointerlockchange prüft eigenesLoesen). */
  function gibZeigerFrei() { if (document.pointerLockElement) { eigenesLoesen = true; document.exitPointerLock(); } }
  const sprungSchild = document.createElement('div'); sprungSchild.id = 'br-sprung'; document.body.append(sprungSchild);
  let sprung = null;
  /** Schild am Fadenkreuz über einem Drehregler (R29). */
  function zeigeReglerSchild(i, x, y) {
    if (i < 0) return;
    sprung = '__regler'; tafeln.markiere(null); zeiger.zeigeZiel(true);
    sprungSchild.classList.add('an');
    setzeHtml(sprungSchild, '⟲ ' + regler.text(i) + ' — Rad 5° (Umschalt fein 1°) · ziehen · Rechtsklick = zurück');
    sprungSchild.style.transform = 'translate(' + Math.round(x + 16) + 'px,' + Math.round(y + 12) + 'px)';
  }
  function setzeSprung(id, x = 0, y = 0) {
    if (id !== sprung) {
      sprung = id;
      sprungSchild.classList.toggle('an', !!id);
      if (id) setzeHtml(sprungSchild, '▶ ' + (id === 'kapitaen' && posten !== 'kapitaen' ? 'KAPITÄN · LAGETISCH' : id === 'kapitaen' ? 'KAPITÄNSPULT' : STATIONEN[id].toUpperCase()) + ' — Klick');
      tafeln.markiere(id); zeiger.zeigeZiel(!!id);
    }
    if (id) sprungSchild.style.transform = 'translate(' + Math.round(x + 16) + 'px,' + Math.round(y + 12) + 'px)';
  }
  // ---------- R34 Bedienelemente (Setbauer S1: posten.<id>.bedien.<name> = { setze, wert, art, min, max, rasten, mitte, achse, weg, treffer }) ----------
  // Nutzer: „Pilot hat einen Schubregler, der sich auch bewegt bzw. bedient werden kann, um Schub anzupassen“ (Rasten = Fahrtstufen).
  // Griffe FOLGEN dem Sim-Zustand (W/S, Kapitän, Tafel) und lassen sich mit der Maus ziehen; beim Loslassen rastet der Hebel ein
  // und der Befehl geht raus. Kippschalter: Klick.
  const ENERGIE_ACHSEN = ['antrieb', 'waffen', 'reparatur'];
  const bedienAn = (id) => raum.posten[id]?.bedien ?? null;
  let bedienZug = null; // { id, name, b, sx, sy, vx, vy, w0, l2 }
  const _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _a = { x: 0, y: 0 }, _e = { x: 0, y: 0 };
  function bildPx(v, aus) {
    const r = leinwand.getBoundingClientRect();
    _p1.copy(v).project(kamera); aus.x = r.left + (_p1.x + 1) / 2 * r.width; aus.y = r.top + (1 - _p1.y) / 2 * r.height; return aus;
  }
  /** Sim-Zustand → Griffstellung (jedes Bild, außer dem Griff, der gerade gezogen wird). */
  function bedienFolgen() {
    const Z = zentrale.zustand;
    const stelle = (id, name, w) => { const b = bedienAn(id)?.[name]; if (b && !(bedienZug && bedienZug.b === b) && Math.abs((b.wert ?? 0) - w) > 1e-4) b.setze(w); };
    stelle('navigator', 'schub', Math.max(-0.25, Math.min(1, gefecht.schiff.z.hebel ?? 0)));
    stelle('waffen', 'reichweite', Z.waffen.reichweite ?? 2500); // Setbauer: Schieber in Metern (1000 … 6000)
    for (const a of ENERGIE_ACHSEN) stelle('technik', a, (Z.energie[a] ?? 0) / 100);
    stelle('kapitaen', 'feed', feed?.an ? 1 : 0);
  }
  function schalteFeed(an = !feed?.an) {
    if (!feed) return;
    feed.setze(an); bedienAn('kapitaen')?.feed?.setze(an ? 1 : 0); ton?.ereignis('schalter');
    meldung('Außen-Feed ' + (an ? 'EIN' : 'AUS'));
  }
  /** Griff losgelassen / Schalter umgelegt → Befehl. */
  function bedienAus(id, name, b) {
    const w = b.wert ?? 0;
    if (id === 'navigator' && name === 'schub') {
      let best = FAHRTSTUFEN[0]; for (const f of FAHRTSTUFEN) if (Math.abs(f.hebel - w) < Math.abs(best.hebel - w)) best = f;
      b.setze(best.hebel);
      const r = sende({ station: 'navigator', art: 'fahrt', stufe: best.stufe });
      meldung(r && r.ok === false ? 'Fahrt abgewiesen: ' + r.grund : 'Schubhebel: ' + best.name.toUpperCase());
    } else if (id === 'waffen' && name === 'reichweite') {
      const m = Math.round(w / 100) * 100;
      const r = sende({ station: 'waffen', art: 'reichweite', m });
      meldung(r && r.ok === false ? 'Reichweite abgewiesen: ' + r.grund : 'Flak-Reichweite ' + (m / 1000).toFixed(1).replace('.', ',') + ' km');
    } else if (id === 'technik' && ENERGIE_ACHSEN.includes(name)) {
      // ein Schieber gezogen: der Rest verteilt sich anteilig auf die anderen zwei (Summe 100)
      const E = zentrale.zustand.energie, neu = Math.round(Math.max(0, Math.min(100, w * 100)));
      const andere = ENERGIE_ACHSEN.filter((a) => a !== name), rest = 100 - neu, summe = andere.reduce((x, a) => x + E[a], 0);
      const e = { [name]: neu };
      e[andere[0]] = summe > 0 ? Math.round(rest * E[andere[0]] / summe) : Math.round(rest / 2);
      e[andere[1]] = rest - e[andere[0]];
      const r = sende({ station: 'technik', art: 'energie', antrieb: e.antrieb, waffen: e.waffen, reparatur: e.reparatur });
      meldung(r && r.ok === false ? 'Energie abgewiesen: ' + r.grund : 'Energie: Antrieb ' + e.antrieb + ' · Waffen ' + e.waffen + ' · Reparatur ' + e.reparatur);
    } else if (id === 'kapitaen' && name === 'feed') schalteFeed(w > 0.5);
  }
  function bedienDruck(w, x, y) {
    const b = w.b;
    if (b.art === 'kipp') { b.setze((b.wert ?? 0) > 0.5 ? 0 : 1); bedienAus(w.id, w.name, b); return true; }
    // Zugrichtung im Bild: Mitte und Mitte + achse · weg projizieren → Pixel je ganzem Weg
    bildPx(b.mitte, _a); bildPx(_p2.copy(b.mitte).addScaledVector(b.achse, b.weg), _e);
    const vx = _e.x - _a.x, vy = _e.y - _a.y;
    bedienZug = { id: w.id, name: w.name, b, sx: x, sy: y, vx, vy, w0: b.wert ?? 0, l2: Math.max(1, vx * vx + vy * vy) };
    return true;
  }
  function bedienZiehe(x, y) {
    const z = bedienZug, b = z.b, lo = b.min ?? 0, hi = b.max ?? 1;
    const anteil = ((x - z.sx) * z.vx + (y - z.sy) * z.vy) / z.l2; // Anteil am ganzen Weg
    b.setze(Math.max(lo, Math.min(hi, z.w0 + anteil * (hi - lo))));
    // R38 (Nutzer: „wenn ich die Reichweite der Flak einstelle, soll sich der Radius auf allen Bildschirmen in Echtzeit
    // aktualisieren“): schon beim Ziehen senden — nur bei neuem 100-m-Wert und höchstens alle 80 ms (Befehlsschlange 32)
    if (z.id === 'waffen' && z.name === 'reichweite') {
      const m = Math.round((b.wert ?? 0) / 100) * 100, jetzt = performance.now();
      if (m !== z.gesendet && jetzt - (z.gesendetZeit ?? 0) >= 80) { z.gesendet = m; z.gesendetZeit = jetzt; sende({ station: 'waffen', art: 'reichweite', m }); }
    }
  }
  function bedienEnde() { if (!bedienZug) return; const z = bedienZug; bedienZug = null; bedienAus(z.id, z.name, z.b); }
  const strahl = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3(), tischEbene = new THREE.Plane(new THREE.Vector3(0, 1, 0), -holoY);
  const lageMeshes = [], lageVon = new Map(), lageTreffer = [], reglerTreffer = [];
  for (const id of POSTEN_IDS_ALLE()) { const m = raum.posten[id].lage; if (m) { lageMeshes.push(m); lageVon.set(m, id); } }
  function POSTEN_IDS_ALLE() { return Object.keys(raum.posten); }
  /** Huelle je Station (Setbauer R27); Ersatz: Kasten um den Schirm bis zum Boden. */
  const huellen = {};
  for (const id of POSTEN_IDS_ALLE()) {
    const p = raum.posten[id];
    if (p.huelle) { huellen[id] = p.huelle; continue; }
    if (!p.schirm) continue;
    const b = new THREE.Box3().setFromObject(p.schirm); b.min.y = 0.6; b.expandByScalar(0.25); huellen[id] = b;
  }
  function strahlBei(x, y) {
    const r = leinwand.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    strahl.setFromCamera(ndc, kamera);
    return strahl.ray;
  }
  /** Was liegt unter (x, y)? → { art: 'lage', id, u, v } | { art: 'station', id } | null (Tisch/Leere → Lagetisch). */
  const was = { art: '', id: '', u: 0, v: 0 };
  function trifft(x, y) {
    const ray = strahlBei(x, y);
    let best = Infinity, art = null, id = null;
    // eigener Lage-Schirm (UV)
    if (lageMeshes.length) {
      lageTreffer.length = 0;
      const h = strahl.intersectObjects(lageMeshes, false, lageTreffer)[0];
      if (h && lageVon.get(h.object) === posten && h.uv) { best = h.distance; art = 'lage'; id = posten; was.u = h.uv.x; was.v = h.uv.y; }
    }
    // R34: Bedienelemente des eigenen Postens (Treffer-Kasten umfasst den ganzen Weg)
    const bed = bedienAn(posten);
    if (bed && !(posten === 'kapitaen' && kapAnsicht !== 2)) {
      for (const name in bed) {
        const b = bed[name];
        if (!b.treffer || !ray.intersectBox(b.treffer, hitP)) continue;
        const d = hitP.distanceTo(ray.origin);
        if (d < best) { best = d; art = 'bedien'; id = posten; was.name = name; was.b = b; }
      }
    }
    // R34: Geschützkamera am Waffen-Posten (UV wie der Lage-Schirm)
    if (posten === 'waffen' && gkMesh) {
      lageTreffer.length = 0;
      const h = strahl.intersectObject(gkMesh, false, lageTreffer)[0];
      if (h && h.distance < best && h.uv) { best = h.distance; art = 'kamera'; id = posten; was.u = h.uv.x; was.v = h.uv.y; }
    }
    // R29: Drehregler am Navigator
    if (posten === 'navigator' && regler.meshes.length) {
      reglerTreffer.length = 0;
      const h = strahl.intersectObjects(regler.meshes, true, reglerTreffer)[0];
      if (h && h.distance < best) { let o = h.object, i = -1; while (o && (i = regler.index(o)) < 0) o = o.parent; if (i >= 0) { best = h.distance; art = 'regler'; id = posten; was.i = i; } }
    }
    // Tisch: als Kapitän gehört er dem Lagetisch, sonst ist er ein Sprungziel
    let tTisch = Infinity;
    if (ray.intersectPlane(tischEbene, hitP) && Math.hypot(hitP.x - T.mitte.x, hitP.z - T.mitte.z) <= T.radius + 0.15) tTisch = hitP.distanceTo(ray.origin);
    if (tTisch < best) { best = tTisch; art = posten === 'kapitaen' ? null : 'station'; id = posten === 'kapitaen' ? null : 'kapitaen'; }
    for (const sid in huellen) {
      if (sid === posten && sid !== 'kapitaen') continue;
      if (sid === 'kapitaen' && posten === 'kapitaen' && kapAnsicht === 2) continue;
      if (!ray.intersectBox(huellen[sid], hitP)) continue;
      const d = hitP.distanceTo(ray.origin);
      if (d < best - 0.05) { best = d; art = 'station'; id = sid; }
    }
    if (!art) return null;
    // Kapitänspult als Kapitän = Q-Ansicht, sonst Station übernehmen
    was.art = art; was.id = id; was.d = best;
    return was;
  }
  function beiLeinwand(art, x, y, taste, mods) {
    if (!aktiv || modus !== 'posten') return false;
    if (posten === 'kapitaen' && lagetisch.navModus) { if (sprung) setzeSprung(null); return false; } // R28: Planen hat Vorrang
    if (umsehen && art === 'bewegung') { setzeSprung(null); return false; }
    if (art === 'bewegung' && regler.zieht) { regler.ziehe(x); zeigeReglerSchild(regler.hoverI, x, y); return true; }
    if (art === 'bewegung' && bedienZug) { bedienZiehe(x, y); return true; } // R34
    const w = trifft(x, y);
    if (art === 'bewegung' && w && w.art === 'regler') { regler.hover(w.i); zeigeReglerSchild(w.i, x, y); return true; }
    if (art === 'bewegung') regler.hover(-1);
    if (w && w.art === 'bedien') { // R34
      if (art === 'bewegung') {
        sprung = '__bedien'; tafeln.markiere(null); zeiger.zeigeZiel(true); sprungSchild.classList.add('an');
        setzeHtml(sprungSchild, BEDIEN_TEXT[w.name] ?? w.name);
        sprungSchild.style.transform = 'translate(' + Math.round(x + 16) + 'px,' + Math.round(y + 12) + 'px)';
        return true;
      }
      if (art === 'druck' && taste === 0) return bedienDruck(w, x, y);
    }
    if (art === 'druck' && w && w.art === 'regler') { if (taste === 0) regler.start(w.i, x); else if (taste === 2) regler.zurueck(w.i); return true; }
    // R34 Geschützkamera: Zeiger richtet, Taste = Feuer / Übernehmen, Rechtsklick = Automatik
    if (geschuetz) {
      const drauf = !!(w && w.art === 'kamera');
      if (art === 'bewegung') {
        if (drauf) { ueberKamera = true; setzeSprung(null); geschuetz.maus('bewegung', w.u, w.v); return true; }
        if (ueberKamera) { ueberKamera = false; geschuetz.maus('bewegung', null, null); }
      } else if (art === 'druck' && drauf) return geschuetz.maus('druck', w.u, w.v, taste);
    }
    if (art === 'bewegung') {
      setzeSprung(w && w.art === 'station' ? w.id : null, x, y);
      if (w && w.art === 'lage') schirme.zeiger?.(w.id, w.u, w.v);
      else schirme.zeiger?.(posten, null, null);
      return !!(w && w.art === 'station');
    }
    if (art === 'druck') {
      if (!w) return false;
      if (w.art === 'lage') return !!schirme.klick?.(w.id, w.u, w.v, taste, mods, { truppNr: cic.truppWahl });
      if (taste !== 0) return true;
      if (w.id === 'kapitaen' && posten === 'kapitaen') wechsleAnsicht(2); else springe(w.id);
      return true;
    }
    return false;
  }
  // Ohne Zeigerfang (Alt+Tab, Fang abgelehnt): dieselbe Logik mit dem Browser-Zeiger, VOR dem Lagetisch
  leinwand.addEventListener('pointermove', (e) => { if (e.isTrusted && !zeiger.gefangen) beiLeinwand('bewegung', e.clientX, e.clientY, -1, {}); }, true);
  leinwand.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted || zeiger.gefangen || !aktiv) return;
    if (modus === 'posten' && beiLeinwand('druck', e.clientX, e.clientY, e.button, { strg: e.ctrlKey, umschalt: e.shiftKey })) e.stopImmediatePropagation();
    // R27: ab jetzt wieder das Fadenkreuz — R33: nicht am Kapitänsposten; nach einem Sprung (gleiten) zum nächsten Posten schon
    if ((modus === 'posten' || modus === 'gleiten') && !tischFrei()) zeiger.fange(e);
  }, true);

  addEventListener('pointerup', (e) => {
    if (e.isTrusted && aktiv && modus === 'posten' && !tischFrei() && !zeiger.gefangen && e.button === 0 && !istFeld(document.activeElement)) zeiger.fange(e);
  });
  // ---------- Maus ----------
  leinwand.addEventListener('pointerdown', (e) => {
    if (!aktiv || modus !== 'laufen' || e.button !== 0) return;
    // R27: Fadenkreuz auf einer Station (Laufen) → Klick übernimmt sie
    if (zeiger.gefangen && laufSprung) { uebernehme(laufSprung); return; }
    // Zeiger fangen (Maus = Kopf); WARUM zusätzlich Ziehen: im verdeckten Fenster / bei Automatisierung gibt es keinen Fang
    zieht = true;
    zeiger.fange();
  });
  // Esc gibt den Fang im Browser frei (die Taste kommt oft gar nicht an) — am Posten gilt das als „aufstehen“
  let eigenesLoesen = false, zuletztBlur = -1e9;
  addEventListener('blur', () => { zuletztBlur = performance.now(); });
  document.addEventListener('pointerlockchange', () => {
    document.body.classList.toggle('zeiger-fang', document.pointerLockElement === leinwand);
    if (document.pointerLockElement || eigenesLoesen) { eigenesLoesen = false; return; }
    // Befund Prüfer R27 (Soll 2): blur und pointerlockchange kommen je nach Browser in beliebiger Reihenfolge → ein Bild warten
    requestAnimationFrame(() => { if (aktiv && modus === 'posten' && document.hasFocus() && performance.now() - zuletztBlur > 300 && !document.pointerLockElement) stehAuf(); });
  });
  let laufSprung = null;
  addEventListener('pointerup', () => { zieht = false; });
  addEventListener('mousemove', (e) => {
    if (!aktiv) return;
    if (modus === 'laufen' && (document.pointerLockElement === leinwand || zieht)) {
      kopf.gier -= e.movementX * MAUS; kopf.nick = Math.max(-1.35, Math.min(1.35, kopf.nick - e.movementY * MAUS));
    } else if (modus === 'posten' && umsehen) {
      versatz.gier = umPi(versatz.gier - e.movementX * MAUS);
      versatz.nick = Math.max(-KOPF.nick, Math.min(KOPF.nick, versatz.nick - e.movementY * MAUS));
    }
  });

  // ---------- Schutz gegen ungewolltes Verlassen (R26, Nutzer: „im CIC gehe ich nach einer gewissen Zeit automatisch
  // zurück ins Hauptmenü“). Im Code gibt es keinen Rücksprung (3 min Gefecht in der Brücke ohne Fehler/Seitenwechsel
  // gemessen) — darum alle Browser-Wege absichern, die zurückführen können:
  //  · Esc beim Lösen des Zeigerfangs (Zeitstempel für zurueck.js) · Maus-Seitentasten „Zurück/Vor“ · Alt+←/→ beim
  //    Umsehen mit Alt · BrowserBack-Taste · und als Netz: Rückfrage „Seite verlassen?“, solange man in der Brücke ist.
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) window.__zeigerFrei = performance.now(); });
  for (const art of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'auxclick']) {
    addEventListener(art, (e) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
  addEventListener('keydown', (e) => {
    if (!aktiv) return;
    if ((e.altKey && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) || e.key === 'BrowserBack' || e.key === 'BrowserForward') e.preventDefault();
  }, true);
  addEventListener('beforeunload', (e) => { if (aktiv && !window.__ohneRueckfrage) { e.preventDefault(); e.returnValue = ''; } });
  // Fehler-Protokoll: Laufzeitfehler sichtbar melden (statt still einzufrieren) und für die Fehlersuche merken
  addEventListener('error', (e) => {
    const text = (e.message || 'Fehler') + (e.filename ? ' · ' + e.filename.split('/').pop() + ':' + e.lineno : '');
    try { sessionStorage.setItem('schwarmfront.letzterFehler', new Date().toISOString() + ' ' + text); } catch { /* egal */ }
    meldung('FEHLER: ' + text);
  });

  // ---------- Umschalten ----------
  function umschalten() {
    aktiv = !aktiv;
    document.body.classList.toggle('in-bruecke', aktiv);
    ton?.inBruecke(aktiv);
    if (aktiv) {
      dispatchEvent(new Event('blur')); // eingabe.js: gehaltene Flugtasten gelten als losgelassen
      if (modus === 'posten') { cic.zeigePosten(posten); tafeln.zeige(tafelFuer()); }
      cic.setzeLive(true);
      meldung('Brücke · W A S D laufen · Maus umsehen (Klick) · F Posten übernehmen · Tab Außenansicht');
    } else {
      if (modus === 'gleiten') { glt.t = 1; glt.danach?.(); }
      cic.zeigePosten(null); tafeln.zeige(null); lagetisch.setzeEingabe(false); umsehen = false; tasten.clear();
      cic.setzeLive(false); setzeSprung(null); tafeln.aktualisiere(kamera, false);
      if (document.pointerLockElement) { eigenesLoesen = true; document.exitPointerLock(); }
    }
    return aktiv;
  }

  // ---------- Bild ----------
  function aktualisiere(dt, zeit) {
    if (!aktiv) return;
    { const a = (leinwand.clientWidth || innerWidth) / (leinwand.clientHeight || innerHeight); if (Number.isFinite(a) && a > 0 && Math.abs(a - kamera.aspect) > 1e-4 || !Number.isFinite(kamera.aspect)) passeAn(); }
    if (zentrale.zustand.alarm !== alarmAlt) { const erst = alarmAlt === ''; alarmAlt = zentrale.zustand.alarm; raum.setzeAlarm(alarmAlt); if (!erst) ton?.ereignis('alarm', ALARM_NR[alarmAlt] ?? 0); }
    // R31 (Setbauer, E-R31-1): Leuchten pendeln mit der Schiffsneigung; rote Drehsirene ab SIRENE_AB
    raum.setzeNeigung?.(neigung());
    sireneAn = sireneSoll(sireneAn); raum.sirene?.(sireneAn);
    raum.aktualisiere(zeit, dt);
    if (modus === 'laufen') laufe(dt);
    if (modus === 'gleiten') {
      glt.t = Math.min(1, glt.t + dt / GLEITEN);
      const t = glt.t * glt.t * (3 - 2 * glt.t);
      pos.lerpVectors(glt.von, glt.nach, t);
      kopf.gier = glt.vonG + (glt.nachG - glt.vonG) * t; kopf.nick = glt.vonN + (glt.nachN - glt.vonN) * t;
      if (glt.t >= 1) glt.danach?.();
    }
    // R33d: weicher Zoom — Bildwinkel gleitet exponentiell zum Rad-Ziel (≈ 90 % in 0,25 s)
    if (Math.abs(fovZiel - fov) > 0.01) { fov += (fovZiel - fov) * Math.min(1, 9 * dt); kamera.fov = fov; kamera.updateProjectionMatrix(); }
    if (modus === 'posten' && !umsehen) {
      const k = Math.min(1, KOPF.zurueck * dt);
      versatz.gier -= versatz.gier * k; versatz.nick -= versatz.nick * k;
    }
    // R33b: am Kapitänstisch nie gefangen bleiben (ein verspäteter Fang, z. B. aus einem Klick während des Gleitens)
    if (modus === 'posten' && posten === 'kapitaen' && document.pointerLockElement === leinwand) gibZeigerFrei();
    // R33b: Umsehen am Tisch ohne Fang — steht der Zeiger am Bildrand, dreht der Kopf weiter (360° wie mit Fang)
    if (modus === 'posten' && posten === 'kapitaen' && umsehen && !zeiger.gefangen) {
      const rand = 60, zx = zeiger.x;
      if (zx < rand) versatz.gier = umPi(versatz.gier + 2.2 * dt * (1 - zx / rand));
      else if (zx > innerWidth - rand) versatz.gier = umPi(versatz.gier - 2.2 * dt * (1 - (innerWidth - zx) / rand));
    }
    // Kapitän: A/D = um den Tisch gehen (Sitz rechnet mit dem Winkel, beide Ansichten)
    // R33b (Nutzer: „um den Holotisch laufen soll sich wie Laufen anfühlen — aktuell drehe ich mich perfekt im Karussell“):
    // Anlauf/Auslaufen statt fester Drehrate, Gehtempo in m/s auf dem Bogen, Schrittwippen + Schritte wie beim Laufen,
    // Blick eilt leicht in Gehrichtung voraus (statt starr auf die Tischmitte).
    let kapGehen = 0;
    if (modus === 'posten' && posten === 'kapitaen') {
      const dw = (tasten.has('KeyD') ? 1 : 0) - (tasten.has('KeyA') ? 1 : 0); // D = nach rechts (w wächst)
      // R33c (Nutzer: „per Shift schnell um den Tisch laufen, sonst dauert es manchmal zu lange“)
      const eilt = tasten.has('ShiftLeft') || tasten.has('ShiftRight');
      const vSoll = dw && kapAnsicht !== 2 ? dw * (eilt ? KAP_GANG.schnell : KAP_GANG.tempo) / RING.radius : 0;
      kapV += (vSoll - kapV) * Math.min(1, (vSoll ? KAP_GANG.anlauf : KAP_GANG.auslauf) * dt);
      if (!vSoll && Math.abs(kapV) < 1e-3) kapV = 0;
      const neu = Math.max(RING.winkelMin, Math.min(RING.winkelMax, kapWinkel + kapV * dt));
      if (neu === RING.winkelMin || neu === RING.winkelMax) kapV = 0;
      kapWinkel = neu;
      kapGehen = Math.min(1.4, Math.abs(kapV) * RING.radius / TEMPO.gehen);
      if (kapGehen > 0.02) {
        const alt = Math.floor(schrittPhase / Math.PI);
        schrittPhase += kapGehen * 1.8 * Math.PI * dt;
        if (ton && Math.floor(schrittPhase / Math.PI) !== alt) { fuss.set(pos.x, 0.05, pos.z); ton.ereignis('schritt', 0.6 + 0.3 * kapGehen, fuss); }
      }
      kapVoraus += (-Math.sign(kapV) * KAP_GANG.voraus * Math.min(1, kapGehen) - kapVoraus) * Math.min(1, 3 * dt);
      const p = rechneSitzKap();
      pos.copy(p.stand); blickWinkel(p.stand, p.blick, basis); kopf.gier = basis.gier + kapVoraus; kopf.nick = basis.nick;
    } else { kapV = 0; kapVoraus = 0; }
    // R37: Seitschritt am Posten — parallel verschoben (Blickrichtung bleibt), begrenzt auf die Pultbreite.
    // WARUM lenktSelbst(): schaltet der Navigator mitten im Schritt auf „Ruder von Hand“, stoppt der Schritt sofort; das Ruder
    // giert erst nach neuem Drücken (das keydown hat die Brücke als Schritt verschluckt — sicherer als ungewolltes Gieren).
    if (modus === 'posten' && posten && posten !== 'kapitaen') {
      const dw = lenktSelbst() ? 0 : (tasten.has('KeyD') ? 1 : 0) - (tasten.has('KeyA') ? 1 : 0);
      const R = tafeln.tafeln?.[posten]?.rahmen, halb = R ? Math.min(SEIT_GANG.max, (R.w / 2) * SEIT_GANG.anteil) : 0.8;
      const vSoll = dw * SEIT_GANG.tempo;
      seitV += (vSoll - seitV) * Math.min(1, (vSoll ? SEIT_GANG.anlauf : SEIT_GANG.auslauf) * dt);
      if (!vSoll && Math.abs(seitV) < 1e-3) seitV = 0;
      const roh = seit + seitV * dt, neu = Math.max(-halb, Math.min(halb, roh));
      if (neu !== roh) seitV = 0;
      seit = neu;
      // Bild-rechts bei Gier g = (cos g, 0, −sin g) (Kamera schaut nach (−sin g, 0, −cos g))
      pos.set(seitBasis.x + Math.cos(basis.gier) * seit, seitBasis.y, seitBasis.z - Math.sin(basis.gier) * seit);
      kapGehen = Math.min(1, Math.abs(seitV) / SEIT_GANG.tempo) * 0.5; // leichtes Wippen (Seitschritt, kein Gehen)
      if (kapGehen > 0.02) {
        const alt = Math.floor(schrittPhase / Math.PI);
        schrittPhase += 1.6 * Math.PI * dt * (kapGehen / 0.5);
        if (ton && Math.floor(schrittPhase / Math.PI) !== alt) { fuss.set(pos.x, 0.05, pos.z); ton.ereignis('schritt', 0.45, fuss); }
      }
    }
    kamera.position.copy(pos);
    // R33c (Nutzer: „ein bisschen Kopfschwanken, wenn man läuft und an Konsolen sitzt — mit Regler für die Intensität“):
    // alles Wippen/Schwanken × schwanken (0..2, Regler in gefecht.js). Gehen: Auf/Ab + seitlich (wie R25) + Rollen im
    // Schrittakt + leichtes Nicken. Sitzen/Stehen am Posten: langsames „Atmen“ aus überlagerten Sinus (kein Takt erkennbar).
    let rn = 0, rg = 0, rr = 0;
    kopfUhr += dt;
    let gehV = 0;
    if (modus === 'laufen' || kapGehen > 0.02) {
      const v = modus === 'laufen' ? Math.min(1.6, Math.hypot(vel.x, vel.y) / TEMPO.gehen) : kapGehen;
      gehV = v;
      const k = schwanken;
      // R33b: am Kapitänstisch wippt die Sitz-Augenhöhe (gebeugt 2,02 m), nicht die Laufhöhe
      kamera.position.y = (modus === 'laufen' ? (BODEN ? augeY : AUGE) : pos.y) + Math.sin(schrittPhase * 2) * 0.012 * v * k;
      kamera.position.x += Math.cos(kopf.gier) * Math.sin(schrittPhase) * 0.006 * v * k;
      kamera.position.z -= Math.sin(kopf.gier) * Math.sin(schrittPhase) * 0.006 * v * k;
      rr += Math.sin(schrittPhase) * SCHWANKEN.gehRoll * v * k;
      rn += Math.sin(schrittPhase * 2 + 0.6) * SCHWANKEN.gehNick * v * k;
    }
    if (modus === 'posten' || modus === 'gleiten') {
      const t = kopfUhr, k = schwanken * (1 - Math.min(1, gehV)); // beim Gehen am Tisch übernimmt der Schritt
      rn += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 0.71 + 2) * 0.4) * SCHWANKEN.ruheNick * k;
      rg += (Math.sin(t * 0.53) * 0.6 + Math.sin(t * 0.37 + 1) * 0.4) * SCHWANKEN.ruheGier * k;
      rr += Math.sin(t * 0.61 + 2) * SCHWANKEN.ruheRoll * k;
    }
    // Treffer-Stoß (R25: „bei Treffern den Raum wackeln lassen … wie stark“): ≤ 4 cm / 1,2°, klingt in ≈ 0,6 s ab
    ruck *= Math.exp(-5 * dt);
    if (ruck > 0.002) {
      const t = zeit;
      kamera.position.x += (Math.sin(t * 41) + Math.sin(t * 67)) * 0.02 * ruck;
      kamera.position.y += (Math.sin(t * 53) + Math.sin(t * 29)) * 0.02 * ruck;
      rn += Math.sin(t * 47) * 0.021 * ruck; rg += Math.sin(t * 59 + 1) * 0.015 * ruck; rr += Math.sin(t * 37 + 2) * 0.012 * ruck;
    }
    kamera.rotation.set(kopf.nick + versatz.nick + rn, kopf.gier + versatz.gier + rg, rr);
    // R27 (Nutzer: „wenn das Schiff eine Kurve fliegt, soll es sich etwas neigen — das soll man auch im CIC mitbekommen“):
    // der Kopf bleibt halb waagerecht, der Raum (= Schiff, Bug +Z) kippt sichtbar um die Längsachse
    const neig = neigung();
    if (Math.abs(neig) > 1e-4) { qNeig.setFromAxisAngle(LAENGS, -NEIG_ANTEIL * neig); kamera.quaternion.premultiply(qNeig); }
    // Befund Prüfer R25 (Soll 2): project() nutzt matrixWorldInverse — sonst hängen die Schilder ein Bild nach (beim Stoß sichtbar)
    kamera.updateMatrixWorld();
    // R35 (Nutzer: „Alt loslassen → die Bildschirme schwanken bzw. verzerren sich“): solange der Kopf vom Umsehen
    // zurückdreht (oder die Kamera zum Posten gleitet), keine SCHARF-Näherung — sonst schwimmt die Tafel geschert und mit
    // springendem zoom über dem Schirm. Ruhig = am Posten, Alt los, Versatz fast abgeklungen.
    const ruhig = modus === 'posten' && !umsehen && Math.abs(versatz.gier) + Math.abs(versatz.nick) < RUHIG_AB && seitV === 0;
    tafeln.aktualisiere(kamera, true, dt, ruhig);
    if (ton) { kamera.getWorldDirection(tonVor); ton.setzeHoerer(kamera.position, tonVor, kamera.up); }
    effekte.aktualisiere(dt, kamera);
    ambiente.aktualisiere(dt);
    glitchLage.alarm = zentrale.zustand.alarm; glitchLage.schaden = 1 - gefecht.schiff.z.hp / (gefecht.welt.werte.hpMax || 1);
    glitchLage.reaktor = 1; for (const b of zentrale.zustand.bereiche) if (b.id === 'mitte') glitchLage.reaktor = b.zustand;
    glitch.aktualisiere(dt, glitchLage);
    zeiger.aktualisiere();
    lagetisch.setzeSchilder(modus === 'posten' && posten === 'kapitaen' && !umsehen && kapAnsicht !== 2);
    lagetisch.aktualisiere(dt);
    // R34 (Nutzer: „den großen Lageschirm vorne mit dem Holotisch synchronisieren — Reichweite und Orientierung“)
    if (schirme.ueberSchirm) { schirme.ueberSchirm.massstab = lagetisch.bereich; schirme.ueberSchirm.kursOben = lagetisch.kursOben; }
    schirme.aktualisiere(dt, zeit);
    bugkamera?.aktualisiere(dt, zeit, raum.schirmHell ?? 1);
    geschuetz?.aktualisiere(dt, zeit, raum.schirmHell ?? 1, modus === 'posten' && posten === 'waffen');
    bedienFolgen();
    feed?.aktualisiere(dt, zeit, raum.schirmHell ?? 1);
    regler.aktualisiere(dt);

    // Hinweise
    kandidat = modus === 'laufen' ? sucheKandidat() : null;
    // R27: im Laufen auch per Fadenkreuz + Klick (bis 8 m)
    laufSprung = null;
    if (modus === 'laufen' && !kandidat && zeiger.gefangen) { const w = trifft(innerWidth / 2, innerHeight / 2); if (w && w.art === 'station' && w.d < 8) laufSprung = w.id; }
    if (modus !== 'posten' && sprung) setzeSprung(null);
    setzeHtml(ziel, kandidat ? '<b>F</b> ' + STATIONEN[kandidat].toUpperCase() + ' übernehmen' : laufSprung ? '<b>Klick</b> ' + (laufSprung === 'kapitaen' ? 'KAPITÄN · LAGETISCH' : STATIONEN[laufSprung].toUpperCase()) + ' übernehmen' : '');
    kreuz.classList.toggle('an', modus === 'laufen');
    const fang = document.pointerLockElement === leinwand, selbstJetzt = lenktSelbst();
    const schluessel = modus + '|' + posten + '|' + fang + '|' + kapAnsicht + '|' + selbstJetzt + '|' + lagetisch.navModus + '|' + nah;
    if (schluessel === hinweisFuer) return;
    hinweisFuer = schluessel;
    let h;
    if (modus === 'laufen') h = '<b>W A S D</b> laufen · <b>Umschalt</b> schneller · ' + (fang ? '<b>Maus</b> umsehen · <b>Esc</b> Zeiger frei' : '<b>Klick</b> = mit der Maus umsehen') + ' · <b>F</b> oder <b>Klick</b> auf ein Pult = übernehmen · <b>Tab</b> Außenansicht · <b>F8</b> CIC-Raum · <b>^</b> Cheat-Menü · <b>M</b> Ton';
    else if (modus === 'posten') {
      const auf = selbstJetzt ? '<b>F</b>/<b>Esc</b> aufstehen · Flugtasten steuern das Schiff (<b>R</b>/<b>Y</b> steigen/sinken)' : '<b>F</b>/<b>Esc</b> aufstehen';
      h = (fang || posten === 'kapitaen' ? '<b>Maus</b> = Fadenkreuz · ' : '<b>Klick</b> = Fadenkreuz an · ') + '<b>Alt halten</b> = Kopf drehen · <b>Klick auf andere Station</b> = hinwechseln · ' + auf + ' · <b>Tab</b> Außenansicht';
      if (posten === 'kapitaen' && kapAnsicht === 2) h += '<br><b>Q</b> zurück an den Tisch · Pult mit der Maus bedienen';
      else if (posten === 'kapitaen') h += '<br><b>R</b> ' + (lagetisch.navModus ? '<span class="nav-an">NAVIGATION AN</span> — <b>Klick</b> Ziel · <b>Strg+Klick</b> anhängen · <b>ziehen</b> Ausrichtung · <b>Rechtsklick</b> löschen' : 'Navigation (Wegpunkte setzen) · <b>Maustaste halten + ziehen</b> = Kurs zeichnen') + ' · <b>Q</b> Kapitänspult (Alarm, Befehle, Bordbuch) · <b>A</b>/<b>D</b> um den Tisch · <b>W</b>/<b>S</b> Schub · <b>Klick auf Kontakt</b> Priorität · <b>Rad</b> Zoom · <b>+</b>/<b>−</b> Bereich · <b>K</b> Kurs/Nord oben · <b>V</b> ' + (kapAnsicht ? 'gebeugt' : 'Draufsicht');
      else h += ' · <b>Rad</b> Zoom · <b>G</b> ' + (nah ? 'Tafel + Lage-Schirm' : 'nah an die Tafel') + (selbstJetzt ? '' : ' · <b>A</b>/<b>D</b> seitlich vor dem Pult') + (posten === 'navigator' ? '<br><b>Drehregler</b> unter der Fluglage: Rad/ziehen = Soll-Kurs/Nick/Roll für den Autopiloten · <b>Rechtsklick</b> = zurück' : '');
    } else h = '';
    setzeHtml(hinweis, h);
  }
  // R47: mit Glasfront + Brückenanker Außenwelt durch die Scheibe (glasblick.js), sonst wie bisher nur der Raum
  function zeichne() {
    if (geschuetz?.vollbild) { bild.zeichnen(bild.scene, geschuetz.kamera); return; } // R49: Turm-POV im Vollbild
    if (!zeichneDurchGlas({ bild, glasblick, raum, innenKamera: kamera, aussen })) bild.zeichnen(raum.szene, kamera); }

  return {
    get aktiv() { return aktiv; }, umschalten, aktualisiere, zeichne, kamera, lagetisch, effekte, glitch, glasblick,
    /** R33c: Kopfschwanken 0..2 (1 = Standard), Regler in gefecht.js. */
    setzeSchwanken(f) { schwanken = Math.max(0, Math.min(2, +f || 0)); }, get schwanken() { return schwanken; },
    /** Treffer am Schiff (gefecht.js, je Bild): Stärke 0..1 → Kamera-Stoß, Licht-Störung (Raum), Funken + Rauch. */
    treffer(staerke) {
      if (!aktiv || !(staerke > 0)) return;
      // R27: welche Effekte kommen, entscheidet die Regie (ambiente.js) — nicht mehr alles gleichzeitig
      const f = ambiente.treffer(staerke);
      glitch.treffer(staerke); // R33c: Beschuss stört Schirme/Holo
      ton?.ereignis('treffer', staerke);
      ruck = Math.min(1, ruck + staerke * f); // Kann R25: Deckel = Protokollgrenze 4 cm / 1,2°
    },
    get lenktSelbst() { return aktiv && lenktSelbst(); },
    /** R31: Zeigerfang lösen, ohne aufzustehen (Cheat-Menü mit der Maus bedienen). */
    zeigerFreigeben() { if (aktiv && document.pointerLockElement) { eigenesLoesen = true; document.exitPointerLock(); } },
    get modus() { return modus; }, get posten() { return posten; },
    // Testhilfen (verdecktes Pane, Konsole)
    geschuetz, feed, schalteFeed, bedienAus, // R34 Testhilfen
    test: {
      geheZu(id) { const p = raum.posten[id]; pos.set(p.stand.x, AUGE, p.stand.z); setzeAuge(); blickWinkel(pos, p.blick, kopf); return id; },
      /** R48: direkt an einen Ort (Boden darunter bestimmt die Augenhöhe) — z. B. raum.holoStand.stand. → frei? */
      geheNach(x, z) { pos.set(x, AUGE, z); setzeAuge(); return frei(x, z); },
      get augeY() { return augeY; }, frei,
      uebernehme, stehAuf, get pos() { return pos.clone(); }, get kopf() { return { ...kopf }; }, versatz,
      setzeUmsehen(an) { umsehen = !!an; },
      zeiger: () => zeiger, // R28: Fadenkreuz-Lage setzen (zeiger.setze(x, y)) für Tests mit vorgetäuschtem Fang
      taste(code, art = 'keydown') { taste({ type: art, code, key: code === 'Escape' ? 'Escape' : code, target: document.body, repeat: false, preventDefault() {}, stopImmediatePropagation() {} }); },
    },
  };
}
