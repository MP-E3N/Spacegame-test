// ZWECK: Fadenkreuz als Mauszeiger in der Brücke (R27, Nutzer: „beim freien Schauen sehe ich meinen Browser-Cursor —
//        bitte so, dass ich nur mein Fadenkreuz sehe und auch verwenden kann. Das wäre wichtig.“).
//        Der Zeiger bleibt auch am Posten gefangen (Pointer Lock). Am Posten wandert das Fadenkreuz mit der Maus über
//        das Bild; alle Klicks werden an der Fadenkreuz-Stelle nachgestellt: DOM-Knöpfe/Schieber/Felder der Tafeln,
//        Schilder am Tisch, und die Leinwand (Lagetisch, Pult-Schirme, Sprung zu Stationen — über beiLeinwand()).
//        R33 (Nutzer: „die Navigation über den Kapitänsposten geht nicht ganz — zu Beginn hat es recht gut funktioniert“):
//        Seit R27 lief jeder Klick/jedes Ziehen am Tisch über nachgestellte Ereignisse unter Zeigerfang; jede Runde (R28,
//        R29, R31, R32) flickte ein anderes Fang-Symptom. Am Kapitänstisch gilt darum FREI (frei() = true): KEIN Fang, der
//        echte Mauszeiger ist unsichtbar und das Fadenkreuz folgt ihm — Klicks/Ziehen gehen nativ an Tisch, Schilder und
//        Tafeln wie in R24–R26 (dort lief die Route gut). An den anderen Posten bleibt alles wie bisher.
// LIEFERT: erstelleZeiger({ leinwand, istAktiv, imPosten, umsehen, beiLeinwand, frei? }) →
//          { get x, get y, get gefangen, mitte(), aktualisiere(), fange(e?) }
//   beiLeinwand(art 'bewegung'|'druck'|'los', x, y, taste, { strg, umschalt }) → true = selbst behandelt (sonst geht das
//   nachgestellte Ereignis an die Leinwand, d. h. an den Lagetisch).
// REGEL: Nur echte (isTrusted) Ereignisse werden abgefangen; nachgestellte laufen ungehindert durch. Ohne Zeigerfang
//        (z. B. nach Alt+Tab) gilt der normale Browser-Zeiger wie bisher. Keine neuen Objekte je Mausbewegung außer den
//        nachgestellten Ereignissen selbst.

const KLICKBAR = 'button, input, select, textarea, label, .cic-kontakt, .cic-turm, .cic-bereich, .holo-schild, [data-klick]';

