// ZWECK: Abnahme des Beispielschiffs „TR-30 Woge“ (Runde 48, `node tests/warte.mjs`; Dateiname aus R47, als die TR-30
//        noch „Warte“ hieß) — Träger aus abgesetzten Teilkörpern mit der Kanzel als Bauteil bruecke (Entwurf
//        .claude/team/protokolle/r48-entwurf/traeger.md, Nutzer-Wahl A1 „Kern + Kapselgondeln an Bogenstegen“).
//   Schiff: steht in BEISPIEL_SCHIFFE NACH Silberlanze und Hochburg (ersetzt die Warte, E-R48-2), alle Nachbarn bitgleich
//   (FNV), flugtauglich ohne Fehler und Warnungen (Schub auf Schwerpunkthöhe), Länge 450–520 m, 34 Türme ohne Prüf-
//   Meldungen, Gefecht ohne stumme Türme (Gatling-Logik wie tests/traeger.mjs seit R46), Schrot auf Salven, Hangarmäuler offen.
//   Brücke (E-R48-3): genau ein Bauteil bruecke; daten.bruecke = Bauteil-Fuß + 0,4 m (+ versatz), modell.turmkopf = Grafik
//   der Kanzel (Glas ohne Schatten), nicht Rumpf/Kinn; Bauteil verschoben → Anker und Kanzel folgen, steht flach auf der
//   Hülle; Prüfmeldungen bei zwei Brücken oder Unterseite; Formfeld bruecke ohne Bauteil wie bisher.
//   Sicht: Strahlen aus dem Kapitänsauge (Anker + 0 | 2,3 | 1,9, Setbauer R48) durch die Glasfacetten treffen ohne Kanzel
//   nur Deck, Kapseln oder Türme; Deck ab ≤ 30 m vor dem Glas. Kein Rumpf vor dem Glas und im Kanzelraum.
//   Kugeln je Körper (Formfeld kugeln 'jeKoerper'): Haut gedeckt, Lücke Kern ↔ Kapseln frei, Kanzel gedeckt.
//   Verschweißen dicht (Rumpf und Kanzel getrennt wie im Spiel), Draw-Calls gegen die Hochburg.
// LIEFERT: Tabelle „Messgröße | Ziel | Wert | ok“; Exit-Code 1 bei FEHLER.
// REGEL: Budget ≤ 40 s. Schiffs-Lokal = Form + versatz (Ursprung im Schwerpunkt).
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { BEISPIEL_SCHIFFE, BEISPIEL_FORMEN } from '../src/sim/form/beispiele.js';
import { normalisiere, pruefe, koerperListe } from '../src/sim/form/form.js';
import { formZuSchiff, pruefeSchiff } from '../src/sim/form/bauteile.js';
import { pruefeGeschuetze } from '../src/sim/form/geschuetze.js';
import { punktInForm, MAX_KUGELN_JE_KOERPER } from '../src/sim/form/kugeln.js';
import { mitBruecke, KANZEL, KANZEL_GLAS } from '../src/sim/form/bruecke.js';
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
const NAME = 'TR-30 Woge';
const f2 = (v) => v.map((x) => x.toFixed(2)).join(', ');

// ---------- Liste + unveränderte Nachbarn ----------
const idx = BEISPIEL_SCHIFFE.findIndex((f) => f.name === NAME), roh = BEISPIEL_SCHIFFE[idx];
zeile(`BEISPIEL_SCHIFFE: „${NAME}“ vorhanden, nach Silberlanze + Hochburg, Warte ersetzt`, '2 | SL-01, TR-20 | 3 Schiffe', `${idx} | ${BEISPIEL_SCHIFFE[0]?.name}, ${BEISPIEL_SCHIFFE[1]?.name} | ${BEISPIEL_SCHIFFE.length}`,
  idx === 2 && BEISPIEL_SCHIFFE[0].name === 'SL-01 Silberlanze' && BEISPIEL_SCHIFFE[1].name === 'TR-20 Hochburg' && BEISPIEL_SCHIFFE.length === 3);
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
const plusK = form.koerper.filter((k) => k.op === 'plus').length;
zeile('Teilkörper (Plus) | kein Körper mit teil (Kanzel ist Bauteil) | Formfeld kugeln', '≥ 12 | 0 | jeKoerper',
  `${plusK} | ${form.koerper.filter((k) => k.teil).length} | ${form.kugeln}`, plusK >= 12 && !form.koerper.some((k) => k.teil) && form.kugeln === 'jeKoerper');
