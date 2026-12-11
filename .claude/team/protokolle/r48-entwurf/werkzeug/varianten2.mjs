// Grobe Formdaten der zusammengesetzten Woge-Varianten A1/A2 (R48, Nutzer: „nicht nur 2 große Körper, Teilkörper
// zusammenfügen“) — NUR Entwurf/Messung, nicht für src/. Kanzel = eigenes Modul (E-R48-3) nach Setbauer-Maßen.
const V = await import('./varianten.mjs');
const { K, E, reset } = V;
const KT = (teil, typ, sp, o = {}) => K(typ, sp, { ...o, teil });
const RUND = (z, b, oben, unten, x = 0) => E(z, b, oben, unten, (oben - unten) / 2, (oben - unten) / 2, x); // Stadion: ganz rund

/** Setbauer R48: Glas-Unterkante (innen), Knickpunkte [x, z] relativ zum Anker; 7 Facetten à 4 m. */
export const GLAS = [[-13.16, 5.34], [-9.70, 7.34], [-5.94, 8.71], [-2, 9.40], [2, 9.40], [5.94, 8.71], [9.70, 7.34], [13.16, 5.34]];
export const AUGE = [0, 2.3, 1.9]; // Kapitän auf dem Podest, Ringpunkt 0° (Setbauer)

/**
 * Kanzelmodul (abgeschlossen, steht auch ohne Stufe auf einer Fläche): Außenkasten x ±15,7, z −11,7 … 11,3,
 * y −0,4 … 5,1 um den Anker; Front folgt dem Glasbogen (+0,6 m Außenhaut). Innenraum + Fensterband als Minus.
 */
export function kanzelModul(yK, zA) {
  const Z = (z) => zA + z, sp = (z, b) => E(Z(z), b, yK + 5.1, yK - 0.4, 1.5, 0.3);
  return [
    KT('kopf', 'rumpf', [sp(-11.7, 31.4), sp(4.6, 31.4), sp(5.9, 27.6), sp(7.9, 20.6), sp(9.3, 12.8), sp(10.0, 4.2)], { rolle: 'kanzelmodul' }),
    K('quader', [E(Z(-11), 30, yK + 4.6, yK, 0.1, 0.1), E(Z(5), 30, yK + 4.6, yK, 0.1, 0.1)], { op: 'minus', rolle: 'kanzel' }),
    K('quader', [E(Z(4), 26.4, yK + 4.0, yK + 0.1, 0.1, 0.1), E(Z(12), 26.4, yK + 4.0, yK + 0.1, 0.1, 0.1)], { op: 'minus', rolle: 'kanzel' }),
  ];
}
/** Stufenkinn unter der Kanzel: vom Deck (unten, 1 m überlappend) bis unter den Kanzelboden, Stirn nach vorn geneigt. */
const kinn = (yK, zA, unten) => K('rumpf', [E(zA - 11, 30, yK - 0.1, unten, 2, 1), E(zA + 6.5, 30, yK - 0.1, unten, 2, 1),
  E(zA + 8.5, 26, yK - 2.5, unten, 2, 1), E(zA + 10.5, 20, unten + 2, unten, 0.8, 0.5)], { rolle: 'woge' });

