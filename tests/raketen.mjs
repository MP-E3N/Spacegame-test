// ZWECK: Prüfungen ohne Browser für Runde 38 (Nutzerliste: PDC + Blase entfernen, Sperrfeuer ohne Gegner, Flak gegen Raketen,
//        Zielpriorität Jäger/Rakete), `node tests/raketen.mjs` (ersetzt tests/nahabwehr.mjs):
//   1) Nahabwehr ist weg: gefecht.nahabwehr null, Befehl 'nahabwehr' abgewiesen.
//   2) Sperrfeuer ohne Gegner: nach dem Leeren kein einziger Schuss (R37: 8660 Schuss in 38 s); Sperrfeuer mit Gegner feuert.
//      Gegner weit außerhalb der Reichweite → kein Raumfeuer.
//   3) Raketen als Flak-Ziel: Salven aus mehreren Richtungen werden teils abgeschossen (nie 0 %, nie 100 %), jeder Abschuss
//      schreibt eine Explosion in den Ring, Statistik stimmt (gestartet = abgefangen + Rumpf + verfehlt).
//   4) Priorität: Befehl prioritaet (Schema), Zentrale-Zustand; im Zielfeuer mit Jägern UND Raketen zielen bei 'rakete'
//      mehr Türme auf Raketen als bei 'jaeger'.
//   5) Gatling NORMAL (aus nahabwehr.mjs übernommen): Befehl angenommen, falscher Wert abgewiesen.
//   6) Gleichlauf: zwei gleiche Läufe mit Salve + Priorität → gleiche Prüfsumme; Neustart = frisch.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER. Dauer ≤ 60 s.
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { pruefeBefehl } from '../src/netz/stationsbefehle.js';
import { RAKETE } from '../src/sim/waffen/raketen.js';
import { registriereSchiff, SCHIFFSDATEN } from '../src/sim/schiffe/index.js';
import { WERTE } from '../src/sim/werte.js';
import { performance } from 'node:perf_hooks';

const START = performance.now(), DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel: String(ziel), wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const STILL = { hebel: 0 };
function leer(fb = {}, typ = null) {
  const g = typ ? erstelleGefecht({ typ }) : erstelleGefecht();
  g.befehl({ art: 'wellen', an: false }); g.schritt(DT, STILL, fb); g.befehl({ art: 'leeren' }); g.schritt(DT, STILL, fb);
  return g;
}
const lauf = (g, s, fb = {}) => { for (let t = 0; t < s * 60; t++) g.schritt(DT, STILL, fb); };

// 1) Nahabwehr entfernt
{
  const g = erstelleGefecht();
  const r = g.befehl({ art: 'nahabwehr', an: true });
  zeile('1 nahabwehr null | Befehl nahabwehr', 'null | abgewiesen', `${g.nahabwehr} | ${r.ok ? 'angenommen' : 'abgewiesen'}`, g.nahabwehr === null && r.ok === false);
}

// 2) Sperrfeuer ohne Gegner
{
  const g = erstelleGefecht();
  lauf(g, 20);
  const mit = g.zaehler.schuesse;
  g.befehl({ art: 'wellen', an: false }); g.befehl({ art: 'leeren' });
  lauf(g, 2);
  const s0 = g.zaehler.schuesse; lauf(g, 15);
  zeile('2 Sperrfeuer: Schüsse in 20 s Gefecht | 15 s nach dem Leeren', '> 0 | 0', `${mit} | ${g.zaehler.schuesse - s0}`, mit > 0 && g.zaehler.schuesse - s0 === 0);
  const w = leer();
  w.befehl({ art: 'spawn', typ: 'boot', anzahl: 2, abstand: 5800, peilung: 0 });
  lauf(w, 3);
  const nah = w.angreifer.ziele.filter((z) => z.aktiv).map((z) => Math.hypot(z.pos.x - w.schiff.z.pos.x, z.pos.y - w.schiff.z.pos.y, z.pos.z - w.schiff.z.pos.z));
  zeile('2 Gegner in ~5,7 km (Reichweite 2,5 km): Schüsse in 3 s', '0', `${w.zaehler.schuesse} (Abstand ${nah.map((d) => Math.round(d)).join('/')} m)`, w.zaehler.schuesse === 0);
}