zeile('normalisiere: idempotent (JSON gleich nach zweitem Durchlauf)', 'ja', JSON.stringify(normalisiere(form)) === JSON.stringify(form) ? 'ja' : 'nein', JSON.stringify(normalisiere(form)) === JSON.stringify(form));
const wm = pruefe(form).filter((m) => m.code !== 'kein_punkt');
zeile('Werkstatt-Prüfung (ohne kein_punkt)', '0', wm.length ? wm.map((m) => m.code + ':' + m.id).join(', ') : '0', wm.length === 0);
zeile('formZuSchiff: flugtauglich | Meldungen', 'true | 0', `${daten.flugtauglich} | ${daten.meldungen.length}${daten.meldungen.length ? ' — ' + daten.meldungen.map((m) => m.code).join(', ') : ''}`,
  daten.flugtauglich === true && daten.meldungen.length === 0);
zeile('Kennung | Name (HUD)', 'TR-30 | WOGE', `${daten.kennung} | ${daten.name}`, daten.kennung === 'TR-30' && daten.name === 'WOGE');
zeile('Länge (Kopf → Heckmodul)', '450–520 m', daten.laenge.toFixed(1) + ' m', daten.laenge >= 450 && daten.laenge <= 520);
zeile('Masse | Schub | aVor | vMax | hpMax', 'Info (hpMax gedeckelt)', `${Math.round(daten.masse)} t | ${daten.schub} kN | ${daten.werte.aVor} m/s² | ${daten.werte.vMax} m/s | ${daten.werte.hpMax}`, true);
const haupt = daten.duesen.filter((d) => d.art === 'haupt'), steuer = daten.duesen.filter((d) => d.art === 'steuer');
const schubY = haupt.reduce((a, d) => a + d.y, 0) / haupt.length, schubX = haupt.reduce((a, d) => a + d.x, 0) / haupt.length;
const inKapsel = haupt.filter((d) => Math.abs(d.x - v[0]) > 60).length;
zeile('Schubpunkt neben dem Schwerpunkt (|x| | |y|) · Haupttriebwerke (davon Kapseln) | Manöverdüsen', '< 0,25 m · ≥ 15 (4) | ≥ 4',
  `${Math.abs(schubX).toFixed(3)} | ${Math.abs(schubY).toFixed(3)} m · ${haupt.length} (${inKapsel}) | ${steuer.length}`,
  Math.abs(schubX) < 0.25 && Math.abs(schubY) < 0.25 && haupt.length >= 15 && inKapsel === 4 && steuer.length >= 4);

// ---------- Geschütze ----------
const geMeld = pruefeGeschuetze(form);
zeile('pruefeGeschuetze: Meldungen', '0', geMeld.length ? geMeld.map((m) => m.stufe + ' ' + m.code + ':' + m.bauteil).join(', ') : '0', geMeld.length === 0);
const art = (t) => (t.typ === 'schwer' ? 'schwer' : t.typ === 'zerleger' ? 'zerleger' : t.typ === 'schrot' ? 'schrot' : t.s < 1 ? 'pdc' : 'flak');
const n = { schwer: 0, flak: 0, pdc: 0, zerleger: 0, schrot: 0 }; for (const t of daten.tuerme) n[art(t)]++;
zeile('Türme: Hauptbatterie | Flak | PDC | Zerleger | Schrot', '4 | 10 | 12 | 4 | 4 = 34', `${n.schwer} | ${n.flak} | ${n.pdc} | ${n.zerleger} | ${n.schrot} = ${daten.tuerme.length}`,
  n.schwer === 4 && n.flak === 10 && n.pdc === 12 && n.zerleger === 4 && n.schrot === 4);
const klasse = (t) => (t.typ === 'schrot' ? 2 : t.typ === 'zerleger' ? 1 : 0);
zeile('Reihenfolge wie Hochburg: übrige, dann Zerleger, dann Schrot', 'ja', daten.tuerme.every((t, i) => !i || klasse(daten.tuerme[i - 1]) <= klasse(t)) ? 'ja' : 'nein',
  daten.tuerme.every((t, i) => !i || klasse(daten.tuerme[i - 1]) <= klasse(t)));