export function erstelleZeiger({ leinwand, istAktiv, imPosten, umsehen, beiLeinwand, frei = () => false }) {
  const kreuz = document.createElement('div'); kreuz.id = 'br-zeiger';
  kreuz.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
  document.body.append(kreuz);
  let x = innerWidth / 2, y = innerHeight / 2, ueber = null, runter = null, runterLeinwand = false, schieber = null, taste = -1;
  let freiBekannt = false; // R33: Fadenkreuz im FREI-Modus erst zeigen, wenn die echte Mausstelle bekannt ist
  const gefangen = () => document.pointerLockElement === leinwand;
  const fangAktiv = () => istAktiv() && gefangen() && imPosten();
  const freiAktiv = () => istAktiv() && !gefangen() && frei();

  function mitte() { x = innerWidth / 2; y = innerHeight / 2; }
  function fange(e) {
    if (gefangen()) return;
    if (e && Number.isFinite(e.clientX)) { x = e.clientX; y = e.clientY; }
    try { const r = leinwand.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* kein Fang möglich (verdecktes Fenster) */ }
  }

  const mods = (e) => ({ strg: !!e.ctrlKey, umschalt: !!e.shiftKey });
  function nachstellen(ziel, art, e, Klasse = MouseEvent) {
    const opt = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y,
      button: e.button ?? 0, buttons: e.buttons ?? 0, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: false, metaKey: e.metaKey,
      pointerId: e.pointerId ?? 1, pointerType: 'mouse', isPrimary: true };
    ziel.dispatchEvent(new Klasse(art, opt));
  }
  const P = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  /** Element unter dem Fadenkreuz (das Kreuz selbst ist pointer-events: none). */
  const unter = () => document.elementFromPoint(x, y);
  function setzeSchieber(el) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return;
    const min = el.min === '' ? 0 : +el.min, max = el.max === '' ? 100 : +el.max, step = +el.step || 1;
    const griff = 8; // px: halbe Griffbreite — am Rand sonst ein paar Prozent daneben (Prüfer R27, Kann 2)
    const t = Math.max(0, Math.min(1, (x - r.left - griff) / Math.max(1, r.width - 2 * griff)));
    const v = Math.min(max, min + Math.round(t * (max - min) / step) * step);
    if (+el.value !== v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  function markiere(el) {
    const k = el && el !== leinwand ? el.closest(KLICKBAR) : null;
    if (k === ueber) return;
    ueber?.classList.remove('zeiger-ueber');
    ueber = k; ueber?.classList.add('zeiger-ueber');
    kreuz.classList.toggle('klickbar', !!k);
  }

  function bewegung(e) {
    if (!e.isTrusted) return;
    // R33: FREI am Kapitänstisch — nur mitlaufen, das echte Ereignis geht unverändert weiter (Tisch, Schilder, Tafeln)
    if (freiAktiv()) { x = e.clientX; y = e.clientY; freiBekannt = true; markiere(e.target); return; }
    if (!fangAktiv()) return;
    // R31-Befund (Nutzer: „er zeichnet nur einen Punkt, alle anderen bleiben auf einer Stelle stehen“): unter Zeigerfang
    // liefert der Browser weiter ECHTE pointermove an die Leinwand — mit eingefrorenem clientX/Y. Der Lagetisch bekam so
    // abwechselnd Fadenkreuz-Stelle und feste Stelle. Darum die echten hier schlucken; es zählen nur die nachgestellten.
    e.stopImmediatePropagation();
    if (!umsehen()) {
      x = Math.max(0, Math.min(innerWidth - 1, x + e.movementX));
      y = Math.max(0, Math.min(innerHeight - 1, y + e.movementY));
    }
    const el = unter();
    markiere(el);
    if (schieber) setzeSchieber(schieber);
    if (runterLeinwand) nachstellen(leinwand, 'pointermove', e, P); // Ziehen am Tisch: nie unterbrechen (Prüfer R27, Kann 1)
    else if (el === leinwand && !beiLeinwand('bewegung', x, y, taste, mods(e))) nachstellen(leinwand, 'pointermove', e, P);
  }

  // Einfang-Phase: echte Klicks am Posten nie an ihr Ziel (die Leinwand unter dem Fang), sondern an die Kreuz-Stelle
  function druck(e) {
    if (!e.isTrusted || !fangAktiv()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== 'pointerdown') return; // mousedown/click der Leinwand nur schlucken
    taste = e.button;
    const el = unter();
    // Befund Prüfer R27 (Muss 1): preventDefault schluckt auch den Fokuswechsel — sonst bliebe ein Textfeld fokussiert
    // und E/Alt/W landeten als Buchstaben darin
    const f = document.activeElement;
    if (f && f !== document.body && !(el && f.contains(el))) f.blur();
    runter = el; runterLeinwand = !el || el === leinwand;
    if (runterLeinwand) {
      if (beiLeinwand('druck', x, y, e.button, mods(e))) { runter = null; runterLeinwand = false; return; }
      nachstellen(leinwand, 'pointerdown', e, P);
      return;
    }
    nachstellen(el, 'pointerdown', e, P); nachstellen(el, 'mousedown', e);
    if (el instanceof HTMLInputElement && el.type === 'range') { schieber = el; setzeSchieber(el); }
    else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.focus();
  }
  function los(e) {
    if (!e.isTrusted || !fangAktiv()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== 'pointerup') return;
    taste = -1;
    if (schieber) { schieber.dispatchEvent(new Event('change', { bubbles: true })); nachstellen(schieber, 'pointerup', e, P); schieber = null; runter = null; return; }
    if (runterLeinwand) {
      runterLeinwand = false;
      if (!beiLeinwand('los', x, y, e.button, mods(e))) {
        nachstellen(leinwand, 'pointerup', e, P);
        if (e.button === 2) nachstellen(leinwand, 'contextmenu', e);
      }
      return;
    }
    const el = unter(), vorher = runter; runter = null;
    if (!el) return;
    nachstellen(el, 'pointerup', e, P); nachstellen(el, 'mouseup', e);
    if (e.button === 0 && vorher && (vorher === el || vorher.contains(el) || el.contains(vorher))) nachstellen(vorher, 'click', e);
  }
  function schlucke(e) { if (e.isTrusted && fangAktiv()) { e.preventDefault(); e.stopImmediatePropagation(); } }

  addEventListener('pointermove', bewegung, true);
  addEventListener('pointerdown', druck, true); addEventListener('mousedown', druck, true);
  addEventListener('pointerup', los, true); addEventListener('mouseup', los, true);
  for (const art of ['click', 'dblclick', 'auxclick', 'contextmenu']) addEventListener(art, schlucke, true);
  addEventListener('resize', () => { x = Math.min(x, innerWidth - 1); y = Math.min(y, innerHeight - 1); });

  let altX = -1, altY = -1, altSicht = '';
  /** Je Bild: Kreuz an die Zeiger-Stelle (im Laufen Bildmitte) und nur zeigen, solange der Zeiger gefangen ist. */
  function aktualisiere() {
    const istFrei = freiAktiv();
    if (!istFrei) freiBekannt = false;
    const sicht = istAktiv() && gefangen() ? (imPosten() ? 'posten' : 'laufen') : istFrei && freiBekannt ? 'posten frei' : '';
    document.body.classList.toggle('zeiger-frei', istFrei);
    if (sicht !== altSicht) {
      altSicht = sicht; kreuz.className = sicht ? 'an ' + sicht : '';
      if (!sicht) { markiere(null); schieber = null; runterLeinwand = false; }
    }
    if (!sicht) return;
    // R33: über einem Kontakt auf dem Tisch setzt der Lagetisch cursor:pointer — im FREI-Modus zeigt das Kreuz es an
    if (istFrei) kreuz.classList.toggle('klickbar', !!ueber || leinwand.style.cursor === 'pointer');
    // R33b: beim Umsehen im FREI-Modus steht das Kreuz in der Bildmitte (wie mit Fang, R31) — x/y laufen für den Bildrand weiter
    const mitteZeigen = sicht === 'laufen' || (istFrei && umsehen());
    const px = mitteZeigen ? innerWidth / 2 : x, py = mitteZeigen ? innerHeight / 2 : y;
    if (px !== altX || py !== altY) { kreuz.style.transform = 'translate(' + px + 'px,' + py + 'px)'; altX = px; altY = py; }
  }

  return {
    get x() { return x; }, get y() { return y; }, get gefangen() { return gefangen(); }, get frei() { return freiAktiv(); }, mitte, fange, aktualisiere,
    setze(nx, ny) { x = nx; y = ny; },
    /** Zeiger-Ziel-Anzeige (z. B. „Sprung möglich“): Klasse am Kreuz. */
    zeigeZiel(an) { kreuz.classList.toggle('ziel', !!an); },
  };
}