// 3) Raketen als Flak-Ziel
// R41 (Prüfer): Quote auf dem Bollwerk OHNE die 4 Schrot-Türme — WARUM: die Schrot-Blase fängt zusätzlich ab (gemessen
// 97 % mit Schrot), dann sagt „nie 100 %“ nichts mehr über die zielende Flak. Ohne Schrot ist der Lauf bitgleich zu R40
// (tests/gefecht.mjs). Mit Schrot eigene Zeile: Quote ≥ ohne Schrot (Schrot nimmt nichts weg).
registriereSchiff('bollwerk_ohne_schrot', { ...SCHIFFSDATEN.bollwerk, tuerme: SCHIFFSDATEN.bollwerk.tuerme.filter((t) => t.typ !== 'schrot') }, WERTE.bollwerk);
{
  let alle = 0, ab = 0, abMit = 0, explOk = true, statOk = true;
  const richtungen = [[8, 0, 0], [8, 0.8, 300], [8, Math.PI / 2, 0], [8, 2.3, -400], [16, 0.4, 0], [24, 1.2, 800]];
  for (const [n, peil, h] of richtungen) {
    const g = leer({}, 'bollwerk_ohne_schrot'), gm = leer();
    g.befehl({ art: 'salve', anzahl: n, abstand: 3500, peilung: peil, hoehe: h });
    gm.befehl({ art: 'salve', anzahl: n, abstand: 3500, peilung: peil, hoehe: h });
    lauf(g, 22); lauf(gm, 22); abMit += gm.raketen.statistik.abgefangen;
    const st = g.raketen.statistik; alle += n; ab += st.abgefangen;
    if (g.raketen.explosionen.anzahl !== st.abgefangen) explOk = false;
    if (st.gestartet !== n || st.abgefangen + st.durch + st.verfehlt !== n) statOk = false;
  }
  const q = ab / alle;
  zeile('3 Raketen abgeschossen ohne Schrot (6 Salven, 72 Raketen)', '15–95 %', Math.round(q * 100) + ' %', q >= 0.15 && q <= 0.95);
  zeile('3 R41 mit Schrot: abgeschossen ≥ ohne Schrot', `≥ ${ab}`, `${abMit} (${Math.round(abMit / alle * 100)} %)`, abMit >= ab);
  zeile('3 Explosion je Abschuss | Statistik vollständig', 'ja | ja', `${explOk ? 'ja' : 'NEIN'} | ${statOk ? 'ja' : 'NEIN'}`, explOk && statOk);
  zeile('3 Raketen-Härte', RAKETE.hp + ' hp', RAKETE.hp, RAKETE.hp > 0);
}