const aufKapsel = daten.tuerme.filter((t) => Math.abs(Math.abs(t.x - v[0]) - 76) < 1).length;
zeile('Türme auf den Kapseln (Flak, PDC)', '≥ 8', aufKapsel, aufKapsel >= 8);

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

// ---------- Hangarmäuler (Form-Koordinaten) ----------
const liste = koerperListe(form), drin = (p) => punktInForm(null, p, liste);
let leer = 0, proben = 0, wand = 0, wandN = 0;
for (let z = 52; z <= 114; z += 2) for (const x of [76, -76]) { proben++; if (!drin([x, 0, z]) && !drin([x - 6, 4, z]) && !drin([x + 6, -4, z])) leer++; if (z <= 108) { wandN++; if (drin([x, 9, z]) && drin([x, -9, z])) wand++; } }
zeile('Hangarmäuler Bb/Stb: innen leer (z 52 … 114) | Decke + Boden Material (bis z 108)', `${proben} | ${wandN}`, `${leer} | ${wand}`, leer === proben && wand === wandN);

// ---------- Brücke (Bauteil) ----------
const bt = form.bauteile.filter((b) => b.typ === 'bruecke'), bd = daten.bruecke;
const ANKER = bt[0] ? [bt[0].p[0], bt[0].p[1] + KANZEL.fuss, bt[0].p[2]] : [0, 0, 0];
zeile('Bauteil bruecke: Anzahl | Fläche | kein Formfeld bruecke', '1 | oben | ja', `${bt.length} | ${bt[0]?.n.join(',')} | ${form.bruecke ? 'nein' : 'ja'}`,
  bt.length === 1 && bt[0].n.join(',') === '0,1,0' && !form.bruecke);
const sollPos = ANKER.map((x, i) => x + v[i]);
zeile('daten.bruecke.pos = Fuß + 0,4 m + versatz | blick', `${f2(sollPos)} | 0,0,1`, bd ? `${f2(bd.pos)} | ${bd.blick.join(',')}` : 'null',
  !!bd && bd.pos.every((x, i) => Math.abs(x - sollPos[i]) < 1e-9) && bd.blick.join(',') === '0,0,1');
// Fuß steht auf dem Kinn: Punkt 0,2 m unter dem Fuß ist Rumpf, 0,2 m darüber nicht (ohne Kanzel)
const fuss = bt[0].p;
zeile('Fuß steht flach auf dem Kinn (0,2 m darunter Rumpf, darüber frei — an 5 Stellen)', '5 | 5',
  `${[[0, 0], [10, -8], [-10, -8], [12, 4], [-12, 4]].filter(([dx, dz]) => drin([fuss[0] + dx, fuss[1] - 0.2, fuss[2] + dz])).length} | ${[[0, 0], [10, -8], [-10, -8], [12, 4], [-12, 4]].filter(([dx, dz]) => !drin([fuss[0] + dx, fuss[1] + 0.2, fuss[2] + dz])).length}`,
  [[0, 0], [10, -8], [-10, -8], [12, 4], [-12, 4]].every(([dx, dz]) => drin([fuss[0] + dx, fuss[1] - 0.2, fuss[2] + dz]) && !drin([fuss[0] + dx, fuss[1] + 0.2, fuss[2] + dz])));
