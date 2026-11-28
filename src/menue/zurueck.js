// ZWECK: Rückweg ins Startmenü für jede Unterseite (Runde 14): Knopf unten rechts + Taste Esc.
// LIEFERT: nichts (Seitenskript, per <script type="module" src="/src/menue/zurueck.js"> eingebunden).
// REGEL: Esc nur, wenn nicht gerade in einem Eingabefeld getippt wird.
const knopf = document.createElement('a');
knopf.id = 'zum-menue'; knopf.href = '/'; knopf.innerHTML = '<b>Esc</b>Menü';
(document.getElementById('hud') ?? document.body).appendChild(knopf);
addEventListener('keydown', (e) => {
  // WARUM defaultPrevented: eine Seite darf Esc vorher selbst nutzen (Werft R15: erst Auswahl aufheben)
  if (e.key !== 'Escape' || e.defaultPrevented || e.repeat) return;
  // R26 (Nutzer: „im CIC gehe ich nach einer gewissen Zeit zurück ins Hauptmenü“): in der Brücke nie per Esc ins Menü —
  // Esc heißt dort „aufstehen / Zeiger frei“; auch kurz nach dem Lösen des Zeigerfangs (Esc beendet ihn, der Browser
  // kann denselben Tastendruck trotzdem melden)
  if (document.body.classList.contains('in-bruecke') || document.pointerLockElement || performance.now() - (window.__zeigerFrei ?? -1e9) < 600) return;
  const ziel = e.target;
  if (ziel instanceof HTMLInputElement || ziel instanceof HTMLTextAreaElement || ziel instanceof HTMLSelectElement) { ziel.blur(); return; }
  location.href = '/';
});
