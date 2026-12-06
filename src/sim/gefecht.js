// ZWECK: Sim-Welt des Gefechtstests (Runde 14, Nutzer: „das Schiff fliegen und von gegnerischen Schiffen angegriffen
//        werden“): Bollwerk (Flug + Kollision wie im Freiflug) mit 14 Flak-Türmen + Turm-KI im Schiffsrahmen gegen die
//        Angreifer-KI (Kanonenboote in Rotten, Autokanone).
// LIEFERT: erstelleGefecht({ typ?, daten?, werte? } = {}) → { welt, schiff, flak, ki, angreifer, zieleLokal, daten, lafetten,
//          zaehler, abschuesse, schritt(dt, steuerBefehl, flakBefehl) → { kollision, treffer }, zuruecksetzen(), pruefsumme(),
//          typ, istForm, stumm [{ index, id }], schussfeld [0..1 je Lafette], abstaende (Form) | null, hoehenfeld | null,
//          ueberzaehlig (Türme über 255, nicht bewaffnet), befehl(b) → { ok, grund?, anzahl? } (R28),
//          raketen, nahabwehr (R36, siehe unten) } — R36/R37: startwerte?: { raketen, nahabwehr, angreifer, flak } (Messläufe mit anderen
//          Zufallsfolgen; fehlt = START) · formAbstaende(daten)
//          · GEFECHT_FORM · GEFECHT_BEFEHL
// BEFEHLE (R28, Schnittstelle I — Konsole im Gefechtstest): befehl() prüft sofort und stellt in eine Warteschlange (fester
//   Vorrat, wie zentrale.befehl); ausgeführt ZU BEGINN des nächsten schritt(), vor dem Schiffsschritt.
//   { art: 'spawn', typ: 'boot'|'panzer', anzahl 1..8, abstand m (angreifer.spawnGrenzen.abstandMin … 6000, waagerecht),
//     peilung rad (WELT, 0 = +Z, Uhrzeigersinn: Richtung (−sin p, 0, cos p)), hoehe m (zum Schiff, Standard 0, |h| ≤ 6000) }
//   { art: 'wellen', an: bool } · { art: 'leeren' }.
//   Spawn mit zu wenig freien Plätzen: so viele wie möglich → { ok: true, anzahl, grund }; keiner frei → { ok: false, grund }.
//   WARUM die Plätze schon beim Annehmen gezählt werden: zwischen befehl() und dem nächsten Schritt ändert sich der
//   Zustand nur durch die Schlange selbst — die Antwort ist exakt (frei − schon eingereihte Spawns, leeren → alle frei).
// REIHENFOLGE je Schritt (Protokoll R14, Entscheidung 3):
//   1) Schiff fliegt + Kollision (welt.schritt)
//   2) Angreifer fliegen, verbuchen die Flak-Ereignisse des vorigen Schritts, schießen → Treffer am Schiff (hier verbucht)
//   3) Montage-Rahmen = Schiffslage NACH dem Schiffsschritt (flak.setzeRahmen)
//   4) Turm-KI bekommt die Ziele als Momentaufnahme im Schiffsrahmen (inSchiffsrahmen — nie Lagedifferenzen)
//   5) Flak führt aus (Welt-Ziele für den Schaden)
//   R34 (E-R34-1/2): vor der KI flak.setzeReichweite(fbZ.reichweite) (Zentrale waffen.reichweite bzw. flakBefehl.reichweite);
//   fbZ.manuell = Hand-Turm der Zentrale (flakBefehl.manuell geht vor). Nach der KI schreibt src/sim/waffen/hand.js den
//   Befehl des Hand-Turms, DANACH sperrt tuermeAus (Schaden/Besatzung) — feuerFrei/Wrack gelten auch für die Hand.
//   R37: vor der KI flak.setzeGatlingMunition(flakBefehl.gatlingMunition ?? Zentrale waffen.gatling); bei 'normal'
//   fbZ.modus = 'zielfeuer'. Die Seite schaltet über { station: 'waffen', art: 'gatlingMunition', munition }.
//   R40 (E-R40-5/6): fbZ.gatlingModus = flakBefehl.gatlingModus ?? Zentrale waffen.gatlingModus ('mit' → undefined);
//   NORMAL setzt jetzt nur fbZ.gatlingModus = 'zielfeuer' (nicht mehr modus für alle Türme).
// REGEL: kein DOM, kein Math.random (jedes Modul hat einen Startwert), fester Schritt. Eigene Flak schadet dem eigenen
//        Schiff nicht (Entscheidung 5). Killzone am Schiff 900/1000 m (Entscheidung 6).
// FORM-SCHIFF (R21, Nutzer: „ich kann gespeicherte Formen nicht im Gefecht testen“):
//   erstelleGefecht({ typ, daten, werte }) mit daten = formZuSchiff(form) (tuerme, kugeln, laenge, form, versatz; OHNE teile).
//   - Ohne Argument, mit {} oder { typ: 'bollwerk' }: exakt der alte Weg (bitgleich, Bezugswerte R21).
//   - typ = eindeutiger Name je Form (Aufrufer, z. B. formId(name)); fehlt er, gilt 'form:' + daten.name. erstelleGefecht
//     registriert selbst (registriereSchiff). WARUM eindeutig: welt.js liest SCHIFFSDATEN[typ] je Schritt — eine spätere
//     Registrierung unter demselben Namen verstellte ein laufendes Gefecht. 'bollwerk'/'ambos' mit daten → Fehler.
//   - Rumpf-Sperre aus dem Höhenfeld der Form (formHoehenfeld, geschuetze.js), in Schiffs-Koordinaten (um versatz).
//   - Abstände der Angreifer und Zünder-Mindestabstand aus der Schiffsgröße (formAbstaende), Vorräte mit der Turmzahl.
//   - stumm = Türme, die nirgends feuern können (Montagefehler bleiben drin und werden hier gemeldet; grund 'im_rumpf' =
//     Zapfen steckt im Material → Turm ganz gesperrt, sonst 'kein_schussfeld');
//     schussfeld[i] = Anteil erreichbarer Richtungen (Gier × Nick in den Turm-Grenzen) — für beide Wege berechnet.
// R36 (Nutzer: „unsichtbare Blase … Flak-Explosionen auf der Oberfläche … kein 100-%iger Schutz“, E-R36-2/3/4):
//   gefecht.raketen (waffen/raketen.js, eigener Pool 64, NICHT in angreifer.ziele — die Flak schießt nicht auf Raketen) und
//   gefecht.nahabwehr (waffen/nahabwehr.js, Abwehrblase + NB-PDC, Grundwert AUS). Befehle über dieselbe Schlange:
//   { art: 'salve', anzahl 1..24, abstand 1000..6000 m, peilung rad (WELT wie spawn), hoehe ±6000 (fehlt = 0) } — zu wenig
//     freie Raketen: so viele wie möglich + grund; Wrack: abgewiesen (und beim Ausführen übersprungen);
//   { art: 'nahabwehr', an?: bool, radius?: 80..250 m } (mindestens eins von beiden).
//   REIHENFOLGE: 2b) Raketen fliegen nach den Angreifern; Rumpftreffer = derselbe Weg wie Angreifer-Treffer (hp, zaehler,
//   zusammengeführte feste Liste für lageZ.treffer → Zentrale). 6) Nahabwehr NACH flak.schritt — ihr Jäger-Schaden steht
//   dann in flak.ereignisse.treffer (flak.fremdTreffer) und wirkt im nächsten Schritt wie Flak-Schaden.
//   Wrack: kein Raketenschaden, Blase aus. „Feuer halt“ schaltet die Blase NICHT ab. Ohne Salve/Blase aus: bitgleich.
// R38 (Nutzer: „PDCs bitte entfernen, auch die Blase … die Flak soll auch auf Raketen schießen“): Nahabwehr und Blase sind
//   ENTFERNT (gefecht.nahabwehr = null, Befehl 'nahabwehr' unbekannt). Raketen sind jetzt Flak-Ziele: zieleAlle =
//   angreifer.ziele + raketen.ziele (feste Liste) geht an Turm-KI (Schiffsrahmen) und Flak; raketen.flakTreffer() zieht
//   den Flak-Schaden direkt NACH flak.schritt ab (Abschuss → raketen.explosionen). fbZ.prioritaet = flakBefehl.prioritaet
//   ?? Zentrale waffen.prioritaet ('auto' | 'jaeger' | 'rakete').
// R41 (Nutzer: „Nahverteidigung per Sperrfeuer, Schrotflinte … füllt den ganzen Raum der Blase mit Flak“, E-R41-3/4):
//   Türme typ 'schrot' (gefecht.schrot.tuerme = Indizes). daten.kugeln gehen an erstelleFlak (schiff.kugeln: Zündorte ≥
//   SCHROT_RADIUS.sicher vom Rumpf) und an erstelleTurmKi (kugeln: Rumpfabstand der Ziele). fbZ.schrot = flakBefehl.schrot
//   ?? Zentrale waffen.schrot, fbZ.schrotRadius = geklemmt (flakBefehl.schrotRadius ?? Zentrale waffen.schrotRadius).
//   Nach der KI: befehle[i].schrotRadius = fbZ.schrotRadius für jeden Schrot-Turm (die Waffe liest ihn dort), Schrot aus →
//   feuer = false. Standard je Schiff (gefecht.schrot.standard): Länge > 450 m → 350 m, sonst SCHROT_RADIUS.standard —
//   WARUM: KI-Messung R41, an großen Schiffen halten die Angreifer mehr Abstand (Hochburg 250 m → nur 40 % der Anläufe).
//   Ohne Schrot-Türme und ohne Befehl bitgleich zu R40.
// R42 (Nutzer: „Blase komplett mit Flak-Explosionen füllen (Test-Ansicht) … ohne zusätzliche Türme“): vor flak.schritt
//   flak.setzeBlase(flakBefehl.blase ?? Zentrale waffen.blase) — { an, radius, dichte }, Grenzen FLAK_BLASE (flak.js).
//   Die Explosionen entstehen in flak.schritt und treffen zieleAlle (Jäger + Raketen). AUS = bitgleich zu R41.
import { erstelleSimWelt } from './welt.js';
import { SCHIFFSDATEN, rumpfSperre, registriereSchiff } from './schiffe/index.js';
import { erstelleFlak, FLAK, reichweiteWert, SCHROT_RADIUS, schrotRadiusWert } from './waffen/flak.js';
import { handBefehl } from './waffen/hand.js';
import { schiffsLafetten } from './waffen/lafetten.js';
import { erstelleTurmKi, TURMKI } from './ki/turmziel.js';
import { erstelleAngreifer, ANGREIFER } from './ki/angreifer.js';
import { inSchiffsrahmen } from './ki/schiffsrahmen.js';
import { formHoehenfeld } from './form/geschuetze.js';
import { punktInForm } from './form/kugeln.js';
import { koerperListe } from './form/form.js';
import { erstelleZentrale } from './zentrale.js';
import { erstelleRaketen, RAKETE } from './waffen/raketen.js';

