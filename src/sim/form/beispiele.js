// ZWECK: Drei Beispielformen der Form-Werkstatt (Runde 16) — Startinhalt der Werkstatt und Testvorlage.
// LIEFERT: BEISPIEL_FORMEN = [Brückenturm, Rumpfstück eckig → rund, Triebwerksgondel] (Formen wie form.js)
//          · BEISPIEL_SCHIFFE = [SL-01 Silberlanze, TR-20 Hochburg, TR-30 Woge] (Runde 23/39/48: ganze Schiffe mit Bauteilen,
//            für formZuSchiff/Gefecht; NICHT im Werkstatt-Startinhalt — BEISPIEL_FORMEN bleibt unverändert,
//            tests/silberlanze.mjs + tests/traeger.mjs + tests/warte.mjs). R48: die Woge ersetzt die TR-30 Warte (E-R48-2).
// REGEL: ohne three. Jede Form zeigt etwas anderes: Spiegel, Plus/Minus, Drehung, mehrere Vorlagen, Rundung ↔ Fase.
//        Jede Form dockt über formZuModul() in der Werft an (Andockpunkte nach Werft E1/E2/E9). Stil: industriell,
//        kantig, gepanzert, keine Fenster (Brücke ohne Glas), eigene Entwürfe. Ausnahme R47/R48 (Nutzerwunsch): Glas nur in der
//        Kanzel — bei der TR-30 Woge das Bauteil bruecke (bruecke.js), Rundungen als Formsprache.
//        Spant { z, b, h, x?, y?, rundung, fase } — b/h VOLLE Maße. Körper-Z = Loft-Richtung; dreh [−90, 0, 0] stellt
//        einen Körper senkrecht (Körper-+Z → Form-+Y).
const S = (z, b, h, { rundung = 0, fase = 0, x = 0, y = 0 } = {}) => ({ z, b, h, rundung, fase, ...(x && { x }), ...(y && { y }) });
let nr = 0;
const K = (typ, spanten, { op = 'plus', mat = 'rumpf', pos = [0, 0, 0], dreh = [0, 0, 0], spiegel = false } = {}) =>
  ({ id: nr++, typ, op, mat, pos, dreh, spiegel, spanten });
const AUF = [-90, 0, 0]; // senkrecht

// ---------- 1) Brückenturm: steht auf einer Turm-Lafette (S), gepanzerter Kopf, Flügel per Spiegel, Wartungsnut (Minus)
nr = 0;
const BRUECKENTURM = {
  name: 'Brückenturm', version: 1, art: 'anbau',
  koerper: [
    K('trapez', [S(-3.5, 7.4, 2.4, { fase: 0.3, y: 1.2 }), S(3.5, 7.4, 2.4, { fase: 0.3, y: 1.2 })], { mat: 'dunkel' }),        // Sockel
    K('trapez', [S(0, 6, 6, { fase: 0.3 }), S(9, 4.6, 4.6, { fase: 0.3 })], { pos: [0, 1.5, -0.5], dreh: AUF }),                  // Schaft (senkrecht, verjüngt)
    K('rumpf', [S(-4.5, 9, 2.4, { fase: 0.4, y: 10.6 }), S(-3, 11, 3.4, { fase: 0.35, y: 11 }), S(4, 11, 3.4, { fase: 0.35, y: 11 }),
      S(6, 8, 2.2, { fase: 0.4, y: 10.6 })]),                                                                                     // Brückenkopf
    K('platte', [S(-2, 3.4, 1.6, { fase: 0.3, x: 6.8, y: 11.2 }), S(2.5, 3.4, 1.6, { fase: 0.3, x: 6.8, y: 11.2 })], { mat: 'dunkel', spiegel: true }), // Flügel
    K('quader', [S(-1.5, 5, 1.4, { fase: 0.4, y: 13.2 }), S(3, 4.2, 1.4, { fase: 0.4, y: 13.2 })], { mat: 'dunkel' }),           // Dachaufsatz
    K('quader', [S(0, 0.5, 0.5), S(5, 0.4, 0.4)], { mat: 'metall', pos: [-1.5, 13.6, 1], dreh: AUF }),                             // Antennenmast
    K('quader', [S(5.4, 9, 0.5, { y: 11.4 }), S(7, 9, 0.5, { y: 11.4 })], { op: 'minus', mat: 'schacht' }),                        // Wartungsnut vorn
    K('quader', [S(-1, 0.6, 1.2, { x: 5.6, y: 9.8 }), S(1.5, 0.6, 1.2, { x: 5.6, y: 9.8 })], { op: 'minus', mat: 'schacht', spiegel: true }), // Lüfterschlitze
  ],
  andock: [{ id: 'fuss', p: [0, 0, 0], n: [0, -1, 0], u: [0, 0, 1], groesse: 'S', art: 'turm', stecker: true, dreh: [0, 1, 2, 3] }],
};

