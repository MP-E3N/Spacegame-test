// ZWECK: Digitale Störungen auf Schirmen, Pult-Tafeln und Hologramm der Brücke (R33c, Nutzer: „digitale Glitches auf den
//        Displays und Monitoren, die gelegentlich auftreten, aber gerade bei stärkerem Beschuss — müssen nicht immer alle
//        sein! Die Hologramme auch, mit Button zum Ein- und Ausschalten“).
//        Regie: in Ruhe selten (alle ~8–20 s ein Ziel), bei Alarm Rot / schwerem Schaden öfter; ein Treffer stört je nach
//        Stärke 0–3 zufällige Ziele. Jedes Ziel hat eine eigene Sperrzeit — so flackern nie alle gleichzeitig.
//        Arten:  Leinwand (Schirm-Textur): Zeilen-Streifen seitlich versetzt, Farbkanal-Band, Pixelblöcke (auf dem aktuellen
//                Bild, die normale Neuzeichnung überschreibt es — der Glitch lebt nur so lange, wie er nachgetragen wird)
//                Tafel (DOM): CSS-Klasse .glitch (Versatz über die Einzel-Eigenschaft `translate`, Farbe, Zerreißen)
//                Holo (Lagetisch): Gruppe zuckt seitlich, wird kurz gestaucht/ausgeblendet, Schilder springen mit
// LIEFERT: erstelleGlitch({ leinwaende, tafeln, holo, schilder }) → { setze(an), get an, treffer(staerke), aktualisiere(dt, lage) }
//          lage = { alarm: 'gruen'|'gelb'|'rot', schaden: 0..1, reaktor: 0..1 (Zustand Mittschiffs) }
// REGEL: reine Anzeige, Math.random erlaubt (nicht src/sim). Keine neuen Objekte je Bild außer Zufallszahlen; Leinwand-
//        Störungen nur während eines Glitches (≤ 3 gleichzeitig) und im Takt TAKT.

const TAKT = 1 / 20;                 // s: wie oft ein laufender Leinwand-Glitch nachgetragen wird
// R33d (Nutzer: „Glitches hochschrauben, stark verstärken, wenn der Reaktor unter 40 % kommt“): öfter, länger, heftiger;
//      Reaktor < REAKTOR_KRIT → Druck bis ×7, mehrere Ziele je Ereignis, Mindeststärke 0,6
const RUHE = { min: 4, max: 11 };     // s zwischen zwei Ruhe-Glitches (ein Ziel)
const REAKTOR_KRIT = 0.4;
const SPERRE = 0.8;                  // s: ein Ziel stört frühestens wieder nach …
const DAUER = { min: 0.12, max: 0.55 };
// R34 (Nutzer: „die Bildschirm-Glitch-Effekte um 15 % reduzieren“): Glitch-Starts × 0,85 — Ruhe-Abstand ÷ MENGE,
//      Treffer-Wahrscheinlichkeit × MENGE. Dauer und Heftigkeit je Glitch bleiben (Aussehen gefiel, R33c).
const MENGE = 0.85;

