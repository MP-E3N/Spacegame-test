// ZWECK: Gefechtszentrale des Schiffs (R23, E5; Nutzer: „ein CIC … mit mehreren Posten: Navigator, Waffen und
//        Sensortechnik, Crew/Mechanik-Station und Captain“) — die SIMULATION hinter den vier Posten: Schadensbereiche,
//        Reparaturtrupps, Energieverteilung, Alarmstufe, Autopilot (Navigator-Kurs), Waffen-Vorgaben, Ansage-Protokoll.
//        Die Oberfläche (src/cic/cic.js) zeigt nur an und schickt Befehle (src/netz/stationsbefehle.js).
// LIEFERT: ZENTRALE (alle Zahlen) · erstelleZentrale({ kugeln?, laenge?, bereiche? }) → { zustand, wirkung, befehl(b) →
//          { ok, grund? }, schritt(dt, lage) → wirkung, zuruecksetzen(), pruefsumme(), ansagen(n, aus),
//          vorhersage(aus, punkte?) → aus (R24, Bahn für den Lagetisch; aus = erstelleVorhersage() aus src/sim/route.js) }
//   lage = { schiffZ (schiff.z: pos, vel, rot, dreh, hebel, hp, zerstoert), treffer [{ pos (WELT), schaden }],
//            tuerme (flak.tuerme; je Turm lafette.{x,y,z,oben}), ziele (angreifer.ziele, WELT), welle (angreifer.welle),
//            werte (welt.werte: drehMax, drehBeschl — fehlt → Bollwerk-Werte) } — alle Felder optional
//   ordneZu(lx, ly, lz, tuerme) → { bereich, turm } (Schiffs-Lokalpunkt → Bereich; für Tests/Anzeige) · rumpf { zMin, zMax }
//   wirkung (EIN festes Objekt, jeder Schritt überschreibt es):
//     steuer   null (Ruder frei) | { lenkt, faehrt, gieren, nicken, rollen, hebel, stopp, daempfer } — Teilbefehl für schiff.js:
//              lenkt → gieren/nicken/rollen ersetzen die Spielereingabe, faehrt → hebel (Hebel-RATE wie W/S) ersetzt sie,
//              stopp (einmalig) → Hebel sofort 0. Autopilot = P-D-Regler über z.dreh auf den Navigator-Weltkurs.
//              R24: folgt die Route (route.folgt, Punkte da), führt route.js statt des Kurses (Kurs wird abgeschaltet);
//              daempfer (R24) = true → Trägheitsdämpfer muss an sein (der Aufrufer schaltet ihn ein, falls aus).
//     hebelMax 0..1 (Antriebsschaden × Antriebsenergie) · nachbrennerFrei (bool) · drehFaktor 0..1 (Heckschaden, optional)
//     feuerFrei (Waffen-Freigabe UND Alarmstufe) · tuermeAus [Indizes in flak.tuerme] · turmGrund [je Turm 0 ok,
//     1 Batterie beschädigt, 2 keine Energie/Besatzung] · reparatur (HP/s an den Rumpf) · sensorReichweite (m, Bugschaden)
//   zustand = { takt, alarm, energie {antrieb, waffen, reparatur}, waffen {frei, modus, munition, zielVorgabe, zuweisung,
//              zugewiesen, hand (R34) { turm (−1 = keiner), rx, ry, rz (Welt-Einheitsvektor; 0,0,0 = noch nicht gerichtet),
//              feuer, zuender (m), still (Schritte seit dem letzten richten, gedeckelt) }, reichweite (R34, m),
//              gatling (R37: 'flak' | 'normal' — Gatling-Munition, eigenes Feld neben munition der Hauptbatterie),
//              gatlingModus (R40: 'mit' | 'zielfeuer' | 'sperrfeuer'), schrot (R41: bool, Schrot-Türme an),
//              schrotRadius (R41: m ab Rumpf; Start = waffen.schrotStandard des Gefechts, fehlt → SCHROT_RADIUS.standard),
//              blase (R42, Test-Ansicht: { an, radius m ab Rumpf, dichte, aufbau s (R46: Auf-/Abbauzeit je Korridor) } —
//              Blase ohne Türme mit Flak-Explosionen füllen, Grenzen FLAK_BLASE in flak.js, Start AUS; unabhängig von „Feuer halt“)},
//              navigator {kursAktiv, peilung, hoehe, rolle (R29), fahrtAktiv, stufe}, bereiche [{ id, name, punkte, max, zustand 0..1,
//              rumpfSchaden, treffer }], trupps [{ nr, bereich, weg, arbeit ('frei'|'unterwegs'|'repariert'|'bereit') }],
//              route (R24, src/sim/route.js: { anzahl, punkte, ziel, folgt, phase, restWeg, restZeit, drossel, … }),
//              ansagen { liste (Ring, ANSAGE_PLAETZE feste Objekte { nr, takt, station, text }), anzahl },
//              einschlaege (R28) { liste (Ring, einschlagPlaetze feste Objekte { nr, takt, lx, ly, lz, schaden, bereich }),
//                anzahl } — Schiffs-Lokallage (+X Backbord, +Z Bug) jedes verbuchten Treffers, nr = laufende Nummer
//                (0 = leer), bereich = id wie bereiche[].id; NUR Anzeige (Schadenstafel), nicht in pruefsumme(),
//              abgewiesen (Zähler), angenommen (Zähler) }
// REIHENFOLGE: befehl() stellt nur in die Warteschlange (fester Vorrat) — schritt() führt sie ZU BEGINN des nächsten
//        Schritts aus. WARUM: Koop — Befehle wirken auf einer Schrittgrenze, Host und Gäste rechnen dieselbe Folge.
// REGEL: Simulation — kein DOM, kein Math.random, fester Schritt; keine neuen Objekte im Schritt (Ansage-Texte sind
//        Zeichenketten bei seltenen Ereignissen, sonst nichts). Ohne Befehle, ohne Treffer, Alarm Rot = keine Wirkung
//        auf das Gefecht (steuer null, hebelMax 1, alle Türme an, feuerFrei = Waffen-Freigabe) — WARUM: Einbau ändert
//        nichts, solange niemand die Zentrale bedient.
import { pruefeBefehl, BEREICHE, FAHRTSTUFEN, ANWEISUNGEN, TRUPPS, TURM_MAX, ZUENDER_HAND, FLAK_REICHWEITE } from '../netz/stationsbefehle.js';
import { zuSchiff } from './ki/schiffsrahmen.js';
import { SCHIFF } from './werte.js';
import { SCHROT_RADIUS, FLAK_BLASE } from './waffen/flak.js';
import { neigungsGewicht } from './schiff.js';
const NULL3 = Object.freeze({ x: 0, y: 0, z: 0 });
import { erstelleRoute, setzeRoute, fuehre, erstelleVorhersager, PHASEN } from './route.js';

