// ZWECK: Retro-Bildfilter für den Gefechtstest (R33b, Nutzer: „einen Filter hinzufügen — so ein digitales Bildrauschen, dass
//        es retromäßig aussieht, auch mit Button zum Aktivieren und Deaktivieren“). Eine Ebene über Bild + Brücke: feines
//        Pixelrauschen (springt ~24× je Sekunde), Zeilenraster, leichte Randabdunklung und selten ein kurzes Störband.
// LIEFERT: erstelleRauschen() → { setze(an), setzeStaerke(0..2), get an, get staerke, aktualisiere(dt) }
// REGEL: reine Anzeige (DOM/CSS) — kein Einfluss auf Sim oder Eingabe (pointer-events: none, elementFromPoint übergeht sie).
//        Leistung: das Rauschen wird EINMAL als Kachel gerechnet; je Bild ändert sich nur die Hintergrund-Lage (keine
//        Leinwand-Zeichnung je Bild, keine Mischmodi über dem WebGL-Bild). Math.random ist hier erlaubt (nicht src/sim).

const KACHEL = 128;          // px Rauschkachel (wird ×2 pixelig vergrößert → grobes „Digital“-Korn)
const TAKT = 1 / 24;         // s: Rauschen springt
const STOER = { abstand: [4, 11], dauer: 0.12 }; // s: zufälliger Abstand und Dauer eines Störbands

function rauschKachel() {
  const c = document.createElement('canvas'); c.width = c.height = KACHEL;
  const g = c.getContext('2d'), bild = g.createImageData(KACHEL, KACHEL), d = bild.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.random() * 255, hell = Math.random() < 0.5;
    d[i] = d[i + 1] = d[i + 2] = hell ? 200 + v * 0.2 : v * 0.15;
    d[i + 3] = Math.random() * 46; // Deckkraft je Korn (0..18 %)
  }
  g.putImageData(bild, 0, 0);
  return c.toDataURL();
}

export function erstelleRauschen() {
  const el = document.createElement('div'); el.id = 'rauschen';
  el.innerHTML = '<i class="korn"></i><i class="zeilen"></i><i class="band"></i>';
  document.body.append(el);
  const korn = el.querySelector('.korn'), band = el.querySelector('.band');
  korn.style.backgroundImage = 'url(' + rauschKachel() + ')';
  const zeilen = el.querySelector('.zeilen');
  let an = false, uhr = 0, stoerUhr = 6, stoerRest = 0, staerke = 1;

  function setze(neu) { an = !!neu; el.classList.toggle('an', an); }
  /** R33c (Nutzer: „gib mir einen Slider, mit dem ich die Intensität anpassen kann“): 0..2, 1 = bisheriger Eindruck. */
  function setzeStaerke(f) {
    staerke = Math.max(0, Math.min(2, +f || 0));
    zeilen.style.opacity = String(Math.min(1, staerke));
    band.style.opacity = String(Math.min(1, staerke));
    // über 100 %: Korn dichter (Kachel kleiner → mehr Körner je Fläche) statt nur deckender
    korn.style.backgroundSize = Math.round(256 / Math.max(1, staerke)) + 'px';
  }
  function aktualisiere(dt) {
    if (!an) return;
    if ((uhr += dt) >= TAKT) {
      uhr = 0;
      korn.style.backgroundPosition = Math.floor(Math.random() * KACHEL * 2) + 'px ' + Math.floor(Math.random() * KACHEL * 2) + 'px';
      korn.style.opacity = String(Math.min(1, staerke) * (0.75 + Math.random() * 0.25));
    }
    if (stoerRest > 0) { stoerRest -= dt; if (stoerRest <= 0) band.style.display = 'none'; }
    else if ((stoerUhr -= dt) <= 0) {
      stoerUhr = STOER.abstand[0] + Math.random() * (STOER.abstand[1] - STOER.abstand[0]);
      stoerRest = STOER.dauer;
      band.style.top = Math.floor(Math.random() * 92) + '%';
      band.style.height = (4 + Math.floor(Math.random() * 18)) + 'px';
      band.style.display = 'block';
    }
  }
  return { setze, setzeStaerke, aktualisiere, get an() { return an; }, get staerke() { return staerke; } };
}
