// ZWECK: Prüfungen ohne Browser für Abwehrblase, NB-PDC und Test-Raketen (Runde 36, Nutzer: „eine unsichtbare Blase … auf
//        deren Oberfläche Flak-Explosionen … kein 100-%iger Schutz, es kann immer was durchkommen“), `node tests/nahabwehr.mjs`:
//   1) Bitgleich: Blase aus / ohne Salve = R35 (gefecht.mjs hält die Anker); Blase an ohne Ziele → kein Wurf, keine Bewegung;
//      nur abgewiesene Befehle → bitgleich; pruefsumme sieht Salve/Blase/Radius.
//   2) Befehle: Eingabeprüfung (salve, nahabwehr), Teil-Annahme bei vollem Vorrat, Antwort beim Annehmen = Wirkung.
//   3) Abfangquote je Salvengröße (40 Läufe mit eigenen Zufallsfolgen je Lauf): Salve 4 → 70–85 %, nie 100 %, größer → weniger;
//      Blase aus → 0 %. Totwinkel (Heck/unten/Breitseite) als Info, Schiff im Manöver als Info.
//   4) Ort: jedes Ereignis liegt auf der Blase (|Abstand| < 1 m) bei R 80 / 120 / 250.
//   5) Jäger-Wirkung bei R aus / 80 / 120 / 250 (60 s Wellen): Treffer, Abschüsse, Rumpfverlust %/min (Info + Richtung).
//   6) Raketentreffer = Angreifer-Weg: hp, zaehler, Zentrale-Bereiche; Wrack: kein Schaden, Salve abgewiesen, Blase still.
//   7) Gleichlauf zweier Läufe, Neustart = frische Instanz (Objektgraph von Raketen + Nahabwehr), feste Vorräte.
//   8) Leistung: Raketen + Nahabwehr je Schritt bei 24 Raketen + vollen Angreifern < 0,1 ms.
//   9) Grafik (three ohne Renderer): genau 7 neue Netze (Draw-Calls), nachSchritt/aktualisiere laufen, Puff-Deckel.
//  10) Form-Schiff (SL-01 Silberlanze): Lafetten gesetzt, Kapsel, Salve wird abgefangen.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER. Dauer ≤ 60 s.
import * as THREE from 'three';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { NAHABWEHR } from '../src/sim/waffen/nahabwehr.js';
import { RAKETE } from '../src/sim/waffen/raketen.js';
import { zuSchiff } from '../src/sim/ki/schiffsrahmen.js';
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