// ---------- 2) Rumpfstück eckig → rund → eckig: Enden exakt Werft-NORM M (w 10/h 8, fase 0,3 → b 20/h 16), Mitte rund,
//              Spantringe, Rückenpanzer, gespiegelte Kühlschlitze (Minus).
nr = 0;
const NORM_M = (z) => S(z, 20, 16, { fase: 0.3 });
const RING = (z, s) => K('platte', [{ ...s, z: z - 0.6, b: s.b + 0.6, h: s.h + 0.6 }, { ...s, z: z + 0.6, b: s.b + 0.6, h: s.h + 0.6 }], { mat: 'dunkel' });
const RUND = (z) => S(z, 20, 16, { rundung: 1 });
const RUMPFSTUECK = {
  name: 'Rumpfstück rund', version: 1, art: 'rumpf',
  koerper: [
    K('rumpf', [NORM_M(-20), NORM_M(-13), RUND(-5), RUND(5), NORM_M(13), NORM_M(20)]),
    RING(-13, NORM_M(0)), RING(-5, RUND(0)), RING(5, RUND(0)), RING(13, NORM_M(0)),
    K('platte', [S(-11, 6, 1.2, { fase: 0.5, y: 8.3 }), S(11, 6, 1.2, { fase: 0.5, y: 8.3 })], { mat: 'dunkel' }),                // Rückenpanzer
    K('quader', [S(-3.5, 1.2, 5, { x: 10 }), S(3.5, 1.2, 5, { x: 10 })], { op: 'minus', mat: 'schacht', spiegel: true }),          // Kühlschlitze
    K('quader', [S(-3, 3, 0.6, { y: -8.1 }), S(3, 3, 0.6, { y: -8.1 })], { op: 'minus', mat: 'warn' }),                           // Wartungsluke unten
  ],
  andock: [
    { id: 'vorn', p: [0, 0, 20], n: [0, 0, 1], u: [0, 1, 0], groesse: 'M', art: 'rumpf', dreh: [0, 2] },
    { id: 'hinten', p: [0, 0, -20], n: [0, 0, -1], u: [0, 1, 0], groesse: 'M', art: 'rumpf', dreh: [0, 2] },
  ],
};

// ---------- 3) Triebwerksgondel: liegt mit der Innenwand an der Rumpfseite (S-Anbau, Stecker), oben/unten symmetrisch
//              (WARUM: auf der anderen Seite dreht der Zusammenbau sie mit dreh 2 um die Andockachse), Düsentrichter als
//              Minus-Kegel durch Kragen und Gondel, Warnring.
nr = 0;
const GONDEL = {
  name: 'Triebwerksgondel', version: 1, art: 'anbau',
  koerper: [
    K('rumpf', [S(-13, 10, 9, { fase: 0.3, x: 5 }), S(8, 10, 9, { fase: 0.3, x: 5 }), S(13, 6.5, 5.5, { fase: 0.35, x: 4.6 })]),   // Gondel
    K('platte', [S(-15, 9.4, 8.6, { fase: 0.3, x: 5.3 }), S(-12.5, 10.6, 9.6, { fase: 0.3, x: 5.3 })], { mat: 'dunkel' }),              // Düsenkragen
    K('platte', [S(-10.8, 10.3, 9.3, { fase: 0.3, x: 5.15 }), S(-10.2, 10.3, 9.3, { fase: 0.3, x: 5.15 })], { mat: 'warn' }),              // Warnring
    K('quader', [S(-8, 4, 1, { fase: 0.3, x: 5, y: 4.8 }), S(6, 4, 1, { fase: 0.3, x: 5, y: 4.8 })], { mat: 'dunkel' }),             // Kühlleiste oben
    K('quader', [S(-8, 4, 1, { fase: 0.3, x: 5, y: -4.8 }), S(6, 4, 1, { fase: 0.3, x: 5, y: -4.8 })], { mat: 'dunkel' }),           // Kühlleiste unten
    K('kegel', [S(-15.5, 7, 7, { fase: 0.3, x: 5 }), S(-8, 3.6, 3.6, { fase: 0.3, x: 5 })], { op: 'minus', mat: 'duese' }),          // Düsentrichter
    K('quader', [S(-2, 0.8, 3, { x: 10 }), S(2, 0.8, 3, { x: 10 })], { op: 'minus', mat: 'schacht' }),                              // Wartungsluke außen
  ],
  andock: [{ id: 'innen', p: [0, 0, 0], n: [-1, 0, 0], u: [0, 1, 0], groesse: 'S', art: 'anbau', stecker: true, dreh: [0, 2] }],
};

export const BEISPIEL_FORMEN = [BRUECKENTURM, RUMPFSTUECK, GONDEL];

// ---------- 4) SL-01 Silberlanze (Runde 23, Nutzer: „ein Schiff, welches stark an der Aurora-Klasse ist“) ----------
// TYP übernommen (E1/E-005), NICHT nachgebaut: lange Nadel mit spitzem Bug, flache breite Vordersektion, ab der Mitte
// vier lange Ausleger im X (2 oben, 2 unten, gespreizt), die weit über das Heck ragen; glatte gerundete Flächen.
// EIGEN: 370 m (Bug z 180 … Auslegerspitzen z −190), Rumpf 295 m mit stumpfem Triebwerksheck (Kragen + 4 Triebwerke im
// X wie die Ausleger), Rückengrat mit gepanzertem Kommandobuckel (keine Fenster), Stege Rumpf → Ausleger nur bis z −100,
// Ringbänder an den Auslegern, Flankenpanzer am Achterschiff, Segmentnähte (Minus) quer über die Vordersektion.
// WARUM alles oben/unten gespiegelt (y): Schwerpunkt auf der Rumpfachse → Schub ohne Hebel (flugtauglich per Bau).
// Ausleger/Stege: Körper um Z gedreht (dreh [0, 0, 38]) — Körper-X zeigt radial nach außen, Spiegel x/y → vier Kopien.
nr = 0;
const R = (z, b, h, rundung, mehr = {}) => S(z, b, h, { rundung, ...mehr });
const X38 = [0, 0, 38];
const XY = ['x', 'y'];
const AUSLEGER = [R(28, 4, 3, 1, { x: 5 }), R(5, 6.5, 4.2, 1, { x: 8 }), R(-40, 7.5, 4.8, 1, { x: 14 }), R(-110, 7, 4.5, 1, { x: 21 }),
  R(-170, 5, 3.2, 1, { x: 23 }), R(-190, 1.2, 0.8, 1, { x: 23.4 })];
