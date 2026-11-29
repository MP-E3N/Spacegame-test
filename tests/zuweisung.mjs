// ZWECK: Prüfungen ohne Browser für die Turm-Zuweisung des Waffen-Postens (Runde 31, Nutzer: „der Waffentechniker soll
//        Geschütze auswählen und Ziele auf seinem Radar anklicken“), `node tests/zuweisung.mjs`:
//   1) Eingabeprüfung: tuerme (Liste ganzer Zahlen 0..255, 1..64), zielId (> 0 | null); falsche Befehle abgewiesen.
//   2) Zugewiesene Türme richten sich auf genau das Ziel (befehle[i].zielId), andere Türme bleiben automatisch.
//   3) Ziel weg (leeren) → Türme wieder automatisch; zielId null → automatisch.
//   4) Ohne Zuweisung: Lauf bitgleich zum Lauf, in dem nur abgewiesene Zuweisungen kamen (Gleichlauf).
//   5) Zwei Läufe mit demselben Drehbuch (mit Zuweisung) gleich.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { performance } from 'node:perf_hooks';

const START = performance.now(), DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const FB = { feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const STILL = { hebel: 0 };
const schritte = (g, n, jeTakt = null) => { for (let k = 0; k < n; k++) { g.schritt(DT, STILL, FB); jeTakt?.(g, k); } };
const zuw = (g, tuerme, zielId) => g.zentrale.befehl({ station: 'waffen', art: 'zuweisung', tuerme, zielId });

// ---------- 1) Eingabeprüfung ----------
{
  const g = erstelleGefecht();
  const falsch = [
    { tuerme: [], zielId: 3 }, { tuerme: [-1], zielId: 3 }, { tuerme: [256], zielId: 3 }, { tuerme: [1.5], zielId: 3 },
    { tuerme: 'alle', zielId: 3 }, { tuerme: [0], zielId: 0 }, { tuerme: [0], zielId: 'x' }, { tuerme: Array(65).fill(0), zielId: 3 },
  ];
  const abgewiesen = falsch.filter((b) => zuw(g, b.tuerme, b.zielId).ok === false).length;
  zeile('1 falsche Zuweisungen abgewiesen', falsch.length, abgewiesen, abgewiesen === falsch.length);
  zeile('1 gültige Zuweisung angenommen', 'ok', zuw(g, [0, 1], 5).ok ? 'ok' : 'abgewiesen', zuw(g, [0, 1], 5).ok === true);
  const quelle = [2, 3]; zuw(g, quelle, 7); quelle[0] = 99; schritte(g, 1);
  zeile('1 Befehl kopiert (Absender-Array ändert nichts)', 'zuweisung[2] = 7, [99] = −1',
    g.zentrale.zustand.waffen.zuweisung[2] + ' / ' + g.zentrale.zustand.waffen.zuweisung[99],
    g.zentrale.zustand.waffen.zuweisung[2] === 7 && g.zentrale.zustand.waffen.zuweisung[99] === -1);
}

// ---------- 2) + 3) Wirkung ----------
{
  const g = erstelleGefecht();
  g.befehl({ art: 'wellen', an: false }); schritte(g, 2);
  g.befehl({ art: 'leeren' }); schritte(g, 2);
  g.befehl({ art: 'spawn', typ: 'boot', anzahl: 3, abstand: 1400, peilung: 0, hoehe: 0 }); schritte(g, 2);
  const ziele = g.angreifer.ziele.filter((z) => z.aktiv);
  zeile('2 Ziele für den Test', '3', ziele.length, ziele.length === 3);
  const ziel = ziele[2];
  const n = g.flak.tuerme.length, wahl = [0, 1, 2].filter((i) => i < n);
  zuw(g, wahl, ziel.id);
  let treffer = 0, gesamt = 0, andereAufZiel = 0, andereGesamt = 0, feuer = 0;
  schritte(g, 120, (gg, k) => {
    if (k < 10) return; // Befehl wirkt ab dem nächsten Schritt; KI braucht einen Takt
    const B = gg.ki.befehle;
    for (const i of wahl) { gesamt++; if (B[i].zielId === ziel.id) treffer++; if (B[i].feuer) feuer++; }
    for (let i = 0; i < n; i++) if (!wahl.includes(i)) { andereGesamt++; if (B[i].zielId === ziel.id) andereAufZiel++; }
  });
  zeile('2 zugewiesene Türme zielen auf das Ziel', '100 %', (100 * treffer / Math.max(1, gesamt)).toFixed(0) + ' % (' + treffer + '/' + gesamt + ')', treffer === gesamt && gesamt > 0);
  zeile('2 zugewiesene Türme feuern (Info)', '> 0', feuer, feuer > 0, false);
  zeile('2 andere Türme nicht alle auf dem Ziel (automatisch)', '< 100 %', (100 * andereAufZiel / Math.max(1, andereGesamt)).toFixed(0) + ' %', andereAufZiel < andereGesamt);
  zeile('2 Zentrale zählt zugewiesen', String(wahl.length), g.zentrale.zustand.waffen.zugewiesen, g.zentrale.zustand.waffen.zugewiesen === wahl.length);
  // 3a) zielId null → automatisch
  zuw(g, [wahl[0]], null); schritte(g, 2);
  zeile('3 zielId null → Turm automatisch', 'zuweisung −1, zugewiesen ' + (wahl.length - 1),
    g.zentrale.zustand.waffen.zuweisung[wahl[0]] + ', ' + g.zentrale.zustand.waffen.zugewiesen,
    g.zentrale.zustand.waffen.zuweisung[wahl[0]] === -1 && g.zentrale.zustand.waffen.zugewiesen === wahl.length - 1);
  // 3b) Ziel weg → keine Befehle mehr auf eine tote Kennung, Türme kommen in die automatische Wahl zurück
  g.befehl({ art: 'leeren' }); schritte(g, 3);
  const B = g.ki.befehle; let tot = 0; for (const i of wahl) if (B[i].zielId === ziel.id) tot++;
  zeile('3 Ziel weg → Türme nicht mehr auf der alten Kennung', '0', tot, tot === 0);
}

// ---------- 4) + 5) Gleichlauf ----------
function lauf(mitZuweisung, nurFalsche = false) {
  const g = erstelleGefecht();
  let h = 0;
  for (let k = 0; k < 900; k++) {
    if (k === 200) {
      const z = g.angreifer.ziele.find((x) => x.aktiv);
      if (mitZuweisung && z) zuw(g, [0, 1], z.id);
      if (nurFalsche) { zuw(g, [], 3); zuw(g, [300], 3); }
    }
    g.schritt(DT, { hebel: k < 120 ? 1 : 0 }, FB);
    if (k % 30 === 29) h = (h * 31 + g.pruefsumme()) % 1e12;
  }
  return h.toFixed(3) + ':' + g.zaehler.schuesse + ':' + g.zaehler.abschuesse;
}
{
  const ohne = lauf(false), falsch = lauf(false, true), mit1 = lauf(true), mit2 = lauf(true);
  zeile('4 abgewiesene Zuweisungen ändern nichts', 'gleich', ohne === falsch ? 'gleich' : ohne + ' ≠ ' + falsch, ohne === falsch);
  zeile('5 zwei Läufe mit Zuweisung gleich', 'gleich', mit1 === mit2 ? 'gleich' : mit1 + ' ≠ ' + mit2, mit1 === mit2);
  zeile('5 Zuweisung wirkt (Lauf anders als ohne)', 'anders', mit1 !== ohne ? 'anders' : 'gleich', mit1 !== ohne);
}

const dauer = (performance.now() - START) / 1000;
zeile('Dauer der ganzen Datei', '≤ 30 s', dauer.toFixed(1) + ' s', dauer <= 30);
console.table(zeilen);
if (harte) { console.log(harte + ' FEHLER'); process.exit(1); }
console.log('zuweisung.mjs: alles ok');
