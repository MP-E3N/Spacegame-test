// ZWECK: Action-Kamera im BSG-Dokumentarstil (R35, Nutzer: „bei BSG werden oft die Kameras bzw. Winkel gewechselt, es wird
//        herangezoomt und gewackelt“). EINE Regie für zwei Bilder: rechter Brückenschirm (Außen-Feed, 15–24 Hz) und
//        Außenansicht Modus „kino“ (kamera.js, ~60 Hz). Wirkt wie ein Kameramann im All, nicht wie eine Spielkamera.
// LIEFERT: erstelleActionKamera({ gefecht, laenge, zufall? }) → { kamera (PerspectiveCamera 16:9), name (Text fürs Feed-HUD),
//          aktualisiere(dt, { pos, rot, alpha, hz }?), ereignis(art, staerke?, ort?), setzeWackeln(0..2), einstellung
//          (Testwerte, siehe unten), unschaerfe (0..1, Fokus-Ersatz für einen Weichzeichner der Projektleitung) } · KINO
// EINSTELLUNGEN (Recherche R35, 6 von 7 + Reißschwenk): tele (von weit aufs Schiff / vom Rumpf auf ein Ziel oder einen Abschuss),
//          totale (Lage: Schiff + Angreifer), rumpf (Hüllenkamera, fest), vorbei (Vorbeiflug), schulter (über die Schulter
//          eines Angreifers), crash (Crash-Zoom auf Treffer, 15° → Tele mit Überschwingen); Reißschwenk als Übergang.
// REGIE: Ereignisse aus den Zählern von gefecht (Abschuss, Treffer am Schiff, Hauptbatterie-Salve, Wrack) + ereignis().
//        Priorität zerfällt (Halbwertszeit 2 s). Schnitt bei abgelaufener Einstellung, Ziel weg/verdeckt (≥ 0,3 s) oder neuem
//        Ereignis > 1,5 × Rest-Priorität (Ereignisse < 60 nur alle 4,5 s) — nie vor der Sperre 1,5 s. Unterbrechen ab
//        Priorität 80 als Crash-Zoom (frühestens nach 0,4 s). Nie dieselbe Art zweimal, dasselbe Ziel ≤ 2× in 15 s,
//        spätestens jede 4. Einstellung eine Totale, Treffer → Bündel crash → rumpf → vorbei → Totale. Verdeckt → Ersatz
//        tele → schulter → totale. Gewöhnung: dieselbe Ereignisart binnen 20 s nach ihrem Schnitt zählt nur 30 % —
//        WARUM: die Hauptbatterie feuert alle 2 s, Treffer kommen im Angriff dauernd; sonst liefe nur Bündel an Bündel.
//        Ruhe-Wahl bevorzugt Arten, die in den letzten 8 Einstellungen fehlten (Faktor 2,5).
// REGEL: liest nur (gefecht.schiff.z, angreifer.ziele, zaehler, abschuesse, flak.tuerme, welt.feld, daten.kugeln) — die
//        Simulation bleibt bitgleich. Wackeln = gestapeltes Rauschen (tief/mittel/hoch) über die ABSOLUTE Zeit — WARUM: der
//        15-Hz-Feed und das 60-Hz-Bild tasten dieselbe Kurve ab; Bänder über hz/2,5 werden zu Abtast-Stößen (sonst Alias).
//        Zufall nur für Entscheidungen (zufall, Standard Math.random — Darstellung, nicht Sim). Keine neuen Objekte je Aufruf.
//        Die Kamera steht nie in einer Rumpfkugel oder einem Asteroiden (Auswahl prüft, jeder Aufruf schiebt notfalls hinaus).
//        SONNE (R35 Nachbesserung, Befund Browser: Hüllenkamera blickte in die Sonne, Bild weiß): Auswahl verlangt Blick ≥
//        halber waagerechter Bildwinkel + 10° (+ Drehung unterwegs) neben SONNE_RICHTUNG, sonst Ersatzliste; im Lauf: Sonne
//        nah ≥ 0,3 s → Schnitt (Grund „sonne“), bis dahin drückt der Kameramann den Blick knapp vorbei; Reißschwenk nur in
//        einer Richtung ohne Sonne. Hüllenkamera blickt immer auf den eigenen Rumpf (ein Angreifer neigt den Blick nur).
// R36 (Nutzer: „mehr Kameraperspektiven, und definitiv aus dem herausgezoomten Bild heranzoomen und fokussieren, gerne auch
//        Geschützturm-POVs“) — fünf neue Arten:
//        anzoom (Totale 45–55° → Tele 3,5–10°, langsam über die log. Skala oder ruckartig per Feder; Unschärfe hoch → 0,
//          zählt als Totale), turm (POV hinter/über einem feuernden Turm, Blick entlang des Rohrs, 45° → 14–20° oder fest
//          8–12° „OPTIK“; Bild-oben = Schiffs-oben), blase (Totale auf die Abwehrblase, zählt als Totale), abfang (Hüllenkamera
//          seitlich, Blick auf den Eintrittspunkt einer Rakete in die Blase, Bildwinkel zieht mit), verfolger (hinter einer
//          Rakete aufs Schiff). Raketen/Blase lesen (E-R36-5, alles optional): gefecht.raketen { max, anzahlAktiv, aktiv,
//          pos/vorPos/vel (×3), alter?, statistik.gestartet }, gefecht.nahabwehr { an, radius, kapsel { zA, zB, rKern },
//          ereignisse (Ring { takt, art, ort }), zaehler.abfaenge }. Fehlt etwas → keine Abfang-/Blasen-Einstellungen.
//        WARUM Wackeln bei anzoom/turm/blase mit dem Bildwinkel kleiner: im Tele würde dasselbe Winkelzittern das Bild
//        unlesbar machen (Ziel ≤ 3 % der Bildhöhe); der Nachführ-Versatz (aimOff) schrumpft beim Hineinzoomen mit.
// R46 RAKETEN-VORRANG (Nutzer: „anfliegende Raketen etwas stärker priorisieren — Raketen vor Jägern, aber nicht
//        ausschließlich“; KINO.raketenVorrang). Wirkt nur, solange eine Rakete aufs eigene Schiff zufliegt (eintritt endlich):
//        Salvenstart „raketen“ 35 → 60 (schneidet sofort) mit kurzer Gewöhnung (6 s), „rakete“ gewöhnt nur auf 60 % statt 30 %;
//        Raketen-Ereignis schiebt sich vor ein Treffer-Bündel; Ruhe-Wahl kennt abfang/verfolger; Lagebild fährt öfter heran und
//        dann auf die Salve; Tele bevorzugt Jäger statt Schiff; unbeschädigte Raketen zuerst. REGELUNG über die Feed-Zeit
//        während Salven (Halbwertszeit 20 s): Raketen > 42 % oder (Jäger knapp < 38 % und Raketen vorn) → Raketen-Zuschläge aus;
//        Jäger knapp → keine Jäger-Einstellung wird von einem Raketen-Ereignis weggeschnitten, Tele/Schulter ×2, Totale ÷2.
//        WARUM so viel: feste Gewichte gaben je nach Salve 44–53 % Raketen und nur 25–27 % Jäger. Ohne Raketen: dieselben
//        Schnitte wie R45 (kein zusätzlicher Zufallszug; Fingerabdruck im Test). Messung siehe tests/actionkamera.mjs (R46).
// einstellung: { nr, art, name, start, alter, dauer, grund, schnitte, verdeckt, zielWeg, wackel (rad), fov, prio, ziel (id | −1),
//          sonne (nah am Bild), reiss (Reißschwenk läuft), motiv (Vector3, Welt), turm (Index | −1), rakete (Index | −1),
//          fokusU (Unschärfe-Anteil der Zoomfahrt), zoomEnde (s ab Einstellungsbeginn | −1), fStart, fEnd }
import * as THREE from 'three';
import { SONNE_RICHTUNG } from './weltraum.js';

const G = Math.PI / 180;
const ART = (dauer, tief, mittel, stoss, verz) => Object.freeze({ dauer: Object.freeze(dauer), tief, mittel, stoss, verz });
export const KINO = Object.freeze({
  sperre: 1.5, sperreHart: 0.4, halbwert: 2, unterbrechen: 80, faktor: 1.5,
  ereignisAbstand: 4.5,   // s zwischen Ereignis-Schnitten unter Priorität 60 (Recherche: „≥ 4–6 s zwischen Auto-Schnitten“)
  unterbrechAbstand: 6,   // s zwischen zwei Unterbrechungen
  verdecktSchnitt: 0.3, gewoehnung: 20, gewoehnungFaktor: 0.3, zielMax: 2, zielFenster: 15, totaleJede: 4,
  fovMin: 3, fovMax: 55, aspect: 16 / 9,
  zielGroesse: 24,        // m — sichtbare Größe eines Kanonenboots (Drohnen-Grafik skala 2)
  // R46: raketen (Salvenstart) 35 → 60 — WARUM ≥ 60: schneidet nach der Sperre sofort, ohne Ereignis-Abstand (Raketen FRÜH);
  // bleibt unter treffer (70) und unterbrechen (80), ein Treffer am Schiff geht weiter vor
  prio: Object.freeze({ zerstoert: 100, schwer: 85, kollision: 75, treffer: 70, rakete: 65, stoss: 55, salve: 50, abfang: 45, abschuss: 40,
    raketen: 60, buendel: 60, ruhe: 10, anzoom: 30 }),
  // R46 (Nutzer: „anfliegende Raketen etwas stärker priorisieren — Raketen vor Jägern, aber nicht ausschließlich“). Wirkt NUR,
  // solange eine Rakete aufs eigene Schiff zufliegt (eintritt endlich) — ohne Raketen bleibt jede Entscheidung wie in R45.
  // ruheAbfang/ruheVerfolger = Ruhe-Gewichte der Raketen-Arten (fest, ohne Fehlt-Zuschlag — WARUM: sonst zöge der Zuschlag
  // sie bei jeder Salve auf ×2,5 und die Jäger fielen unter 30 %); lageRakete = Anteil der Lagebilder (Heranzoomen), die statt
  // auf ein Rumpfteil auf die anfliegende Salve fahren (die Jäger-Hälfte bleibt); lageAnzoom = Anteil Heranzoomen am Lagebild
  // bei Salve (sonst 0,55; WARUM: die Totale zeigt Raketen nur als Punkte); teleZiel = Tele auf einen Jäger statt aufs Schiff
  // bei Salve (sonst 0,45; die Raketen-Zeit soll aus Schiff/Lage kommen, nicht von den Jägern); fenster = Eintrittszeit (s)
  // fürs Heranzoomen (WARUM ≥ 2,5 s: die Zoomfahrt braucht 1,3–4,5 s, sonst ist die Rakete vor dem Tele weg); verfolgerBis =
  // Eintrittszeit, bis zu der der Verfolger eine Rakete nimmt (vorher 4 s — WARUM 6: die Flak holt Raketen oft schon 4 s vor
  // dem Rumpf, im alten Fenster gab es kaum Kandidaten); gewoehnungFaktor = Gewöhnung des Ereignisses „rakete“ (sonst 0,3 —
  // WARUM milder: in einer Salve kommt alle 0,15 s eine Rakete, mit 0,3 zählte nur die erste; mit 0,6 → 39 schlägt die nächste
  // eine Ruhe-Einstellung, wartet aber den Ereignis-Abstand von 4,5 s ab).
  // Regelung (WARUM: feste Gewichte gaben je nach Salve 44–53 % Raketen und 25–27 % Jäger): halbwert = Gedächtnis (s) der
  // Feed-Zeit während Salven; rakMax = Raketen-Anteil, ab dem die Zuschläge aussetzen („nicht ausschließlich“); jaegerMin =
  // Jäger-Anteil, unter dem Jäger „knapp“ sind (0,38 statt 0,30 — WARUM: die Regie zählt die ganze Salvenzeit, der Test die
  // gemischte Lage; mit 0,32/0,35 lag die gemischte Lage bei 28–30 %); jaegerFaktor = Zuschlag Tele/Schulter (Totale ÷) bei
  // Jäger knapp; gebremst = Faktor auf die Ereignisse „rakete“/„abfang“, solange gebremst wird.
  raketenVorrang: Object.freeze({ ruheAbfang: 0.3, ruheVerfolger: 0.2, lageRakete: 0.8, lageAnzoom: 0.85, teleZiel: 0.7,
    fenster: Object.freeze([2.5, 8]), verfolgerBis: 6, gewoehnungFaktor: 0.6,
    halbwert: 20, rakMax: 0.42, jaegerMin: 0.38, jaegerFaktor: 2, gebremst: 0.6 }),
  // R36: Heranzoomen — Startwinkel, Endwinkel (Grenzen), Anteil ruckartig (Ruhe / Ereignis), Unschärfe zu Beginn
  anzoom: Object.freeze({ start: [45, 55], ende: [3.5, 10], ruck: 0.35, ruckEreignis: 0.7, u0: [0.65, 0.8] }),
  // R36: Turm-POV — Kamera kb × Mündungsabstand hinter, ku × Turmgröße über dem Zapfen (erste freie Stelle gilt)
  turmKam: Object.freeze([[1.2, 2.6], [0.8, 3.2], [0.4, 3.8], [0.1, 4.6]]),
  // NB-PDC-POV: Kamera m hinter / m über dem Drehpunkt (kleine Lafette, Sockel 1,6 m). R37: höhere Stellen dazu — WARUM:
  // die Lafetten sitzen in ihren (bewusst zu großen) Rumpfkugeln, die Hülle reicht bis 5,3 m über den Drehpunkt (Messung
  // Bollwerk); mit 1,8–3,4 m lag die Kamera fast immer im Rumpf (R36: 1 PDC-Einstellung in 10 Seeds)
  pdcKam: Object.freeze([[4, 1.8], [2.5, 2.6], [1, 3.4], [3, 4.5], [1.5, 5.5], [4, 6.5]]),
  reiss: Object.freeze({ anteil: 0.3, dauer: 0.22, winkel: 110 * G, nach: 25 * G }),
  // Sonne (R35 Nachbesserung): rand beim Auswählen über dem halben waagerechten Bildwinkel, schulter = Zuschlag (Angreifer
  // kurvt), schnitt = ab da zählt sie als „im Bild“ (wie verdeckt), halten = so weit drückt der Kameramann den Blick weg
  sonne: Object.freeze({ rand: 10 * G, schulter: 15 * G, schnitt: 5 * G, halten: 2 * G, reissRand: 4 * G }),
  buendel: Object.freeze([1.5, 3]),
  // dauer [s] · tief/mittel = Handwackeln in Grad (0,7 Hz / 5 Hz) · stoss = Anteil des Treffer-Stoßes · verz = Nachführ-Verspätung s
  art: Object.freeze({
    tele: ART([3, 6], 0.10, 0.03, 0.5, 0.25),
    totale: ART([4, 7], 0.12, 0, 0.2, 0.3),
    rumpf: ART([2, 4], 0, 0, 1.0, 0.15),
    vorbei: ART([1.5, 3], 0.25, 0.08, 0.6, 0.2),
    schulter: ART([2, 4], 0.35, 0.12, 0.6, 0.2),
    crash: ART([2, 3], 0.12, 0.05, 0.8, 0.15),
    anzoom: ART([4, 7], 0.10, 0.03, 0.4, 0.15),
    turm: ART([2.5, 4], 0.06, 0.04, 0.8, 0.1),
    blase: ART([3, 5], 0.12, 0, 0.3, 0.3),
    abfang: ART([2, 4.5], 0.05, 0.02, 1.0, 0.15),
    verfolger: ART([2, 3], 0.3, 0.1, 0.6, 0.12),
  }),
});

const ERSATZ = ['tele', 'anzoom', 'schulter', 'totale'];
/** Arten, die als Lagebild („Totale“) zählen — WARUM anzoom: sie beginnt weit und zeigt die Lage, bevor sie heranfährt */
export const TOTALEN = Object.freeze({ totale: true, anzoom: true, blase: true });