/** Spant des Auslegers bei z (linear zwischen den Stützstellen) — für die Ringbänder. */
const auslegerBei = (z) => {
  const a = [...AUSLEGER].sort((p, q) => p.z - q.z);
  let i = 0; while (i < a.length - 2 && z > a[i + 1].z) i++;
  const t = (z - a[i].z) / (a[i + 1].z - a[i].z), m = (f) => a[i][f] + (a[i + 1][f] - a[i][f]) * t;
  return { b: m('b'), h: m('h'), x: m('x') };
};
const BAND = (z) => { const s = auslegerBei(z);
  return K('platte', [R(z - 1.2, s.b + 0.7, s.h + 0.7, 1, { x: s.x }), R(z + 1.2, s.b + 0.7, s.h + 0.7, 1, { x: s.x })], { mat: 'dunkel', dreh: X38, spiegel: XY }); };
const NAHT = (z, y) => K('quader', [S(z - 0.3, 40, 0.7, { y }), S(z + 0.3, 40, 0.7, { y })], { op: 'minus', mat: 'schacht', spiegel: ['y'] });
let bt = 0;
const T = (typ, p, n, spiegel) => ({ id: bt++, typ, p, n, spiegel });
const OBEN = [0, 1, 0], HECK = [0, 0, -1];
const SILBERLANZE = {
  name: 'SL-01 Silberlanze', version: 1, art: 'rumpf',
  koerper: [
    // Hauptrumpf: stumpfes Heck mit Kragen → runder Hals → flache breite Vordersektion → Nadelbug
    K('rumpf', [R(-115, 22, 20, 0.3), R(-110, 24, 22, 0.45), R(-95, 21, 18, 0.45), R(-30, 17, 14.5, 0.5), R(10, 17, 13, 0.8),
      R(40, 22, 10.5, 0.8), R(70, 34, 9, 0.75), R(110, 36, 8, 0.75), R(140, 24, 6, 0.8), R(165, 9, 3.2, 0.9), R(180, 1.2, 0.8, 1)]),
    // Rückengrat mit Kommandobuckel (gepanzert, ohne Fenster), oben und unten
    K('platte', [S(28, 6, 1.4, { fase: 0.5, y: 5.7 }), S(45, 9, 2.8, { fase: 0.5, y: 5.6 }), S(62, 7, 1.8, { fase: 0.5, y: 4.8 }),
      S(100, 6, 1.6, { fase: 0.5, y: 4.3 }), S(140, 4, 1.2, { fase: 0.5, y: 3.1 }), S(165, 2, 0.8, { fase: 0.5, y: 1.7 })], { mat: 'dunkel', spiegel: ['y'] }),
    K('platte', [S(-113, 25, 23, { rundung: 0.45 }), S(-107, 25, 23, { rundung: 0.45 })], { mat: 'dunkel' }),                   // Heckkragen
    K('zylinder', AUSLEGER, { dreh: X38, spiegel: XY }),                                                                         // vier Ausleger
    K('quader', [S(26, 4, 1.4, { fase: 0.3, x: 5 }), S(5, 7, 1.4, { fase: 0.3, x: 7 }), S(-40, 11, 1.4, { fase: 0.3, x: 9.5 }),
      S(-100, 15, 1.4, { fase: 0.3, x: 12.5 })].sort((a, b) => a.z - b.z), { mat: 'dunkel', dreh: X38, spiegel: XY }),          // Stege Rumpf → Ausleger
    BAND(-60), BAND(-150),                                                                                                       // Ringbänder
    K('platte', [S(-90, 1.6, 9, { fase: 0.4, x: 10.4 }), S(-45, 1.6, 8, { fase: 0.4, x: 9.1 })], { mat: 'dunkel', spiegel: ['x'] }), // Flankenpanzer
    NAHT(84, 4.45), NAHT(132, 3.6),                                                                                              // Segmentnähte
  ],
  andock: [],
  bauteile: [
    T('schwer', [12, 4.18, 95], OBEN, XY),                       // Hauptbatterie vorn: 2 oben + 2 unten
    T('schwer', [0, 8.04, -60], OBEN, ['y']),                   // Hauptbatterie achtern: oben + unten
    T('flak', [0, 6.58, 5], OBEN, ['y']), T('flak', [0, 7.06, -20], OBEN, ['y']),
    T('pdc', [12.5, 4.42, 75], OBEN, XY), T('pdc', [11, 3.66, 120], OBEN, XY), T('pdc', [6.5, 8.6, -82], OBEN, XY),
    T('triebwerk_m', [5.2, 4.8, -115], HECK, XY),
    T('steuer', [5, 2.44, 150], OBEN, XY), T('steuer', [4, 9.66, -100], OBEN, XY),
  ],
};