const kopfListe = koerperListe({ ...form, koerper: mitBruecke(form).koerper.filter((k) => k.teil === 'kopf') });
const ankerDrin = [[0, 0.1, 0], [0, 2.3, 1.9], [0, 2, 8], [14, 4.4, -10.5], [-14, 0.2, 4]].map((d) => ANKER.map((x, i) => x + d[i])).filter((p) => punktInForm(null, p, kopfListe)).length;
zeile('Anker, Kapitänsauge, Navigator-Pult, Raumecken liegen im Kanzel-Volumen', '5 von 5', `${ankerDrin} von 5`, ankerDrin === 5);
// Kein Rumpf (ohne Kanzel) im Kanzelraum und bis 3 m vor den Glasfacetten (Glas-Innenebene frei)
let innen = 0; for (let x = -14.5; x <= 14.5; x += 1) for (let z = -10.5; z <= 9; z += 1) for (const yy of [0.2, 2, 4.4]) if (drin([ANKER[0] + x, ANKER[1] + yy, ANKER[2] + z])) innen++;
let vor = 0, vorN = 0;
for (let i = 0; i < 7; i++) for (const t of [0.1, 0.5, 0.9]) for (const yy of [0.1, 2, 4]) for (const dd of [0.2, 1, 2, 3]) {
  const L = yy > 3 ? KANZEL_GLAS.oben : KANZEL_GLAS.unten, a = L[i], b = L[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez), nn = [ez / l, -ex / l];
  vorN++; if (drin([ANKER[0] + a[0] + ex * t + nn[0] * dd, ANKER[1] + yy, ANKER[2] + a[1] + ez * t + nn[1] * dd])) vor++;
}
zeile('Rumpfpunkte im Kanzelraum | vor den Glasfacetten (bis 3 m)', `0 | 0 von ${vorN}`, `${innen} | ${vor}`, innen === 0 && vor === 0);
// Verschoben: Brücke auf den Kern (z +60) — Anker und Kanzel folgen, steht flach
{
  const neuP = [0, 15, 60], f2b = normalisiere({ ...roh, bauteile: roh.bauteile.map((b) => (b.typ === 'bruecke' ? { ...b, p: neuP } : b)) }), d2 = formZuSchiff(f2b);
  const soll2 = [neuP[0], neuP[1] + KANZEL.fuss, neuP[2]].map((x, i) => x + d2.versatz[i]);
  const ok2 = !!d2.bruecke && d2.bruecke.pos.every((x, i) => Math.abs(x - soll2[i]) < 1e-9);
  const k2 = koerperListe({ ...f2b, koerper: mitBruecke(f2b).koerper.filter((k) => k.teil === 'kopf') });
  const flach = punktInForm(null, [0, 15.2, 60], k2) && !punktInForm(null, [0, 14.9, 60], k2);
  zeile('Brücke verschoben (Kern z +60): daten.bruecke folgt | Kanzel steht flach (Unterkante = Fuß)', 'ja | ja', `${ok2 ? 'ja' : 'nein'} ${d2.bruecke ? f2(d2.bruecke.pos) : ''} | ${flach ? 'ja' : 'nein'}`, ok2 && flach);
  const zwei = pruefeSchiff({ ...roh, bauteile: [...roh.bauteile, { typ: 'bruecke', p: [0, 15, 60], n: [0, 1, 0] }] }).meldungen.filter((m) => m.code === 'bruecke_mehrfach');
  const spieg = pruefeSchiff({ ...roh, bauteile: roh.bauteile.map((b) => (b.typ === 'bruecke' ? { ...b, p: [20, 15, 60], spiegel: ['x'] } : b)) }).meldungen.filter((m) => m.code === 'bruecke_mehrfach');
  const unten = pruefeSchiff({ ...roh, bauteile: roh.bauteile.map((b) => (b.typ === 'bruecke' ? { ...b, p: [0, -15, 60], n: [0, -1, 0] } : b)) });
  const uMeld = unten.meldungen.filter((m) => m.code === 'bruecke_flaeche');
  zeile('Meldungen: zwei Brücken | Brücke mit Spiegelkopie | Brücke unten (Fehler, keine Kanzel)', '≥ 1 | ≥ 1 | ≥ 1, null',
    `${zwei.length} | ${spieg.length} | ${uMeld.length}, ${formZuSchiff({ ...roh, bauteile: roh.bauteile.map((b) => (b.typ === 'bruecke' ? { ...b, p: [0, -15, 60], n: [0, -1, 0] } : b)) }).bruecke}`,
    zwei.length >= 1 && zwei.every((m) => m.stufe === 'fehler') && spieg.length >= 1 && uMeld.length >= 1 && !unten.flugtauglich);
  const alt = formZuSchiff({ name: 'Alt', koerper: BEISPIEL_SCHIFFE[1].koerper, bauteile: BEISPIEL_SCHIFFE[1].bauteile, bruecke: { pos: [0, 30, 10], blick: [0, 0, 1] } });
  zeile('Formfeld bruecke ohne Bauteil (wie R47) | Hochburg ohne Anker', 'pos aus Feld | null', `${f2(alt.bruecke.pos.map((x, i) => x - alt.versatz[i]))} | ${formZuSchiff(BEISPIEL_SCHIFFE[1]).bruecke}`,
    alt.bruecke.pos.every((x, i) => Math.abs(x - alt.versatz[i] - [0, 30, 10][i]) < 1e-9) && formZuSchiff(BEISPIEL_SCHIFFE[1]).bruecke === null);
}