/** Gefecht ohne Angreifer, Blase an (radius), optional eigene Zufallsfolgen. */
function leer({ radius = 120, an = true, k = null, form = null } = {}) {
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
function quote(anzahl, laeufe, { peil = null, hoehe = null, steuer = STILL, radius = 120, an = true } = {}) {
  const s = { gestartet: 0, abgefangen: 0, durch: 0, verfehlt: 0, null: 0, voll: 0 };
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
  const a = lauf(() => {}), b = lauf((g) => g.befehl({ art: 'nahabwehr', an: false })), c = lauf((g) => g.befehl({ art: 'nahabwehr', radius: 120 }));
  zeile('Blase aus (Befehl an:false / radius 120) = ohne Befehl (20 s Wellen, pruefsumme alle 60 Takte)', 'gleich | gleich',
    `${a.p === b.p ? 'gleich' : 'ANDERS'} | ${a.p === c.p ? 'gleich' : 'ANDERS'}`, a.p === b.p && a.p === c.p);
  const g0 = erstelleGefecht();
  zeile('pruefsumme-Glieder im Grundzustand (raketen | nahabwehr)', '0 | 0', `${g0.raketen.pruefsumme()} | ${g0.nahabwehr.pruefsumme()}`, g0.raketen.pruefsumme() === 0 && g0.nahabwehr.pruefsumme() === 0);
  const l = leer();
  const gier0 = l.nahabwehr.lafetten.map((x) => x.gier).join();
  for (let t = 0; t < 600; t++) l.schritt(DT, STILL, FB);
  zeile('Blase an, keine Ziele (10 s): Stöße | Ereignisse | Lafetten bewegt', '0 | 0 | nein',
    `${l.nahabwehr.zaehler.stoesse} | ${l.nahabwehr.zaehler.ereignisse} | ${gier0 === l.nahabwehr.lafetten.map((x) => x.gier).join() ? 'nein' : 'JA'}`,
    l.nahabwehr.zaehler.stoesse === 0 && l.nahabwehr.zaehler.ereignisse === 0 && gier0 === l.nahabwehr.lafetten.map((x) => x.gier).join());
  const p = (f) => { const g = erstelleGefecht(); f(g); g.schritt(DT, STILL, FB); return g.pruefsumme(); };
  const p0 = p(() => {}), pa = p((g) => g.befehl({ art: 'nahabwehr', an: true })), pr = p((g) => g.befehl({ art: 'nahabwehr', radius: 200 })),
    ps = p((g) => g.befehl({ art: 'salve', anzahl: 2, abstand: 3000, peilung: 0 }));
  zeile('pruefsumme sieht: Blase an | Radius 200 | wartende Salve', 'anders ×3', [pa, pr, ps].map((x) => x !== p0 ? 'anders' : 'GLEICH').join(' | '), pa !== p0 && pr !== p0 && ps !== p0);
}

// ---------- 2) Befehle ----------
{
  const g = erstelleGefecht();
  const s = (x) => g.befehl({ art: 'salve', anzahl: 4, abstand: 3000, peilung: 0, ...x });
  const faelle = [
    ['anzahl 0', s({ anzahl: 0 })], ['anzahl 25', s({ anzahl: 25 })], ['anzahl 2,5', s({ anzahl: 2.5 })], ['abstand 999', s({ abstand: 999 })],
    ['abstand 6001', s({ abstand: 6001 })], ['peilung NaN', s({ peilung: NaN })], ['hoehe 7000', s({ hoehe: 7000 })],
    ['nahabwehr leer', g.befehl({ art: 'nahabwehr' })], ['an: 1', g.befehl({ art: 'nahabwehr', an: 1 })],
    ['radius 79', g.befehl({ art: 'nahabwehr', radius: 79 })], ['radius 251', g.befehl({ art: 'nahabwehr', radius: 251 })],
    ['radius NaN', g.befehl({ art: 'nahabwehr', radius: NaN })], ['art unbekannt', g.befehl({ art: 'torpedo' })],
  ];
  const durch = faelle.filter(([, r]) => r.ok || !r.grund).map(([n]) => n);
  zeile(`Ungültige Befehle abgewiesen mit grund (${faelle.length} Fälle)`, '0 durchgelassen', durch.join(', ') || `0 · z. B. „${faelle[12][1].grund}“`, durch.length === 0 && g.befehleWartend === 0);
  const grenz = [s({ anzahl: 1 }), s({ anzahl: 24, abstand: 6000, hoehe: -6000 }), s({ abstand: 1000, hoehe: undefined }),
    g.befehl({ art: 'nahabwehr', an: true }), g.befehl({ art: 'nahabwehr', radius: 80 }), g.befehl({ art: 'nahabwehr', an: false, radius: 250 })];
  zeile('Grenzwerte angenommen (anzahl 1/24, abstand 1000/6000, hoehe −6000/fehlt, radius 80/250, an)', 'alle ok', grenz.map((r) => r.ok).join('/'), grenz.every((r) => r.ok));
  // Vorrat: 64 Plätze, 1 + 24 + 4 eingereiht = 29 → nochmal 24 (53) → 24 → nur 11
  const a1 = s({ anzahl: 24 }), a2 = s({ anzahl: 24 });
  const h = erstelleGefecht(); const hs = (n) => h.befehl({ art: 'salve', anzahl: n, abstand: 3000, peilung: 0 });
  const r1 = hs(24), r2 = hs(24), r3 = hs(24), r4 = hs(1);
  h.schritt(DT, STILL, FB);
  const belegt = RAKETE.max - h.raketen.frei();
  zeile('Vorrat 64: 24 + 24 + 24 → dritte nur 16 + grund, dann abgewiesen | belegt nach Schritt', `16 „…“ · false | 64`,
    `${r3.anzahl} „${r3.grund}“ · ${r4.ok} | ${belegt}`, r1.ok && r2.ok && r3.ok && r3.anzahl === 16 && !!r3.grund && !r4.ok && belegt === 64 && a1.ok && !!a2);
  const w = erstelleGefecht(); w.befehl({ art: 'nahabwehr', an: true, radius: 200 }); w.befehl({ art: 'nahabwehr', an: false }); w.schritt(DT, STILL, FB);
  zeile('nahabwehr nur an:false lässt Radius stehen | nur radius lässt an stehen', 'aus 200', `${w.nahabwehr.an ? 'an' : 'aus'} ${w.nahabwehr.radius}`, !w.nahabwehr.an && w.nahabwehr.radius === 200);
}

// ---------- 3) Abfangquote ----------
const tabelle = [];
{
  const SOLL = { 4: [0.70, 0.85], 8: [0.55, 0.75], 16: [0.30, 0.60], 24: [0.0, 0.50] };
  for (const n of [4, 8, 16, 24]) {
    const s = quote(n, 40);
    tabelle.push({ n, ...s });
    const [lo, hi] = SOLL[n];
    zeile(`Abfangquote Salve ${n} (40 Läufe, Schiff ruhig, R 120): abgefangen/gestartet · durch · verfehlt`, `${pz(lo)}–${pz(hi)}`,
      `${pz(s.q)} (${s.abgefangen}/${s.gestartet}) · ${s.durch} · ${s.verfehlt}`, s.q >= lo && s.q <= hi && s.gestartet === 40 * n);
  }
  const q = tabelle.map((t) => t.q);
  zeile('Größere Salve → kleinere Quote (4 > 8 > 16 ≥ 24 − 5 %)', 'fallend', q.map(pz).join(' > '), q[0] > q[1] && q[1] > q[2] && q[3] <= q[2] + 0.05);
  const t4 = tabelle[0];
  zeile('Nie 100 %: Salve 4 — Läufe ganz abgefangen | durchgekommen gesamt', '< 40 | ≥ 1', `${t4.voll} | ${t4.durch}`, t4.voll < 40 && t4.durch >= 1);
  const aus = quote(4, 5, { an: false });
  zeile('Blase aus → Abfangquote', '0 %', pz(aus.q), aus.abgefangen === 0);
  const heck = quote(4, 16, { peil: Math.PI, hoehe: 0 }), seite = quote(4, 16, { peil: Math.PI / 2, hoehe: 0 }),
    unten = quote(4, 16, { peil: 0.3, hoehe: -2500 }), bug = quote(4, 16, { peil: 0, hoehe: 0 });
  zeile('Totwinkel (Info, Salve 4 × 16): Bug | Breitseite | Heck | von unten', 'Info', [bug, seite, heck, unten].map((s) => pz(s.q)).join(' | '), true, false);
  const man = quote(4, 20, { steuer: { hebel: 1, gieren: 0.4 } });
  zeile('Schiff im Manöver (Info, Salve 4 × 20, Hebel 1 + Gieren): Quote · verfehlt', 'Info', `${pz(man.q)} · ${man.verfehlt}`, man.gestartet === 80, false);
}

// ---------- 4) Ort auf der Blase ----------
{
  const w = { x: 0, y: 0, z: 0 };
  const fehler = [];
  for (const R of [80, 120, 250]) {
    const g = leer({ radius: R, k: 3 });
    g.befehl({ art: 'salve', anzahl: 8, abstand: 3000, peilung: 1.2, hoehe: 400 });
    let gel = 0, max = 0, n = 0;
    bisFertig(g, { hebel: 0.6, gieren: 0.2 }, 40, (gg) => {
      const N = gg.nahabwehr, Z = N.zaehler.ereignisse;
      for (; gel < Z; gel++) {
        const e = N.ereignisse[gel % N.ereignisse.length], sp = gg.schiff.z.pos;
        zuSchiff(gg.schiff.z, { x: e.ort.x - sp.x, y: e.ort.y - sp.y, z: e.ort.z - sp.z }, w);
        max = Math.max(max, Math.abs(N.abstandBlase(w.x, w.y, w.z))); n++;
      }
    });
    fehler.push(`R ${R}: ${n} Ereignisse, max ${max.toFixed(3)} m`);
    if (!(max < 1) || n === 0) fehler.push('FEHLER');
  }
  zeile('Ereignis-Orte auf der Blase (Schiff fährt + dreht) |Abstand| < 1 m', '< 1 m', fehler.join(' · '), !fehler.includes('FEHLER'));
}

// ---------- 5) Jäger-Wirkung ----------
{
  const zeilenJ = [];
  const werte = {};
  for (const R of [0, 80, 120, 250]) {
    const g = erstelleGefecht();
    if (R) g.befehl({ art: 'nahabwehr', an: true, radius: R });
    const hp0 = g.schiff.z.hp;
    for (let t = 0; t < 3600; t++) g.schritt(DT, STILL, FB);
    const N = g.nahabwehr.zaehler, verlust = (hp0 - g.schiff.z.hp) / g.welt.werte.hpMax * 100;
    werte[R] = { treffer: N.jaegerTreffer, ab: g.angreifer.statistik.abschuesse, verlust };
    zeilenJ.push(`${R ? 'R ' + R : 'aus'}: ${N.jaegerTreffer} Tr / ${N.stoesse} St, ${g.angreifer.statistik.abschuesse} Abschüsse, −${verlust.toFixed(1)} %/min`);
  }
  zeile('Jäger-Wirkung 60 s Wellen (Info): NB-Treffer / Stöße, Abschüsse, Rumpfverlust', 'Info', zeilenJ.join(' · '), true, false);
  zeile('Jäger: R 250 trifft mehr als R 80; aus = 0 Treffer', 'ja', `${werte[250].treffer} > ${werte[80].treffer}, aus ${werte[0].treffer}`, werte[250].treffer > werte[80].treffer && werte[0].treffer === 0);
}

// ---------- 6) Raketentreffer, Zentrale, Wrack ----------
{
  const g = leer({ an: false });
  const hp0 = g.schiff.z.hp, tr0 = g.zaehler.trefferAmSchiff;
  const bTreffer = () => g.zentrale.zustand.bereiche.reduce((s, b) => s + b.treffer, 0);
  g.befehl({ art: 'salve', anzahl: 6, abstand: 2000, peilung: 1.0, hoehe: 0 });
  const r = bisFertig(g);
  const dhp = hp0 - g.schiff.z.hp;
  zeile('Raketen-Treffer (Blase aus, 6): durch | Schaden = durch × 75 (Reparatur abgezogen) | zaehler.trefferAmSchiff | Zentrale-Bereiche',
    `6 | ≈ 450 | 6 | 6`, `${r.durch} | ${dhp.toFixed(0)} (${g.zaehler.schadenAmSchiff}) | ${g.zaehler.trefferAmSchiff - tr0} | ${bTreffer()}`,
    r.durch === 6 && g.zaehler.schadenAmSchiff === 6 * RAKETE.schaden && g.zaehler.trefferAmSchiff - tr0 === 6 && bTreffer() === 6);
  // Wrack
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
  // Feuer halt schaltet die Blase nicht ab
  const f = leer({ k: 1 });
  f.befehl({ art: 'salve', anzahl: 4, abstand: 2000, peilung: 1.5, hoehe: 0 });
  const FH = { ...FB, feuerFrei: false };
  for (let t = 0; t < 60 * 15; t++) f.schritt(DT, STILL, FH);
  zeile('„Feuer halt“: Flak-Schüsse | Blasen-Stöße', '0 | > 0', `${f.zaehler.schuesse} | ${f.nahabwehr.zaehler.stoesse}`, f.zaehler.schuesse === 0 && f.nahabwehr.zaehler.stoesse > 0);
}

// ---------- 7) Gleichlauf, Neustart, Vorräte ----------
{
  const szenario = (g) => {
    g.befehl({ art: 'nahabwehr', an: true, radius: 150 });
    const p = [];
    for (let t = 0; t < 2400; t++) {
      if (t === 60) g.befehl({ art: 'salve', anzahl: 12, abstand: 2500, peilung: 2.0, hoehe: 300 });
      if (t === 900) g.befehl({ art: 'salve', anzahl: 24, abstand: 1500, peilung: -1.0, hoehe: -500 });
      g.schritt(DT, { hebel: 0.5, gieren: 0.15 }, FB);
      if (t % 60 === 59) p.push(g.pruefsumme(), g.nahabwehr.zaehler.stoesse, g.raketen.statistik.abgefangen);
    }
    return p.join(',');
  };
  const a = szenario(erstelleGefecht()), b = szenario(erstelleGefecht());
  const g = erstelleGefecht(); szenario(g); g.zuruecksetzen();
  const c = szenario(g);
  zeile('Gleichlauf: zwei Läufe (Wellen + 2 Salven + Manöver, 40 s) | nach zuruecksetzen()', 'gleich | gleich', `${a === b ? 'gleich' : 'ANDERS'} | ${a === c ? 'gleich' : 'ANDERS'}`, a === b && a === c);
  // Objektgraph frisch gegen Neustart (Lehre R22)
  const bild = (x) => JSON.stringify({ r: { ...x.raketen, aktiv: [...x.raketen.aktiv], zustand: [...x.raketen.zustand], pos: [...x.raketen.pos], vorPos: [...x.raketen.vorPos],
    vel: [...x.raketen.vel], alter: [...x.raketen.alter], zaeh: [...x.raketen.zaeh] }, n: { an: x.nahabwehr.an, radius: x.nahabwehr.radius, l: x.nahabwehr.lafetten,
    e: x.nahabwehr.ereignisse, z: x.nahabwehr.zaehler }, p: x.raketen.pruefsumme() + x.nahabwehr.pruefsumme() });
  const h = erstelleGefecht(); szenario(h); h.zuruecksetzen();
  zeile('Neustart = frische Instanz (Raketen-Pool, Lafetten, Ring, Zähler)', 'gleich', bild(h) === bild(erstelleGefecht()) ? 'gleich' : 'ANDERS', bild(h) === bild(erstelleGefecht()));
  const v = erstelleGefecht(); szenario(v);
  zeile('Vorräte fest: Ereignis-Ring | Raketen-Treffer-Liste ≤ Pool', `${NAHABWEHR.ring} | ≤ ${RAKETE.max}`, `${v.nahabwehr.ereignisse.length} | ${v.raketen.treffer.length}`,
    v.nahabwehr.ereignisse.length === NAHABWEHR.ring && v.raketen.treffer.length <= RAKETE.max);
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
{
  const g = leer({ k: 2 });
  const szene = new THREE.Scene(), gruppe = new THREE.Group(); szene.add(gruppe);
  const vorher = zaehleNetze(szene);
  let puffs = 0, expl = 0;
  const flakGrafik = { puff: () => puffs++, explosion: () => expl++ };
  const nb = erstelleNahabwehrGrafik({ szene, gefecht: g, schiffGruppe: gruppe, flakGrafik });
  const rg = erstelleRaketenGrafik({ szene, gefecht: g });
  const neu = zaehleNetze(szene) - vorher;
  g.befehl({ art: 'salve', anzahl: 16, abstand: 2000, peilung: 0.7, hoehe: 200 });
  let maxSp = 0, maxR = 0;
  for (let t = 0; t < 60 * 12; t++) {
    g.schritt(DT, STILL, FB); nb.nachSchritt(g);
    gruppe.position.copy(g.schiff.z.pos); gruppe.quaternion.set(g.schiff.z.rot.x, g.schiff.z.rot.y, g.schiff.z.rot.z, g.schiff.z.rot.w);
    nb.aktualisiere(DT, 1); rg.aktualisiere(DT, 1, g.schiff.z.vel);
    maxSp = Math.max(maxSp, nb.zaehler.spuren); maxR = Math.max(maxR, rg.zaehler.raketen);
  }
  zeile('Grafik: neue Netze (= Draw-Calls höchstens) | Lafetten-Instanzen | Lichter', `7 | ${g.nahabwehr.lafetten.length} | 0`,
    `${neu} | ${nb.netze[0].count} | ${zaehleLichter(szene)}`, neu === 7 && nb.netze[0].count === g.nahabwehr.lafetten.length && zaehleLichter(szene) === 0);
  zeile('Grafik läuft: Abfang-Explosionen = Abfänge | Puffs + verworfen = Stöße/Jäger | Spuren | Raketen sichtbar', '= | = | > 0 | > 0',
    `${expl}/${g.nahabwehr.zaehler.abfaenge} | ${puffs}+${nb.zaehler.puffsVerworfen}/${g.nahabwehr.zaehler.stoesse - g.nahabwehr.zaehler.abfaenge} | ${maxSp} | ${maxR}`,
    expl === g.nahabwehr.zaehler.abfaenge && puffs + nb.zaehler.puffsVerworfen === g.nahabwehr.zaehler.stoesse - g.nahabwehr.zaehler.abfaenge && maxSp > 0 && maxR > 0);
  nb.setzeEffekte(false); const p0 = puffs;
  g.befehl({ art: 'salve', anzahl: 4, abstand: 1500, peilung: 0.7, hoehe: 0 });
  for (let t = 0; t < 60 * 8; t++) { g.schritt(DT, STILL, FB); nb.nachSchritt(g); nb.aktualisiere(DT, 1); }
  g.befehl({ art: 'nahabwehr', radius: 200 }); g.schritt(DT, STILL, FB); nb.aktualisiere(DT, 1);
  const rr = nb.netze[4].geometry.parameters.radius;
  zeile('Effekte aus → keine Puffs | Radius 200 → Hülle neu (Radius = rKern + 200)', `0 | ${(g.nahabwehr.kapsel.rKern + 200).toFixed(1)}`, `${puffs - p0} | ${rr.toFixed(1)}`,
    puffs === p0 && Math.abs(rr - g.nahabwehr.kapsel.rKern - 200) < 1e-6);
}
function zaehleNetze(o) { let n = 0; o.traverse((x) => { if (x.isMesh) n++; }); return n; }
function zaehleLichter(o) { let n = 0; o.traverse((x) => { if (x.isLight) n++; }); return n; }

// ---------- 10) Form-Schiff ----------
{
  const sl = BEISPIEL_SCHIFFE[0], daten = formZuSchiff(sl);
  const form = { typ: 'test:silberlanze-nb', daten, werte: daten.werte };
  const g = leer({ form, k: 5 });
  const L = g.nahabwehr.lafetten, K = g.nahabwehr.kapsel;
  g.befehl({ art: 'salve', anzahl: 4, abstand: 2500, peilung: 1.3, hoehe: 200 });
  const r = bisFertig(g);
  zeile(`Form ${sl.name}: Lafetten | Kapsel zA/zB/rKern | Salve 4 abgefangen`, '≥ 6 | endlich | ≥ 1',
    `${L.length} | ${K.zA.toFixed(0)}/${K.zB.toFixed(0)}/${K.rKern.toFixed(1)} | ${r.abgefangen}/${r.gestartet}`,
    L.length >= 6 && [K.zA, K.zB, K.rKern].every(Number.isFinite) && r.abgefangen >= 1, true);
}

// ---------- Ausgabe ----------
console.log('\nAbfangquote (Schiff ruhig, R 120, 40 Läufe je Größe):');
console.log('Salve | gestartet | abgefangen | durch | verfehlt | Quote');
for (const t of tabelle) console.log(`${String(t.n).padStart(5)} | ${String(t.gestartet).padStart(9)} | ${String(t.abgefangen).padStart(10)} | ${String(t.durch).padStart(5)} | ${String(t.verfehlt).padStart(8)} | ${pz(t.q)}`);
console.log('');
const breite = (k) => Math.min(90, Math.max(...zeilen.map((z) => z[k].length)));
for (const z of zeilen) console.log(`${z.groesse.padEnd(breite('groesse'))} | ${z.ziel.padEnd(breite('ziel'))} | ${z.wert} | ${z.ok}`);
console.log(`\nDauer ${((performance.now() - START) / 1000).toFixed(1)} s`);
if (harte) { console.log(`${harte} harte Prüfung(en) FEHLER`); process.exit(1); }
console.log('Alle harten Prüfungen ok.');
