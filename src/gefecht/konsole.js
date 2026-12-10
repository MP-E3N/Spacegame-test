// ZWECK: Entwickler-Konsole im Gefechtstest (R28, Nutzer: „im Gefechtstest möchte ich eine Konsole im HUD haben, damit ich
//        ganz gezielt Gegner spawnen kann“). R31 (Nutzer: „bitte die Konsole vereinfachen, mit Buttons, die man einfach
//        drücken kann, wie ein Cheat-Menü“): oben Knopf-Menü (Typ · Anzahl · Richtung · Abstand → „ERSCHEINEN LASSEN“,
//        Schnellwahl-Knöpfe, Wellen/Leeren/Neu), darunter Protokoll und die alte Befehlszeile unter „Erweitert“.
//        Befehle gehen als Sim-Befehle an gefecht.befehl (Schnittstelle I, KI-Beauftragter), wirksam an der nächsten Schrittgrenze.
// R41: Reihe SCHROT = Regler für den Radius der Schrot-Blase (braucht zentrale; ohne Schrot-Türme gesperrt).
// R46: Reihe BLASE AUFBAU (0,5–3 s, Zentrale) und FLAK-GRÖSSE (50–200 %, nur Optik, flakGrafik.groesse).
// LIEFERT: erstelleKonsole({ gefecht, zentrale?, flakGrafik?, neustart?, meldung?, zeigerFrei? }) → { umschalten(an?), get offen, ausfuehren(text) → text,
//          spawne({ typ, anzahl, abstand, richtung }) → text }
// BEDIENUNG: Taste ^ (bzw. ` ) oder Knopf „Konsole“ öffnet/schließt · Knöpfe anklicken · Esc schließt.
//   Befehlszeile (Erweitert): spawn [boot|panzer] [anzahl] [abstand m] [peilung °|°r] [höhe m] · wellen an|aus · leeren · neu · hilfe
//   peilung Welt (000 = Nord/+Z, Uhrzeigersinn); mit Endung r relativ zum Bug (0r voraus, 90r Steuerbord, 180r achtern)
// REGEL: liest nur; Tasten in der Zeile erreichen Flug/Flak/Menü nicht (stopPropagation am Feld). zeigerFrei() (Brücke) gibt
//        beim Öffnen den Zeigerfang frei, damit man die Knöpfe mit der Maus trifft.
import { zuWelt } from '../sim/ki/schiffsrahmen.js';
import { SCHROT_RADIUS, FLAK_BLASE } from '../sim/waffen/flak.js';
import { FLAK_GROESSE } from '../grafik/waffen/flakgrafik.js';

const HILFE = [
  'spawn [boot|panzer] [anzahl 1–8] [abstand m] [peilung °|°r] [höhe m]',
  '   z. B.  spawn boot 3 1500 90r   ·   spawn panzer 1 2500 0r 300   ·   spawn boot 2 1200 270',
  '   peilung: Welt 000 = Nord, im Uhrzeigersinn · mit „r“ relativ zum Bug (0r voraus, 90r Steuerbord, 180r achtern, 270r Backbord)',
  'wellen an|aus  — automatische Wellen  ·  leeren — alle Gegner weg  ·  neu — Gefecht neu starten  ·  hilfe',
];
const VOR = Object.freeze({ x: 0, y: 0, z: 1 });
// Richtungen relativ zum Bug (Grad, Uhrzeigersinn); 'rundum' = gleichmäßig verteilt
const RICHTUNGEN = [['voraus', 'Voraus', 0], ['stb', 'Steuerbord', 90], ['achtern', 'Achtern', 180], ['bb', 'Backbord', 270], ['rundum', 'Rundum', null]];
const ABSTAENDE = [['nah', 'Nah 0,8 km', 800], ['mittel', 'Mittel 1,5 km', 1500], ['fern', 'Fern 3 km', 3000]];
const ANZAHLEN = [1, 3, 5, 8];
const SCHNELL = [
  ['3 Boote voraus', { typ: 'boot', anzahl: 3, abstand: 1500, richtung: 'voraus' }],
  ['Panzerboot achtern', { typ: 'panzer', anzahl: 1, abstand: 1500, richtung: 'achtern' }],
  ['Zange (Bb + Stb)', [{ typ: 'boot', anzahl: 3, abstand: 1200, richtung: 'bb' }, { typ: 'boot', anzahl: 3, abstand: 1200, richtung: 'stb' }]],
  ['Umzingelt (8 rundum)', { typ: 'boot', anzahl: 8, abstand: 1200, richtung: 'rundum' }],
  ['Schwerer Angriff', [{ typ: 'panzer', anzahl: 2, abstand: 2500, richtung: 'voraus' }, { typ: 'boot', anzahl: 6, abstand: 1800, richtung: 'rundum' }]],
];

