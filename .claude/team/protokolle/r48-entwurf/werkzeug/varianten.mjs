// Grobe Formdaten der drei TR-30-Entwürfe (R48) — NUR Entwurf/Messung, nicht für src/.
const base = 'file:///C:/Users/maria/Documents/Projekte/Schwarmfront/src/sim/form/';
const { normalisiere, koerperListe, profilPunkte, wendeK } = await import(base + 'form.js');

let nr = 0, bt = 0;
export const reset = () => { nr = 0; bt = 0; };
export const K = (typ, spanten, { op = 'plus', mat = 'rumpf', pos = [0, 0, 0], dreh = [0, 0, 0], spiegel = [], teil, rolle } = {}) =>
  ({ id: nr++, typ, op, mat, pos, dreh, spiegel, spanten, ...(teil && { teil }), ...(rolle && { rolle }) });
export const T = (typ, p, n, spiegel = []) => ({ id: bt++, typ, p, n, spiegel });
export const OBEN = [0, 1, 0], UNTEN = [0, -1, 0], HECK = [0, 0, -1];
/** Spant mit Oberkante/Unterkante und Eck-Radien (m) oben/unten. */
export const E = (z, b, oben, unten, rO, rU, x = 0) => ({ z, b, h: oben - unten, rundung: 0, fase: 0, y: (oben + unten) / 2, ...(x && { x }),
  ecken: [{ r: rO }, { r: rO }, { r: rU }, { r: rU }] });
/** Superellipse-Umriss (32 Punkte, gegen den Uhrzeigersinn), Exponent n — flache Linse mit runden Kanten. */
export const linse = (n) => Array.from({ length: 32 }, (_, i) => {
  const t = (i / 32) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
  return [0.5 * Math.sign(c) * Math.abs(c) ** (2 / n), 0.5 * Math.sign(s) * Math.abs(s) ** (2 / n)];
});
/** Kuppel: oben Superellipse (Exponent n) über einer Lippe (Anteil lip der Höhe), unten flach. 32 Punkte, CCW. */
/** Linse mit eigenen Exponenten quer (nu) und hoch (nv): nu < 2 → dicke Mitte, dünne runde Ränder. */
export const linse2 = (nu, nv) => Array.from({ length: 32 }, (_, i) => {
  const t = (i / 32) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
  return [0.5 * Math.sign(c) * Math.abs(c) ** (2 / nu), 0.5 * Math.sign(s) * Math.abs(s) ** (2 / nv)];
});
export const kuppel = (n, lip) => {
  const aus = [];
  for (let i = 0; i < 24; i++) { // rechts → über oben → links
    const t = (i / 23) * Math.PI, c = Math.cos(t), s = Math.sin(t);
    const u = 0.5 * Math.sign(c) * Math.abs(c) ** (2 / n), v = -0.5 + lip + (1 - lip) * Math.abs(s) ** (2 / n);
    aus.push([u, v]);
  }
  for (let i = 0; i < 8; i++) aus.push([-0.5 + i / 7, -0.5]); // unten links → rechts
  // Ecken doppelt (u ±0,5 oben und unten) → leicht einrücken
  aus[31][0] = 0.5 - 1e-3; aus[24][0] = -0.5 + 1e-3;
  return aus;
};
export const P = (z, b, oben, unten, p, x = 0) => ({ z, b, h: oben - unten, rundung: 0, fase: 0, y: (oben + unten) / 2, ...(x && { x }), p });

