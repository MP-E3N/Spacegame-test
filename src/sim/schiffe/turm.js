// ZWECK: Maße und Datensatz eines Geschützturms — eine Quelle für Grafik (bauteile.js turm()) und Waffen-Simulation.
// LIEFERT: TURM (Proportionen je Größe s = 1) · turmDaten(id, roh, teile) → Turm-Datensatz (Entscheidung 2, Runde 5)
//          · TURM_ZERLEGER + muendungenFuer(typ, s) (R40, Einzelrohr-Turm 'zerleger') · TURM_SCHROT (R41, Turm 'schrot')
// REGEL (Entscheidung 1): Winkel im TURM-Rahmen (nach der Montage; unten = rotation.z = π). gier 0 = Rohr nach Turm-+Z,
//        gier > 0 = zu Turm-+X; nick > 0 = Rohr vom Rumpf weg. Grenzen gier [mitte, halbweite], nick [min, max] (rad).
//        Turm-Koordinaten: Ursprung im Fußpunkt (x, y, z) auf dem Rumpf, Kranzachse x = 0, z = 0, +Y vom Rumpf weg.
//        zapfen {y, z} = Drehpunkt der Wiege (Turm-Koord., inkl. Sockel); muendungen in Wiege-Koord. bei nick 0.
import { fusspunkt } from './rumpf.js';

export const TURM = {
  fussR: 2.7,                 // Radius der Standfläche (Lagerring unten)
  ringR: 2.4, ringH: 1.2,     // Lagerring (fest)
  zapfenY: 2.1, zapfenZ: 2.4, // Wiegen-Drehpunkt über dem Drehkranz
  rohrX: 0.8, rohrR: 0.28, rohrL: 7, rohrZ: 3.2, // rohrZ = Rohrmitte in Wiege-Koord.
  mantelR: 0.45, mantelL: 1.2, mantelZ: 0.5,     // Rohrmantel an der Wiege
};

// R40 (Nutzer: „neue Flak … Autogeschütz, Geschoss zerlegt sich vor dem Ziel in ~6 Explosionen“): Zerleger-Turm mit
// EINEM schweren Rohr auf der Mittelachse (x = 0). Rohr 1,2 × so lang wie das Flak-Rohr, dicker, Mitte weiter vorn.
// WARUM hier (Grundlage PL vor dem parallelen Bauen): Grafik (turm()), Sim (Mündung) und Labor-Lafetten lesen dieselbe Zahl.
export const TURM_ZERLEGER = { rohrR: 0.42, rohrL: 8.4, rohrZ: 3.9 };

// R41 (Nutzer: „Nahverteidigung per Sperrfeuer, Schrotflinte … viele kleine Geschosse sprühen heraus“): „Schrotkasten“ —
// flacher Turm mit 9 kurzen Rohren im 3×3-Raster (raster, teilung = Rohrabstand), Mitte der Rohre bei rohrZ. EINE Sim-
// Mündung in der Bündelmitte; den Kegel der Ladung streut die Waffe (flak.js WAFFEN_TYP.schrot). Vorschlag Schiffbauer R41.
export const TURM_SCHROT = { raster: 3, teilung: 0.34, rohrR: 0.13, rohrL: 3.6, rohrZ: 1.9 };

/** Mündungen je Turmtyp in Wiege-Koordinaten (nick 0), Größe s. Zerleger/Schrot: 1 Mündung (Länge 1), sonst Zwilling ±rohrX. */
export function muendungenFuer(typ, s) {
  if (typ === 'zerleger') return [{ x: 0, y: 0, z: (TURM_ZERLEGER.rohrZ + TURM_ZERLEGER.rohrL / 2) * s }];
  if (typ === 'schrot') return [{ x: 0, y: 0, z: (TURM_SCHROT.rohrZ + TURM_SCHROT.rohrL / 2) * s }];
  const mz = (TURM.rohrZ + TURM.rohrL / 2) * s;
  return [{ x: TURM.rohrX * s, y: 0, z: mz }, { x: -TURM.rohrX * s, y: 0, z: mz }];
}

/** roh = { x, z, oben, typ, s, sockel?, gier, nick } → vollständiger Datensatz, y aus dem Rumpf (fusspunkt). */
export function turmDaten(id, roh, teile) {
  const s = roh.s, sockel = roh.sockel ?? 0;
  const f = fusspunkt(teile, roh.x, roh.z, TURM.fussR * s, roh.oben);
  if (!f) throw new Error(`Turm ${id}: kein Rumpf unter (${roh.x}, ${roh.z})`);
  return {
    id, x: roh.x, y: f.y, z: roh.z, oben: roh.oben, typ: roh.typ, s, sockel,
    schuerze: f.schuerze, // Grafik: so weit reicht der Sockel in den Rumpf (Spalt auf der tiefen Seite einer Schräge)
    zapfen: { y: sockel + TURM.zapfenY * s, z: TURM.zapfenZ * s },
    muendungen: muendungenFuer(roh.typ, s), // R40: Zerleger 1 Mündung, sonst bitgleich (gleiche Rechnung)
    gier: roh.gier, nick: roh.nick,
  };
}