// ============ A1 — Kern + 2 Gondeln an Bogenstegen ============
export function varianteA1() {
  reset();
  const yK = 18, zA = -40; // Glas-Unterkante Mitte z −30,6
  const STEG = (z) => K('rumpf', [E(34, 14, 4, -4.5, 3, 3), E(40, 11, 8, 1, 3, 3), E(46, 11, 8.5, 1.5, 3, 3), E(52, 14, 4.5, -4.5, 3, 3)],
    { pos: [0, 0, z], dreh: [0, 90, 0], spiegel: ['x'], mat: 'dunkel', rolle: 'steg' });
  const koerper = [
    // Kern: flache Linse, rundum rund (Stadion-Querschnitt), vorn und hinten rund — kein Bug
    K('rumpf', [RUND(-168, 24, 5, -5), RUND(-160, 52, 9, -9), RUND(-140, 66, 11, -11), RUND(60, 70, 11, -11), RUND(130, 60, 10, -10),
      RUND(160, 40, 8, -8), RUND(172, 14, 4, -4)], { rolle: 'kern' }),
    // Hals + Bugkopf (Sensorscheibe)
    K('rumpf', [RUND(171, 12, 4, -4), RUND(194, 12, 4, -4), RUND(195, 18, 5.5, -5.5), RUND(199, 18, 5.5, -5.5)], { mat: 'dunkel', rolle: 'hals' }),
    K('rumpf', [RUND(198, 18, 3, -3), RUND(208, 42, 6, -6), RUND(225, 52, 7, -7), RUND(240, 40, 5.5, -5.5), RUND(250, 12, 2, -2)], { rolle: 'kopf' }),
    // Woge: Rückenschale, setzt hinter der Kanzel an, überragt den Kern seitlich
    K('rumpf', [E(-51, 48, 23, 10, 5, 1), E(-58, 66, 24, 10, 7, 1), E(-70, 80, 24, 10, 8, 1), E(-140, 82, 24, 10, 8, 1),
      E(-160, 66, 22, 10, 7, 1), E(-172, 30, 16, 10, 4, 1)], { rolle: 'woge' }),
    kinn(yK, zA, 10),
    ...kanzelModul(yK, zA),
    // Gondeln: rundum runde Kapseln, vorn Hangarmaul, hinten Triebwerke
    K('rumpf', [RUND(-6, 12, 5, -5, 66), RUND(4, 24, 10, -10, 66), RUND(18, 30, 14, -14, 66), RUND(80, 30, 14, -14, 66), RUND(104, 26, 11, -11, 66),
      RUND(116, 14, 6, -6, 66)], { spiegel: ['x'], rolle: 'gondel' }),
    K('rumpf', [RUND(-206, 28, 13, -13, 66), RUND(-204, 32, 15, -15, 66), RUND(-199, 32, 15, -15, 66), RUND(-198, 30, 14, -14, 66), RUND(-80, 30, 14, -14, 66), RUND(-64, 22, 9, -9, 66),
      RUND(-56, 12, 5, -5, 66)], { spiegel: ['x'], rolle: 'gondel' }),
    K('rumpf', [RUND(-57, 9, 3.5, -3.5, 66), RUND(-5, 9, 3.5, -3.5, 66)], { spiegel: ['x'], mat: 'dunkel', rolle: 'steg' }),
    K('quader', [E(60, 18, 6, -6, 2, 2, 66), E(120, 18, 6, -6, 2, 2, 66)], { op: 'minus', mat: 'schacht', spiegel: ['x'], rolle: 'hangar' }),
    // Bogenstege (je Seite 3), Klammern am Kern
    STEG(60), STEG(-125),
    // Heckmodul (Triebwerksblock) über einen Hals am Kern
    K('rumpf', [RUND(-181, 22, 7, -7), RUND(-177, 22, 7, -7), RUND(-176, 16, 5, -5), RUND(-167, 16, 5, -5)], { mat: 'dunkel', rolle: 'hals' }),
    K('rumpf', [E(-230, 68, 12, -12, 6, 6), E(-200, 72, 13, -13, 7, 7), E(-186, 50, 10, -10, 6, 6), RUND(-180, 22, 6, -6)], { rolle: 'heck' }),
  ];
  const tuerme = [
    ['schwer', 16, 115, 'o'], ['schwer', 16, 80, 'u'],
    ['flak', 66, 50, 'o'], ['flak', 66, -110, 'o'], ['flak', 28, -110, 'o'], ['flak', 66, 40, 'u'], ['flak', 66, -90, 'u'],
    ['pdc', 14, 222, 'o'], ['pdc', 66, -155, 'o'], ['pdc', 24, -212, 'o'], ['pdc', 14, 222, 'u'], ['pdc', 66, -160, 'u'], ['pdc', 18, -60, 'u'],
    ['zerleger', 26, -140, 'o'], ['zerleger', 16, -130, 'u'],
    ['schrot', 0, -70, 'o1'], ['schrot', 0, 150, 'o1'], ['schrot', 0, 236, 'o1'], ['schrot', 0, 40, 'u1'],
  ];
  return { name: 'TR-30 Woge A1', kurz: 'A1', yK, zA, koerper, tuerme, steuer: [[66, 95, 'o'], [66, 95, 'u'], [26, -222, 'o'], [26, -222, 'u']],
    triebwerke: [{ z: -230, x: [5.5, 16.5, 27.5] }, { z: -206, x: [66], einzel: true }] };
}