// ============ Variante A — TR-30 „Woge“ ============
// Linsenrumpf (Tropfen in der Draufsicht, runde Wulstflanken) + Rückenschild (Woge), Kanzel im Wellenkamm.
export function varianteA() {
  reset();
  const yK = 17, zG = -40; // Kanzelboden, Glasmitte
  const koerper = [
    K('rumpf', [E(-230, 104, 9, -13, 8, 10.9), E(-215, 108, 10, -15, 9, 12.4), E(-180, 118, 10, -16, 10, 12.9), E(-130, 126, 10, -16, 10, 12.9),
      E(-60, 128, 10, -16, 10, 12.9), E(0, 128, 10, -16, 10, 12.9), E(60, 124, 10, -16, 10, 12.9), E(120, 114, 10, -16, 10, 12.9),
      E(170, 96, 9.5, -14, 9, 11.7), E(210, 70, 8, -10, 6, 8.9), E(235, 40, 6, -6, 4, 5.9), E(250, 16, 3, -3, 2.9, 2.9)], { rolle: 'rumpf' }),
    // Woge: Rückenschild, vorn schmal (Kanzel), nach hinten breit — Draufsicht konvex nach vorn
    K('rumpf', [E(-230, 92, 17, 9, 6, 1), E(-200, 108, 21, 9, 9, 1), E(-170, 116, 23, 9, 10, 1), E(-110, 120, 23, 9, 10, 1), E(-90, 116, 23, 9, 10, 1),
      E(-74, 104, 23, 9, 9, 1), E(-62, 88, 23, 9, 8, 1), E(-53, 72, 23, 9, 7, 1), E(-46, 58, 23, 9, 6, 1), E(-42.5, 48, 23, 9, 5, 1),
      E(-41, 42, 22.6, 9, 4, 1), E(-40, 40, 22.0, 9, 3, 1)], { mat: 'rumpf', rolle: 'woge' }),
    // Kanzelraum (Ausschnitt; Glas an der Vorderkante)
    K('quader', [E(-64, 32, yK + 5, yK, 0.1, 0.1), E(zG + 1, 32, yK + 5, yK, 0.1, 0.1)], { op: 'minus', mat: 'schacht', rolle: 'kanzel' }),
    // Startgraben im Vordeck + Bugtunnel
    K('quader', [E(-12, 26, 11, 2, 0.1, 0.1), E(200, 26, 11, 2, 0.1, 0.1)], { op: 'minus', mat: 'schacht', rolle: 'graben' }),
    K('quader', [E(198, 24, 7, 1, 0.1, 0.1), E(252, 24, 7, 1, 0.1, 0.1)], { op: 'minus', mat: 'schacht', rolle: 'tunnel' }),
    // Seitenhangars in den Wulstflanken (Maul seitlich)
    K('quader', [E(-50, 22, -2, -11, 0.1, 0.1, 56), E(30, 22, -2, -11, 0.1, 0.1, 56)], { op: 'minus', mat: 'schacht', spiegel: ['x'], rolle: 'hangar' }),
  ];
  const tuerme = [
    ['schwer', 30, 150, 'o'], ['schwer', 26, 100, 'u'],
    ['flak', 48, 70, 'o'], ['flak', 46, -110, 'o'], ['flak', 40, -185, 'o'], ['flak', 30, 20, 'u'], ['flak', 30, -120, 'u'],
    ['pdc', 42, 130, 'o'], ['pdc', 52, 10, 'o'], ['pdc', 44, -150, 'o'], ['pdc', 40, 140, 'u'], ['pdc', 46, -20, 'u'], ['pdc', 44, -175, 'u'],
    ['zerleger', 24, -150, 'o'], ['zerleger', 22, -150, 'u'],
    ['schrot', 0, -74, 'o1'], ['schrot', 20, 212, 'o'], ['schrot', 0, -60, 'u1'],
  ];
  return { name: 'TR-30 Woge', kurz: 'A', yK, zG, koerper, tuerme, zHeck: -230, wtX: [5.5, 16.5, 27.5, 38.5], wtReihen: 2,
    steuer: [[20, 222, 'o'], [20, 222, 'u'], [40, -215, 'o'], [40, -215, 'u']] };
}

// ============ Variante B — TR-30 „Schwinge“ ============
// Ein flacher Linsenkörper (Superellipse) mit sichelförmiger Draufsicht, Rückengrat ab der Kanzel, Startschächte in der Vorderkante.
export function varianteB() {
  reset();
  const yK = 18, zG = -60;
  const L = linse2(1.6, 2.2);
  const koerper = [
    K('rumpf', [P(-230, 96, 11, -11, L), P(-218, 110, 11, -11, L), P(-200, 132, 11, -11, L), P(-185, 172, 11, -11, L), P(-172, 194, 11, -11, L),
      P(-150, 196, 11, -11, L), P(-100, 190, 11, -11, L), P(-30, 178, 11, -11, L), P(50, 158, 11, -11, L), P(120, 132, 10.5, -10.5, L),
      P(180, 98, 9.5, -9.5, L), P(220, 64, 7, -7, L), P(240, 36, 5, -5, L), P(250, 14, 2.5, -2.5, L)], { rolle: 'rumpf' }),
    // Kielwulst unter der Mitte (Antriebsblock und Masse unten)
    K('rumpf', [E(-230, 64, 0, -15, 1, 7.4), E(-160, 64, 0, -16, 1, 7.9), E(-60, 44, 0, -14, 1, 6.9), E(40, 24, 0, -12, 1, 5.9)], { rolle: 'kiel' }),
    // Rückengrat (Stufe): vorn Kanzel, nach hinten breiter
    K('rumpf', [E(-230, 64, 15, 9, 4, 1), E(-205, 80, 24, 9, 8, 1), E(-120, 88, 24, 9, 8, 1), E(-95, 84, 24, 9, 8, 1), E(-80, 74, 24, 9, 7, 1),
      E(-70, 60, 24, 9, 6, 1), E(-64, 48, 24, 9, 5, 1), E(-61, 42, 23.6, 9, 4, 1), E(-60, 40, 23, 9, 3, 1)], { rolle: 'woge' }),
    K('quader', [E(-84, 32, yK + 5, yK, 0.1, 0.1), E(zG + 1, 32, yK + 5, yK, 0.1, 0.1)], { op: 'minus', mat: 'schacht', rolle: 'kanzel' }),
    // Startschächte: zwei flache Schlitze von der Vorderkante nach hinten
    K('quader', [E(40, 22, 4, -4, 0.1, 0.1, 44), E(225, 22, 4, -4, 0.1, 0.1, 44)], { op: 'minus', mat: 'schacht', spiegel: ['x'], rolle: 'hangar' }),
  ];
  const tuerme = [
    ['schwer', 30, 110, 'o'], ['schwer', 30, 90, 'u'],
    ['flak', 50, 20, 'o'], ['flak', 56, -100, 'o'], ['flak', 26, -190, 'o'], ['flak', 50, 0, 'u'], ['flak', 56, -110, 'u'],
    ['pdc', 30, 160, 'o'], ['pdc', 58, -150, 'o'], ['pdc', 54, -40, 'o'], ['pdc', 30, 160, 'u'], ['pdc', 58, -150, 'u'], ['pdc', 54, -50, 'u'],
    ['zerleger', 24, -140, 'o'], ['zerleger', 40, -180, 'u'],
    ['schrot', 0, -94, 'o1'], ['schrot', 12, 222, 'o'], ['schrot', 0, 60, 'u1'],
  ];
  return { name: 'TR-30 Schwinge', kurz: 'B', yK, zG, koerper, tuerme, zHeck: -230, wtX: [5.5, 16.5, 27.5, 38.5], wtReihen: 2,
    steuer: [[86, -165, 'o'], [86, -165, 'u'], [16, 230, 'o'], [16, 230, 'u']] };
}

