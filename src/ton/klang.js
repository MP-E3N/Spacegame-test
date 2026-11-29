// ZWECK: Zentrale Stell-Tabelle aller Klänge (R28, Toningenieur). Jede Zahl hier ist ein Regler — Rezepte
//        (rezepte.js), Grundschicht (grundschicht.js) und Mischung (ton.js) lesen NUR von hier.
// LIEFERT: KLANG (Objekt, zur Laufzeit änderbar: `spiel.ton.KLANG.grund.brumm.pegel = 0.3` wirkt beim nächsten
//          Ereignis bzw. nach ton.neuAufbauen() für die Grundschicht).
// REGEL: Pegel linear (0..1, Faktor auf den Bus), Frequenzen Hz, Zeiten s. Paare [a, b] = Zufallsbereich bzw.
//        [ruhig, schlimm] (z. B. Abstand bei Schaden 0 → 1). Spitzen bleiben unter −1 dBFS (Begrenzer + mix.ausgang + mix.sicherung).
// WARUM so viele Einzelwerte: Hörprobe macht der Nutzer — er soll ohne Code-Verständnis „Brummen leiser“,
//        „Alarm kürzer“ drehen können. Stil (Agent-Datei): gepanzerter Gefechtsstand, industriell, gedämpft,
//        eigene Klänge (E-005) — kein bekannter Erkennungsklang nachgebaut.

