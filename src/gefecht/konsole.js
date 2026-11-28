// ZWECK: Entwickler-Konsole im Gefechtstest (R28, Nutzer: „im Gefechtstest möchte ich eine Konsole im HUD haben, damit ich
//        ganz gezielt Gegner spawnen kann“). Textzeile + Protokoll; Befehle gehen als Sim-Befehle an gefecht.befehl
//        (Schnittstelle I, KI-Beauftragter) und wirken an der nächsten Schrittgrenze.
// LIEFERT: erstelleKonsole({ gefecht, neustart?, meldung? }) → { umschalten(an?), get offen, ausfuehren(text) → text }
// BEDIENUNG: Taste ^ (bzw. ` ) oder Knopf „Konsole“ öffnet/schließt · Enter führt aus · ↑/↓ Verlauf · Esc schließt.
//   spawn [boot|panzer] [anzahl] [abstand m] [peilung °] [höhe m]   — peilung Welt (000 = Nord/+Z, Uhrzeigersinn);
//         mit Endung r relativ zum Bug (z. B. 90r = Steuerbord querab, 0r = genau voraus, 180r = achtern)
//   wellen an|aus · leeren · neu · hilfe
// REGEL: liest nur; Tasten in der Zeile erreichen Flug/Flak/Menü nicht (stopPropagation am Feld).
import { zuWelt } from '../sim/ki/schiffsrahmen.js';

const HILFE = [
  'spawn [boot|panzer] [anzahl 1–8] [abstand m] [peilung °|°r] [höhe m]',
  '   z. B.  spawn boot 3 1500 90r   ·   spawn panzer 1 2500 0r 300   ·   spawn boot 2 1200 270',
  '   peilung: Welt 000 = Nord, im Uhrzeigersinn · mit „r“ relativ zum Bug (0r voraus, 90r Steuerbord, 180r achtern, 270r Backbord)',
  'wellen an|aus  — automatische Wellen  ·  leeren — alle Gegner weg  ·  neu — Gefecht neu starten  ·  hilfe',
];
const VOR = Object.freeze({ x: 0, y: 0, z: 1 });

export function erstelleKonsole({ gefecht, neustart = null, meldung = () => {} }) {
  const wurzel = document.createElement('div'); wurzel.id = 'konsole';
  wurzel.innerHTML = '<div class="k-log"></div><div class="k-zeile"><span>&gt;</span><input type="text" spellcheck="false" autocomplete="off" placeholder="spawn boot 3 1500 90r   (hilfe)"></div>';
  document.body.append(wurzel);
  const log = wurzel.querySelector('.k-log'), feld = wurzel.querySelector('input');
  const knopf = document.createElement('button'); knopf.id = 'konsole-knopf'; knopf.type = 'button'; knopf.textContent = 'Konsole (^)';
  knopf.title = 'Entwickler-Konsole: Gegner gezielt erscheinen lassen';
  document.body.append(knopf);
  let offen = false; const verlauf = []; let vi = 0;

  function schreibe(text, art = '') {
    const z = document.createElement('div'); z.className = 'k-z ' + art; z.textContent = text; log.append(z);
    while (log.childElementCount > 60) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function umschalten(an = !offen) {
    offen = !!an; wurzel.classList.toggle('an', offen); knopf.classList.toggle('an', offen);
    // Fokus sofort (sonst gehen die ersten Tasten noch ans Spiel) und nach dem Klick noch einmal
    if (offen) { dispatchEvent(new Event('blur')); feld.focus(); setTimeout(() => feld.focus(), 0); if (!log.childElementCount) HILFE.forEach((h) => schreibe(h, 'hilfe')); }
    else feld.blur();
  }
  knopf.addEventListener('click', () => umschalten());

  const kurs = () => { const b = zuWelt(gefecht.schiff.z, VOR, { x: 0, y: 0, z: 0 }); return Math.atan2(-b.x, b.z); };
  const zahl = (t, std) => { const v = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(v) ? v : std; };

  function sende(b) {
    if (typeof gefecht.befehl !== 'function') return 'Gefecht kennt noch keine Befehle (gefecht.befehl fehlt)';
    const r = gefecht.befehl(b);
    return r && r.ok === false ? 'abgewiesen: ' + (r.grund ?? '?') : r?.grund ? 'teilweise: ' + r.grund + (r.anzahl != null ? ' (' + r.anzahl + ' gesetzt)' : '') : null;
  }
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
      const f = sende({ art: 'spawn', typ, anzahl, abstand, peilung: peil, hoehe });
      const grad = String(Math.round(((peil * 180 / Math.PI) % 360 + 360) % 360) % 360).padStart(3, '0');
      return f ?? (anzahl + ' × ' + (typ === 'panzer' ? 'Panzerboot' : 'Kanonenboot') + ' · ' + (abstand / 1000).toFixed(1) + ' km · Peilung ' + grad + '°' + (hoehe ? ' · ' + (hoehe > 0 ? '+' : '') + hoehe + ' m' : ''));
    }
    if (cmd === 'wellen' || cmd === 'w') {
      const an = a[0] !== 'aus' && a[0] !== 'off' && a[0] !== '0';
      return sende({ art: 'wellen', an }) ?? 'automatische Wellen ' + (an ? 'AN' : 'AUS');
    }
    if (cmd === 'leeren' || cmd === 'clear') return sende({ art: 'leeren' }) ?? 'alle Gegner entfernt';
    if (cmd === 'neu' || cmd === 'neustart') { if (neustart) { neustart(); return 'Gefecht neu gestartet'; } return 'Neustart nicht verfügbar'; }
    return 'unbekannt: „' + cmd + '“ — hilfe zeigt die Befehle';
  }

  feld.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Flug, Flak, Tab, Menü-Esc nicht auslösen
    if (e.key === 'Enter') {
      const text = feld.value; feld.value = '';
      if (!text.trim()) return;
      verlauf.push(text); vi = verlauf.length;
      schreibe('> ' + text, 'ein');
      const r = ausfuehren(text);
      if (r) { schreibe(r, /abgewiesen|unbekannt|fehlt/.test(r) ? 'fehler' : 'ok'); meldung('Konsole: ' + r); }
    } else if (e.key === 'ArrowUp') { if (vi > 0) feld.value = verlauf[--vi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { vi = Math.min(verlauf.length, vi + 1); feld.value = verlauf[vi] ?? ''; e.preventDefault(); }
    else if (e.key === 'Escape' || e.code === 'Backquote' || e.key === 'Dead' && e.code === 'Backquote') { e.preventDefault(); umschalten(false); }
  });
  feld.addEventListener('keyup', (e) => e.stopPropagation());
  // ^ öffnet (deutsche Tastatur: Taste links neben der 1 = Backquote, oft als „Dead“-Taste)
  addEventListener('keydown', (e) => {
    if (e.code !== 'Backquote' || e.target === feld) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault(); e.stopImmediatePropagation();
    umschalten();
  }, true);

  return { umschalten, ausfuehren, get offen() { return offen; } };
}
