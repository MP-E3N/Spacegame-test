// ZWECK: Befehls-Schema der vier Posten der Gefechtszentrale (R23, E5) — die Koop-Grundlage: jeder Posten schickt nur
//        reine, serialisierbare Daten { station, art, ... }; später gehen genau diese Objekte (JSON) über das Netz zum
//        Host, der sie prüft und in die Simulation (src/sim/zentrale.js) gibt.
// LIEFERT: STATIONEN (Namen + Anzeige) · BEFEHLE (Schema je Station und Art) · FAHRTSTUFEN · ALARMSTUFEN · BEREICHE ·
//          ZUENDER_HAND · FLAK_REICHWEITE (R34, weitergereicht aus src/sim/waffen/flak.js) ·
//          ANWEISUNGEN · ENERGIE_SUMME · HOEHE_MAX · ANSAGE_MAX · ROUTE_MAX · KOORD_MAX · VORHER_MAX ·
//          pruefeBefehl(b) → { ok, befehl (bereinigte Kopie) | grund }
// FESTLEGUNGEN (Winkel, alles rad):
//   navigator kurs { peilung, hoehe } = WELTKURS. peilung: 0 = Welt +Z (Startrichtung des Schiffs), im Uhrzeigersinn auf
//            dem Lageschirm (Draufsicht, oben = +Z, rechts = −X): π/2 = Welt −X. Formel: peilung = atan2(−dx, dz).
//            hoehe = Steigwinkel gegen die Welt-XZ-Ebene (+ = nach oben, Welt +Y), |hoehe| ≤ HOEHE_MAX.
//            WARUM Welt und nicht Schiffsrahmen: ein Kurs muss stehen bleiben, während das Schiff dreht (sonst „jagt“ der
//            Autopilot seinem eigenen Bug hinterher) — und zwei Spieler sehen denselben Kurs, egal wann sie ihn lesen.
//   navigator fahrt { stufe } (ganze Zahl −1..3, FAHRTSTUFEN) · kursAus {} (Kurs, Route-Folgen und Fahrtvorgabe aus) · stopp {}
//             route { folgen: bool } (R24) — true = Kapitäns-Route fliegen, false = Ruder von Hand (Fahrtvorgabe bleibt).
//             kurs bleibt im Schema (Tests/Kompatibilität); die Oberfläche sendet ihn ab R24 nicht mehr.
//   waffen    feuer { frei: bool } · modus { modus: 'sperrfeuer'|'zielfeuer' } · munition { munition: 'auto'|'flak'|'panzer' }
//             gatlingMunition { munition: 'flak'|'normal' } (R37) — Gatling-Munition: Flak (Zeitzünder, Streukugel) oder
//               Vollgeschoss (Treffer nur bei Kontakt; die Gatlings zielen dann im Zielfeuer). Wechsel 0,5 s ohne Feuer.
//             prioritaet { wert: 'auto'|'jaeger'|'rakete' } (R38) — welche Ziele die Turm-KI bevorzugt (Auto: Raketen leicht vor)
//             gatlingModus { wert: 'mit'|'zielfeuer'|'sperrfeuer' } (R40) — eigener Modus der Gatling-Türme ('mit' = wie modus)
//             zielVorgabe { zielId: ganze Zahl > 0 | null }
//             zuweisung { tuerme: [Turm-Index 0..TURM_MAX−1] (1..ZUWEISUNG_MAX), zielId: ganze Zahl > 0 | null } (R31, Nutzer:
//               „der Waffentechniker soll Geschütze auswählen und Ziele auf seinem Radar anklicken“) — diese Türme richten
//               sich auf das Ziel (null = zurück an die automatische Zielwahl). Ziel weg/zerstört → Turm wieder automatisch.
//             hand { turm: Turm-Index 0..TURM_MAX−1 | null } (R34, E-R34-1, Nutzer: „ein Geschütz auswählen und manuell
//               feuern“) — dieser Turm folgt dem Richtschützen (null = zurück an die Automatik; höchstens EIN Hand-Turm).
//             richten { rx, ry, rz, feuer: bool, zuender: m } (R34) — Richtung in WELT (stabilisiert: dreht das Schiff,
//               bleibt das Fadenkreuz stehen), endlich, 0,5 ≤ |v| ≤ 2 (die Sim normiert); zuender = Zünd-Entfernung in m
//               (ZUENDER_HAND). Keine Ansage. Totmann: feuer verfällt nach ZENTRALE.totmann Schritten ohne richten.
//               Die Seite sendet Drücken/Loslassen sofort, beim Halten ≥ 2 Hz, sonst ≤ 20 Hz nur bei Änderung.
//             reichweite { m } (R34, E-R34-2) — Flak-Reichweite in m, FLAK_REICHWEITE.min..max (flak.js).
//             schrot { an: bool } (R41) — Schrot-Türme (Nahverteidigung, füllen die Blase um das Schiff) an/aus.
//             schrotRadius { m } (R41) — Radius der Blase ab der Rumpfoberfläche, SCHROT_RADIUS.min..max (flak.js).
//             blase { an?: bool, radius?: m, dichte?, aufbau?: s } (R42, Test-Ansicht) — Blase ohne Türme mit Flak-Explosionen
//               füllen; radius/dichte/aufbau in FLAK_BLASE.*.min..max (flak.js; aufbau R46 = Auf-/Abbauzeit je Korridor).
//               Teilbefehl lässt die übrigen Felder stehen.
//   technik   trupp { nr: 1..3, bereich: BEREICHE-id | null } · energie { antrieb, waffen, reparatur } (ganze Zahlen ≥ 0,
//             Summe genau ENERGIE_SUMME — WARUM fest: Energie ist knapp, mehr für A heißt weniger für B)
//   kapitaen  alarm { stufe: 'gruen'|'gelb'|'rot' } · ansage { text (1..ANSAGE_MAX Zeichen, ohne Steuerzeichen) }
//             anweisung { code: ANWEISUNGEN-Schlüssel } (Schnellbefehl an die Posten, Kapitän hat Befehlsgewalt)
//             route { punkte } (R24, Lagetisch): 0..ROUTE_MAX Objekte GENAU { x, y, z, ausrichtung } — Welt-Meter, endlich,
//             |·| ≤ KOORD_MAX; ausrichtung = null (keine Endausrichtung) oder Weltpeilung in rad wie peilung oben (|·| ≤ 100,
//             die Zentrale bringt sie auf [0, 2π)). ERSETZT die ganze Route; [] = Route löschen. WARUM ganz statt Anhängen:
//             idempotent fürs Netz (doppelt gesendet = gleiches Ergebnis, keine Reihenfolge-Fehler). Die Prüfung KOPIERT
//             jeden Punkt (frische Objekte mit nur den vier Feldern).
//   Optional in jedem Befehl: takt (ganze Zahl ≥ 0, Schrittnummer für das Netz — heute nur mitgeführt), von (Spieler-
//   Kennung, Zeichenkette ≤ 24) — WARUM schon jetzt erlaubt: der Host soll Befehle später ohne Schemawechsel annehmen.
// REGEL: kein DOM, kein Zufall; Prüfung weist alles ab, was nicht exakt passt (unbekannte Felder, falsche Typen, NaN).
//        Die bereinigte Kopie enthält NUR die bekannten Felder — WARUM Kopie: der Absender darf sein Objekt danach
//        weiterverwenden, und ein Netz-Befehl trägt keine fremden Felder in die Simulation.

