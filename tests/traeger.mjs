// ZWECK: Abnahme des Beispielschiffs „TR-20 Hochburg“ (Runde 39, `node tests/traeger.mjs`) — großer Träger mit zwei
//        Flugdeck-Auslegern (Hangars vorn und hinten offen), Türmen und Triebwerksblock (Protokoll R39, E-R39-1/-2).
//   Schiff: steht in BEISPIEL_SCHIFFE NACH der Silberlanze (tests/flug.mjs nimmt [0]), Silberlanze + BEISPIEL_FORMEN
//   bitgleich (FNV), flugtauglich ohne Fehler und Warnungen, Länge 550–650 m, Schwerpunkt auf der Rumpfachse,
//   Geschütz-Prüfung ohne Meldungen, 2–4 Hauptbatterien, 2–4 Zerleger am Ende der Turmliste (R40), danach 2–4 Schrotkästen (R41), Gefecht ohne stumme Türme UND jeder Turm außer Schrot feuert in 40 s (R42: Schrot gegen Raketen-Salven),
//   Rechenzeit je Gefecht-Schritt, Hangar-Tunnel durchgehend offen (Mitte leer, Wände Material), Warnrahmen als Netz,
//   verschweißt dicht, Kollisionskugeln (Anzahl, Lücke Rumpf ↔ Ausleger als Info), Modell (Draw-Calls, Dreiecke).
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
// REGEL: Budget ≤ 20 s (Verschweißen in node ~2–3 s, 40-s-Gefecht ~1 s).
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { BEISPIEL_SCHIFFE, BEISPIEL_FORMEN } from '../src/sim/form/beispiele.js';
import { normalisiere, pruefe, koerperListe } from '../src/sim/form/form.js';
import { formZuSchiff } from '../src/sim/form/bauteile.js';
import { pruefeGeschuetze } from '../src/sim/form/geschuetze.js';
import { punktInForm } from '../src/sim/form/kugeln.js';
import { erstelleGefecht } from '../src/sim/gefecht.js';
import { formGeometrie, offeneKanten } from '../src/grafik/form/schweissen.js';
import { erstelleFormSchiff } from '../src/grafik/form/schiff.js';

const START = performance.now();
const zeilen = [];
let harte = 0;
const zeile = (groesse, ziel, wert, ok, hart = true) => {
  if (!ok && hart) harte++;
  zeilen.push({ groesse, ziel, wert: String(wert), ok: ok ? 'ok' : hart ? 'FEHLER' : 'WARN' });
};
const fnv = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x.toString(16); };
const NAME = 'TR-20 Hochburg';

// ---------- Liste + unveränderte Nachbarn ----------
const idx = BEISPIEL_SCHIFFE.findIndex((f) => f.name === NAME), roh = BEISPIEL_SCHIFFE[idx];
zeile(`BEISPIEL_SCHIFFE: „${NAME}“ vorhanden, Silberlanze bleibt [0]`, 'ja | SL-01', `${roh ? 'ja' : 'nein'} | ${BEISPIEL_SCHIFFE[0]?.name}`,
  !!roh && idx > 0 && BEISPIEL_SCHIFFE[0].name === 'SL-01 Silberlanze');
// WARUM Prüfsummen: der neue Eintrag darf weder den Werkstatt-Startinhalt noch die Silberlanze verschieben (Zähler nr/bt)
const hf = fnv(JSON.stringify(BEISPIEL_FORMEN)), hs = fnv(JSON.stringify(BEISPIEL_SCHIFFE[0]));
zeile('BEISPIEL_FORMEN | Silberlanze unverändert (FNV, Stand R38)', 'f88cc380 | 894e9640', `${hf} | ${hs}`, hf === 'f88cc380' && hs === '894e9640');
if (!roh) { console.table(zeilen); process.exit(1); }

