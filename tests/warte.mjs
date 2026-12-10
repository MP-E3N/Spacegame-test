// ZWECK: Abnahme des Beispielschiffs „TR-30 Warte“ (Runde 47, `node tests/warte.mjs`) — Träger mit hohem Brückenturm
//        (Entwurf .claude/team/protokolle/r47-entwurf/traeger.md, Nutzer-Wahl: Turm mittig im hinteren Drittel, 480 m,
//        Brücke V2 „Kommandokanzel“, Turm vorerst Kulisse).
//   Schiff: steht in BEISPIEL_SCHIFFE NACH Silberlanze und Hochburg, alle Nachbarn bitgleich (FNV), flugtauglich ohne
//   Fehler und Warnungen (Schub auf Schwerpunkthöhe), Länge 450–520 m, 34 Türme ohne Prüf-Meldungen, kein Turm mittig
//   hinter dem Brückenturm, Gefecht ohne stumme Türme (Gatling-Logik wie tests/traeger.mjs seit R46), Schrot auf Salven,
//   Startgraben/Bugtunnel offen, Seitenhangars offen.
//   Brücke (Schnittstelle PL R47): daten.bruecke = { pos, blick } nach dem Schwerpunkt-Versatz, Anker im Turmkopf,
//   modell.bruecke gleich, modell.turmkopf = eigene Gruppe (wenige Netze, Glas ohne Schatten), Schiffe ohne Anker → null.
//   Sicht: Strahlen aus Kapitäns- und Navigatorauge durch die Glasfront (Setbauer V2) treffen ohne Turmkopf nur Deck,
//   Graben oder Türme — nie Turm, Mast oder Sockel; Gegenprobe Mast. Kugeln decken den Turm, Verschweißen dicht (Versuch 0,
//   Rumpf UND Turmkopf getrennt wie im Spiel), Draw-Calls gegen die Hochburg.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
// REGEL: Budget ≤ 25 s. Schiffs-Lokal = Form + versatz (Ursprung im Schwerpunkt).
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
const NAME = 'TR-30 Warte';
const f2 = (v) => v.map((x) => x.toFixed(2)).join(', ');

// ---------- Liste + unveränderte Nachbarn ----------
const idx = BEISPIEL_SCHIFFE.findIndex((f) => f.name === NAME), roh = BEISPIEL_SCHIFFE[idx];
zeile(`BEISPIEL_SCHIFFE: „${NAME}“ vorhanden, nach Silberlanze + Hochburg`, '2 | SL-01, TR-20', `${idx} | ${BEISPIEL_SCHIFFE[0]?.name}, ${BEISPIEL_SCHIFFE[1]?.name}`,
  idx === 2 && BEISPIEL_SCHIFFE[0].name === 'SL-01 Silberlanze' && BEISPIEL_SCHIFFE[1].name === 'TR-20 Hochburg');
// WARUM Prüfsummen: der neue Eintrag darf weder den Werkstatt-Startinhalt noch die alten Schiffe verschieben (Zähler nr/bt)
const hf = fnv(JSON.stringify(BEISPIEL_FORMEN)), hs = fnv(JSON.stringify(BEISPIEL_SCHIFFE[0])), hh = fnv(JSON.stringify(BEISPIEL_SCHIFFE[1]));
zeile('BEISPIEL_FORMEN | Silberlanze | Hochburg unverändert (FNV, Stand R46)', 'f88cc380 | 894e9640 | 2d29e560', `${hf} | ${hs} | ${hh}`,
  hf === 'f88cc380' && hs === '894e9640' && hh === '2d29e560');
if (!roh) { console.table(zeilen); process.exit(1); }