// R34: eine Quelle für die Reichweiten-Grenzen (flak.js importiert nichts aus src/netz — kein Kreis)
import { FLAK_REICHWEITE, SCHROT_RADIUS, FLAK_BLASE } from '../sim/waffen/flak.js';

export const STATIONEN = {
  navigator: 'Navigator',
  waffen: 'Waffen & Sensorik',
  technik: 'Crew & Mechanik',
  kapitaen: 'Kapitän',
};

/** Fahrtstufen: Hebel-Sollwert (vor hebelMax). WARUM ganze Stufen: eindeutig per Zuruf/Netz, keine Zitterwerte. */
export const FAHRTSTUFEN = [
  { stufe: -1, name: 'Zurück', hebel: -0.25 },
  { stufe: 0, name: 'Halt', hebel: 0 },
  { stufe: 1, name: 'Langsam', hebel: 0.33 },
  { stufe: 2, name: 'Halbe', hebel: 0.66 },
  { stufe: 3, name: 'Volle', hebel: 1 },
];

export const ALARMSTUFEN = ['gruen', 'gelb', 'rot'];

/** Schadensbereiche (Reihenfolge = Anzeige im Schiffsschema, Bug zuerst). */
export const BEREICHE = [
  { id: 'bug', name: 'Bug / Sensorik' },
  { id: 'mitte', name: 'Mittschiffs / Reaktor' },
  { id: 'heck', name: 'Heck / Steuerung' },
  { id: 'antrieb', name: 'Antrieb' },
  { id: 'waffenOben', name: 'Batterie oben' },
  { id: 'waffenUnten', name: 'Batterie unten' },
];
const BEREICH_IDS = new Set(BEREICHE.map((b) => b.id));