// ---------- Form + Flug ----------
const form = normalisiere(roh), daten = formZuSchiff(form);
const kopien = koerperListe(form).length;
// WARUM Spanten zählen: normalisiere() schneidet still nach GRENZEN.spanten (24) ab — ein zu fein unterteilter Körper
// (LANG in beispiele.js) wäre dann kürzer, ohne dass es auffällt (R39: Rumpf hatte 25 Spanten, endete 7 m zu früh)
const spRoh = roh.koerper.reduce((a, k) => a + k.spanten.length, 0), spForm = form.koerper.reduce((a, k) => a + k.spanten.length, 0);
const spMax = Math.max(...roh.koerper.map((k) => k.spanten.length));
zeile('Körper | mit Spiegelkopien | Bauteile | Spanten (meiste je Körper)', '≤ 64 | Info | ≤ 96 | alle (≤ 24)',
  `${form.koerper.length} | ${kopien} | ${form.bauteile.length} | ${spForm} von ${spRoh} (${spMax})`,
  form.koerper.length <= 64 && form.bauteile.length <= 96 && roh.koerper.length === form.koerper.length && spForm === spRoh && spMax <= 24);
const wm = pruefe(form).filter((m) => m.code !== 'kein_punkt'); // WARUM ohne kein_punkt: Schiffe haben keine Werft-Andockpunkte
zeile('Werkstatt-Prüfung (ohne kein_punkt)', '0', wm.length ? wm.map((m) => m.code + ':' + m.id).join(', ') : '0', wm.length === 0);
const fFlug = daten.meldungen.filter((m) => m.stufe === 'fehler'), wFlug = daten.meldungen.filter((m) => m.stufe !== 'fehler');
zeile('formZuSchiff: flugtauglich | Warnungen', 'true | 0', `${daten.flugtauglich} | ${wFlug.length}${daten.meldungen.length ? ' — ' + daten.meldungen.map((m) => m.code).join(', ') : ''}`,
  daten.flugtauglich === true && fFlug.length === 0 && wFlug.length === 0);
zeile('Kennung | Name (HUD)', 'TR-20 | HOCHBURG', `${daten.kennung} | ${daten.name}`, daten.kennung === 'TR-20' && daten.name === 'HOCHBURG');
zeile('Länge (Bugspitze → Heck der Gondeln)', '550–650 m', daten.laenge.toFixed(1) + ' m', daten.laenge >= 550 && daten.laenge <= 650);
const plus = koerperListe(form).filter((x) => x.k.op === 'plus');
let bx = 0, by = 0;
for (const { k, lage } of plus) for (const s of k.spanten) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  const S = lage.spiegel ?? [1, 1, 1];
  bx = Math.max(bx, Math.abs(S[0] * ((s.x ?? 0) + lage.t[0] + sx * s.b / 2))); by = Math.max(by, Math.abs(S[1] * ((s.y ?? 0) + lage.t[1] + sy * s.h / 2)));
}
zeile('Breite (über die Ausleger) | Höhe', 'Info', `${(2 * bx).toFixed(0)} m | ${(2 * by).toFixed(0)} m`, true);
zeile('Masse | Schub | aVor | vMax | hpMax', 'Info', `${Math.round(daten.masse)} t | ${daten.schub} kN | ${daten.werte.aVor} m/s² | ${daten.werte.vMax} m/s | ${daten.werte.hpMax}`, true);
// WARUM |y| < 0,25 m statt 1e-6: Deckboden-Mittellinie (Minus, nur unten im Tunnel) verschiebt den Schwerpunkt um ~1 mm;
// flug.js warnt erst ab EICHUNG.versatzHebel = 0,25 m
zeile('Schwerpunkt auf der Rumpfachse (|x| | |y|)', '< 1e-6 | < 0,25 m', `${Math.abs(daten.schwerpunkt[0])} | ${Math.abs(daten.schwerpunkt[1])}`,
  Math.abs(daten.schwerpunkt[0]) < 1e-6 && Math.abs(daten.schwerpunkt[1]) < 0.25);