// ---------- Verschweißen (wie im Spiel: Rumpf und Kanzel getrennt, Versuch 0) ----------
const nurKopf = { ...form, koerper: mitBruecke(form).koerper.filter((k) => k.teil === 'kopf') };
const tw = performance.now(), geoR = formGeometrie(form, { pruefen: false }), geoK = formGeometrie(nurKopf, { pruefen: false }), msSchweiss = performance.now() - tw;
const dR = offeneKanten(geoR), dK = offeneKanten(geoK);
zeile('Verschweißt (Versuch 0): offene Kanten Rumpf | Kanzel', '0 | 0', `${dR.kanten} | ${dK.kanten}`, dR.kanten === 0 && dK.kanten === 0);
const tri = (gg) => (gg ? (gg.index?.count ?? gg.attributes.position.count) / 3 : 0);
zeile('Kanzel: Glas | Rahmen (dunkel) Dreiecke · Glas nur in der Kanzel · Warnfarbe am Rumpf', '> 0 | > 0 · 0 im Rumpf · > 0', `${tri(geoK.glas)} | ${tri(geoK.dunkel)} · ${tri(geoR.glas)} · ${tri(geoR.warn)}`,
  tri(geoK.glas) > 0 && tri(geoK.dunkel) > 0 && !geoR.glas && tri(geoR.warn) > 0);
zeile('Verschweißen Rumpf + Kanzel in node | Dreiecke', '≤ 4000 ms | Info', `${msSchweiss.toFixed(0)} ms | ${Object.values(geoR).reduce((a, x) => a + tri(x), 0) + Object.values(geoK).reduce((a, x) => a + tri(x), 0)}`, msSchweiss <= 4000, false);

// ---------- Modell ----------
const mats = new Proxy({}, { get: (z, k) => (z[k] ??= new THREE.MeshStandardMaterial()) });
const modell = erstelleFormSchiff(null, daten, { mats, effekte: false });
const tk = modell.turmkopf, tkNetze = tk ? tk.children.filter((o) => o.isMesh) : [];
zeile('modell.bruecke = daten.bruecke | turmkopf: Gruppe im Modell, Netze (Glas ohne Schatten)', 'gleich | ja, ≤ 4 (glas: nein)',
  `${JSON.stringify(modell.bruecke) === JSON.stringify(bd) ? 'gleich' : 'ANDERS'} | ${tk?.isGroup && tk.parent === modell.gruppe ? 'ja' : 'nein'}, ${tkNetze.length} (${tkNetze.map((m) => m.name.replace('turmkopf-', '') + (m.castShadow ? '' : '·ohne Schatten')).join(', ')})`,
  JSON.stringify(modell.bruecke) === JSON.stringify(bd) && tk?.isGroup && tk.parent === modell.gruppe && tkNetze.length >= 2 && tkNetze.length <= 4
  && tkNetze.some((m) => m.name === 'turmkopf-glas' && !m.castShadow));
const kb = new THREE.Box3().setFromObject(tk), ap = new THREE.Vector3(...bd.pos);
const kMass = [kb.max.x - kb.min.x, kb.max.y - kb.min.y, kb.max.z - kb.min.z];
zeile('Kanzel-Box (Schiffs-Lokal) enthält den Anker | Maße (nur Kanzel, kein Kinn)', 'ja | ≈ 31,4 × 6 × 23 m', `${kb.containsPoint(ap) ? 'ja' : 'nein'} | ${kMass.map((x) => x.toFixed(1)).join(' × ')} m`,
  kb.containsPoint(ap) && Math.abs(kMass[0] - 31.4) < 0.2 && kMass[1] < 6.5 && kMass[2] < 23.5);