/** Schnellbefehle des Kapitäns (Code → Text im Protokoll; die Wirkung steht in zentrale.js). */
export const ANWEISUNGEN = {
  gefechtsstationen: 'Alle Mann auf Gefechtsstation',
  feuerHalt: 'Feuer einstellen',
  feuerFrei: 'Feuer frei',
  schadenskontrolle: 'Schadenskontrolle: Trupps an die schwersten Schäden',
  energieWaffen: 'Energie auf die Waffen',
  energieAntrieb: 'Energie auf den Antrieb',
  energieAusgleich: 'Energie ausgleichen',
  kursHalten: 'Navigator: Ruder frei, Autopilot aus',
  volleFahrt: 'Navigator: Volle Fahrt voraus',
};

export const ENERGIE_SUMME = 100;
export const ROLLE_MAX = Math.PI / 2; // rad — R29 Drehregler „Roll“ am Navigator (+ = rechts/Steuerbord tiefer)
export const HOEHE_MAX = 1.05;  // rad ≈ 60° — WARUM: steiler wird die Rollrichtung (Welt-oben) unbestimmt
export const ANSAGE_MAX = 80;   // Zeichen — passt in eine Zeile des Protokolls
export const TRUPPS = 3;
export const ROUTE_MAX = 8;      // Wegpunkte je Route — WARUM 8: reicht für jedes Manöver am Tisch, feste Vorräte in der Sim
export const KOORD_MAX = 60000;  // m je Achse — weit über jedem Gefechtsfeld, hält die Zahlen endlich und klein
export const TURM_MAX = 256;      // R31: Turm-Indizes je Schiff (wie flak.js — Türme über 255 sind unbewaffnet)
export const ZUWEISUNG_MAX = 64; // R31: Türme je Zuweisungs-Befehl
export const VORHER_MAX = 240;   // Abtastpunkte der Bahn-Vorhersage (je 0,5 s → 120 s), src/sim/route.js
/** R34 Zünd-Entfernung der Handsteuerung (m). WARUM min 60: = FLAK.zuenderMinStrecke (kein Zünden vor dem Rohr);
 *  WARUM max 7000: über der größten Reichweite (6000 m) — die Waffe begrenzt den Zünder ohnehin auf ihre Grenze. */
export const ZUENDER_HAND = Object.freeze({ min: 60, standard: 1000, max: 7000 });
export { FLAK_REICHWEITE };

const ganz = (x) => Number.isInteger(x);
const richtAchse = (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 2;
const zahl = (x) => typeof x === 'number' && Number.isFinite(x);
const STEUERZEICHEN = /[\u0000-\u001f\u007f]/;
const koord = (x) => zahl(x) && Math.abs(x) <= KOORD_MAX;
const PUNKT_FELDER = ['x', 'y', 'z', 'ausrichtung'];
/** Ein Wegpunkt: Objekt mit GENAU den vier Feldern (keine fremden, keine fehlenden). */
const wegpunkt = (p) => !!p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).length === PUNKT_FELDER.length
  && PUNKT_FELDER.every((k) => Object.hasOwn(p, k)) && koord(p.x) && koord(p.y) && koord(p.z)
  && (p.ausrichtung === null || (zahl(p.ausrichtung) && Math.abs(p.ausrichtung) <= 100));