// ============ A2 — Segmentkette: Rückgrat + Kopf + 4 Segmentmodule ============
export function varianteA2() {
  reset();
  const yK = 18, zA = -57; // Glas-Unterkante Mitte z −47,6
  const MU = (z, m) => [RUND(z, 32, 9, -9), RUND(z + 4 * m, 32, 9, -9), RUND(z + 5 * m, 24, 7, -7)]; // Muffe am Gliedende
  const GLIED = (z0, z1, muffe0 = true, muffe1 = true) => K('rumpf', [...(muffe0 ? MU(z0, 1) : [RUND(z0, 24, 7, -7)]), ...(muffe1 ? MU(z1, -1).reverse() : [RUND(z1, 24, 7, -7)])], { mat: 'dunkel', rolle: 'kern' });
  // Schwingenhälfte (Segment S1): je Spant x-Versatz → Vorderkante nach außen gepfeilt, Hinterkante eingezogen (Sichel)
  const H = (z, x, b, h) => RUND(z, b, h / 2, -h / 2, x);
  const koerper = [
    // Rückgrat (flach, rund), läuft vom Kopf bis zum Heckmodul sichtbar zwischen den Segmenten
    GLIED(151, 197), GLIED(45, 73), GLIED(-69, -11, false, true), GLIED(-173, -145, true, false),
    // Kopf: Sensorscheibe
    K('rumpf', [RUND(196, 18, 3, -3), RUND(206, 44, 6.5, -6.5), RUND(224, 56, 7, -7), RUND(240, 42, 5.5, -5.5), RUND(250, 12, 2, -2)], { rolle: 'kopf' }),
    // S1 vordere Schwinge (zwei gespiegelte Hälften, überlappen 1 m in der Mitte)
    K('rumpf', [H(72, 64, 22, 8), H(86, 54, 48, 13), H(100, 42, 66, 16), H(120, 29, 58, 17), H(140, 17, 36, 15), H(152, 7, 15, 10)], { spiegel: ['x'], rolle: 'segment' }),
    // S2 Hangarsegment: flache runde Platte mit zwei durchgehenden Startröhren
    K('rumpf', [RUND(-12, 50, 5, -5), RUND(-5, 104, 9, -9), RUND(6, 132, 11, -11), RUND(26, 132, 11, -11), RUND(38, 110, 10, -10), RUND(46, 62, 6, -6)], { rolle: 'segment' }),
    K('quader', [E(-14, 24, 5.5, -5.5, 2, 2, 38), E(48, 24, 5.5, -5.5, 2, 2, 38)], { op: 'minus', mat: 'schacht', spiegel: ['x'], rolle: 'hangar' }),
    // Kommandosegment (Woge): Rückenschale hinter der Kanzel, Kinn unter der Kanzel
    K('rumpf', [E(-68, 46, 23, 6, 5, 2), E(-75, 72, 24, -2, 7, 6), E(-88, 100, 24, -6, 8, 8), E(-120, 104, 24, -6, 8, 8),
      E(-136, 84, 22, -4, 7, 7), E(-146, 40, 16, 4, 4, 2)], { rolle: 'woge' }),
    kinn(yK, zA, 6),
    ...kanzelModul(yK, zA),
    // Heckmodul: breite flache Scheibe mit 2 × 8 Triebwerken
    K('rumpf', [E(-230, 108, 14, -14, 7, 7), E(-202, 116, 15, -15, 9, 9), RUND(-188, 100, 12, -12), RUND(-178, 54, 7, -7), RUND(-172, 22, 4, -4)], { rolle: 'heck' }),
  ];
  const tuerme = [
    ['schwer', 40, 115, 'o'], ['schwer', 40, 115, 'u'],
    ['flak', 48, 14, 'o'], ['flak', 38, -100, 'o'], ['flak', 40, -205, 'o'], ['flak', 48, 14, 'u'], ['flak', 40, -205, 'u'],
    ['pdc', 14, 222, 'o'], ['pdc', 60, 90, 'o'], ['pdc', 30, 28, 'o'], ['pdc', 14, 222, 'u'], ['pdc', 60, 90, 'u'], ['pdc', 30, 28, 'u'],
    ['zerleger', 18, -130, 'o'], ['zerleger', 14, -215, 'u'],
    ['schrot', 0, -80, 'o1'], ['schrot', 0, 232, 'o1'], ['schrot', 0, 18, 'u1'], ['schrot', 0, -100, 'u1'],
  ];
  return { name: 'TR-30 Woge A2', kurz: 'A2', yK, zA, koerper, tuerme, steuer: [[16, 236, 'o'], [16, 236, 'u'], [46, -222, 'o'], [46, -222, 'u']],
    triebwerke: [{ z: -230, x: [5.5, 16.5, 27.5, 38.5] }] };
}