const mh = erstelleFormSchiff(null, formZuSchiff(BEISPIEL_SCHIFFE[1]), { mats, effekte: false });
zeile('Hochburg-Modell: turmkopf | bruecke', 'null | null', `${mh.turmkopf} | ${mh.bruecke}`, mh.turmkopf === null && mh.bruecke === null);
// Ziel ≤ 280 Draw-Calls bei Hochburg 332 (Browser-Messung bildzeit) — hier gleiche Zählweise für beide (Netze × 2 mit Schatten)
const zielDC = Math.round(mh.drawCalls * 280 / 332);
zeile('Draw-Calls (node, inkl. Schatten) Woge | Hochburg | Ziel (280/332 der Hochburg)', `≤ ${zielDC}`, `${modell.drawCalls} | ${mh.drawCalls} | ${zielDC}`, modell.drawCalls <= zielDC);

// ---------- Sicht durch die Glasfront (ohne Kanzel, wie der Glasblick) ----------
/** Schnitt eines Strahls (Raum-Koordinaten, Ursprung Anker) mit den Glasfacetten (Unterkante 0,1, Oberkante 4,0 m). */
const durchsGlas = (o, d) => {
  for (let i = 0; i < 7; i++) {
    const a = KANZEL_GLAS.unten[i], b = KANZEL_GLAS.unten[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], den = d[0] * ez - d[2] * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((a[0] - o[0]) * ez - (a[1] - o[2]) * ex) / den, s = ((a[0] - o[0]) * d[2] - (a[1] - o[2]) * d[0]) / den;
    const y = o[1] + t * d[1]; if (t > 0 && s >= 0 && s <= 1) return y >= KANZEL.glas.unten && y <= KANZEL.glas.oben;
  }
  return false;
};
const ziele = modell.gruppe.children.filter((o) => o !== tk);
const rc = new THREE.Raycaster(); rc.far = 3000;
const istTurmGruppe = (o) => !(o.parent === modell.gruppe && o.name.startsWith('form-'));
const DECK_Y = 17; // Kern-Deck y 15, Kapsel-Rücken y 16 (+ Bänder 0,6) — alles darüber vor dem Glas wäre ein Hindernis
// WARUM Ausnahme auf den Kapseln (|x| > 55, y ≤ 19): dort stehen die Manöverdüsen-Blöcke (2 m hoch) — Ausstattung, kein Hindernis
const deckLage = (x, y) => y <= DECK_Y || (Math.abs(x) > 55 && y <= 19);
/** Fächer aus einem Auge (Raum-Koordinaten): Treffer nur Deck/Kapseln (Form-y ≤ DECK_Y) oder Türme, sonst FALSCH. */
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
    if (deckLage(h.point.x - v[0], yForm)) { deck++; if (Math.abs(gier) <= 5) nahDeck = Math.min(nahDeck, zForm); } else falsch.push(`${gier}°/${nick}° y${yForm.toFixed(0)} z${zForm.toFixed(0)}`);
  }
  return { strahlen, frei, deck, turm, falsch, nahDeck };
}
const GLAS_Z = ANKER[2] + 9.4; // Glas-Unterkante Mitte (Form-z)
const kap = faecher(KANZEL.auge, -17, 10, 70);
zeile('Kapitän (Auge 0 | 2,3 | 1,9; −17° … +10°, ±70°): Strahlen durchs Glas | frei | Deck | Turm | FALSCH', '> 100 | Info | > 0 | Info | 0',
  `${kap.strahlen} | ${kap.frei} | ${kap.deck} | ${kap.turm} | ${kap.falsch.length}${kap.falsch.length ? ' — ' + kap.falsch.slice(0, 4).join(', ') : ''}`,
  kap.strahlen > 100 && kap.deck > 0 && kap.falsch.length === 0);
zeile('Kapitän: Deck geradeaus sichtbar ab … vor dem Glas (Glaskante ≈ 16°)', '≤ 30 m', `${(kap.nahDeck - GLAS_Z).toFixed(0)} m (Form-z ${kap.nahDeck.toFixed(0)})`, kap.nahDeck - GLAS_Z <= 30);
const nav = faecher([0, 1.7, 7.5], -35, 10, 80);
zeile('Navigator am Glas (Auge 1,7 m, z +7,5; −35° … +10°, ±80°): Strahlen | Deck | Turm | FALSCH', '> 100 | > 0 | Info | 0',
  `${nav.strahlen} | ${nav.deck} | ${nav.turm} | ${nav.falsch.length}${nav.falsch.length ? ' — ' + nav.falsch.slice(0, 4).join(', ') : ''}`,
  nav.strahlen > 100 && nav.deck > 0 && nav.falsch.length === 0);