/** Prüfer mit Kopie — WARUM .kopie: pruefeBefehl übernähme sonst das Array des Absenders in die Simulation. */
const punkteFeld = Object.assign((ps) => {
  if (!Array.isArray(ps) || ps.length > ROUTE_MAX) return false;
  for (let i = 0; i < ps.length; i++) if (!Object.hasOwn(ps, i) || !wegpunkt(ps[i])) return false; // Lücken zählen als falsch
  return true;
}, { kopie: (ps) => ps.map((p) => ({ x: p.x, y: p.y, z: p.z, ausrichtung: p.ausrichtung })) });

/** R31: Turm-Liste für waffen.zuweisung (mit Kopie, wie punkteFeld). */
const turmListe = Object.assign((ts) => Array.isArray(ts) && ts.length >= 1 && ts.length <= ZUWEISUNG_MAX
  && ts.every((t, i) => Object.hasOwn(ts, i) && ganz(t) && t >= 0 && t < TURM_MAX), { kopie: (ts) => ts.slice() });

/**
 * Schema: je Station → Art → { felder: { name: prüfer(wert) → bool }, pflicht?: true (Standard) }.
 * Ein Prüfer bekommt den Wert und den ganzen Befehl (für Summenprüfungen).
 */
export const BEFEHLE = {
  navigator: {
    kurs: { peilung: zahl, hoehe: (h) => zahl(h) && Math.abs(h) <= HOEHE_MAX, rolle: Object.assign((r) => zahl(r) && Math.abs(r) <= ROLLE_MAX, { optional: true }) }, // R29: rolle optional
    fahrt: { stufe: (s) => ganz(s) && s >= -1 && s <= 3 },
    kursAus: {},
    stopp: {},
    route: { folgen: (f) => typeof f === 'boolean' },
  },
  waffen: {
    feuer: { frei: (f) => typeof f === 'boolean' },
    modus: { modus: (m) => m === 'sperrfeuer' || m === 'zielfeuer' },
    munition: { munition: (m) => m === 'auto' || m === 'flak' || m === 'panzer' },
    gatlingMunition: { munition: (m) => m === 'normal' }, // R37, R43: Flak für Gatlings entfernt
    prioritaet: { wert: (w) => w === 'auto' || w === 'jaeger' || w === 'rakete' }, // R38: Zielpriorität der Türme
    gatlingModus: { wert: (w) => w === 'mit' || w === 'zielfeuer' || w === 'sperrfeuer' }, // R40: eigener Gatling-Modus
    zielVorgabe: { zielId: (z) => z === null || (ganz(z) && z > 0) },
    zuweisung: { tuerme: turmListe, zielId: (z) => z === null || (ganz(z) && z > 0) },
    hand: { turm: (t) => t === null || (ganz(t) && t >= 0 && t < TURM_MAX) },
    // R34: Länge 0,5..2 — WARUM nicht genau 1: Netz/Rundung; WARUM nicht beliebig: ein Nullvektor hat keine Richtung
    richten: {
      rx: richtAchse, ry: richtAchse,
      rz: (z, b) => richtAchse(z) && richtAchse(b.rx) && richtAchse(b.ry) && Math.hypot(b.rx, b.ry, z) >= 0.5 && Math.hypot(b.rx, b.ry, z) <= 2,
      feuer: (f) => typeof f === 'boolean',
      zuender: (z) => zahl(z) && z >= ZUENDER_HAND.min && z <= ZUENDER_HAND.max,
    },
    reichweite: { m: (m) => zahl(m) && m >= FLAK_REICHWEITE.min && m <= FLAK_REICHWEITE.max },
    schrot: { an: (a) => typeof a === 'boolean' }, // R41: Schrot-Nahverteidigung an/aus
    schrotRadius: { m: (m) => zahl(m) && m >= SCHROT_RADIUS.min && m <= SCHROT_RADIUS.max }, // R41: Blase ab Rumpf
    // R42 (Nutzer: „Blase komplett mit Flak-Explosionen füllen (Test-Ansicht)“): alle Felder optional (Regler senden einzeln)
    blase: {
      an: Object.assign((a) => typeof a === 'boolean', { optional: true }),
      radius: Object.assign((m) => zahl(m) && m >= FLAK_BLASE.radius.min && m <= FLAK_BLASE.radius.max, { optional: true }),
      dichte: Object.assign((d) => zahl(d) && d >= FLAK_BLASE.dichte.min && d <= FLAK_BLASE.dichte.max, { optional: true }),
      aufbau: Object.assign((s) => zahl(s) && s >= FLAK_BLASE.aufbau.min && s <= FLAK_BLASE.aufbau.max, { optional: true }), // R46
    },
  },
  technik: {
    trupp: { nr: (n) => ganz(n) && n >= 1 && n <= TRUPPS, bereich: (b) => b === null || BEREICH_IDS.has(b) },
    energie: {
      antrieb: (x) => ganz(x) && x >= 0,
      waffen: (x) => ganz(x) && x >= 0,
      reparatur: (x, b) => ganz(x) && x >= 0 && b.antrieb + b.waffen + x === ENERGIE_SUMME,
    },
  },
  kapitaen: {
    alarm: { stufe: (s) => ALARMSTUFEN.includes(s) },
    ansage: { text: (t) => typeof t === 'string' && t.trim().length > 0 && t.length <= ANSAGE_MAX && !STEUERZEICHEN.test(t) },
    anweisung: { code: (c) => typeof c === 'string' && Object.hasOwn(ANWEISUNGEN, c) },
    route: { punkte: punkteFeld },
  },
};