// ---------- 5) TR-20 Hochburg (Runde 39, Nutzer: „ein eigenes, großes Trägerschiff im Stil der Referenzen“) ----------
// TYP übernommen (E-R39-2/E-005), NICHT nachgebaut: langer schwerer Mittelrumpf mit breitem, flachem Bugkopf; zwei lange
// Flugdeck-Ausleger seitlich, über kurze kastige Stege am Rumpf, vorn und hinten offen; Triebwerksblock am Heck.
// EIGEN: 600 m (Bug z 300 … Gondeln z −300), alles kantig (Fasen statt Rundungen). Bugkopf kurz und breit (⅕ der Länge)
// mit Zinnen-Kerben an der Stirn („Hochburg“) und Panzerdeck; Ausleger als Kasten mit durchgehendem Flugdeck-Tunnel
// (Mäuler mit Warnrahmen vorn und hinten, Mittellinie im Deckboden), Deck-Längsschlitz, Hangar-Galerie außen, zwei
// Ringbänder; drei Stege statt zwei; Kommandobuckel ohne Fenster auf dem Rückengrat (unten als Sensorkiel gespiegelt);
// Heck: breiter Block mit 3 × 4 L-Triebwerken im Raster und zwei kantigen Seitengondeln mit je 2 L-Triebwerken
// übereinander, Kühlrippen quer über den Block, Flankenpanzer, Segmentnähte.
// WARUM alles oben/unten gespiegelt (y): Schwerpunkt auf der Rumpfachse → Schub ohne Hebel (flugtauglich per Bau).
// Höhen der Bauteile mit punktInForm gemessen (Oberkante, ±5 cm); Türme leitet turmAusBauteil ohnehin selbst ab.
nr = 0;
const F = (z, b, h, fase, mehr = {}) => S(z, b, h, { fase, ...mehr });
/**
 * Lange Körper mit Zwischenspanten (linear) alle schritt Meter, versetzt um off. WARUM: 270 m lange, wenige Meter
 * breite Dreiecke (Tunnel, Schlitze, Kasten) lassen das CSG lecken — Messung R39: 2194 offene Kanten → 0. Versatz off,
 * damit Plus- und Minus-Spanten nicht auf derselben Ebene liegen.
 */