// ---------- Form + Flug ----------
const form = normalisiere(roh), daten = formZuSchiff(form), v = daten.versatz;
const spRoh = roh.koerper.reduce((a, k) => a + k.spanten.length, 0), spForm = form.koerper.reduce((a, k) => a + k.spanten.length, 0);
const spMax = Math.max(...roh.koerper.map((k) => k.spanten.length));
zeile('Körper | Bauteile | Spanten (meiste je Körper)', '≤ 64 | ≤ 96 | alle (≤ 24)', `${form.koerper.length} | ${form.bauteile.length} | ${spForm} von ${spRoh} (${spMax})`,
  form.koerper.length <= 64 && form.bauteile.length <= 96 && roh.koerper.length === form.koerper.length && spForm === spRoh && spMax <= 24);
const nTeil = (t) => form.koerper.filter((k) => k.teil === t).length;
zeile('Körper mit teil: Turmkopf | übriger Turm (normalisiere hält das Feld)', '≥ 1 | ≥ 1', `${nTeil('kopf')} | ${nTeil('turm')}`, nTeil('kopf') >= 1 && nTeil('turm') >= 1);
const wm = pruefe(form).filter((m) => m.code !== 'kein_punkt');
zeile('Werkstatt-Prüfung (ohne kein_punkt)', '0', wm.length ? wm.map((m) => m.code + ':' + m.id).join(', ') : '0', wm.length === 0);
const wFlug = daten.meldungen.filter((m) => m.stufe !== 'fehler');
zeile('formZuSchiff: flugtauglich | Warnungen', 'true | 0', `${daten.flugtauglich} | ${wFlug.length}${daten.meldungen.length ? ' — ' + daten.meldungen.map((m) => m.code).join(', ') : ''}`,
  daten.flugtauglich === true && daten.meldungen.length === 0);
zeile('Kennung | Name (HUD)', 'TR-30 | WARTE', `${daten.kennung} | ${daten.name}`, daten.kennung === 'TR-30' && daten.name === 'WARTE');
zeile('Länge (Bugspitze → Heckblock)', '450–520 m', daten.laenge.toFixed(1) + ' m', daten.laenge >= 450 && daten.laenge <= 520);
zeile('Masse | Schub | aVor | vMax | hpMax', 'Info', `${Math.round(daten.masse)} t | ${daten.schub} kN | ${daten.werte.aVor} m/s² | ${daten.werte.vMax} m/s | ${daten.werte.hpMax}`, true);
// Schubpunkt: Mittel der Haupttriebwerke (gleich groß) liegt im Schiffs-Lokal auf der Schwerpunkthöhe (Ursprung)
const haupt = daten.duesen.filter((d) => d.art === 'haupt'), steuer = daten.duesen.filter((d) => d.art === 'steuer');
const schubY = haupt.reduce((a, d) => a + d.y, 0) / haupt.length, schubX = haupt.reduce((a, d) => a + d.x, 0) / haupt.length;
zeile('Schubpunkt neben dem Schwerpunkt (|x| | |y|) · Haupttriebwerke | Manöverdüsen', '< 0,25 m · ≥ 12 | ≥ 4',
  `${Math.abs(schubX).toFixed(3)} | ${Math.abs(schubY).toFixed(3)} m · ${haupt.length} | ${steuer.length}`,
  Math.abs(schubX) < 0.25 && Math.abs(schubY) < 0.25 && haupt.length >= 12 && steuer.length >= 4);

// ---------- Geschütze ----------
const geMeld = pruefeGeschuetze(form);
zeile('pruefeGeschuetze: Meldungen', '0', geMeld.length ? geMeld.map((m) => m.stufe + ' ' + m.code + ':' + m.bauteil).join(', ') : '0', geMeld.length === 0);
const art = (t) => (t.typ === 'schwer' ? 'schwer' : t.typ === 'zerleger' ? 'zerleger' : t.typ === 'schrot' ? 'schrot' : t.s < 1 ? 'pdc' : 'flak');
const n = { schwer: 0, flak: 0, pdc: 0, zerleger: 0, schrot: 0 }; for (const t of daten.tuerme) n[art(t)]++;
zeile('Türme: Hauptbatterie | Flak | PDC | Zerleger | Schrot (Entwurf)', '4 | 10 | 12 | 4 | 4 = 34', `${n.schwer} | ${n.flak} | ${n.pdc} | ${n.zerleger} | ${n.schrot} = ${daten.tuerme.length}`,
  n.schwer === 4 && n.flak === 10 && n.pdc === 12 && n.zerleger === 4 && n.schrot === 4);