// 4) Priorität
{
  const ok = pruefeBefehl({ station: 'waffen', art: 'prioritaet', wert: 'rakete' }), nein = pruefeBefehl({ station: 'waffen', art: 'prioritaet', wert: 'torpedo' });
  zeile('4 Schema prioritaet rakete | torpedo', 'ok | abgewiesen', `${ok.ok ? 'ok' : 'abgewiesen'} | ${nein.ok ? 'ok' : 'abgewiesen'}`, ok.ok && !nein.ok);
  // R40 (Prüfer): Bollwerk OHNE die 4 Zerleger — WARUM: mit ihnen fallen die 6 Boote in ~3 s (Prioritaet JÄGER) bzw. alle
  // Raketen (RAKETE), danach zielen alle Türme auf die übrige Art und der Anteil sagt nichts mehr über die Priorität
  // (gemessen 51 % | 50 %). Ohne Zerleger ist der Lauf bitgleich zu R39 (tests/gefecht.mjs). Zerleger + Priorität: offen.
  // R41: auch ohne Schrot (Schrot fängt Raketen/Boote ab) — so bleibt der Lauf bitgleich zu R39
  registriereSchiff('bollwerk_ohne_zerleger', { ...SCHIFFSDATEN.bollwerk, tuerme: SCHIFFSDATEN.bollwerk.tuerme.filter((t) => t.typ !== 'zerleger' && t.typ !== 'schrot') }, WERTE.bollwerk);
  const zaehle = (prio) => {
    const g = leer({}, 'bollwerk_ohne_zerleger');
    g.zentrale.befehl({ station: 'waffen', art: 'prioritaet', wert: prio });
    g.zentrale.befehl({ station: 'waffen', art: 'modus', modus: 'zielfeuer' });
    g.befehl({ art: 'spawn', typ: 'boot', anzahl: 6, abstand: 1600, peilung: 0.3 });
    lauf(g, 1);
    // WARUM dieselbe Peilung wie die Jäger: sonst liegen Jäger und Raketen auf verschiedenen Schiffsseiten und die Türme
    // können ohnehin nur eine Art erreichen (Messung R38: 37 % ↔ 35 %)
    g.befehl({ art: 'salve', anzahl: 8, abstand: 3000, peilung: 0.3 });
    let rak = 0, jaeg = 0;
    for (let t = 0; t < 5 * 60; t++) {
      g.schritt(DT, STILL, {});
      for (const b of g.ki.befehle) if (b.zielId !== null) { if (b.zielId >= RAKETE.ID0) rak++; else jaeg++; }
    }
    return { rak, jaeg, zustand: g.zentrale.zustand.waffen.prioritaet };
  };
  const R = zaehle('rakete'), J = zaehle('jaeger');
  const anteil = (x) => x.rak / Math.max(1, x.rak + x.jaeg);
  zeile('4 Zielfeuer: Anteil Turm-Takte auf Raketen bei RAKETE | JÄGER', 'RAKETE > JÄGER + 20 Pkt', `${Math.round(anteil(R) * 100)} % | ${Math.round(anteil(J) * 100)} % (Zustand ${R.zustand}/${J.zustand})`,
    anteil(R) > anteil(J) + 0.2 && R.zustand === 'rakete' && J.zustand === 'jaeger');
}

// 5) Gatling NORMAL (aus nahabwehr.mjs)
{
  const a = pruefeBefehl({ station: 'waffen', art: 'gatlingMunition', munition: 'normal' }), b = pruefeBefehl({ station: 'waffen', art: 'gatlingMunition', munition: 'blei' });
  zeile('5 gatlingMunition normal | blei', 'ok | abgewiesen', `${a.ok ? 'ok' : 'abgewiesen'} | ${b.ok ? 'ok' : 'abgewiesen'}`, a.ok && !b.ok);
}

// 6) Gleichlauf + Neustart
{
  const mach = () => {
    const g = erstelleGefecht();
    g.zentrale.befehl({ station: 'waffen', art: 'prioritaet', wert: 'rakete' });
    lauf(g, 3); g.befehl({ art: 'salve', anzahl: 12, abstand: 3000, peilung: 1 }); lauf(g, 12);
    return g;
  };
  const a = mach(), b = mach();
  zeile('6 Gleichlauf zweier Läufe (Prüfsumme)', 'gleich', a.pruefsumme() === b.pruefsumme() ? 'gleich' : `${a.pruefsumme()} ≠ ${b.pruefsumme()}`, a.pruefsumme() === b.pruefsumme());
  const frisch = erstelleGefecht(); lauf(frisch, 2);
  a.zuruecksetzen(); lauf(a, 2);
  zeile('6 Neustart = frische Instanz (Prüfsumme nach 2 s)', 'gleich', a.pruefsumme() === frisch.pruefsumme() ? 'gleich' : `${a.pruefsumme()} ≠ ${frisch.pruefsumme()}`, a.pruefsumme() === frisch.pruefsumme());
}

const dauer = (performance.now() - START) / 1000;
zeile('Dauer der ganzen Datei', '≤ 60 s', dauer.toFixed(1) + ' s', dauer <= 60);
console.table(zeilen);
if (harte) { console.log(harte + ' FEHLER'); process.exit(1); }
console.log('raketen.mjs: alles ok');