const START = { flak: 303, ki: 202, angreifer: 101, raketen: 505 };
const ABSCHUSS_VORRAT = 32;
const FEST = new Set(['bollwerk', 'ambos']);
/** R28 Befehls-Warteschlange (Konsole). WARUM 16: mehr als ein Mensch zwischen zwei Takten tippt; Überlauf → abgewiesen. */
export const GEFECHT_BEFEHL = Object.freeze({ warteschlange: 16, typen: Object.freeze(['boot', 'panzer']) });

/** Werte des Form-Wegs. WARUM diese Zahlen: aus dem Bollwerk abgeleitet (Rumpf reicht R ≈ 133 m weit → mindest 170,
 *  Zünder 150, rumpfZiel 90 ≈ 0,35 · 255 m, Vorrat 640 / 14 Türme, Splitter 256 / 14). */
export const GEFECHT_FORM = {
  mindestRand: 37, zuenderRand: 17, rumpfZielAnteil: 0.35, rumpfZielMin: 5,
  geschosseJeTurm: 100, splitterJeTurm: 64, // R23: Gatling 36 Schuss/s (Waffentechniker; vorher 46 / 19)
  turmMax: 255, // flak.js merkt den Turm je Granate in einem Uint8Array
  schussfeldGier: 48, schussfeldNick: 8,
};

