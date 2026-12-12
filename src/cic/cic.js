// ZWECK: Gefechtszentrale als Vollbild-Ansicht (R23, Nutzer: „ein CIC … mit mehreren Posten: Navigator, Waffen und
//        Sensortechnik, Crew/Mechanik-Station und Captain, dazu soll zentral ein Lageplan sein“). Gefühl: gepanzerter
//        Gefechtsstand im Rumpf, gedämpftes Licht (Alarmstufe färbt den Raum), Röhrenschirme grün/bernstein,
//        Kippschalter-Pulte mit Nietenplatten. EIGENE Begriffe und Gestaltung (E-005).
//        Aufbau: Mitte = Lageschirm (lageschirm.js) + Kapitäns-Pult darüber + Bordbuch darunter; links Navigator und
//        Crew/Mechanik; rechts Waffen & Sensorik.
//        R24: kein Vollbild mehr — in der begehbaren Brücke (src/bruecke/bruecke.js) erscheint nur die Tafel des
//        übernommenen Postens (zeigePosten). Der Navigator setzt keinen Kurs mehr (das macht der Kapitän am Lagetisch).
//        R31 (Nutzer: „der Waffentechniker kann immer noch keine Geschütze auswählen und Ziele auf seinem Radar anklicken“):
//        Turm-Kacheln anklicken = auswählen (Gruppenknöpfe OBEN/UNTEN/HAUPTBATT.), dann Kontakt anklicken (Liste, Radar
//        in der Tafel oder Lage-Schirm am Pult) = ausgewählte Türme auf dieses Ziel (waffen.zuweisung); „AUTOMATIK“ gibt sie frei.
// LIEFERT: erstelleCic({ gefecht, zentrale, flakBefehl, sende, name? }) → { get aktiv, get posten, zeigePosten(id|null),
//          aktualisiere(dt), lageschirm, wurzel, waehleKontakt(id) (R31: Klick vom Lage-Schirm der Brücke) }
//          sende(befehl) → { ok, grund? } | undefined — JEDE Eingabe geht nur hierüber (Befehle aus stationsbefehle.js);
//          die Projektleitung leitet sie an zentrale.befehl (und überträgt zustand.waffen in flakBefehl).
// TASTEN: verteilt seit R24 die Brücke (Einfang-Phase dort); die CIC hat keinen eigenen Tasten-Lauscher mehr.
// REGEL: liest Sim-Zustand nur. DOM-Texte nur bei Änderung (setze/klasse mit Merkwert), DOM-Takt 10 Hz, Lageschirm ≤ 30 Hz,
//        Aufbau einmal beim Erstellen (feste Zeilen-/Zellen-Vorräte, keine Neuaufbauten pro Bild).
import './cic.css';
import { erstelleLageschirm, MASSSTAEBE } from './lageschirm.js';
import { zuWelt, zuSchiff } from '../sim/ki/schiffsrahmen.js';
import { BEREICHE, FAHRTSTUFEN, ANWEISUNGEN, ANSAGE_MAX, ENERGIE_SUMME, STATIONEN } from '../netz/stationsbefehle.js';
import { ZENTRALE } from '../sim/zentrale.js';
import { geschuetzgruppen, gruppeVon } from '../bruecke/geschuetzgruppen.js';

const GRAD = Math.PI / 180;
const VOR = Object.freeze({ x: 0, y: 0, z: 1 }), LINKS = Object.freeze({ x: 1, y: 0, z: 0 });
const TAKT_DOM = 0.1, TAKT_SCHIRM = 1 / 30;
const KONTAKT_ZEILEN = 10;
const ALARM_TEXT = { gruen: ['GRÜN', 'Marschfahrt · Waffen gesichert'], gelb: ['GELB', 'Bereitschaft · ¾ besetzt'], rot: ['ROT', 'Gefechtsstationen'] };
const ARBEIT_TEXT = { frei: 'frei', unterwegs: 'unterwegs', repariert: 'repariert', bereit: 'bereit' };
const PHASE_TEXT = { leer: 'keine Route', fahrt: 'in Fahrt', ausrichten: 'richtet aus', halten: 'hält Position' };