export function erstelleActionKamera({ gefecht, laenge, zufall = Math.random }) {
  const L = laenge || gefecht.daten?.laenge || 255;
  const z = gefecht.schiff.z, ziele = gefecht.angreifer.ziele, zaehler = gefecht.zaehler;
  const kugeln = gefecht.daten?.kugeln?.length ? gefecht.daten.kugeln : [{ x: 0, y: 0, z: 0, r: 0.15 * L }];
  const NK = kugeln.length, marge = Math.max(2, 0.02 * L);
  let zMin = Infinity, zMax = -Infinity;
  for (const k of kugeln) { zMin = Math.min(zMin, k.z - k.r); zMax = Math.max(zMax, k.z + k.r); }
  // Asteroiden einmal flach ablegen: x, y, z, r (Sichtlinie, etwas kleiner), rIn (Sperre, umschließend + Rand)
  const feld = gefecht.welt?.feld ?? [], NA = feld.length, AST = new Float64Array(NA * 5);
  feld.forEach((a, i) => {
    const s = a.skala ?? [a.r, a.r, a.r], mittel = (s[0] + s[1] + s[2]) / 3 || 1, gross = Math.max(s[0], s[1], s[2]);
    AST.set([a.x, a.y, a.z, a.r * 0.85, a.r * gross / mittel * 1.1 + 2], i * 5);
  });
  const KW = new Float64Array(NK * 3); // Kugelmitten in Welt (je Aufruf neu gerechnet)

  const kamera = new THREE.PerspectiveCamera(30, KINO.aspect, 1, 40000);
  const S = new THREE.Vector3(), Q = new THREE.Quaternion(), Qi = new THREE.Quaternion();
  const kamPos = new THREE.Vector3(), subj = new THREE.Vector3(), subjVor = new THREE.Vector3(), kamVor = new THREE.Vector3();
  const aimOff = new THREE.Vector3(), aimVel = new THREE.Vector3(), aimZiel = new THREE.Vector3(), blick = new THREE.Vector3();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  const w1 = new THREE.Vector3(), w2 = new THREE.Vector3(), w3 = new THREE.Vector3(), qT = new THREE.Quaternion(), qBasis = new THREE.Quaternion();
  const OBEN = new THREE.Vector3(0, 1, 0), VORN = new THREE.Vector3(0, 0, 1), LINKS = new THREE.Vector3(1, 0, 0);
  // aktuelle Einstellung (ein festes Objekt, beim Schnitt überschrieben)
  const E = {
    art: '', name: '', start: 0, dauer: 0, prio: 0, subj: 'schiff', lokal: new THREE.Vector3(), idx: -1, id: -1,
    welt: new THREE.Vector3(), modus: 'welt', off: new THREE.Vector3(), drift: new THREE.Vector3(), hoch: new THREE.Vector3(),
    rumpfHoch: false, mArt: 0, fov: 30, groesse: L, fill: 0.6, zoomSuche: false, crash: false, b: 30, nah: 1, blickZiel: false,
    // R36: Zoomfahrt (kurve = langsam/direkt, ruck = Feder), Turm, Rakete
    kurve: false, ruck: false, fStart: 30, fEnd: 30, tHalt: 0, tFahrt: 0, tZoomEnde: -1, u0: 0, boden: false,
    turm: -1, pdc: -1, kb: 0, ku: 0, schussVor: 0, letzterSchuss: 0, still: false, rak: -1, rakAlter: 0, rakTot: false, rakVel: new THREE.Vector3(),
  };
  const einstellung = { nr: 0, art: '', name: '', start: 0, alter: 0, dauer: 0, grund: 'start', schnitte: 0, verdeckt: false,
    zielWeg: false, wackel: 0, fov: 30, prio: 0, ziel: -1, sonne: false, reiss: false,
    motiv: new THREE.Vector3(), turm: -1, pdc: -1, rakete: -1, fokusU: 0, zoomEnde: -1, fStart: 0, fEnd: 0 };
  const offen = { art: '', prio: 0, t: -1e9, ort: new THREE.Vector3(), hatOrt: false, rak: -1 };
  // R36: Turm-Lage (Welt) + Hilfsvektoren der neuen Einstellungen (fest, keine neuen Objekte je Aufruf)
  const tPiv = new THREE.Vector3(), tDir = new THREE.Vector3(), tHint = new THREE.Vector3(), tHoch = new THREE.Vector3();
  const r1 = new THREE.Vector3(), r2 = new THREE.Vector3(), r3 = new THREE.Vector3(), eLok = new THREE.Vector3();
  const TU = gefecht.flak?.tuerme ?? [], NT = TU.length;
  // Turm-Kugeln (Schiffs-lokal: x, y, z, r) für die Sichtlinie der Turm-Kamera — WARUM: die Rumpfkugeln sind zu grob,
  // ein Nachbarturm stünde sonst mitten im Bild
  const TK = new Float64Array(NT * 4);
  TU.forEach((tu, i) => { const l = tu.lafette, u = l.oben === false ? -1 : 1, s = l.s || 1;
    TK.set([l.x, l.y + u * (l.zapfen?.y ?? 2 * s), l.z, 2.2 * s], i * 4); });
  // Ersatz-Kapsel, falls die Nahabwehr keine liefert (Achse z, Radius um die Rumpfkugeln)
  const KAPSEL_ERSATZ = { zA: 0, zB: 0, rKern: 0 };
  { let a = Infinity, b = -Infinity, r = 0;
    for (const k of kugeln) { a = Math.min(a, k.z); b = Math.max(b, k.z); r = Math.max(r, Math.hypot(k.x, k.y) + k.r); }
    KAPSEL_ERSATZ.zA = a; KAPSEL_ERSATZ.zB = b; KAPSEL_ERSATZ.rKern = r; }
  const abfOrt = { x: 0, y: 0, z: 0 }; // R38: Ort des letzten Flak-Abschusses (fest, keine Objekte je Bild)
  let gelStoss = -1, gemeldet = null, gelAbfang = -1, gelGestartet = -1, letzterAbfangT = -1e9, fovAimVor = 30;
  const gewoehnt = Object.create(null); // Ereignisart → Zeit ihres letzten Schnitts
  const zielHist = { id: new Int32Array(16).fill(-1), t: new Float64Array(16), i: 0 };
  const buendel = []; // höchstens 4 Einträge, nur beim Schnitt verändert
  const reiss = { an: false, t0: 0, dauer: 0, dir: 1, art: '', grund: '', nachT0: -1, nachDir: 1 };
  const saat = zufall() * 1000;
  let t = 0, wackelRegler = 1, trauma = 0, fovIst = 30, fovVel = 0, zl = Math.log(30), zlV = 0, zoomFehler = 0, zoomUhr = 0, unschaerfe = 0;
  let fokusT0 = -1e9, crashT0 = -1e9, stossU = 0, verdecktSeit = 0, sonneSeit = 0, zielWeg = false, erst = true, letzteArt = '';
  let seitTotale = 0, letzterEreignisSchnitt = -1e9, letzteUnterbrechung = -1e9, letzterSchnitt = 0, alpha = 1, hz = 60;
  let gelAbschuss = 0, gelTreffer = 0, gelSchaden = 0, gelTakt = 0, warZerstoert = false, schadenFenster = 0;
  const salveGel = new Float64Array(gefecht.flak?.tuerme?.length ?? 0);
  // WARUM ab Erzeugung zählen: eine mitten im Gefecht erzeugte Regie soll alte Abschüsse nicht als neu melden
  gelAbschuss = zaehler.abschuesse; gelTreffer = zaehler.trefferAmSchiff; gelSchaden = zaehler.schadenAmSchiff; gelTakt = zaehler.takt;
  warZerstoert = !!z.zerstoert;
  gefecht.flak?.tuerme?.forEach((tu, i) => { salveGel[i] = tu.schuesse; });
  const wahl = (a, b) => a + (b - a) * zufall();
  const rest = (p0, alter) => p0 * Math.pow(0.5, alter / KINO.halbwert);

  // ---------------- Rauschen (deterministisch über die absolute Zeit) ----------------
  const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7 + saat) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const glatt = (x, k) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = hash(i, k); return a + (hash(i + 1, k) - a) * u; };
  // WARUM Abtast-Stoß über hz/2,5: ein 11-Hz-Stoß, mit 15 Hz abgetastet, erschiene als langsames Schaukeln (Alias)
  const band = (f, k) => (f > hz / 2.5 ? hash(Math.floor(t * hz), k + 50) * 0.8 : glatt(t * f, k));

  // ---------------- Lage / Hilfen ----------------
  const zuWelt = (lokal, out) => out.copy(lokal).applyQuaternion(Q).add(S);
  function zielPos(i, out) {
    const p = ziele[i].pos, q = ziele[i].vorPos ?? p;
    return out.set(q.x + (p.x - q.x) * alpha, q.y + (p.y - q.y) * alpha, q.z + (p.z - q.z) * alpha);
  }
  function kugelnWelt() {
    for (let i = 0; i < NK; i++) {
      v1.set(kugeln[i].x, kugeln[i].y, kugeln[i].z).applyQuaternion(Q).add(S);
      KW[i * 3] = v1.x; KW[i * 3 + 1] = v1.y; KW[i * 3 + 2] = v1.z;
    }
  }
  /** Punkt in einer Rumpfkugel (mit Rand) oder einem Asteroiden? */
  function drin(p, rand = marge) {
    for (let i = 0; i < NK; i++) {
      const dx = p.x - KW[i * 3], dy = p.y - KW[i * 3 + 1], dz = p.z - KW[i * 3 + 2], r = kugeln[i].r + rand;
      if (dx * dx + dy * dy + dz * dz < r * r) return true;
    }
    for (let i = 0; i < NA; i++) {
      const o = i * 5, dx = p.x - AST[o], dy = p.y - AST[o + 1], dz = p.z - AST[o + 2], r = AST[o + 4];
      if (dx * dx + dy * dy + dz * dz < r * r) return true;
    }
    return false;
  }
  /** Schiebt p aus Kugeln/Asteroiden hinaus (Notbremse, z. B. wenn ein Angreifer die Schulterkamera dicht am Rumpf vorbeizieht). */
  function hinaus(p, rand = marge) {
    for (let n = 0; n < 3; n++) {
      let geschoben = false;
      for (let i = 0; i < NK + NA; i++) {
        const ast = i >= NK, o = ast ? (i - NK) * 5 : i * 3, A = ast ? AST : KW;
        const r = ast ? AST[o + 4] : kugeln[i].r + rand;
        const dx = p.x - A[o], dy = p.y - A[o + 1], dz = p.z - A[o + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2) || 1e-6, f = (r * 1.001) / d;
        p.set(A[o] + (d2 > 0 ? dx : 0) * f, A[o + 1] + (d2 > 0 ? dy : r * 1.001), A[o + 2] + (d2 > 0 ? dz : 0) * f);
        geschoben = true;
      }
      if (!geschoben) return;
    }
  }
  /** Kamera der laufenden Einstellung aus Rumpf/Asteroiden schieben. R37: Turm/NB-PDC zusätzlich entlang der Turm-Hochachse
   *  (tHoch, von kamPunkt gesetzt) — WARUM: die NB-PDC sitzen zwischen sich überlappenden Rumpfkugeln; das radiale Hinausschieben
   *  (3 Durchgänge) schob die Kamera dort von einer Kugel in die nächste (SAAT 1: 14 Bilder im Rumpf, NB-PDC 10 · UNTEN). */
  function kamRaus() {
    hinaus(kamPos, E.modus === 'turm' ? 0.3 : marge);
    if (E.modus === 'turm') for (let n = 0; n < 40 && drin(kamPos, 0.3); n++) kamPos.addScaledVector(tHoch, 0.5);
  }
  /** Sichtlinie a → b frei? mitRumpf: auch die Rumpfkugeln (Ziel außerhalb des Schiffs). */
  function frei(a, b, mitRumpf) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1;
    const n = mitRumpf ? NK + NA : NA;
    for (let j = 0; j < n; j++) {
      const ast = j < NA, o = ast ? j * 5 : (j - NA) * 3, A = ast ? AST : KW, r = ast ? AST[o + 3] : kugeln[j - NA].r * 0.9;
      const cx = A[o] - a.x, cy = A[o + 1] - a.y, cz = A[o + 2] - a.z;
      let u = (cx * dx + cy * dy + cz * dz) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = cx - dx * u, qy = cy - dy * u, qz = cz - dz * u;
      if (qx * qx + qy * qy + qz * qz < r * r) return false;
    }
    return true;
  }
  const fitFov = (groesse, dist, fill) => 2 * Math.atan(groesse / (2 * Math.max(1, dist) * fill) / KINO.aspect) / G;
  function zielZaehl(id) {
    let n = 0;
    for (let k = 0; k < 16; k++) if (zielHist.id[k] === id && t - zielHist.t[k] < KINO.zielFenster) n++;
    return n;
  }
  function waehleZiel(dMin, dMax) {
    let best = -1, bestW = -1;
    for (let i = 0; i < ziele.length; i++) {
      const c = ziele[i];
      if (!c.aktiv || zielZaehl(c.id) >= KINO.zielMax) continue;
      const d = zielPos(i, v1).distanceTo(S);
      if (d < dMin || d > dMax) continue;
      const w = (c.angriff ? 2 : 1) * (0.3 + zufall());
      if (w > bestW) { bestW = w; best = i; }
    }
    return best;
  }
  /** Rumpfpunkt (lokal) in Richtung dirLokal: Kugel mit dem größten Vorsprung, Kamera knapp außen. → Kugelindex oder −1 */
  function rumpfPunkt(dirLokal, out, versuch = 0) {
    let best = -1, bestW = -Infinity;
    for (let i = 0; i < NK; i++) {
      const k = kugeln[i], w = k.x * dirLokal.x + k.y * dirLokal.y + k.z * dirLokal.z + k.r - (versuch ? zufall() * 0.15 * L : 0);
      if (w > bestW) { bestW = w; best = i; }
    }
    const k = kugeln[best];
    out.set(k.x, k.y, k.z).addScaledVector(dirLokal, k.r + marge * 1.5);
    return best;
  }
  const seitenName = (d) => (Math.abs(d.y) > Math.max(Math.abs(d.x), Math.abs(d.z)) ? (d.y > 0 ? 'OBEN' : 'UNTEN')
    : Math.abs(d.x) >= Math.abs(d.z) ? (d.x > 0 ? 'BACKBORD' : 'STEUERBORD') : d.z > 0 ? 'BUG' : 'HECK');
  const nr2 = (id) => String(id % 100).padStart(2, '0');
  /** nächster Angreifer (aktiv) zum Schiff → Index oder −1 */
  function naechsterAngreifer() {
    let best = -1, bd = Infinity;
    for (let i = 0; i < ziele.length; i++) {
      if (!ziele[i].aktiv) continue;
      const d = zielPos(i, v1).distanceToSquared(S) * (ziele[i].angriff ? 0.5 : 1);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // ---------------- R36: Türme ----------------
  /** Turmlage in Welt → tPiv (Zapfen), tDir (Rohr), tHint (waagerecht nach hinten im Turm-Rahmen), tHoch (Turm-Hochachse).
   *  Kette wie flak.js muendungLokal: Turm-Rahmen (sin g·cos n, sin n, cos g·cos n); unten montiert (x, y, z) → (−x, −y, z). */
  function turmLage(i) {
    const tu = TU[i], l = tu.lafette, u = l.oben === false ? -1 : 1;
    const vg = tu.vorGier ?? tu.gier, vn = tu.vorNick ?? tu.nick;
    let dg = tu.gier - vg; dg -= 2 * Math.PI * Math.round(dg / (2 * Math.PI)); // WARUM: Gier springt sonst über ±π
    const g = vg + dg * alpha, n = vn + (tu.nick - vn) * alpha;
    const sg = Math.sin(g), cg = Math.cos(g), sn = Math.sin(n), cn = Math.cos(n), zz = l.zapfen?.z ?? 0, zy = l.zapfen?.y ?? 0;
    tPiv.set(l.x + u * zz * sg, l.y + u * zy, l.z + zz * cg).applyQuaternion(Q).add(S);
    tDir.set(u * sg * cn, u * sn, cg * cn).applyQuaternion(Q);
    tHint.set(-u * sg, 0, -cg).applyQuaternion(Q);
    tHoch.set(0, u, 0).applyQuaternion(Q);
  }
  /** Sichtlinie a → b an den Türmen vorbei (ohne Turm `ausser`)? */
  function freiTuerme(a, b, ausser) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1;
    for (let j = 0; j < NT; j++) {
      if (j === ausser) continue;
      const o = j * 4; r3.set(TK[o], TK[o + 1], TK[o + 2]).applyQuaternion(Q).add(S);
      const cx = r3.x - a.x, cy = r3.y - a.y, cz = r3.z - a.z, r = TK[o + 3];
      let u = (cx * dx + cy * dy + cz * dz) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = cx - dx * u, qy = cy - dy * u, qz = cz - dz * u;
      if (qx * qx + qy * qy + qz * qz < r * r) return false;
    }
    return true;
  }
  /** Ziel (Index in ziele), das Turm i gerade bekämpft — nur wenn er feuert (Gatling dreht / Batterie ausgerichtet) → −1.
   *  R37 still = true: auch eine Gatling, die ihr Ziel nur verfolgt (ausgerichtet, Rohre stehen) — WARUM: im Bollwerk-
   *  Gefecht halten die Gatlings nach ~60 s das Feuer, obwohl Angreifer in 300–700 m stehen und die Türme ihnen folgen
   *  (Messung R36 und R37 gleich); das Turm-Bild hing dann allein an der Hauptbatterie und damit am Gefechtsverlauf
   *  (R37: Batterie ohne Ziel → Turm-Anteil 4,4 %). Ein Turm, der sein Ziel verfolgt, ist dasselbe Bild ohne Mündungsfeuer. */
  function turmZiel(i, still = false) {
    const tu = TU[i], b = gefecht.ki?.befehle?.[i];
    if (!b || b.zielId == null || tu.gesperrt) return -1;
    if (!still && tu.typ === 'flak' && !(tu.spin > 0.25)) return -1; // Gatling dreht = feuert; Batterie: Ziel genügt (feuert in Salven)
    if (!tu.ausgerichtet) return -1; // WARUM: ein noch schwenkender Turm zeigt am Ziel vorbei (Ziel nicht im Bild)
    for (let k = 0; k < ziele.length; k++) {
      if (ziele[k].id !== b.zielId || !ziele[k].aktiv) continue;
      const d = zielPos(k, r1).distanceTo(S);
      return d > 150 && d < 5000 ? k : -1;
    }
    return -1;
  }
  /** Gatling im Sperrfeuer (kein Einzelziel, Rohre drehen, ausgerichtet, Sperrpunkt 300–4000 m) — WARUM auch das: der
   *  Turm-POV hinge sonst an den wenigen Sekunden gezielten Feuers (am echten Stand 4–9 % statt 8–12 %); BSG zeigt gerade
   *  das Sperrfeuer ins Leere mit den Flak-Wolken */
  function turmSperre(i) {
    const tu = TU[i], b = gefecht.ki?.befehle?.[i];
    if (!b || b.zielId != null || tu.gesperrt || tu.typ !== 'flak' || !(tu.spin > 0.25) || !b.punkt) return false;
    const d = zuWelt(r1.set(b.punkt.x, b.punkt.y, b.punkt.z), r1).distanceTo(S);
    return d > 300 && d < 4000;
  }
  function turmDa() { // WARUM zielZaehl wie in bauTurm: sonst „da“, aber jeder Kandidat abgelehnt (Befund R36 echt: 25–45 % Fehlwahl)
    for (let i = 0; i < NT; i++) { const zi = turmZiel(i, true); if ((zi >= 0 && zielZaehl(ziele[zi].id) < KINO.zielMax) || (zi < 0 && turmSperre(i))) return true; }
    return pdcKandidat() >= 0;
  }
  // R36 Nachauftrag: letztes Ziel je Turm (für „Abschuss → der Turm, der es bekämpft hat“)
  const turmZielLetzt = new Int32Array(NT).fill(-1), turmZielT = new Float64Array(NT).fill(-1e9);
  function merkeTurmZiele() {
    const bf = gefecht.ki?.befehle; if (!bf) return;
    for (let i = 0; i < NT; i++) { const id = bf[i]?.zielId; if (id != null) { turmZielLetzt[i] = id; turmZielT[i] = t; } }
  }
  /** Turm, dessen letztes Ziel nicht mehr lebt und der es zuletzt (≤ 1,5 s) bekämpft hat → Index oder −1 */
  function abschussTurm() {
    let best = -1, bt = -1e9;
    for (let i = 0; i < NT; i++) {
      const id = turmZielLetzt[i]; if (id < 0 || t - turmZielT[i] > 1.5 || turmZielT[i] <= bt) continue;
      let lebt = false; for (let k = 0; k < ziele.length; k++) if (ziele[k].id === id && ziele[k].aktiv) { lebt = true; break; }
      if (!lebt) { best = i; bt = turmZielT[i]; }
    }
    return best;
  }
  /** NB-PDC-Lage (Schiffsrahmen: gier 0 = +Z, gier > 0 zu +X, nick > 0 nach +Y; ny ±1 = oben/unten) → tPiv, tDir, tHint, tHoch */
  function pdcLage(j) {
    const l = gefecht.nahabwehr.lafetten[j], vg = l.vorGier ?? l.gier, vn = l.vorNick ?? l.nick;
    let dg = l.gier - vg; dg -= 2 * Math.PI * Math.round(dg / (2 * Math.PI));
    const g = vg + dg * alpha, n = vn + (l.nick - vn) * alpha, sg = Math.sin(g), cg = Math.cos(g), sn = Math.sin(n), cn = Math.cos(n);
    tPiv.set(l.x, l.y, l.z).applyQuaternion(Q).add(S);
    tDir.set(sg * cn, sn, cg * cn).applyQuaternion(Q);
    tHint.set(-sg, 0, -cg).applyQuaternion(Q);
    tHoch.set(0, l.ny < 0 ? -1 : 1, 0).applyQuaternion(Q);
  }
  /** NB-PDC, die eine Rakete kurz vor/in der Blase bekämpft und schon ungefähr darauf zeigt (≤ 20°) → Index oder −1 */
  function pdcKandidat(ausser = 0) {
    const NB = gefecht.nahabwehr, R = gefecht.raketen; if (!NB?.an || !NB.lafetten || !R?.aktiv || !(R.anzahlAktiv > 0)) return -1;
    let best = -1, bt = Infinity;
    for (let j = 0; j < NB.lafetten.length && j < 31; j++) {
      const l = NB.lafetten[j]; if ((ausser & (1 << j)) || l.zielArt !== 1 || !R.aktiv[l.ziel]) continue;
      const te = eintritt(l.ziel); if (te > 2.5) continue;
      pdcLage(j); raketePos(l.ziel, r3).sub(tPiv);
      if (r3.dot(tDir) < Math.cos(20 * G) * r3.length()) continue;
      if (te < bt) { bt = te; best = j; }
    }
    return best;
  }

  // ---------------- R36: Raketen + Abwehrblase (optional) ----------------
  const kapsel = () => gefecht.nahabwehr?.kapsel ?? KAPSEL_ERSATZ;
  const blasenR = () => kapsel().rKern + (gefecht.nahabwehr?.radius ?? 120);
  function raketePos(k, out) {
    const R = gefecht.raketen, o = k * 3, p = R.pos, q = R.vorPos ?? p;
    return out.set(q[o] + (p[o] - q[o]) * alpha, q[o + 1] + (p[o + 1] - q[o + 1]) * alpha, q[o + 2] + (p[o + 2] - q[o + 2]) * alpha);
  }
  const rakVel = (k, out) => { const v = gefecht.raketen.vel, o = k * 3; return out.set(v[o], v[o + 1], v[o + 2]); };
  /** Zeit (s) bis Rakete k die Blase erreicht (0 = schon drin, ∞ = fliegt nicht darauf zu). Lokal: Kapsel um die z-Achse. */
  function eintritt(k) {
    const R = gefecht.raketen, o = k * 3, kp = kapsel();
    Qi.copy(Q).invert();
    r1.set(R.pos[o] - S.x, R.pos[o + 1] - S.y, R.pos[o + 2] - S.z).applyQuaternion(Qi);
    r2.set(R.vel[o] - z.vel.x, R.vel[o + 1] - z.vel.y, R.vel[o + 2] - z.vel.z).applyQuaternion(Qi);
    // R37: Blase = Wirkraum „Rumpfabstand ≤ R“ (nahabwehr.abstandBlase, Schiffs-lokal, > 0 = außen) statt R36-Kapsel —
    // WARUM: die PDC feuern erst ab diesem Abstand; die Kapsel (rKern 31,5 m) lag bei kleinem R bis ~38 m daneben
    const NB = gefecht.nahabwehr;
    if (NB?.abstandBlase) {
      const abst = NB.abstandBlase(r1.x, r1.y, r1.z);
      if (abst <= 0) return 0;
      const h = 0.1, zu = (abst - NB.abstandBlase(r1.x + r2.x * h, r1.y + r2.y * h, r1.z + r2.z * h)) / h; // Annäherung m/s
      return zu > 1 ? abst / zu : Infinity;
    }
    const zc = Math.max(kp.zA, Math.min(kp.zB, r1.z)), dx = r1.x, dy = r1.y, dz = r1.z - zc, d = Math.hypot(dx, dy, dz) || 1e-6;
    const abst = d - blasenR();
    if (abst <= 0) return 0;
    const zu = -(dx * r2.x + dy * r2.y + dz * r2.z) / d;
    return zu > 1 ? abst / zu : Infinity;
  }
  /** R37: Zeit (s) bis Rakete k den Rumpf erreicht (Rumpfabstand / Annäherung; ∞ = fliegt nicht darauf zu, ohne
   *  nahabwehr.abstandRumpf ∞). Benutzt r1/r2. */
  function rumpfZeit(k) {
    const NB = gefecht.nahabwehr, R = gefecht.raketen, o = k * 3;
    if (!NB?.abstandRumpf) return Infinity;
    Qi.copy(Q).invert();
    r1.set(R.pos[o] - S.x, R.pos[o + 1] - S.y, R.pos[o + 2] - S.z).applyQuaternion(Qi);
    r2.set(R.vel[o] - z.vel.x, R.vel[o + 1] - z.vel.y, R.vel[o + 2] - z.vel.z).applyQuaternion(Qi);
    const abst = NB.abstandRumpf(r1.x, r1.y, r1.z);
    if (abst <= 0) return 0;
    const h = 0.1, zu = (abst - NB.abstandRumpf(r1.x + r2.x * h, r1.y + r2.y * h, r1.z + r2.z * h)) / h;
    return zu > 1 ? abst / zu : Infinity;
  }
  /** aktive Rakete mit Eintrittszeit im Fenster (die früheste) → Index oder −1 */
  // R46: unbeschädigte Raketen zuerst (ziele[k].hp < hpMax = die Flak trifft sie schon) — WARUM: seit R43–45 holt die Flak
  // Raketen weit draußen und zu jeder Zeit; eine angeschossene Rakete starb oft 0,1–0,6 s nach dem Schnitt (Vorlauf-Messung:
  // vorher 25–53 % der Abfang-/Verfolger-Fälle unter 0,9 s). Zuschlag statt Ausschluss: gibt es nur angeschossene, gilt die früheste
  const wund = (R, k) => (R.ziele?.[k] && R.ziele[k].hp < R.ziele[k].hpMax ? 100 : 0);
  function raketeWahl(teMin, teMax, bevorzugt = -1) {
    const R = gefecht.raketen; if (!R?.aktiv || !(R.anzahlAktiv > 0)) return -1;
    if (bevorzugt >= 0 && R.aktiv[bevorzugt] && !wund(R, bevorzugt)) { const te = eintritt(bevorzugt); if (te >= teMin && te <= teMax) return bevorzugt; }
    let best = -1, bt = Infinity;
    for (let k = 0; k < R.aktiv.length; k++) {
      if (!R.aktiv[k]) continue;
      const te = eintritt(k); if (te >= teMin && te <= teMax && te + wund(R, k) < bt) { bt = te + wund(R, k); best = k; }
    }
    return best;
  }
  /** lebt die Rakete der Einstellung noch? WARUM alter: der Pool vergibt den Platz neu — ein jüngeres Alter ist eine andere */
  function raketeLebt() {
    const R = gefecht.raketen; if (!R || E.rak < 0 || !R.aktiv[E.rak]) return false;
    const a = R.alter ? R.alter[E.rak] : 0;
    if (a + 1e-9 < E.rakAlter) return false;
    E.rakAlter = a; return true;
  }
  function neuesteRakete() {
    const R = gefecht.raketen; let best = -1, ba = Infinity;
    for (let k = 0; k < R.aktiv.length; k++) if (R.aktiv[k]) { const a = R.alter ? R.alter[k] : -k; if (a < ba) { ba = a; best = k; } }
    return best;
  }
  function letztesAbfang(ring) {
    const liste = Array.isArray(ring) ? ring : ring?.liste;
    if (!liste) return null;
    let best = null;
    for (let k = 0; k < liste.length; k++) { const e = liste[k]; if (e && e.art === 'abfang' && (!best || e.takt > best.takt)) best = e; }
    return best;
  }

  // ---------------- Einstellungen bauen (→ true, wenn Kamera frei steht und das Motiv sieht) ----------------
  function grund(art, dauer, prio) {
    E.art = art; E.start = t; E.dauer = dauer; E.prio = prio; E.subj = 'schiff'; E.lokal.set(0, 0, 0); E.idx = -1; E.id = -1;
    E.modus = 'welt'; E.off.set(0, 0, 0); E.drift.set(0, 0, 0); E.hoch.copy(OBEN).applyQuaternion(Q); E.rumpfHoch = false;
    E.zoomSuche = false; E.crash = false; E.groesse = L; E.fill = 0.6; E.nah = 1; E.blickZiel = false;
    E.kurve = false; E.ruck = false; E.tZoomEnde = -1; E.boden = false; E.turm = -1; E.pdc = -1; E.rak = -1; E.rakTot = false; E.rakAlter = 0; E.still = false; E.mArt = 0;
  }
  /** Blick kam → ziel mindestens `rand` (rad) neben der Sonne? */
  function sonneWeg(kam, ziel, rand) {
    w1.copy(ziel).sub(kam); const l = w1.length();
    return l < 1e-6 || w1.dot(SONNE_RICHTUNG) / l < Math.cos(rand);
  }
  /** Sonnen-Rand beim Auswählen: halber waagerechter Bildwinkel + 10° + was die Einstellung unterwegs dreht.
   *  WARUM (Befund Browser R35): eine Hüllenkamera blickte genau in die Sonne — Bild weiß, Schiff weg. */
  function sonnenRand() {
    const fov = E.crash ? 15 : E.art === 'tele' ? 6 : E.fov;
    let rand = Math.atan(Math.tan(fov * G / 2) * KINO.aspect) + KINO.sonne.rand;
    if (E.modus === 'rumpf') rand += z.dreh ? Math.min(0.6, Math.hypot(z.dreh.x, z.dreh.y, z.dreh.z) * E.dauer) : 0; // dreht mit dem Schiff
    if (E.modus === 'ziel' || E.modus === 'rakete' || E.modus === 'turm') rand += KINO.sonne.schulter; // Angreifer/Rakete kurvt, Turm schwenkt
    return rand;
  }
  function pruefe(mitRumpf) {
    kamPunkt(v3); subjPunkt(v4);
    if (drin(v3)) return false;
    const rand = sonnenRand();
    if (!sonneWeg(v3, v4, rand)) return false;
    if (E.modus === 'welt' && E.drift.lengthSq() > 0) { // Vorbeiflug/Drift: auch Mitte und Ende der Bahn prüfen (Ort + Blick)
      for (const f of [0.5, 1]) {
        v2.copy(v3).addScaledVector(E.drift, E.dauer * f); if (drin(v2)) return false;
        w2.copy(v4).addScaledVector(z.vel, E.dauer * f); if (!sonneWeg(v2, w2, rand)) return false;
      }
    }
    return frei(v3, v4, mitRumpf);
  }
  function bauTele(dauer, prio, auf) {
    if (auf === 'schiff') {
      for (let v = 0; v < 6; v++) {
        grund('tele', dauer, prio);
        const az = zufall() * Math.PI * 2, el = wahl(-15, 35) * G, k = wahl(12, 30);
        E.off.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(Q).multiplyScalar(k * L);
        zufallsEinheit(v1).cross(E.off).normalize(); E.drift.copy(v1).multiplyScalar(k * L * wahl(0.004, 0.012));
        E.lokal.set(0, 0, 0.05 * L); E.fill = wahl(0.5, 0.9); E.zoomSuche = true; E.nah = Math.max(1, Math.min(60, k * L * 0.02));
        E.name = 'TELE · WEIT';
        if (pruefe(false)) return true;
      }
      return false;
    }
    // vom Rumpf aus: auf ein Ziel (Angreifer) oder einen Weltpunkt (Abschuss)
    for (let v = 0; v < 4; v++) {
      grund('tele', dauer, prio);
      if (auf === 'welt') { E.subj = 'welt'; E.welt.copy(offen.ort); E.groesse = 80; E.fill = 0.35; E.name = 'TELE · ABSCHUSS'; E.mArt = 2; }
      else {
        const i = waehleZiel(300, 4500); if (i < 0) return false;
        E.subj = 'ziel'; E.idx = i; E.id = ziele[i].id; E.groesse = KINO.zielGroesse; E.fill = wahl(0.2, 0.35);
        E.name = 'TELE · ZIEL ' + nr2(E.id);
      }
      subjPunkt(v4);
      Qi.copy(Q).invert(); v2.copy(v4).sub(S).applyQuaternion(Qi).normalize();
      const ki = rumpfPunkt(v2, E.off, v);
      E.modus = 'rumpf'; E.rumpfHoch = true; E.zoomSuche = true; E.nah = 2;
      if (auf !== 'welt') E.name = 'KAMERA ' + (ki + 1) + ' · ' + E.name;
      if (pruefe(true)) return true;
    }
    return false;
  }
  function bauTotale(dauer, prio) {
    // Lage: Schiff (doppelt gewichtet) + Angreifer bis 4,5 km — WARUM Rahmen statt fester 50–150 L: so sieht man die Lage,
    // und ohne Angreifer rückt die Totale bis 6 L heran (das Schiff bleibt erkennbar)
    let n = 2; v2.copy(S).multiplyScalar(2);
    for (let i = 0; i < ziele.length; i++) if (ziele[i].aktiv && zielPos(i, v1).distanceTo(S) < 4500) { v2.add(v1); n++; }
    v2.divideScalar(n);
    let R = S.distanceTo(v2) + 0.5 * L;
    for (let i = 0; i < ziele.length; i++) if (ziele[i].aktiv && zielPos(i, v1).distanceTo(S) < 4500) R = Math.max(R, v1.distanceTo(v2) + 60);
    let bestFrei = false;
    for (let v = 0; v < 6; v++) {
      grund('totale', dauer, prio);
      E.fov = wahl(20, 35);
      const halbH = Math.atan(Math.tan(E.fov * G / 2) * KINO.aspect);
      const d = Math.min(14000, Math.max(6 * L, R / Math.tan(halbH) / 0.8));
      const az = zufall() * Math.PI * 2, el = wahl(15, 45) * G * (zufall() < 0.25 ? -1 : 1);
      Qi.copy(Q).invert(); E.lokal.copy(v2).sub(S).applyQuaternion(Qi);
      E.off.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(Q).multiplyScalar(d)
        .add(v1.copy(E.lokal).applyQuaternion(Q));
      zufallsEinheit(v1).cross(E.off).normalize(); E.drift.copy(v1).multiplyScalar(d * wahl(0.006, 0.015));
      E.nah = Math.max(1, Math.min(60, d * 0.01)); E.name = 'TOTALE · LAGE';
      bestFrei = pruefe(false);
      if (bestFrei) return true;
    }
    // WARUM trotzdem: die Totale ist der letzte Ersatz — lieber ein teils verdecktes Bild als keins. Kamera dann auf der
    // Sonnenseite (Blick von der Sonne weg, nie hinein), notfalls weiter draußen
    const d = E.off.length(), rand = sonnenRand();
    for (let v = 0; v < 8; v++) {
      E.off.copy(SONNE_RICHTUNG).addScaledVector(zufallsEinheit(v1), 0.3).normalize().multiplyScalar(d * (1 + 0.15 * v))
        .add(v2.copy(E.lokal).applyQuaternion(Q));
      kamPunkt(v3); subjPunkt(v4);
      if (!drin(v3) && sonneWeg(v3, v4, rand)) break;
    }
    return true;
  }
  function bauRumpf(dauer, prio, aufZiel) {
    for (let v = 0; v < 6; v++) {
      grund('rumpf', dauer, prio);
      let i = aufZiel ? naechsterAngreifer() : -1;
      if (i >= 0 && zielZaehl(ziele[i].id) >= KINO.zielMax) i = -1;
      if (i >= 0) { // Seite zum Angreifer
        Qi.copy(Q).invert(); v2.copy(zielPos(i, v1)).sub(S).applyQuaternion(Qi);
        const ax = Math.abs(v2.x) >= Math.abs(v2.y) ? 'x' : 'y'; v1.set(0, 0, 0); v1[ax] = Math.sign(v2[ax]) || 1;
      } else {
        const s = Math.floor(zufall() * 3); v1.set(0, 0, 0);
        if (s === 2) v1.y = 1; else v1.x = s ? 1 : -1;
      }
      const ki = rumpfPunkt(v1, E.off, v);
      E.modus = 'rumpf'; E.rumpfHoch = true; E.fov = wahl(30, 50); E.nah = 0.5;
      E.name = 'KAMERA ' + (ki + 1) + ' · RUMPF ' + seitenName(v1);
      // Blick entlang der Hülle zum Bug (hintere Hälfte) bzw. zum Heck, Motiv = eine Rumpfkugelmitte dort. WARUM immer der
      // Rumpf (Befund Browser R35): auf ein Ziel gerichtet sah die Hüllenkamera nur Himmel — Hüllenkamera heißt: eigenes
      // Schiff im Vordergrund. Ein Angreifer neigt den Blick nur bis 0,4 × halben Bildwinkel zu sich (subjPunkt).
      const zu = E.off.z < (zMin + zMax) / 2 ? 1 : -1;
      v2.set(E.off.x * 0.4, E.off.y * 0.5, Math.max(zMin, Math.min(zMax, E.off.z + zu * 0.6 * L)));
      let bk = ki, bd = Infinity;
      for (let k = 0; k < NK; k++) {
        if (k === ki && NK > 1) continue;
        const q = kugeln[k], d = (q.x - v2.x) ** 2 + (q.y - v2.y) ** 2 + (q.z - v2.z) ** 2;
        if (d < bd) { bd = d; bk = k; }
      }
      E.lokal.set(kugeln[bk].x, kugeln[bk].y, kugeln[bk].z);
      if (i >= 0) { E.idx = i; E.id = ziele[i].id; E.blickZiel = true; }
      if (pruefe(false)) return true;
    }
    return false;
  }
  function bauVorbei(dauer, prio) {
    const v = z.vel.length();
    for (let k = 0; k < 5; k++) {
      grund('vorbei', dauer, prio);
      const seite = zufall() < 0.5 ? 1 : -1, ds = wahl(1, 3) * L, h = wahl(-0.4, 0.4) * L;
      // WARUM Mindesttempo: steht das Schiff fast, zieht die Kamera selbst vorbei (sonst „Vorbeiflug“ ohne Bewegung)
      const u = Math.max(v, 0.9 * L / dauer);
      v1.copy(z.vel.lengthSq() > 25 ? v2.copy(z.vel).normalize() : v2.copy(VORN).applyQuaternion(Q));
      v3.copy(LINKS).applyQuaternion(Q).multiplyScalar(seite * ds);
      E.off.copy(v3).addScaledVector(E.hoch, h).addScaledVector(v1, u * dauer / 2);
      E.drift.copy(v1).multiplyScalar(-u);
      E.fov = wahl(25, 40); E.lokal.set(0, 0, 0.1 * L); E.nah = 1;
      E.name = 'VORBEIFLUG · ' + (seite > 0 ? 'BACKBORD' : 'STEUERBORD');
      if (pruefe(false)) return true;
    }
    return false;
  }
  function bauSchulter(dauer, prio) {
    for (let k = 0; k < 4; k++) {
      grund('schulter', dauer, prio);
      const i = waehleZiel(200, 3500); if (i < 0) return false;
      E.modus = 'ziel'; E.idx = i; E.id = ziele[i].id; E.b = wahl(0.5, 2) * KINO.zielGroesse; E.fov = wahl(40, 55);
      E.nah = Math.max(0.5, E.b * 0.25); E.lokal.set(0, 0, 0);
      schulterSoll(E.off); // off = Kamera relativ zum Angreifer
      E.name = 'ZIEL ' + nr2(E.id) + ' · SCHULTER';
      if (pruefe(false)) return true;
    }
    return false;
  }
  function schulterSoll(out) {
    zielPos(E.idx, v1); v2.copy(S).sub(v1).normalize(); // Richtung Angreifer → Schiff
    v3.crossVectors(v2, E.hoch); if (v3.lengthSq() < 1e-6) v3.set(1, 0, 0); v3.normalize();
    v4.crossVectors(v3, v2);
    return out.copy(v2).multiplyScalar(-E.b).addScaledVector(v4, 0.2 * E.b).addScaledVector(v3, 0.2 * E.b);
  }
  function bauCrash(dauer, prio, art) {
    grund('crash', dauer, prio); E.crash = true; E.fill = 0.6;
    if (art === 'abschuss' && offen.hatOrt) { E.subj = 'welt'; E.welt.copy(offen.ort); E.groesse = 90; }
    else { // Trefferort schätzen: Rumpfseite zum nächsten Angreifer (die Sim meldet keinen Ort)
      const i = naechsterAngreifer();
      Qi.copy(Q).invert();
      if (i >= 0) v2.copy(zielPos(i, v1)).sub(S).applyQuaternion(Qi).normalize(); else zufallsEinheit(v2);
      rumpfPunkt(v2, E.lokal); E.lokal.addScaledVector(v2, -marge * 2); E.groesse = 0.35 * L;
    }
    subjPunkt(v4);
    const altD = kamPos.distanceTo(v4);
    E.name = (art === 'zerstoert' ? 'TELE · RUMPFBRUCH' : art === 'abschuss' ? 'TELE · ABSCHUSS' : 'TELE · TREFFER');
    if (art === 'abschuss' && offen.hatOrt) E.mArt = 2;
    // WARUM die alte Kamera behalten, wenn sie passt: dann ist der Crash-Zoom ein Zoom IN der Einstellung (wie im Vorbild)
    if (!erst && altD > 3 * L && altD < 40 * L && !drin(kamPos) && sonneWeg(kamPos, v4, sonnenRand()) && frei(kamPos, v4, E.subj !== 'schiff')) {
      E.off.copy(kamPos).sub(S); E.nah = Math.min(60, altD * 0.01);
      return true;
    }
    for (let v = 0; v < 6; v++) {
      v2.copy(v4).sub(S); if (v2.lengthSq() < 1) v2.copy(OBEN); v2.normalize();
      zufallsEinheit(v1).multiplyScalar(0.6).add(v2).normalize();
      const d = wahl(6, 14) * L;
      E.off.copy(v4).sub(S).addScaledVector(v1, d); E.nah = Math.min(60, d * 0.01);
      if (pruefe(E.subj !== 'schiff')) return true;
    }
    return false;
  }
  // ---------------- R36: neue Einstellungen ----------------
  /** Abstand, in dem `groesse` bei Bildwinkel f (°) den Anteil `fill` der Bildbreite füllt (Umkehrung von fitFov) */
  const abstandFuer = (groesse, fill, f) => groesse / (2 * fill * KINO.aspect * Math.tan(f * G / 2));
  /** Richtung aus Azimut/Elevation im Schiffsrahmen (Welt) → out */
  function zufallsRichtung(out, elMin, elMax) {
    const az = zufall() * Math.PI * 2, el = wahl(elMin, elMax) * G * (zufall() < 0.25 ? -1 : 1);
    return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(Q);
  }
  /** Einheitsvektor aus `zufall` — WARUM nicht randomDirection(): das nimmt Math.random, die Wahl hinge dann nicht mehr
   *  allein am Zufall der Regie (gleiche Saat ≠ gleiche Schnitte) */
  function zufallsEinheit(out) {
    const zz = 2 * zufall() - 1, ph = 2 * Math.PI * zufall(), rr = Math.sqrt(1 - zz * zz);
    return out.set(rr * Math.cos(ph), rr * Math.sin(ph), zz);
  }
  /** Eintrittspunkt von Rakete k in die Blase (Schiffs-lokal) → out; Rückgabe Zeit bis dahin (lineare Vorhersage) */
  function eintrittLokal(k, out) {
    const te = eintritt(k);
    raketePos(k, r1); rakVel(k, r2).sub(z.vel); r1.addScaledVector(r2, Math.min(te, 10)).sub(S);
    Qi.copy(Q).invert(); out.copy(r1).applyQuaternion(Qi);
    return te;
  }
  /** Heranzoomen aus der Totalen + Scharfziehen. anlass abschuss/abfang → auf den Ort, raketen → auf die Salve, sonst
   *  Angreifer (vom Rumpf aus) oder ein Rumpfteil (von außen). */
  function bauAnzoom(prio, anlass) {
    const A = KINO.anzoom, ruck = zufall() < (anlass ? A.ruckEreignis : A.ruck);
    let rk = -1, auf = (anlass === 'abschuss' || anlass === 'abfang') && offen.hatOrt ? 'welt'
      : anlass === 'raketen' && offen.rak >= 0 && gefecht.raketen?.aktiv?.[offen.rak] ? 'rakete' : zufall() < 0.5 ? 'ziel' : 'schiff';
    if (auf === 'rakete') rk = offen.rak;
    // R46: Lagebild ohne Anlass — die Rumpf-Hälfte fährt bei anfliegender Salve auf die Raketen (die Jäger-Hälfte bleibt).
    // WARUM zufall erst nach raketeWahl: ohne Raketen kein zusätzlicher Zufallszug (Schnitte wie in R45)
    else if (auf === 'schiff' && !anlass) {
      const k = raketeWahl(KINO.raketenVorrang.fenster[0], KINO.raketenVorrang.fenster[1]);
      if (k >= 0 && !rakBremsen() && zufall() < KINO.raketenVorrang.lageRakete) { auf = 'rakete'; rk = k; }
      // Regelung „Jäger knapp“: die Rumpf-Hälfte fährt auf einen Jäger (fehlt einer, zurück zum Rumpf)
      else if (k >= 0 && jaegerKnapp()) auf = 'ziel';
    }
    for (let v = 0; v < 6; v++) {
      grund('anzoom', 0, Math.max(prio, KINO.prio.anzoom));
      E.ruck = ruck; E.kurve = !ruck; E.fStart = wahl(A.start[0], A.start[1]); E.fov = E.fStart; E.u0 = wahl(A.u0[0], A.u0[1]);
      E.tHalt = ruck ? wahl(0.5, 0.9) : wahl(0.6, 1.0); E.tFahrt = ruck ? 0.6 : wahl(2, 3.5);
      let d, was;
      if (auf === 'ziel' || auf === 'rakete') { // vom Rumpf aus auf ein bewegtes Motiv (WARUM Rumpf: weit sieht man die Hülle mit)
        if (auf === 'ziel') {
          const i = waehleZiel(600, 4500); if (i < 0) { auf = 'schiff'; v--; continue; }
          E.subj = 'ziel'; E.idx = i; E.id = ziele[i].id; E.groesse = KINO.zielGroesse; was = 'ZIEL ' + nr2(E.id);
        } else { E.subj = 'rakete'; E.rak = rk; E.rakAlter = gefecht.raketen.alter?.[E.rak] ?? 0; E.id = 100000 + E.rak; E.groesse = 120; was = 'RAKETEN'; }
        E.fill = 0.35;
        subjPunkt(v4); Qi.copy(Q).invert(); v2.copy(v4).sub(S).applyQuaternion(Qi).normalize();
        rumpfPunkt(v2, E.off, v); E.modus = 'rumpf'; E.rumpfHoch = true; E.nah = 2;
        d = zuWelt(E.off, v3).distanceTo(v4);
      } else if (auf === 'welt') {
        E.subj = 'welt'; E.welt.copy(offen.ort); E.groesse = anlass === 'abfang' ? 60 : 90; E.fill = 0.4;
        d = Math.max(600, Math.min(6000, abstandFuer(E.groesse, E.fill, wahl(4, 9))));
        // WARUM von außen über den Ort: dann steht das Schiff dahinter im Bild (Lage), am Ende füllt der Ort das Tele
        v1.copy(E.welt).sub(S); if (v1.lengthSq() < 1) v1.copy(OBEN); v1.normalize().addScaledVector(zufallsEinheit(v2), 0.5).normalize();
        E.off.copy(E.welt).sub(S).addScaledVector(v1, d);
        was = anlass === 'abfang' ? 'ABFANG' : 'ABSCHUSS'; E.mArt = anlass === 'abfang' ? 1 : 2;
      } else {
        const k = kugeln[Math.floor(zufall() * NK)];
        E.lokal.set(k.x, k.y, k.z); E.groesse = wahl(0.25, 0.5) * L; E.fill = 0.6;
        d = Math.max(3 * L, Math.min(14000, abstandFuer(E.groesse, E.fill, wahl(3.5, 8))));
        zufallsRichtung(v1, 10, 40);
        E.off.copy(v1).multiplyScalar(d).add(v2.copy(E.lokal).applyQuaternion(Q));
        zufallsEinheit(v1).cross(E.off).normalize(); E.drift.copy(v1).multiplyScalar(d * wahl(0.002, 0.006));
        was = 'RUMPF';
      }
      if (E.modus !== 'rumpf') E.nah = Math.max(1, Math.min(60, d * 0.01));
      E.fEnd = Math.max(A.ende[0], Math.min(A.ende[1], fitFov(E.groesse, d, E.fill)));
      E.tZoomEnde = E.tHalt + E.tFahrt; E.dauer = E.tZoomEnde + (ruck ? wahl(2, 3) : wahl(1, 2));
      E.name = (ruck ? 'ZOOM · ' : 'HERANZOOMEN · ') + was;
      if (pruefe(auf !== 'schiff')) return true;
    }
    return false;
  }
  /** Sperrfeuer: Sichtkegel ±12° um die Linie a → b frei? WARUM: das Sperrmuster schwenkt das Rohr, ohne Ziel hält der
   *  Kameramann nichts fest — ein Rohr, das knapp über den eigenen Rumpf zeigt, hat ihn nach 0,1 s vor der Optik (Befund
   *  R36 echt, Seed 2: Sicht frei 93 %) */
  function kegelFrei(a, b) {
    w1.subVectors(b, a); const d = w1.length() * 0.21; w2.copy(tHoch).multiplyScalar(d); w3.crossVectors(w1, tHoch).setLength(d);
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!frei(a, v2.copy(b).addScaledVector(w2, p).addScaledVector(w3, q), true)) return false;
    return true;
  }
  /** Turm-POV: hinter/über einem feuernden Turm, Blick entlang des Rohrs; schwer = Hauptbatterie bevorzugen (Salve). */
  function bauTurm(dauer, prio, schwer, bevorzugt = -1) {
    if (!NT || !gefecht.ki?.befehle) return false;
    let benutzt = 0;
    for (let versuch = 0; versuch < 4; versuch++) {
      let best = -1, bestW = -1, bestZ = -1, bestStill = false;
      for (let i = 0; i < NT && i < 31; i++) {
        if (benutzt & (1 << i)) continue;
        const zf = turmZiel(i), zi = zf >= 0 ? zf : turmZiel(i, true), sp = zi < 0 && turmSperre(i);
        if (zi < 0 && !sp) continue;
        if (zi >= 0 && zielZaehl(ziele[zi].id) >= KINO.zielMax) continue;
        // R37: feuernde Türme vor verfolgenden (Faktor 3)
        const w = ((TU[i].typ === 'schwer') === schwer ? 3 : 1) * (i === bevorzugt ? 6 : 1) * (zi >= 0 ? 2 : 1) * (zf >= 0 || sp ? 3 : 1) * (0.2 + zufall());
        if (w > bestW) { bestW = w; best = i; bestZ = zi; bestStill = zi >= 0 && zf < 0; }
      }
      if (best < 0) return false;
      benutzt |= 1 << best;
      const tu = TU[best], l = tu.lafette, s = l.s || 1, mz = Math.abs(l.muendungen?.[0]?.z ?? 5 * s);
      grund('turm', dauer, prio);
      const optik = zufall() < 0.35;
      E.modus = 'turm'; E.turm = best; E.rumpfHoch = true; E.nah = 0.5;
      const bf = gefecht.ki.befehle[best];
      if (bestZ >= 0) { E.subj = 'ziel'; E.idx = bestZ; E.id = ziele[bestZ].id; }
      else { // Sperrfeuer: Motiv = Punkt entlang des Rohrs im Abstand des Sperrpunkts
        E.subj = 'welt'; E.id = -1; turmLage(best);
        E.welt.copy(tPiv).addScaledVector(tDir, Math.max(300, Math.min(4000, zuWelt(r1.set(bf.punkt.x, bf.punkt.y, bf.punkt.z), r1).distanceTo(tPiv))));
      }
      E.kurve = true; E.boden = true; E.fStart = optik ? wahl(8, 12) : wahl(40, 50); E.fov = E.fStart;
      E.fEnd = optik ? E.fStart : wahl(14, 20); E.tHalt = optik ? 0 : wahl(0.2, 0.5); E.tFahrt = optik ? 0.01 : wahl(1.5, 2.5);
      E.tZoomEnde = E.tHalt + E.tFahrt; E.dauer = Math.max(dauer, E.tZoomEnde + 0.8);
      E.schussVor = tu.schuesse; E.letzterSchuss = t; E.still = bestStill;
      turmLage(best);
      const rand = sonnenRand();
      for (const [kb, ku] of KINO.turmKam) {
        E.kb = kb * mz; E.ku = ku * s;
        kamPunkt(v3); if (drin(v3, 0.3)) continue;
        if (!sonneWeg(v3, r2.copy(v3).add(tDir), rand)) break; // Rohr zeigt zur Sonne → anderer Turm
        if (bestZ >= 0) zielPos(bestZ, v4); else v4.copy(E.welt);
        if (!frei(v3, v4, true) || !freiTuerme(v3, v4, best)) continue;
        if (bestZ < 0 && !kegelFrei(v3, v4)) continue;
        E.name = 'TURM ' + (best + 1) + ' · ' + (tu.typ === 'schwer' ? 'HAUPTBATTERIE' : tu.typ === 'zerleger' ? 'ZERLEGER' : tu.typ === 'schrot' ? 'SCHROT' : 'FLAK') + (l.oben === false ? ' · UNTEN' : '') + (optik ? ' · OPTIK' : '') + (bestZ < 0 ? ' · SPERRFEUER' : bestStill ? ' · FOLGT' : '');
        return true;
      }
    }
    return false;
  }
  /** NB-PDC-POV: hinter einer kleinen Nahabwehr-Lafette, die eine Rakete an der Blase bekämpft (BSG-Bild). */
  function bauPdc(prio) {
    let benutzt = 0;
    for (let versuch = 0; versuch < 3; versuch++) {
      const j = pdcKandidat(benutzt); if (j < 0) return false;
      benutzt |= 1 << j;
      const l = gefecht.nahabwehr.lafetten[j], k = l.ziel, te = eintritt(k);
      grund('turm', Math.max(2, Math.min(4, te + 1.2)), prio);
      E.modus = 'turm'; E.pdc = j; E.subj = 'rakete'; E.rak = k; E.rakAlter = gefecht.raketen.alter?.[k] ?? 0; E.id = 100000 + k;
      E.rumpfHoch = true; E.nah = 0.5; E.kurve = true; E.boden = true; E.schussVor = l.stoesse ?? 0; E.fStart = wahl(35, 45); E.fov = E.fStart; E.fEnd = wahl(16, 22);
      E.tHalt = 0.1; E.tFahrt = wahl(1, 1.6); E.tZoomEnde = E.tHalt + E.tFahrt; E.dauer = Math.max(E.dauer, E.tZoomEnde + 0.6);
      pdcLage(j);
      const rand = sonnenRand();
      for (const [kb, ku] of KINO.pdcKam) {
        E.kb = kb; E.ku = ku;
        kamPunkt(v3); if (drin(v3, 0.3)) continue;
        if (!sonneWeg(v3, r2.copy(v3).add(tDir), rand)) break;
        raketePos(k, v4);
        if (!frei(v3, v4, true) || !freiTuerme(v3, v4, -1)) continue;
        // WARUM auch 0,6 s voraus: die Rakete fliegt am Rumpf entlang — sonst verschwand sie hinter dem Rumpf (Befund R36 echt).
        // R37: höchstens bis kurz vor dem Rumpf — die PDC feuern jetzt erst nah am Rumpf; 0,6 s voraus lag die Rakete schon
        // im Rumpf, die Prüfung verwarf fast jede Lafette (R37-Messung: 30 Ablehnungen, 3 PDC-Einstellungen in 10 Seeds)
        const tv = Math.min(0.6, 0.8 * rumpfZeit(k));
        rakVel(k, r1).sub(z.vel); raketePos(k, v4).addScaledVector(r1, tv);
        if (!frei(v3, v4, true)) continue;
        E.name = 'NB-PDC ' + (j + 1) + (l.ny < 0 ? ' · UNTEN' : '');
        return true;
      }
    }
    return false;
  }
  /** Totale auf die Abwehrblase (Kapsel + Radius ganz im Bild) */
  function bauBlase(dauer, prio) {
    if (!gefecht.nahabwehr) return false;
    const kp = kapsel(), rb = blasenR(), groesse = Math.max(kp.zB - kp.zA + 2 * rb, 2 * rb);
    for (let v = 0; v < 5; v++) {
      grund('blase', dauer, prio);
      E.fov = wahl(30, 40);
      const halbH = Math.atan(Math.tan(E.fov * G / 2) * KINO.aspect), d = groesse / 2 / Math.tan(halbH) / 0.75;
      E.lokal.set(0, 0, (kp.zA + kp.zB) / 2);
      zufallsRichtung(v1, 15, 45);
      E.off.copy(v1).multiplyScalar(d).add(v2.copy(E.lokal).applyQuaternion(Q));
      zufallsEinheit(v1).cross(E.off).normalize(); E.drift.copy(v1).multiplyScalar(d * wahl(0.004, 0.01));
      E.nah = Math.max(1, Math.min(60, d * 0.01)); E.groesse = groesse; E.name = 'TOTALE · ABWEHRBLASE';
      if (pruefe(false)) return true;
    }
    return false;
  }
  /** Rakete im Anflug, knapp vor dem Rumpf abgefangen: Hüllenkamera seitlich, Blick auf den Eintrittspunkt in die Blase. */
  function bauAbfang(prio) {
    // WARUM höchstens 2,8 s Vorlauf: die Rakete verfolgt das Schiff (Kurve) — über 3 s lag der lineare Eintrittspunkt
    // am Heck bis 130 m daneben (Messung R36)
    const k = raketeWahl(1.2, 3.2, offen.rak); if (k < 0) return false;
    const te = eintrittLokal(k, eLok);
    r3.copy(eLok).normalize();
    for (let v = 0; v < 6; v++) {
      grund('abfang', Math.max(2, Math.min(4.5, te + 1.2)), prio);
      // WARUM seitlich (35–65° neben der Anflugrichtung): von vorn käme die Rakete genau auf die Kamera zu — man sähe sie nicht fliegen
      zufallsEinheit(v1).cross(r3); if (v1.lengthSq() < 1e-6) v1.set(0, 1, 0).cross(r3); v1.normalize();
      const a = wahl(35, 65) * G; v2.copy(r3).multiplyScalar(Math.cos(a)).addScaledVector(v1, Math.sin(a)).normalize();
      rumpfPunkt(v2, E.off, v);
      E.modus = 'rumpf'; E.rumpfHoch = true; E.nah = 0.5; E.fov = 55; E.lokal.copy(eLok);
      E.rak = k; E.rakAlter = gefecht.raketen.alter?.[k] ?? 0; E.id = 100000 + k; E.groesse = 60;
      E.name = 'ABFANG · ' + seitenName(r3);
      if (!pruefe(true)) continue;
      if (!frei(zuWelt(E.off, v3), raketePos(k, v4), true)) continue;
      return true;
    }
    return false;
  }
  /** Verfolger: hinter einer anfliegenden Rakete, Blick aufs Schiff. */
  function verfolgerSoll(out) {
    rakVel(E.rak, r1); if (r1.lengthSq() < 1) r1.copy(S).sub(raketePos(E.rak, r2)); r1.normalize();
    r2.crossVectors(r1, E.hoch); if (r2.lengthSq() < 1e-6) r2.set(1, 0, 0); r2.normalize();
    r3.crossVectors(r2, r1);
    return out.copy(r1).multiplyScalar(-E.b).addScaledVector(r3, 0.25 * E.b).addScaledVector(r2, 0.1 * E.b);
  }
  function bauVerfolger(prio) {
    const k = raketeWahl(1.2, KINO.raketenVorrang.verfolgerBis, offen.rak); if (k < 0) return false;
    const te = eintritt(k);
    for (let v = 0; v < 4; v++) {
      grund('verfolger', Math.max(2, Math.min(3, te + 0.6)), prio);
      E.modus = 'rakete'; E.rak = k; E.rakAlter = gefecht.raketen.alter?.[k] ?? 0; E.id = 100000 + k; E.b = wahl(40, 80);
      E.fov = wahl(45, 55); E.nah = 1; E.lokal.set(0, 0, 0); verfolgerSoll(E.off);
      E.name = 'VERFOLGER · RAKETE ' + nr2(k);
      if (pruefe(false)) return true;
    }
    return false;
  }

  function baue(art, dauer, prio, anlass) {
    switch (art) {
      case 'anzoom': return bauAnzoom(prio, anlass);
      case 'turm': { // R37: schweigen alle Flak-Türme, springt die NB-PDC ein (und umgekehrt) — WARUM: turmDa() zählt beide;
        // vorher endete eine Turm-Wahl ohne feuernden Flak-Turm in der Ersatzliste (R37-Messung: 31 von 60 Turm-Versuchen)
        const pdcZuerst = anlass === 'rakete' || anlass === 'stoss' || (!anlass && zufall() < 0.4);
        return pdcZuerst && bauPdc(prio) || bauTurm(dauer, prio, anlass === 'salve', anlass === 'abschuss' ? abschussTurm() : -1)
          || !pdcZuerst && bauPdc(prio);
      }
      case 'blase': return bauBlase(dauer, prio);
      case 'abfang': return bauAbfang(prio);
      case 'verfolger': return bauVerfolger(prio);
      // R46: bei anfliegender Salve öfter ein Jäger statt des Schiffs — WARUM: die Raketen-Zeit soll aus Schiff/Lage kommen,
      // nicht aus den Jägern (Nutzer: „Raketen vor Jägern, aber nicht ausschließlich“); derselbe Zufallszug, ohne Rakete 0,45
      case 'tele': return bauTele(dauer, prio, anlass === 'abschuss' && offen.hatOrt ? 'welt'
        : zufall() < (raketeWahl(0.5, 10) >= 0 ? KINO.raketenVorrang.teleZiel : 0.45) ? 'ziel' : 'schiff')
        || bauTele(dauer, prio, 'schiff');
      case 'totale': return bauTotale(dauer, prio);
      case 'rumpf': return bauRumpf(dauer, prio, anlass === 'salve' || anlass === 'treffer' || zufall() < 0.4);
      case 'vorbei': return bauVorbei(dauer, prio);
      case 'schulter': return bauSchulter(dauer, prio);
      case 'crash': return bauCrash(dauer, prio, anlass);
    }
    return false;
  }

  // ---------------- Kamera- und Motivpunkt der laufenden Einstellung ----------------
  function kamPunkt(out) {
    const tau = t - E.start;
    if (E.modus === 'rumpf') return zuWelt(E.off, out);
    if (E.modus === 'turm') { if (E.pdc >= 0) pdcLage(E.pdc); else turmLage(E.turm); return out.copy(tPiv).addScaledVector(tHint, E.kb).addScaledVector(tHoch, E.ku); }
    if (E.modus === 'rakete') return raketeLebt() ? raketePos(E.rak, out).add(E.off) : out.copy(kamPos);
    if (E.modus === 'ziel') {
      if (E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) return zielPos(E.idx, out).add(E.off);
      return out.copy(kamPos);
    }
    return out.copy(S).add(E.off).addScaledVector(E.drift, tau);
  }
  function subjPunkt(out) {
    zielWeg = false;
    if (E.subj === 'ziel') {
      if (E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) return zielPos(E.idx, out);
      zielWeg = true; return out.copy(subj); // WARUM letzter Punkt: der Kameramann hält drauf, wo es eben war
    }
    if (E.subj === 'welt') return out.copy(E.welt);
    if (E.subj === 'rakete') {
      if (raketeLebt()) return raketePos(E.rak, out);
      if (E.pdc >= 0) return out.copy(subj); // PDC: Blick bleibt beim Abfangort
      zielWeg = true; return out.copy(subj);
    }
    if (E.modus === 'ziel') return zuWelt(v2.set(0, 0, 0), out); // Schulter: aufs Schiff
    zuWelt(E.lokal, out);
    if (E.blickZiel && E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) {
      // Hüllenkamera mit Angreifer: Blick vom Rumpfpunkt zum Angreifer hin drehen, höchstens 0,4 × halber senkrechter Bildwinkel
      kamPunkt(w3); w1.copy(out).sub(w3); const d = w1.length();
      if (d > 1e-6) {
        w1.divideScalar(d); zielPos(E.idx, w2).sub(w3).normalize();
        const c = Math.max(-1, Math.min(1, w1.dot(w2))), th = Math.acos(c), max = 0.4 * E.fov * G / 2;
        if (th > 1e-6) {
          const a = Math.min(th, max);
          w2.addScaledVector(w1, -c).normalize(); // senkrecht zu w1 in der Ebene (w1, Ziel)
          out.copy(w3).addScaledVector(w1, Math.cos(a) * d).addScaledVector(w2, Math.sin(a) * d);
        }
      }
    }
    return out;
  }

  // ---------------- Schnitt ----------------
  function schneide(art, grundText, anlass = '') {
    const prioE = anlass ? offen.prio : 0;
    let dauerArt = KINO.art[art].dauer, prio = KINO.prio.ruhe;
    const imBuendel = grundText === 'buendel';
    if (imBuendel) { dauerArt = KINO.buendel; prio = KINO.prio.buendel; }
    if (anlass) prio = Math.max(prio, prioE);
    let ok = baue(art, wahl(dauerArt[0], dauerArt[1]), prio, anlass);
    // R36: ein Lagebild bleibt ein Lagebild (sonst risse die Regel „jede 4. eine Totale“, wenn das Heranzoomen keinen Platz findet)
    if (!ok && TOTALEN[art] && art !== 'totale' && letzteArt !== 'totale') ok = bauTotale(wahl(4, 7), prio);
    // R46: findet eine Raketen-Art keinen Platz, versucht es zuerst die andere — WARUM: sonst landete das Raketen-Ereignis in
    // der Ersatzliste bei „TELE · WEIT“ aufs Schiff (gemessen: größter Schiff-Block während Salven)
    if (!ok && (art === 'abfang' || art === 'verfolger')) {
      const e = art === 'abfang' ? 'verfolger' : 'abfang';
      if (e !== letzteArt) ok = baue(e, wahl(KINO.art[e].dauer[0], KINO.art[e].dauer[1]), prio, anlass);
    }
    if (!ok) { // Ersatzliste (Recherche: verdeckt → 1 → 5 → 2)
      for (const e of ERSATZ) {
        if (e === art || (e === letzteArt && e !== 'totale')) continue;
        if (baue(e, wahl(KINO.art[e].dauer[0], KINO.art[e].dauer[1]), prio, '')) { ok = true; break; }
      }
    }
    if (!ok) bauTotale(wahl(4, 7), prio);
    if (anlass) { gewoehnt[anlass] = t; offen.prio = 0; offen.art = ''; }
    seitTotale = TOTALEN[E.art] ? 0 : seitTotale + 1;
    if (E.id >= 0) { zielHist.id[zielHist.i] = E.id; zielHist.t[zielHist.i] = t; zielHist.i = (zielHist.i + 1) % 16; }
    letzteArt = E.art; letzterSchnitt = t; artHist[artHistI] = E.art; artHistI = (artHistI + 1) % artHist.length;
    turmHist[turmHistI] = E.art === 'turm' ? 1 : 0; turmHistI = (turmHistI + 1) % turmHist.length; if (turmHistN < turmHist.length) turmHistN++;
    // Federn neu: Blick startet leicht daneben („sucht“ das Motiv), Zoom springt auf den Startwinkel
    kamPunkt(kamPos); kamRaus(); subjPunkt(subj); subjVor.copy(subj); kamVor.copy(kamPos);
    const halb = Math.tan(Math.max(5, E.fov) * G / 2) * kamPos.distanceTo(subj);
    // WARUM bei der Zoomfahrt kein Suchversatz: sie beginnt ruhig auf dem Motiv (Nutzer: „heranzoomen und fokussieren“)
    if (E.kurve || E.ruck) aimOff.set(0, 0, 0);
    else zufallsEinheit(aimOff).multiplyScalar(Math.min(E.groesse * 0.15, halb * 0.15));
    aimVel.set(0, 0, 0);
    if (E.crash) { if (erst || fovIst < 12 || fovIst > 20) fovIst = 15; crashT0 = t; }
    else fovIst = sollFov(0) * (E.zoomSuche ? 1.35 : 1);
    fovVel = 0; zoomFehler = 0; zoomUhr = wahl(0.8, 1.6); fokusT0 = t; verdecktSeit = 0; fovAimVor = fovIst;
    einstellung.nr++; einstellung.schnitte += erst ? 0 : 1; einstellung.grund = grundText; einstellung.art = E.art;
    einstellung.name = E.name; einstellung.start = t; einstellung.dauer = E.dauer; einstellung.prio = E.prio; einstellung.ziel = E.id;
    einstellung.turm = E.turm; einstellung.pdc = E.pdc; einstellung.rakete = E.rak; einstellung.zoomEnde = E.tZoomEnde;
    einstellung.fStart = E.kurve || E.ruck ? E.fStart : 0; einstellung.fEnd = E.kurve || E.ruck ? E.fEnd : 0;
    erst = false;
  }
  /** Treffer/Kollision → Bündel rumpf → vorbei (→ schulter) → Totale; Wrack → Totale. */
  function buendelFuer(a) {
    if (a === 'treffer' || a === 'kollision') {
      // R36: die Türme antworten (öfter, solange der Turm-Anteil unter 8 % liegt)
      buendel.length = 0; buendel.push('rumpf', zufall() < (turmAnteil() < 0.08 ? 0.8 : 0.45) && turmFrei() && turmDa() ? 'turm' : 'vorbei');
      if (zufall() < 0.4) buendel.push('schulter');
      buendel.push('totale');
    } else if (a === 'zerstoert') { buendel.length = 0; buendel.push('totale'); }
  }
  function naechsteArt(grundText) {
    // WARUM die Totale das Bündel kürzen darf: „spätestens jede 4. Einstellung eine Totale“ gilt auch im Bündel
    // WARUM überspringen: wurde der Auftakt schon ersetzt (crash → rumpf), käme das Bündel-„rumpf“ doppelt (Befund R36)
    while (buendel.length && buendel[0] === letzteArt) buendel.shift();
    // R46: ein offenes Raketen-Ereignis schiebt sich VOR das Treffer-Bündel (das Bündel läuft danach weiter) — WARUM: bisher
    // lief das Bündel (crash → rumpf → vorbei → Totale, ~10 s) zuerst, das Ereignis zerfiel ungesehen. Abbrechen statt
    // Einschieben kostete die Jäger-Bilder des Bündels (Turm, Schulter; Messung R46: Jäger bei gemischter Lage 34 → 25 %).
    // Nur rakete/raketen (anfliegend), nicht abfang (Rakete schon weg)
    const rakVor = buendel.length > 0 && (offen.art === 'rakete' || offen.art === 'raketen') && rest(offen.prio, t - offen.t) > 15;
    if (!rakVor && buendel.length && seitTotale >= KINO.totaleJede - 1 && !TOTALEN[buendel[0]]) { buendel.length = 0; return [lageArt(), 'buendel', '']; }
    if (!rakVor && buendel.length) return [buendel.shift(), 'buendel', ''];
    const p = offen.art ? rest(offen.prio, t - offen.t) : 0;
    if (p > 15 && seitTotale < KINO.totaleJede - 1) { // Totale geht vor (das Ereignis bleibt offen und zerfällt)
      const a = offen.art; let art = auftakt(a);
      buendelFuer(a);
      if (art === letzteArt) art = art === 'crash' ? 'rumpf' : art === 'anzoom' ? 'tele' : art === 'abfang' ? 'verfolger' : art === 'turm' ? (a === 'rakete' ? 'abfang' : 'tele') : 'crash';
      return [art, grundText, a];
    }
    if (seitTotale >= KINO.totaleJede - 1 && !TOTALEN[letzteArt]) return [lageArt(), grundText, ''];
    // Ruhe: Totale/Tele im Wechsel, dazwischen Abwechslung (bei Gleichstand Zufall). WARUM Faktor 2,5 für Arten, die in
    // den letzten 8 Einstellungen fehlen: im Gefecht verdrängen Ereignisse die seltenen Arten (Schulter) sonst ganz
    // R46: Raketen-Arten nur, wenn eine anfliegende Rakete im Fenster der jeweiligen Einstellung ist (sonst Gewicht 0 —
    // WARUM das reicht für „ohne Raketen wie heute“: + 0 ändert weder die Summe noch den Zufallsverbrauch)
    rakRuhe.abfang = raketeWahl(1.2, 3.2) >= 0; rakRuhe.verfolger = raketeWahl(1.2, KINO.raketenVorrang.verfolgerBis) >= 0;
    // Regelung: gebremst → keine Raketen-Arten in der Ruhe-Wahl; Jäger knapp (nur solange Raketen fliegen) → Tele/Schulter
    // (die Jäger-Bilder der Ruhe-Wahl) ×jaegerFaktor
    if ((rakRuhe.abfang || rakRuhe.verfolger) && rakBremsen()) rakRuhe.abfang = rakRuhe.verfolger = false;
    rakRuhe.jaeger = (gefecht.raketen?.anzahlAktiv ?? 0) > 0 && jaegerKnapp() ? KINO.raketenVorrang.jaegerFaktor : 1;
    let summe = 0;
    for (const k in RUHE_GEW) if (k !== letzteArt) summe += ruheGewicht(k);
    let r = zufall() * summe;
    for (const k in RUHE_GEW) { if (k === letzteArt) continue; if ((r -= ruheGewicht(k)) <= 0) return [k, grundText, '']; }
    return ['totale', grundText, ''];
  }
  /** Ereignis → erste Einstellung (R36: Salve auch als Turm-POV, Abschuss/Abfang auch als Heranzoomen) */
  // R36 Nachauftrag (Turm-POV 8–12 %): Anteil der Turm-Einstellungen in den letzten 30 Schnitten regelt Ruhe-Gewicht und
  // Ereignis-Antworten — WARUM geregelt: wie oft ein Turm feuert, hängt am Gefecht (gemessen 4–14 % ohne Regelung)
  const turmHist = new Uint8Array(30);
  let turmHistI = 0, turmHistN = 0;
  function turmAnteil() { if (turmHistN < 10) return 0.1; let n = 0; for (let k = 0; k < turmHistN; k++) n += turmHist[k]; return n / turmHistN; }
  const turmFrei = () => turmAnteil() < 0.12;
  function auftakt(a) {
    const tf = turmFrei();
    switch (a) {
      case 'treffer': case 'kollision': case 'zerstoert': return 'crash';
      case 'salve': return tf && zufall() < 0.6 ? 'turm' : 'rumpf';
      case 'abschuss': { const r = zufall(); return tf && r < 0.35 ? 'turm' : r < 0.7 ? 'anzoom' : 'tele'; }
      case 'rakete': { const r = zufall(); return r < 0.35 || (!tf && r >= 0.6) ? 'abfang' : r < 0.6 ? 'verfolger' : 'turm'; }
      case 'abfang': return zufall() < 0.6 || !blaseDa() ? 'anzoom' : 'blase';
      case 'raketen': return 'anzoom';
      case 'stoss': return tf ? 'turm' : 'anzoom';
    }
    return 'tele';
  }
  /** Lagebild: Heranzoomen bevorzugt (Nutzer: „definitiv“), Blase bei Abwehr-Betrieb, sonst die klassische Totale */
  function lageArt() {
    const r = zufall();
    // R46: bei anfliegender Salve öfter Heranzoomen (das dann auf die Raketen fahren kann, bauAnzoom) statt Totale —
    // WARUM hier: jede 4. Einstellung ist ein Lagebild; die Totale zeigt Raketen nur als Punkte (gemessen: größter
    // Schiff/Lage-Block während Salven). Ohne Rakete 0,55 wie bisher (derselbe Zufallszug)
    const anz = letzteArt !== 'anzoom' && raketeWahl(KINO.raketenVorrang.fenster[0], KINO.raketenVorrang.fenster[1]) >= 0 ? KINO.raketenVorrang.lageAnzoom : 0.55;
    if (letzteArt !== 'anzoom' && r < anz) return 'anzoom';
    if (letzteArt !== 'blase' && r < 0.75 && blaseDa()) return 'blase';
    return letzteArt === 'totale' ? 'anzoom' : 'totale';
  }
  const blaseDa = () => !!gefecht.nahabwehr?.an && ((gefecht.raketen?.anzahlAktiv ?? 0) > 0 || t - letzterAbfangT < 10);
  // R46: abfang/verfolger am ENDE — WARUM: mit Gewicht 0 (keine Rakete) bleibt die Ruhe-Wahl Zug um Zug wie in R45
  const RUHE_GEW = { tele: 0.26, totale: 0.12, schulter: 0.2, vorbei: 0.09, rumpf: 0.09, anzoom: 0.4, turm: 0.9, blase: 0.18,
    abfang: KINO.raketenVorrang.ruheAbfang, verfolger: KINO.raketenVorrang.ruheVerfolger };
  const rakRuhe = { abfang: false, verfolger: false, jaeger: 1 }; // je Ruhe-Wahl neu (naechsteArt)
  const artHist = ['', '', '', '', '', '', '', ''];
  let artHistI = 0;
  // R36: Turm/Blase nur, wenn es etwas zu zeigen gibt (feuernder Turm mit Ziel, Blase im Betrieb)
  // WARUM turm ohne den Fehlt-Zuschlag: sonst zöge ihn der Zuschlag auf jede 8. Einstellung, wann immer ein Turm feuert —
  // der Anteil hinge dann am Gefecht (gemessen 4–14 %), mit festem Gewicht bleibt er bei ~10 %
  const ruheGewicht = (k) => (k === 'abfang' || k === 'verfolger' ? (rakRuhe[k] ? RUHE_GEW[k] : 0)
    : k === 'turm' && !turmDa() ? 0 : k === 'blase' && !blaseDa() ? 0
    : k === 'turm' ? RUHE_GEW.turm * (turmAnteil() < 0.08 ? 8 : turmFrei() ? 1 : 0.1)
    : RUHE_GEW[k] * (artHist.includes(k) ? 1 : 2.5) * (k === 'schulter' || k === 'tele' ? rakRuhe.jaeger : k === 'totale' ? 1 / rakRuhe.jaeger : 1));

  function regie(dt) {
    const alter = t - E.start;
    const pOffen = offen.art ? rest(offen.prio, t - offen.t) : 0;
    // Unterbrechen (Crash-Zoom) — auch mitten im Reißschwenk
    if (offen.art && offen.prio >= KINO.unterbrechen && t - offen.t < 0.5 && alter >= KINO.sperreHart && E.art !== 'crash'
      && t - letzteUnterbrechung >= KINO.unterbrechAbstand) {
      reiss.an = false; letzteUnterbrechung = t; letzterEreignisSchnitt = t;
      buendelFuer(offen.art); schneide('crash', 'unterbrechen', offen.art); return;
    }
    if (reiss.an) {
      if (t - reiss.t0 >= reiss.dauer) { reiss.an = false; reiss.nachT0 = t; reiss.nachDir = -reiss.dir; schneideNaechste(reiss.grund); }
      return;
    }
    if (alter < KINO.sperre) return;
    let g = '';
    if (alter >= E.dauer) g = 'ablauf';
    else if (verdecktSeit >= KINO.verdecktSchnitt) g = 'verdeckt';
    else if (sonneSeit >= KINO.verdecktSchnitt) g = 'sonne';
    else if (zielWeg) g = 'zielweg';
    // WARUM die Zoomfahrt schützen (< 60): ein Abschuss mitten in der Fahrt nähme dem Nutzer genau das Heranzoomen weg
    else if (pOffen > KINO.faktor * rest(E.prio, alter) && (pOffen >= 60 || t - letzterEreignisSchnitt >= KINO.ereignisAbstand)
      && (pOffen >= 60 || !(E.tZoomEnde > 0 && alter < E.tZoomEnde + 0.3))
      // R46: ein Raketen-Ereignis schneidet keine Einstellung weg, die schon eine lebende Rakete zeigt — WARUM: Salvenstart (60)
      // und „rakete“ kommen dicht nacheinander; Rakete → Rakete wäre ein Schnitt ohne neuen Inhalt (und bräche die Zoomfahrt).
      // Ebenso keine Jäger-Einstellung, solange Jäger knapp sind (Regelung) — das Ereignis bleibt offen und kommt danach
      && !((offen.art === 'rakete' || offen.art === 'raketen') && (E.rak >= 0 && raketeLebt() || jaegerBildGeschuetzt()))) g = 'ereignis';
    if (!g) return;
    if (g === 'ereignis') letzterEreignisSchnitt = t;
    // Reißschwenk als Übergang (nicht bei Ereignissen ≥ 60: die sollen sofort kommen)
    // R36: kein Reißschwenk aus Turm- und Verfolger-Kamera — WARUM: die Basis dreht dort mit Turm/Rakete weiter, die
    // Sonnenprüfung des Schwenks (an der Lage beim Start) gälte nicht mehr (Befund: 1 Bild Sonne)
    if ((g === 'ablauf' || g === 'zielweg') && E.art !== 'turm' && E.art !== 'verfolger' && zufall() < KINO.reiss.anteil) {
      // Richtung, in der der Schwenk nicht durch die Sonne reißt; geht keine, wird hart geschnitten
      const d0 = zufall() < 0.5 ? 1 : -1, dir = reissSicher(d0) ? d0 : reissSicher(-d0) ? -d0 : 0;
      if (dir) { reiss.an = true; reiss.t0 = t; reiss.dauer = Math.max(KINO.reiss.dauer, 4 / hz); reiss.dir = dir; reiss.grund = g; return; }
    }
    schneideNaechste(g);
  }
  /** Reißschwenk in Richtung dir ohne Sonne im Bild? Geprüft an der UNGEWACKELTEN Lage des letzten Bildes (qBasis) —
   *  WARUM: sonst hinge die Entscheidung am Wackeln (Wackeln 0 muss dieselben Schnitte geben). Schrittweite ≤ Prüfkegel. */
  function reissSicher(dir) {
    const tanV = Math.tan(kamera.fov * G / 2), kegel = Math.atan(Math.hypot(tanV, tanV * KINO.aspect)) + KINO.sonne.halten + KINO.sonne.reissRand;
    const grenze = Math.cos(kegel), n = Math.ceil(KINO.reiss.winkel / kegel) + 1;
    w1.set(0, 1, 0).applyQuaternion(qBasis); // Drehachse von rotateY (Kamera-Hochachse)
    for (let k = 0; k <= n; k++) {
      qT.setFromAxisAngle(w1, dir * KINO.reiss.winkel * k / n);
      w2.set(0, 0, -1).applyQuaternion(qBasis).applyQuaternion(qT);
      if (w2.dot(SONNE_RICHTUNG) > grenze) return false;
    }
    return true;
  }
  function schneideNaechste(g) { const [art, gr, anlass] = naechsteArt(g); schneide(art, gr, anlass); }

  // ---------------- Ereignisse ----------------
  function ereignis(art, staerke = 1, ort = null, rak = -1) {
    let p = KINO.prio[art] ?? Math.round(Math.max(0, Math.min(1, staerke)) * 100);
    if (art === 'treffer') {
      p = staerke >= 0.66 ? KINO.prio.schwer : KINO.prio.treffer;
      trauma = Math.min(1, trauma + 0.25 + 0.6 * Math.min(1, staerke)); stossU = Math.max(stossU, 0.25 + 0.3 * Math.min(1, staerke));
    } else if (art === 'kollision') { trauma = Math.min(1, trauma + 0.8); stossU = Math.max(stossU, 0.5); }
    else if (art === 'zerstoert') { trauma = 1; stossU = 0.7; }
    // R36: Raketen kommen in Salven alle ~15 s — WARUM eigene kurze Gewöhnung (6 s): mit 20 s zählte jede zweite Salve nur 30 %
    // R46: „raketen“ (Salvenstart) ebenso — WARUM: mit 20 s zählte jede zweite Salve (alle 15 s) nur 30 % (18 statt 60),
    // der Salvenstart schnitt dann nicht; Messung vorher: erstes Raketen-Bild im Median 3,8–4,3 s nach dem Start
    const gw = art === 'rakete' || art === 'stoss' || art === 'raketen' ? 6 : KINO.gewoehnung;
    if (p < KINO.unterbrechen && gewoehnt[art] !== undefined && t - gewoehnt[art] < gw) p *= art === 'rakete' ? KINO.raketenVorrang.gewoehnungFaktor : KINO.gewoehnungFaktor;
    // R46-Regelung: gebremst → „rakete“ (Rakete kurz vor dem Rumpf) und „abfang“ (Rakete abgeschossen) × gebremst. WARUM
    // nicht der Salvenstart „raketen“: er macht das Zeigen FRÜH (gebremst gemessen: erstes Raketen-Bild Median 2,3–4,1 s,
    // ungebremst 0,9–2,4 s); die Jäger schützt stattdessen die Schnittsperre in regie()
    if ((art === 'rakete' || art === 'abfang') && rakBremsen()) p *= KINO.raketenVorrang.gebremst;
    if (p < (offen.art ? rest(offen.prio, t - offen.t) : 0)) return;
    offen.art = art; offen.prio = p; offen.t = t; offen.hatOrt = !!ort; offen.rak = rak;
    if (ort) offen.ort.set(ort.x, ort.y, ort.z);
  }
  /** R36: Raketen + Abwehrblase (E-R36-5: Zähler und Ring selbst lesen). Alles optional. */
  function leseAbwehr() {
    const NB = gefecht.nahabwehr, R = gefecht.raketen;
    if (NB?.zaehler) {
      const a = NB.zaehler.abfaenge;
      // R36 Nachauftrag: Stöße der Nahabwehr → „stoss“ (NB-PDC-POV: dann zeigen die Lafetten schon auf die Rakete)
      const st = NB.zaehler.stoesse ?? 0;
      if (gelStoss < 0 || st < gelStoss) gelStoss = st;
      else if (st > gelStoss) { gelStoss = st; ereignis('stoss', 1); }
      if (gelAbfang < 0 || a < gelAbfang) gelAbfang = a;
      else if (a > gelAbfang) { gelAbfang = a; letzterAbfangT = t; const e = letztesAbfang(NB.ereignisse); ereignis('abfang', 1, e?.ort ?? null); }
    } else if (R?.explosionen) {
      // R38: Nahabwehr entfernt — Abschüsse kommen jetzt von der Flak und stehen im Explosions-Ring der Raketen.
      // WARUM eigener Zweig: ohne ihn meldete die Regie keinen einzigen Abschuss mehr (Anteil neue Arten fiel auf 31 %).
      const X = R.explosionen, a = X.anzahl, ring = X.pos.length / 3;
      if (gelAbfang < 0 || a < gelAbfang) gelAbfang = a;
      else if (a > gelAbfang) {
        gelAbfang = a; letzterAbfangT = t; const e = ((a - 1) % ring) * 3;
        abfOrt.x = X.pos[e]; abfOrt.y = X.pos[e + 1]; abfOrt.z = X.pos[e + 2]; ereignis('abfang', 1, abfOrt);
      }
    }
    if (!R?.aktiv) return;
    if (!gemeldet || gemeldet.length < R.aktiv.length) gemeldet = new Uint8Array(R.aktiv.length); // einmal (Pool fest)
    const s = R.statistik?.gestartet ?? 0;
    if (gelGestartet < 0 || s < gelGestartet) gelGestartet = s;
    else if (s > gelGestartet) { gelGestartet = s; const k = neuesteRakete(); if (k >= 0) ereignis('raketen', 1, raketePos(k, r1), k); }
    // Rakete kurz vor der Blase (1,2–3,2 s) → „rakete“ (einmal je Rakete; der Platz wird beim Freiwerden wieder scharf)
    let best = -1, bt = Infinity;
    for (let k = 0; k < R.aktiv.length; k++) {
      if (!R.aktiv[k]) { gemeldet[k] = 0; continue; }
      if (gemeldet[k] || !(R.anzahlAktiv > 0)) continue;
      const te = eintritt(k);
      if (te >= 1.4 && te <= 3.0 && te < bt) { bt = te; best = k; } // WARUM ≤ 3 s: der Schnitt folgt sofort (≥ 60), Abfang braucht ≤ 3,2 s
    }
    if (best >= 0) { gemeldet[best] = 1; ereignis('rakete', 1, raketePos(best, r1), best); }
  }
  /** nach Ruhe/Neustart: Abwehr-Zähler still auf den heutigen Stand (keine Phantom-Ereignisse, R35-Regel) */
  function abwehrStill() {
    const NB = gefecht.nahabwehr, R = gefecht.raketen;
    gelAbfang = NB?.zaehler ? NB.zaehler.abfaenge : R?.explosionen ? R.explosionen.anzahl : -1; gelStoss = NB?.zaehler ? (NB.zaehler.stoesse ?? 0) : -1;
    gelGestartet = R?.statistik ? R.statistik.gestartet : -1;
    if (R?.aktiv) { if (!gemeldet || gemeldet.length < R.aktiv.length) gemeldet = new Uint8Array(R.aktiv.length); for (let k = 0; k < R.aktiv.length; k++) gemeldet[k] = R.aktiv[k] ? 1 : 0; }
  }
  function leseZaehler(dt) {
    if (zaehler.takt < gelTakt) { gelAbschuss = 0; gelTreffer = 0; gelSchaden = 0; warZerstoert = false; salveGel.fill(0); schadenFenster = 0; abwehrStill();
      salveZeit.rak = salveZeit.jaeg = salveZeit.alle = 0; } // R46: Neustart → Regelung ohne Gedächtnis
    // R35 Prüfer (Soll 1): die Regie ruht, solange weder Feed noch Kino-Ansicht sie aufrufen — beim Wiederaufruf NICHT den Stau
    // der Pause als Ereignis melden (Phantom-Treffer), sondern still auf den heutigen Stand setzen. Deckt auch einen Neustart
    // während der Ruhe ab, nach dem takt schon am alten Stand vorbeigelaufen ist. 30 Schritte = 0,5 s.
    else if (zaehler.takt - gelTakt > 30) {
      gelTakt = zaehler.takt; gelAbschuss = zaehler.abschuesse; gelTreffer = zaehler.trefferAmSchiff; gelSchaden = zaehler.schadenAmSchiff;
      warZerstoert = !!z.zerstoert; schadenFenster = 0;
      const tu = gefecht.flak?.tuerme;
      if (tu) for (let i = 0; i < tu.length && i < salveGel.length; i++) salveGel[i] = tu[i].schuesse;
      abwehrStill(); // R36: die neuen Zähler gehören in dieselbe Ruhe-Rücksetzung
      return;
    }
    gelTakt = zaehler.takt;
    if (zaehler.abschuesse > gelAbschuss) {
      const ring = gefecht.abschuesse, n = ring.length;
      ereignis('abschuss', 1, ring[(zaehler.abschuesse - 1) % n]);
      gelAbschuss = zaehler.abschuesse;
    }
    schadenFenster *= Math.exp(-dt / 0.5);
    if (zaehler.trefferAmSchiff > gelTreffer) {
      schadenFenster += zaehler.schadenAmSchiff - gelSchaden;
      const hpMax = gefecht.welt?.werte?.hpMax || 5000;
      ereignis('treffer', Math.min(1, schadenFenster / (0.03 * hpMax)));
    }
    gelTreffer = zaehler.trefferAmSchiff; gelSchaden = zaehler.schadenAmSchiff;
    if (z.zerstoert && !warZerstoert) ereignis('zerstoert', 1);
    warZerstoert = !!z.zerstoert;
    const tu = gefecht.flak?.tuerme;
    if (tu) for (let i = 0; i < tu.length && i < salveGel.length; i++) {
      if (tu[i].typ !== 'schwer') { salveGel[i] = tu[i].schuesse; continue; }
      if (tu[i].schuesse > salveGel[i]) ereignis('salve', 1, tu[i].muendungWelt);
      salveGel[i] = tu[i].schuesse;
    }
    leseAbwehr();
    merkeTurmZiele();
  }

  // ---------------- Bild ----------------
  /** R36 Zoomfahrt: über die log. Skala (gleichmäßige Vergrößerung), sanfter Anfang und Ende */
  function zoomKurve(tau) {
    const s = Math.max(0, Math.min(1, (tau - E.tHalt) / Math.max(1e-3, E.tFahrt))), e = s * s * (3 - 2 * s);
    return Math.exp(Math.log(E.fStart) + (Math.log(E.fEnd) - Math.log(E.fStart)) * e);
  }
  /** Turm: Bildwinkel nie kleiner als nötig, damit das Ziel trotz Vorhalt (Rohr zeigt vor das Ziel) im Bild bleibt */
  function turmBoden() {
    w1.copy(subj).sub(kamPos); const d = w1.length(); if (d < 1e-6) return 0;
    const th = Math.acos(Math.max(-1, Math.min(1, w1.dot(tDir) / d))) / G;
    return 2.6 * th + 2;
  }
  /** Abfang: Blick auf den Eintrittspunkt, Bildwinkel so, dass die Rakete waagerecht mit im Bild ist (zieht mit) */
  function abfangFov() {
    if (!raketeLebt()) return E.fEnd;
    raketePos(E.rak, w2).sub(kamPos); w1.copy(subj).sub(kamPos);
    const c = w1.dot(w2) / ((w1.length() * w2.length()) || 1), th = Math.acos(Math.max(-1, Math.min(1, c)));
    const halbH = Math.min(1.2, 1.2 * th + 0.05);
    E.fEnd = Math.max(14, Math.min(55, 2 * Math.atan(Math.tan(halbH) / KINO.aspect) / G));
    return E.fEnd;
  }
  /** Unschärfe der Zoomfahrt: Totale unscharf, beim Heranfahren scharf ziehen, kurzes Nachpumpen (Fokus sitzt) */
  function fokusVerlauf(tau) {
    if (tau < E.tHalt) return E.u0;
    const r = tau - E.tHalt;
    if (!E.ruck) {
      if (r < E.tFahrt) { const s = r / E.tFahrt, e = s * s * (3 - 2 * s); return E.u0 * Math.pow(1 - e, 1.2); }
      const q = r - E.tFahrt; return q < 0.3 ? 0.12 * Math.sin(Math.PI * q / 0.3) : 0;
    }
    if (r < 0.6) return 0.9 * (1 - r / 0.6); // Ruck: Bewegungsunschärfe, dann sitzt der Fokus
    return r < 0.85 ? 0.25 * Math.sin(Math.PI * (r - 0.6) / 0.25) : 0;
  }
  function sollFov(tau) {
    if (E.kurve) return E.boden ? Math.max(zoomKurve(tau), turmBoden()) : zoomKurve(tau);
    if (E.ruck) return tau < E.tHalt ? E.fStart : E.fEnd;
    if (E.art === 'abfang') return abfangFov();
    if (E.art === 'tele' || E.crash) {
      if (E.crash && tau < 0.1) return 15;
      const d = kamPos.distanceTo(subj);
      const f = Math.max(E.crash ? 3.3 : KINO.fovMin, Math.min(E.crash ? 8 : 6, fitFov(E.groesse, d, E.fill)));
      return f * (1 + zoomFehler);
    }
    return E.fov * (1 + zoomFehler * 0.3);
  }
  function feder(dt, w, zeta) { // Vektorfeder aimOff → aimZiel, kleine Teilschritte (stabil auch bei 15 Hz)
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let k = 0; k < n; k++) {
      aimVel.x += (w * w * (aimZiel.x - aimOff.x) - 2 * zeta * w * aimVel.x) * h; aimOff.x += aimVel.x * h;
      aimVel.y += (w * w * (aimZiel.y - aimOff.y) - 2 * zeta * w * aimVel.y) * h; aimOff.y += aimVel.y * h;
      aimVel.z += (w * w * (aimZiel.z - aimOff.z) - 2 * zeta * w * aimVel.z) * h; aimOff.z += aimVel.z * h;
    }
  }
  function zoomFeder(dt, soll, w, zeta) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let k = 0; k < n; k++) { fovVel += (w * w * (soll - fovIst) - 2 * zeta * w * fovVel) * h; fovIst += fovVel * h; }
  }

  // ---------------- R46: Raketen-Vorrang geregelt ----------------
  // Feed-Zeit je Motiv, nur solange Raketen fliegen, exponentiell vergessend. WARUM geregelt (wie der Turm-Anteil, R36): wie
  // viel Raketen-Zeit die festen Gewichte ergeben, hängt an der Salve (Größe, Abfangquote) — gemessen 44–53 % Raketen und
  // nur 25–27 % Jäger mit festen Werten; der Nutzer will „Raketen vor Jägern, aber nicht ausschließlich“.
  const salveZeit = { rak: 0, jaeg: 0, alle: 0 };
  function salveZaehlen(dt) {
    if (!((gefecht.raketen?.anzahlAktiv ?? 0) > 0) || !(dt > 0)) return;
    const f = Math.pow(0.5, dt / KINO.raketenVorrang.halbwert);
    salveZeit.rak *= f; salveZeit.jaeg *= f; salveZeit.alle *= f;
    const m = E.mArt || (E.rak >= 0 ? 1 : E.id >= 0 && E.id < 100000 ? 2 : 0); // 1 Rakete · 2 Jäger · 0 Schiff/Lage
    if (m === 1) salveZeit.rak += dt; else if (m === 2) salveZeit.jaeg += dt;
    salveZeit.alle += dt;
  }
  /** Jäger nah, aber unter jaegerMin der Salven-Zeit? WARUM nie unter 3 s gezählter Zeit: am Salvenbeginn gibt es noch
   *  keinen Anteil — dann gilt der Vorrang */
  function jaegerKnapp() {
    return salveZeit.alle >= 3 && salveZeit.jaeg < KINO.raketenVorrang.jaegerMin * salveZeit.alle && jaegerNah();
  }
  /** zeigt die laufende Einstellung einen Jäger, und sind Jäger knapp? (dann schneidet kein Raketen-Ereignis sie weg) */
  function jaegerBildGeschuetzt() {
    const m = E.mArt || (E.rak >= 0 ? 1 : E.id >= 0 && E.id < 100000 ? 2 : 0);
    return m === 2 && jaegerKnapp();
  }
  /** Raketen-Vorrang bremsen: Raketen über rakMax ODER Jäger knapp UND Raketen schon vorn. WARUM die zweite Bedingung:
   *  liegen beide hinten (viel Schiff/Lage), hülfe Bremsen keinem Jäger — gemessen SAAT 4: Raketen 27 %, Jäger 30 %,
   *  Schiff/Lage 44 %, weil „Jäger knapp“ allein schon die Raketen bremste */
  function rakBremsen() {
    if (salveZeit.alle < 3) return false;
    return salveZeit.rak > KINO.raketenVorrang.rakMax * salveZeit.alle || (salveZeit.rak > salveZeit.jaeg && jaegerKnapp());
  }
  /** aktiver Jäger ≤ 4,5 km (wie die Totale) — ohne Hilfsvektor (Aufrufer halten v1…v4) */
  function jaegerNah() {
    for (let i = 0; i < ziele.length; i++) {
      if (!ziele[i].aktiv) continue;
      const p = ziele[i].pos, dx = p.x - S.x, dy = p.y - S.y, dz = p.z - S.z;
      if (dx * dx + dy * dy + dz * dz < 4500 * 4500) return true;
    }
    return false;
  }
  function aktualisiere(dt, lage) {
    dt = Math.max(0, Math.min(0.25, dt || 0));
    if (lage?.pos) S.copy(lage.pos); else S.copy(z.pos);
    if (lage?.rot) Q.copy(lage.rot); else Q.copy(z.rot);
    alpha = lage?.alpha ?? 1; hz = Math.max(5, Math.min(240, lage?.hz ?? (dt > 0 ? 1 / dt : 60)));
    t += dt;
    kugelnWelt();
    leseZaehler(dt);
    salveZaehlen(dt);
    if (erst) schneide(naechsteArt('start')[0], 'start');
    else regie(dt);
    const tau = t - E.start, P = KINO.art[E.art];

    // Kamera-Ort
    if (E.modus === 'ziel') { // Schulter: folgt dem Angreifer mit ~0,2 s Verzug (relativ zum Angreifer geglättet)
      if (E.idx >= 0 && ziele[E.idx].aktiv && ziele[E.idx].id === E.id) {
        schulterSoll(v1); E.off.lerp(v1, 1 - Math.exp(-dt / 0.2));
      } else E.idx = -1; // weg: Kamera bleibt stehen
    } else if (E.modus === 'rakete') { // Verfolger: hinter der Rakete, relativ zu ihr geglättet
      // WARUM anhalten: kommt die Rakete durch, flöge die Kamera hinterher in den Rumpf (Befund R36 echt, 11 Bilder)
      if (raketeLebt() && drin(raketePos(E.rak, v2).add(E.off), 25)) { E.modus = 'welt'; E.drift.set(0, 0, 0); E.off.copy(kamPos).sub(S); E.dauer = Math.min(E.dauer, Math.max(KINO.sperre, tau + 0.8)); einstellung.dauer = E.dauer; }
      else if (raketeLebt()) { rakVel(E.rak, E.rakVel); verfolgerSoll(v1); E.off.lerp(v1, 1 - Math.exp(-dt / 0.15)); }
      else { // Rakete weg: die Kamera fliegt 0,4 s mit ihrem letzten Tempo weiter (durch die Wolke), dann Schnitt
        E.modus = 'welt'; E.drift.copy(E.rakVel).sub(z.vel);
        v2.copy(kamPos).addScaledVector(E.drift, 0.4); // nicht in oder durch den Rumpf weiterfliegen (Weg + Ende prüfen)
        if (drin(v2, 25) || !frei(kamPos, v2, true)) E.drift.set(0, 0, 0);
        E.off.copy(kamPos).sub(S).addScaledVector(E.drift, -tau);
        E.dauer = Math.min(E.dauer, tau + 0.4); einstellung.dauer = E.dauer;
      }
    }
    if (E.art === 'abfang' && !E.rakTot) {
      if (!raketeLebt()) { E.rakTot = true; E.dauer = Math.min(E.dauer, Math.max(KINO.sperre, tau + 1.2)); einstellung.dauer = E.dauer; }
      // Eintrittspunkt nachführen, solange die Rakete draußen ist — WARUM: sie fliegt eine Verfolgungskurve, die lineare
      // Vorhersage wird erst nah dran genau; geglättet, damit der Blick nicht springt
      else if (eintrittLokal(E.rak, r3) > 0.05) E.lokal.lerp(r3, 1 - Math.exp(-dt / 0.25));
    }
    kamPunkt(kamPos); kamRaus();
    if (E.modus === 'ziel' && E.idx >= 0) E.off.copy(kamPos).sub(zielPos(E.idx, v1));
    subjPunkt(subj);
    if (E.pdc >= 0 && !raketeLebt()) {
      // Rakete weg: bekämpft die Lafette schon die nächste, folgt das Bild ihr (BSG: eine Lafette arbeitet die Salve ab);
      // sonst noch 1,2 s auf den Abfangort, dann Schnitt
      const l = gefecht.nahabwehr.lafetten[E.pdc], R = gefecht.raketen;
      if (l.zielArt === 1 && R.aktiv[l.ziel] && l.ziel !== E.rak && frei(kamPos, raketePos(l.ziel, r1), true)) {
        E.rak = l.ziel; E.rakAlter = R.alter?.[l.ziel] ?? 0; E.id = 100000 + l.ziel; E.rakTot = false; einstellung.rakete = E.rak;
        E.dauer = Math.min(Math.max(E.dauer, tau + 1.5), 5); einstellung.dauer = E.dauer;
      } else if (!E.rakTot) { E.rakTot = true; E.dauer = Math.min(E.dauer, Math.max(KINO.sperre, tau + 1.2)); einstellung.dauer = E.dauer; }
    }
    if (E.pdc >= 0) { const l = gefecht.nahabwehr.lafetten[E.pdc]; if (l.stoesse > E.schussVor) { E.schussVor = l.stoesse; trauma = Math.min(1, trauma + 0.05); } }
    else if (E.modus === 'turm') { // Turm feuert noch auf dasselbe Ziel? Rückstoß als Stoß
      const tu = TU[E.turm], b = gefecht.ki?.befehle?.[E.turm];
      if (tu.schuesse > E.schussVor) { E.schussVor = tu.schuesse; E.letzterSchuss = t; trauma = Math.min(1, trauma + (tu.typ === 'schwer' ? 0.5 : tu.typ === 'zerleger' ? 0.15 : tu.typ === 'schrot' ? 0.08 : 0.03)); }
      if (E.id < 0) { // Sperrfeuer: Motiv wandert mit dem Sperrpunkt; Schnitt erst, wenn der Turm schweigt
        // WARUM entlang des Rohrs statt am Sperrpunkt: das Sperrmuster wandert (Schiff dreht) und lag hinter dem eigenen Rumpf,
        // obwohl das Rohr frei ins All zeigt (Befund R36 echt: Sicht frei 92 %)
        if (b?.punkt && b.zielId == null) { const d = Math.max(300, Math.min(4000, zuWelt(r1.set(b.punkt.x, b.punkt.y, b.punkt.z), r1).distanceTo(tPiv))); E.welt.copy(tPiv).addScaledVector(tDir, d); }
        if (!b || t - E.letzterSchuss > 1.5) zielWeg = true;
      } else if (!b || b.zielId !== E.id || tu.gesperrt || (E.still ? !tu.ausgerichtet && t - E.letzterSchuss > 1.5
        : t - E.letzterSchuss > (tu.typ === 'schwer' ? 3 : 1.5))) zielWeg = true; // Batterie: Salven alle ~2 s; R37 still: Turm folgt nicht mehr
    }
    // Nachführen: Blick = Motiv + Feder-Versatz; Ziel des Versatzes = −Relativtempo · Verspätung (relativ geglättet)
    if (dt > 0 && E.modus !== 'turm') {
      v1.copy(subj).sub(subjVor).sub(v2.copy(kamPos).sub(kamVor)).divideScalar(dt);
      // Rumpf: Schiff bleibt im Bild; Zoomfahrt: Motiv bleibt nah der Mitte
      const fMax = E.art === 'rumpf' ? 0.1 : E.kurve || E.ruck ? 0.15 : 0.35;
      const maxV = Math.tan(Math.max(fovIst, 3) * G * fMax) * kamPos.distanceTo(subj);
      aimZiel.copy(v1).multiplyScalar(-P.verz);
      if (aimZiel.length() > maxV) aimZiel.setLength(maxV);
      feder(dt, 2 * Math.PI / 0.4, 0.65);
    }
    subjVor.copy(subj); kamVor.copy(kamPos);
    // Turm: Blick entlang des Rohrs (das Ziel steht um den Vorhalt daneben); sonst Motiv + Feder-Versatz
    if (E.modus === 'turm') blick.copy(kamPos).addScaledVector(tDir, Math.max(50, kamPos.distanceTo(subj)));
    else blick.copy(subj).add(aimOff);
    // Sichtlinie (Motiv außerhalb des Schiffs: auch durch den eigenen Rumpf; Turm: auch an den Nachbartürmen vorbei)
    const sicht = frei(kamPos, subj, E.subj !== 'schiff' && E.modus !== 'ziel') && (E.modus !== 'turm' || freiTuerme(kamPos, subj, E.turm));
    verdecktSeit = sicht ? 0 : verdecktSeit + dt;

    // Zoom: Suche (Fehler, den der Kameramann verspätet korrigiert) + Crash-Zoom (schnelle Feder mit ~8 % Überschwingen)
    if (E.zoomSuche || E.crash) {
      zoomFehler *= Math.exp(-dt / 0.7);
      if ((zoomUhr -= dt) <= 0 && (!E.crash || tau > 0.8)) { zoomFehler = (zufall() < 0.5 ? -1 : 1) * wahl(0.06, 0.18); zoomUhr = wahl(1.2, 2.5); }
    }
    const crashW = hz >= 24 ? 20 : 11; // WARUM langsamer bei 15 Hz: 0,2 s wären 3 Bilder — das wirkte wie ein Schnitt
    if (E.kurve) { fovIst = sollFov(tau); fovVel = 0; } // R36: Zoomfahrt direkt aus der Kurve (keine Feder-Verspätung)
    else if (E.ruck) { // R36 Ruck: Feder auf dem Logarithmus — WARUM: linear schwänge sie um 8 % des ganzen Sprungs (45° → 5°) unter das Tele
      if (tau < E.tHalt) { zl = Math.log(E.fStart); zlV = 0; }
      else { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, ww = crashW, ze = 0.8, ziel = Math.log(E.fEnd);
        for (let k = 0; k < n; k++) { zlV += (ww * ww * (ziel - zl) - 2 * ze * ww * zlV) * h; zl += zlV * h; } }
      fovIst = Math.exp(zl); fovVel = 0;
    }
    else zoomFeder(dt, sollFov(tau), E.crash && tau < 0.8 ? crashW : 4, E.crash ? 0.62 : 0.8);
    const fovAus = Math.max(KINO.fovMin, Math.min(KINO.fovMax, fovIst));
    // R36: beim Hineinzoomen schrumpft der Nachführ-Versatz mit — WARUM: derselbe Versatz in Metern wäre im Tele ein
    // Vielfaches der Bildhöhe, das Motiv liefe aus dem Bild
    if (fovAus < fovAimVor && E.modus !== 'turm') {
      const r = Math.tan(fovAus * G / 2) / Math.tan(fovAimVor * G / 2);
      aimOff.multiplyScalar(r); aimVel.multiplyScalar(r); blick.copy(subj).add(aimOff);
    }
    fovAimVor = fovAus;

    // Wackel-Stärken (vor dem Ausrichten: der Sonnen-Rand rechnet sie mit ein)
    trauma = Math.max(0, trauma - dt * 2);
    // R36: Zoomfahrt/Turm/Blase — Zittern mit dem Bildwinkel kleiner (Ziel ≤ 3 % der Bildhöhe), der Stoß noch stärker
    const ruhig = E.art === 'anzoom' || E.art === 'turm' || E.art === 'blase';
    const zf = ruhig ? Math.max(0.25, Math.min(1, fovAus / 20)) : E.art === 'tele' || E.crash ? Math.max(1, Math.min(2.5, 6 / fovAus)) : 1;
    const zfS = ruhig ? Math.max(0.05, Math.min(1, fovAus / 40)) : 1;
    const tief = P.tief * G * zf, mittel = P.mittel * G * zf, stoss = trauma * trauma * P.stoss * 2 * G * zfS;
    const fS = E.art === 'rumpf' ? 4.5 : 11; // Hüllenkamera: dumpfer Stoß 3–6 Hz, sonst 8–15 Hz
    const w = wackelRegler;
    const nachP = !reiss.an && t - reiss.nachT0 < 0.15 ? 1 - (t - reiss.nachT0) / 0.15 : 0;

    // Sonne: halber Bildwinkel über die Diagonale (deckt auch schmalere Fenster im kino-Modus ab). Nah dran (≥ 0,3 s) →
    // Schnitt wie „verdeckt“; bis dahin drückt der Kameramann den Blick knapp an der Sonne vorbei (nie ins Bild).
    const tanV = Math.tan(fovAus * G / 2), halbD = Math.atan(Math.hypot(tanV, tanV * KINO.aspect));
    w1.copy(blick).sub(kamPos); const bl = w1.length();
    let sonneNah = false;
    if (bl > 1e-6) {
      w1.divideScalar(bl);
      const c = w1.dot(SONNE_RICHTUNG);
      sonneNah = c > Math.cos(halbD + KINO.sonne.schnitt);
      const grenze = Math.min(Math.PI * 0.9, halbD + KINO.sonne.halten + w * 1.5 * (tief + mittel + stoss) + KINO.reiss.nach * nachP * nachP);
      if (c > Math.cos(grenze)) {
        w2.copy(w1).addScaledVector(SONNE_RICHTUNG, -c);
        if (w2.lengthSq() < 1e-10) { w2.copy(OBEN).applyQuaternion(Q); w2.addScaledVector(SONNE_RICHTUNG, -SONNE_RICHTUNG.dot(w2)); }
        w2.normalize();
        blick.copy(kamPos).addScaledVector(SONNE_RICHTUNG, Math.cos(grenze) * bl).addScaledVector(w2, Math.sin(grenze) * bl);
      }
    }
    sonneSeit = sonneNah ? sonneSeit + dt : 0;

    // Ausrichtung + Wackeln
    kamera.position.copy(kamPos);
    if (E.rumpfHoch) kamera.up.copy(OBEN).applyQuaternion(Q); else kamera.up.copy(E.hoch);
    // Turm (E-R36-5): Bild-oben = Schiffs-oben, nicht kopfüber. Entartet (Rohr fast senkrecht): Schiffs-Vorn als oben —
    // WARUM nicht die Turm-Hochachse: die ist bei allen Lafetten (±) die Schiffs-Hochachse und damit genauso entartet
    if (E.modus === 'turm') { w1.copy(blick).sub(kamPos).normalize(); if (Math.abs(w1.dot(kamera.up)) > 0.97) kamera.up.copy(VORN).applyQuaternion(Q); }
    kamera.lookAt(blick);
    qBasis.copy(kamera.quaternion);
    if (reiss.an) { const p = Math.min(1, (t - reiss.t0) / reiss.dauer); kamera.rotateY(reiss.dir * KINO.reiss.winkel * p * p); }
    else if (nachP > 0) kamera.rotateY(reiss.nachDir * KINO.reiss.nach * nachP * nachP);
    let yaw = 0, nick = 0, roll = 0;
    if (w > 0) {
      yaw = w * (tief * glatt(t * 0.7, 1) + mittel * band(5, 2) + stoss * band(fS, 3));
      nick = w * (tief * glatt(t * 0.55, 4) + mittel * band(6, 5) + stoss * band(fS * 1.1, 6));
      roll = w * 0.5 * (tief * glatt(t * 0.4, 7) + stoss * band(fS * 0.9, 8));
      kamera.rotateY(yaw); kamera.rotateX(nick); kamera.rotateZ(roll);
    }
    einstellung.wackel = Math.hypot(yaw, nick, roll);
    // Bildwinkel + Nahgrenze (WARUM Nahgrenze mit dem Abstand: Tele auf 5 km mit near 1 → Z-Flimmern am Rumpf)
    // Turm/Verfolger: feste Nahgrenze (Rohr bzw. Rakete im Vordergrund). WARUM near 0,5 und far unverändert: die Tiefen-
    // genauigkeit hängt fast nur an near (≈ z²/(near·2^24): 0,12 m auf 1 km); ein kleineres far schnitte den Himmel ab
    const nah = E.modus === 'ziel' || E.modus === 'turm' || E.modus === 'rakete' ? E.nah : Math.max(0.5, Math.min(E.nah, kamPos.distanceTo(subj) * 0.05));
    if (Math.abs(kamera.fov - fovAus) > 1e-4 || Math.abs(kamera.near - nah) > 1e-3) { kamera.fov = fovAus; kamera.near = nah; kamera.updateProjectionMatrix(); }
    kamera.updateMatrixWorld();

    // Fokus-Ersatz: Suchen nach dem Schnitt, Crash-Zoom unscharf, Treffer-Stoß; R36: Zoomfahrt zieht scharf (hoch → 0),
    // dabei keine Schnitt-Suche (sie spränge sonst über den Verlauf)
    stossU = Math.max(0, stossU - dt * 1.5);
    const fs = t - fokusT0, fc = t - crashT0;
    const fahrt = E.kurve || E.ruck;
    const fokusU = E.art === 'anzoom' ? fokusVerlauf(tau) : 0;
    const suche = !fahrt && fs < 0.5 ? 0.45 * (1 - fs / 0.5) * (0.7 + 0.3 * Math.sin(fs * 25)) : 0;
    const crashU = E.crash && fc < 0.55 ? 0.8 * (1 - fc / 0.55) : 0;
    unschaerfe = Math.min(1, Math.max(suche, crashU, stossU, fokusU));

    einstellung.alter = tau; einstellung.verdeckt = !sicht; einstellung.zielWeg = zielWeg; einstellung.fov = fovAus;
    einstellung.sonne = sonneNah; einstellung.reiss = reiss.an || nachP > 0; einstellung.motiv.copy(subj); einstellung.fokusU = fokusU;
  }

  return {
    kamera, aktualisiere, ereignis, einstellung,
    get name() { return E.name; },
    get unschaerfe() { return unschaerfe; },
    setzeWackeln(w) { wackelRegler = Math.max(0, Math.min(2, +w || 0)); },
    get wackeln() { return wackelRegler; },
  };
}