const klasse = (t) => (t.typ === 'schrot' ? 2 : t.typ === 'zerleger' ? 1 : 0);
zeile('Reihenfolge wie Hochburg: übrige, dann Zerleger, dann Schrot', 'ja', daten.tuerme.every((t, i) => !i || klasse(daten.tuerme[i - 1]) <= klasse(t)) ? 'ja' : 'nein',
  daten.tuerme.every((t, i) => !i || klasse(daten.tuerme[i - 1]) <= klasse(t)));
// Entwurf: kein Turm auf der Mittellinie hinter dem Brückenturm (er sperrte dort ±15° geradeaus) — Turmdach-Schrot zählt nicht
const ANKER = roh.bruecke.pos;
const hinter = daten.tuerme.filter((t) => t.oben && Math.abs(t.x) < 6 && t.z - v[2] < -131 && t.y - v[1] < 40);
zeile('Türme oben mittig (|x| < 6) hinter dem Turmsockel (z < −131)', '0', hinter.length, hinter.length === 0);

// ---------- Gefecht ----------
const g = erstelleGefecht({ typ: 'form:TR-30', daten, werte: daten.werte });
zeile('erstelleGefecht: stumme Türme | kleinstes Schussfeld', '0 | > 0', `${g.stumm.length} von ${g.lafetten.length} | ${(Math.min(...g.schussfeld) * 100).toFixed(0)} %`,
  g.stumm.length === 0 && g.lafetten.length === daten.tuerme.length);
const feld = (typ) => daten.tuerme.map((t, i) => (t.typ === typ ? g.schussfeld[i] : null)).filter((x) => x !== null);
zeile('Schussfeld je Zerleger | je Schrotkasten', 'je ≥ 50 %', `${feld('zerleger').map((x) => (x * 100).toFixed(0)).join('/')} | ${feld('schrot').map((x) => (x * 100).toFixed(0)).join('/')} %`,
  [...feld('zerleger'), ...feld('schrot')].every((x) => x >= 0.5));
