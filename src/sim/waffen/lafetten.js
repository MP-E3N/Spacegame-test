// ZWECK: Lafetten-Tabelle (Turm-Montage) des Flak-Labors — EINZIGE Quelle für Waffen-Sim, Turm-KI und Grafik.
// LIEFERT: LAFETTEN (6 Zwillings-Flaktürme, Felder wie turmDaten() in src/sim/schiffe/turm.js) · BATTERIE_MITTE · schiffsLafetten(daten) ·
//          STANDARD_SEKTOR · turmGier/turmNick-Konvention siehe turm.js · LABOR_LAFETTEN + LABOR_ARTEN (R40, alle Typen)
// REGEL: Prüfstand ohne Schiff: flache Plattform, Oberkante y = 0, Türme oben montiert, keine Drehung der Montage →
//        Turm-Rahmen = Welt-Rahmen (verschoben). gier 0 = Rohr nach Welt +Z, gier > 0 zu +X; nick > 0 = nach oben.
// BESITZ: Waffentechniker (von der Projektleitung als abgestimmter Startstand angelegt, Runde 6).
import { TURM, muendungenFuer } from '../schiffe/turm.js';

const S = 1;          // Turmgröße (Rohr 7 m)
const SOCKEL = 1.4;   // Säule unter dem Lagerring → Rohre ragen über die Plattform-Aufbauten
const mz = (TURM.rohrZ + TURM.rohrL / 2) * S;

function lafette(id, x, z) {
  return {
    id, x, y: 0, z, oben: true, typ: 'flak', s: S, sockel: SOCKEL, schuerze: 0,
    zapfen: { y: SOCKEL + TURM.zapfenY * S, z: TURM.zapfenZ * S },
    muendungen: [{ x: TURM.rohrX * S, y: 0, z: mz }, { x: -TURM.rohrX * S, y: 0, z: mz }],
    // WARUM volle Drehung: auf dem Prüfstand gibt es keinen eigenen Rumpf, der im Weg steht.
    gier: [0, Math.PI],
    nick: [-0.05, 1.45],
  };
}

/** 2 Reihen × 3 Türme, Abstand 14 m (Vorschlag Waffentechniker, Frühwarnung R6). */
export const LAFETTEN = [
  lafette(0, -14, 7), lafette(1, 0, 7), lafette(2, 14, 7),
  lafette(3, -14, -7), lafette(4, 0, -7), lafette(5, 14, -7),
];

/**
 * R40 (Nutzer: „die neue Flak im Labor testen, andere Flak-Typen dort abstellen können“): Labor-Batterie mit ALLEN
 * Typen. `art` unterscheidet Zwilling und Gatling (beide typ 'flak'): 'zwilling' | 'gatling' | 'schwer' | 'zerleger'.
 * `gatling: true` = Gatling-Verhalten ohne Schiff (Spin, Kadenz, Sorten 2/3). Ids 0–5 = die alten Zwillinge (gleiche
 * Plätze wie LAFETTEN), dann 3. Reihe z −21 (Gatling / Hauptbatterie / Gatling), Zerleger an den Flanken x ±30.
 * WARUM eigene Tabelle: LAFETTEN bleibt für alte Tests und Anker bitgleich; nur die Labor-Seite nimmt LABOR_LAFETTEN.
 */
function laborLafette(id, art, x, z, s, sockel = SOCKEL) {
  const typ = art === 'schwer' ? 'schwer' : art === 'zerleger' ? 'zerleger' : 'flak';
  return {
    id, art, x, y: 0, z, oben: true, typ, s, sockel, schuerze: 0, ...(art === 'gatling' ? { gatling: true } : {}),
    zapfen: { y: sockel + TURM.zapfenY * s, z: TURM.zapfenZ * s },
    muendungen: muendungenFuer(typ, s),
    gier: [0, Math.PI],
    nick: art === 'schwer' ? [-0.05, 0.8] : [-0.05, 1.45],
  };
}
export const LABOR_LAFETTEN = [
  ...LAFETTEN.map((l) => ({ ...l, art: 'zwilling' })),
  laborLafette(6, 'gatling', -14, -21, 1), laborLafette(7, 'schwer', 0, -21, 1.3), laborLafette(8, 'gatling', 14, -21, 1),
  laborLafette(9, 'zerleger', -30, 0, 1.1), laborLafette(10, 'zerleger', 30, 0, 1.1),
];
/** Labor-Typschalter (S4): Schlüssel von befehl.typen = Werte von lafette.art. */
export const LABOR_ARTEN = ['zwilling', 'gatling', 'schwer', 'zerleger'];
/**
 * R40: Pool-Größen für LABOR_LAFETTEN → erstelleFlak({ vorrat: LABOR_VORRAT }). WARUM größer als der Prüfstand (256/96):
 * 2 Labor-Gatlings (36 Schuss/s) + Zerleger-Teile passen dort nicht hinein — verworfene Granaten und überschriebene
 * Splitterwolken wären stiller Schadensverlust. Spitzen gemessen in tests/zerleger.mjs (6), Ziel ≤ 75 % belegt.
 */
export const LABOR_VORRAT = Object.freeze({ geschosse: 1024, splitter: 512 });

/** Bezugspunkt für Schirmabstand und Abstandsband der Drohnen (Welt, m). */
export const BATTERIE_MITTE = { x: 0, y: 4, z: 0 };

/** Sperrfeuer-Sektor, zeigt in die Anflugrichtung der Drohnen (+Z, vor dem Gasriesen). Winkel in rad. */
export const STANDARD_SEKTOR = { gierMitte: 0, gierHalb: 0.52, nickMin: 0.17, nickMax: 0.79 };

/**
 * Türme am Schiff (R14, Entscheidung 3; R23 E2): aus einem Schiffsdatensatz (SCHIFFSDATEN.bollwerk) die Lafetten — seit
 * R23 ALLE Türme (typ 'flak' = Zwillings-Gatling, typ 'schwer' = Hauptbatterie) in Schiffs-Turm-Reihenfolge
 * (= flak.tuerme = Befehle der KI, `id` = Schiffs-Turm-id für die Grafik) — und die Hindernisse (ALLE Türme) für die
 * Nachbar-Sperre. Schiffs-Lokalkoordinaten, Turm-Rahmen nach turm.js (unten = gespiegelt). lafette.typ bleibt.
 * WARUM alle (Nutzer R23: „bitte mach die Türme alle funktionsfähig“): bis R22 filterte diese Stelle die schweren Türme
 * heraus — sie drehten nie und schossen nie.
 * Gebrauch: const { lafetten, hindernisse } = schiffsLafetten(BOLLWERK);
 *           erstelleFlak({ lafetten, schiff: { hindernisse, rumpf: (l) => rumpfSperre(l, BOLLWERK.teile) } })
 */
export function schiffsLafetten(daten) {
  const hindernisse = daten.tuerme;
  return { lafetten: hindernisse.slice(), hindernisse };
}