export function erstelleGlitch({ leinwaende = [], tafeln = [], holo = null, schilder = null }) {
  let an = true, ruheUhr = 4, holoBasis = null;
  // Ziele: { art, ref, rest (s), sperre (s), uhr, staerke }
  const ziele = [
    ...leinwaende.map((l) => ({ art: 'leinwand', ref: l, rest: 0, sperre: 0, uhr: 0, staerke: 0 })),
    ...tafeln.map((el) => ({ art: 'tafel', ref: el, rest: 0, sperre: 0, uhr: 0, staerke: 0 })),
    ...(holo ? [{ art: 'holo', ref: holo, rest: 0, sperre: 0, uhr: 0, staerke: 0 }] : []),
  ];

  function starte(z, staerke) {
    if (z.rest > 0 || z.sperre > 0) return false;
    z.staerke = Math.max(0.2, Math.min(1, staerke));
    z.rest = DAUER.min + Math.random() * (DAUER.max - DAUER.min) * (0.5 + z.staerke);
    z.sperre = SPERRE + Math.random() * SPERRE; z.uhr = 0;
    if (z.art === 'tafel') { z.ref.classList.remove('glitch', 'glitch-stark'); void z.ref.offsetWidth; z.ref.classList.add(z.staerke > 0.6 ? 'glitch-stark' : 'glitch'); }
    if (z.art === 'holo' && !holoBasis) holoBasis = { x: z.ref.position.x, z: z.ref.position.z, sy: z.ref.scale.y };
    return true;
  }
  /** n zufällige, freie Ziele stören (WARUM zufällig + Sperre: „müssen nicht immer alle sein“). */
  function stoere(n, staerke) {
    for (let k = 0, versuche = 0; k < n && versuche < 12; versuche++) {
      const z = ziele[Math.floor(Math.random() * ziele.length)];
      if (z && starte(z, staerke)) k++;
    }
  }

  function leinwandGlitch(l, s) {
    const { canvas: c, ctx } = l, w = c.width, h = c.height;
    // 1) seitlich versetzte Zeilenstreifen
    const streifen = 2 + Math.floor(Math.random() * (3 + 7 * s));
    for (let i = 0; i < streifen; i++) {
      const y = Math.floor(Math.random() * h), hh = 2 + Math.floor(Math.random() * h * 0.08 * (0.5 + s)), dx = Math.round((Math.random() - 0.5) * w * 0.3 * (0.4 + s));
      ctx.drawImage(c, 0, y, w, hh, dx, y, w, hh);
    }
    // 2) Farbkanal-Band (Cyan/Magenta, additiv)
    if (Math.random() < 0.85) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + 0.45 * s;
      ctx.fillStyle = Math.random() < 0.5 ? '#ff2a6a' : '#2affe0';
      ctx.fillRect(0, Math.floor(Math.random() * h), w, 1 + Math.floor(Math.random() * 6 * (0.5 + s)));
      ctx.restore();
    }
    // 3) Pixelblöcke (Bild bricht in Kacheln)
    if (Math.random() < 0.35 + 0.4 * s) {
      const b = 8 + Math.floor(Math.random() * 22), n = 3 + Math.floor(Math.random() * 10 * s);
      for (let i = 0; i < n; i++) {
        const x = Math.floor(Math.random() * w / b) * b, y = Math.floor(Math.random() * h / b) * b;
        ctx.drawImage(c, x, y, b, b, x + (Math.random() < 0.5 ? -b : b), y, b * 2, b);
      }
    }
    // 4) bei heftigen Störungen: Bild kurz dunkel oder überstrahlt (Signalverlust)
    if (s > 0.7 && Math.random() < 0.25) { ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.random(); ctx.fillStyle = Math.random() < 0.6 ? '#000' : '#cfffe0'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
    l.tex.needsUpdate = true;
  }

  function holoSchritt(z, dt) {
    const g = z.ref, s = z.staerke;
    if (z.rest > 0) {
      g.position.x = holoBasis.x + (Math.random() - 0.5) * 0.05 * s;
      g.position.z = holoBasis.z + (Math.random() - 0.5) * 0.02 * s;
      g.scale.y = holoBasis.sy * (Math.random() < 0.3 ? 0.2 + Math.random() * 0.6 : 1);
      g.visible = Math.random() > 0.18 * s;
      if (schilder) schilder.style.translate = Math.round((Math.random() - 0.5) * 16 * s) + 'px ' + Math.round((Math.random() - 0.5) * 4 * s) + 'px';
    } else if (holoBasis) {
      g.position.x = holoBasis.x; g.position.z = holoBasis.z; g.scale.y = holoBasis.sy; g.visible = true;
      if (schilder) schilder.style.translate = '';
    }
  }

  function aktualisiere(dt, lage = {}) {
    for (const z of ziele) {
      if (z.sperre > 0) z.sperre -= dt;
      if (z.rest <= 0) continue;
      z.rest -= dt;
      if (z.art === 'leinwand' && an && (z.uhr -= dt) <= 0) { z.uhr = TAKT; leinwandGlitch(z.ref, z.staerke); }
      if (z.art === 'holo') holoSchritt(z, dt);
      if (z.rest <= 0) {
        if (z.art === 'tafel') z.ref.classList.remove('glitch', 'glitch-stark');
        if (z.art === 'holo') holoSchritt(z, dt); // zurücksetzen
      }
    }
    if (!an) return;
    // Ruhe-Regie: bei Alarm Rot und schwerem Schaden deutlich öfter
    const krit = Math.max(0, (REAKTOR_KRIT - (lage.reaktor ?? 1)) / REAKTOR_KRIT); // 0 bei ≥ 40 %, 1 bei 0 %
    const druck = (lage.alarm === 'rot' ? 2.2 : lage.alarm === 'gelb' ? 1.3 : 1) * (1 + 3 * Math.max(0, (lage.schaden ?? 0) - 0.2)) *
      (lage.reaktor !== undefined && lage.reaktor < REAKTOR_KRIT ? 3 + 4 * krit : 1);
    if ((ruheUhr -= dt * druck) <= 0) {
      ruheUhr = (RUHE.min + Math.random() * (RUHE.max - RUHE.min)) / MENGE;
      if (krit > 0) stoere(1 + Math.floor(Math.random() * (1 + 2 * krit)), 0.6 + Math.random() * 0.4);
      else stoere(1, 0.35 + Math.random() * 0.4);
    }
  }
  /** Treffer am Schiff (0..1): je stärker, desto mehr Ziele und desto heftiger. */
  function treffer(staerke) {
    if (!an || !(staerke > 0)) return;
    const n = Math.random() < (0.3 + staerke) * MENGE ?1 + Math.floor(Math.random() * (1.5 + 3 * staerke)) : 0;
    if (n) stoere(n, 0.5 + 0.5 * staerke);
  }
  function setze(neu) {
    an = !!neu;
    if (!an) for (const z of ziele) { z.rest = Math.min(z.rest, 1e-3); } // laufende beenden (nächstes Bild setzt zurück)
  }
  return { setze, treffer, aktualisiere, get an() { return an; }, /** Testhilfe */ stoere };
}