// ---------- kleine DOM-Helfer (nur beim Aufbau Objekte anlegen) ----------
function el(tag, cls, text, eltern) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  eltern?.append(e);
  return e;
}
/** Text nur bei Änderung schreiben. WARUM: textContent setzt sonst jedes Mal Layout in Gang. */
const setze = (e, t) => { if (e._t !== t) { e.textContent = t; e._t = t; } };
const klasse = (e, k, an) => { an = !!an; const m = '_k_' + k; if (e[m] !== an) { e.classList.toggle(k, an); e[m] = an; } };
function knopf(text, beiKlick, eltern, cls = '') {
  const b = el('button', 'cic-knopf ' + cls, text, eltern);
  b.type = 'button';
  b.addEventListener('click', beiKlick);
  return b;
}
function pult(titel, kennung, eltern, cls = '') {
  const w = el('section', 'cic-pult ' + cls, null, eltern);
  const kopf = el('header', 'cic-platte', null, w);
  el('span', 'cic-lampe', null, kopf);
  el('span', 'cic-titel', titel, kopf);
  el('span', 'cic-kennung', kennung, kopf);
  el('span', 'cic-hoerer', null, kopf).title = 'Sprechverbindung';
  return { wurzel: w, inhalt: el('div', 'cic-inhalt', null, w), kopf };
}
const grad3 = (rad) => String(Math.round(((rad / GRAD) % 360 + 360) % 360) % 360).padStart(3, '0');
const vz = (x) => (x >= 0 ? '+' : '−') + Math.abs(x);
const uhrzeit = (takt) => { const s = Math.floor(takt / 60); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

export function erstelleCic({ gefecht, zentrale, flakBefehl, sende, name = 'BT-12 BOLLWERK' }) {
  const Zs = zentrale.zustand, Wk = zentrale.wirkung;
  let aktiv = false, zeit = 0, uhrDom = 0, uhrSchirm = 0;
  let gewaehlterTrupp = 1, meldungRest = 0;

  // ---------- Senden mit Rückmeldung ----------
  function schicke(b) {
    const r = sende(b);
    if (r && r.ok === false) { setze(el_.status, 'ABGEWIESEN · ' + STATIONEN[b.station] + ': ' + r.grund); klasse(el_.status, 'warn', true); meldungRest = 4; }
    return r;
  }
  /** R31: kurze Rückmeldung in der Statuszeile (warn = rot). */
  function meldeStatus(text, warn = false) { setze(el_.status, text); klasse(el_.status, 'warn', warn); meldungRest = 4; }

  // ---------- Grundgerüst ----------
  const wurzel = el('div', 'cic', null, document.body);
  wurzel.id = 'cic';
  const el_ = {};
  const kopfleiste = el('div', 'cic-kopfleiste', null, wurzel);
  el('span', 'cic-marke', 'GEFECHTSZENTRALE', kopfleiste);
  el('span', 'cic-schiff', name, kopfleiste);
  el_.status = el('span', 'cic-status', '', kopfleiste);
  el_.uhr = el('span', 'cic-uhr', '00:00', kopfleiste);
  el('span', 'cic-hinweis', 'E / Esc Posten verlassen · Alt halten = umsehen · Tab Außenansicht', kopfleiste);
  const links = el('div', 'cic-spalte cic-links', null, wurzel);
  const mitte = el('div', 'cic-mitte', null, wurzel);
  const rechts = el('div', 'cic-spalte cic-rechts', null, wurzel);

  // =====================================================================================
  // KAPITÄN (oben Mitte): Alarmschalter, Lagebild, Schnellbefehle
  // =====================================================================================
  const kap = pult('KAPITÄN', 'K-1', mitte, 'cic-kapitaen');
  const kapZeile = el('div', 'cic-zeile', null, kap.inhalt);
  const alarmFeld = el('div', 'cic-alarm', null, kapZeile);
  el_.alarm = {};
  for (const st of ['gruen', 'gelb', 'rot']) {
    const b = knopf('', () => schicke({ station: 'kapitaen', art: 'alarm', stufe: st }), alarmFeld, 'cic-alarmknopf ' + st);
    el('b', null, ALARM_TEXT[st][0], b); el('small', null, ALARM_TEXT[st][1], b);
    el_.alarm[st] = b;
  }
  const lage = el('div', 'cic-lagebild roehre bernstein', null, kapZeile);
  el_.lage = {};
  for (const [k, t] of [['welle', 'WELLE'], ['kontakte', 'KONTAKTE'], ['abschuesse', 'ABSCHÜSSE'], ['rumpf', 'RUMPF'], ['treffer', 'TREFFER']]) {
    const z = el('div', 'cic-wert', null, lage); el('span', null, t, z); el_.lage[k] = el('b', null, '–', z);
  }
  el_.nah = el('div', 'cic-nah', 'NAHBEREICH', lage);
  const mehrKnopf = knopf('BEFEHLE ▸', () => { const auf = !wurzel.classList.contains('befehle-auf'); klasse(wurzel, 'befehle-auf', auf); mehrKnopf.textContent = auf ? 'BEFEHLE ▾' : 'BEFEHLE ▸'; }, kap.inhalt, 'klein cic-mehrknopf');
  const schnell = el('div', 'cic-schnell', null, kap.inhalt);
  for (const code of Object.keys(ANWEISUNGEN)) {
    const kurz = { gefechtsstationen: 'GEFECHTSSTATIONEN', feuerHalt: 'FEUER HALT', feuerFrei: 'FEUER FREI', schadenskontrolle: 'SCHADENSKONTROLLE',
      energieWaffen: 'ENERGIE → WAFFEN', energieAntrieb: 'ENERGIE → ANTRIEB', energieAusgleich: 'ENERGIE AUSGLEICH', kursHalten: 'RUDER FREI', volleFahrt: 'VOLLE FAHRT' }[code] ?? code;
    knopf(kurz, () => schicke({ station: 'kapitaen', art: 'anweisung', code }), schnell, 'klein').title = ANWEISUNGEN[code];
  }
  // R25 (Nutzer: „an der Captain-Station beim Navigieren auch den Schub einstellen“) — auch per W/S am Tisch
  const kapFahrt = el('div', 'cic-reihe', null, kap.inhalt); el('label', null, 'SCHUB', kapFahrt);
  el_.kapFahrt = FAHRTSTUFEN.map((f) => knopf(f.name.toUpperCase(), () => schicke({ station: 'navigator', art: 'fahrt', stufe: f.stufe }), kapFahrt, 'klein'));
  knopf('STOPP', () => schicke({ station: 'navigator', art: 'stopp' }), kapFahrt, 'klein rot');

  // =====================================================================================
  // LAGESCHIRM (Mitte)
  // =====================================================================================
  const schirmRahmen = el('div', 'cic-schirmrahmen', null, mitte);
  const canvas = el('canvas', 'cic-lageschirm', null, schirmRahmen);
  el('div', 'cic-raster', null, schirmRahmen); // Zeilenraster der Röhre (CSS)
  const schirmLeiste = el('div', 'cic-schirmleiste', null, schirmRahmen);
  el_.massstab = MASSSTAEBE.map((m) => knopf((m / 1000).toFixed(1) + ' km', () => { schirm.massstab = m; zeichneJetzt(); }, schirmLeiste, 'klein'));
  const schirm = erstelleLageschirm({
    canvas, gefecht, zentrale,
    beiKlick: (k) => {
      if (k.art === 'kontakt') { waehleKontakt(k.zielId); }
      else if (k.art === 'kurs') {
        const N = Zs.navigator;
        schicke({ station: 'navigator', art: 'kurs', peilung: k.peilung, hoehe: N.kursAktiv ? N.hoehe : 0 });
      }
      zeichneJetzt();
    },
  });
  let auswahl = null;
  // R31: Turm-Auswahl des Waffen-Postens (Indizes in gefecht.flak.tuerme = Reihenfolge der Turm-KI)
  const turmWahl = new Set();
  /** Kontakt gewählt (Liste, Radar, Lage-Schirm). Sind Türme ausgewählt, bekommen sie dieses Ziel sofort zugewiesen. */
  function waehleKontakt(id) {
    auswahl = id; schirm.auswahl = id;
    if (id !== null && turmWahl.size) weiseZu(id);
    zeichneJetzt();
  }
  /** R32: tuerme = Liste der Turm-Indizes (Standard: die Auswahl) — auch vom Feuerleit-Schirm (feuerleitung.js) benutzt. */
  function weiseZu(zielId, tuerme = [...turmWahl]) {
    if (!tuerme.length) { meldeStatus('Erst eine Geschützgruppe wählen (Gruppenknopf oder Kachel)', true); return false; }
    const r = schicke({ station: 'waffen', art: 'zuweisung', tuerme, zielId });
    if (r && r.ok === false) return false;
    meldeStatus(zielId === null ? tuerme.length + ' Türme zurück auf AUTOMATIK' : tuerme.length + ' Türme → Ziel ' + String(zielId).padStart(2, '0'));
    zeichneJetzt(); return true;
  }
  function zeichneJetzt() { uhrSchirm = TAKT_SCHIRM; uhrDom = TAKT_DOM; }

  // Bordbuch (Kapitän): Ansage-Protokoll + Durchsage
  const buch = pult('BORDBUCH', 'K-2', mitte, 'cic-bordbuch');
  const buchListe = el('div', 'cic-buch roehre', null, buch.inhalt);
  el_.buch = Array.from({ length: 5 }, () => {
    const z = el('div', 'cic-buchzeile', null, buchListe);
    return { zeit: el('span', 'z', '', z), station: el('span', 's', '', z), text: el('span', 't', '', z) };
  });
  const durchsage = el('form', 'cic-durchsage', null, buch.inhalt);
  const feld = el('input', 'cic-feld', null, durchsage);
  feld.maxLength = ANSAGE_MAX; feld.placeholder = 'Durchsage an alle Posten …';
  knopf('DURCHSAGE', () => durchsage.requestSubmit(), durchsage, 'klein');
  durchsage.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = feld.value.trim();
    if (!t) return;
    const r = schicke({ station: 'kapitaen', art: 'ansage', text: t });
    if (!r || r.ok !== false) feld.value = '';
  });

  // =====================================================================================
  // NAVIGATOR (links oben)
  // =====================================================================================
  const nav = pult('NAVIGATOR', 'N-1', links, 'cic-navigator');
  const navRoehre = el('div', 'roehre gruen cic-tafel', null, nav.inhalt);
  el_.nav = {};
  // R24 (Nutzer: „der Navigator kann gestrichen werden, das macht der Captain an seinem Lagetisch per Wegpunkte — den
  // Navigator-Posten trotzdem beibehalten“): kein eigenes Kurssetzen mehr; der Navigator fährt die Kapitäns-Route ab
  // (Fahrtstufe = Höchstfahrt) oder nimmt das Ruder von Hand — dann fliegt man vom Pult aus mit den Flugtasten.
  for (const [k, t] of [['ruder', 'RUDER'], ['route', 'ROUTE'], ['naechster', 'NÄCHSTER WP'], ['rest', 'REST'], ['ist', 'BUG IST'], ['rolle', 'ROLLE'], ['fahrt', 'FAHRT'], ['tempo', 'TEMPO'], ['antrieb', 'ANTRIEB']]) {
    const z = el('div', 'cic-tafelzeile', null, navRoehre); el('span', null, t, z); el_.nav[k] = el('b', null, '–', z);
  }
  const navReihe = el('div', 'cic-reihe', null, nav.inhalt);
  el_.folgen = knopf('ROUTE FOLGEN', () => schicke({ station: 'navigator', art: 'route', folgen: true }), navReihe);
  el_.folgen.title = 'Die Wegpunkte des Kapitäns abfliegen (Fahrtstufe = Höchstfahrt)';
  el_.hand = knopf('RUDER VON HAND', () => schicke({ station: 'navigator', art: 'kursAus' }), navReihe, 'rot');
  el_.hand.title = 'Route anhalten — am Pult mit W/S, A/D, ↑/↓, Q/E selbst steuern';
  el_.navHinweis = el('div', 'cic-freigabe', '', nav.inhalt);
  const fahrtReihe = el('div', 'cic-reihe', null, nav.inhalt); el('label', null, 'FAHRT', fahrtReihe);
  el_.fahrt = FAHRTSTUFEN.map((f) => knopf(f.name.toUpperCase(), () => schicke({ station: 'navigator', art: 'fahrt', stufe: f.stufe }), fahrtReihe, 'klein'));
  knopf('STOPP', () => schicke({ station: 'navigator', art: 'stopp' }), fahrtReihe, 'klein rot');

  // =====================================================================================
  // CREW / MECHANIK (links unten)
  // =====================================================================================
  const tech = pult('CREW & MECHANIK', 'M-1', links, 'cic-technik');
  const schema = el('div', 'cic-schema', null, tech.inhalt);
  el_.bereich = {};
  for (const b of BEREICHE) {
    const c = el('div', 'cic-bereich ' + b.id, null, schema);
    c.addEventListener('click', () => schicke({ station: 'technik', art: 'trupp', nr: gewaehlterTrupp, bereich: b.id }));
    c.title = 'Gewählten Trupp hierher schicken';
    const fuell = el('div', 'fuell', null, c);
    el_.bereich[b.id] = { zelle: c, fuell, name: el('span', 'n', b.name.toUpperCase(), c), wert: el('b', 'w', '100 %', c), info: el('span', 'i', '', c), trupps: el('span', 'tr', '', c) };
  }
  const truppReihe = el('div', 'cic-trupps', null, tech.inhalt);
  el_.trupp = Zs.trupps.map((t) => {
    const b = knopf('', () => { gewaehlterTrupp = t.nr; uhrDom = TAKT_DOM; }, truppReihe, 'cic-trupp');
    return { knopf: b, name: el('b', null, 'TRUPP ' + t.nr, b), ort: el('span', null, '–', b), arbeit: el('small', null, '', b) };
  });
  knopf('ABZIEHEN', () => schicke({ station: 'technik', art: 'trupp', nr: gewaehlterTrupp, bereich: null }), truppReihe, 'klein');
  el_.rumpf = el('div', 'cic-rumpfzeile roehre bernstein', '', tech.inhalt);
  const energie = el('div', 'cic-energie', null, tech.inhalt);
  el_.energie = {};
  let ziehtEnergie = false;
  // WARUM auf window (Befund Prüfer R23, Soll 2): Loslassen außerhalb des Reglers ließ ziehtEnergie hängen — die Regler
  // folgten dann nie wieder dem Zustand (auch nicht nach AUSGLEICH/WAFFEN/ANTRIEB)
  for (const art of ['pointerup', 'pointercancel', 'blur']) addEventListener(art, () => { ziehtEnergie = false; });
  for (const [k, t] of [['antrieb', 'ANTRIEB'], ['waffen', 'WAFFEN'], ['reparatur', 'REPARATUR']]) {
    const z = el('div', 'cic-regler', null, energie);
    el('label', null, t, z);
    const r = el('input', null, null, z); r.type = 'range'; r.min = 0; r.max = ENERGIE_SUMME; r.step = 1;
    const w = el('b', null, '–', z);
    r.addEventListener('pointerdown', () => { ziehtEnergie = true; });
    r.addEventListener('pointerup', () => { ziehtEnergie = false; });
    r.addEventListener('input', () => schicke({ station: 'technik', art: 'energie', ...verteile(Zs.energie, k, +r.value) }));
    el_.energie[k] = { regler: r, wert: w };
  }
  const preset = el('div', 'cic-reihe', null, energie);
  for (const [t, p] of [['AUSGLEICH', ZENTRALE.energieStandard], ['WAFFEN', ZENTRALE.energieWaffen], ['ANTRIEB', ZENTRALE.energieAntrieb]]) {
    knopf(t, () => schicke({ station: 'technik', art: 'energie', ...p }), preset, 'klein');
  }

  // =====================================================================================
  // WAFFEN & SENSORIK (rechts)
  // =====================================================================================
  const waf = pult('WAFFEN & SENSORIK', 'W-1', rechts, 'cic-waffen');
  const liste = el('div', 'roehre gruen cic-kontakte', null, waf.inhalt);
  const kopfZ = el('div', 'cic-kontakt kopf', null, liste);
  for (const t of ['KEN', 'ART', 'ABST', 'PEIL', 'HÖHE', 'ZUST']) el('span', null, t, kopfZ);
  el_.kontakte = Array.from({ length: KONTAKT_ZEILEN }, () => {
    const z = el('div', 'cic-kontakt', null, liste);
    const zelle = ['ken', 'art', 'abst', 'peil', 'hoehe'].map((k) => el('span', k, '', z));
    const hp = el('span', 'hp', null, z), balken = el('i', null, null, hp);
    const zeile = { z, zelle, balken, id: null };
    z.addEventListener('click', () => { if (zeile.id !== null) waehleKontakt(zeile.id); });
    return zeile;
  });
  el_.sensor = el('div', 'cic-sensorzeile', '', liste);
  el_.wahl = el('div', 'cic-wahl roehre bernstein', 'KEINE AUSWAHL — Kontakt anklicken', waf.inhalt);
  const zielReihe = el('div', 'cic-reihe', null, waf.inhalt);
  knopf('ZIEL VORGEBEN', () => { if (auswahl !== null) schicke({ station: 'waffen', art: 'zielVorgabe', zielId: auswahl }); }, zielReihe);
  knopf('VORGABE AUFHEBEN', () => schicke({ station: 'waffen', art: 'zielVorgabe', zielId: null }), zielReihe);
  const feuerReihe = el('div', 'cic-reihe', null, waf.inhalt); el('label', null, 'FREIGABE', feuerReihe);
  el_.frei = knopf('FEUER FREI', () => schicke({ station: 'waffen', art: 'feuer', frei: true }), feuerReihe);
  el_.halt = knopf('FEUER HALT', () => schicke({ station: 'waffen', art: 'feuer', frei: false }), feuerReihe, 'rot');
  const modusReihe = el('div', 'cic-reihe', null, waf.inhalt); el('label', null, 'FLAK', modusReihe);
  el_.modus = {};
  for (const [m, t] of [['sperrfeuer', 'SPERRFEUER'], ['zielfeuer', 'ZIELFEUER']]) el_.modus[m] = knopf(t, () => schicke({ station: 'waffen', art: 'modus', modus: m }), modusReihe);
  const munReihe = el('div', 'cic-reihe', null, waf.inhalt); el('label', null, 'HAUPTBATT.', munReihe);
  el_.mun = {};
  for (const [m, t] of [['auto', 'AUTO'], ['flak', 'FLAK-GR.'], ['panzer', 'PANZER-GR.']]) el_.mun[m] = knopf(t, () => schicke({ station: 'waffen', art: 'munition', munition: m }), munReihe, 'klein');
  el_.freigabe = el('div', 'cic-freigabe', '', waf.inhalt);
  el('div', 'cic-zwischentitel', 'TÜRME', waf.inhalt);
  const turmFeld = el('div', 'cic-tuerme', null, waf.inhalt);
  const tuerme = gefecht.flak.tuerme;
  const ggruppen = geschuetzgruppen(tuerme); // R49: Kachel-Klick wählt immer die ganze Geschützgruppe
  el_.turm = tuerme.map((t, i) => {
    const schwer = (t.typ ?? t.lafette?.typ) === 'schwer';
    const c = el('div', 'cic-turm' + (schwer ? ' schwer' : ''), null, turmFeld);
    c.dataset.klick = '1'; // R31: auswählbar (auch mit dem Fadenkreuz der Brücke)
    { const gg = ggruppen[gruppeVon(ggruppen, i)]; if (gg) c.style.borderLeft = '6px solid ' + gg.farbe; } // R49c: Gruppenfarbe
    c.addEventListener('click', () => {
      const g = ggruppen[gruppeVon(ggruppen, i)], liste = g ? g.tuerme : [i], drin = liste.every((k) => turmWahl.has(k));
      for (const k of liste) { if (drin) turmWahl.delete(k); else turmWahl.add(k); }
      zeichneJetzt();
    });
    el('b', null, (schwer ? 'S' : 'T') + String(t.id).padStart(2, '0'), c);
    const s = el('span', null, '', c);
    c.title = (schwer ? 'Schwerer Turm' : 'Flak-Turm') + ' ' + t.id + (t.lafette?.oben === false ? ' · unten' : ' · oben');
    return { c, s, schuesse: 0, feuerRest: 0 };
  });
  // R31: Gruppen-Auswahl + Zuweisung
  const wahlReihe = el('div', 'cic-reihe', null, waf.inhalt); el('label', null, 'AUSWAHL', wahlReihe);
  const gruppe = (pruef) => { turmWahl.clear(); tuerme.forEach((t, i) => { if (pruef(t, i)) turmWahl.add(i); }); zeichneJetzt(); };
  // R49: Geschützgruppen statt OBEN/UNTEN
  for (const g of ggruppen) { const b = knopf(g.kurz, () => { const m = new Set(g.tuerme); gruppe((_, i) => m.has(i)); }, wahlReihe, 'klein'); if (b?.style) b.style.borderLeft = '6px solid ' + g.farbe; }
  knopf('ALLE', () => gruppe(() => true), wahlReihe, 'klein');
  knopf('KEINE', () => { turmWahl.clear(); zeichneJetzt(); }, wahlReihe, 'klein');
  const zuwReihe = el('div', 'cic-reihe', null, waf.inhalt); el('label', null, 'ZUWEISEN', zuwReihe);
  knopf('AUF AUSWAHL-ZIEL ▶', () => { if (auswahl === null) meldeStatus('Erst einen Kontakt anklicken', true); else weiseZu(auswahl); }, zuwReihe);
  knopf('AUTOMATIK', () => weiseZu(null), zuwReihe);
  el_.zuweisung = el('div', 'cic-wahl roehre gruen', '', waf.inhalt);
  const legende = el('div', 'cic-legende', null, waf.inhalt);
  for (const [k, t] of [['feuert', 'feuert'], ['gerichtet', 'gerichtet'], ['schwenkt', 'schwenkt'], ['aus', 'aus'], ['manuell', 'Hand'], ['gesichert', 'gesichert']]) {
    const s = el('span', 'cic-turm mini ' + k, null, legende); el('b', null, t, s);
  }

  // ---------- Hilfen ----------
  /** Energie neu verteilen: der gezogene Regler bekommt wert, die anderen beiden teilen sich den Rest im alten Verhältnis. */
  function verteile(e, k, wert) {
    const andere = ['antrieb', 'waffen', 'reparatur'].filter((x) => x !== k);
    const rest = ENERGIE_SUMME - wert, summe = e[andere[0]] + e[andere[1]];
    const a = summe > 0 ? Math.round(rest * e[andere[0]] / summe) : Math.round(rest / 2);
    return { [k]: wert, [andere[0]]: a, [andere[1]]: rest - a };
  }

  // Kontakt-Vorrat (fest, sortiert nach Abstand)
  const kontakte = gefecht.angreifer.ziele.map(() => ({ g: null, d: 0, dy: 0, peil: 0 }));
  const nachAbstand = (a, b) => a.d - b.d;
  const relTmp = { x: 0, y: 0, z: 0 }, relLok = { x: 0, y: 0, z: 0 }, bugTmp = { x: 0, y: 0, z: 0 };
  const bugIst = () => zuWelt(gefecht.schiff.z, VOR, bugTmp);

  // =====================================================================================
  // DOM-Aktualisierung (10 Hz)
  // =====================================================================================
  function aktualisiereDom(dt) {
    const z = gefecht.schiff.z, N = Zs.navigator, W = Zs.waffen, A = gefecht.angreifer;
    setze(el_.uhr, uhrzeit(Zs.takt));
    if (meldungRest > 0 && (meldungRest -= dt) <= 0) { setze(el_.status, ''); klasse(el_.status, 'warn', false); }
    // Raumlicht nach Alarmstufe
    for (const st of ['gruen', 'gelb', 'rot']) { klasse(wurzel, 'alarm-' + st, Zs.alarm === st); klasse(el_.alarm[st], 'an', Zs.alarm === st); }

    // ----- Kapitän: Lagebild -----
    const w = A.welle;
    setze(el_.lage.welle, w.pause > 0 ? (w.nr ? (w.nr + 1) + ' in ' + Math.ceil(w.pause) + ' s' : 'Anflug ' + Math.ceil(w.pause) + ' s') : String(w.nr));
    let n = 0;
    for (const g of A.ziele) if (g.aktiv) n++;
    setze(el_.lage.kontakte, String(n));
    setze(el_.lage.abschuesse, String(gefecht.zaehler.abschuesse));
    const hpMax = gefecht.welt.werte.hpMax, rumpf = Math.round(z.hp / hpMax * 100);
    setze(el_.lage.rumpf, z.zerstoert ? 'WRACK' : rumpf + ' %');
    klasse(el_.lage.rumpf, 'warn', rumpf < 35);
    setze(el_.lage.treffer, String(gefecht.zaehler.trefferAmSchiff));
    klasse(el_.nah, 'an', !!gefecht.ki.lage?.nahbereich);
    // Bordbuch
    const neu = zentrale.ansagen(5, bordbuchTmp);
    for (let i = 0; i < el_.buch.length; i++) {
      const a = neu[i], r = el_.buch[i];
      setze(r.zeit, a ? uhrzeit(a.takt) : ''); setze(r.station, a ? (STATIONEN[a.station] ?? a.station).toUpperCase() : ''); setze(r.text, a ? a.text : '');
      klasse(r.text, 'warn', !!a && /AUSGEFALLEN|ALARM ROT/.test(a.text));
    }

    // ----- Navigator -----
    const b = bugIst(), peilIst = Math.atan2(-b.x, b.z), hIst = Math.asin(Math.max(-1, Math.min(1, b.y)));
    const Rt = Zs.route, routeAn = !!Rt && Rt.folgt && Rt.anzahl > 0;
    setze(el_.nav.ruder, routeAn ? 'ROUTE · ' + (PHASE_TEXT[Rt.phase] ?? Rt.phase) : N.kursAktiv ? 'AUTOPILOT (Kurs)' : N.fahrtAktiv ? 'HAND · Fahrt vorgegeben' : 'HAND');
    klasse(el_.nav.ruder, 'an', routeAn || N.kursAktiv);
    if (Rt && Rt.anzahl > 0) {
      setze(el_.nav.route, Rt.anzahl + ' Wegpunkt' + (Rt.anzahl === 1 ? '' : 'e') + (Rt.folgt ? '' : ' · ANGEHALTEN'));
      const p = Rt.punkte[Math.min(Rt.ziel, Rt.anzahl - 1)];
      relTmp.x = p.x - z.pos.x; relTmp.y = p.y - z.pos.y; relTmp.z = p.z - z.pos.z;
      setze(el_.nav.naechster, Rt.ziel < Rt.anzahl ? 'WP' + (Rt.ziel + 1) + ' · ' + grad3(Math.atan2(-relTmp.x, relTmp.z)) + '° · ' +
        (Math.hypot(relTmp.x, relTmp.y, relTmp.z) / 1000).toFixed(2) + ' km · ' + vz(Math.round(relTmp.y)) + ' m' : 'Ziel erreicht');
      setze(el_.nav.rest, Number.isFinite(Rt.restWeg) ? (Rt.restWeg / 1000).toFixed(2) + ' km' + (Number.isFinite(Rt.restZeit) && Rt.restZeit > 0 ? ' · ' + Math.ceil(Rt.restZeit) + ' s' : '') + (Rt.drossel < 0.98 ? ' · GEDROSSELT ' + Math.round(Rt.drossel * 100) + ' %' : '') : '–');
    } else { setze(el_.nav.route, '— (Kapitän setzt Wegpunkte am Lagetisch)'); setze(el_.nav.naechster, '–'); setze(el_.nav.rest, '–'); }
    klasse(el_.folgen, 'an', routeAn); klasse(el_.hand, 'an', !routeAn && !N.kursAktiv);
    setze(el_.navHinweis, routeAn || N.kursAktiv ? 'Ruder beim Autopiloten · Fahrtstufe = Höchstfahrt' : 'RUDER VON HAND — am Pult fliegen: W/S Hebel, A/D gieren, ↑/↓ Nase, Q/E rollen');
    setze(el_.nav.ist, grad3(peilIst) + '°  ' + vz(Math.round(hIst / GRAD)) + '°');
    // Rolle: Backbord-Achse (+X) hebt sich bei Rolle nach rechts → seite.y > 0 = rechts gerollt
    const seite = zuWelt(z, LINKS, relTmp);
    setze(el_.nav.rolle, vz(Math.round(Math.asin(Math.max(-1, Math.min(1, seite.y))) / GRAD)) + '°' + (Math.abs(seite.y) > 0.02 ? (seite.y > 0 ? ' rechts' : ' links') : ''));
    const stufe = FAHRTSTUFEN[N.stufe + 1];
    setze(el_.nav.fahrt, (N.fahrtAktiv ? stufe.name.toUpperCase() : 'Hand') + ' · Hebel ' + Math.round(z.hebel * 100) + ' %' + (Wk.hebelMax < 1 ? ' (max ' + Math.round(Wk.hebelMax * 100) + ' %)' : ''));
    setze(el_.nav.tempo, Math.round(Math.hypot(z.vel.x, z.vel.y, z.vel.z)) + ' m/s');
    setze(el_.nav.antrieb, (Wk.nachbrennerFrei ? 'Nachbrenner frei' : 'Nachbrenner GESPERRT') + (Wk.drehFaktor < 0.99 ? ' · Ruder ' + Math.round(Wk.drehFaktor * 100) + ' %' : ''));
    klasse(el_.nav.antrieb, 'warn', !Wk.nachbrennerFrei);
    el_.fahrt.forEach((k, i) => klasse(k, 'an', N.fahrtAktiv && N.stufe === FAHRTSTUFEN[i].stufe));
    el_.kapFahrt.forEach((k, i) => klasse(k, 'an', N.fahrtAktiv && N.stufe === FAHRTSTUFEN[i].stufe));
    el_.massstab.forEach((k, i) => klasse(k, 'an', schirm.massstab === MASSSTAEBE[i]));

    // ----- Crew/Mechanik -----
    for (const ber of Zs.bereiche) {
      const e = el_.bereich[ber.id], p = Math.round(ber.zustand * 100);
      setze(e.wert, p + ' %');
      if (e._p !== p) { e.fuell.style.width = p + '%'; e._p = p; }
      klasse(e.zelle, 'beschaedigt', ber.stufe === 1); klasse(e.zelle, 'ausgefallen', ber.stufe === 2);
      let info = '';
      if (ber.id === 'antrieb') info = 'Fahrt max ' + Math.round(Wk.hebelMax * 100) + ' %';
      else if (ber.id === 'bug') info = 'Sensor ' + (Wk.sensorReichweite / 1000).toFixed(1) + ' km';
      else if (ber.id === 'heck') info = 'Ruder ' + Math.round(Wk.drehFaktor * 100) + ' %';
      else if (ber.id === 'mitte') info = ber.rumpfSchaden > 0 ? 'Leck ' + Math.round(ber.rumpfSchaden) + ' HP' : 'Reaktor';
      else { let aus = 0; for (let i = 0; i < Wk.turmGrund.length; i++) if (Wk.turmGrund[i] === 1 && ((tuerme[i].lafette?.oben === false) === (ber.id === 'waffenUnten'))) aus++; info = aus ? aus + ' Türme aus' : 'einsatzbereit'; }
      setze(e.info, info);
      let tr = '';
      for (const t of Zs.trupps) if (t.bereich === ber.id) tr += (tr ? ' ' : '') + 'T' + t.nr + (t.arbeit === 'unterwegs' ? '…' : '');
      setze(e.trupps, tr);
    }
    Zs.trupps.forEach((t, i) => {
      const e = el_.trupp[i];
      setze(e.ort, t.bereich ? BEREICHE.find((x) => x.id === t.bereich).name : 'in Bereitschaft');
      setze(e.arbeit, t.arbeit === 'unterwegs' ? 'unterwegs ' + Math.ceil(t.weg) + ' s' : ARBEIT_TEXT[t.arbeit]);
      klasse(e.knopf, 'an', gewaehlterTrupp === t.nr); klasse(e.knopf, 'arbeitet', t.arbeit === 'repariert');
    });
    let offen = 0; for (const ber of Zs.bereiche) offen += ber.rumpfSchaden;
    setze(el_.rumpf, 'RUMPF ' + (z.zerstoert ? 'WRACK' : rumpf + ' %') + ' · offen ' + Math.round(offen) + ' HP · Reparatur ' + (Wk.reparatur > 0 ? '+' + Wk.reparatur.toFixed(1) + ' HP/s' : '—'));
    for (const k of ['antrieb', 'waffen', 'reparatur']) {
      const e = el_.energie[k];
      setze(e.wert, Zs.energie[k] + ' %');
      // WARUM nicht beim Ziehen: sonst springt der Regler unter der Maus auf den (einen Schritt älteren) Zustand zurück
      if (!ziehtEnergie && +e.regler.value !== Zs.energie[k]) e.regler.value = Zs.energie[k];
    }

    // ----- Waffen & Sensorik -----
    const rs = Wk.sensorReichweite;
    let m = 0;
    for (const g of A.ziele) {
      if (!g.aktiv) continue;
      relTmp.x = g.pos.x - z.pos.x; relTmp.y = g.pos.y - z.pos.y; relTmp.z = g.pos.z - z.pos.z;
      const d = Math.hypot(relTmp.x, relTmp.y, relTmp.z);
      if (d > rs) continue;
      const l = zuSchiff(z, relTmp, relLok), k = kontakte[m++];
      // Peilung RELATIV zum Bug (Uhrzeigersinn = nach Steuerbord, −X), Höhe über/unter dem Schiff in Welt-Y
      k.g = g; k.d = d; k.dy = relTmp.y; k.peil = Math.atan2(-l.x, l.z);
    }
    for (let i = m; i < kontakte.length; i++) { kontakte[i].g = null; kontakte[i].d = Infinity; }
    kontakte.sort(nachAbstand);
    for (let i = 0; i < el_.kontakte.length; i++) {
      const r = el_.kontakte[i], k = kontakte[i], g = k?.g;
      r.id = g ? g.id : null;
      klasse(r.z, 'leer', !g);
      if (!g) { for (const c of r.zelle) setze(c, ''); if (r._hp !== -1) { r.balken.style.width = '0'; r._hp = -1; } continue; }
      const panzer = g.art === 'panzer' || (g.panzer ?? 0) >= 0.5;
      setze(r.zelle[0], String(g.id).padStart(2, '0'));
      setze(r.zelle[1], panzer ? 'PANZ' : 'BOOT');
      setze(r.zelle[2], String(Math.round(k.d / 10) * 10));
      setze(r.zelle[3], grad3(k.peil));
      setze(r.zelle[4], vz(Math.round(k.dy / 10) * 10));
      const hp = Math.round(Math.max(0, g.hp) / (g.hpMax || 1) * 100);
      if (r._hp !== hp) { r.balken.style.width = hp + '%'; r._hp = hp; }
      klasse(r.z, 'panzer', panzer); klasse(r.z, 'wahl', g.id === auswahl); klasse(r.z, 'vorgabe', g.id === W.zielVorgabe);
      klasse(r.z, 'nah', k.d < 600);
    }
    setze(el_.sensor, m + ' Kontakte in ' + (rs / 1000).toFixed(1) + ' km' + (m > el_.kontakte.length ? ' (' + el_.kontakte.length + ' gezeigt)' : '') + (rs < ZENTRALE.sensor - 1 ? ' · BUGSENSOR BESCHÄDIGT' : ''));
    // Auswahl
    if (auswahl !== null && !A.ziele.some((g) => g.aktiv && g.id === auswahl)) { auswahl = null; schirm.auswahl = null; }
    schirm.auswahl = auswahl;
    if (auswahl === null) setze(el_.wahl, W.zielVorgabe !== null ? 'VORGABE ' + String(W.zielVorgabe).padStart(2, '0') + ' · keine Auswahl' : 'KEINE AUSWAHL — Kontakt anklicken');
    else {
      const k = kontakte.find((x) => x.g?.id === auswahl);
      setze(el_.wahl, 'AUSWAHL ' + String(auswahl).padStart(2, '0') + (k ? ' · ' + (k.g.art === 'panzer' ? 'Panzerboot' : 'Kanonenboot') + ' · ' + Math.round(k.d) + ' m · Peilung ' + grad3(k.peil) : '') +
        (W.zielVorgabe === auswahl ? ' · VORGEGEBEN' : ''));
    }
    klasse(el_.frei, 'an', W.frei); klasse(el_.halt, 'an', !W.frei);
    for (const k of Object.keys(el_.modus)) klasse(el_.modus[k], 'an', W.modus === k);
    for (const k of Object.keys(el_.mun)) klasse(el_.mun[k], 'an', W.munition === k);
    setze(el_.freigabe, Wk.feuerFrei ? 'WAFFEN FREI · ' + (W.modus === 'sperrfeuer' ? 'Sperrfeuer' : 'Zielfeuer') : !W.frei ? 'FEUER HALT (Waffen-Posten)' : 'GESICHERT — Alarm ' + ALARM_TEXT[Zs.alarm][0]);
    klasse(el_.freigabe, 'warn', !Wk.feuerFrei);
    // Türme
    const manuell = flakBefehl?.manuell ?? zentrale.zustand.waffen.hand?.turm ?? -1; // R34: Handsteuerung der Geschützkamera
    for (let i = 0; i < tuerme.length; i++) {
      const t = tuerme[i], e = el_.turm[i];
      if (t.schuesse !== e.schuesse) { e.schuesse = t.schuesse; e.feuerRest = 0.3; } else e.feuerRest -= dt;
      const grund = Wk.turmGrund[i] ?? 0;
      const zst = i === manuell ? 'manuell' : grund ? 'aus' : !Wk.feuerFrei ? 'gesichert' : e.feuerRest > 0 ? 'feuert' : t.ausgerichtet && t.imBereich ? 'gerichtet' : 'schwenkt';
      if (e._z !== zst) { if (e._z) e.c.classList.remove(e._z); e.c.classList.add(zst); e._z = zst; }
      const mun = t.munition ? (t.munition === 'panzer' ? 'PZ' : 'FL') : '';
      const zw = W.zuweisung ? W.zuweisung[i] : -1; // R31
      klasse(e.c, 'gewaehlt', turmWahl.has(i)); klasse(e.c, 'zugewiesen', zw >= 0);
      setze(e.s, grund === 1 ? 'SCHADEN' : grund === 2 ? 'O.BES.' : zst === 'manuell' ? 'HAND' : zw >= 0 ? '→' + String(zw).padStart(2, '0') : mun);
    }
    // R31: Zeile zur Auswahl
    setze(el_.zuweisung, turmWahl.size ? turmWahl.size + ' TÜRME (GRUPPE) GEWÄHLT — jetzt Kontakt anklicken (Liste / Radar) = zuweisen'
      : (W.zugewiesen ? W.zugewiesen + ' Türme zugewiesen · ' : '') + 'Geschützgruppe wählen (Knopf oder Kachel)');
  }
  const bordbuchTmp = [];

  // ---------- Posten zeigen (R24: begehbare Brücke) ----------
  // Die Tafeln erscheinen nur noch einzeln, wenn man in der Brücke einen Posten übernommen hat (src/bruecke/bruecke.js);
  // die Tasten verteilt die Brücke (früher fing die CIC hier alle Tasten selbst ab).
  let posten = null, live = false;
  function zeigePosten(id) {
    posten = id ?? null;
    aktiv = posten !== null;
    klasse(wurzel, 'an', aktiv); klasse(wurzel, 'posten', aktiv);
    for (const p of ['navigator', 'waffen', 'technik', 'kapitaen']) klasse(wurzel, 'p-' + p, posten === p);
    if (aktiv) zeichneJetzt();
    // WARUM blur: sonst bleibt ein Knopf fokussiert und die Leertaste „klickt“ ihn später
    else if (wurzel.contains(document.activeElement)) document.activeElement.blur();
    return aktiv;
  }

  function aktualisiere(dt) {
    zeit += dt;
    schirm.spurTakt(dt);
    // R27: in der Brücke zeigen ALLE Pult-Schirme ihre Tafel (setzeLive) — dann laufen die DOM-Werte auch ohne Posten
    if (!aktiv && !live) return;
    // WARUM nur am Waffen-Posten: nur dort ist der 2D-Schirm in der Tafel sichtbar (Kapitän hat den Lagetisch)
    if (posten === 'waffen' && (uhrSchirm += dt) >= TAKT_SCHIRM) { uhrSchirm = 0; schirm.zeichne(zeit); }
    if ((uhrDom += dt) >= TAKT_DOM) { const d = uhrDom; uhrDom = 0; aktualisiereDom(d); }
  }

  return { get aktiv() { return aktiv; }, get posten() { return posten; }, zeigePosten, aktualisiere, waehleKontakt,
    turmWahl, weiseZu, // R32: gemeinsame Turm-Auswahl + Zuweisung für den Feuerleit-Schirm am Waffen-Pult
    setzeLive(an) { live = !!an; if (live) zeichneJetzt(); },
    /** R27: gewählter Reparaturtrupp (Klick auf die Schadenstafel schickt ihn) */
    get truppWahl() { return gewaehlterTrupp; }, lageschirm: schirm, wurzel,
    // R26: die Tafeln je Posten — src/bruecke/tafeln.js hängt sie auf die Pult-Schirme der Brücke um
    pulte: { navigator: [nav.wurzel], waffen: [waf.wurzel], technik: [tech.wurzel], kapitaen: [kap.wurzel, buch.wurzel] } };
}