const LANG = (sp, schritt, off = 0) => sp.flatMap((b, i) => {
  if (!i) return [b];
  const a = sp[i - 1], aus = [], m = (f, t) => (a[f] ?? 0) + ((b[f] ?? 0) - (a[f] ?? 0)) * t;
  for (let z = Math.ceil((a.z + off) / schritt) * schritt - off; z < b.z - 0.5; z += schritt) {
    if (z <= a.z + 0.5) continue;
    const t = (z - a.z) / (b.z - a.z);
    aus.push(S(z, m('b', t), m('h', t), { rundung: m('rundung', t), fase: m('fase', t), x: m('x', t), y: m('y', t) }));
  }
  return [...aus, b];
});
const POD = 72;                                                     // Ausleger-Mitte (x)
const STEG = (z) => K('quader', [F(z - 9, 40, 13, 0.2, { x: 38 }), F(z + 9, 40, 13, 0.2, { x: 38 })], { spiegel: ['x'] });
// WARUM b je Rippe verschieden: gleiche Breite legte ihre Stirnflächen in eine Ebene, 70 m genau auf die Fasenkante des Blocks → CSG-Splitter (Messung R39)
const RIPPE = (z, b) => K('platte', [F(z - 1.5, b, 2.4, 0.4, { y: 20.6 }), F(z + 1.5, b, 2.4, 0.4, { y: 20.6 })], { mat: 'dunkel', spiegel: ['y'] });
const POD_BAND = (z) => K('platte', [F(z - 2, 35.2, 21.2, 0.2, { x: POD }), F(z + 2, 35.2, 21.2, 0.2, { x: POD })], { mat: 'dunkel', spiegel: ['x'] });
const NAHT2 = (z, y) => K('quader', [S(z - 0.4, 80, 2.6, { y }), S(z + 0.4, 80, 2.6, { y })], { op: 'minus', mat: 'schacht', spiegel: ['y'] });
bt = 0;
const HOCHBURG = {
  name: 'TR-20 Hochburg', version: 1, art: 'rumpf',
  koerper: [
    // Mittelrumpf: Heck im Triebwerksblock → gleichmäßig breit → Hals → im Bugkopf
    K('rumpf', LANG([F(-262, 48, 34, 0.25), F(-150, 46, 34, 0.25), F(60, 44, 32, 0.25), F(125, 36, 26, 0.3), F(175, 28, 20, 0.3), F(200, 30, 18, 0.3)], 30, 7)),
    // Bugkopf: kurz, breit und flach, Stirn abgeschrägt
    K('rumpf', [F(182, 30, 20, 0.3), F(205, 70, 22, 0.35), F(255, 76, 20, 0.35), F(284, 64, 15, 0.4), F(300, 40, 8, 0.45)]),
    K('platte', [F(208, 44, 1.6, 0.5, { y: 11.3 }), F(262, 50, 1.6, 0.5, { y: 9.8 })], { mat: 'dunkel', spiegel: ['y'] }),          // Bug-Panzerdeck
    K('quader', [S(284, 8, 30, { x: 15 }), S(302, 8, 30, { x: 15 })], { op: 'minus', mat: 'schacht', spiegel: ['x'] }),               // Zinnen-Kerben
    K('platte', [F(183, 33, 23, 0.3), F(189, 33, 23, 0.3)], { mat: 'dunkel' }),                                                        // Halsring
    // Rückengrat + Kommandobuckel (gepanzert, ohne Fenster), unten als Sensorkiel gespiegelt
    K('platte', LANG([F(-215, 9, 1.6, 0.5, { y: 17.4 }), F(-150, 9, 1.6, 0.5, { y: 17.4 }), F(60, 9, 1.6, 0.5, { y: 16.4 }), F(120, 8, 1.6, 0.5, { y: 13.6 })], 25, 7), { mat: 'dunkel', spiegel: ['y'] }),
    K('trapez', [F(15, 12, 3, 0.35, { y: 16.6 }), F(28, 20, 9, 0.35, { y: 19 }), F(62, 20, 9, 0.35, { y: 19 }), F(78, 12, 3, 0.35, { y: 16.3 })], { mat: 'dunkel', spiegel: ['y'] }),
    K('platte', [F(-140, 1.6, 18, 0.4, { x: 23.2 }), F(-30, 1.6, 17, 0.4, { x: 22.6 })], { mat: 'dunkel', spiegel: ['x'] }),          // Flankenpanzer
    NAHT2(-120, 17.5), NAHT2(145, 12.3),                                                                                                // Segmentnähte
    // Triebwerksblock + Seitengondeln
    K('rumpf', [F(-292, 82, 40, 0.3), F(-238, 84, 42, 0.3), F(-224, 84, 42, 0.3), F(-206, 50, 35, 0.3)]),
    K('rumpf', [F(-300, 18, 28, 0.3, { x: 50 }), F(-290, 20, 30, 0.3, { x: 50 }), F(-240, 20, 30, 0.3, { x: 50 }), F(-226, 14, 22, 0.35, { x: 48 })], { spiegel: ['x'] }),
    K('platte', [F(-297, 21, 31, 0.3, { x: 50 }), F(-293, 21, 31, 0.3, { x: 50 })], { mat: 'dunkel', spiegel: ['x'] }),               // Gondel-Kragen
    RIPPE(-280, 64), RIPPE(-265, 60), RIPPE(-250, 56),                                                                                  // Kühlrippen
    // Flugdeck-Ausleger: Kasten, drei Stege, Ringbänder
    K('quader', LANG([F(-152, 28, 15, 0.25, { x: POD }), F(-138, 34, 20, 0.2, { x: POD }), F(102, 34, 20, 0.2, { x: POD }), F(116, 28, 15, 0.25, { x: POD })], 25, 7), { spiegel: ['x'] }),
    STEG(-95), STEG(-15), STEG(65),
    POD_BAND(-100), POD_BAND(-15),
    // Hangars: durchgehender Flugdeck-Tunnel, Warnrahmen an beiden Mäulern, Mittellinie im Deckboden
    K('quader', LANG([S(-151.5, 22, 8, { x: POD }), S(115.5, 22, 8, { x: POD })], 20), { op: 'minus', mat: 'schacht', spiegel: ['x'] }),
    K('quader', [S(113.5, 25, 11, { x: POD }), S(117, 25, 11, { x: POD })], { op: 'minus', mat: 'warn', spiegel: ['x'] }),
    K('quader', [S(-153, 25, 11, { x: POD }), S(-149.5, 25, 11, { x: POD })], { op: 'minus', mat: 'warn', spiegel: ['x'] }),
    K('quader', LANG([S(-151.5, 1.2, 0.8, { x: POD, y: -4.2 }), S(115.5, 1.2, 0.8, { x: POD, y: -4.2 })], 20), { op: 'minus', mat: 'warn', spiegel: ['x'] }),
    K('quader', LANG([S(-110, 3, 2, { x: POD, y: 10 }), S(80, 3, 2, { x: POD, y: 10 })], 20), { op: 'minus', mat: 'schacht', spiegel: ['x', 'y'] }), // Deck-Längsschlitz
    K('quader', LANG([S(-90, 5, 7, { x: POD + 17 }), S(60, 5, 7, { x: POD + 17 })], 20), { op: 'minus', mat: 'schacht', spiegel: ['x'] }),          // Hangar-Galerie außen
  ],
  andock: [],
  bauteile: [
    T('schwer', [16, 11.2, 240], OBEN, XY),                                                    // Hauptbatterie auf dem Bug-Panzerdeck
    T('flak', [0, 15.1, 105], OBEN, ['y']), T('flak', [0, 17.7, -40], OBEN, ['y']), T('flak', [0, 18.2, -185], OBEN, ['y']), // Rückengrat
    T('flak', [POD - 10, 10, 50], OBEN, XY), T('flak', [POD - 10, 10, -85], OBEN, XY),          // Ausleger innen
    T('pdc', [POD + 12, 10, 85], OBEN, XY), T('pdc', [POD + 12, 10, 20], OBEN, XY),             // Ausleger außen
    T('pdc', [POD + 12, 10, -50], OBEN, XY), T('pdc', [POD + 12, 10, -120], OBEN, XY),
    T('pdc', [28, 10.6, 225], OBEN, XY),                                                         // Bugkopf außen
    T('triebwerk_l', [11.5, 13, -292], HECK, XY), T('triebwerk_l', [29, 13, -292], HECK, XY),   // Block 3 × 4
    // WARUM Mittelreihe nur x-gespiegelt: eine y-Spiegelung bei y = 0 legte eine zweite Düse genau auf die erste
    T('triebwerk_l', [11.5, 0, -292], HECK, ['x']), T('triebwerk_l', [29, 0, -292], HECK, ['x']),
    T('triebwerk_l', [50, 8, -300], HECK, XY),                                                 // Gondeln 2 × 2
    T('steuer', [24, 8.2, 276], OBEN, XY), T('steuer', [30, 20.4, -272], OBEN, XY),
    // R40: Zerleger-Flak, 2 oben + 2 unten auf der Mittelrumpf-Schulter neben dem Rückengrat, vor dem Triebwerksblock.
    // WARUM am ENDE: Bauteil-ids und Turm-Reihenfolge der alten Geschütze bleiben (Turmnummer = Index). WARUM XY:
    // Schwerpunkt bleibt auf der Rumpfachse (flugtauglich per Bau).
    T('zerleger', [14, 16.82, -110], OBEN, XY),
    // R41 (E-R41-5): Schrotkästen, 2 oben + 2 unten auf der Mittellinie — Bugkopf zwischen den Hauptbatterien und den
    // Zinnen-Kerben, Heck auf dem Triebwerksblock vor der Kühlrippe z −250. WARUM am ENDE: alte Turmnummern bleiben.
    // WARUM nur y gespiegelt: x = 0 → Schwerpunkt bleibt auf der Achse. Höhen = Oberkante (turmAusBauteil, ±5 cm).
    T('schrot', [0, 8.8, 272], OBEN, ['y']), T('schrot', [0, 21.0, -236], OBEN, ['y']),
  ],
};