const SEITEN = ['waffenOben', 'waffenUnten']; // fest (keine neuen Objekte im Schritt, Prüfer R23)
export const ZENTRALE = {
  // ---------- Bereiche ----------
  bereichMax: 300,        // Punkte je Bereich. WARUM 300: Treffer = 15 Schaden (Autokanone); 20 Treffer in einen
                          // Bereich (≈ 1 Minute Beschuss aus einer Richtung, Messung Gefecht R14: −21 %/min ≈ 70 Treffer
                          // verteilt) legen ihn lahm — spürbar, aber nicht nach einem Anflug
  trefferFaktor: 1,       // Bereichs-Punkte je Schadenspunkt
  // Längsbänder als Anteil u = (z − zMin)/(zMax − zMin) der Rumpflänge (0 Heck … 1 Bug). WARUM Anteile: gilt für jede
  // Form; Bollwerk (z −125…133): Bug z > 61, Mitte > −17, Heck > −84, darunter Antrieb (Triebwerksblock)
  band: { bug: 0.72, mitte: 0.42, heck: 0.16 },
  turmRadius: 16,         // m: Treffer so nah an einem Turm → zählt für dessen Batterie (oben/unten) und den Turm selbst
  batterieSchwelle: 0.6,  // Batterie-Zustand darunter → Türme fallen anteilig aus (bei 0 alle), meistgetroffene zuerst
  // ---------- Wirkungen ----------
  antriebRest: 0.3,       // hebelMax bei Antrieb 0 % (Notfahrt — WARUM nicht 0: das Schiff soll nie ganz liegen bleiben)
  hebelMin: 0.1,
  nachbrenner: { versorgung: 0.95, antrieb: 0.5 }, // nötige Antriebsversorgung bzw. Antriebs-Zustand für den Nachbrenner
  drehRest: 0.4,          // Drehfaktor bei Heck 0 %
  sensor: 3400, sensorRest: 0.35, // m Reichweite des Lageschirms, Anteil bei Bug 0 %
  reaktorRest: 0.5,       // Energie-Gesamtfaktor bei Mittschiffs 0 % (Reaktor beschädigt → weniger für alles)
  // Alle Rumpfbereiche (Bug, Mitte, Heck, Antrieb) wirken erst UNTER dieser Schwelle, dann linear bis zum Rest bei 0 %
  // (Batterien: batterieSchwelle). WARUM: sonst schalteten schon 4 Streifschüsse mittschiffs (−20 %) 2 Türme ab
  // (Messung Test 7), und jeder erste Treffer am Antrieb verstellte den Hebel — leichte Schäden verkraftet das Schiff.
  wirkSchwelle: 0.6,
  // ---------- Energie (Summe ENERGIE_SUMME) ----------
  // WARUM diese Bezugswerte: damit liefert die Standardverteilung genau die alte Wirkung (hebelMax 1, alle Türme,
  // Reparatur ×1); mehr als der Bezug bringt beim Antrieb nichts über 1, bei der Reparatur schnelleres Arbeiten.
  energieStandard: { antrieb: 35, waffen: 40, reparatur: 25 },
  energieWaffen: { antrieb: 25, waffen: 55, reparatur: 20 },
  energieAntrieb: { antrieb: 55, waffen: 25, reparatur: 20 },
  // ---------- Trupps ----------
  truppBereich: 3,        // Punkte/s je Trupp am Bereich (300 → 100 s für einen ganz zerstörten Bereich)
  truppRumpf: 2.5,        // HP/s je Trupp an den Rumpf — nur bis zum Rumpfschaden DIESES Bereichs (kein Endlos-Heilen).
                          // WARUM 2,5: 3 Trupps × 2,5 × 0,75 (Rot) ≈ 340 HP/min gegen ≈ 1050 HP/min Beschuss (R14) —
                          // Reparatur verlängert das Gefecht, gewinnt es aber nicht allein
  // ---------- Alarmstufen ----------
  // grün = Marschfahrt (Waffen gesichert, Trupps schnell und frei), gelb = Bereitschaft (¾ der Türme besetzt),
  // rot = Gefechtsstationen (alles besetzt, Schotts dicht → Trupps langsamer).
  alarm: {
    gruen: { waffenFrei: false, besetzung: 1, reparatur: 1.5, weg: 2 },
    gelb: { waffenFrei: true, besetzung: 0.75, reparatur: 1.0, weg: 4 },
    rot: { waffenFrei: true, besetzung: 1, reparatur: 0.75, weg: 6 },
  },
  alarmStart: 'rot',      // WARUM Rot: das Gefecht beginnt nach 3 s — so bleibt es ohne Zentrale-Bedienung wie bisher
  // ---------- Autopilot (P-D über z.dreh) ----------
  // rate = sign(e)·min(drehMax, kp·|e|, √(2·drehBeschl·brems·|e|)) → befehl = (rate + kd·(rate − ist)) / drehMax.
  // WARUM die Wurzel: bremst rechtzeitig mit der echten Drehbeschleunigung (kein Überschwingen bei 180°-Wenden);
  // WARUM kd: der Schiffsregler (drehRegler) hinkt nach — kd schiebt den Sollwert vor (Messung im Test).
  kp: 1.2, kd: 0.6, brems: 0.55,
  hebelK: 4,              // Hebel-Rate je Hebel-Fehler (1/s) — Fahrtstufe wird in ≈ 1 s eingesteuert
  // ---------- Ansagen / Warteschlange ----------
  ansagePlaetze: 16, warteschlange: 32,
  // R34 Totmann der Handsteuerung: Schritte ohne waffen.richten, bis feuer verfällt (60 = 1 s; die Seite sendet beim Halten ≥ 2 Hz)
  totmann: 60,
  einschlagPlaetze: 48,   // R28: Ring der letzten Einschläge (Schadenstafel). WARUM 48: ≈ 1 Minute Dauerbeschuss bleibt sichtbar
  schadenStufen: [0.5, 0.15], // Bereichs-Zustand: darunter Meldung „beschädigt“ bzw. „ausgefallen“
};

const klemme = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Wirkanteil eines Rumpfbereichs: 1 bis zur Schwelle, darunter linear auf 0. */
const wirk = (zustand) => Math.min(1, zustand / ZENTRALE.wirkSchwelle);
const ALARM_CODE = { gruen: 1, gelb: 2, rot: 3 };
const MODUS_CODE = { sperrfeuer: 1, zielfeuer: 2 };
const MUN_CODE = { auto: 1, flak: 2, panzer: 3 };

/** Rumpf-Längsausdehnung aus den Kollisionskugeln (Schiffs-Lokal) bzw. ± laenge/2. */
function rumpfLaenge(kugeln, laenge) {
  if (kugeln?.length) {
    let a = Infinity, b = -Infinity;
    for (const k of kugeln) { a = Math.min(a, k.z - k.r); b = Math.max(b, k.z + k.r); }
    return { zMin: a, zMax: b };
  }
  const L = laenge ?? 255;
  return { zMin: -L / 2, zMax: L / 2 };
}