export const KLANG = {
  // ---------------------------------------------------------------- Mischung
  mix: {
    gesamt: 0.8,                 // Hauptlautstärke bei setzeLautstaerke(1)
    ausgang: 0.89,               // Schutz nach dem Begrenzer (≈ −1 dBFS)
    sicherung: { knie: 0.7, decke: 0.89 }, // R30: weiche Decke ganz am Ende (linear bis knie, nie über decke = −1 dBFS)
    busse: { grund: 0.55, bedienung: 0.5, ereignis: 0.95, alarm: 0.55 },
    hall: { grund: 0.1, bedienung: 0.14, ereignis: 0.45, alarm: 0.4 },  // Anteil je Bus in den Raumhall (R30: Alarm hallt deutlich)
    hallPegel: 0.55,
    deckel: { bedienung: 6, ereignis: 5, alarm: 2 }, // Stimmen-Höchstzahl je Bus (älteste wird abgeblendet)
    begrenzer: { schwelle: -8, knie: 3, verhaeltnis: 14, angriff: 0.002, freigabe: 0.22 },
    blende: 0.35,                // s: Grundschicht ein/aus beim Betreten/Verlassen der Brücke
    duck: { ab: 0.25, leicht: 0.8, tief: 0.3, halten: [0.12, 0.35], zurueck: 0.7 }, // Treffer ab Stärke ab drückt die Grundschicht:
                                 // Faktor leicht → tief und Haltezeit wachsen mit der Stärke (R30), Rückkehr s
    vorlauf: 0.012,              // s Planungsvorlauf (verhindert Knackser durch „Zeit schon vorbei“)
  },

  // ---------------------------------------------------------------- Raum (PannerNode, Meter)
  raum: { modell: 'HRTF', abstandModell: 'inverse', ref: 1.6, max: 25, abfall: 1.0 },
  // R30: Raum-Moden nur noch tief, schwach und verrauscht (die alten Sinus-Moden bis 1,9 kHz klingelten in JEDEM Hall mit
  // — Teil des „Glockenspiels“); dafür frühe Reflexionen der Stahlwände [s, Pegel].
  hall: { dauer: 1.25, abkling: 0.3, hell: 0.3, moden: [[97, 0.5], [151, 0.42], [233, 0.3], [367, 0.18]], modenAnteil: 0.05,
          frueh: [[0.0068, 0.55], [0.0113, 0.42], [0.0171, 0.34], [0.0236, 0.27], [0.0312, 0.2], [0.0425, 0.14]] },
  orte: {                        // feste Quellen im Raum (Raum-Meter, +Z Bug, +X Backbord, +Y oben)
    lautsprecher: { x: 0, y: 4.3, z: 0.6 },   // Funk aus der Decke über dem Tisch
    raumX: [-5.8, 5.8], raumY: [0.3, 4.7], raumZ: [-4.8, 4.8], // Knarzer/Relais/Zischen zufällig an den Wänden
  },

  // ---------------------------------------------------------------- Grundschicht (läuft dauernd, nur in der Brücke)
  grund: {
    brumm: { f: 44, schwebung: 0.31, ober: 2.0, oberPegel: 0.3, dritte: 3.02, drittePegel: 0.08, tief: 190, pegel: 0.55,
             atemHz: 0.065, atemTiefe: 0.1, rot: 1.18 },
    lueftung: { pegel: 0.15, f: 480, q: 0.55, tief: 1500, wiegeHz: 0.11, wiegeTiefe: 110 },
    trafo: { f: 100, pegel: 0.03, band: 300, q: 5, oberF: 300, oberPegel: 0.012, schwankHz: 0.23, schwankTiefe: 0.35 },
    puls: { f: 34, hz: 1 / 1.8, pegel: 0.3, blende: 1.5 }, // Alarm Rot: tiefer Puls im Takt der Leuchtbänder (1,8 s)
    knarz: { abstand: [30, 6], pegel: 0.2, f: [120, 240], q: 13, dauer: [0.5, 1.4], fall: 0.7 },
    relais: { abstand: [15, 8], pegel: 0.1, hoch: 2400 },
    zisch: { ab: 0.3, abstand: [50, 9], pegel: 0.06, f: 5200, dauer: [0.6, 1.8] },
    funk: { abstand: [26, 13], pegel: 0.05, band: 1650, q: 2.4, wackel: 0.18, piep: 1310, piepPegel: 0.035,
            dauer: [1.2, 3.0], stueck: [0.07, 0.32], luecke: [0.03, 0.18], sperrePegel: 0.04 },
    flak: { proS: 6.5, pegel: 0.55, f: [66, 29], tief: 150, dauer: 0.42, rasselPegel: 0.06, stimmen: 3, streu: 0.35 },
    strom: { abfallS: 2.4, tiefFaktor: 0.55, rest: 0.1, lueftungAusS: 4.5, anlaufS: 2.2, surr: [60, 540, 380],
             surrPegel: 0.08, heulPegel: 0.1, heul: [420, 38], klackPegel: 0.25 },
    flackern: { ticks: [5, 11], tickPegel: 0.22, summ: 100, summBand: 1400, summPegel: 0.05, aussetzer: 0.35 },
  },

  // ---------------------------------------------------------------- Bedienung (kurz, trocken, nah)
  // R30 (Nutzer: „hört sich wie ein Glockenspiel an“): keine Sinus-Pieptöne mit Nachklang und keine musikalischen
  // Intervalle mehr. Mechanik = gefiltertes Rauschen; Elektronik = hart getasteter Rechteck-Summer (ein Ton, kurz,
  // durch Bandpass wie ein kleiner Pult-Lautsprecher). summ = { f, band, q, dauer, pegel }.
  bedienung: {
    knopf: { klick: 0.3, klickHoch: 1900, koerper: [190, 120], koerperPegel: 0.22, tonVerzug: 0.04,
             summ: { f: 1180, band: 2200, q: 2.2, dauer: 0.03, pegel: 0.12 } },
    schalter: { klick: 0.38, hoch: 1200, abstand: 0.014, feder: 3300, federQ: 7, federPegel: 0.16 },
    posten: { knarz: 0.12, knarzF: 300, relais: 0.12, tonVerzug: 0.18,
              summ: { f: 620, band: 1500, q: 2.5, dauer: 0.09, pegel: 0.05 } },
    aufstehen: { knarz: 0.13, knarzF: [340, 220], rascheln: 0.04, relais: 0.09 },
    schritt: { stoss: 0.22, stossF: [95, 58], rassel: 0.12, rasselF: [1500, 2700], klingF: [2100, 3100], klingQ: 9, kling: 0.08, streu: 0.2 },
    wegpunkt: { anzahl: 2, luecke: 0.03, summ: { f: 1240, band: 2400, q: 3, dauer: 0.032, pegel: 0.3 } },
    prio: { f: 1150, pegel: 0.09, dauer: 0.038, luecke: 0.035, anzahl: 2, band: 1800 },
    meldung: { knack: 0.12, anzahl: 3, luecke: 0.028, summ: { f: 860, band: 1700, q: 3, dauer: 0.045, pegel: 0.05 } },
  },

  // ---------------------------------------------------------------- Ereignisse
  ereignis: {
    // R30 Einschlag auf der Panzerung — fünf Schichten, Paare [leicht, schwer] werden mit der Stärke gemischt:
    //   druck  = Tiefpuls (Sinus, Tonhöhe stürzt ab: der Rumpf gibt nach)
    //   wumm   = braunes Rauschen durch Tiefpass (Körper)
    //   krach  = weißes Rauschen, scharfer Anschlag, Filter schließt (das Krachen)
    //   zerr   = Sättigung von druck + krach (wie eine übersteuerte Aufnahme — macht den Schlag „echt“)
    //   platten= rosa Rauschen durch 3 Bandpässe mittlerer Güte, sinkend (Platten ächzen/dröhnen, KEIN Ton)
    //   riesel = kurze Rauschkörner, Zahl und Dauer wachsen mit der Stärke (Trümmer, Verkleidung, Staub)
    treffer: { pegel: 0.6,
      druck: { f: [150, 100], ende: 30, fallS: [0.06, 0.18], halten: [0.008, 0.04], abkling: [0.14, 0.55], pegel: [0.3, 0.6] },
      wumm: { tief: [450, 700], pegel: 0.7, abkling: [0.16, 0.6] },
      krach: { pegel: [1.1, 1.5], hell: [7000, 10000], dumpf: [2200, 1200], fallS: [0.05, 0.15], abkling: [0.07, 0.28] },
      zerr: 2.4,
      platten: { f: [127, 181, 263, 389, 571, 829], q: [5, 8], pegel: [1.8, 4.5], abkling: [0.22, 0.95], aechz: 0.07 },
      riesel: { pegel: [0.35, 0.6], anzahl: [3, 34], dauer: [0.12, 1.4], f: [1300, 5200], q: 1.6, ab: 0.035 },
      stark: 0.6, abstand: 0.04 },
  },

  // ---------------------------------------------------------------- Alarm (Wechsel der Alarmstufe)
  // R30: echtes Horn statt Glocke/Sinus-Terz. Kette: Sägezahn + Rechteck (leicht gegeneinander verstimmt) → Schnarren
  // (Membran-Brummen als Amplitudenmodulation) → Waveshaper-Verzerrung → Hochpass + Bandpass (Trichter) → Hüllkurve;
  // Raumhall über den Alarm-Bus. Muster je Stufe = eigener Entwurf (E-005), kein bekannter Erkennungsklang:
  //   Rot  = 3 Gruppen à 3 kurze Stöße, jeder Stoß zieht hoch und fällt am Ende ab (Auf-Ab), zweiter Stoß tiefer
  //   Gelb = 2 lange, tiefe Stöße, wenig Schnarren
  //   Grün = 1 langer Stoß, der absinkt (Entwarnung)
  // f = Grundton, verstimm = Cent je Oszillator (±), schnarr = Tiefe 0..1 bei schnarrHz, verzerr = Kennlinie
  // (tanh-Stärke), asym = Schieflage (gerade Obertöne), trichter/q = Bandpass, hoch = Hochpass, an/aus = Flanken s,
  // anlauf/abfall = Tonhöhen-Faktor am Stoß-Anfang/-Ende über anlaufS/abfallS.
  alarm: {
    rot: { f: 300, verstimm: 16, schnarr: 0.55, schnarrHz: 57, verzerr: 3.2, asym: 0.18, treib: 0.45, trichter: 1250, q: 1.1,
           hoch: 260, pegel: 0.85, stoss: 0.25, luecke: 0.075, gruppe: 3, pause: 0.3, gruppen: 3, tiefer: 0.93,
           an: 0.008, aus: 0.03, anlauf: 0.76, anlaufS: 0.05, abfall: 0.82, abfallS: 0.07 },
    gelb: { f: 168, verstimm: 11, schnarr: 0.3, schnarrHz: 41, verzerr: 2.4, asym: 0.12, treib: 0.45, trichter: 820, q: 0.9,
            hoch: 150, pegel: 0.7, stoss: 0.8, luecke: 0.42, gruppe: 2, pause: 0, gruppen: 1, tiefer: 1,
            an: 0.03, aus: 0.12, anlauf: 0.86, anlaufS: 0.12, abfall: 0.88, abfallS: 0.2 },
    gruen: { f: 150, verstimm: 9, schnarr: 0.2, schnarrHz: 37, verzerr: 2.0, asym: 0.1, treib: 0.4, trichter: 700, q: 0.9,
             hoch: 130, pegel: 0.45, stoss: 0.95, luecke: 0, gruppe: 1, pause: 0, gruppen: 1, tiefer: 1,
             an: 0.04, aus: 0.35, anlauf: 1, anlaufS: 0.05, abfall: 0.7, abfallS: 0.6 },
  },
};