// ---------- Geschütze ----------
const geMeld = pruefeGeschuetze(form);
zeile('pruefeGeschuetze: Meldungen', '0', geMeld.length ? geMeld.map((m) => m.stufe + ' ' + m.code + ':' + m.bauteil).join(', ') : '0', geMeld.length === 0);
// R40: typ 'zerleger' eigene Klasse — WARUM vor der Größe: s 1,2 hätte ihn sonst als Flak-Gatling gezählt
// R41: typ 'schrot' ebenfalls eigene Klasse (s 1,0 zählte sonst als Flak-Gatling)
const art = (t) => (t.typ === 'schwer' ? 'schwer' : t.typ === 'zerleger' ? 'zerleger' : t.typ === 'schrot' ? 'schrot' : t.s < 1 ? 'pdc' : 'flak');
const n = { schwer: 0, flak: 0, pdc: 0, zerleger: 0, schrot: 0 }; for (const t of daten.tuerme) n[art(t)]++;
zeile('Türme: Hauptbatterie | Flak-Gatling | PDC | Zerleger | Schrot', '2–4 | ≥ 8 | ≥ 8 | 2–4 | 2–4', `${n.schwer} | ${n.flak} | ${n.pdc} | ${n.zerleger} | ${n.schrot} (gesamt ${daten.tuerme.length})`,
  n.schwer >= 2 && n.schwer <= 4 && n.flak >= 8 && n.pdc >= 8 && n.zerleger >= 2 && n.zerleger <= 4 && n.schrot >= 2 && n.schrot <= 4);
// R40: Zerleger stehen HINTER allen alten Türmen (Turmnummer = Index; alte Nummern bleiben); R41: die Schrotkästen
// HINTER den Zerlegern. Erwartete Reihenfolge der Klassen: alte Türme, dann Zerleger, dann Schrot.
const klasse = (t) => (t.typ === 'schrot' ? 2 : t.typ === 'zerleger' ? 1 : 0);
const ersterZ = daten.tuerme.findIndex((t) => t.typ === 'zerleger'), ersterS = daten.tuerme.findIndex((t) => t.typ === 'schrot');
const geordnet = daten.tuerme.every((t, i) => i === 0 || klasse(daten.tuerme[i - 1]) <= klasse(t));
const sollZ = daten.tuerme.length - n.schrot - n.zerleger, sollS = daten.tuerme.length - n.schrot;
zeile('Zerleger, dann Schrot am Ende der Turmliste (alte Turmnummern bleiben)', `ab ${sollZ} | ab ${sollS}`, `ab ${ersterZ} | ab ${ersterS}`, geordnet && ersterZ === sollZ && ersterS === sollS);
const haupt = daten.duesen.filter((d) => d.art === 'haupt').length, steuer = daten.duesen.filter((d) => d.art === 'steuer').length;
zeile('Haupttriebwerke | Manöverdüsen', '≥ 8 | ≥ 4', `${haupt} | ${steuer}`, haupt >= 8 && steuer >= 4);

// ---------- Gefecht ----------
const g = erstelleGefecht({ typ: 'form:TR-20', daten, werte: daten.werte });
zeile('erstelleGefecht: stumme Türme | kleinstes Schussfeld', '0 | > 0', `${g.stumm.length} von ${g.lafetten.length} | ${(Math.min(...g.schussfeld) * 100).toFixed(0)} %`,
  g.stumm.length === 0 && g.lafetten.length === daten.tuerme.length);