export function erstelleKonsole({ gefecht, zentrale = null, flakGrafik = null, neustart = null, meldung = () => {}, zeigerFrei = () => {} }) {
  const wurzel = document.createElement('div'); wurzel.id = 'konsole';
  const knopfZeile = (gruppe, liste) => liste.map(([wert, text]) => `<button type="button" data-gruppe="${gruppe}" data-wert="${wert}">${text}</button>`).join('');
  wurzel.innerHTML =
    '<div class="k-kopf">CHEAT-MENÜ · GEGNER <button type="button" class="k-zu" title="Schließen (Esc / ^)">✕</button></div>' +
    '<div class="k-menue">' +
      '<div class="k-reihe"><span>TYP</span>' + knopfZeile('typ', [['boot', 'Kanonenboot'], ['panzer', 'Panzerboot']]) + '</div>' +
      '<div class="k-reihe"><span>ANZAHL</span>' + knopfZeile('anzahl', ANZAHLEN.map((n) => [n, String(n)])) + '</div>' +
      '<div class="k-reihe"><span>RICHTUNG</span>' + knopfZeile('richtung', RICHTUNGEN.map(([id, t]) => [id, t])) + '</div>' +
      '<div class="k-reihe"><span>ABSTAND</span>' + knopfZeile('abstand', ABSTAENDE.map(([id, t]) => [id, t])) + '</div>' +
      '<div class="k-reihe"><span></span><button type="button" class="k-los" data-aktion="los">▶ ERSCHEINEN LASSEN</button></div>' +
      '<div class="k-reihe k-schnell"><span>SCHNELL</span>' + SCHNELL.map(([t], i) => `<button type="button" data-schnell="${i}">${t}</button>`).join('') + '</div>' +
      '<div class="k-reihe"><span>GEFECHT</span><button type="button" data-aktion="wellen">Wellen: AN</button>' +
        '<button type="button" data-aktion="leeren">Alle Gegner weg</button><button type="button" data-aktion="neu">Gefecht neu</button></div>' +
      // R41 (Nutzer: „Radius der Blase … per Regler im Cheat-Menü“): Abstand ab der Rumpfoberfläche
      `<div class="k-reihe k-schrot"><span>SCHROT</span><input type="range" min="${SCHROT_RADIUS.min}" max="${SCHROT_RADIUS.max}" step="10" title="Radius der Schrot-Blase ab Rumpf">` +
        '<b class="k-schrot-wert"></b></div>' +
      // R46 (Nutzer: „Korridore auf- und abbauen“): Zeit 0 → voll bzw. voll → weg je Korridor der Explosions-Blase
      `<div class="k-reihe k-aufbau"><span>BLASE AUFBAU</span><input type="range" min="${FLAK_BLASE.aufbau.min}" max="${FLAK_BLASE.aufbau.max}" step="${FLAK_BLASE.aufbau.schritt}" title="Auf- und Abbauzeit je Korridor der Explosions-Blase">` +
        '<b class="k-aufbau-wert"></b></div>' +
      // R46 (Nutzer: „Regler für die Größe der Flak-Explosionen … nur Optik“): alle Flak-Explosionen, Standard 100 %
      `<div class="k-reihe k-groesse"><span>FLAK-GRÖSSE</span><input type="range" min="${FLAK_GROESSE.min * 100}" max="${FLAK_GROESSE.max * 100}" step="${FLAK_GROESSE.schritt * 100}" value="${FLAK_GROESSE.standard * 100}" title="Größe aller Flak-Explosionen (nur Optik, kein Schaden)">` +
        '<b class="k-groesse-wert"></b></div>' +
    '</div>' +
    '<div class="k-log"></div>' +
    '<details class="k-erweitert"><summary>Erweitert: Befehlszeile</summary>' +
      '<div class="k-zeile"><span>&gt;</span><input type="text" spellcheck="false" autocomplete="off" placeholder="spawn boot 3 1500 90r   (hilfe)"></div></details>';
  document.body.append(wurzel);
  const log = wurzel.querySelector('.k-log'), feld = wurzel.querySelector('input');
  const knopf = document.createElement('button'); knopf.id = 'konsole-knopf'; knopf.type = 'button'; knopf.textContent = 'Cheat-Menü (^)';
  knopf.title = 'Gegner gezielt erscheinen lassen, Wellen, Neustart';
  document.body.append(knopf);
  let offen = false, wellenAn = true; const verlauf = []; let vi = 0;
  const wahl = { typ: 'boot', anzahl: '3', richtung: 'voraus', abstand: 'mittel' };

  function markiere() {
    for (const b of wurzel.querySelectorAll('[data-gruppe]')) b.classList.toggle('an', wahl[b.dataset.gruppe] === b.dataset.wert);
    const w = wurzel.querySelector('[data-aktion="wellen"]'); w.textContent = 'Wellen: ' + (wellenAn ? 'AN' : 'AUS'); w.classList.toggle('an', wellenAn);
  }
  markiere();

  function schreibe(text, art = '') {
    const z = document.createElement('div'); z.className = 'k-z ' + art; z.textContent = text; log.append(z);
    while (log.childElementCount > 60) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  const melde = (r) => { if (!r) return; schreibe(r, /abgewiesen|unbekannt|fehlt|voll/.test(r) ? 'fehler' : 'ok'); meldung(r); };
  function umschalten(an = !offen) {
    offen = !!an; wurzel.classList.toggle('an', offen); knopf.classList.toggle('an', offen);
    if (offen) { dispatchEvent(new Event('blur')); zeigerFrei(); if (!log.childElementCount) schreibe('Typ, Anzahl, Richtung und Abstand wählen → ERSCHEINEN LASSEN. Oder einen Schnell-Knopf.', 'hilfe'); }
    else feld.blur();
  }
  knopf.addEventListener('click', () => umschalten());
  wurzel.querySelector('.k-zu').addEventListener('click', () => umschalten(false));

  const kurs = () => { const b = zuWelt(gefecht.schiff.z, VOR, { x: 0, y: 0, z: 0 }); return Math.atan2(-b.x, b.z); };
  const zahl = (t, std) => { const v = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(v) ? v : std; };
  const grad3 = (rad) => String(Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360) % 360).padStart(3, '0');
  const typName = (typ) => (typ === 'panzer' ? 'Panzerboot' : 'Kanonenboot');

  function sende(b) {
    if (typeof gefecht.befehl !== 'function') return { fehler: 'Gefecht kennt noch keine Befehle (gefecht.befehl fehlt)' };
    const r = gefecht.befehl(b);
    if (r && r.ok === false) return { fehler: 'abgewiesen: ' + (r.grund ?? '?') };
    return { anzahl: r?.anzahl ?? b.anzahl, grund: r?.grund ?? null };
  }

  /** Knopf-Weg: { typ, anzahl, abstand m, richtung 'voraus'|'stb'|'achtern'|'bb'|'rundum' } → Meldungstext. */
  function spawne({ typ = 'boot', anzahl = 1, abstand = 1500, richtung = 'voraus' }) {
    const k = kurs();
    const r = RICHTUNGEN.find((x) => x[0] === richtung) ?? RICHTUNGEN[0];
    if (r[2] !== null) {
      const peil = k + r[2] * Math.PI / 180;
      const e = sende({ art: 'spawn', typ, anzahl, abstand, peilung: peil, hoehe: 0 });
      if (e.fehler) return e.fehler;
      return e.anzahl + ' × ' + typName(typ) + ' · ' + r[1] + ' · ' + (abstand / 1000).toFixed(1) + ' km' + (e.grund ? ' (' + e.grund + ')' : '');
    }
    // Rundum: je einer pro Richtung, gleichmäßig um das Schiff
    let gesetzt = 0, fehler = null;
    for (let i = 0; i < anzahl; i++) {
      const e = sende({ art: 'spawn', typ, anzahl: 1, abstand, peilung: k + (i / anzahl) * 2 * Math.PI, hoehe: 0 });
      if (e.fehler) { fehler = e.fehler; break; }
      gesetzt += e.anzahl;
    }
    if (!gesetzt) return fehler ?? 'nichts gesetzt';
    return gesetzt + ' × ' + typName(typ) + ' · rundum · ' + (abstand / 1000).toFixed(1) + ' km' + (fehler ? ' (Rest ' + fehler + ')' : '');
  }

  wurzel.querySelector('.k-menue').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.gruppe) { wahl[b.dataset.gruppe] = b.dataset.wert; markiere(); return; }
    if (b.dataset.schnell != null) {
      const [titel, auftrag] = SCHNELL[+b.dataset.schnell];
      schreibe('» ' + titel, 'ein');
      for (const a of [].concat(auftrag)) melde(spawne(a));
      return;
    }
    const a = b.dataset.aktion;
    if (a === 'los') {
      melde(spawne({ typ: wahl.typ, anzahl: +wahl.anzahl, richtung: wahl.richtung, abstand: ABSTAENDE.find((x) => x[0] === wahl.abstand)[2] }));
    } else if (a === 'wellen') {
      const r = sende({ art: 'wellen', an: !wellenAn });
      if (r.fehler) melde(r.fehler); else { wellenAn = !wellenAn; markiere(); melde('automatische Wellen ' + (wellenAn ? 'AN' : 'AUS')); }
    } else if (a === 'leeren') { const r = sende({ art: 'leeren' }); melde(r.fehler ?? 'alle Gegner entfernt'); }
    else if (a === 'neu') { if (neustart) { neustart(); wellenAn = true; markiere(); melde('Gefecht neu gestartet'); } }
  });

  // R41: Schrot-Blase (Regler) → Zentrale { station: 'waffen', art: 'schrotRadius', m }. WARUM gedrosselt (≤ alle 80 ms
  // beim Ziehen, wie die Reichweite R38): die Befehlsschlange der Zentrale hat einen festen Vorrat. Anzeige folgt der Sim.
  const schrotRegler = wurzel.querySelector('.k-schrot input'), schrotWert = wurzel.querySelector('.k-schrot-wert');
  let schrotZuletzt = 0, schrotZiehen = false;
  function schrotSenden(endgueltig) {
    if (!zentrale) return;
    const jetzt = performance.now();
    if (!endgueltig && jetzt - schrotZuletzt < 80) return;
    schrotZuletzt = jetzt;
    const r = zentrale.befehl({ station: 'waffen', art: 'schrotRadius', m: +schrotRegler.value });
    if (endgueltig) melde(r && r.ok === false ? 'Schrot-Blase abgewiesen: ' + (r.grund ?? '?') : 'Schrot-Blase ' + schrotRegler.value + ' m ab Rumpf');
  }
  schrotRegler.addEventListener('input', () => { schrotZiehen = true; schrotWert.textContent = schrotRegler.value + ' m'; schrotSenden(false); });
  schrotRegler.addEventListener('change', () => { schrotSenden(true); schrotZiehen = false; schrotRegler.blur(); });
  schrotRegler.addEventListener('keydown', (e) => e.stopPropagation());
  function schrotAnzeige() {
    const n = gefecht.schrot?.tuerme.length ?? 0, r = zentrale?.zustand.waffen.schrotRadius;
    schrotRegler.disabled = !n || !zentrale;
    if (!schrotZiehen && Number.isFinite(r)) { if (+schrotRegler.value !== r) schrotRegler.value = r; }
    const t = !n ? 'keine Schrot-Türme' : schrotRegler.value + ' m ab Rumpf';
    if (schrotWert.textContent !== t && !schrotZiehen) schrotWert.textContent = t;
  }
  schrotAnzeige();

  // R46: Auf-/Abbauzeit der Blase-Korridore → Zentrale { station: 'waffen', art: 'blase', aufbau } (gedrosselt wie SCHROT,
  // offener Wert wird beim Loslassen nachgesendet). Anzeige folgt der Sim (Neustart setzt 1,5 s).
  const aufbauRegler = wurzel.querySelector('.k-aufbau input'), aufbauWert = wurzel.querySelector('.k-aufbau-wert');
  let aufbauZuletzt = 0, aufbauZiehen = false;
  const sek = (v) => (+v).toFixed(1).replace('.', ',') + ' s';
  function aufbauSenden(endgueltig) {
    if (!zentrale) return;
    const jetzt = performance.now();
    if (!endgueltig && jetzt - aufbauZuletzt < 80) return;
    aufbauZuletzt = jetzt;
    const r = zentrale.befehl({ station: 'waffen', art: 'blase', aufbau: aufbauRegler.valueAsNumber });
    if (endgueltig) melde(r && r.ok === false ? 'Blase-Aufbau abgewiesen: ' + (r.grund ?? '?') : 'Blase: Korridore bauen in ' + sek(aufbauRegler.value) + ' auf und ab');
  }
  aufbauRegler.addEventListener('input', () => { aufbauZiehen = true; aufbauWert.textContent = sek(aufbauRegler.value); aufbauSenden(false); });
  aufbauRegler.addEventListener('change', () => { aufbauSenden(true); aufbauZiehen = false; aufbauRegler.blur(); });
  aufbauRegler.addEventListener('keydown', (e) => e.stopPropagation());
  function aufbauAnzeige() {
    const a = zentrale?.zustand.waffen.blase?.aufbau;
    aufbauRegler.disabled = !zentrale;
    if (aufbauZiehen) return;
    if (Number.isFinite(a) && Math.abs(aufbauRegler.valueAsNumber - a) > 1e-6) aufbauRegler.value = a;
    const t = sek(aufbauRegler.value);
    if (aufbauWert.textContent !== t) aufbauWert.textContent = t;
  }
  aufbauAnzeige();

  // R46: Flak-Größe (reine Optik) → direkt ans Grafik-Objekt, keine Zentrale. WARUM valueAsNumber: groesse muss eine Zahl
  // sein (Text → Standard, Lichtsetzer R46). Wirkt auf neue Explosionen.
  const groesseRegler = wurzel.querySelector('.k-groesse input'), groesseWert = wurzel.querySelector('.k-groesse-wert');
  function groesseSetzen(endgueltig) {
    const p = groesseRegler.valueAsNumber;
    if (flakGrafik) flakGrafik.groesse = p / 100;
    groesseWert.textContent = p + ' %';
    if (endgueltig) melde(flakGrafik ? 'Flak-Explosionen ' + p + ' % groß (nur Optik)' : 'Flak-Größe: keine Flak-Grafik');
  }
  groesseRegler.addEventListener('input', () => groesseSetzen(false));
  groesseRegler.addEventListener('change', () => { groesseSetzen(true); groesseRegler.blur(); });
  groesseRegler.addEventListener('keydown', (e) => e.stopPropagation());
  groesseRegler.disabled = !flakGrafik;
  groesseWert.textContent = groesseRegler.value + ' %';

  setInterval(() => { if (offen) { schrotAnzeige(); aufbauAnzeige(); } }, 250); // WARUM Uhr: Neustart setzt Radius/Aufbau in der Sim zurück

  /** Befehlszeile (Erweitert, wie R28). */
  function ausfuehren(text) {
    const t = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!t.length) return '';
    const [cmd, ...a] = t;
    if (cmd === 'hilfe' || cmd === 'help' || cmd === '?') { HILFE.forEach((h) => schreibe(h, 'hilfe')); return ''; }
    if (cmd === 'spawn' || cmd === 's') {
      let i = 0;
      const typ = a[i] === 'panzer' || a[i] === 'p' ? (i++, 'panzer') : a[i] === 'boot' || a[i] === 'b' ? (i++, 'boot') : 'boot';
      const anzahl = Math.max(1, Math.min(8, Math.round(zahl(a[i++], 1))));
      const gr = gefecht.angreifer?.spawnGrenzen ?? { abstandMin: 200 };
      const abstand = Math.max(gr.abstandMin ?? 200, Math.min(6000, zahl(a[i++], 1500)));
      const pt = a[i++] ?? '0r', rel = /r$/.test(pt);
      let peil = zahl(pt.replace(/r$/, ''), 0) * Math.PI / 180;
      if (rel) peil += kurs();
      const hoehe = zahl(a[i++], 0);
      const e = sende({ art: 'spawn', typ, anzahl, abstand, peilung: peil, hoehe });
      if (e.fehler) return e.fehler;
      return e.anzahl + ' × ' + typName(typ) + ' · ' + (abstand / 1000).toFixed(1) + ' km · Peilung ' + grad3(peil) + '°' + (hoehe ? ' · ' + (hoehe > 0 ? '+' : '') + hoehe + ' m' : '') + (e.grund ? ' (' + e.grund + ')' : '');
    }
    if (cmd === 'wellen' || cmd === 'w') {
      const an = a[0] !== 'aus' && a[0] !== 'off' && a[0] !== '0';
      const e = sende({ art: 'wellen', an });
      if (e.fehler) return e.fehler;
      wellenAn = an; markiere(); return 'automatische Wellen ' + (an ? 'AN' : 'AUS');
    }
    if (cmd === 'leeren' || cmd === 'clear') return sende({ art: 'leeren' }).fehler ?? 'alle Gegner entfernt';
    if (cmd === 'neu' || cmd === 'neustart') { if (neustart) { neustart(); wellenAn = true; markiere(); return 'Gefecht neu gestartet'; } return 'Neustart nicht verfügbar'; }
    return 'unbekannt: „' + cmd + '“ — hilfe zeigt die Befehle';
  }

  feld.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Flug, Flak, Tab, Menü-Esc nicht auslösen
    if (e.key === 'Enter') {
      const text = feld.value; feld.value = '';
      if (!text.trim()) return;
      verlauf.push(text); vi = verlauf.length;
      schreibe('> ' + text, 'ein');
      melde(ausfuehren(text));
    } else if (e.key === 'ArrowUp') { if (vi > 0) feld.value = verlauf[--vi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { vi = Math.min(verlauf.length, vi + 1); feld.value = verlauf[vi] ?? ''; e.preventDefault(); }
    else if (e.key === 'Escape' || e.code === 'Backquote') { e.preventDefault(); umschalten(false); }
  });
  feld.addEventListener('keyup', (e) => e.stopPropagation());
  // ^ öffnet/schließt (deutsche Tastatur: Taste links neben der 1 = Backquote, oft als „Dead“-Taste); Esc schließt
  addEventListener('keydown', (e) => {
    if (e.target === feld) return;
    if (e.code === 'Escape' && offen && !(e.target instanceof HTMLInputElement)) { umschalten(false); return; }
    if (e.code !== 'Backquote') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault(); e.stopImmediatePropagation();
    umschalten();
  }, true);

  return { umschalten, ausfuehren, spawne, get offen() { return offen; } };
}