/** Reichweite des Rumpfs (m, Schiffsmitte) aus den Kollisionskugeln → Abstände der Angreifer und des Zünders. */
export function formAbstaende(daten) {
  const G = GEFECHT_FORM, A = ANGREIFER;
  let R = 0;
  for (const k of daten.kugeln ?? []) R = Math.max(R, Math.hypot(k.x, k.y, k.z) + k.r);
  const mindest = R + G.mindestRand;
  // WARUM nur nach oben verschieben: bei kleinen Schiffen bleiben Feuer-/Abdreh-Abstände wie beim Bollwerk (lesbare
  // Läufe); bei großen wächst alles um den Überschuss, sonst drehten die Boote erst im Rumpf ab
  const plus = Math.max(0, mindest - A.mindest);
  return {
    R, zuender: R + G.zuenderRand,
    angreifer: { mindest, rumpfZiel: Math.max(G.rumpfZielMin, G.rumpfZielAnteil * (daten.laenge ?? 2 * R)),
      feuerAb: A.feuerAb + plus, abdrehen: A.abdrehen + plus, ausholen: A.ausholen + plus, sammeln: A.sammeln + plus, start: A.start + plus },
  };
}

/** Steckt der Wiegen-Drehkreis des Turms (Zapfenhöhe, Kranzachse + Kreis mit Radius zapfen.z) im Material der Form? */
function zapfenImRumpf(form, t, versatz) {
  const sg = t.oben ? 1 : -1, y = t.y + sg * t.zapfen.y - versatz[1], liste = koerperListe(form);
  const punkte = [[0, 0]];
  for (let j = 0; j < 8; j++) punkte.push([Math.sin(j * Math.PI / 4) * t.zapfen.z, Math.cos(j * Math.PI / 4) * t.zapfen.z]);
  return punkte.some(([dx, dz]) => punktInForm(null, [t.x + dx - versatz[0], y, t.z + dz - versatz[2]], liste));
}

/** Anteil erreichbarer Richtungen je Turm (Gier-Raster × Nick-Raster innerhalb der Turm-Grenzen). */
function schussfelder(flak, lafetten) {
  const G = GEFECHT_FORM;
  return lafetten.map((l, i) => {
    const voll = l.gier[1] >= Math.PI - 1e-6;
    let frei = 0, alle = 0;
    for (let a = 0; a < G.schussfeldGier; a++) {
      const g = voll ? -Math.PI + (a + 0.5) * 2 * Math.PI / G.schussfeldGier : l.gier[0] - l.gier[1] + (a + 0.5) * 2 * l.gier[1] / G.schussfeldGier;
      for (let b = 0; b < G.schussfeldNick; b++) {
        const n = l.nick[0] + (b + 0.5) * (l.nick[1] - l.nick[0]) / G.schussfeldNick;
        alle++; if (flak.erreichbar(i, g, n)) frei++;
      }
    }
    return alle ? frei / alle : 0;
  });
}