const feldZ = daten.tuerme.map((t, i) => (t.typ === 'zerleger' ? g.schussfeld[i] : Infinity)), minZ = Math.min(...feldZ);
zeile('R40: kleinstes Schussfeld eines Zerlegers', '≥ 50 %', `${(minZ * 100).toFixed(0)} %`, minZ >= 0.5 && minZ !== Infinity);
// R41: Schussfeld je Schrotkasten (erstelleGefecht, Gier × Nick in den Turm-Grenzen ohne Rumpf-Sperre-Treffer)
const feldS = daten.tuerme.map((t, i) => (t.typ === 'schrot' ? g.schussfeld[i] : null)).filter((x) => x !== null);
zeile('R41: Schussfeld je Schrotkasten', 'je ≥ 50 %', feldS.map((x) => (x * 100).toFixed(0) + ' %').join(' | '), feldS.length > 0 && feldS.every((x) => x >= 0.5));
// 40 s Gefecht wie tests/silberlanze.mjs; Zeit je Schritt über alle 2400 Schritte (inkl. Anflug ohne Feuer)
const fb = { modus: 'sperrfeuer', feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const SCHRITTE = 2400, t0 = performance.now();
let spitze = 0;
const mitZiel = new Int32Array(g.flak.tuerme.length); // R46: Takte mit KI-Ziel je Turm (Gatling-Zeile unten)
for (let k = 0; k < SCHRITTE; k++) {
  const a = performance.now();
  g.schritt(1 / 60, { hebel: k < 120 ? 1 : 0, gieren: 0 }, fb);
  spitze = Math.max(spitze, performance.now() - a);
  for (let i = 0; i < mitZiel.length; i++) if (g.ki.befehle[i].zielId != null) mitZiel[i]++;
}
const msSchritt = (performance.now() - t0) / SCHRITTE;
// R42: Schrot-Türme ausgenommen — WARUM: sie feuern seit R42 nur noch auf ein eigenes Ziel in/vor der Blase (Vorhalt +
// Fächer); im 40-s-Jägergefecht kommt keins in die Blase der Hochburg, also schweigen sie gewollt. Eigene Zeile mit Raketen.
// R46 Prüfer: Gatlings ebenfalls ausgenommen. WARUM: seit R43 schießen sie nur Vollgeschosse und damit immer im
// Zielfeuer (gefecht.js gatlingModus), dort höchstens KI_TURM.maxJeZiel = 2 Türme je Ziel — bei wenigen Jägern bekommen
// 20 der 34 Gatlings der Hochburg in 40 s kein Ziel (gemessen: alle stillen mit 0 Ziel-Takten). Stattdessen: jede
// Gatling, die ≥ 60 Takte ein Ziel hatte, hat gefeuert (Ziel ohne Schuss wäre ein echter Fehler).
const istS = (i) => daten.tuerme[i].typ === 'schrot', istG = (i) => !!g.flak.tuerme[i].gatling;
const nS = daten.tuerme.filter((t) => t.typ === 'schrot').length;
const nAnd = g.flak.tuerme.filter((t, i) => !istS(i) && !istG(i)).length;
const still = g.flak.tuerme.map((t, i) => ((t.schuesse ?? 0) > 0 || istS(i) || istG(i) ? -1 : i)).filter((i) => i >= 0);
zeile('Gefecht 40 s: Türme ohne Schrot und Gatling, die feuerten', `${nAnd} von ${nAnd}`,
  `${nAnd - still.length} von ${nAnd}${still.length ? ' — still: ' + still.join(', ') : ''}`, still.length === 0);
const gat = g.flak.tuerme.map((t, i) => i).filter(istG), gFeuer = gat.filter((i) => (g.flak.tuerme[i].schuesse ?? 0) > 0);
const gStumm = gat.filter((i) => mitZiel[i] >= 60 && !((g.flak.tuerme[i].schuesse ?? 0) > 0));
zeile('R43: Gatlings im Zielfeuer: gefeuert | mit Ziel (≥ 60 Takte) ohne Schuss', `> 0 | 0`,
  `${gFeuer.length} von ${gat.length} | ${gStumm.length}${gStumm.length ? ' (' + gStumm.join(', ') + ')' : ''}`, gFeuer.length > 0 && gStumm.length === 0);
zeile('Gefecht 40 s: Schüsse | Abschüsse | Prüfsumme endlich', '> 0 | Info | ja', `${g.zaehler.schuesse} | ${g.zaehler.abschuesse} | ${Number.isFinite(g.pruefsumme()) ? 'ja' : 'nein'}`,
  g.zaehler.schuesse > 0 && Number.isFinite(g.pruefsumme()));
// R42: jeder Schrotkasten feuert, wenn Raketen auf die Hochburg zufliegen — 8 Salven à 6 aus 1,5 km (4 Peilungen × oben/
// unten, je 5 s), Wellen aus, ohne Steuerung
{
  const gs = erstelleGefecht({ typ: 'form:TR-20', daten, werte: daten.werte }), STILL = { hebel: 0 };
  gs.befehl({ art: 'wellen', an: false }); gs.schritt(1 / 60, STILL, fb); gs.befehl({ art: 'leeren' }); gs.schritt(1 / 60, STILL, fb);
  for (const peil of [0, 1.6, 3.1, 4.7]) for (const h of [600, -600]) {
    gs.befehl({ art: 'salve', anzahl: 6, abstand: 1500, peilung: peil, hoehe: h });
    for (let k = 0; k < 300; k++) gs.schritt(1 / 60, STILL, fb);
  }
  const sStill = gs.flak.tuerme.map((t, i) => (istS(i) && !((t.schuesse ?? 0) > 0) ? i : -1)).filter((i) => i >= 0);
  zeile('R42: Schrotkästen, die auf Raketen-Salven feuerten (8 Salven, 4 Peilungen × oben/unten)', `${nS} von ${nS}`,
    `${nS - sStill.length} von ${nS}${sStill.length ? ' — still: ' + sStill.join(', ') : ''}`, nS > 0 && sStill.length === 0);
}
zeile('Rechenzeit Gefecht-Schritt: Mittel | Spitze (node)', '≤ 1 ms | Info', `${msSchritt.toFixed(3)} ms | ${spitze.toFixed(1)} ms`, msSchritt <= 1, false);

// ---------- Hangars ----------
const liste = koerperListe(form);
const POD = 72;
let leer = 0, wand = 0, proben = 0;
// Mittellinie des Tunnels von vor dem Heckmaul bis vor das Bugmaul: überall leer → vorn und hinten offen
for (let z = -160; z <= 125; z += 1) { proben++; if (!punktInForm(null, [POD, 0, z], liste) && !punktInForm(null, [-POD, 0, z], liste)) leer++; }
// Decke und Boden des Tunnels sind Material (Hangar im Kasten, nicht nur ein Schlitz)
for (let z = -130; z <= 95; z += 5) for (const y of [-6, 6]) if (punktInForm(null, [POD, y, z], liste)) wand++;
zeile('Flugdeck-Tunnel: Mittellinie leer (z −160 … 125) | Decke + Boden Material', `${proben} | 92`, `${leer} | ${wand}`, leer === proben && wand === 92);

// ---------- Verschweißen + Modell ----------
// WARUM erster Versuch ohne Wiederholung: die Grafik (src/grafik/form/schiff.js) verschweißt mit { pruefen: false } —
// nur Versuch 0 wird je gezeigt, also muss genau der dicht sein (Wiederholungen mit anderen Zugaben gibt es dort nicht)
const tw = performance.now(), geo = formGeometrie(form, { pruefen: false }), msSchweiss = performance.now() - tw;
const dicht = offeneKanten(geo);
const tri = (gg) => (gg ? (gg.index?.count ?? gg.attributes.position.count) / 3 : 0);
zeile('Verschweißt (Versuch 0 wie im Spiel): offene Kanten | Flächenschluss', '0 | < 1e-6', `${dicht.kanten} (${(dicht.laenge * 100).toFixed(0)} cm) | ${dicht.flaeche.toExponential(1)}`,
  dicht.kanten === 0 && dicht.flaeche < 1e-6);
zeile('Warnrahmen (warn) | Schacht (schacht): Dreiecke', '> 0 | > 0', `${tri(geo.warn)} | ${tri(geo.schacht)}`, tri(geo.warn) > 0 && tri(geo.schacht) > 0);
const dreieckeHuelle = Object.values(geo).reduce((a, gg) => a + tri(gg), 0);
zeile('Verschweißen in node (≈ Ladezeit der Hülle) | Dreiecke der Hülle', '≤ 2000 ms | Info', `${msSchweiss.toFixed(0)} ms | ${dreieckeHuelle}`, msSchweiss <= 2000, false);
const mats = new Proxy({}, { get: (z, k) => (z[k] ??= new THREE.MeshStandardMaterial()) });
const modell = erstelleFormSchiff(null, daten, { mats, effekte: false });
let dreiecke = 0; modell.gruppe.traverse((o) => { if (o.isMesh) dreiecke += tri(o.geometry); });
zeile('Modell: Draw-Calls inkl. Schatten | Dreiecke | Türme', 'Info | Info | = Türme', `${modell.drawCalls} | ${Math.round(dreiecke)} | ${modell.tuerme.length}`, modell.tuerme.length === daten.tuerme.length);

// ---------- Kollisionskugeln ----------
const ku = daten.kugeln, v = daten.versatz;
const inKugel = (p) => ku.some((k) => Math.hypot(p[0] + v[0] - k.x, p[1] + v[1] - k.y, p[2] + v[2] - k.z) <= k.r);
zeile('Kugeln: Anzahl | größter Radius', '≤ 48 | Info', `${ku.length} | ${Math.max(...ku.map((k) => k.r)).toFixed(0)} m`, ku.length <= 48);
// Deckung der Ober-/Unterseite (Höhenfeld des Gefechts, Schiffs-Koordinaten, 1 cm unter der Haut). WARN statt FEHLER:
// kugeln.js deckt nur die Oberflächenpunkte jeder Zelle — nahe den Zellgrenzen (hier x = 0, die Rumpf-Mittellinie)
// bleiben Lücken; die Silberlanze hat das auch (Messung R39: 97,5 % ihres Materials gedeckt). Wunsch im Bericht.
const hfeld = g.hoehenfeld;
let haut = 0, hautDrin = 0, mitte = 0, mitteDrin = 0;
for (let k = 0; k < hfeld.nz; k++) for (let i = 0; i < hfeld.nx; i++) for (const o of [true, false]) {
  const y = (o ? hfeld.oben : hfeld.unten)[k * hfeld.nx + i]; if (!Number.isFinite(y)) continue;
  const x = hfeld.x0 + i * hfeld.zelle, z = hfeld.z0 + k * hfeld.zelle, p = [x, y - (o ? 1 : -1) * (0.5 + 0.01), z];
  const drin = ku.some((q) => Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) <= q.r);
  haut++; if (drin) hautDrin++;
  if (Math.abs(x) < 3) { mitte++; if (drin) mitteDrin++; }
}
zeile('Kugeln decken Ober-/Unterseite: alle | Mittellinie |x| < 3 m', '≥ 99 % | ≥ 99 %', `${(100 * hautDrin / haut).toFixed(1)} % | ${(100 * mitteDrin / mitte).toFixed(1)} %`,
  hautDrin / haut >= 0.99 && mitteDrin / mitte >= 0.99, false);
// Lücke zwischen Rumpf und Ausleger (zwischen zwei Stegen): kein Material, aber von Kugeln gedeckt? (Info — kugeln.js
// teilt nur die zwei längsten Achsen; Folge: Felsen und Schüsse prallen in der Lücke schon ab)
const luecke = [];
for (let z = -80; z <= 50; z += 10) for (let x = 30; x <= 50; x += 5) { const p = [x, 0, z]; if (!punktInForm(null, p, liste)) luecke.push(inKugel(p)); }
zeile('Lücke Rumpf ↔ Ausleger: Proben in einer Kugel', 'Info', `${luecke.filter(Boolean).length} von ${luecke.length}`, true, false);

const dauer = (performance.now() - START) / 1000;
zeile('Dauer der ganzen Datei', '≤ 20 s', `${dauer.toFixed(1)} s`, dauer <= 20, false);
console.table(zeilen);
console.log(harte ? `${harte} FEHLER` : 'Alle harten Prüfungen ok.');
process.exit(harte ? 1 : 0);
