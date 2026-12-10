// ZWECK: Begehbare Gefechtszentrale (Brücke, R24, umgebaut R25 vom Setbauer) als eigene Szene. Seit R28 zwei Varianten:
//        A „Hufeisen“ (hier): gepanzerter Kastenraum im Rumpf ohne Fenster, Spanten, Rohre und Kabel unter der hohen
//        Decke, Riffelblechboden, runder Lagetisch, drei Kampfstationen als Hufeisen dicht um die Bugseite des Tisches,
//        Kapitänsplatz auf der Heckseite, großer Übersichtsschirm (4,6 × 2,59 m) über dem Navigator, Leuchtbänder in der
//        Alarmfarbe, Licht-Störung bei Treffern. B „Gefechtsstand“ (raum_b.js): Achteck mit Galerie, siehe dort.
// LIEFERT: erstelleBruecke({ renderer, zufall?, variante = 'a' }) → { szene, posten: { navigator, waffen, technik,
//          kapitaen } je { stand, blick, schirm, huelle (Box3 Welt), schirmfeld: { mitte, normal, breite, hoehe } } +
//          navigator.lage (R28, Fluglage ≈ 2,2:1), waffen.lage, technik.lage (R27), navigator.regler (R29: [{ name
//          'gier'|'nick'|'roll', mesh, setze(w), winkel, mitte, normal, radius }] — Drehknöpfe unter den drei
//          Fluglage-Feldern, w in rad, 0 = Marke oben, + = Uhrzeigersinn vom Bediener), uebersicht, lagetisch: { mitte,
//          radius, hoehe, platte }, begehbar: { grenze, hindernisse }, eingang: { pos, blick }, kapitaenRing: { mitte,
//          radius, winkelMin, winkelMax, punkt(), vorbeugen: { gebeugt, draufsicht } (R36) }, verdecker: [Box3] (R27), funken: [{ pos, normal }], rauch: [{ pos,
//          normal }], setzeAlarm(stufe), stoerung(staerke), flackern(staerke, dauer, gruppe?), stromausfall(dauer),
//          schirmHell (Getter 0..1), stromAus (Getter), gruppen (Namen), aktualisiere(zeit, dt), lichter, alarm (lesbar),
//          kleinteile (Zahl), netze, variante ('a'|'b'), decke (m), entsorge(),
//          projektion (R30, E-R30-2): { mesh, setzeKarte(tex), mitte: Vector3, normal: Vector3, breite, hoehe, projektor:
//          { linse, huelle (Box3, in verdecker), haenger } } — große Schadens-Projektion, Bildseite zum gebeugten Kapitän,
//          R31 (E-R31-1): sirene(an: bool) → an — rote Drehsirenen (2, links/rechts neben der Übersicht) gleiten in
//          0,12 s an/aus, 1 U/s, laufen auf Notstrom weiter; das Heck-Punktlicht (lichter[4]) kreist dabei rot um sie ·
//          schwinge(staerke 0..1, richtungX?, richtungZ?) → Stoß der Pendelleuchten (Richtung in Raum-x/z, in die sie
//          zuerst ausschlagen; wird normiert; fehlt/0 → zufällig) · setzeNeigung(rad) → Rolle des Schiffs um die
//          Längsachse +Z, + = Backbord (+X) tiefer (= sim zustand.neigung, src/sim/schiff.js): die Leuchten hängen
//          lotrecht zur Welt (Ruhelage rad zur +X-Seite) und pendeln gedämpft nach; Ausschlag gedeckelt 15° ·
//          leuchten { gehaeuse, flaeche (InstancedMesh × 3), drehpunkte, koerper, laenge, ausschlag(), winkel(i),
//          stelle(i, ax, az) } · sirenen { mesh, zentren, gehaeuse (Box3, in verdecker), licht, an, phase } }
//          R34 (E-R34-4/5/6): posten.<id>.oben = { name: Mesh } (Plane, MeshBasicMaterial, Karte setzt die Projektleitung):
//          navigator { route, voraus } (je 0,90 × 0,30 = 3:1, im Aufsatz über dem Schirmfeld), waffen { status (0,54 ×
//          0,18 = 3:1), kamera (R35: 0,80 × 0,45 = 16:9, fester Schirm links im Schirmfeld: Kamera | Tafel | Lage) }, technik { reaktor (0,54 ×
//          0,18 = 3:1) }, kapitaen {} · posten.<id>.bedien = { name: { setze(w) → w, wert, art 'hebel'|'schieber'|'kipp',
//          min, max, rasten (Werte | null), mitte, achse (Welt, Griff min → max), weg (m), treffer (Box3 Welt, ganzer Weg
//          + 2 cm), griff(ziel) } }: navigator.schub (−0,25 … 1, Rasten = FAHRTSTUFEN), waffen.reichweite (1000 … 6000 m),
//          technik.antrieb/waffen/reparatur (0 … 1), kapitaen.feed (Kipp 0/1); Einrasten/Ziehen macht die Projektleitung ·
//          posten.<id>.schirmfeld umfasst Aufsatz (+ Waffen-Kamera); posten.<id>.blick = Feldmitte (R35 mit Kamera) ·
//          R35: navigator.schirm 0,45 × 0,56 (rechte Hälfte), navigator.bedien.schub senkrecht im Fach links daneben
//          (achse = oben in der Schirmebene, + el.schilder Box3), waffen-Pult 2,75 m (PULT_BREITE), Stand −0,2 | 0,7 ·
//          aussenSchirm { mesh, mitte, normal, breite, hoehe } (rechts, 3,0 m 16:9, in verdecker + Dimmen) · griffe
//          (InstancedMesh aller Griffe)
//          · BRUECKEN_VARIANTEN [{ id, name, anker? }] (R47: + 'c' Kommandokanzel, raum_c.js: zusätzlich glas, aussenLicht()) · RAUM (Maße A) · PROJ_A · AUSSEN_A · TISCH · RING · ALARM · ALARMSTUFEN ·
//          STOER · GRUPPEN · AMBIENTE · PROJEKTION · PROJEKTOR · PENDEL · SIRENE · AUFSATZ · AUSSEN (aus bausteine.js)
// REGEL: Raum-Achsen wie Schiff lokal: +Z = Bug, +X = Backbord, +Y oben, Boden y = 0, Augenhöhe 1,7 m.
//        Lichtanzahl und -typen fest (1 Halbkugel + 4 Punktlichter, ohne Schatten) — Alarm, Störung, Flackern und
//        Stromausfall ändern nur Farben/Stärken. Je Material EIN Netz (mergeGeometries), Lampen als InstancedMesh →
//        wenige Draw-Calls. aktualisiere()/stoerung()/flackern()/stromausfall() legen keine Objekte an. Kein DOM
//        (Texturen = DataTexture) → in node baubar. Math.random nur hier in der Grafik (zufall injizierbar für Tests).
//        Schirme (posten[*].schirm, posten.*.lage, uebersicht): PlaneGeometry mit UV 0..1, Bildseite zum
//        Bediener, v = 1 oben; MeshBasicMaterial mit Platzhalter-Karte und Farbe Weiß (1,0 — unter der Bloom-Schwelle)
//        → `.material.map = CanvasTexture` reicht. Platzhalter-Karten sind geteilt: nicht entsorgen.
//        Schirm-Dimmen (Stromausfall): die Farbe, die beim Beginn des Dimmens auf dem Material steht, gilt als Grundwert
//        (auch ein von außen gesetztes 1,15) und wird danach genau wiederhergestellt — Farbe NICHT während eines
//        Stromausfalls von außen ändern.
//        Projektion (R30): setzeKarte(tex) mit DERSELBEN CanvasTexture wie posten.technik.lage (UV 0..1, v = 1 oben);
//        Helligkeit folgt schirmHell und der Treffer-Störung selbst (in aktualisiere) — keine Farbe von außen setzen.
//        Die Fläche ist Licht: kein Verdecker, kein Hindernis; der Projektor-Kopf steht in verdecker.
//        R31: alles in aktualisiere(zeit, dt) — Reihenfolge Ambiente → Pendel (Lichtorte) → Sirene (überschreibt das
//        Heck-Licht, solange sie an ist) → Projektion. Lichtanzahl bleibt fest; Pendel = Instanzmatrizen, keine Objekte.
//        Beide Varianten: gleiche Rückgabe, gleicher Tisch, gleiches Hufeisen, gleicher Ring (bausteine.js) — nur Hülle,
//        Licht-Orte und Möbel unterscheiden sich. Unbekannte Variante → 'a'.
// WARUM Leuchtgruppen (R27, Nutzer: „nicht immer alle Effekte gleichzeitig“): 5 Gruppen (3 Hängeleuchten mit je
//        ihrem Punktlicht, Tischleuchte mit Tischlicht, Lichtbänder) — Flackern trifft eine Gruppe, eine Störung eine
//        Teilmenge; das Halbkugel-Licht folgt dem Mittel und wird beim Stromausfall zum roten Notlicht umgefärbt.
//        Ring-Winkel: um +Y, 0 = Heckseite (−Z); Punkt = mitte + radius·(−sin w, 0, −cos w) → +90° = Steuerbord (−X).
// WARUM Hufeisen statt Wandpulte (Nutzer R25: „viel näher beim Kapitän“): die Pultfronten stehen 1,35 m vor der
//        Tischkante; der Kapitän sieht vom Tisch aus alle drei Stationen und geht mit A/D auf dem Ring zu jeder hin.
// WARUM Decke 4,8 m: ein 2,6 m hoher Schirm mit Unterkante über Kopfhöhe (2,0 m) braucht Höhe; Rohre/Pritschen
//        hängen trotzdem tief (3,7–4,1 m) an den Seiten, damit der Raum gedrungen und industriell bleibt.
// WARUM Leuchtteile ≤ ~1,5 (linear): der Renderer blüht ab Schwelle 1,1 auf — Lampen und Bänder sollen einen Hauch
//        Schein haben, Schirme (Farbe 1,0) gar keinen, sonst wird Schrift unlesbar.
import * as THREE from 'three';
import {
  AUSSEN, werkstatt, baueHufeisen, baueLagetisch, baueUebersicht, baueAmbiente, baueProjektion, kapitaenAugen, schnittstelle,
  umgebungFuer, rundeVerdecker, tischVerdecker, bauePendel, pendelSteuerung, baueSirenen, sirenenOrte, sirenenSteuerung, baueAussenSchirm,
  M, mal, V, TISCH,
} from './bausteine.js';
import { erstelleRaumB } from './raum_b.js';
import { erstelleRaumC } from './raum_c.js';

