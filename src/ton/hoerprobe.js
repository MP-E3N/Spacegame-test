// ZWECK: Hörprobe für den Nutzer (R28, Toningenieur; R30 umgestellt): spielt in ~65 s jeden Klang einmal. ZUERST die
//        R30-Neubauten direkt nacheinander (Nutzer: „vor allem für den Alarm und die Einschläge auf der Panzerung“):
//        Alarm Gelb, Alarm Rot, Treffer leicht/mittel/schwer — danach Entwarnung, Grundschicht in Ruhe, Schritte,
//        Bedienung, Flackern, Flak, Schaden, Stromausfall + Anlauf, Aufstehen. Die Lage (Alarm, Flak, Schaden, Strom) wird dafür über
//        ton.lageVorgabe überschrieben; danach gilt wieder die echte Lage.
// LIEFERT: starteHoerprobe(ton, { zeitgeber?, melde? }) → { stop(), schritte (Zahl), dauer (s) }
// REGEL: braucht einen gestarteten Ton (ton.start() nach Nutzergeste) und ein laufendes ton.aktualisiere() (Spielschleife).
//        `melde(text)` (optional) zeigt, was gerade klingen soll — z. B. console.log oder eine HUD-Meldung.

const PULT = { navigator: { x: 0, y: 1.1, z: 3.5 }, links: { x: 2.9, y: 1.1, z: 1.7 }, rechts: { x: -2.9, y: 1.1, z: 1.7 } };
const RUHE = { flakRate: 0, alarm: 'gruen', schaden: 0, stromAus: false };

/** [Zeit s, Text, Aktion(ton, vorgabe)] — vorgabe ist das Lage-Objekt der Hörprobe (wird verändert). */
const DREHBUCH = [
  // WARUM erst Grün (still): der Alarm klingt nur beim WECHSEL — steht das Spiel schon auf Gelb, bliebe „Gelb“ sonst stumm
  [0, 'Hörprobe: zuerst Alarm und Einschläge (neu in R30), danach alles andere', (t, v) => { t.inBruecke(true); v.alarm = 'gruen'; t.ereignis('alarm', 0); }],
  [2.5, 'Alarm Gelb (zwei lange, tiefe Horn-Stöße)', (t, v) => { v.alarm = 'gelb'; t.ereignis('alarm', 1); }],
  [7, 'Alarm Rot (Gefechtsalarm: 3 × 3 kurze Horn-Stöße, danach tiefer Puls im Hintergrund)', (t, v) => { v.alarm = 'rot'; t.ereignis('alarm', 2); }],
  [13, 'Treffer leicht (Autokanone auf der Panzerung)', (t) => t.ereignis('treffer', 0.25)],
  [15.5, 'Treffer mittel (von Backbord)', (t) => t.ereignis('treffer', 0.55, { x: 5.5, y: 2, z: 1 })],
  [18.5, 'Treffer schwer (Druckstoß, Platten dröhnen, Trümmer rieseln, Grundschicht duckt weg)', (t) => t.ereignis('treffer', 1)],
  [22.5, 'Entwarnung (Grün: ein absinkender Horn-Stoß)', (t, v) => { v.alarm = 'gruen'; t.ereignis('alarm', 0); }],
  [25, 'Grundschicht in Ruhe: Reaktorbrummen, Lüftung, Trafo, ab und zu Relais/Knarzen/Funk', () => {}],
  ...[0, 1, 2, 3, 4, 5].map((i) => [29 + i * 0.55, i ? null : 'Schritte auf dem Gitterboden (von links nach vorn)',
    (t) => t.ereignis('schritt', 0.8, { x: 2.5 - i * 0.5, y: 0, z: 0.5 + i * 0.5 })]),
  [32.6, 'Posten übernehmen (Sitz, Schütz, Bereit-Summer)', (t) => t.ereignis('posten', 1, PULT.navigator)],
  [33.8, 'Knopf (Taster + kurzer Summer)', (t) => t.ereignis('knopf', 1, PULT.navigator)],
  [34.6, 'Kippschalter', (t) => t.ereignis('schalter', 1, PULT.navigator)],
  [35.4, 'Wegpunkt gesetzt', (t) => t.ereignis('wegpunkt')],
  [36.2, 'Ziel priorisiert', (t) => t.ereignis('prio')],
  [37.0, 'Meldung', (t) => t.ereignis('meldung')],
  [39, 'Licht flackert (Röhren ticken, Brummen setzt aus)', (t) => t.ereignis('flackern', 0.8)],
  [42, 'eigene Flak feuert unter Alarm Rot (dumpfes Bummern durch den Rumpf)', (t, v) => { v.alarm = 'rot'; v.flakRate = 0.6; t.ereignis('alarm', 2); }],
  [47, 'Treffer im Gefecht (schwer, dann zwei leichte)', (t) => t.ereignis('treffer', 0.9)],
  [47.6, null, (t) => t.ereignis('treffer', 0.3, PULT.rechts)],
  [48.1, null, (t) => t.ereignis('treffer', 0.35, PULT.links)],
  [50, 'Schaden hoch: Knarzen und Zischen öfter', (t, v) => { v.schaden = 0.85; }],
  [52, 'Stromausfall (Schütz fällt, Heulen nach unten, Lüftung läuft aus)', (t, v) => { v.stromAus = true; t.ereignis('stromausfall', 3); }],
  [56, 'Strom wieder an (Anlauf-Surren, Brummen kommt zurück)', (t, v) => { v.stromAus = false; t.ereignis('stromAn'); }],
  [60, 'Feuer ein, Entwarnung (Grün)', (t, v) => { v.flakRate = 0; v.alarm = 'gruen'; v.schaden = 0; t.ereignis('alarm', 0); }],
  [63, 'Aufstehen', (t) => t.ereignis('aufstehen', 1, PULT.navigator)],
  [65, 'Ende der Hörprobe — echte Lage gilt wieder', (t) => { t.lageVorgabe = null; }],
];

export function starteHoerprobe(ton, { zeitgeber = globalThis.setTimeout, stopper = globalThis.clearTimeout, melde = () => {} } = {}) {
  const vorgabe = { ...RUHE };
  ton.lageVorgabe = vorgabe;
  const uhren = DREHBUCH.map(([s, text, tu]) => zeitgeber(() => { if (text) melde(`Hörprobe ${s.toFixed(0)} s: ${text}`); tu(ton, vorgabe); }, s * 1000));
  return {
    stop() { for (const u of uhren) stopper?.(u); ton.lageVorgabe = null; },
    schritte: DREHBUCH.length, dauer: DREHBUCH[DREHBUCH.length - 1][0],
  };
}