// ============ Variante C — TR-30 „Harnisch“ ============
// Flache Unterschale (Startdeck vorn) + überstehende Panzerschale (Kuppelprofil) hinten; Kanzel in der Schalen-Stirn,
// Hangarmäuler links und rechts der Kanzel.
export function varianteC() {
  reset();
  const yK = 13, zG = 10;
  const k4 = kuppel(4, 0.12), k3 = kuppel(3, 0.1), k2 = kuppel(2.3, 0.1);
  const koerper = [
    K('rumpf', [E(-230, 96, 5, -13, 4, 8.9), E(-200, 104, 6, -15, 4, 10.4), E(-120, 110, 6, -16, 4, 10.9), E(0, 110, 6, -16, 4, 10.9),
      E(100, 102, 6, -15, 4, 10.4), E(160, 86, 6, -13, 4, 9.4), E(205, 62, 5.5, -10, 4, 7.6), E(235, 34, 4, -6, 3, 4.9), E(250, 12, 2, -2, 1.9, 1.9)], { rolle: 'rumpf' }),
    // Panzerschale: Stirn schmal und kastiger (Kanzel), nach hinten breite runde Kuppel, steht seitlich über
    K('rumpf', [P(-230, 116, 15, 5, k2), P(-212, 136, 21, 5, k3), P(-180, 148, 24, 5, k3), P(-90, 152, 24, 5, k3), P(-55, 146, 24, 5, k3),
      P(-34, 130, 23.5, 5, k3), P(-18, 110, 22.5, 5, k3), P(-6, 88, 21.5, 5, k4), P(2, 68, 21, 5, k4), P(7, 54, 20.5, 5, k4), P(9.2, 48, 20.2, 5, k4),
      P(10, 46, 19.8, 5, k4)], { rolle: 'woge' }),
    K('quader', [E(-14, 32, yK + 5, yK, 0.1, 0.1), E(zG + 1, 32, yK + 5, yK, 0.1, 0.1)], { op: 'minus', mat: 'schacht', rolle: 'kanzel' }),
    // Hangar-Tunnel unter der Schale, Mäuler in der geschwungenen Stirn links/rechts der Kanzel
    K('quader', [E(-120, 22, 13, 6, 0.1, 0.1, 40), E(20, 22, 13, 6, 0.1, 0.1, 40)], { op: 'minus', mat: 'schacht', spiegel: ['x'], rolle: 'hangar' }),
    // Startdeck: zwei flache Landebahnen (Rinnen 0,6 m) vom Hangarmaul zum Bug
    K('quader', [E(-5, 12, 6.3, 5.4, 0.1, 0.1, 30), E(200, 12, 6.3, 5.4, 0.1, 0.1, 16)], { op: 'minus', mat: 'warn', spiegel: ['x'], rolle: 'bahn' }),
  ];
  const tuerme = [
    ['schwer', 30, 170, 'o'], ['schwer', 26, 110, 'u'],
    ['flak', 40, 110, 'o'], ['flak', 32, -95, 'o'], ['flak', 30, -190, 'o'], ['flak', 30, 30, 'u'], ['flak', 30, -110, 'u'],
    ['pdc', 44, 60, 'o'], ['pdc', 44, -130, 'o'], ['pdc', 36, -45, 'o'], ['pdc', 30, 150, 'u'], ['pdc', 66, -60, 'u'], ['pdc', 66, -150, 'u'],
    ['zerleger', 22, -150, 'o'], ['zerleger', 20, -160, 'u'],
    ['schrot', 0, -30, 'o1'], ['schrot', 14, 222, 'o'], ['schrot', 0, 60, 'u1'],
  ];
  return { name: 'TR-30 Harnisch', kurz: 'C', yK, zG, koerper, tuerme, zHeck: -230, wtX: [5.5, 16.5, 27.5, 38.5], wtReihen: 2,
    steuer: [[16, 228, 'o'], [16, 228, 'u'], [60, -215, 'o'], [60, -215, 'u']] };
}
