// ZWECK: Hörprobe für den Nutzer (R28, Toningenieur): spielt in ~50 s jeden Klang einmal in sinnvoller Reihenfolge —
//        Grundschicht in Ruhe, Schritte, Bedienung, Flackern, Alarm Gelb/Rot, Flak, Treffer leicht/mittel/schwer,
//        Schaden, Stromausfall + Anlauf, Entwarnung. Die Lage (Alarm, Flak, Schaden, Strom) wird dafür über
//        ton.lageVorgabe überschrieben; danach gilt wieder die echte Lage.
// LIEFERT: starteHoerprobe(ton, { zeitgeber?, melde? }) → { stop(), schritte (Zahl), dauer (s) }
// REGEL: braucht einen gestarteten Ton (ton.start() nach Nutzergeste) und ein laufendes ton.aktualisiere() (Spielschleife).
//        `melde(text)` (optional) zeigt, was gerade klingen soll — z. B. console.log oder eine HUD-Meldung.

const PULT = { navigator: { x: 0, y: 1.1, z: 3.5 }, links: { x: 2.9, y: 1.1, z: 1.7 }, rechts: { x: -2.9, y: 1.1, z: 1.7 } };
const RUHE = { flakRate: 0, alarm: 'gruen', schaden: 0, stromAus: false };

/** [Zeit s, Text, Aktion(ton, vorgabe)] — vorgabe ist das Lage-Objekt der Hörprobe (wird verändert). */
const DREHBUCH = [
  [0, 'Grundschicht in Ruhe: Reaktorbrummen (Schwebung), Lüftung, Trafo, ab und zu Relais/Knarzen/Funk', (t) => t.inBruecke(true)],
  ...[0, 1, 2, 3, 4, 5].map((i) => [6 + i * 0.55, i ? null : 'Schritte auf dem Gitterboden (von links nach vorn)',
    (t) => t.ereignis('schritt', 0.8, { x: 2.5 - i * 0.5, y: 0, z: 0.5 + i * 0.5 })]),
  [9.6, 'Posten übernehmen (Sitz + Einschalt-Ton)', (t) => t.ereignis('posten', 1, PULT.navigator)],
  [10.8, 'Knopf (Taster + Quittung)', (t) => t.ereignis('knopf', 1, PULT.navigator)],
  [11.6, 'Kippschalter', (t) => t.ereignis('schalter', 1, PULT.navigator)],
  [12.4, 'Wegpunkt gesetzt', (t) => t.ereignis('wegpunkt')],
  [13.2, 'Ziel priorisiert', (t) => t.ereignis('prio')],
  [14.0, 'Meldung', (t) => t.ereignis('meldung')],
  [16, 'Licht flackert (Röhren ticken, Brummen setzt aus)', (t) => t.ereignis('flackern', 0.8)],
  [19, 'Alarm Gelb (zwei Glockentöne)', (t, v) => { v.alarm = 'gelb'; t.ereignis('alarm', 1); }],
  [23, 'Alarm Rot (Zwei-Ton ×3, danach tiefer Puls im Hintergrund)', (t, v) => { v.alarm = 'rot'; t.ereignis('alarm', 2); }],
  [29, 'eigene Flak feuert (dumpfes Bummern durch den Rumpf)', (t, v) => { v.flakRate = 0.6; }],
  [32, 'Treffer leicht', (t) => t.ereignis('treffer', 0.25)],
  [34, 'Treffer mittel (von Backbord)', (t) => t.ereignis('treffer', 0.55, { x: 5.5, y: 2, z: 1 })],
  [36.5, 'Treffer schwer (Grundschicht duckt weg, Trümmer rasseln)', (t) => t.ereignis('treffer', 1)],
  [38, 'Schaden hoch: Knarzen und Zischen öfter', (t, v) => { v.schaden = 0.85; }],
  [40, 'Stromausfall (Schütz fällt, Heulen nach unten, Lüftung läuft aus)', (t, v) => { v.stromAus = true; t.ereignis('stromausfall', 3); }],
  [44, 'Strom wieder an (Anlauf-Surren, Brummen kommt zurück)', (t, v) => { v.stromAus = false; t.ereignis('stromAn'); }],
  [48, 'Feuer ein, Entwarnung (Grün)', (t, v) => { v.flakRate = 0; v.alarm = 'gruen'; v.schaden = 0; t.ereignis('alarm', 0); }],
  [51, 'Aufstehen', (t) => t.ereignis('aufstehen', 1, PULT.navigator)],
  [53, 'Ende der Hörprobe — echte Lage gilt wieder', (t) => { t.lageVorgabe = null; }],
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