// ---------- 6) TR-30 Woge (Runde 48, ersetzt die TR-30 Warte — E-R48-2; Nutzer-Wahl A1) ------------------------------
// Entwurf: .claude/team/protokolle/r48-entwurf/traeger.md (Nachtrag A1: „Kern + Kapselgondeln an Bogenstegen“; Nutzer:
// „nicht nur 2 große Körper, sondern auch Teilkörper, die zusammengefügt werden“). Rundungen als Formsprache, kein Bug,
// keine Bordwand: flacher Linsenkern (Stadion-Querschnitt), Sensorkopf am Hals, Heckmodul am Hals, Rückenschale „Woge“
// mit Stufenkinn, je Seite eine Hangarkapsel und eine Triebwerkskapsel (Stange dazwischen) an gewölbten Bogenstegen.
// Die Kanzel ist das Bauteil bruecke (bruecke.js, E-R48-3) — es steht auf dem Kinn; das Kinn bleibt Rumpfkörper.
// WARUM Teilkörper höchstens 1 m ineinander: die Masse zählt je Körper (flug.js) — Muffen und Bänder sind deshalb Spanten
// desselben Körpers, keine umschließenden Ringe (Messung Entwurf: Klammerringe zählten 7 500 m³ doppelt).
// WARUM kugeln 'jeKoerper': Kugeln über die ganze Hülle überbrückten die Lücke Kern ↔ Kapseln (Schüsse träfen ins Leere).
// WARUM Triebwerke auf Schwerpunkthöhe (WOGE_WT_Y, gemessen, Fixpunkt): Woge und Kanzel liegen nur oben.
nr = 0; bt = 0;
/** Spant mit Eck-Radien: Oberkante oben, Unterkante unten, Radius oben rO / unten rU (m), Mitte x. Stadion = rO = rU = h/2. */
const RS = (z, b, oben, unten, rO = (oben - unten) / 2, rU = rO, x = 0) => ({ z, b, h: oben - unten, rundung: 0, fase: 0, ...(x && { x }),
  y: (oben + unten) / 2, ecken: [{ r: rO }, { r: rO }, { r: rU }, { r: rU }] });
const rr = (v) => Math.round(v * 1000) / 1000;
/** Zwischenspant bei z (linear, auch die Eck-Radien). */
const RS_BEI = (sp, z) => {
  let i = 0; while (i < sp.length - 2 && z > sp[i + 1].z) i++;
  const a = sp[i], b = sp[i + 1], t = (z - a.z) / (b.z - a.z), m = (f) => rr((a[f] ?? 0) + ((b[f] ?? 0) - (a[f] ?? 0)) * t);
  return { z, b: m('b'), h: m('h'), rundung: 0, fase: 0, ...(m('x') && { x: m('x') }), y: m('y'), ecken: a.ecken.map((e, j) => ({ r: rr(e.r + (b.ecken[j].r - e.r) * t) })) };
};
/** Wie LANG, aber mit Eck-Radien: Zwischenspanten alle schritt m (Lernbuch R39: lange Dreiecke lassen das CSG lecken). */
const LANG_R = (sp, schritt, off = 0) => sp.flatMap((b, i) => {
  if (!i) return [b];
  const a = sp[i - 1], aus = [];
  for (let z = Math.ceil((a.z + off) / schritt) * schritt - off; z < b.z - 0.5; z += schritt) if (z > a.z + 0.5) aus.push(RS_BEI([a, b], z));
  return [...aus, b];
});
/** Bänder (0,6 m Panzerring, 4 m breit) als Spanten DESSELBEN Körpers bei den z in zs. */
const BAENDER = (sp, zs, d = 0.6) => {
  const neu = [];
  for (const zc of zs) for (const [dz, auf] of [[-2.1, 0], [-2, d], [2, d], [2.1, 0]]) {
    const s = RS_BEI(sp, zc + dz);
    neu.push(auf ? { ...s, b: rr(s.b + 2 * auf), h: rr(s.h + 2 * auf), ecken: s.ecken.map((e) => ({ r: rr(e.r + auf) })) } : s);
  }
  return [...sp.filter((s) => !zs.some((zc) => Math.abs(s.z - zc) <= 2.2)), ...neu].sort((a, b) => a.z - b.z);
};
const UNTEN = [0, -1, 0];
const XK = 76;                          // Kapsel-Mitte (x)
const YK = 21, ZA = -40;                // Kanzelboden (Anker y) und Anker z — Kinn-Oberkante = YK − 0,4 (Bauteil-Fuß)
const WOGE_WT_Y = 1.83;                 // Schwerpunkthöhe (gemessen) — 2 Reihen Triebwerke symmetrisch dazu
const WT_A = 5.5;                       // Reihenabstand zur Schwerpunkthöhe
const KERN = LANG_R([RS(-168, 24, 7, -7), RS(-160, 50, 12, -12), RS(-146, 64, 15, -15), RS(60, 64, 15, -15), RS(130, 56, 13.5, -13.5),
  RS(158, 40, 10, -10), RS(172, 16, 5, -5)], 25, 3);
