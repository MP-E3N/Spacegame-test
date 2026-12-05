// ZWECK: Prüfungen ohne Browser für Abwehrblase, NB-PDC, Test-Raketen und Gatling-Munition NORMAL, `node tests/nahabwehr.mjs`.
//        R36 gebaut, R37 umgestellt (Nutzer: „Innerhalb dieser Blase sind die PDC aktiv und schießen alles ab, was die Blase
//        betritt … das soll kein Schild sein“, „kein 100-%iger Schutz“; „Raketen sind kaum zu erkennen“; „Gatling-Munition
//        FLAK/NORMAL umschaltbar“):
//   1) Bitgleich: Blase aus / Radius 40 (= Standard) = ohne Befehl; Blase an ohne Ziele → nichts; Gatling FLAK = ohne Befehl;
//      Prüfsummen-Glieder 0 im Grundzustand; pruefsumme sieht Blase/Radius/Salve/NORMAL.
//   2) Befehle: Eingabeprüfung (salve, nahabwehr 20–250, waffen.gatlingMunition), Teil-Annahme bei vollem Vorrat.
//   3) Abfangquote Salve 4/8/16/24 × R 20/40/80/120 (40 Läufe mit eigenen Zufallsfolgen je Lauf): Salve 4 R ≥ 40 → 65–85 %,
//      R 20 ≥ 50 %, nie 100 %, größere Salve → kleinere Quote; Blase aus → 0 %. Totwinkel/Manöver als Info.
//   4) Ort: jedes Ereignis liegt im Wirkraum — Rumpfabstand 0 … R + 1 m (R 20/40/120/250), 'durch' am Rumpf.
//   5) Jäger-Wirkung bei R aus/20/40/120/250 (60 s Wellen): Treffer, Abschüsse, Rumpfverlust (Info + Richtung).
//   6) Raketentreffer = Angreifer-Weg; 'durch'-Ereignisse = statistik.durch; Wrack; „Feuer halt“ lässt die Blase an.
//   7) Gleichlauf, Neustart = frische Instanz, feste Vorräte. 8) Leistung < 0,1 ms je Schritt.
//   9) Grafik (three ohne Renderer): Netze/Draw-Calls, keine Hülle/kein Laser, Umriss nur sichtbar = 1 Netz mehr, Puff-/
//      Explosionsgröße 0,6 ×, Raketen-Rauch ohne Überschreiben bei Salve 24.
//  10) Form-Schiff (SL-01 Silberlanze).
//  11) Gatling NORMAL: Zentrale-Feld + Rücksetzen, Wechselzeit, Sorte 6 aus allen Gatlings (KI + Hand), Raster = voller
//      Durchlauf, Gleichlauf mit Umschalten in beide Richtungen, Rechenzeit 14 Gatlings Dauerfeuer, Wirkung (Info).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
import * as THREE from 'three';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { NAHABWEHR, abstandRumpf } from '../src/sim/waffen/nahabwehr.js';
import { RAKETE } from '../src/sim/waffen/raketen.js';
import { WAFFEN_TYP } from '../src/sim/waffen/flak.js';
import { zuSchiff, zuWelt } from '../src/sim/ki/schiffsrahmen.js';
import { erstelleNahabwehrGrafik } from '../src/grafik/waffen/nahabwehrgrafik.js';
import { erstelleRaketenGrafik } from '../src/grafik/waffen/raketengrafik.js';
import { BEISPIEL_SCHIFFE } from '../src/sim/form/beispiele.js';
import { formZuSchiff } from '../src/sim/form/bauteile.js';
import { performance } from 'node:perf_hooks';