/**
 * R34 waffen = { anzahl, stumm } (optional, vom Gefecht): Turmzahl und Indizes stummer Türme — hand auf einen Turm, den es
 * nicht gibt (unbewaffnet, ≥ anzahl), der stumm ist oder dessen Batterie beschädigt ist, wird sofort abgewiesen (grund).
 * Ohne Angabe prüft nur das Schema (0..TURM_MAX−1).
 */
export function erstelleZentrale({ kugeln = null, laenge = null, bereiche = null, waffen: turmInfo = null } = {}) {
  const Z = ZENTRALE;
  const band = { ...Z.band, ...(bereiche ?? {}) };
  // R41 (E-R41-3): Schrot-Blase ab Rumpf — Standard je Schiff (Hochburg größer), sonst SCHROT_RADIUS.standard
  const schrotStd = turmInfo?.schrotStandard ?? SCHROT_RADIUS.standard;
  const { zMin, zMax } = rumpfLaenge(kugeln, laenge);
  const spanne = Math.max(1, zMax - zMin);

  // ---------- Zustand (feste Objekte) ----------
  const zustand = {
    takt: 0, alarm: Z.alarmStart,
    energie: { ...Z.energieStandard },
    // R31: zuweisung[turm] = zielId oder −1 (automatisch); zugewiesen = Anzahl ≠ −1 (fester Vorrat)
    waffen: { frei: true, modus: 'sperrfeuer', munition: 'panzer', zielVorgabe: null, zuweisung: new Int32Array(TURM_MAX).fill(-1), zugewiesen: 0,
      // R34 (E-R34-1/2): Handsteuerung (fest, Befehle werden hineinkopiert) und Flak-Reichweite
      hand: { turm: -1, rx: 0, ry: 0, rz: 0, feuer: false, zuender: ZUENDER_HAND.standard, still: 0 },
      reichweite: FLAK_REICHWEITE.standard,
      // R37: Gatling-Munition. WARUM nicht in munition: MUN_CODE (Prüfsumme) und die Hauptbatterie kennen kein 'normal'
      gatling: 'normal', // R43: Gatlings nur noch normale Munition
      // R38: Zielpriorität der Türme ('auto' | 'jaeger' | 'rakete', Nutzer: „Prioritäten setzen können, Jäger, Rakete“)
      prioritaet: 'auto',
      // R40 (E-R40-6, Nutzer: „die Gatlinguns auf Zielfeuer umstellen“): 'mit' = Gatlings folgen modus,
      // 'zielfeuer' | 'sperrfeuer' = eigener Modus nur für die Gatlings (Zerleger + Hauptbatterie folgen modus)
      gatlingModus: 'mit',
      // R41 (E-R41-3, Nutzer: „Schrotflinte … An/Aus-Schalter“, Blase per Regler): Standard je Schiff vom Gefecht
      schrot: true, schrotRadius: schrotStd,
      // R42 (Nutzer: „Blase komplett mit Flak-Explosionen füllen (Test-Ansicht) … ohne zusätzliche Türme“), Start AUS
      blase: { an: false, radius: FLAK_BLASE.radius.standard, dichte: FLAK_BLASE.dichte.standard, aufbau: FLAK_BLASE.aufbau.standard } }, // R46 aufbau
    navigator: { kursAktiv: false, peilung: 0, hoehe: 0, rolle: 0, fahrtAktiv: false, stufe: 0 },
    bereiche: BEREICHE.map((b) => ({ id: b.id, name: b.name, punkte: Z.bereichMax, max: Z.bereichMax, zustand: 1, rumpfSchaden: 0, treffer: 0, stufe: 0 })),
    trupps: Array.from({ length: TRUPPS }, (_, i) => ({ nr: i + 1, bereich: null, weg: 0, arbeit: 'frei' })),
    ansagen: { liste: Array.from({ length: Z.ansagePlaetze }, () => ({ nr: 0, takt: 0, station: '', text: '' })), anzahl: 0 },
    einschlaege: { liste: Array.from({ length: Z.einschlagPlaetze }, () => ({ nr: 0, takt: 0, lx: 0, ly: 0, lz: 0, schaden: 0, bereich: '' })), anzahl: 0 },
    abgewiesen: 0, angenommen: 0,
    route: erstelleRoute(), // R24: Wegpunkt-Route des Kapitäns (src/sim/route.js)
  };
  const bereichNach = Object.fromEntries(zustand.bereiche.map((b) => [b.id, b]));
  const steuer = { lenkt: false, faehrt: false, gieren: 0, nicken: 0, rollen: 0, hebel: 0, stopp: false, daempfer: false };
  const wirkung = { steuer: null, hebelMax: 1, nachbrennerFrei: true, drehFaktor: 1, feuerFrei: true, tuermeAus: [], turmGrund: [],
    reparatur: 0, sensorReichweite: Z.sensor };
  const schlange = new Array(Z.warteschlange).fill(null);
  let inSchlange = 0, stoppOffen = false;
  // R24: zuletzt gesehene Lage (Referenzen) für die Vorhersage · Vorhersager erst beim ersten Aufruf (eigene Schiffs-Sim)
  let letzteZ = null, letzteWerte = null, vorhersager = null;
  const routeVorgabe = { stufeHebel: 0, hebelMax: 1, drehFaktor: 1 };
  // Türme: Batterie-Zuordnung (aus lafette.oben), Treffer-Last je Turm (für „meistgetroffen fällt zuerst aus“)
  let turmQuelle = null, turmLast = [], batterie = { waffenOben: [], waffenUnten: [] };
  const sortierer = (a, b) => (turmLast[b] - turmLast[a]) || (a - b);
  const tmpL = { x: 0, y: 0, z: 0 }, tmpD = { x: 0, y: 0, z: 0 };
  const OBEN = { x: 0, y: 1, z: 0 };

  function ansage(station, text) {
    const A = zustand.ansagen, e = A.liste[A.anzahl % A.liste.length];
    A.anzahl++; e.nr = A.anzahl; e.takt = zustand.takt; e.station = station; e.text = text;
  }
  /** Die n neuesten Ansagen (neueste zuerst) in aus (Array wird überschrieben). */
  function ansagen(n, aus = []) {
    const A = zustand.ansagen, m = Math.min(n, A.anzahl, A.liste.length);
    aus.length = m;
    for (let i = 0; i < m; i++) aus[i] = A.liste[(A.anzahl - 1 - i) % A.liste.length];
    return aus;
  }

  function zuruecksetzen() {
    zustand.takt = 0; zustand.alarm = Z.alarmStart;
    Object.assign(zustand.energie, Z.energieStandard);
    Object.assign(zustand.waffen, { frei: true, modus: 'sperrfeuer', munition: 'panzer', zielVorgabe: null, zugewiesen: 0 });
    zustand.waffen.zuweisung.fill(-1);
    handAus(); zustand.waffen.reichweite = FLAK_REICHWEITE.standard; // R34
    zustand.waffen.gatling = 'normal'; // R37; R46: wie der Start (R43 'normal') — vorher 'flak' → Neustart ≠ frisch (tests/zentrale.mjs)
    zustand.waffen.prioritaet = 'auto'; // R38
    zustand.waffen.gatlingModus = 'mit'; // R40
    zustand.waffen.schrot = true; zustand.waffen.schrotRadius = schrotStd; // R41
    Object.assign(zustand.waffen.blase, { an: false, radius: FLAK_BLASE.radius.standard, dichte: FLAK_BLASE.dichte.standard, aufbau: FLAK_BLASE.aufbau.standard }); // R42, R46
    Object.assign(zustand.navigator, { kursAktiv: false, peilung: 0, hoehe: 0, rolle: 0, fahrtAktiv: false, stufe: 0 });
    for (const b of zustand.bereiche) { b.punkte = b.max; b.zustand = 1; b.rumpfSchaden = 0; b.treffer = 0; b.stufe = 0; }
    for (const t of zustand.trupps) { t.bereich = null; t.weg = 0; t.arbeit = 'frei'; }
    for (const e of zustand.ansagen.liste) { e.nr = 0; e.takt = 0; e.station = ''; e.text = ''; }
    for (const e of zustand.einschlaege.liste) { e.nr = 0; e.takt = 0; e.lx = 0; e.ly = 0; e.lz = 0; e.schaden = 0; e.bereich = ''; }
    zustand.einschlaege.anzahl = 0;
    zustand.ansagen.anzahl = 0; zustand.abgewiesen = 0; zustand.angenommen = 0;
    setzeRoute(zustand.route, null); zustand.route.folgt = false; letzteZ = null; letzteWerte = null;
    schlange.fill(null); inSchlange = 0; stoppOffen = false;
    turmQuelle = null; turmLast = []; batterie = { waffenOben: [], waffenUnten: [] };
    Object.assign(steuer, { lenkt: false, faehrt: false, gieren: 0, nicken: 0, rollen: 0, hebel: 0, stopp: false, daempfer: false });
    Object.assign(wirkung, { steuer: null, hebelMax: 1, nachbrennerFrei: true, drehFaktor: 1, feuerFrei: true, reparatur: 0, sensorReichweite: Z.sensor });
    wirkung.tuermeAus.length = 0; wirkung.turmGrund.length = 0;
  }

  // ---------- Befehle ----------
  /** R34: Hand-Zustand auf Grundwerte (Neustart, hand null). */
  function handAus() {
    Object.assign(zustand.waffen.hand, { turm: -1, rx: 0, ry: 0, rz: 0, feuer: false, zuender: ZUENDER_HAND.standard, still: 0 });
  }
  /** R34: Grund, warum Turm t nicht von Hand gerichtet werden kann (null = geht). */
  function handGrund(t) {
    const n = turmInfo?.anzahl ?? (turmQuelle ? turmQuelle.length : TURM_MAX);
    if (t >= n) return 'Turm ' + t + ' gibt es nicht (unbewaffnet)';
    if (turmInfo?.stumm?.includes(t)) return 'Turm ' + t + ' hat kein Schussfeld';
    // R41 (E-R41-4): Schrot zielt auf nichts — kein Handbetrieb (turmInfo.schrot = Indizes der Schrot-Türme)
    if (turmInfo?.schrot?.includes(t)) return 'Turm ' + t + ' ist Schrot-Nahverteidigung (automatisch)';
    if (wirkung.turmGrund[t] === 1) return 'Turm ' + t + ' beschädigt';
    return null;
  }

  function befehl(b) {
    const p = pruefeBefehl(b);
    if (!p.ok) { zustand.abgewiesen++; return p; }
    if (p.befehl.art === 'hand' && p.befehl.turm !== null) {
      const g = handGrund(p.befehl.turm);
      if (g) { zustand.abgewiesen++; return { ok: false, grund: g }; }
    }
    if (inSchlange >= schlange.length) { zustand.abgewiesen++; return { ok: false, grund: 'Warteschlange voll' }; }
    schlange[inSchlange++] = p.befehl;
    zustand.angenommen++;
    return { ok: true };
  }

  function setzeTrupp(nr, bereich) {
    const t = zustand.trupps[nr - 1];
    if (t.bereich === bereich) return;
    t.bereich = bereich;
    t.weg = bereich ? Z.alarm[zustand.alarm].weg : 0;
    t.arbeit = bereich ? 'unterwegs' : 'frei';
  }

  function schadenskontrolle() {
    // WARUM Rang aus Zustand UND Rumpfschaden: ein heiler Bereich mit offenem Rumpfschaden lohnt den Trupp auch
    const rang = zustand.bereiche.map((b, i) => ({ i, w: (1 - b.zustand) + b.rumpfSchaden / b.max }));
    rang.sort((a, b) => (b.w - a.w) || (a.i - b.i));
    const beschaedigt = rang.filter((r) => r.w > 0);
    for (let k = 0; k < TRUPPS; k++) {
      const r = beschaedigt.length ? beschaedigt[k % beschaedigt.length] : null;
      setzeTrupp(k + 1, r ? zustand.bereiche[r.i].id : null);
    }
  }

  function fuehreAus(b) {
    const N = zustand.navigator, W = zustand.waffen;
    const kenn = b.station;
    switch (b.station + '.' + b.art) {
      case 'navigator.kurs': {
        // peilung auf [0, 2π) bringen — WARUM: Anzeige und Prüfsumme sehen denselben Wert, egal wie er kam
        const tau = 2 * Math.PI;
        N.peilung = ((b.peilung % tau) + tau) % tau; N.hoehe = b.hoehe; N.rolle = b.rolle ?? 0; N.kursAktiv = true;
        zustand.route.folgt = false; // R24: der letzte Befehl gewinnt — ein Navigator-Kurs nimmt der Route das Ruder
        break;
      }
      case 'navigator.fahrt': N.stufe = b.stufe; N.fahrtAktiv = true; break;
      case 'navigator.kursAus': N.kursAktiv = false; N.fahrtAktiv = false; zustand.route.folgt = false; break;
      case 'navigator.route':
        zustand.route.folgt = b.folgen;
        if (b.folgen && zustand.route.anzahl > 0) { N.kursAktiv = false; if (!N.fahrtAktiv) { N.stufe = 2; N.fahrtAktiv = true; } }
        break;
      case 'kapitaen.route': {
        const R = zustand.route;
        setzeRoute(R, b.punkte);
        R.folgt = R.anzahl > 0;
        // WARUM Halbe auch bei Halt/Zurück: eine neue Route ist ein Marschbefehl des Kapitäns — mit Höchstfahrt 0 stünde das
        // Schiff still, und allein spielend fände man den Grund nicht. Der Navigator kann danach jede Stufe stellen.
        if (R.folgt) { N.kursAktiv = false; if (!N.fahrtAktiv || N.stufe <= 0) { N.stufe = 2; N.fahrtAktiv = true; } }
        // Spieltest R24 (Soll): Rückmeldung im Bordbuch — der Navigator bestätigt die Route des Kapitäns (Koop-Gefühl)
        ansage('navigator', R.anzahl ? 'Route übernommen: ' + R.anzahl + (R.anzahl === 1 ? ' Wegpunkt' : ' Wegpunkte') : 'Route gelöscht');
        break;
      }
      case 'navigator.stopp': N.stufe = 0; N.fahrtAktiv = true; stoppOffen = true; break;
      case 'waffen.feuer': W.frei = b.frei; break;
      case 'waffen.modus': W.modus = b.modus; break;
      case 'waffen.munition': W.munition = b.munition; break;
      case 'waffen.gatlingMunition': W.gatling = b.munition; break; // R37
      case 'waffen.prioritaet': W.prioritaet = b.wert; ansage('waffen', 'Priorität: ' + ({ auto: 'AUTOMATIK', jaeger: 'JÄGER', rakete: 'RAKETEN' })[b.wert]); break; // R38
      case 'waffen.gatlingModus': W.gatlingModus = b.wert; ansage('waffen', 'Gatlings: ' + ({ mit: 'WIE BETRIEBSART', zielfeuer: 'ZIELFEUER', sperrfeuer: 'SPERRFEUER' })[b.wert]); break; // R40
      case 'waffen.schrot': if (W.schrot !== b.an) ansage('waffen', b.an ? 'Schrot-Nahverteidigung AN' : 'Schrot-Nahverteidigung AUS'); W.schrot = b.an; break; // R41
      case 'waffen.schrotRadius': W.schrotRadius = b.m; break; // R41 — still (der Regler sendet beim Ziehen)
      case 'waffen.blase': { // R42 — Teilbefehl: nur gesendete Felder; Regler still, nur der Schalter sagt an
        const B = W.blase;
        if (b.an !== undefined && b.an !== B.an) { ansage('waffen', b.an ? 'Explosions-Blase AN (Test)' : 'Explosions-Blase AUS'); B.an = b.an; }
        if (b.radius !== undefined) B.radius = b.radius;
        if (b.dichte !== undefined) B.dichte = b.dichte;
        if (b.aufbau !== undefined) B.aufbau = b.aufbau; // R46 — Grenzen prüft stationsbefehle.js, flak.js klemmt
        break;
      }
      case 'waffen.zielVorgabe': W.zielVorgabe = b.zielId; break;
      case 'waffen.zuweisung': {
        for (const t of b.tuerme) W.zuweisung[t] = b.zielId ?? -1;
        let a = 0; for (let i = 0; i < W.zuweisung.length; i++) if (W.zuweisung[i] >= 0) a++;
        W.zugewiesen = a; break;
      }
      // R34 (E-R34-1): Handsteuerung — Ansage nur beim Wechsel, richten still (kommt bis 20× je Sekunde)
      case 'waffen.hand': {
        const H = W.hand, t = b.turm ?? -1;
        if (t === H.turm) break;
        ansage(kenn, t >= 0 ? 'Turm ' + t + ' auf Handsteuerung' : 'Turm ' + H.turm + ' zurück an die Automatik');
        // WARUM Richtung leer: der neue Turm hält seine Lage, bis der erste Richtbefehl kommt (hand.js)
        const z = H.zuender; handAus(); H.turm = t; if (t >= 0) H.zuender = z;
        break;
      }
      case 'waffen.richten': {
        const H = W.hand;
        if (H.turm < 0) break; // ohne Hand-Turm wirkungslos (kann vor einem hand-Befehl ankommen)
        const l = Math.hypot(b.rx, b.ry, b.rz);
        H.rx = b.rx / l; H.ry = b.ry / l; H.rz = b.rz / l; H.feuer = b.feuer; H.zuender = b.zuender; H.still = 0;
        break;
      }
      case 'waffen.reichweite':
        if (b.m !== W.reichweite) ansage(kenn, 'Flak-Reichweite ' + Math.round(b.m) + ' m');
        W.reichweite = b.m;
        break;
      case 'technik.trupp': setzeTrupp(b.nr, b.bereich); break;
      case 'technik.energie': zustand.energie.antrieb = b.antrieb; zustand.energie.waffen = b.waffen; zustand.energie.reparatur = b.reparatur; break;
      case 'kapitaen.alarm':
        if (zustand.alarm !== b.stufe) ansage(kenn, b.stufe === 'rot' ? 'ALARM ROT — Gefechtsstationen' : b.stufe === 'gelb' ? 'Alarm Gelb — Bereitschaft' : 'Alarm Grün — Waffen gesichert');
        zustand.alarm = b.stufe;
        break;
      case 'kapitaen.ansage': ansage(kenn, b.text.trim()); break;
      case 'kapitaen.anweisung': {
        ansage(kenn, ANWEISUNGEN[b.code]);
        const c = b.code;
        if (c === 'gefechtsstationen') { zustand.alarm = 'rot'; W.frei = true; }
        else if (c === 'feuerHalt') W.frei = false;
        else if (c === 'feuerFrei') W.frei = true;
        else if (c === 'schadenskontrolle') schadenskontrolle();
        else if (c === 'energieWaffen') Object.assign(zustand.energie, Z.energieWaffen);
        else if (c === 'energieAntrieb') Object.assign(zustand.energie, Z.energieAntrieb);
        else if (c === 'energieAusgleich') Object.assign(zustand.energie, Z.energieStandard);
        else if (c === 'kursHalten') { N.kursAktiv = false; N.fahrtAktiv = false; zustand.route.folgt = false; }
        else if (c === 'volleFahrt') { N.stufe = 3; N.fahrtAktiv = true; }
        break;
      }
    }
  }

  // ---------- Treffer → Bereich ----------
  // Wiederverwendetes Ergebnis — WARUM: keine neuen Objekte je Treffer
  const zuordnung = { bereich: '', turm: -1 };
  /** Schiffs-Lokalpunkt → Bereich (+ Turm-Index bei Turmnähe, sonst −1); schreibt in `zuordnung`. */
  function ordneZu(lx, ly, lz, tuerme) {
    // Turmnähe zuerst: Treffer an einer Lafette beschädigen die Batterie (oben/unten), nicht den Rumpfabschnitt
    let best = -1, bestD = Z.turmRadius * Z.turmRadius;
    for (let i = 0; i < (tuerme?.length ?? 0); i++) {
      const l = tuerme[i].lafette; if (!l) continue;
      const dx = lx - l.x, dy = ly - l.y, dz = lz - l.z, d = dx * dx + dy * dy + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    zuordnung.turm = best;
    if (best >= 0) { zuordnung.bereich = tuerme[best].lafette.oben === false ? 'waffenUnten' : 'waffenOben'; return zuordnung; }
    const u = (lz - zMin) / spanne;
    zuordnung.bereich = u > band.bug ? 'bug' : u > band.mitte ? 'mitte' : u > band.heck ? 'heck' : 'antrieb';
    return zuordnung;
  }

  let reihe = [];
  function turmTabelle(tuerme) {
    if (turmQuelle === tuerme && turmLast.length === tuerme.length) return;
    turmQuelle = tuerme;
    turmLast = new Array(tuerme.length).fill(0);
    batterie = { waffenOben: [], waffenUnten: [] };
    tuerme.forEach((t, i) => batterie[t.lafette?.oben === false ? 'waffenUnten' : 'waffenOben'].push(i));
    // Besetzungs-Reihenfolge (Befund Prüfer R23, Kann 3): Hauptbatterie zuerst besetzt, Gatlings zuletzt — WARUM: sonst
    // fiele in Gelb bei einer Werft-Form mit schwerem Turm hinten in der Liste die Hauptbatterie aus
    // R40: Zerleger nach der Hauptbatterie, vor den Gatlings (ohne Zerleger bitgleich: gleiche Reihenfolge)
    // R41: Schrot nach den Zerlegern, vor den Gatlings — WARUM: die letzte Nahverteidigung soll spät ausfallen (E-R41-7)
    const art = (t) => (t.typ === 'schwer' ? 0 : t.typ === 'zerleger' ? 1 : t.typ === 'schrot' ? 2 : 3);
    reihe = [0, 1, 2, 3].flatMap((a) => [...tuerme.keys()].filter((i) => art(tuerme[i]) === a));
  }

  // ---------- Autopilot ----------
  function achse(fehler, ist, M, B) {
    const e = Math.abs(fehler);
    const rate = Math.sign(fehler) * Math.min(M, Z.kp * e, Math.sqrt(2 * B * Z.brems * e));
    return klemme((rate + Z.kd * (rate - ist)) / M, -1, 1);
  }

  /** Fahrtstufe als Hebel für die Route (≥ 0: Zurück = Halt). Ohne Fahrtvorgabe bzw. für eine neue Route bei Halt/Zurück:
   *  Halbe — wie der Befehl kapitaen.route es setzen würde. */
  function routeHebel(neu) {
    const N = zustand.navigator;
    if (!N.fahrtAktiv || (neu && N.stufe <= 0)) return FAHRTSTUFEN[3].hebel;
    return Math.max(0, FAHRTSTUFEN[N.stufe + 1].hebel);
  }

  function routeSteuer(dt, z, werte) {
    const R = zustand.route;
    routeVorgabe.stufeHebel = routeHebel(false); routeVorgabe.hebelMax = wirkung.hebelMax; routeVorgabe.drehFaktor = wirkung.drehFaktor;
    const e = fuehre(R, z, werte ?? SCHIFF, routeVorgabe, steuer, dt);
    if (e & 1) ansage('navigator', 'Wegpunkt ' + (R.gemeldet + 1) + ' erreicht');
    if (e & 4) ansage('navigator', 'Ziel erreicht — halte Position');
    if (stoppOffen) { steuer.stopp = true; stoppOffen = false; }
    return steuer;
  }

  function autopilot(dt, z, werte) {
    const N = zustand.navigator;
    // R24: Route hat Vorrang, solange sie freigegeben ist — WARUM vorne: ohne Route bleibt der alte Weg bitgleich
    if (zustand.route.folgt && zustand.route.anzahl > 0 && z.rot) return routeSteuer(dt, z, werte);
    steuer.lenkt = N.kursAktiv; steuer.faehrt = N.fahrtAktiv; steuer.stopp = false; steuer.daempfer = false;
    steuer.gieren = steuer.nicken = steuer.rollen = steuer.hebel = 0;
    if (!N.kursAktiv && !N.fahrtAktiv) { stoppOffen = false; return null; }
    if (N.kursAktiv && z.rot) {
      const ch = Math.cos(N.hoehe);
      // Weltkurs → Richtung: peilung = atan2(−dx, dz) (Uhrzeigersinn auf dem Lageschirm, Festlegung stationsbefehle.js)
      tmpD.x = -Math.sin(N.peilung) * ch; tmpD.y = Math.sin(N.hoehe); tmpD.z = Math.cos(N.peilung) * ch;
      const d = zuSchiff(z, tmpD, tmpL);
      const u = zuSchiff(z, OBEN, tmpD);
      const fR = Math.atan2(u.x, u.y);                    // > 0: Schiff nach rechts gerollt → links zurückrollen
      // R27 (Flugsystem): mit Kurvenneigung Peilung und Drehraten im zurückgerollten (waagerechten) Rahmen rechnen und die
      // Rolle der Neigungshilfe in schiff.js überlassen — sonst nickt das Schiff in der Kurve (gemessen +3,9° an der Route)
      // R29: Soll-Rolle vom Drehregler (≠ 0) → der Autopilot regelt die Rolle selbst, keine Kurvenneigung
      const neigt = N.rolle === 0 && neigungsGewicht(z, werte) >= 0.999, /* nur volle Hilfe — im Übergang (steiler Bug) regelt der Autopilot selbst */ dr0 = z.dreh ?? NULL3;
      let dx = d.x, dy = d.y, rx = dr0.x, ry = dr0.y;
      if (neigt || N.rolle !== 0) { const lu = Math.hypot(u.x, u.y) || 1, c = u.y / lu, sn = -u.x / lu;
        dx = d.x * c + d.y * sn; dy = d.y * c - d.x * sn; rx = dr0.x * c + dr0.y * sn; ry = dr0.y * c - dr0.x * sn; }
      const fG = Math.atan2(dx, d.z);                     // > 0: Ziel links (+X) → gieren +
      const fN = Math.atan2(dy, Math.hypot(dx, d.z));     // > 0: Ziel oben → nicken + (Nase hoch)
      const M = werte?.drehMax ?? { nicken: 0.2, gieren: 0.18, rollen: 0.4 };
      const B = werte?.drehBeschl ?? { nicken: 0.18, gieren: 0.16, rollen: 0.6 };
      // Vorzeichen schiff.js: dreh.y > 0 = Nase links; nicken +1 → dreh.x negativ; dreh.z > 0 = Rolle rechts
      steuer.gieren = achse(fG, ry, M.gieren, B.gieren);
      steuer.nicken = achse(fN, -rx, M.nicken, B.nicken);
      steuer.rollen = neigt ? 0 : achse(-(fR - N.rolle), dr0.z, M.rollen, B.rollen);
    }
    if (N.fahrtAktiv) {
      const soll = Math.min(FAHRTSTUFEN[N.stufe + 1].hebel, wirkung.hebelMax);
      steuer.hebel = klemme((soll - (z.hebel ?? 0)) * Z.hebelK, -1, 1);
      if (stoppOffen) { steuer.stopp = true; stoppOffen = false; }
    }
    return steuer;
  }

  // ---------- Schritt ----------
  function schritt(dt, lage = {}) {
    zustand.takt++;
    // 1) Befehle der Warteschlange (Reihenfolge des Eingangs)
    for (let i = 0; i < inSchlange; i++) { fuehreAus(schlange[i]); schlange[i] = null; }
    inSchlange = 0;
    // R34 Totmann (E-R34-1): ohne richten verfällt feuer nach Z.totmann Schritten. WARUM: geht das Loslassen im Netz
    // verloren (oder verliert die Seite den Fokus), feuerte der Turm sonst endlos. still gedeckelt → Prüfsumme endlich.
    const H = zustand.waffen.hand;
    if (H.turm >= 0) { if (H.still < Z.totmann) H.still++; else H.feuer = false; }
    const z = lage.schiffZ, tuerme = lage.tuerme ?? [];
    if (z) { letzteZ = z; letzteWerte = lage.werte ?? null; }
    const A = Z.alarm[zustand.alarm];
    if (tuerme.length) turmTabelle(tuerme);

    // 2) Treffer → Bereiche (Schiffs-Lokallage des Einschlags im Moment des Treffers)
    if (z && lage.treffer?.length) {
      for (const t of lage.treffer) {
        tmpD.x = t.pos.x - z.pos.x; tmpD.y = t.pos.y - z.pos.y; tmpD.z = t.pos.z - z.pos.z;
        const l = zuSchiff(z, tmpD, tmpL);
        const r = ordneZu(l.x, l.y, l.z, tuerme);
        const b = bereichNach[r.bereich];
        b.punkte = Math.max(0, b.punkte - t.schaden * Z.trefferFaktor);
        b.rumpfSchaden += t.schaden; b.treffer++;
        if (r.turm >= 0) turmLast[r.turm] += t.schaden;
        // R28: Einschlag in den Ring (fester Platz, überschreibt den ältesten). WARUM nicht in pruefsumme(): reine
        // Anzeige-Daten — Bereiche/Punkte tragen den Gleichlauf schon, die Summe bleibt bitgleich zu R27
        const E = zustand.einschlaege, e = E.liste[E.anzahl % E.liste.length];
        E.anzahl++; e.nr = E.anzahl; e.takt = zustand.takt; e.lx = l.x; e.ly = l.y; e.lz = l.z; e.schaden = t.schaden; e.bereich = r.bereich;
      }
    }

    // 3) Energie (Reaktor mittschiffs skaliert alles)
    const E = zustand.energie, S = Z.energieStandard;
    const reaktor = Z.reaktorRest + (1 - Z.reaktorRest) * wirk(bereichNach.mitte.zustand);
    const vAntrieb = E.antrieb / S.antrieb * reaktor, vWaffen = E.waffen / S.waffen * reaktor, vRep = E.reparatur / S.reparatur * reaktor;

    // 4) Trupps: Weg, dann Reparatur von Bereich und Rumpfschaden dieses Bereichs
    let rumpfHp = 0;
    const lebt = !(z?.zerstoert);
    for (const t of zustand.trupps) {
      if (!t.bereich) { t.arbeit = 'frei'; continue; }
      if (t.weg > 0) {
        t.weg = Math.max(0, t.weg - dt);
        t.arbeit = 'unterwegs';
        if (t.weg === 0) ansage('technik', 'Trupp ' + t.nr + ' vor Ort: ' + bereichNach[t.bereich].name);
        continue;
      }
      const b = bereichNach[t.bereich], f = A.reparatur * vRep;
      if (!lebt || (b.punkte >= b.max && b.rumpfSchaden <= 0)) { t.arbeit = 'bereit'; continue; }
      t.arbeit = 'repariert';
      b.punkte = Math.min(b.max, b.punkte + Z.truppBereich * f * dt);
      const hp = Math.min(b.rumpfSchaden, Z.truppRumpf * f * dt);
      b.rumpfSchaden -= hp; rumpfHp += hp;
      if (b.punkte >= b.max && b.rumpfSchaden <= 1e-9) { b.rumpfSchaden = 0; ansage('technik', b.name + ' instand gesetzt'); }
    }
    wirkung.reparatur = dt > 0 ? rumpfHp / dt : 0;

    // 5) Zustände + Meldungen beim Über-/Unterschreiten der Schadensstufen
    for (const b of zustand.bereiche) {
      b.zustand = b.punkte / b.max;
      const st = b.zustand < Z.schadenStufen[1] ? 2 : b.zustand < Z.schadenStufen[0] ? 1 : 0;
      if (st > b.stufe) ansage('technik', st === 2 ? b.name + ' AUSGEFALLEN' : b.name + ' beschädigt (' + Math.round(b.zustand * 100) + ' %)');
      b.stufe = st;
    }

    // 6) Wirkungen
    const zA = bereichNach.antrieb.zustand;
    wirkung.hebelMax = klemme(Math.min(1, vAntrieb) * (Z.antriebRest + (1 - Z.antriebRest) * wirk(zA)), Z.hebelMin, 1);
    wirkung.nachbrennerFrei = vAntrieb >= Z.nachbrenner.versorgung && zA >= Z.nachbrenner.antrieb;
    wirkung.drehFaktor = Z.drehRest + (1 - Z.drehRest) * wirk(bereichNach.heck.zustand);
    wirkung.sensorReichweite = Z.sensor * (Z.sensorRest + (1 - Z.sensorRest) * wirk(bereichNach.bug.zustand));
    wirkung.feuerFrei = zustand.waffen.frei && A.waffenFrei;
    // Türme: erst Batterieschaden (meistgetroffene zuerst), dann Energie × Besatzung (von hinten in der Turmliste)
    const G = wirkung.turmGrund, aus = wirkung.tuermeAus;
    G.length = tuerme.length; G.fill(0); aus.length = 0;
    for (const seite of SEITEN) {
      const zb = bereichNach[seite].zustand, liste = batterie[seite];
      if (zb >= Z.batterieSchwelle || !liste.length) continue;
      const n = Math.ceil(liste.length * (Z.batterieSchwelle - zb) / Z.batterieSchwelle - 1e-9);
      liste.sort(sortierer);
      for (let k = 0; k < n && k < liste.length; k++) G[liste[k]] = 1;
    }
    let platz = Math.floor(Math.min(1, vWaffen) * A.besetzung * tuerme.length + 1e-9);
    // R34: der Hand-Turm wird zuerst besetzt (Alarm Gelb / wenig Energie) — WARUM: der Richtschütze sitzt dran
    const hT = H.turm >= 0 && H.turm < tuerme.length ? H.turm : -1;
    if (hT >= 0 && G[hT] === 0) { if (platz > 0) platz--; else G[hT] = 2; }
    for (const i of reihe) if (i !== hT && G[i] === 0) { if (platz > 0) platz--; else G[i] = 2; }
    for (let i = 0; i < tuerme.length; i++) if (G[i]) aus.push(i);

    // 7) Zielvorgabe verfällt, wenn das Ziel weg ist (abgeschossen / Platz neu belegt)
    if (zustand.waffen.zielVorgabe !== null && lage.ziele) {
      let da = false;
      for (const g of lage.ziele) if (g.aktiv && g.id === zustand.waffen.zielVorgabe) { da = true; break; }
      if (!da) { ansage('waffen', 'Ziel ' + zustand.waffen.zielVorgabe + ' erloschen — Vorgabe aufgehoben'); zustand.waffen.zielVorgabe = null; }
    }

    // 8) Autopilot (nach hebelMax — die Fahrtstufe respektiert den Antriebsschaden)
    wirkung.steuer = z ? autopilot(dt, z, lage.werte) : null;
    return wirkung;
  }

  /** Gleichlauf: alle Zahlen des Zustands, gewichtet (gleiche Befehlsfolge + gleiche Lage → gleiche Summe). */
  function pruefsumme() {
    const N = zustand.navigator, W = zustand.waffen, E = zustand.energie;
    let s = zustand.takt * 0.001 + ALARM_CODE[zustand.alarm] * 3 + E.antrieb * 1.1 + E.waffen * 1.3 + E.reparatur * 1.7;
    s += (W.frei ? 5 : 0) + MODUS_CODE[W.modus] * 7 + MUN_CODE[W.munition] * 11 + (W.zielVorgabe ?? 0) * 13;
    // R31 Zuweisung — WARUM nur bei zugewiesen > 0: ohne Zuweisung bitgleich zu R30
    if (W.zugewiesen > 0) for (let i = 0; i < W.zuweisung.length; i++) if (W.zuweisung[i] >= 0) s += (W.zuweisung[i] + 1) * (i + 1) * 0.11;
    // R34 — WARUM nur aktiv/abweichend: ohne Hand und mit Standard-Reichweite bitgleich zu R33
    const H = W.hand;
    if (H.turm >= 0) s += (H.turm + 1) * 0.23 + H.rx * 0.29 + H.ry * 0.31 + H.rz * 0.37 + (H.feuer ? 0.41 : 0) + H.zuender * 0.0043 + H.still * 0.047;
    if (W.reichweite !== FLAK_REICHWEITE.standard) s += (W.reichweite - FLAK_REICHWEITE.standard) * 0.0031;
    if (W.gatling === 'normal') s += 0.71; // R37 — bei 'flak' Glied 0 (bitgleich zu R36)
    if (W.prioritaet !== 'auto') s += W.prioritaet === 'jaeger' ? 0.83 : 0.89; // R38 — bei 'auto' Glied 0
    if (W.gatlingModus !== 'mit') s += W.gatlingModus === 'zielfeuer' ? 0.97 : 1.03; // R40 — bei 'mit' Glied 0
    if (!W.schrot) s += 1.07; // R41 — Glieder nur bei Abweichung vom Start (ohne Befehl bitgleich zu R40)
    if (W.schrotRadius !== schrotStd) s += W.schrotRadius * 0.0011;
    // R42 — Glieder nur bei Abweichung vom Start (ohne Befehl bitgleich zu R41)
    const BL = W.blase;
    if (BL.an) s += 1.13;
    if (BL.radius !== FLAK_BLASE.radius.standard) s += BL.radius * 0.0013;
    if (BL.dichte !== FLAK_BLASE.dichte.standard) s += BL.dichte * 0.017;
    if (BL.aufbau !== FLAK_BLASE.aufbau.standard) s += BL.aufbau * 0.019; // R46 — bei Standard Glied 0 (bitgleich zu R45)
    s += (N.kursAktiv ? 17 : 0) + N.peilung * 19 + N.hoehe * 23 + (N.fahrtAktiv ? 29 : 0) + N.stufe * 31 + N.rolle * 37;
    zustand.bereiche.forEach((b, i) => { s += b.punkte * (i + 1.5) + b.rumpfSchaden * (i + 2.5) + b.treffer * 0.37; });
    zustand.trupps.forEach((t, i) => { s += t.weg * (i + 3.1) + (t.bereich ? BEREICHE.findIndex((x) => x.id === t.bereich) + 1 : 0) * (i + 4.3); });
    s += zustand.ansagen.anzahl * 0.71 + wirkung.reparatur * 0.53 + wirkung.hebelMax * 41 + wirkung.tuermeAus.length * 43;
    // R24 Route — WARUM so gewichtet: ohne Route ist jeder Summand genau 0 (Summe bitgleich zu R23)
    const R = zustand.route;
    s += R.anzahl * 67 + R.ziel * 71 + (R.folgt ? 73 : 0) + PHASEN[R.phase] * 79 + (1 - R.drossel) * 83 + R.endPeilung * 89 + R.restWeg * 0.0097;
    for (let i = 0; i < R.anzahl; i++) { const p = R.punkte[i]; s += (p.x * 0.013 + p.y * 0.017 + p.z * 0.019 + (p.ausrichtung ?? -1) * 0.97) * (i + 1); }
    if (wirkung.steuer) s += wirkung.steuer.gieren * 47 + wirkung.steuer.nicken * 53 + wirkung.steuer.rollen * 59 + wirkung.steuer.hebel * 61;
    return s;
  }

  /**
   * R24 Bahn-Vorhersage für den Lagetisch (src/sim/route.js): ab der zuletzt in schritt() gesehenen Schiffslage, mit der
   * heutigen Fahrtstufe, hebelMax und drehFaktor. punkte = Vorschlag (Geist beim Setzen, Format wie kapitaen.route)
   * statt der aktuellen Route. Schreibt nur aus (erstelleVorhersage()), ändert keinen Sim-Zustand, keine Ansagen.
   */
  function vorhersage(aus, punkte = null) {
    vorhersager ??= erstelleVorhersager();
    return vorhersager(aus, { route: zustand.route, punkte, z: letzteZ, werte: letzteWerte, stufeHebel: routeHebel(punkte !== null),
      hebelMax: wirkung.hebelMax, drehFaktor: wirkung.drehFaktor });
  }

  return { zustand, wirkung, befehl, schritt, zuruecksetzen, pruefsumme, ansagen, ordneZu, vorhersage, rumpf: { zMin, zMax } };
}