const KAPSEL_V = (x) => BAENDER([RS(-6, 12, 5, -5, 5, 5, x), RS(4, 26, 11, -11, 11, 11, x), RS(18, 34, 16, -16, 16, 16, x), RS(104, 34, 16, -16, 16, 16, x),
  RS(110, 32, 15, -15, 14, 14, x), RS(112, 30, 14, -14, 12, 12, x)], [30, 88]);
const KAPSEL_H = (x) => BAENDER([RS(-206, 30, 14, -14, 14, 14, x), RS(-204, 36, 17, -17, 17, 17, x), RS(-199, 36, 17, -17, 17, 17, x), RS(-198, 34, 16, -16, 16, 16, x),
  RS(-80, 34, 16, -16, 16, 16, x), RS(-64, 26, 10, -10, 10, 10, x), RS(-56, 12, 5, -5, 5, 5, x)], [-165, -130, -100]);
/** Bogensteg vom Kern (x 31) zur Kapsel (x 60), gewölbt nach oben; Körper-Z = Form-+X (dreh 90° um Y). */
const BOGEN = (z) => K('rumpf', [RS(31, 14, 5, -5, 3, 3), RS(38, 12, 9, 0, 3, 3), RS(45.5, 11, 11, 2.5, 3, 3), RS(53, 12, 9, 0, 3, 3), RS(60, 14, 5, -5, 3, 3)],
  { mat: 'dunkel', pos: [0, 0, z], dreh: [0, 90, 0], spiegel: ['x'] });