const START = performance.now(), DT = 1 / 60;
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel: String(ziel), wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const FB = { feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const STILL = { hebel: 0 };
const pz = (x) => (100 * x).toFixed(1) + ' %';
const saat = (k) => ({ nahabwehr: 404 + k * 7919, raketen: 505 + k * 104729 });
const RS = NAHABWEHR.radius.standard;
const W = (g, b) => g.zentrale.befehl({ station: 'waffen', ...b });

/** Gefecht ohne Angreifer, Blase an (radius), optional eigene Zufallsfolgen. */
function leer({ radius = RS, an = true, k = null, form = null } = {}) {
  const g = erstelleGefecht({ ...(form ?? {}), ...(k !== null ? { startwerte: saat(k) } : {}) });
  g.befehl({ art: 'wellen', an: false }); g.befehl({ art: 'leeren' });
  if (an) g.befehl({ art: 'nahabwehr', an: true, radius });
  g.schritt(DT, STILL, FB);
  return g;
}
/** Läuft, bis alle Raketen entschieden sind (höchstens s Sekunden). */
function bisFertig(g, steuer = STILL, s = 40, jeSchritt = null) {
  const R = g.raketen;
  for (let t = 0; t < 60 * s; t++) {
    g.schritt(DT, steuer, FB); jeSchritt?.(g);
    if (t > 60 && R.anzahlAktiv === 0 && R.frei() === R.max) break;
  }
  return R.statistik;
}
function quote(anzahl, laeufe, { peil = null, hoehe = null, steuer = STILL, radius = RS, an = true } = {}) {
  const s = { gestartet: 0, abgefangen: 0, durch: 0, verfehlt: 0, voll: 0 };
  for (let k = 0; k < laeufe; k++) {
    const g = leer({ radius, an, k });
    g.befehl({ art: 'salve', anzahl, abstand: 3000, peilung: peil ?? k * 2 * Math.PI / laeufe + 0.1, hoehe: hoehe ?? [0, 800, -800, 300, -300][k % 5] });
    const r = bisFertig(g, steuer);
    s.gestartet += r.gestartet; s.abgefangen += r.abgefangen; s.durch += r.durch; s.verfehlt += r.verfehlt;
    if (r.abgefangen === anzahl) s.voll++;
  }
  s.q = s.abgefangen / Math.max(1, s.gestartet);
  return s;
}

// ---------- 1) Bitgleich ----------
{
  const lauf = (vor) => { const g = erstelleGefecht(); vor(g); const p = []; for (let t = 0; t < 1200; t++) { g.schritt(DT, STILL, FB); if (t % 60 === 59) p.push(g.pruefsumme()); } return { g, p: p.join(',') }; };
  const a = lauf(() => {}), b = lauf((g) => g.befehl({ art: 'nahabwehr', an: false })), c = lauf((g) => g.befehl({ art: 'nahabwehr', radius: RS }));
  const d = lauf((g) => W(g, { art: 'gatlingMunition', munition: 'flak' }));
  zeile(`Blase aus (an:false | radius ${RS} = Standard) | Gatling FLAK-Befehl = ohne Befehl (20 s Wellen, pruefsumme je 60 Takte)`, 'gleich | gleich | gleich',
    `${a.p === b.p ? 'gleich' : 'ANDERS'} | ${a.p === c.p ? 'gleich' : 'ANDERS'} | ${a.p === d.p ? 'gleich' : 'ANDERS'}`, a.p === b.p && a.p === c.p && a.p === d.p);
  const g0 = erstelleGefecht();
  zeile('pruefsumme-Glieder im Grundzustand (raketen | nahabwehr) · Standard-Radius · Gatling-Wahl', `0 | 0 · ${RS} · flak`,
    `${g0.raketen.pruefsumme()} | ${g0.nahabwehr.pruefsumme()} · ${g0.nahabwehr.radius} · ${g0.zentrale.zustand.waffen.gatling}/${g0.flak.gatlingWahl}`,
    g0.raketen.pruefsumme() === 0 && g0.nahabwehr.pruefsumme() === 0 && g0.nahabwehr.radius === 40 && g0.zentrale.zustand.waffen.gatling === 'flak' && g0.flak.gatlingWahl === 'flak');
  const l = leer();
  const gier0 = l.nahabwehr.lafetten.map((x) => x.gier).join();
  for (let t = 0; t < 600; t++) l.schritt(DT, STILL, FB);
  zeile('Blase an, keine Ziele (10 s): Stöße | Ereignisse | Lafetten bewegt', '0 | 0 | nein',
    `${l.nahabwehr.zaehler.stoesse} | ${l.nahabwehr.zaehler.ereignisse} | ${gier0 === l.nahabwehr.lafetten.map((x) => x.gier).join() ? 'nein' : 'JA'}`,
    l.nahabwehr.zaehler.stoesse === 0 && l.nahabwehr.zaehler.ereignisse === 0 && gier0 === l.nahabwehr.lafetten.map((x) => x.gier).join());
  const p = (f) => { const g = erstelleGefecht(); f(g); g.schritt(DT, STILL, FB); return g.pruefsumme(); };
  const p0 = p(() => {}), pa = p((g) => g.befehl({ art: 'nahabwehr', an: true })), pr = p((g) => g.befehl({ art: 'nahabwehr', radius: 200 })),
    ps = p((g) => g.befehl({ art: 'salve', anzahl: 2, abstand: 3000, peilung: 0 })), pn = p((g) => W(g, { art: 'gatlingMunition', munition: 'normal' }));
  zeile('pruefsumme sieht: Blase an | Radius 200 | wartende Salve | Gatling NORMAL', 'anders ×4', [pa, pr, ps, pn].map((x) => x !== p0 ? 'anders' : 'GLEICH').join(' | '),
    pa !== p0 && pr !== p0 && ps !== p0 && pn !== p0);
}

// ---------- 2) Befehle ----------
{
  const g = erstelleGefecht();
  const s = (x) => g.befehl({ art: 'salve', anzahl: 4, abstand: 3000, peilung: 0, ...x });
  const faelle = [
    ['anzahl 0', s({ anzahl: 0 })], ['anzahl 25', s({ anzahl: 25 })], ['anzahl 2,5', s({ anzahl: 2.5 })], ['abstand 999', s({ abstand: 999 })],
    ['abstand 6001', s({ abstand: 6001 })], ['peilung NaN', s({ peilung: NaN })], ['hoehe 7000', s({ hoehe: 7000 })],
    ['nahabwehr leer', g.befehl({ art: 'nahabwehr' })], ['an: 1', g.befehl({ art: 'nahabwehr', an: 1 })],
    ['radius 19', g.befehl({ art: 'nahabwehr', radius: 19 })], ['radius 251', g.befehl({ art: 'nahabwehr', radius: 251 })],
    ['radius NaN', g.befehl({ art: 'nahabwehr', radius: NaN })], ['art unbekannt', g.befehl({ art: 'torpedo' })],
    ['gatling „panzer“', W(g, { art: 'gatlingMunition', munition: 'panzer' })], ['gatling fehlt', W(g, { art: 'gatlingMunition' })],
    ['gatling „NORMAL“', W(g, { art: 'gatlingMunition', munition: 'NORMAL' })], ['gatling 1', W(g, { art: 'gatlingMunition', munition: 1 })],
    ['munition „normal“ (Hauptbatterie)', W(g, { art: 'munition', munition: 'normal' })],
  ];
  const durch = faelle.filter(([, r]) => r.ok !== false || !r.grund).map(([n]) => n);
  zeile(`Ungültige Befehle abgewiesen mit grund (${faelle.length} Fälle)`, '0 durchgelassen', durch.join(', ') || `0 · z. B. „${faelle[13][1].grund}“`,
    durch.length === 0 && g.befehleWartend === 0 && g.zentrale.zustand.waffen.gatling === 'flak' && g.zentrale.zustand.waffen.munition === 'auto');
  const grenz = [s({ anzahl: 1 }), s({ anzahl: 24, abstand: 6000, hoehe: -6000 }), s({ abstand: 1000, hoehe: undefined }),
    g.befehl({ art: 'nahabwehr', an: true }), g.befehl({ art: 'nahabwehr', radius: 20 }), g.befehl({ art: 'nahabwehr', an: false, radius: 250 }),
    W(g, { art: 'gatlingMunition', munition: 'normal' }), W(g, { art: 'gatlingMunition', munition: 'flak' })];
  zeile('Grenzwerte angenommen (anzahl 1/24, abstand 1000/6000, hoehe −6000/fehlt, radius 20/250, an, gatling normal/flak)', 'alle ok', grenz.map((r) => r.ok).join('/'), grenz.every((r) => r.ok));
  const h = erstelleGefecht(); const hs = (n) => h.befehl({ art: 'salve', anzahl: n, abstand: 3000, peilung: 0 });
  const r1 = hs(24), r2 = hs(24), r3 = hs(24), r4 = hs(1);
  h.schritt(DT, STILL, FB);
  const belegt = RAKETE.max - h.raketen.frei();
  zeile('Vorrat 64: 24 + 24 + 24 → dritte nur 16 + grund, dann abgewiesen | belegt nach Schritt', `16 „…“ · false | 64`,
    `${r3.anzahl} „${r3.grund}“ · ${r4.ok} | ${belegt}`, r1.ok && r2.ok && r3.ok && r3.anzahl === 16 && !!r3.grund && !r4.ok && belegt === 64);
  const w = erstelleGefecht(); w.befehl({ art: 'nahabwehr', an: true, radius: 200 }); w.befehl({ art: 'nahabwehr', an: false }); w.schritt(DT, STILL, FB);
  zeile('nahabwehr nur an:false lässt Radius stehen | nur radius lässt an stehen', 'aus 200', `${w.nahabwehr.an ? 'an' : 'aus'} ${w.nahabwehr.radius}`, !w.nahabwehr.an && w.nahabwehr.radius === 200);
}

// ---------- 3) Abfangquote: Salve × Radius ----------
const tabelle = [];
const RADIEN = [20, 40, 80, 120], SALVEN = [4, 8, 16, 24];
{
  for (const R of RADIEN) for (const n of SALVEN) tabelle.push({ R, n, ...quote(n, 40, { radius: R }) });
  const q = (R, n) => tabelle.find((t) => t.R === R && t.n === n);
  for (const R of RADIEN) {
    const t4 = q(R, 4), [lo, hi] = R >= 40 ? [0.65, 0.85] : [0.5, 1];
    zeile(`Abfangquote Salve 4, R ${R} (40 Läufe, Schiff ruhig): Quote · durch · verfehlt`, R >= 40 ? '65–85 %' : '≥ 50 %',
      `${pz(t4.q)} (${t4.abgefangen}/${t4.gestartet}) · ${t4.durch} · ${t4.verfehlt}`, t4.q >= lo && t4.q <= hi && t4.gestartet === 160);
    const r = SALVEN.map((n) => q(R, n).q);
    // WARUM ±5 % bei 16 → 24: beide Salven sättigen die Lafetten; der Unterschied liegt im Rauschen der 40 Läufe
    zeile(`R ${R}: größere Salve → kleinere Quote (4 > 8 > 16 ≥ 24 − 5 %)`, 'fallend', r.map(pz).join(' > '), r[0] > r[1] && r[1] > r[2] && r[3] <= r[2] + 0.05);
    zeile(`R ${R}: nie 100 % — Salve-4-Läufe ganz abgefangen | durchgekommen gesamt (alle Salven)`, '< 40 | ≥ 1',
      `${t4.voll} | ${SALVEN.reduce((a, n) => a + q(R, n).durch, 0)}`, t4.voll < 40 && SALVEN.reduce((a, n) => a + q(R, n).durch, 0) >= 1 && r.every((x) => x < 1));
  }
  const aus = quote(4, 5, { an: false });
  zeile('Blase aus → Abfangquote', '0 %', pz(aus.q), aus.abgefangen === 0);
  const heck = quote(4, 16, { peil: Math.PI, hoehe: 0 }), seite = quote(4, 16, { peil: Math.PI / 2, hoehe: 0 }),
    unten = quote(4, 16, { peil: 0.3, hoehe: -2500 }), bug = quote(4, 16, { peil: 0, hoehe: 0 });
  zeile(`Totwinkel (Info, Salve 4 × 16, R ${RS}): Bug | Breitseite | Heck | von unten`, 'Info', [bug, seite, heck, unten].map((s) => pz(s.q)).join(' | '), true, false);
  const man = quote(4, 20, { steuer: { hebel: 1, gieren: 0.4 } });
  zeile(`Schiff im Manöver (Info, Salve 4 × 20, R ${RS}, Hebel 1 + Gieren): Quote · verfehlt`, 'Info', `${pz(man.q)} · ${man.verfehlt}`, man.gestartet === 80, false);
}

// ---------- 4) Ort im Wirkraum ----------
{
  const w = { x: 0, y: 0, z: 0 };
  const text = [];
  let ok = true;
  for (const R of [20, 40, 120, 250]) {
    const g = leer({ radius: R, k: 3 });
    for (let k = 0; k < 3; k++) g.befehl({ art: 'spawn', typ: 'boot', anzahl: 4, abstand: 1200, peilung: k * 2.1, hoehe: 0 });
    g.befehl({ art: 'salve', anzahl: 12, abstand: 3000, peilung: 1.2, hoehe: 400 });
    let gel = 0, min = Infinity, max = -Infinity, dMin = Infinity, dMax = -Infinity, n = 0, nd = 0;
    const arten = {};
    bisFertig(g, { hebel: 0.6, gieren: 0.2 }, 40, (gg) => {
      const N = gg.nahabwehr, Z = N.zaehler.ereignisse, K = gg.daten.kugeln;
      for (; gel < Z; gel++) {
        const e = N.ereignisse[gel % N.ereignisse.length], sp = gg.schiff.z.pos;
        zuSchiff(gg.schiff.z, { x: e.ort.x - sp.x, y: e.ort.y - sp.y, z: e.ort.z - sp.z }, w);
        const d = abstandRumpf(K, w.x, w.y, w.z);
        arten[e.art] = (arten[e.art] ?? 0) + 1;
        if (e.art === 'durch') { dMin = Math.min(dMin, d); dMax = Math.max(dMax, d); nd++; } else { min = Math.min(min, d); max = Math.max(max, d); n++; }
      }
    });
    text.push(`R ${R}: ${n} im Raum ${min.toFixed(1)}…${max.toFixed(1)} m${nd ? `, ${nd} durch ${dMin.toFixed(2)}…${dMax.toFixed(2)} m` : ''} (${Object.entries(arten).map(([a, k]) => a + ' ' + k).join(', ')})`);
    // WARUM 'durch' eigens: der Rumpftreffer liegt auf der Rumpfkugel (Abstand ≈ 0, Strecke trifft die Kugel von außen)
    // Jäger drehen bei ~380 m (Schiffsmitte) ab — in R 20/40 kommen sie selten; ab R 120 muss es Jäger-Treffer geben
    if (!(n > 0 && min >= 0 && max <= R + NAHABWEHR.toleranz && (nd === 0 || (dMin >= -0.5 && dMax <= 0.5)) && (R < 120 || arten.jaeger > 0) && arten.abfang > 0)) ok = false;
  }
  zeile('Ereignis-Orte im Wirkraum (Schiff fährt + dreht, Raketen + Boote): Rumpfabstand 0 … R + 1 m, durch am Rumpf', '0 … R + 1', text.join(' · '), ok);
}

// ---------- 5) Jäger-Wirkung ----------
// WARUM zusätzlich 12 Boote auf 900 m: die Wellen-Boote drehen bei ~380 m (Schiffsmitte) ab und kommen kaum in den
// Wirkraum (R37: Abstand zum Rumpf statt zur Kapsel, gemessen 0 Treffer in 60 s auch bei R 250) — nahe Boote schneiden ihn.
{
  const FAHRT = { hebel: 0.6, gieren: 0.2 };
  const zeilenJ = [];
  const werte = {};
  for (const R of [0, 20, 40, 120, 250]) {
    const g = erstelleGefecht();
    if (R) g.befehl({ art: 'nahabwehr', an: true, radius: R });
    for (let k = 0; k < 3; k++) g.befehl({ art: 'spawn', typ: 'boot', anzahl: 4, abstand: 900, peilung: k * 2.1, hoehe: 0 });
    const hp0 = g.schiff.z.hp;
    for (let t = 0; t < 3600; t++) g.schritt(DT, FAHRT, FB);
    const N = g.nahabwehr.zaehler, verlust = (hp0 - g.schiff.z.hp) / g.welt.werte.hpMax * 100;
    werte[R] = { treffer: N.jaegerTreffer, ab: g.angreifer.statistik.abschuesse, verlust };
    zeilenJ.push(`${R ? 'R ' + R : 'aus'}: ${N.jaegerTreffer} Tr / ${N.stoesse} St, ${g.angreifer.statistik.abschuesse} Abschüsse, −${verlust.toFixed(1)} %/min`);
  }
  zeile('Jäger-Wirkung 60 s Wellen + 12 Boote auf 900 m, Schiff fährt + dreht (Info): NB-Treffer / Stöße, Abschüsse, Rumpfverlust', 'Info', zeilenJ.join(' · '), true, false);
  zeile('Jäger: R 250 trifft mehr als R 20; aus = 0 Treffer', 'ja', `${werte[250].treffer} > ${werte[20].treffer}, aus ${werte[0].treffer}`, werte[250].treffer > werte[20].treffer && werte[0].treffer === 0);
}

// ---------- 6) Raketentreffer, 'durch', Wrack ----------
{
  const g = leer({ an: false });
  const hp0 = g.schiff.z.hp, tr0 = g.zaehler.trefferAmSchiff;
  const bTreffer = () => g.zentrale.zustand.bereiche.reduce((s, b) => s + b.treffer, 0);
  g.befehl({ art: 'salve', anzahl: 6, abstand: 2000, peilung: 1.0, hoehe: 0 });
  const r = bisFertig(g);
  const dhp = hp0 - g.schiff.z.hp;
  zeile('Raketen-Treffer (Blase aus, 6): durch | Schaden = durch × 75 (Reparatur abgezogen) | zaehler.trefferAmSchiff | Zentrale-Bereiche | Blasen-Ereignisse',
    `6 | ≈ 450 | 6 | 6 | 0`, `${r.durch} | ${dhp.toFixed(0)} (${g.zaehler.schadenAmSchiff}) | ${g.zaehler.trefferAmSchiff - tr0} | ${bTreffer()} | ${g.nahabwehr.zaehler.ereignisse}`,
    r.durch === 6 && g.zaehler.schadenAmSchiff === 6 * RAKETE.schaden && g.zaehler.trefferAmSchiff - tr0 === 6 && bTreffer() === 6 && g.nahabwehr.zaehler.ereignisse === 0);
  const d = leer({ radius: 20, k: 4 });
  d.befehl({ art: 'salve', anzahl: 24, abstand: 2500, peilung: 0.4, hoehe: 0 });
  const rd = bisFertig(d);
  zeile('Blase an (R 20, Salve 24): Ereignisse „durch“ = statistik.durch', `= ${rd.durch}`, d.nahabwehr.zaehler.durch, d.nahabwehr.zaehler.durch === rd.durch && rd.durch > 0);
  const w = leer();
  w.befehl({ art: 'salve', anzahl: 6, abstand: 1500, peilung: 0.5, hoehe: 0 });
  for (let t = 0; t < 30; t++) w.schritt(DT, STILL, FB);
  w.schiff.z.hp = 0; w.schiff.z.zerstoert = true;
  const s0 = w.zaehler.schadenAmSchiff, e0 = w.nahabwehr.zaehler.ereignisse;
  const abw = w.befehl({ art: 'salve', anzahl: 2, abstand: 3000, peilung: 0 });
  bisFertig(w);
  zeile('Wrack: Raketen-Schaden | neue Salve | Blasen-Ereignisse', '0 | abgewiesen | 0',
    `${w.zaehler.schadenAmSchiff - s0} | ${abw.ok ? 'ANGENOMMEN' : '„' + abw.grund + '“'} | ${w.nahabwehr.zaehler.ereignisse - e0}`,
    w.zaehler.schadenAmSchiff === s0 && !abw.ok && w.nahabwehr.zaehler.ereignisse === e0 && w.schiff.z.hp === 0);
  const f = leer({ k: 1 });
  f.befehl({ art: 'salve', anzahl: 4, abstand: 2000, peilung: 1.5, hoehe: 0 });
  const FH = { ...FB, feuerFrei: false };
  for (let t = 0; t < 60 * 15; t++) f.schritt(DT, STILL, FH);
  zeile('„Feuer halt“: Flak-Schüsse | Blasen-Stöße', '0 | > 0', `${f.zaehler.schuesse} | ${f.nahabwehr.zaehler.stoesse}`, f.zaehler.schuesse === 0 && f.nahabwehr.zaehler.stoesse > 0);
}

// ---------- 7) Gleichlauf, Neustart, Vorräte ----------
{
  const szenario = (g) => {
    g.befehl({ art: 'nahabwehr', an: true, radius: 60 });
    const p = [];
    for (let t = 0; t < 2400; t++) {
      if (t === 60) g.befehl({ art: 'salve', anzahl: 12, abstand: 2500, peilung: 2.0, hoehe: 300 });
      if (t === 900) g.befehl({ art: 'salve', anzahl: 24, abstand: 1500, peilung: -1.0, hoehe: -500 });
      if (t === 1500) g.befehl({ art: 'nahabwehr', radius: 150 });
      g.schritt(DT, { hebel: 0.5, gieren: 0.15 }, FB);
      if (t % 60 === 59) p.push(g.pruefsumme(), g.nahabwehr.zaehler.stoesse, g.raketen.statistik.abgefangen);
    }
    return p.join(',');
  };
  const a = szenario(erstelleGefecht()), b = szenario(erstelleGefecht());
  const g = erstelleGefecht(); szenario(g); g.zuruecksetzen();
  const c = szenario(g);
  zeile('Gleichlauf: zwei Läufe (Wellen + 2 Salven + Radiuswechsel + Manöver, 40 s) | nach zuruecksetzen()', 'gleich | gleich', `${a === b ? 'gleich' : 'ANDERS'} | ${a === c ? 'gleich' : 'ANDERS'}`, a === b && a === c);
  const bild = (x) => JSON.stringify({ r: { ...x.raketen, aktiv: [...x.raketen.aktiv], zustand: [...x.raketen.zustand], pos: [...x.raketen.pos], vorPos: [...x.raketen.vorPos],
    vel: [...x.raketen.vel], alter: [...x.raketen.alter], zaeh: [...x.raketen.zaeh] }, n: { an: x.nahabwehr.an, radius: x.nahabwehr.radius, l: x.nahabwehr.lafetten,
    e: x.nahabwehr.ereignisse, z: x.nahabwehr.zaehler }, p: x.raketen.pruefsumme() + x.nahabwehr.pruefsumme() });
  const h = erstelleGefecht(); szenario(h); h.zuruecksetzen();
  zeile('Neustart = frische Instanz (Raketen-Pool, Lafetten, Ring, Zähler, Radius)', 'gleich', bild(h) === bild(erstelleGefecht()) ? 'gleich' : 'ANDERS', bild(h) === bild(erstelleGefecht()));
  const v = erstelleGefecht(); szenario(v);
  zeile('Vorräte fest: Ereignis-Ring | Raketen-Treffer-Liste ≤ Pool | fällige Treffer: Ring voll', `${NAHABWEHR.ring} | ≤ ${RAKETE.max} | 0`,
    `${v.nahabwehr.ereignisse.length} | ${v.raketen.treffer.length} | ${v.nahabwehr.zaehler.ringVoll}`,
    v.nahabwehr.ereignisse.length === NAHABWEHR.ring && v.raketen.treffer.length <= RAKETE.max && v.nahabwehr.zaehler.ringVoll === 0);
}

// ---------- 8) Leistung ----------
{
  const g = erstelleGefecht();
  g.befehl({ art: 'nahabwehr', an: true, radius: 250 });
  for (let k = 0; k < 3; k++) g.befehl({ art: 'spawn', typ: 'boot', anzahl: 8, abstand: 900, peilung: k * 2, hoehe: 0 });
  let zeit = 0, n = 0;
  const N = g.nahabwehr, R = g.raketen, nS = N.schritt, rS = R.schritt;
  N.schritt = (...a) => { const t = performance.now(); nS(...a); zeit += performance.now() - t; };
  R.schritt = (...a) => { const t = performance.now(); rS(...a); zeit += performance.now() - t; n++; };
  let maxR = 0;
  for (let t = 0; t < 60 * 20; t++) {
    if (t % 240 === 0) g.befehl({ art: 'salve', anzahl: 24, abstand: 1200, peilung: t * 0.01, hoehe: 0 });
    g.schritt(DT, STILL, FB); maxR = Math.max(maxR, R.anzahlAktiv);
  }
  const ms = zeit / n;
  zeile(`Leistung Raketen + Nahabwehr je Schritt (bis ${maxR} Raketen, Wellen + 24 Spawns, R 250, ${N.zaehler.stoesse} Stöße)`, '< 0,1 ms', ms.toFixed(4) + ' ms', ms < 0.1);
}

// ---------- 9) Grafik ----------
function zaehleNetze(o) { let n = 0; o.traverse((x) => { if (x.isMesh || x.isLine) n++; }); return n; }
function zaehleSichtbar(o) { let n = 0; o.traverse((x) => { if ((x.isMesh || x.isLine) && x.visible) n++; }); return n; }
function zaehleLichter(o) { let n = 0; o.traverse((x) => { if (x.isLight) n++; }); return n; }
{
  const g = leer({ k: 2 });
  const szene = new THREE.Scene(), gruppe = new THREE.Group(); szene.add(gruppe);
  const vorher = zaehleNetze(szene);
  let puffs = 0, expl = 0; const gPuff = new Set(), gExpl = new Set();
  const flakGrafik = { puff: (o, gr) => { puffs++; gPuff.add(gr); }, explosion: (o, gr) => { expl++; gExpl.add(gr); } };
  const nb = erstelleNahabwehrGrafik({ szene, gefecht: g, schiffGruppe: gruppe, flakGrafik });
  const rg = erstelleRaketenGrafik({ szene, gefecht: g });
  const neu = zaehleNetze(szene) - vorher;
  const namen = []; szene.traverse((x) => namen.push(x.name));
  g.befehl({ art: 'salve', anzahl: 24, abstand: 2000, peilung: 0.7, hoehe: 200 });
  let maxSp = 0, maxR = 0, maxSichtbar = 0;
  for (let t = 0; t < 60 * 14; t++) {
    g.schritt(DT, STILL, FB); nb.nachSchritt(g);
    gruppe.position.copy(g.schiff.z.pos); gruppe.quaternion.set(g.schiff.z.rot.x, g.schiff.z.rot.y, g.schiff.z.rot.z, g.schiff.z.rot.w);
    nb.aktualisiere(DT, 1); rg.aktualisiere(DT, 1, g.schiff.z.vel);
    maxSp = Math.max(maxSp, nb.zaehler.spuren); maxR = Math.max(maxR, rg.zaehler.raketen); maxSichtbar = Math.max(maxSichtbar, zaehleSichtbar(szene));
  }
  // R36: 7 Netze (5 Blase + 2 Raketen). R37: Blase 4 + Umriss (aus), Raketen 3 (Körper, Glühen, Rauch)
  zeile('Grafik: neue Netze | davon sichtbar höchstens (Umriss aus) | Lafetten-Instanzen | Lichter', `8 | 7 | ${g.nahabwehr.lafetten.length} | 0`,
    `${neu} | ${maxSichtbar} | ${nb.netze[0].count} | ${zaehleLichter(szene)}`, neu === 8 && maxSichtbar === 7 && nb.netze[0].count === g.nahabwehr.lafetten.length && zaehleLichter(szene) === 0);
  const alt = namen.filter((n) => n === 'nb-blase' || n === 'raketen-spur');
  zeile('Keine Blasen-Hülle, kein Raketen-Laser (Netze „nb-blase“, „raketen-spur“)', 'keine', alt.join(', ') || 'keine', alt.length === 0);
  const ab = g.nahabwehr.zaehler.abfaenge, st = g.nahabwehr.zaehler.stoesse;
  zeile('Grafik läuft: Abfang-Explosionen = Abfänge | Puffs + verworfen = Stöße − Abfänge (fällig) | Spuren | Raketen sichtbar', '= | ≤ | > 0 | > 0',
    `${expl}/${ab} | ${puffs}+${nb.zaehler.puffsVerworfen}/${st - ab} | ${maxSp} | ${maxR}`,
    expl === ab && puffs + nb.zaehler.puffsVerworfen <= st - ab && puffs > 0 && maxSp > 0 && maxR > 0);
  zeile('Puff- / Explosionsgröße (R36: 1 / 0,35 → 0,6 ×)', '0.6 / 0.21', `${[...gPuff].join(',')} / ${[...gExpl].join(',')}`,
    gPuff.size === 1 && gPuff.has(0.6) && gExpl.size === 1 && gExpl.has(0.21));
  zeile('Raketen-Rauch Salve 24: Puffs | überschrieben', '> 0 | 0', `${rg.zaehler.puffs} | ${rg.zaehler.ueberschrieben}`, rg.zaehler.puffs > 0 && rg.zaehler.ueberschrieben === 0);
  // Debug-Umriss: aus = unsichtbar; an = 1 Netz mehr, Radius = r + R; Radiuswechsel baut neu
  const um = nb.netze[4], K = g.daten.kugeln;
  const aus = um.visible;
  nb.setzeSichtbar(true); nb.aktualisiere(DT, 1);
  const an = um.visible, pos = um.geometry.getAttribute('position');
  const r1 = Math.hypot(pos.getX(0) - K[0].x, pos.getY(0) - K[0].y, pos.getZ(0) - K[0].z);
  g.befehl({ art: 'nahabwehr', radius: 200 }); g.schritt(DT, STILL, FB); nb.aktualisiere(DT, 1);
  const p2 = um.geometry.getAttribute('position'), r2 = Math.hypot(p2.getX(0) - K[0].x, p2.getY(0) - K[0].y, p2.getZ(0) - K[0].z);
  zeile('Debug-Umriss: Standard | nach setzeSichtbar(true) | Kreisradius Kugel 0 bei R 40 / 200', `aus | an | ${(K[0].r + 40).toFixed(1)} / ${(K[0].r + 200).toFixed(1)}`,
    `${aus ? 'AN' : 'aus'} | ${an ? 'an' : 'AUS'} | ${r1.toFixed(1)} / ${r2.toFixed(1)}`, !aus && an && Math.abs(r1 - K[0].r - 40) < 1e-3 && Math.abs(r2 - K[0].r - 200) < 1e-3);
  nb.setzeSichtbar(false); nb.setzeEffekte(false); nb.aktualisiere(DT, 1); const p0 = puffs;
  g.befehl({ art: 'salve', anzahl: 4, abstand: 1500, peilung: 0.7, hoehe: 0 });
  for (let t = 0; t < 60 * 8; t++) { g.schritt(DT, STILL, FB); nb.nachSchritt(g); nb.aktualisiere(DT, 1); }
  zeile('Effekte aus → keine Puffs | Umriss wieder aus', '0 | aus', `${puffs - p0} | ${um.visible ? 'AN' : 'aus'}`, puffs === p0 && !um.visible);
}

// ---------- 10) Form-Schiff ----------
{
  const sl = BEISPIEL_SCHIFFE[0], daten = formZuSchiff(sl);
  const form = { typ: 'test:silberlanze-nb', daten, werte: daten.werte };
  const g = leer({ form, k: 5 });
  const L = g.nahabwehr.lafetten, K = g.nahabwehr.kapsel;
  g.befehl({ art: 'salve', anzahl: 4, abstand: 2500, peilung: 1.3, hoehe: 200 });
  const r = bisFertig(g);
  zeile(`Form ${sl.name}: Lafetten | Kapsel zA/zB/rKern | Salve 4 abgefangen (R ${RS})`, '≥ 6 | endlich | ≥ 1',
    `${L.length} | ${K.zA.toFixed(0)}/${K.zB.toFixed(0)}/${K.rKern.toFixed(1)} | ${r.abgefangen}/${r.gestartet}`,
    L.length >= 6 && [K.zA, K.zB, K.rKern].every(Number.isFinite) && r.abgefangen >= 1, true);
}

// ---------- 11) Gatling-Munition NORMAL ----------
const gatlingInfo = [];
{
  const G = (g) => g.flak.tuerme.filter((t) => t.typ === 'flak');
  // a) Zentrale-Feld, Weitergabe, Rücksetzen, Prüfsummen-Glied
  const zp = (m) => { const x = erstelleGefecht(); if (m) W(x, { art: 'gatlingMunition', munition: m }); x.schritt(DT, STILL, FB); return x.zentrale.pruefsumme(); };
  const z0 = zp(null), zf = zp('flak'), z1 = zp('normal');
  const g = erstelleGefecht();
  W(g, { art: 'gatlingMunition', munition: 'normal' });
  g.schritt(DT, STILL, FB);
  const wahl = g.flak.gatlingWahl, feld = g.zentrale.zustand.waffen.gatling, mun = g.zentrale.zustand.waffen.munition;
  g.zuruecksetzen();
  zeile('Zentrale: waffen.gatling nach Befehl | flak.gatlingWahl | waffen.munition unberührt | Prüfsumme NORMAL anders, FLAK gleich | nach zuruecksetzen()',
    'normal | normal | auto | ja, ja | flak/flak', `${feld} | ${wahl} | ${mun} | ${z1 !== z0 ? 'ja' : 'NEIN'}, ${zf === z0 ? 'ja' : 'NEIN'} | ${g.zentrale.zustand.waffen.gatling}/${g.flak.gatlingWahl}`,
    feld === 'normal' && wahl === 'normal' && mun === 'auto' && z1 !== z0 && zf === z0 && g.zentrale.zustand.waffen.gatling === 'flak' && g.flak.gatlingWahl === 'flak'
    && G(g).every((t) => t.gMunition === 'flak' && t.gWechselRest === 0));

  // b) Wechselzeit + Sorte 6 aus allen Gatlings, KI im Zielfeuer (Wellen laufen)
  const w = erstelleGefecht();
  for (let t = 0; t < 900; t++) w.schritt(DT, STILL, FB); // Gatlings feuern FLAK
  W(w, { art: 'gatlingMunition', munition: 'normal' });
  let erster = -1, gatFlakNach = 0, still = true, gatDet = 0;
  const ti = new Set(G(w).map((t) => t.index)), sorten = new Set(), turmeNormal = new Set();
  for (let t = 0; t < 1800; t++) {
    w.schritt(DT, STILL, FB);
    for (const s of w.flak.ereignisse.schuesse) {
      if (!ti.has(s.turmIndex)) continue;
      if (t < 30 && s.turmIndex >= 0) still = false;
      sorten.add(s.sorte); if (s.sorte === 6) { turmeNormal.add(s.turmIndex); if (erster < 0) erster = t + 1; } else gatFlakNach++;
    }
    // Granaten aus der FLAK-Zeit zünden noch höchstens ~4 s nach (Zündergrenze) — danach keine Gatling-Detonation mehr
    if (t > 600) for (const d of w.flak.ereignisse.detonationen) if (d.sorte === 2 || d.sorte === 3) gatDet++;
  }
  const wn = WAFFEN_TYP.flak.normal.wechsel / DT;
  zeile(`Wechsel FLAK → NORMAL: kein Gatling-Schuss in ${WAFFEN_TYP.flak.normal.wechsel} s | erster Wucht-Schuss nach Schritten | Gatling-Sorten danach | Türme mit Sorte 6`,
    `ja | ≥ ${wn} | 6 | ≥ 8 von ${ti.size}`, `${still ? 'ja' : 'NEIN'} | ${erster} | ${[...sorten].join(',')} | ${turmeNormal.size}`,
    still && erster >= wn && gatFlakNach === 0 && sorten.size === 1 && sorten.has(6) && turmeNormal.size >= 8);
  zeile('NORMAL: Treffer (wuchtTreffer) | Raster-Notfall | Gatling-Detonationen (Sorte 2/3) nach dem Wechsel', '> 0 | 0 | 0',
    `${w.flak.geschosse.wuchtTreffer} | ${w.flak.geschosse.wuchtVoll} | ${gatDet}`, w.flak.geschosse.wuchtTreffer > 0 && w.flak.geschosse.wuchtVoll === 0 && gatDet === 0);

  // c) Hand-Turm schießt NORMAL (handBefehl/turmziel überschreiben die Wahl nicht)
  const h = leer({ an: false });
  const gi = G(h)[0].index, gt = h.flak.tuerme[gi];
  W(h, { art: 'gatlingMunition', munition: 'normal' }); W(h, { art: 'hand', turm: gi });
  let handSorten = new Set();
  for (let t = 0; t < 240; t++) {
    if (t % 15 === 0) {
      const l = gt.lafette, cn = Math.cos(0.5), s = l.oben === false ? -1 : 1, v = { x: 0, y: 0, z: 0 };
      zuWelt(h.schiff.z, { x: s * Math.sin(l.gier[0]) * cn, y: s * Math.sin(0.5), z: Math.cos(l.gier[0]) * cn }, v);
      W(h, { art: 'richten', rx: v.x, ry: v.y, rz: v.z, feuer: true, zuender: 1000 });
    }
    h.schritt(DT, STILL, FB);
    for (const s of h.flak.ereignisse.schuesse) if (s.turmIndex === gi) handSorten.add(s.sorte);
  }
  zeile('Hand-Turm (Gatling) mit NORMAL: Schuss-Sorten', '6', [...handSorten].join(',') || 'keine', handSorten.size === 1 && handSorten.has(6));

  // d) Raster = voller Durchlauf (gleiche Treffer, gleiche Prüfsumme)
  const rasterLauf = (an) => {
    WAFFEN_TYP.flak.normal.raster = an;
    const r = erstelleGefecht(); W(r, { art: 'gatlingMunition', munition: 'normal' });
    for (let t = 0; t < 2400; t++) r.schritt(DT, { hebel: 0.4, gieren: t % 1200 < 300 ? 0.4 : 0 }, FB);
    WAFFEN_TYP.flak.normal.raster = true;
    return { tr: r.flak.geschosse.wuchtTreffer, p: r.pruefsumme() };
  };
  const ra = rasterLauf(true), rv = rasterLauf(false);
  zeile('Raster-Grobtest = jedes Geschoss gegen alle Ziele (40 s Gefecht NORMAL): Treffer | Prüfsumme', 'gleich | gleich',
    `${ra.tr}/${rv.tr} | ${ra.p === rv.p ? 'gleich' : 'ANDERS'}`, ra.tr === rv.tr && ra.p === rv.p && ra.tr > 0);

  // e) Gleichlauf mit Umschalten in beide Richtungen, Neustart = frisch
  const umschalt = (gg) => {
    const p = [];
    for (let t = 0; t < 3000; t++) {
      if (t === 600) W(gg, { art: 'gatlingMunition', munition: 'normal' });
      if (t === 1500) W(gg, { art: 'gatlingMunition', munition: 'flak' });
      if (t === 1515) W(gg, { art: 'gatlingMunition', munition: 'normal' }); // Wechsel mitten im Wechsel
      if (t === 2400) W(gg, { art: 'gatlingMunition', munition: 'flak' });
      gg.schritt(DT, { hebel: 0.5, gieren: 0.15 }, FB);
      if (t % 60 === 59) p.push(gg.pruefsumme(), gg.flak.geschosse.wuchtTreffer);
    }
    return p.join(',');
  };
  const u1 = umschalt(erstelleGefecht()), u2 = umschalt(erstelleGefecht());
  const un = erstelleGefecht(); umschalt(un); un.zuruecksetzen(); const u3 = umschalt(un);
  const frisch = erstelleGefecht(), nach = erstelleGefecht(); umschalt(nach); nach.zuruecksetzen();
  zeile('Gleichlauf NORMAL ↔ FLAK (4 Wechsel, einer abgebrochen, 50 s): zwei Läufe | nach zuruecksetzen() | Prüfsumme Neustart = frisch',
    'gleich | gleich | gleich', `${u1 === u2 ? 'gleich' : 'ANDERS'} | ${u1 === u3 ? 'gleich' : 'ANDERS'} | ${nach.pruefsumme() === frisch.pruefsumme() ? 'gleich' : 'ANDERS'}`,
    u1 === u2 && u1 === u3 && nach.pruefsumme() === frisch.pruefsumme());

  // f) Rechenzeit: 14 Gatlings im Dauerfeuer (feste Befehle, 42 Ziele in den Schusslinien), flak.schritt je Schritt
  const dauerfeuer = (art) => {
    const d = erstelleGefecht();
    for (let k = 0; k < 5; k++) d.schritt(DT, STILL, { feuerFrei: false });
    const f = d.flak, S = d.schiff.z, befehle = [], ziele = [];
    f.tuerme.forEach((t, i) => {
      const l = t.lafette, gat = t.typ === 'flak';
      let gw = l.gier[0], nw = 0.3;
      suche: for (let dn = 0; dn < 1.2; dn += 0.05) for (const dg of [0, 0.3, -0.3, 0.6, -0.6, 1, -1]) if (f.erreichbar(i, l.gier[0] + dg, 0.2 + dn)) { gw = l.gier[0] + dg; nw = 0.2 + dn; break suche; }
      const sx = l.oben === false ? -1 : 1, D = 900;
      const p = { x: l.x + sx * Math.sin(gw) * Math.cos(nw) * D, y: l.y + sx * (Math.sin(nw) * D + l.zapfen.y), z: l.z + Math.cos(gw) * Math.cos(nw) * D };
      befehle.push({ punkt: p, feuer: gat && art !== 'aus', toleranz: 0.05, zielId: 1, streuKugel: 30, streuTiefe: 30, munition: 'flak' });
      if (gat) for (let n = 0; n < 3; n++) {
        const v = { x: 0, y: 0, z: 0 }, q = { x: p.x * (0.7 + 0.15 * n), y: p.y * (0.7 + 0.15 * n), z: p.z * (0.7 + 0.15 * n) };
        zuWelt(S, q, v); v.x += S.pos.x; v.y += S.pos.y; v.z += S.pos.z;
        ziele.push({ id: 100 + ziele.length, aktiv: true, r: 6, panzer: 0, hp: 100, pos: { ...v }, vorPos: { ...v }, vel: { x: 0, y: 0, z: 0 } });
      }
    });
    if (art !== 'aus') f.setzeGatlingMunition(art);
    const zeiten = new Float64Array(1800);
    for (let k = 0; k < 2400; k++) {
      for (let z = 0; z < ziele.length; z++) { const Z = ziele[z]; Z.vorPos.x = Z.pos.x; Z.pos.x += Math.sin(k * 0.01 + z) * 2; }
      f.setzeRahmen(S);
      const t0 = performance.now(); f.schritt(DT, befehle, ziele); const dt = performance.now() - t0;
      if (k >= 600) zeiten[k - 600] = dt;
    }
    zeiten.sort(); // WARUM Median: GC-Pausen und andere Prozesse verfälschen den Mittelwert (gemessen bis ±40 µs)
    return { ms: zeiten[900], gat: f.tuerme.filter((t) => t.typ === 'flak').length, aktiv: f.geschosse.anzahlAktiv, tr: f.geschosse.wuchtTreffer };
  };
  dauerfeuer('normal'); // Aufwärmen (JIT)
  const best = (art) => { let b = null; for (let k = 0; k < 3; k++) { const m = dauerfeuer(art); if (!b || m.ms < b.ms) b = m; } return b; };
  const mAus = best('aus'), mFlak = best('flak'), mNor = best('normal');
  const mehr = mNor.ms - mAus.ms;
  gatlingInfo.push(`Rechenzeit flak.schritt (14 Gatlings Dauerfeuer, 42 Ziele): aus ${(mAus.ms * 1000).toFixed(0)} µs · FLAK ${(mFlak.ms * 1000).toFixed(0)} µs · NORMAL ${(mNor.ms * 1000).toFixed(0)} µs (${mNor.aktiv} Geschosse im Flug, ${mNor.tr} Treffer)`);
  zeile(`Rechenzeit je Schritt (Median, bester von 3; ${mNor.gat} Gatlings Dauerfeuer, ${mNor.aktiv} Vollgeschosse im Flug): NORMAL − ohne Feuer | NORMAL − FLAK`, '< 0,1 ms | < 0,1 ms',
    `${mehr.toFixed(4)} ms | ${(mNor.ms - mFlak.ms).toFixed(4)} ms`, mehr < 0.1 && mNor.ms - mFlak.ms < 0.1 && mNor.gat === 14 && mNor.tr > 0);

  // g) Wirkung (Info): Bollwerk 120 s, 2 Wellenfolgen, FLAK Zielfeuer gegen NORMAL
  const wirkung = (normal, modus) => {
    let ab = 0, ru = 0;
    for (const s of [0, 1]) {
      const b = erstelleGefecht({ startwerte: { angreifer: 101 + s * 977 } });
      if (normal) W(b, { art: 'gatlingMunition', munition: 'normal' });
      const hp0 = b.schiff.z.hp, T = 7200, MIN = T * DT / 60, fb = { ...FB, modus };
      for (let t = 0; t < T; t++) b.schritt(DT, { hebel: 0.4, gieren: t % 1200 < 300 ? 0.4 : 0 }, fb);
      ab += b.zaehler.abschuesse / MIN / 2; ru += 100 * (hp0 - b.schiff.z.hp) / hp0 / MIN / 2;
    }
    return `${ab.toFixed(1)} · −${ru.toFixed(1)} %/min`;
  };
  zeile('Wirkung (Info, Bollwerk 120 s × 2 Wellenfolgen): Abschüsse/min · Rumpf — FLAK Sperr | FLAK Ziel | NORMAL', 'Info',
    `${wirkung(false, 'sperrfeuer')} | ${wirkung(false, 'zielfeuer')} | ${wirkung(true, 'sperrfeuer')}`, true, false);
}

// ---------- Ausgabe ----------
console.log('\nAbfangquote (Schiff ruhig, 40 Läufe je Feld):');
console.log('R \\ Salve | ' + SALVEN.map((n) => String(n).padStart(7)).join(' | '));
for (const R of RADIEN) console.log(`${String(R).padStart(9)} | ` + SALVEN.map((n) => pz(tabelle.find((t) => t.R === R && t.n === n).q).padStart(7)).join(' | '));
for (const s of gatlingInfo) console.log(s);
console.log('');
const breite = (k) => Math.min(90, Math.max(...zeilen.map((z) => z[k].length)));
for (const z of zeilen) console.log(`${z.groesse.padEnd(breite('groesse'))} | ${z.ziel.padEnd(breite('ziel'))} | ${z.wert} | ${z.ok}`);
console.log(`\nDauer ${((performance.now() - START) / 1000).toFixed(1)} s`);
if (harte) { console.log(`${harte} harte Prüfung(en) FEHLER`); process.exit(1); }
console.log('Alle harten Prüfungen ok.');