const fb = { modus: 'sperrfeuer', feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const SCHRITTE = 2400, t0 = performance.now();
const mitZiel = new Int32Array(g.flak.tuerme.length);
for (let k = 0; k < SCHRITTE; k++) {
  g.schritt(1 / 60, { hebel: k < 120 ? 1 : 0, gieren: 0 }, fb);
  for (let i = 0; i < mitZiel.length; i++) if (g.ki.befehle[i].zielId != null) mitZiel[i]++;
}
const msSchritt = (performance.now() - t0) / SCHRITTE;
// Wie tests/traeger.mjs (R42/R46): Schrot schießt nur auf Ziele in der Blase, Gatlings nur im Zielfeuer (maxJeZiel 2) —
// beide ausgenommen; jede Gatling, die ≥ 60 Takte ein Ziel hatte, muss gefeuert haben.
const istS = (i) => daten.tuerme[i].typ === 'schrot', istG = (i) => !!g.flak.tuerme[i].gatling;
const nAnd = g.flak.tuerme.filter((t, i) => !istS(i) && !istG(i)).length;
const still = g.flak.tuerme.map((t, i) => ((t.schuesse ?? 0) > 0 || istS(i) || istG(i) ? -1 : i)).filter((i) => i >= 0);
zeile('Gefecht 40 s: Türme ohne Schrot und Gatling, die feuerten', `${nAnd} von ${nAnd}`, `${nAnd - still.length} von ${nAnd}${still.length ? ' — still: ' + still.join(', ') : ''}`, still.length === 0 && nAnd > 0);
const gat = g.flak.tuerme.map((t, i) => i).filter(istG), gFeuer = gat.filter((i) => (g.flak.tuerme[i].schuesse ?? 0) > 0);
const gStumm = gat.filter((i) => mitZiel[i] >= 60 && !((g.flak.tuerme[i].schuesse ?? 0) > 0));
zeile('Gatlings im Zielfeuer: gefeuert | mit Ziel (≥ 60 Takte) ohne Schuss', '> 0 | 0', `${gFeuer.length} von ${gat.length} | ${gStumm.length}`, gFeuer.length > 0 && gStumm.length === 0);
zeile('Gefecht 40 s: Schüsse | Abschüsse | Prüfsumme endlich', '> 0 | Info | ja', `${g.zaehler.schuesse} | ${g.zaehler.abschuesse} | ${Number.isFinite(g.pruefsumme()) ? 'ja' : 'nein'}`,
  g.zaehler.schuesse > 0 && Number.isFinite(g.pruefsumme()));
{
  const gs = erstelleGefecht({ typ: 'form:TR-30', daten, werte: daten.werte }), STILL = { hebel: 0 };
  gs.befehl({ art: 'wellen', an: false }); gs.schritt(1 / 60, STILL, fb); gs.befehl({ art: 'leeren' }); gs.schritt(1 / 60, STILL, fb);
  for (const peil of [0, 1.6, 3.1, 4.7]) for (const h of [600, -600]) {
    gs.befehl({ art: 'salve', anzahl: 6, abstand: 1500, peilung: peil, hoehe: h });
    for (let k = 0; k < 300; k++) gs.schritt(1 / 60, STILL, fb);
  }
  const nS = n.schrot, sStill = gs.flak.tuerme.map((t, i) => (istS(i) && !((t.schuesse ?? 0) > 0) ? i : -1)).filter((i) => i >= 0);
  zeile('Schrotkästen, die auf Raketen-Salven feuerten (8 Salven)', `${nS} von ${nS}`, `${nS - sStill.length} von ${nS}${sStill.length ? ' — still: ' + sStill.join(', ') : ''}`, sStill.length === 0);
}
zeile('Rechenzeit Gefecht-Schritt: Mittel (node)', '≤ 1 ms', `${msSchritt.toFixed(3)} ms`, msSchritt <= 1, false);

// ---------- Hangars (Form-Koordinaten) ----------
const liste = koerperListe(form), drin = (p) => punktInForm(null, p, liste);
let leer = 0, proben = 0, boden = 0;
for (let z = -55; z <= 249; z += 1) { proben++; if (!drin([0, 8, z]) && !drin([6, 8, z]) && !drin([-6, 8, z])) leer++; if (drin([0, 4, z])) boden++; }
const dach = [205, 220, 235, 245].filter((z) => drin([0, 11.5, z])).length;
zeile('Startgraben + Bugtunnel: Mitte leer (z −55 … 249) | Boden Material | Tunnel-Dach', `${proben} | ${proben} | 4`, `${leer} | ${boden} | ${dach}`, leer === proben && boden === proben && dach === 4);
let sh = 0; for (let z = -38; z <= 18; z += 2) for (const x of [44, -44]) if (!drin([x, 0, z]) && drin([x, 8, z]) && drin([x, -8, z])) sh++;
zeile('Seitenhangars Bb/Stb offen (Decke + Boden Material)', '58', sh, sh === 58);

// ---------- Brückenanker ----------
const bd = daten.bruecke;
const sollPos = ANKER.map((x, i) => x + v[i]);
zeile('daten.bruecke.pos = Anker + versatz (Schiffs-Lokal) | blick', `${f2(sollPos)} | 0,0,1`, bd ? `${f2(bd.pos)} | ${bd.blick.join(',')}` : 'null',
  !!bd && bd.pos.every((x, i) => Math.abs(x - sollPos[i]) < 1e-9) && bd.blick.join(',') === '0,0,1');
const kopfListe = koerperListe({ ...form, koerper: form.koerper.filter((k) => k.teil === 'kopf') });
const ankerDrin = [[0, 0.1, 0], [0, 2.3, -2], [0, 2, 4]].map((d) => ANKER.map((x, i) => x + d[i])).filter((p) => punktInForm(null, p, kopfListe)).length;
zeile('Anker, Kapitänsauge, Navigator-Pult liegen im Turmkopf-Volumen', '3 von 3', `${ankerDrin} von 3`, ankerDrin === 3);
const hb = formZuSchiff(BEISPIEL_SCHIFFE[1]);
zeile('Schiff ohne Anker (Hochburg): daten.bruecke', 'null', String(hb.bruecke), hb.bruecke === null);

// ---------- Verschweißen (wie im Spiel: Rumpf und Turmkopf getrennt, Versuch 0) ----------
const ohneKopf = { ...form, koerper: form.koerper.filter((k) => k.teil !== 'kopf') }, nurKopf = { ...form, koerper: form.koerper.filter((k) => k.teil === 'kopf') };
const tw = performance.now(), geoR = formGeometrie(ohneKopf, { pruefen: false }), geoK = formGeometrie(nurKopf, { pruefen: false }), msSchweiss = performance.now() - tw;
const dR = offeneKanten(geoR), dK = offeneKanten(geoK), dG = offeneKanten(formGeometrie(form, { pruefen: false }));
zeile('Verschweißt (Versuch 0): offene Kanten Rumpf | Turmkopf | ganze Form (Werkstatt)', '0 | 0 | 0', `${dR.kanten} | ${dK.kanten} | ${dG.kanten}`, dR.kanten === 0 && dK.kanten === 0 && dG.kanten === 0);
const tri = (gg) => (gg ? (gg.index?.count ?? gg.attributes.position.count) / 3 : 0);
zeile('Turmkopf: Glas | Rahmen (dunkel) Dreiecke · Glas nur im Kopf', '> 0 | > 0 · 0 im Rumpf', `${tri(geoK.glas)} | ${tri(geoK.dunkel)} · ${tri(geoR.glas)}`, tri(geoK.glas) > 0 && tri(geoK.dunkel) > 0 && !geoR.glas);
zeile('Verschweißen Rumpf + Kopf in node | Dreiecke', '≤ 2000 ms | Info', `${msSchweiss.toFixed(0)} ms | ${Object.values(geoR).reduce((a, x) => a + tri(x), 0) + Object.values(geoK).reduce((a, x) => a + tri(x), 0)}`, msSchweiss <= 2000, false);

// ---------- Modell ----------
const mats = new Proxy({}, { get: (z, k) => (z[k] ??= new THREE.MeshStandardMaterial()) });
const modell = erstelleFormSchiff(null, daten, { mats, effekte: false });
const tk = modell.turmkopf, tkNetze = tk ? tk.children.filter((o) => o.isMesh) : [];
zeile('modell.bruecke = daten.bruecke | turmkopf: Gruppe im Modell, Netze (Glas ohne Schatten)', 'gleich | ja, ≤ 4 (glas: nein)',
  `${JSON.stringify(modell.bruecke) === JSON.stringify(bd) ? 'gleich' : 'ANDERS'} | ${tk?.isGroup && tk.parent === modell.gruppe ? 'ja' : 'nein'}, ${tkNetze.length} (${tkNetze.map((m) => m.name.replace('turmkopf-', '') + (m.castShadow ? '' : '·ohne Schatten')).join(', ')})`,
  JSON.stringify(modell.bruecke) === JSON.stringify(bd) && tk?.isGroup && tk.parent === modell.gruppe && tkNetze.length >= 2 && tkNetze.length <= 4
  && tkNetze.some((m) => m.name === 'turmkopf-glas' && !m.castShadow));
const kb = new THREE.Box3().setFromObject(tk), ap = new THREE.Vector3(...bd.pos);
zeile('Turmkopf-Box (Schiffs-Lokal) enthält den Anker | Maße', 'ja | ≈ 17 × 5,5 × 13 m', `${kb.containsPoint(ap) ? 'ja' : 'nein'} | ${(kb.max.x - kb.min.x).toFixed(1)} × ${(kb.max.y - kb.min.y).toFixed(1)} × ${(kb.max.z - kb.min.z).toFixed(1)} m`,
  kb.containsPoint(ap));
const mh = erstelleFormSchiff(null, hb, { mats, effekte: false });
zeile('Hochburg-Modell: turmkopf | bruecke', 'null | null', `${mh.turmkopf} | ${mh.bruecke}`, mh.turmkopf === null && mh.bruecke === null);
// Ziel ≤ 280 Draw-Calls bei Hochburg 332 (Browser-Messung bildzeit) — hier gleiche Zählweise für beide (Netze × 2 mit Schatten)
const zielDC = Math.round(mh.drawCalls * 280 / 332);
zeile('Draw-Calls (node, inkl. Schatten) Warte | Hochburg | Ziel (280/332 der Hochburg)', `≤ ${zielDC}`, `${modell.drawCalls} | ${mh.drawCalls} | ${zielDC}`, modell.drawCalls <= zielDC);

// ---------- Sicht durch die Glasfront (ohne Turmkopf, wie der Glasblick) ----------
// Glasfront Setbauer V2: 5 Facetten à 3,2 m, je 25° geknickt, Mitte 5,5 m vor dem Anker, Unterkante 0,5 / Oberkante 3,9 m über dem Boden.
const glas = []; { let x = 1.6, z = 5.5; glas.push({ a: [-1.6, 5.5], b: [1.6, 5.5] });
  for (const gw of [25, 50]) { const nx = x + 3.2 * Math.cos(gw * Math.PI / 180), nz = z - 3.2 * Math.sin(gw * Math.PI / 180); glas.push({ a: [x, z], b: [nx, nz] }, { a: [-x, z], b: [-nx, nz] }); x = nx; z = nz; } }
/** Schnitt eines Strahls (Raum-Koordinaten, Ursprung Anker) mit der Glasfront → true, wenn er durchs Glas geht. */
const durchsGlas = (o, d) => glas.some(({ a, b }) => {
  const ex = b[0] - a[0], ez = b[1] - a[1], den = d[0] * ez - d[2] * ex; if (Math.abs(den) < 1e-12) return false;
  const t = ((a[0] - o[0]) * ez - (a[1] - o[2]) * ex) / den, s = ((a[0] - o[0]) * d[2] - (a[1] - o[2]) * d[0]) / den;
  const y = o[1] + t * d[1]; return t > 0 && s >= 0 && s <= 1 && y >= 0.5 && y <= 3.9;
});
const ziele = modell.gruppe.children.filter((o) => o !== tk);
const rc = new THREE.Raycaster(); rc.far = 3000;
// Rumpf, feste Bauteile und Turm sind die Netze „form-*“ direkt in der Gruppe; alles andere sind Geschütztürme
const istTurmGruppe = (o) => !(o.parent === modell.gruppe && o.name.startsWith('form-'));
/** Fächer aus einem Auge (Raum-Koordinaten): Treffer nur Deck/Graben (Form-y ≤ 14,05) oder Türme, sonst Fehler. */
function faecher(auge, nickMin, nickMax, gierMax) {
  const o = auge.map((x, i) => x + ANKER[i] + v[i]);
  let strahlen = 0, frei = 0, deck = 0, turm = 0; const falsch = []; let nahDeck = Infinity;
  for (let gier = -gierMax; gier <= gierMax + 1e-9; gier += 5) for (let nick = nickMin; nick <= nickMax + 1e-9; nick += 1) {
    const gr = gier * Math.PI / 180, nr = nick * Math.PI / 180, d = [Math.sin(gr) * Math.cos(nr), Math.sin(nr), Math.cos(gr) * Math.cos(nr)];
    if (!durchsGlas(auge, d)) continue;
    strahlen++;
    rc.set(new THREE.Vector3(...o), new THREE.Vector3(...d));
    const h = rc.intersectObjects(ziele, true)[0];
    if (!h) { frei++; continue; }
    if (istTurmGruppe(h.object)) { turm++; continue; }
    const yForm = h.point.y - v[1], zForm = h.point.z - v[2];
    if (yForm <= 14.05) { deck++; if (Math.abs(gier) <= 5) nahDeck = Math.min(nahDeck, zForm); } else falsch.push(`${gier}°/${nick}° y${yForm.toFixed(0)} z${zForm.toFixed(0)}`);
  }
  return { strahlen, frei, deck, turm, falsch, nahDeck };
}
const KOPF_VORN = -104; // Front der Mittelfacette (Form-z) — „vor dem Turm“ gemessen ab hier
const kap = faecher([0, 2.3, -2], -16, 10, 60), nav = faecher([0, 1.7, 3.6], -35, 10, 75);
zeile('Kapitän (Auge 2,3 m, z −2; −16° … +10°, ±60°): Strahlen durchs Glas | frei | Deck | Turm | FALSCH', '> 100 | Info | > 0 | Info | 0',
  `${kap.strahlen} | ${kap.frei} | ${kap.deck} | ${kap.turm} | ${kap.falsch.length}${kap.falsch.length ? ' — ' + kap.falsch.slice(0, 4).join(', ') : ''}`,
  kap.strahlen > 100 && kap.deck > 0 && kap.falsch.length === 0);
// WARUM 100–200 m statt Entwurf 135 m: aus dem Sitz (z −2) begrenzt die Brüstung (0,5 m) den Blick auf ≈ 14° nach unten —
// steiler sieht nur, wer ans Glas tritt (Navigator-Zeile). Der Raum gehört dem Setbauer; hier zählt: Deck überhaupt sichtbar.
zeile('Kapitän: Deck sichtbar ab (geradeaus, Sitz) vor der Kopf-Front', '100–200 m (Entwurf ≈ 135)', `${(kap.nahDeck - KOPF_VORN).toFixed(0)} m (Form-z ${kap.nahDeck.toFixed(0)}, Graben ab z −60)`,
  kap.nahDeck - KOPF_VORN >= 100 && kap.nahDeck - KOPF_VORN <= 200);
zeile('Navigator (Auge 1,7 m, z +3,6; −35° … +10°, ±75°): Strahlen | Deck | Turm | FALSCH', '> 100 | > 0 | Info | 0',
  `${nav.strahlen} | ${nav.deck} | ${nav.turm} | ${nav.falsch.length}${nav.falsch.length ? ' — ' + nav.falsch.slice(0, 4).join(', ') : ''} · Deck ab ${(nav.nahDeck - KOPF_VORN).toFixed(0)} m`,
  nav.strahlen > 100 && nav.deck > 0 && nav.falsch.length === 0);
// Gegenprobe: dieselbe Einordnung erkennt eigene Aufbauten — Strahl von 40 m vor dem Anker auf den Schaft (y 40) und von
// der Seite auf den Mast (y 68) trifft ein Rumpfnetz oberhalb des Decks (wäre im Fächer FALSCH)
{
  const treffer = [[[0, 40, -70], [0, 40, -112]], [[30, 68, -119.5], [0, 68, -119.5]]].map(([op, zp]) => {
    const o = new THREE.Vector3(op[0] + v[0], op[1] + v[1], op[2] + v[2]);
    const q = new THREE.Vector3(zp[0] + v[0], zp[1] + v[1], zp[2] + v[2]);
    rc.set(o, q.clone().sub(o).normalize()); const h = rc.intersectObjects(ziele, true)[0];
    return h && !istTurmGruppe(h.object) && h.point.y - v[1] > 14.05 ? `y ${(h.point.y - v[1]).toFixed(1)}` : null;
  });
  zeile('Gegenprobe: Strahl auf Schaft | Mast wird als Aufbau erkannt', 'ja | ja', treffer.map((x) => x ?? 'nein').join(' | '), treffer.every(Boolean));
}

// ---------- Kollisionskugeln ----------
const ku = daten.kugeln;
zeile('Kugeln: Anzahl | größter Radius', '≤ 48 | ≤ 45 m', `${ku.length} | ${Math.max(...ku.map((k) => k.r)).toFixed(1)} m`, ku.length <= 48 && Math.max(...ku.map((k) => k.r)) <= 45);
// Turm-Oberfläche: Rasterpunkte im Turm (Sockel, Schaft, Kopf, Mast), deren Nachbar 0,5 m weiter außen leer ist → Hautpunkte
const inKugel = (p) => ku.some((k) => Math.hypot(p[0] + v[0] - k.x, p[1] + v[1] - k.y, p[2] + v[2] - k.z) <= k.r);
const turmListe = koerperListe({ ...form, koerper: form.koerper.filter((k) => k.teil) });
let th = 0, thDrin = 0, mh0 = 0, mhDrin = 0;
// WARUM Raster 1 m, Nachbar 0,5 m: 0,5-m-Raster brauchte 17 s; der Mast (0,5–0,9 m) liegt auf x = 0 und wird getroffen
const S = 0.5, NB = [[S, 0, 0], [-S, 0, 0], [0, S, 0], [0, -S, 0], [0, 0, S], [0, 0, -S]];
for (let x = -13; x <= 13; x += 1) for (let y = 14.25; y <= 76.25; y += 1) for (let z = -131.5; z <= -93.5; z += 1) {
  const p = [x, y, z]; if (!punktInForm(null, p, turmListe)) continue;
  if (NB.every((d) => punktInForm(null, [x + d[0], y + d[1], z + d[2]], liste))) continue;
  th++; const k = inKugel(p); if (k) thDrin++;
  if (Math.abs(x) < 1) { mh0++; if (k) mhDrin++; }
}
zeile('Kugeln decken die Turm-Haut: alle | Mittellinie |x| < 1 m', '100 % | 100 %', `${(100 * thDrin / th).toFixed(1)} % (${th}) | ${(100 * mhDrin / mh0).toFixed(1)} % (${mh0})`, thDrin === th && mhDrin === mh0 && th > 500);
const hfeld = g.hoehenfeld;
let haut = 0, hautDrin = 0, mitte = 0, mitteDrin = 0;
for (let k = 0; k < hfeld.nz; k++) for (let i = 0; i < hfeld.nx; i++) for (const ob of [true, false]) {
  const y = (ob ? hfeld.oben : hfeld.unten)[k * hfeld.nx + i]; if (!Number.isFinite(y)) continue;
  const x = hfeld.x0 + i * hfeld.zelle, z = hfeld.z0 + k * hfeld.zelle, p = [x, y - (ob ? 1 : -1) * 0.51, z];
  const dr = ku.some((q) => Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) <= q.r);
  haut++; if (dr) hautDrin++;
  if (Math.abs(x) < 3) { mitte++; if (dr) mitteDrin++; }
}
zeile('Kugeln decken Ober-/Unterseite (Höhenfeld): alle | Mittellinie |x| < 3 m', '≥ 99 % | ≥ 99 %', `${(100 * hautDrin / haut).toFixed(1)} % | ${(100 * mitteDrin / mitte).toFixed(1)} %`,
  hautDrin / haut >= 0.99 && mitteDrin / mitte >= 0.99, false);

const dauer = (performance.now() - START) / 1000;
zeile('Dauer der ganzen Datei', '≤ 25 s', `${dauer.toFixed(1)} s`, dauer <= 25, false);
console.table(zeilen);
console.log(harte ? `${harte} FEHLER` : 'Alle harten Prüfungen ok.');
process.exit(harte ? 1 : 0);