/** Segmentnaht quer über Ober- und Unterseite des Kerns (0,6 m tief). WARUM Details als Minus: Plus-Körper kosten Kugeln (je Körper). */
const NAHT_W = (z) => K('quader', [S(z - 0.4, 70, 1.2, { y: 15 }), S(z + 0.4, 70, 1.2, { y: 15 })], { op: 'minus', mat: 'schacht', spiegel: ['y'] });
const WOGE = {
  name: 'TR-30 Woge', version: 1, art: 'rumpf', kugeln: 'jeKoerper',
  koerper: [
    // Kern (Linse 64 × 30 m, Stadion), Segmentnähte
    K('rumpf', KERN), NAHT_W(20), NAHT_W(100),
    // Plattenfugen längs am Deckrand (oben + unten) und Mittelfuge über der Woge
    // WARUM unterbrochen an der Quernaht z 20: kreuzende Fugen ließen das CSG lecken (3 offene Kanten); erst vor der Kanzel
    K('quader', LANG([S(-45, 0.8, 1, { x: 17, y: 15 }), S(18.5, 0.8, 1, { x: 17, y: 15 })], 25, 11), { op: 'minus', mat: 'schacht', spiegel: ['x', 'y'] }),
    K('quader', LANG([S(21.5, 0.8, 1, { x: 17, y: 15 }), S(96, 0.8, 1, { x: 17, y: 15 })], 25, 11), { op: 'minus', mat: 'schacht', spiegel: ['x', 'y'] }),
    K('quader', LANG([S(-150, 0.8, 1.2, { y: 27.5 }), S(-90, 0.8, 1.2, { y: 27.5 })], 25, 11), { op: 'minus', mat: 'schacht' }),
    // Sensorkopf am Hals (Muffe am Kopf-Ende)
    K('rumpf', [RS(171, 12, 4, -4), RS(194, 12, 4, -4), RS(195, 18, 5.5, -5.5), RS(199, 18, 5.5, -5.5)], { mat: 'dunkel' }),
    K('rumpf', [RS(198, 18, 3, -3), RS(208, 44, 6.5, -6.5), RS(225, 54, 7, -7), RS(240, 42, 5.5, -5.5), RS(250, 12, 2, -2)]),
    // Heckmodul am Hals (Muffe am Heck-Ende)
    K('rumpf', [RS(-181, 24, 7, -7), RS(-177, 24, 7, -7), RS(-176, 18, 5, -5), RS(-167, 18, 5, -5)], { mat: 'dunkel' }),
    K('rumpf', [RS(-230, 72, 13, -13, 6, 6), RS(-200, 76, 14, -14, 7, 7), RS(-186, 54, 11, -11, 6, 6), RS(-180, 24, 6, -6)]),
    // Woge: Rückenschale hinter der Kanzel, überragt den Kern seitlich; Kinn (Stufe) unter der Kanzel, Stirn geneigt
    K('rumpf', [RS(-162, 30, 21, 14, 4, 1), RS(-150, 58, 26.5, 14, 7, 1), RS(-140, 70, 27.5, 14, 8, 1), RS(-71, 70, 27.5, 14, 8, 1), RS(-59, 60, 27.5, 14, 7, 1),
      RS(-52, 46, 26.5, 14, 5, 1)]),
    K('rumpf', [RS(ZA - 11, 30, YK - 0.4, 14, 2, 1), RS(ZA + 6.5, 30, YK - 0.4, 14, 2, 1), RS(ZA + 8.5, 26, YK - 2.4, 14, 2, 1), RS(ZA + 10.5, 20, 16, 14, 0.8, 0.5)]),
    // Kapseln: vorn Hangarkapsel (Maul nach vorn), hinten Triebwerkskapsel, dazwischen die Stange
    K('rumpf', KAPSEL_V(XK), { spiegel: ['x'] }),
    K('rumpf', KAPSEL_H(XK), { spiegel: ['x'] }),
    K('rumpf', [RS(-57, 10, 4, -4, 4, 4, XK), RS(-5, 10, 4, -4, 4, 4, XK)], { mat: 'dunkel', spiegel: ['x'] }),
    K('quader', LANG([S(50, 20, 14, { x: XK }), S(114, 20, 14, { x: XK })], 20, 7), { op: 'minus', mat: 'schacht', spiegel: ['x'] }),
    K('quader', [S(110.5, 24, 18, { x: XK }), S(114, 24, 18, { x: XK })], { op: 'minus', mat: 'warn', spiegel: ['x'] }),
    // Warnstreifen quer über Rücken und Bauch der Hangarkapseln (vor den Manöverblöcken) und am Heck der Triebwerkskapseln
    K('quader', [S(99, 14, 0.8, { x: XK, y: 16 }), S(101.5, 14, 0.8, { x: XK, y: 16 })], { op: 'minus', mat: 'warn', spiegel: ['x', 'y'] }),
    K('quader', [S(-192, 14, 0.8, { x: XK, y: 16 }), S(-189.5, 14, 0.8, { x: XK, y: 16 })], { op: 'minus', mat: 'warn', spiegel: ['x', 'y'] }),
    // Bogenstege je Seite: an der Hangarkapsel und an der Triebwerkskapsel
    BOGEN(60), BOGEN(-125),
  ],
  andock: [],
  bauteile: [
    T('schwer', [13, 13.82, 115], OBEN, ['x']), T('schwer', [13, -14.57, 80], UNTEN, ['x']),                         // Hauptbatterie Kern oben/unten
    T('flak', [XK, 16, 50], OBEN, ['x']), T('flak', [XK, 16, -110], OBEN, ['x']), T('flak', [24, 27.5, -110], OBEN, ['x']),
    T('flak', [XK, -16, 40], UNTEN, ['x']), T('flak', [XK, -16, -90], UNTEN, ['x']),
    T('pdc', [14, 6.91, 222], OBEN, ['x']), T('pdc', [XK, 16, -155], OBEN, ['x']), T('pdc', [26, 13.6, -212], OBEN, ['x']),
    T('pdc', [14, -6.91, 222], UNTEN, ['x']), T('pdc', [XK, -16, -160], UNTEN, ['x']), T('pdc', [16, -15, -60], UNTEN, ['x']),
    ...[WOGE_WT_Y + WT_A, WOGE_WT_Y - WT_A].flatMap((y) => [T('triebwerk_l', [5.5, y, -230], HECK, ['x']), T('triebwerk_l', [16.5, y, -230], HECK, ['x']),
      T('triebwerk_l', [27.5, y, -230], HECK, ['x']), T('triebwerk_l', [XK, y, -206], HECK, ['x'])]),                    // 12 Heck + 4 Kapseln
    T('steuer', [XK, 16, 95], OBEN, ['x']), T('steuer', [XK, -16, 95], UNTEN, ['x']),
    T('steuer', [26, 13.27, -222], OBEN, ['x']), T('steuer', [26, -13.27, -222], UNTEN, ['x']),
    // Zerleger und Schrot am Ende der Turmliste (Reihenfolge wie Hochburg/Warte)
    T('zerleger', [26, 27.5, -140], OBEN, ['x']), T('zerleger', [16, -15, -130], UNTEN, ['x']),
    T('schrot', [0, 27.5, -75], OBEN), T('schrot', [0, 11, 150], OBEN), T('schrot', [0, 5.9, 236], OBEN), T('schrot', [0, -15, 40], UNTEN),
    // Brücke (Kanzelmodul, Bauteil) auf dem Kinn: Fuß = Kinn-Oberkante, Anker 0,4 m darüber
    T('bruecke', [0, YK - 0.4, ZA], OBEN),
  ],
};

export const BEISPIEL_SCHIFFE = [SILBERLANZE, HOCHBURG, WOGE];