// ---------- Kollisionskugeln (je Körper) ----------
const ku = daten.kugeln;
zeile('Kugeln: Anzahl | größter Radius', `≤ ${MAX_KUGELN_JE_KOERPER} | ≤ 45 m`, `${ku.length} | ${Math.max(...ku.map((k) => k.r)).toFixed(1)} m`, ku.length <= MAX_KUGELN_JE_KOERPER && Math.max(...ku.map((k) => k.r)) <= 45);
const inKugel = (p) => ku.some((k) => Math.hypot(p[0] + v[0] - k.x, p[1] + v[1] - k.y, p[2] + v[2] - k.z) <= k.r);
// Haut aller Formkörper: Rasterpunkte (3 m quer/längs, 2 m hoch) im Material, deren Nachbar 1 m weiter außen leer ist
// WARUM 3 m: das 2-m-Raster allein brauchte ~15 s
let haut = 0, hautDrin = 0;
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
for (let x = -96; x <= 96; x += 3) for (let y = -20; y <= 30; y += 2) for (let z = -232; z <= 252; z += 3) {
  if (!drin([x, y, z]) || NB.every((q) => drin([x + q[0], y + q[1], z + q[2]]))) continue;
  haut++; if (inKugel([x, y, z])) hautDrin++;
}
let kh = 0, khDrin = 0;
for (let x = -15.5; x <= 15.5; x += 1) for (let y = -0.3; y <= 5.4; y += 0.5) for (let z = -11.5; z <= 11; z += 1) {
  const p = [ANKER[0] + x, ANKER[1] + y, ANKER[2] + z]; if (!punktInForm(null, p, kopfListe)) continue; kh++; if (inKugel(p)) khDrin++;
}
zeile('Kugeln decken die Haut aller Teilkörper | die Kanzel', '100 % | 100 %', `${(100 * hautDrin / haut).toFixed(2)} % (${haut}) | ${(100 * khDrin / kh).toFixed(1)} % (${kh})`, hautDrin === haut && khDrin === kh && haut > 3000);
// Lücke Kern ↔ Kapseln: Kern-Rand x 32, Kapsel-Innenkante x 59 → Mitte 45,5 ± 2 m, y −10 … 10, z ohne die Bogenstege (± 20 m)
let lN = 0, lT = 0; const lBsp = [];
for (let z = -170; z <= 110; z += 2) { if ([60, -125].some((s) => Math.abs(z - s) < 20)) continue;
  for (const x of [43.5, 45.5, 47.5]) for (const y of [-10, -5, 0, 5, 10]) for (const sx of [1, -1]) { lN++; if (inKugel([sx * x, y, z])) { lT++; if (lBsp.length < 3) lBsp.push(`${sx * x}/${y}/${z}`); } } }
zeile('Schüsse durch die Lücke Kern ↔ Kapseln (x ±43,5 … 47,5, ohne Stege): Treffer', `0 von ${lN}`, `${lT}${lBsp.length ? ' — ' + lBsp.join(', ') : ''}`, lT === 0);
const hfeld = g.hoehenfeld;
let ueber = 0;
for (const k of ku) { const i = Math.round((k.x - hfeld.x0) / hfeld.zelle), kk = Math.round((k.z - hfeld.z0) / hfeld.zelle);
  const o = i >= 0 && i < hfeld.nx && kk >= 0 && kk < hfeld.nz ? hfeld.oben[kk * hfeld.nx + i] : -Infinity; if (Number.isFinite(o)) ueber = Math.max(ueber, k.y + k.r - o); }
zeile('Kugel-Überstand über der Oberkante (größter)', '≤ 25 m', `${ueber.toFixed(1)} m`, ueber <= 25, false);

const dauer = (performance.now() - START) / 1000;
zeile('Dauer der ganzen Datei', '≤ 40 s', `${dauer.toFixed(1)} s`, dauer <= 40, false);
console.table(zeilen);
console.log(harte ? `${harte} FEHLER` : 'Alle harten Prüfungen ok.');
process.exit(harte ? 1 : 0);