const RAHMEN = new Set(['station', 'art', 'takt', 'von']);

/**
 * Prüft einen Stationsbefehl. → { ok: true, befehl } (bereinigte Kopie) oder { ok: false, grund } (deutscher Kurztext).
 * WARUM so streng (auch unbekannte Felder): über das Netz kommt alles Mögliche; was hier durchgeht, rechnet der Host.
 */
export function pruefeBefehl(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { ok: false, grund: 'kein Befehlsobjekt' };
  const st = BEFEHLE[b.station];
  if (!st || !Object.hasOwn(BEFEHLE, b.station)) return { ok: false, grund: 'unbekannte Station „' + b.station + '“' };
  const schema = Object.hasOwn(st, b.art) ? st[b.art] : null;
  if (!schema) return { ok: false, grund: 'Station ' + b.station + ' kennt den Befehl „' + b.art + '“ nicht' };
  if (b.takt !== undefined && !(ganz(b.takt) && b.takt >= 0)) return { ok: false, grund: 'takt ungültig' };
  if (b.von !== undefined && !(typeof b.von === 'string' && b.von.length <= 24)) return { ok: false, grund: 'von ungültig' };
  for (const k of Object.keys(b)) if (!RAHMEN.has(k) && !Object.hasOwn(schema, k)) return { ok: false, grund: 'unbekanntes Feld „' + k + '“' };
  const aus = { station: b.station, art: b.art };
  for (const [feld, pruefer] of Object.entries(schema)) {
    if (!Object.hasOwn(b, feld)) { if (pruefer.optional) continue; return { ok: false, grund: 'Feld „' + feld + '“ fehlt' }; }
    if (!pruefer(b[feld], b)) return { ok: false, grund: 'Feld „' + feld + '“ ungültig: ' + JSON.stringify(b[feld]) };
    aus[feld] = pruefer.kopie ? pruefer.kopie(b[feld]) : b[feld];
  }
  if (b.takt !== undefined) aus.takt = b.takt;
  if (b.von !== undefined) aus.von = b.von;
  return { ok: true, befehl: aus };
}