export function erstelleGefecht({ typ, daten: formDaten, werte: formWerte, startwerte } = {}) {
  const istForm = !!formDaten;
  const name = typ ?? (istForm ? 'form:' + formDaten.name : 'bollwerk');
  if (istForm) {
    if (FEST.has(name)) throw new Error(`erstelleGefecht: Form-Schiff darf nicht als „${name}“ registriert werden`);
    registriereSchiff(name, formDaten, formWerte ?? formDaten.werte);
  }
  const welt = erstelleSimWelt(name);
  const schiff = welt.schiff;
  const daten = SCHIFFSDATEN[name]; // beim Start festgehalten (Flak, Angreifer-Treffer)
  let { lafetten, hindernisse } = schiffsLafetten(daten);
  let flak, angreifer, abstaende = null, hoehenfeld = null, ueberzaehlig = 0, grundImRumpf = null;
  if (!istForm) {
    flak = erstelleFlak({ startwert: START.flak, lafetten, schiff: { hindernisse, rumpf: (l) => rumpfSperre(l, daten.teile), kugeln: daten.kugeln } });
  } else {
    const G = GEFECHT_FORM;
    if (lafetten.length > G.turmMax) { ueberzaehlig = lafetten.length - G.turmMax; lafetten = lafetten.slice(0, G.turmMax); }
    abstaende = formAbstaende(daten);
    hoehenfeld = daten.form ? formHoehenfeld(daten.form, daten.versatz ?? [0, 0, 0]) : null;
    const quelle = hoehenfeld;
    // WARUM gesperrt statt nur Sperre: steckt der Zapfen im Material (Montagefehler im_rumpf), beginnt jeder Strahl im
    // Rumpf — die Höhen-Sperre lässt dann noch steile Schüsse zu (Messung R21: 735 von 1470 Probestrahlen im Rumpf).
    const imRumpf = new Set(lafetten.filter((l) => daten.form && zapfenImRumpf(daten.form, l, daten.versatz ?? [0, 0, 0])));
    const rumpf = (l) => {
      if (imRumpf.has(l)) return new Float64Array(32).fill(Math.PI); // kein Nick erreicht π → nie feuern
      return quelle ? rumpfSperre(l, quelle) : null;
    };
    grundImRumpf = imRumpf;
    flak = erstelleFlak({ startwert: START.flak, lafetten, schiff: {
      hindernisse, rumpf, mindestAbstand: abstaende.zuender, kugeln: daten.kugeln,
      poolGeschosse: Math.max(FLAK.poolGeschosseSchiff, G.geschosseJeTurm * lafetten.length),
      poolSplitter: Math.max(FLAK.poolSplitterSchiff, G.splitterJeTurm * lafetten.length),
    } });
  }
  const ki = erstelleTurmKi({
    startwert: START.ki, lafetten, mitte: { x: 0, y: 0, z: 0 },
    killzone: { ...TURMKI.killzone, ein: 900, aus: 1000 }, erreichbar: flak.erreichbar, kugeln: daten.kugeln,
  });
  // R41: Schrot-Türme (Indizes) + Blasen-Standard je Schiff (siehe Kopf)
  const schrotTuerme = lafetten.map((l, i) => (l.typ === 'schrot' ? i : -1)).filter((i) => i >= 0);
  const schrotStandard = (daten.laenge ?? 0) > 450 ? 350 : SCHROT_RADIUS.standard;
  const saatA = startwerte?.angreifer ?? START.angreifer; // R37: Messläufe über mehrere Wellen-Folgen
  angreifer = istForm ? erstelleAngreifer({ startwert: saatA, abstand: abstaende.angreifer })
    : erstelleAngreifer({ startwert: saatA });
  const schussfeld = schussfelder(flak, lafetten);
  // R36: Raketen + Abwehrblase (eigene Zufallsströme; ohne Salve / Blase aus wirkungslos)
  const raketen = erstelleRaketen({ startwert: startwerte?.raketen ?? START.raketen });
  // R38: gemeinsame Zielliste (feste Objekte) — Jäger zuerst, dann die 64 Raketen-Plätze
  const zieleAlle = angreifer.ziele.concat(raketen.ziele);
  const trefferAlle = []; // zusammengeführte Treffer (Angreifer + Raketen) für die Zentrale — nur gefüllt, wenn Raketen trafen
  const stumm = [];
  schussfeld.forEach((f, i) => {
    if (f === 0) stumm.push({ index: i, id: lafetten[i].id, grund: grundImRumpf?.has(lafetten[i]) ? 'im_rumpf' : 'kein_schussfeld' });
  });
  let zieleLokal = [];
  const zaehler = { takt: 0, schuesse: 0, abschuesse: 0, trefferAmSchiff: 0, schadenAmSchiff: 0 };
  const abschuesse = Array.from({ length: ABSCHUSS_VORRAT }, () => ({ x: 0, y: 0, z: 0 }));
  const ergebnis = { kollision: null, treffer: 0 };
  // R23 Gefechtszentrale (CIC, Protokoll E5): Stationen wirken über die Zentrale-Sim. WARUM eigene feste Objekte
  // steuerMix/fbZ: keine neuen Objekte im Schritt; ohne Befehle/Treffer, Alarm Rot = keine Wirkung (bitgleich).
  // R34: Turmzahl + stumme Türme → zentrale weist waffen.hand auf solche Türme sofort ab
  const zentrale = erstelleZentrale({ kugeln: daten.kugeln, laenge: daten.laenge, waffen: { anzahl: lafetten.length, stumm: stumm.map((s) => s.index), schrot: schrotTuerme, schrotStandard } });
  const LEER = [];
  const lageZ = { schiffZ: schiff.z, treffer: LEER, tuerme: flak.tuerme, ziele: angreifer.ziele, welle: angreifer.welle, werte: null };
  const steuerMix = {}, fbZ = {};
  const halt = {}; // Haltebefehl für das Wrack — WARUM fest angelegt: keine neuen Objekte im Schritt (Befund Prüfer R14)

  // ---------- R28 Befehle (Konsole) ----------
  const schlange = Array.from({ length: GEFECHT_BEFEHL.warteschlange }, () => ({ art: '', typ: 'boot', anzahl: 0, abstand: 0, peilung: 0, hoehe: 0, an: true, anGesetzt: false, m: NaN }));
  let inSchlange = 0;
  const befehlZaehler = { angenommen: 0, abgewiesen: 0 };
  const abweisen = (grund) => { befehlZaehler.abgewiesen++; return { ok: false, grund }; };

  /** Freie Spawn-Plätze, wenn die Schlange bis hierher ausgeführt ist. */
  function freiNachSchlange() {
    let frei = angreifer.freiePlaetze();
    for (let k = 0; k < inSchlange; k++) {
      const q = schlange[k];
      if (q.art === 'leeren') frei = angreifer.spawnGrenzen.plaetze;
      else if (q.art === 'spawn') frei -= Math.min(frei, q.anzahl);
    }
    return frei;
  }

  /** R36: freie Raketen-Plätze, wenn die Schlange bis hierher ausgeführt ist. */
  function raketenNachSchlange() {
    let frei = raketen.frei();
    for (let k = 0; k < inSchlange; k++) if (schlange[k].art === 'salve') frei -= Math.min(frei, schlange[k].anzahl);
    return frei;
  }

  function befehl(b) {
    if (!b || typeof b !== 'object') return abweisen('kein Befehl');
    if (inSchlange >= schlange.length) return abweisen('Warteschlange voll');
    const G = angreifer.spawnGrenzen;
    let antwort = { ok: true };
    if (b.art === 'spawn') {
      if (!GEFECHT_BEFEHL.typen.includes(b.typ)) return abweisen(`typ muss ${GEFECHT_BEFEHL.typen.join(' oder ')} sein`);
      if (!Number.isInteger(b.anzahl) || b.anzahl < 1 || b.anzahl > G.anzahlMax) return abweisen(`anzahl 1–${G.anzahlMax}`);
      if (!Number.isFinite(b.abstand) || b.abstand < G.abstandMin || b.abstand > G.abstandMax) return abweisen(`abstand ${Math.ceil(G.abstandMin)}–${G.abstandMax} m`);
      if (!Number.isFinite(b.peilung)) return abweisen('peilung fehlt (rad)');
      const hoehe = b.hoehe ?? 0;
      if (!Number.isFinite(hoehe) || Math.abs(hoehe) > G.hoeheMax) return abweisen(`hoehe ±${G.hoeheMax} m`);
      const frei = freiNachSchlange();
      if (frei <= 0) return abweisen(`keine freien Plätze (${G.plaetze} belegt)`);
      const n = Math.min(frei, b.anzahl);
      if (n < b.anzahl) antwort = { ok: true, anzahl: n, grund: `nur ${n} von ${b.anzahl} — Plätze voll` };
      else antwort = { ok: true, anzahl: n };
      const q = schlange[inSchlange++];
      q.art = 'spawn'; q.typ = b.typ; q.anzahl = n; q.abstand = b.abstand; q.peilung = b.peilung; q.hoehe = hoehe;
    } else if (b.art === 'wellen') {
      if (typeof b.an !== 'boolean') return abweisen('an muss true oder false sein');
      const q = schlange[inSchlange++]; q.art = 'wellen'; q.an = b.an;
    } else if (b.art === 'leeren') {
      schlange[inSchlange++].art = 'leeren';
    } else if (b.art === 'salve') {
      const R = RAKETE;
      if (!Number.isInteger(b.anzahl) || b.anzahl < 1 || b.anzahl > R.anzahlMax) return abweisen(`anzahl 1–${R.anzahlMax}`);
      if (!Number.isFinite(b.abstand) || b.abstand < R.abstandMin || b.abstand > R.abstandMax) return abweisen(`abstand ${R.abstandMin}–${R.abstandMax} m`);
      if (!Number.isFinite(b.peilung)) return abweisen('peilung fehlt (rad)');
      const hoehe = b.hoehe ?? 0;
      if (!Number.isFinite(hoehe) || Math.abs(hoehe) > R.hoeheMax) return abweisen(`hoehe ±${R.hoeheMax} m`);
      if (schiff.z.zerstoert) return abweisen('Schiff zerstört');
      const frei = raketenNachSchlange();
      if (frei <= 0) return abweisen(`keine freien Raketen (${R.max} unterwegs)`);
      const n = Math.min(frei, b.anzahl);
      antwort = n < b.anzahl ? { ok: true, anzahl: n, grund: `nur ${n} von ${b.anzahl} — Raketen-Vorrat voll` } : { ok: true, anzahl: n };
      const q = schlange[inSchlange++];
      q.art = 'salve'; q.anzahl = n; q.abstand = b.abstand; q.peilung = b.peilung; q.hoehe = hoehe;
    } else return abweisen(`unbekannte art „${b.art}“ (spawn, wellen, leeren, salve)`);
    befehlZaehler.angenommen++;
    return antwort;
  }

  function fuehreBefehleAus() {
    for (let k = 0; k < inSchlange; k++) {
      const q = schlange[k];
      if (q.art === 'spawn') angreifer.spawne(q.typ, q.anzahl, q.abstand, q.peilung, q.hoehe, schiff.z);
      else if (q.art === 'wellen') angreifer.setzeWellen(q.an);
      else if (q.art === 'leeren') angreifer.leeren();
      else if (q.art === 'salve') { if (!schiff.z.zerstoert) raketen.salve(q.anzahl, q.abstand, q.peilung, q.hoehe, schiff.z, daten.kugeln); }
      q.art = '';
    }
    inSchlange = 0;
  }

  function schritt(dt, steuerBefehl, flakBefehl) {
    // R28: Konsolen-Befehle an der Schrittgrenze (ohne Befehle: nichts — bitgleich)
    if (inSchlange) fuehreBefehleAus();
    // 0) Wirkung der Zentrale aus dem vorigen Schritt (ein Schritt Verzug — deterministisch, Koop)
    const w = zentrale.wirkung;
    // WARUM erst Grundwerte (Befund Prüfer R23, Soll 1): mit Teilbefehlen ({ hebel }) blieben Autopilot-Ruder und stopp
    // sonst im festen Objekt kleben — das Schiff drehte nach „Kurs aus“ weiter
    steuerMix.hebel = 0; steuerMix.gieren = 0; steuerMix.nicken = 0; steuerMix.rollen = 0; steuerMix.quer = 0; steuerMix.hoch = 0;
    steuerMix.stopp = false; steuerMix.nachbrenner = false; steuerMix.daempferUmschalten = false;
    Object.assign(steuerMix, steuerBefehl);
    if (w.steuer?.lenkt) { steuerMix.gieren = w.steuer.gieren; steuerMix.nicken = w.steuer.nicken; steuerMix.rollen = w.steuer.rollen; }
    if (w.steuer?.faehrt) { steuerMix.hebel = w.steuer.hebel; if (w.steuer.stopp) steuerMix.stopp = true; }
    // R24 (Wunsch Flugsystem): die Kapitäns-Route braucht den Trägheitsdämpfer — ohne ihn baut nichts die Seitendrift
    // ab, und das Schiff käme nie am Wegpunkt zum Stehen (gemessen: 330 m daneben, 53 m/s). Ohne Route: steuer null → bitgleich.
    if (w.steuer?.daempfer && !schiff.z.daempfer) steuerMix.daempferUmschalten = true;
    if (!w.nachbrennerFrei) steuerMix.nachbrenner = false;
    if (w.drehFaktor < 1) { steuerMix.gieren = (steuerMix.gieren ?? 0) * w.drehFaktor; steuerMix.nicken = (steuerMix.nicken ?? 0) * w.drehFaktor; steuerMix.rollen = (steuerMix.rollen ?? 0) * w.drehFaktor; }
    if (schiff.z.hebel > w.hebelMax) schiff.z.hebel = w.hebelMax;
    // 1) Schiff + Kollision
    ergebnis.kollision = welt.schritt(dt, steuerMix);
    // 2) Angreifer (Flak-Ereignisse des vorigen Schritts), Treffer am Schiff verbuchen
    const a = angreifer.schritt(dt, flak.ereignisse, schiff.z, daten.kugeln);
    // 2b) R36: Raketen fliegen; Rumpftreffer wie Angreifer-Treffer. WARUM als Wrack ignoriert: kein Schaden am Wrack (E-R36-4)
    raketen.schritt(dt, schiff.z, daten.kugeln);
    const rt = schiff.z.zerstoert ? LEER : raketen.treffer;
    let schaden = 0;
    for (const t of a?.treffer ?? []) schaden += t.schaden;
    for (let k = 0; k < rt.length; k++) schaden += rt[k].schaden;
    if (schaden > 0 && !schiff.z.zerstoert) {
      schiff.z.hp = Math.max(0, schiff.z.hp - schaden);
      if (schiff.z.hp <= 0) schiff.z.zerstoert = true;
      zaehler.trefferAmSchiff += (a?.treffer.length ?? 0) + rt.length; zaehler.schadenAmSchiff += schaden;
    }
    ergebnis.treffer = schaden;
    // Zentrale: Treffer → Bereiche, Trupps reparieren (nie mehr als den Schaden des Bereichs)
    let lt = a?.treffer ?? LEER;
    if (rt.length) { // WARUM feste Liste: keine neuen Objekte im Schritt; ohne Raketentreffer bleibt alles wie R35
      trefferAlle.length = 0;
      for (let k = 0; k < lt.length; k++) trefferAlle.push(lt[k]);
      for (let k = 0; k < rt.length; k++) trefferAlle.push(rt[k]);
      lt = trefferAlle;
    }
    lageZ.treffer = lt; lageZ.werte = welt.werte;
    const wz = zentrale.schritt(dt, lageZ);
    if (!schiff.z.zerstoert && wz.reparatur > 0) schiff.z.hp = Math.min(welt.werte.hpMax, schiff.z.hp + wz.reparatur * dt);
    for (const ab of a?.abschuesse ?? []) {
      const z = abschuesse[zaehler.abschuesse % ABSCHUSS_VORRAT];
      z.x = ab.pos.x; z.y = ab.pos.y; z.z = ab.pos.z;
      zaehler.abschuesse++;
    }
    // 3) Montage-Rahmen, 4) KI im Schiffsrahmen, 5) Flak
    flak.setzeRahmen(schiff.z);
    zieleLokal = inSchiffsrahmen(zieleAlle, schiff.z, zieleLokal);
    // WARUM kein Feuer als Wrack: ein zerstörtes Schiff hat keine Energie für die Türme
    for (const k in fbZ) fbZ[k] = undefined; // WARUM: Felder, die der Seitenbefehl nicht mehr trägt, gelten nicht weiter
    Object.assign(fbZ, flakBefehl);
    const wa = zentrale.zustand.waffen;
    // WARUM „?? Zentrale“: ein ausdrücklicher Seiten-/Testbefehl (modus im flakBefehl) gilt weiter (Tests, Labor-Weg);
    // die Gefecht-Seite lässt modus weg und schaltet über die Zentrale (Tasten 1/2/Leertaste = Waffen-Posten).
    // R37: Gatling-Munition (Seiten-/Testbefehl gatlingMunition vor der Zentrale). NORMAL = Vollgeschoss ohne Zünder →
    // die KI zielt im Zielfeuer (Vorhalt mit v0, keine Streukugel). WARUM erzwungen: Sperrfeuer legt Granaten in einen
    // Raum — ein Vollgeschoss ohne Zünder träfe dort nichts. Bei FLAK bleibt alles wie R36.
    // R43 (Nutzer: „Flak-Munition bei allen Gatlings entfernen“): immer NORMAL, Befehl/Zentrale wirken nicht mehr
    const gm = 'normal';
    flak.setzeGatlingMunition(gm);
    fbZ.feuerFrei = (flakBefehl.feuerFrei ?? true) && wz.feuerFrei; fbZ.modus = flakBefehl.modus ?? wa.modus;
    // R40 (E-R40-5/6): eigener Gatling-Modus ('mit' → undefined = Gatlings folgen modus, alter Codepfad der KI). NORMAL
    // erzwingt nur noch für die Gatlings Zielfeuer — WARUM: Zerleger und Hauptbatterie sollen dabei Sperrfeuer schießen
    // können (bis R39 setzte NORMAL modus für ALLE Türme).
    const gmo = flakBefehl.gatlingModus ?? (wa.gatlingModus === 'mit' ? undefined : wa.gatlingModus);
    fbZ.gatlingModus = gm === 'normal' ? 'zielfeuer' : gmo;
    fbZ.hauptMunition = flakBefehl.hauptMunition ?? wa.munition; fbZ.zielVorgabe = flakBefehl.zielVorgabe ?? wa.zielVorgabe;
    fbZ.zuweisung = flakBefehl.zuweisung ?? (wa.zugewiesen > 0 ? wa.zuweisung : undefined); // R31
    fbZ.prioritaet = flakBefehl.prioritaet ?? wa.prioritaet; // R38
    fbZ.schrot = flakBefehl.schrot ?? wa.schrot; // R41
    fbZ.schrotRadius = schrotRadiusWert(flakBefehl.schrotRadius ?? wa.schrotRadius, schrotStandard);
    // R34 (E-R34-1/2): Hand-Turm schweigt in der KI (befehl.manuell, R23-Weg), Reichweite aus EINER Quelle für Flak + KI.
    // WARUM undefined statt −1: ohne Hand bleibt fbZ wie R33 (die KI liest fehlendes manuell als −1 — bitgleich).
    const H = wa.hand, handT = H.turm >= 0 && H.turm < flak.tuerme.length ? H.turm : -1;
    fbZ.manuell = flakBefehl.manuell ?? (handT >= 0 ? handT : undefined);
    fbZ.reichweite = reichweiteWert({ reichweite: flakBefehl.reichweite ?? wa.reichweite });
    flak.setzeReichweite(fbZ.reichweite); // vor der KI: turmZustand[i].reichweite ist dann schon die neue
    let fb = fbZ;
    if (schiff.z.zerstoert) { Object.assign(halt, fbZ); halt.feuerFrei = false; fb = halt; }
    const befehle = ki.schritt(dt, fb, zieleLokal, flak.tuerme);
    // R34: Hand-Befehl nach der KI und VOR tuermeAus — WARUM: beschädigte/unbesetzte Türme feuern auch von Hand nicht;
    // feuerFrei (Feuer halt, Alarm Grün, Wrack) gilt ebenso. Nur wenn die KI genau diesen Turm loslässt.
    if (handT >= 0 && fb.manuell === handT) handBefehl(befehle[handT], flak.tuerme[handT], H, flak.rahmen, !!fb.feuerFrei, fb.hauptMunition);
    for (const i of schrotTuerme) { befehle[i].schrotRadius = fb.schrotRadius; if (fb.schrot === false) befehle[i].feuer = false; } // R41
    for (const i of wz.tuermeAus) befehle[i].feuer = false; // beschädigt / ohne Energie / ohne Besatzung
    // R42: Explosions-Blase (Test-Ansicht) — Seiten-/Testbefehl flakBefehl.blase vor der Zentrale; unabhängig von Feuer
    // halt, Turmschäden und Wrack (WARUM: reine Test-Ansicht, der Nutzer will den gefüllten Raum sehen)
    flak.setzeBlase(flakBefehl.blase ?? wa.blase);
    flak.schritt(dt, befehle, zieleAlle);
    zaehler.schuesse += flak.ereignisse.schuesse.length;
    // 6) R38: Flak-Schaden an Raketen sofort (Jäger verbuchen ihn im nächsten Schritt, angreifer.schritt)
    raketen.flakTreffer(flak.ereignisse.treffer);
    zaehler.takt++;
    return ergebnis;
  }

  function zuruecksetzen() {
    welt.zuruecksetzen(); flak.zuruecksetzen(); ki.zuruecksetzen?.(); angreifer.zuruecksetzen(); zentrale.zuruecksetzen();
    raketen.zuruecksetzen(); trefferAlle.length = 0;
    for (const k of Object.keys(zaehler)) zaehler[k] = 0;
    // R22 (Pflege): Neustart = frische Instanz — auch die eigenen Arbeitsfelder (Ziele im Schiffsrahmen, Abschuss-Ring,
    // Wrack-Haltebefehl, letztes Ergebnis). WARUM zieleLokal neu: eine frische Instanz beginnt mit leerer Liste.
    zieleLokal = [];
    for (const a of abschuesse) a.x = a.y = a.z = 0;
    for (const k of Object.keys(halt)) delete halt[k];
    for (const k of Object.keys(steuerMix)) delete steuerMix[k];
    for (const k of Object.keys(fbZ)) delete fbZ[k];
    ergebnis.kollision = null; ergebnis.treffer = 0;
    // R28: Warteschlange leer, Felder auf Grundwerte (Wellen an kommt aus angreifer.zuruecksetzen)
    for (const q of schlange) { q.art = ''; q.typ = 'boot'; q.anzahl = 0; q.abstand = 0; q.peilung = 0; q.hoehe = 0; q.an = true; q.anGesetzt = false; q.m = NaN; }
    inSchlange = 0; befehlZaehler.angenommen = 0; befehlZaehler.abgewiesen = 0;
  }

  /** Gleichlauf: Schiffslage, Angreifer, Türme, Zähler. */
  function pruefsumme() {
    const z = schiff.z;
    let s = z.pos.x * 1.1 + z.pos.y * 1.3 + z.pos.z * 1.7 + z.hp + zaehler.schuesse * 7 + zaehler.abschuesse * 17;
    for (const g of angreifer.ziele) s += g.pos.x * 0.7 + g.pos.y * 0.9 + g.pos.z * 1.1 + g.hp;
    for (const t of flak.tuerme) s += t.gier * 3.1 + t.nick * 3.7;
    // R28: Konsolen-Zustand — WARUM so: ohne Befehle sind alle drei Glieder 0 (bitgleich zu den alten Summen)
    const A = angreifer;
    s += (A.welle.an ? 0 : 19) + A.statistik.gespawnt * 23 + inSchlange * 29;
    // R36: beide Glieder sind 0 im Grundzustand (keine Salve, Blase aus, Standard-Radius) → bitgleich zu R35
    const r = raketen.pruefsumme();
    if (r !== 0) s += r;
    // R37: Gatling-Munition — nur NORMAL oder laufender Wechsel zählt (bei FLAK Glied 0 → bitgleich zu R36)
    if (flak.gatlingWahl !== 'flak') s += 31;
    for (const t of flak.tuerme) if (t.gMunition !== 'flak' || t.gWechselRest > 0) s += (t.gMunition === 'normal' ? 0.37 : 0) + t.gWechselRest * 0.013;
    return s;
  }

  return {
    welt, schiff, flak, ki, angreifer, zentrale, daten, lafetten, zaehler, abschuesse, schritt, zuruecksetzen, pruefsumme, START,
    raketen, nahabwehr: null, zieleAlle,
    schrot: { tuerme: schrotTuerme, standard: schrotStandard }, // R41
    befehl, befehlZaehler, get befehleWartend() { return inSchlange; },
    typ: name, istForm, stumm, schussfeld, abstaende, hoehenfeld, ueberzaehlig,
    get zieleLokal() { return zieleLokal; },
  };
}