export { TISCH, RING, KAP_SICHT, ALARM, ALARMSTUFEN, STOER, GRUPPEN, AMBIENTE, PROJEKTION, PROJEKTOR, PENDEL, SIRENE, AUFSATZ, AUSSEN, PULT_BREITE } from './bausteine.js';
export { FORM_FLACH } from './bausteine.js';
export { RAUM_C, GLAS_C, AUSSEN_LICHT, glasPunkt } from './raum_c.js';
export const RAUM = { hx: 6, hz: 5, decke: 4.8, auge: 1.7, spanten: [-3.7, -1.25, 1.2, 3.65], traeger: [-3.7, -1.25, 1.2] };
/** R30 Schadens-Projektion in A: Flächenmitte (Raum), Breite (m), Projektor-Linse vor/über/seitlich (baueProjektion).
 *  WARUM Bug-Backbord-Ecke über der Waffenstation: vom Kapitän 27°–57° links der Mitte, die Übersicht reicht bis 22° →
 *  nichts überdeckt sich; Oberkante 3,69 m unter der Kabelpritsche (3,735 m), Unterkante 1,91 m über den Köpfen. */
export const PROJ_A = { mitte: [4.2, 2.8, 3.15], breite: 3.3, vor: 1.2, ueber: 0.1, seit: -0.4 };
/** R34 Außen-Schirm in A: spiegelbildlich zur Projektion (Bug-Steuerbord-Ecke über/hinter der Technik), Mitte auf Höhe y.
 *  WARUM y 2,76 statt 2,80: mit Rahmen (7 cm) und Rückneigung bleiben so ≥ 3 cm unter der Kabelpritsche (3,735 m).
 *  arme = Höhe der Ausleger (Wandgurt 3,3 m). */
