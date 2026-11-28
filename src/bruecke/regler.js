// ZWECK: Drehregler am Navigator-Pult (R29, Nutzer: „beim Navigator bitte unter jeden Bildschirm einen Drehregler, wo man die
//        Zahl einstellen kann“). Drei Knöpfe unter den Feldern der Fluglage: KURS (Gier) · NICK · ROLL. Drehen stellt einen
//        Sollwert ein (Vorschau auf der Fluglage), nach kurzem Loslassen geht er als navigator.kurs an den Autopiloten.
// LIEFERT: erstelleRegler({ raum, gefecht, zentrale, sende, fluglage, meldung, ton }) → { meshes, index(mesh) → i | −1,
//          hover(i | −1), start(i, x), ziehe(x), ende(), rad(i, deltaY, grob), zurueck(i), aktualisiere(dt), text(i), get zieht }
// BEDIENUNG: Rad über dem Knopf = ±5° je Rastung (Umschalt fein ±1°) · Knopf ziehen (links/rechts) = 0,4°/px · Rechtsklick = zurücksetzen
//          (Kurs → jetziger Kurs, Nick/Roll → 0). Die Werte gelten erst nach 0,6 s Ruhe (dann EIN Befehl, kein Befehlsregen).
// REGEL: liest Sim-Zustand nur, Befehle nur über sende(); keine neuen Objekte je Bild.
import { lageAus } from './fluglage.js';
import { HOEHE_MAX, ROLLE_MAX } from '../netz/stationsbefehle.js';

const GRAD = Math.PI / 180, ZWEI_PI = Math.PI * 2;
const NAMEN = ['gier', 'nick', 'roll'], TITEL = { gier: 'KURS', nick: 'NICK', roll: 'ROLL' };
const RUHE = 0.6; // s nach der letzten Drehung, dann wird gesendet

export function erstelleRegler({ raum, gefecht, zentrale, sende, fluglage = null, meldung = () => {}, ton = null }) {
  const liste = raum.posten?.navigator?.regler ?? [];
  const nachName = {};
  for (const r of liste) nachName[r.name] = r;
  const knoepfe = NAMEN.map((n) => nachName[n] ?? null);
  const meshes = knoepfe.filter(Boolean).map((r) => r.mesh);
  const soll = { gier: 0, nick: 0, roll: 0 }, lage = {}, vorschau = {}; // vorschau: nur die gerade gedrehten Felder (Schiffbauer R29)
  let offen = false, ruhe = 0, zieht = -1, zugX = 0, hoverI = -1;

  const grad3 = (w) => String(Math.round(((w / GRAD) % 360 + 360) % 360) % 360).padStart(3, '0');
  function text(i) {
    const n = NAMEN[i], w = soll[n];
    if (n === 'gier') return 'KURS ' + grad3(w) + '°';
    if (n === 'nick') return 'NICK ' + (w >= 0 ? '+' : '−') + Math.round(Math.abs(w) / GRAD) + '°';
    return 'ROLL ' + (Math.abs(w) < 0.5 * GRAD ? '0' : (w > 0 ? 'R ' : 'L ') + Math.round(Math.abs(w) / GRAD)) + '°';
  }
  /** Ausgangswerte: laufender Autopilot-Sollwert, sonst die jetzige Lage. */
  function holeAusgang() {
    if (offen) return;
    const N = zentrale.zustand.navigator;
    if (N.kursAktiv) { soll.gier = N.peilung; soll.nick = N.hoehe; soll.roll = N.rolle ?? 0; }
    else { lageAus(gefecht.schiff.z, gefecht.welt?.werte, lage); soll.gier = lage.kurs; soll.nick = Math.max(-HOEHE_MAX, Math.min(HOEHE_MAX, lage.nick)); soll.roll = 0; }
  }
  function aendere(i, d) {
    holeAusgang();
    const n = NAMEN[i];
    if (n === 'gier') soll.gier = ((soll.gier + d) % ZWEI_PI + ZWEI_PI) % ZWEI_PI;
    else if (n === 'nick') soll.nick = Math.max(-HOEHE_MAX, Math.min(HOEHE_MAX, soll.nick + d));
    else soll.roll = Math.max(-ROLLE_MAX, Math.min(ROLLE_MAX, soll.roll + d));
    offen = true; ruhe = RUHE;
    vorschau[n] = soll[n];
    if (fluglage) fluglage.vorschau = vorschau;
  }
  function sendeJetzt() {
    offen = false;
    delete vorschau.gier; delete vorschau.nick; delete vorschau.roll;
    if (fluglage) fluglage.vorschau = null;
    const r = sende({ station: 'navigator', art: 'kurs', peilung: soll.gier, hoehe: soll.nick, rolle: soll.roll });
    if (r && r.ok === false) meldung('Kurs abgewiesen: ' + r.grund);
    else { meldung('Autopilot: ' + text(0) + ' · ' + text(1) + ' · ' + text(2)); ton?.ereignis('schalter', 0.8); }
  }

  return {
    meshes,
    index(mesh) { for (let i = 0; i < 3; i++) if (knoepfe[i] && knoepfe[i].mesh === mesh) return i; return -1; },
    hover(i) { hoverI = i; },
    start(i, x) { zieht = i; zugX = x; holeAusgang(); },
    ziehe(x) {
      if (zieht < 0) return;
      const dx = x - zugX; zugX = x;
      if (dx) aendere(zieht, dx * 0.4 * GRAD);
    },
    ende() { zieht = -1; },
    rad(i, deltaY, fein) { aendere(i, -Math.sign(deltaY) * (fein ? 1 : 5) * GRAD); ton?.ereignis('knopf', 0.3); },
    zurueck(i) {
      holeAusgang();
      const n = NAMEN[i];
      if (n === 'gier') { lageAus(gefecht.schiff.z, gefecht.welt?.werte, lage); soll.gier = lage.kurs; } else soll[n] = 0;
      offen = true; ruhe = 0.01;
      vorschau[n] = soll[n];
      if (fluglage) fluglage.vorschau = vorschau;
    },
    text(i) { holeAusgang(); return TITEL[NAMEN[i]] && text(i); },
    get zieht() { return zieht >= 0; }, get hoverI() { return hoverI; },
    /** Je Bild: Knöpfe sichtbar drehen, nach der Ruhezeit senden. */
    aktualisiere(dt) {
      if (offen && zieht < 0 && (ruhe -= dt) <= 0) sendeJetzt();
      const N = zentrale.zustand.navigator;
      // Knopfstellung = angezeigter Sollwert (Vorschau beim Drehen, sonst Autopilot-Soll, sonst Marke oben)
      const g = offen || N.kursAktiv ? (offen ? soll.gier : N.peilung) : 0;
      const ni = offen ? soll.nick : N.kursAktiv ? N.hoehe : 0, ro = offen ? soll.roll : N.kursAktiv ? (N.rolle ?? 0) : 0;
      knoepfe[0]?.setze(g); knoepfe[1]?.setze(ni * 3); knoepfe[2]?.setze(ro * 2);
    },
  };
}
