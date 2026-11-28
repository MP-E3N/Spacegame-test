// ZWECK: Zentrale Stell-Tabelle aller Klänge (R28, Toningenieur). Jede Zahl hier ist ein Regler — Rezepte
//        (rezepte.js), Grundschicht (grundschicht.js) und Mischung (ton.js) lesen NUR von hier.
// LIEFERT: KLANG (Objekt, zur Laufzeit änderbar: `spiel.ton.KLANG.grund.brumm.pegel = 0.3` wirkt beim nächsten
//          Ereignis bzw. nach ton.neuAufbauen() für die Grundschicht).
// REGEL: Pegel linear (0..1, Faktor auf den Bus), Frequenzen Hz, Zeiten s. Paare [a, b] = Zufallsbereich bzw.
//        [ruhig, schlimm] (z. B. Abstand bei Schaden 0 → 1). Spitzen bleiben unter −1 dBFS (Begrenzer + mix.ausgang).
// WARUM so viele Einzelwerte: Hörprobe macht der Nutzer — er soll ohne Code-Verständnis „Brummen leiser“,
//        „Alarm kürzer“ drehen können. Stil (Agent-Datei): gepanzerter Gefechtsstand, industriell, gedämpft,
//        eigene Klänge (E-005) — kein bekannter Erkennungsklang nachgebaut.

export const KLANG = {
  // ---------------------------------------------------------------- Mischung
  mix: {
    gesamt: 0.8,                 // Hauptlautstärke bei setzeLautstaerke(1)
    ausgang: 0.89,               // Schutz nach dem Begrenzer (≈ −1 dBFS)
    busse: { grund: 0.55, bedienung: 0.5, ereignis: 0.95, alarm: 0.42 },
    hall: { grund: 0.1, bedienung: 0.14, ereignis: 0.42, alarm: 0.22 }, // Anteil je Bus in den Raumhall
    hallPegel: 0.55,
    deckel: { bedienung: 6, ereignis: 5, alarm: 2 }, // Stimmen-Höchstzahl je Bus (älteste wird abgeblendet)
    begrenzer: { schwelle: -8, knie: 3, verhaeltnis: 14, angriff: 0.002, freigabe: 0.22 },
    blende: 0.35,                // s: Grundschicht ein/aus beim Betreten/Verlassen der Brücke
    duck: { tief: 0.3, halten: 0.35, zurueck: 0.7 }, // starker Treffer drückt die Grundschicht (Faktor, s, s)
    vorlauf: 0.012,              // s Planungsvorlauf (verhindert Knackser durch „Zeit schon vorbei“)
  },

  // ---------------------------------------------------------------- Raum (PannerNode, Meter)
  raum: { modell: 'HRTF', abstandModell: 'inverse', ref: 1.6, max: 25, abfall: 1.0 },
  hall: { dauer: 1.25, abkling: 0.3, hell: 0.3, moden: [[157, 0.5], [263, 0.42], [409, 0.34], [671, 0.24], [1118, 0.14], [1873, 0.07]] },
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
  bedienung: {
    knopf: { klick: 0.3, klickHoch: 1900, koerper: [190, 120], koerperPegel: 0.25, ton: 1320, tonPegel: 0.07,
             tonVerzug: 0.045, tonDauer: 0.07 },
    schalter: { klick: 0.38, hoch: 1200, abstand: 0.014, feder: 3300, federPegel: 0.05 },
    posten: { knarz: 0.12, knarzF: 300, ton: [660, 990], tonPegel: 0.06, tonVerzug: 0.18 },
    aufstehen: { knarz: 0.13, knarzF: [340, 220], rascheln: 0.04, ton: [990, 660], tonPegel: 0.035 },
    schritt: { stoss: 0.22, stossF: [95, 58], rassel: 0.12, rasselF: [1500, 2700], klingF: [2100, 3100], kling: 0.025, streu: 0.2 },
    wegpunkt: { toene: [784, 1175], pegel: 0.08, dauer: 0.065, luecke: 0.025, tief: 3500 },
    prio: { f: 1480, pegel: 0.07, dauer: 0.038, luecke: 0.035, anzahl: 2, band: 1800 },
    meldung: { toene: [1046, 784], pegel: 0.05, dauer: 0.12 },
  },

  // ---------------------------------------------------------------- Ereignisse
  ereignis: {
    treffer: { pegel: 0.85, fall: [58, 26], fallS: 0.55, wumm: 0.6, wummTief: 320, klang: [211, 347, 563, 892],
               klangPegel: 0.09, klangS: [0.8, 2.2], rassel: 0.08, stark: 0.6, abstand: 0.04 },
  },

  // ---------------------------------------------------------------- Alarm (Wechsel der Alarmstufe)
  alarm: {
    // Rot: eigener Zwei-Ton (fallende große Terz) auf gedämpftem Horn-Timbre, 3× — danach nur noch der tiefe Puls
    rot: { toene: [392, 311], dauer: 0.42, luecke: 0.06, pause: 0.32, wiederholung: 3, pegel: 0.32, tief: 1500,
           verstimm: 7, anstieg: 0.025 },
    gelb: { toene: [880, 659], pegel: 0.16, abkling: 0.9, luecke: 0.32, teil: 2.76 },
    gruen: { toene: [659, 880], pegel: 0.12, abkling: 0.8, luecke: 0.28, teil: 2.0 },
  },
};