export const AUSSEN_A = { y: 2.76, arme: 3.3 };
/** Wählbare Varianten (Umschalter der Projektleitung, Schnittstelle G R28). */
// R47: C „Kommandokanzel“ (raum_c.js) mit Glasfront — anker: true = braucht den Brückenanker am Schiff (Glasblick nach
// draußen); wer keinen Anker hat (Gefechtstest ohne Träger), lässt C beim Durchschalten aus.
export const BRUECKEN_VARIANTEN = [{ id: 'a', name: 'Hufeisen' }, { id: 'b', name: 'Gefechtsstand' }, { id: 'c', name: 'Kommandokanzel', anker: true }];

export function erstelleBruecke({ renderer, zufall = Math.random, variante = 'a' } = {}) {
  if (variante === 'b') return erstelleRaumB({ renderer, zufall });
  if (variante === 'c') return erstelleRaumC({ renderer, zufall });
  return erstelleRaumA({ renderer, zufall });
}

function erstelleRaumA({ renderer, zufall }) {
  const rnd = zufall;
  const W = werkstatt();
  const { T, MAT, KACHEL, dazu, kasten, zylinder, rohr, ebene, statusReihe, hindernisse, kaesten, weltBox } = W;
  const szene = new THREE.Scene();
  szene.name = 'bruecke';
  szene.background = new THREE.Color(0x000000);

  // ---------- Hülle: Boden, Decke, Wände ----------
  const { hx: HX, hz: HZ, decke: DECKE } = RAUM;
  ebene('boden', 2 * HX, 2 * HZ, M(0, 0, 0, -Math.PI / 2));
  ebene('spanten', 2 * HX, 2 * HZ, M(0, DECKE, 0, Math.PI / 2));
  ebene('wand', 2 * HZ, DECKE, M(HX, DECKE / 2, 0, 0, -Math.PI / 2));
  ebene('wand', 2 * HZ, DECKE, M(-HX, DECKE / 2, 0, 0, Math.PI / 2));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, HZ, 0, Math.PI));
  ebene('wand', 2 * HX, DECKE, M(0, DECKE / 2, -HZ));
  kasten('spanten', 0.06, 0.15, 2 * HZ, M(HX - 0.03, 0.075, 0)); kasten('spanten', 0.06, 0.15, 2 * HZ, M(-HX + 0.03, 0.075, 0));
  kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, HZ - 0.03)); kasten('spanten', 2 * HX, 0.15, 0.06, M(0, 0.075, -HZ + 0.03));
  // Wandgurt auf 3,3 m: teilt die hohe Wand (WARUM: oberhalb wirkt sie sonst leer und der Raum zu hoch)
  for (const s of [1, -1]) kasten('spanten', 0.12, 0.22, 2 * HZ, M(s * (HX - 0.06), 3.3, 0));
  kasten('spanten', 2 * HX, 0.22, 0.12, M(0, 3.3, -HZ + 0.06));

  // Spanten: Wandstützen + Eckbleche; Deckenträger nur über Heck und Mitte (WARUM: über dem Bug kreuzte ein Träger
  // die Sichtlinie zur Oberkante des großen Schirms)
  for (const z of RAUM.spanten) for (const s of [1, -1]) {
    kasten('spanten', 0.3, DECKE, 0.3, M(s * (HX - 0.15), DECKE / 2, z));
    kasten('rahmen', 0.32, 0.05, 0.32, M(s * (HX - 0.15), 0.025, z));
  }
  for (const z of RAUM.traeger) {
    kasten('spanten', 2 * HX, 0.35, 0.3, M(0, DECKE - 0.175, z));
    for (const s of [1, -1]) kasten('spanten', 0.7, 0.08, 0.26, M(s * (HX - 0.5), DECKE - 0.62, z, 0, 0, s * -Math.PI / 4));
  }
  // Senkrechte Steifen an Bug- und Heckschott (Bug: außerhalb des großen Schirms)
  for (const x of [-5.0, -3.1, 3.1, 5.0]) kasten('spanten', 0.18, DECKE, 0.18, M(x, DECKE / 2, HZ - 0.09));
  for (const x of [-4.4, -2.2, 2.2, 4.4]) kasten('spanten', 0.18, DECKE, 0.18, M(x, DECKE / 2, -HZ + 0.09));

  // ---------- Rohre und Kabel an den Seiten unter der Decke (|x| ≥ 4,1: außerhalb aller Sichtlinien zum Schirm) ----------
  const ROHRE = [{ x: 5.0, y: 3.95, r: 0.13, isoliert: true }, { x: 5.45, y: 4.05, r: 0.08 }, { x: 4.7, y: 4.1, r: 0.055 }];
  const FLANSCH_Z = [-3.0, -0.3, 2.4];
  const funken = [], rauch = [];
  for (const s of [1, -1]) {
    for (const p of ROHRE) {
      rohr('rohre', p.r, V(s * p.x, p.y, -HZ), V(s * p.x, p.y, HZ), 16);
      for (const z of FLANSCH_Z) rohr('rahmen', p.r + 0.025, V(s * p.x, p.y, z - 0.035), V(s * p.x, p.y, z + 0.035), 16);
      if (p.isoliert) for (let z = -4.5; z <= 4.5; z += 1) rohr('kabel', p.r + 0.008, V(s * p.x, p.y, z - 0.015), V(s * p.x, p.y, z + 0.015), 16);
      for (const z of RAUM.spanten) { const h = DECKE - (p.y + p.r); kasten('spanten', 0.04, h, 0.06, M(s * p.x, p.y + p.r + h / 2, z)); }
    }
    // Funken: Unterseite des Hauptrohrs (zwischen Flanschen), Rauch: an den Flanschen (Undichtigkeit)
    for (const z of [-2.0, 1.4]) funken.push({ pos: V(s * 5.0, 3.95 - 0.13, z), normal: V(0, -1, 0) });
    rauch.push({ pos: V(s * 5.0, 3.95 - 0.155, -0.3), normal: V(0, -1, 0) });
    // Kabelpritsche mit Bündel
    kasten('spanten', 0.42, 0.03, 2 * HZ, M(s * 4.3, 3.75, 0));
    for (let k = 0; k < 7; k++) rohr('kabel', 0.022 + (k % 3) * 0.004, V(s * (4.13 + k * 0.055), 3.79 + (k % 2) * 0.03, -HZ), V(s * (4.13 + k * 0.055), 3.79 + (k % 2) * 0.03, HZ), 8);
    for (const z of RAUM.spanten) for (const dx of [-0.2, 0.2]) rohr('spanten', 0.01, V(s * 4.3 + dx, 3.75, z), V(s * 4.3 + dx, DECKE, z), 6);
    funken.push({ pos: V(s * 4.3, 3.735, -0.6), normal: V(0, -1, 0) });
    // Steigleitung in der Bug-Ecke
    rohr('rohre', 0.08, V(s * 5.55, 0, 4.55), V(s * 5.55, DECKE, 4.55), 12);
    rohr('rahmen', 0.105, V(s * 5.55, 1.2, 4.55), V(s * 5.55, 1.27, 4.55), 12);
    // Verteilerkasten an der Seitenwand (Funken: Kurzschluss an der Klappe)
    kasten('pult', 0.16, 0.6, 0.45, M(s * (HX - 0.08), 2.25, -0.2));
    kasten('warn', 0.01, 0.08, 0.45, M(s * (HX - 0.165), 2.5, -0.2));
    kasten('rahmen', 0.02, 0.1, 0.04, M(s * (HX - 0.17), 2.2, -0.05));
    funken.push({ pos: V(s * (HX - 0.16), 2.3, -0.3), normal: V(-s, 0, 0) });
    rohr('kabel', 0.03, V(s * (HX - 0.08), 2.55, -0.2), V(s * (HX - 0.08), 3.3, -0.2), 8);
  }
  // Querleitung über dem Heckschott mit Flansch, Lüftungsgitter oben am Heckschott (Rauch)
  rohr('rohre', 0.09, V(-HX, 3.7, -HZ + 0.25), V(HX, 3.7, -HZ + 0.25), 14);
  rohr('rahmen', 0.115, V(-1.6, 3.7, -HZ + 0.25), V(-1.53, 3.7, -HZ + 0.25), 14);
  rauch.push({ pos: V(-1.565, 3.7 - 0.115, -HZ + 0.25), normal: V(0, -1, 0) });
  for (const x of [-3.3, 3.3]) {
    kasten('rahmen', 0.9, 0.5, 0.06, M(x, 4.0, -HZ + 0.03));
    for (let k = 0; k < 6; k++) kasten('kabel', 0.82, 0.03, 0.02, M(x, 3.82 + k * 0.07, -HZ + 0.07, -0.5));
    rauch.push({ pos: V(x, 4.0, -HZ + 0.06), normal: V(0, 0, 1) });
  }

  // ---------- Leuchtbänder (Alarmfarbe) oben und am Boden ----------
  for (const y of [3.1, 0.2]) {
    kasten('band', 0.02, 0.045, 2 * HZ, M(HX - 0.012, y, 0)); kasten('band', 0.02, 0.045, 2 * HZ, M(-HX + 0.012, y, 0));
    kasten('band', 2 * HX, 0.045, 0.02, M(0, y, HZ - 0.012));
    if (y > 1) kasten('band', 2 * HX, 0.045, 0.02, M(0, y, -HZ + 0.012));
    else for (const s of [1, -1]) kasten('band', HX - 0.85, 0.045, 0.02, M(s * (0.85 + (HX - 0.85) / 2), y, -HZ + 0.012));
  }

  // ---------- Hängeleuchten (Gehäuse + Leuchtfläche nach unten), R31 als Pendel ----------
  // R31: an EINEM Deckengelenk (Stange + zwei Abspannstreben zu den Gehäuseenden) statt zwei starrer Stangen — WARUM:
  // nur so schwingt die Leuchte als Pendel, ohne dass Stangen durch die Decke wandern. Gehäuse + Fläche wie bisher.
  const LEUCHTE_Y = 3.78;
  // Reihenfolge = Gruppe 0 (Backbord +X), 1 (Steuerbord −X), 2 (Heck, quer) — und = Reihenfolge der Punktlichter
  const LICHT_PLATZ = [[2.7, 2.3], [-2.7, 2.3], [0, -3.4]];
  const pendel = bauePendel(W, szene, {
    orte: [[2.7, 2.3, 0], [-2.7, 2.3, 0], [0, -3.4, Math.PI / 2]], deckeBei: () => DECKE,
    licht: V(0, LEUCHTE_Y - 0.15 - DECKE, 0), koerperOben: LEUCHTE_Y + 0.1 - DECKE,
    bau: () => {
      const y = LEUCHTE_Y - DECKE, d = 1.0, w = 0.3, knoten = y + 0.45;
      kasten('spanten', w + 0.08, 0.1, d + 0.08, M(0, y + 0.05, 0));
      ebene('lampe0', w, d, M(0, y - 0.001, 0, Math.PI / 2));
      rohr('spanten', 0.014, V(0, knoten, 0), V(0, 0, 0), 6);
      for (const s of [1, -1]) rohr('spanten', 0.009, V(0, y + 0.1, s * d / 3), V(0, knoten, 0), 6);
    },
  });
  // runde Leuchte über dem Tisch an einer Stange (Gruppe 3)
  const TZ = TISCH.z;
  zylinder('spanten', 0.45, 0.12, M(0, 3.84, TZ), 32);
  dazu('lampe3', new THREE.CircleGeometry(0.37, 32), M(0, 3.779, TZ, Math.PI / 2));
  rohr('spanten', 0.03, V(0, 3.9, TZ), V(0, DECKE, TZ), 8);

  // ---------- Kampfstationen (Hufeisen) ----------
  const huf = baueHufeisen(W, { tz: TZ, funken });
  const { nav, waf, tec } = huf;

  // ---------- Heck: Geräteschränke, Spinde, Lagebretter ----------
  for (const s of [1, -1]) {
    const b = M(s * (HX - 0.05 - 0.75), 0, -3.4, 0, s * -Math.PI / 2); // lokal +z = Raum, Breite entlang Z
    kasten('pult', 2.0, 1.25, 0.75, mal(b, M(0, 0.625, -0.375)));
    kasten('rahmen', 2.04, 0.04, 0.79, mal(b, M(0, 1.27, -0.375)));
    const tM = mal(b, M(0, 0.85, 0.003));
    ebene('tafel', 1.8, 0.5, tM, { kachel: KACHEL.tafel });
    statusReihe((x) => mal(tM, M(x, 0.2, 0.005, Math.PI / 2)), 4, 0.12, ['gruen', 'gruen', 'bernstein', 'gruen'], 2);
    for (let i = 0; i < 6; i++) kasten('kabel', 0.28, 0.02, 0.01, mal(b, M(-0.75 + i * 0.3, 0.35, 0.005))); // Lüftungsschlitze
    kaesten(b, -1.0, 1.0, -0.75, 0);
    for (const x of [4.6, 5.4]) {
      const sb = M(s * x, 0, -HZ + 0.05 + 0.55, 0, 0);
      kasten('pult', 0.76, 2.1, 0.55, mal(sb, M(0, 1.05, -0.275)));
      kasten('rahmen', 0.02, 1.9, 0.01, mal(sb, M(0, 1.05, 0.002)));
      kasten('rahmen', 0.03, 0.18, 0.04, mal(sb, M(0.08, 1.1, 0.02)));
      for (let k = 0; k < 4; k++) kasten('kabel', 0.25, 0.015, 0.01, mal(sb, M(-0.2, 1.75 + k * 0.05, 0.005)));
    }
    hindernisse.push({ minX: s > 0 ? 4.2 : -HX + 0.05, maxX: s > 0 ? HX - 0.05 : -4.2, minZ: -HZ + 0.05, maxZ: -HZ + 0.6 });
  }
  const brett = (b, h, m, v) => { kasten('rahmen', b + 0.08, h + 0.08, 0.06, mal(m, M(0, 0, -0.03))); ebene('deko', b, h, mal(m, M(0, 0, 0.002)), { viertel: v }); };
  brett(1.2, 0.7, M(HX - 0.06, 2.2, -2.4, 0, -Math.PI / 2), 3);
  brett(1.2, 0.7, M(-HX + 0.06, 2.2, -2.4, 0, Math.PI / 2), 1);
  brett(0.8, 0.5, M(-1.6, 2.15, -HZ + 0.06), 2);
  brett(0.8, 0.5, M(1.6, 2.15, -HZ + 0.06), 0);

  // ---------- Schott mit Panzertür (Eingang, Heck) ----------
  kasten('pult', 1.3, 2.15, 0.06, M(0, 1.1, -HZ + 0.03));
  for (const s of [1, -1]) kasten('warn', 0.14, 2.3, 0.14, M(s * 0.72, 1.15, -HZ + 0.07));
  kasten('warn', 1.58, 0.14, 0.14, M(0, 2.3, -HZ + 0.07));
  dazu('rahmen', new THREE.TorusGeometry(0.2, 0.022, 8, 32), M(0, 1.2, -HZ + 0.09));
  kasten('rahmen', 0.4, 0.03, 0.03, M(0, 1.2, -HZ + 0.09)); kasten('rahmen', 0.03, 0.4, 0.03, M(0, 1.2, -HZ + 0.09));
  for (const y of [0.45, 1.85]) for (const s of [1, -1]) kasten('rahmen', 0.12, 0.2, 0.05, M(s * 0.6, y, -HZ + 0.08)); // Riegel
  ebene('warn', 1.4, 0.3, M(0, 0.003, -HZ + 0.25, -Math.PI / 2), { kachel: KACHEL.warn });
  kasten('spanten', 0.2, 0.1, 0.1, M(0, 2.55, -HZ + 0.05));
  ebene('band', 0.16, 0.06, M(0, 2.55, -HZ + 0.101)); // Alarmleuchte über der Tür (Alarmfarbe)

  // ---------- Lagetisch + Kapitänspult ----------
  const kap = baueLagetisch(W, { tz: TZ });

  // ---------- Übersichtsschirm über dem Navigator (zum Kapitän geneigt) ----------
  const { uebersicht, ueM, UE } = baueUebersicht(W, { tz: TZ, rFront: huf.rFront, decke: DECKE, strebeZ: HZ, funken });
  // R31 Drehsirenen links und rechts neben der Übersicht (bausteine.js sirenenOrte)
  const sirenen = baueSirenen(W, szene, { orte: sirenenOrte(uebersicht, UE), deckeBei: () => DECKE });

  // ---------- R30 Schadens-Projektion (Bug-Backbord-Ecke über/hinter der Waffenstation) ----------
  const proj = baueProjektion(W, { mitte: V(...PROJ_A.mitte), auge: kapitaenAugen(TZ).kapAuge, breite: PROJ_A.breite, vor: PROJ_A.vor, ueber: PROJ_A.ueber, seit: PROJ_A.seit, deckeBei: () => DECKE, karte: T.schaden });

  // ---------- R34 Außen-Schirm rechts (E-R34-6): Spiegelbild der Projektion, zwei waagrechte Ausleger auf Gurthöhe ----------
  // WARUM Ausleger statt Deckenstangen: über der Ecke liegen Kabelpritsche (x −4,09 … −4,51) und Rohre (ab x −4,7) — eine
  // Stange träfe sie; außen greift der Ausleger an den Wandgurt, innen an die Bug-Steife bei x −3,1.
  const aussen = baueAussenSchirm(W, { mitte: V(-PROJ_A.mitte[0], AUSSEN_A.y, PROJ_A.mitte[2]), auge: kapitaenAugen(TZ).kapAuge });
  {
    const dy = aussen.rueck(0, 1).y - aussen.rueck(0, 0).y, ly = (AUSSEN_A.arme - aussen.rueck(0, 0).y) / dy, lx = AUSSEN.breite / 2 - 0.35;
    const po = aussen.rueck(lx, ly), pi = aussen.rueck(-lx, ly);
    const qo = V(-HX + 0.12, po.y, po.z), qi = V(-3.1, pi.y, HZ - 0.18);
    for (const [p, q] of [[po, qo], [pi, qi]]) { rohr('spanten', 0.035, p, q, 10); rohr('rahmen', 0.05, p.clone().lerp(q, 0.04), p.clone().lerp(q, 0.09), 12); }
    kasten('rahmen', 0.03, 0.22, 0.22, M(qo.x - 0.015, qo.y, qo.z));
    kasten('rahmen', 0.22, 0.22, 0.03, M(qi.x, qi.y, qi.z - 0.015));
  }

  // ---------- Netze bauen ----------
  const { netze, lampen, lampenF, blinkIdx, griffe } = W.baueNetze(szene);
  const schirme = { navigator: nav.mesh, waffen: waf.mesh, technik: tec.mesh, kapitaen: kap.kapSchirm };
  for (const [k, s] of Object.entries(schirme)) { s.name = 'schirm:' + k; szene.add(s); }
  const lageSchirme = { navigator: nav.lage, waffen: waf.lage, technik: tec.lage };
  for (const [k, s] of Object.entries(lageSchirme)) { s.name = 'lage:' + k; szene.add(s); }
  for (const r of nav.regler) { szene.add(r.mesh); r.setze(0); } // R29: Drehregler unter der Fluglage (eigene Meshes, drehbar)
  szene.add(uebersicht);
  szene.add(proj.mesh); // R30: Projektion (EIN Mesh, Geometrie schon in Raumlage)
  for (const s of [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht, proj.mesh, aussen.mesh]) s.updateMatrixWorld(true);

  // ---------- Hüllen + Verdecker (R27: Hover/Klick vom Tisch, Sichtprüfung der DOM-Tafeln) ----------
  // Hüllen enthalten ihre Schirme sicher (expandByObject); Kapitänspult: Boden bis Oberkante, Breite 0,8 m.
  for (const st of [nav, waf, tec]) { st.huelle.expandByObject(st.mesh); if (st.lage) st.huelle.expandByObject(st.lage); }
  for (const r of nav.regler) nav.huelle.expandByObject(r.mesh);
  for (const st of [nav, waf, tec]) for (const o of Object.values(st.oben)) { o.updateMatrixWorld(true); st.huelle.expandByObject(o); } // R34 Aufsatz + Schwenkarm
  kap.huelle = weltBox(kap.kapB, -0.42, 0.42, 0, 1.17, -0.34, 0.02).expandByObject(kap.kapSchirm);
  kap.huelle.union(weltBox(mal(kap.kapFlM(0), M(0.345, 0, 0, Math.PI / 2)), -0.04, 0.04, 0, 0.11, -0.06, 0.08)); // R34 Feed-Schalter + Klappe
  // Verdecker: grob, eher zu groß als zu klein (WARUM: eine Tafel darf lieber kurz fehlen als durch ein Pult scheinen).
  // Die Hüllen der Pulte stehen als dieselben Objekte darin → eigene Hülle per Identität überspringen.
  // R35: + Navigator-Wangen — WARUM: die halbe Tafel sitzt jetzt dicht an der Wange; schräg von der Seite verdeckt die
  // eigene Wange sie, die eigene Pult-Hülle zählt für die Tafel aber nicht (Durchscheinen). Navigator steht achsparallel → Box exakt.
  const verdecker = [nav.huelle, waf.huelle, tec.huelle, kap.huelle, ...nav.wangen, ...tischVerdecker(TZ)];
  for (const z of RAUM.spanten) for (const s of [1, -1]) verdecker.push(weltBox(M(s * (HX - 0.15), 0, z), -0.16, 0.16, 0, DECKE, -0.16, 0.16));
  for (const x of [-5.0, -3.1, 3.1, 5.0]) verdecker.push(new THREE.Box3(V(x - 0.09, 0, HZ - 0.18), V(x + 0.09, DECKE, HZ)));
  for (const x of [-4.4, -2.2, 2.2, 4.4]) verdecker.push(new THREE.Box3(V(x - 0.09, 0, -HZ), V(x + 0.09, DECKE, -HZ + 0.18)));
  for (const s of [1, -1]) {
    verdecker.push(weltBox(M(s * (HX - 0.05 - 0.75), 0, -3.4, 0, s * -Math.PI / 2), -1.02, 1.02, 0, 1.29, -0.77, 0.01)); // Geräteschrank
    verdecker.push(new THREE.Box3(V(s > 0 ? 4.2 : -HX, 0, -HZ), V(s > 0 ? HX : -4.2, 2.1, -HZ + 0.6)));                   // Spinde
  }
  verdecker.push(weltBox(ueM, -UE.b / 2 - 0.07, UE.b / 2 + 0.07, -UE.h / 2 - 0.07, UE.h / 2 + 0.07, -0.14, 0.01));      // großer Schirm
  verdecker.push(proj.gehaeuse); funken.push(proj.funke); // R30: Projektor (die Fläche selbst ist Licht → kein Verdecker)
  verdecker.push(...aussen.boxen);                         // R34: Außen-Schirm (4 Streifen)
  verdecker.push(...sirenen.gehaeuse);                     // R31: Sirenen (Kuppel + Sockel + Abhängung unten)
  rundeVerdecker(verdecker);

  // ---------- Licht (feste Anzahl) ----------
  const himmel = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
  const tischLicht = new THREE.PointLight(0xffffff, 10, 0, 2); tischLicht.position.set(0, 3.6, TZ);
  const raumLichter = LICHT_PLATZ.map(([x, z]) => { const l = new THREE.PointLight(0xffffff, 16, 0, 2); l.position.set(x, LEUCHTE_Y - 0.15, z); return l; });
  const lichter = [himmel, tischLicht, ...raumLichter];
  for (const l of lichter) { l.castShadow = false; szene.add(l); }
  const umgebung = umgebungFuer(renderer, szene, 0.12);

  // ---------- Alarm + Störung + Ambiente (R27, bausteine.js) ----------
  const dimmFarbe = [...Object.values(schirme), ...Object.values(lageSchirme), uebersicht].map((s) => s.material).concat(MAT.deko, aussen.mesh.material); // R34: Außen-Schirm dimmt mit
  const ambiente = baueAmbiente({ MAT, lampen, lampenF, blinkIdx, himmel, tischLicht, raumLichter, dimmFarbe, rnd });
  // R31: Pendel bewegen die drei Raumlichter mit; die Sirene leiht das Heck-Licht (Gruppe 2)
  const leuchten = pendelSteuerung(pendel, { lichter: raumLichter, lampeMat: [MAT.lampe0, MAT.lampe1, MAT.lampe2], gruppen: [0, 1, 2], rnd });
  const sirene = sirenenSteuerung(sirenen, { licht: raumLichter[2], grenze: new THREE.Box3(V(-HX + 0.3, 0.5, -HZ + 0.3), V(HX - 0.3, DECKE - 0.3, HZ - 0.3)) });

  return schnittstelle({
    szene, W, netze, lampen, hufeisen: huf, kap, uebersicht, verdecker, funken, rauch, lichter, ambiente, umgebung, tz: TZ,
    variante: 'a', decke: DECKE, projektion: proj, pendel, leuchten, sirenen, sirene, aussen, griffe,
    grenze: { minX: -HX + 0.3, maxX: HX - 0.3, minZ: -HZ + 0.3, maxZ: HZ - 0.3 },
    eingang: { pos: new THREE.Vector3(0, RAUM.auge, -HZ + 0.8), blick: new THREE.Vector3(0, 2.0, TZ + 2.0) },
  });
}
