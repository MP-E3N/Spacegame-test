// ZWECK: Regie für das Ambiente der Brücke (R27, Nutzer: „es sollen nicht immer alle Effekte gleichzeitig geworfen
//        werden; Lichterflackern und kurzzeitiger Stromausfall sollen schon ab und zu kommen, auch wenn man nicht oder
//        nur leicht unter Beschuss ist“). Entscheidet WELCHER Effekt WANN kommt — die Bausteine liefern raum.js
//        (flackern, stromausfall, stoerung) und effekte.js (Funken/Rauch an Ankern).
// LIEFERT: erstelleAmbiente({ raum, effekte, zentrale, zufall? }) → { treffer(staerke 0..1) → stossFaktor, aktualisiere(dt),
//          zaehler: { flackern, stromausfall, funken, rauch, stoerung } }
//   Ruhe: alle ~20–60 s ein einzelnes Ereignis (meist eine Leuchte flackert, selten ein kurzer Stromausfall);
//   beschädigter Reaktor (Mittschiffs) oder Alarm Rot → häufiger. Treffer: je nach Stärke EIN bis wenige Effekte aus
//   einer Auswahl, jeder Effekt mit eigener Sperrzeit — kein Feuerwerk aus allem gleichzeitig.
// REGEL: nur Grafik (Math.random erlaubt), keine neuen Objekte je Bild.

// R31 (Nutzer: „bei Einschlägen sollen nicht jedes Mal Funken sprühen!“): Funken-Sperre 1,4 → 8 s, Funken nur noch bei
//     mittleren/schweren Treffern und dann nur mit Wahrscheinlichkeit (FUNKEN_P)
const SPERRE = { flackern: 0.9, funken: 8, rauch: 5, stoerung: 0.6, stromausfall: 40 };
const FUNKEN_P = { mittel: 0.15, schwer: 0.35 };
const RUHE = { mittel: 34, min: 12 };
// R33d (Nutzer: „wenn der Reaktor unter 40 % kommt, dann auch vermehrt Lichterflackern usw.“): eigener Takt unter REAKTOR_KRIT
const REAKTOR_KRIT = 0.4, KRIT_TAKT = { min: 0.8, max: 4 }; // s zwischen Flackern bei 40 % → 0 % (wird mit krit kürzer)        // s zwischen Ruhe-Ereignissen (Mittel einer Exponentialverteilung, Untergrenze)

export function erstelleAmbiente({ raum, effekte, zentrale, ton = null, zufall = Math.random }) {
  const rnd = zufall;
  const gesperrt = { flackern: 0, funken: 0, rauch: 0, stoerung: 0, stromausfall: 0 };
  const zaehler = { flackern: 0, stromausfall: 0, funken: 0, rauch: 0, stoerung: 0 };
  let last = 0;                // Belastung durch Beschuss der letzten Sekunden (0..~3)
  let naechste = 8 + rnd() * 14; // erstes Ruhe-Ereignis bald, damit man es auch merkt
  let kritUhr = 2;

  const frei = (art) => gesperrt[art] <= 0;
  const sperre = (art, f = 1) => { gesperrt[art] = SPERRE[art] * f; zaehler[art]++; };
  const zwischen = (a, b) => a + rnd() * (b - a);

  function flackern(staerke, dauer) {
    if (!frei('flackern')) return false;
    if (raum.flackern) raum.flackern(staerke, dauer); else raum.stoerung?.(staerke * 0.5);
    ton?.ereignis('flackern', staerke);
    sperre('flackern'); return true;
  }
  function stromausfall(dauer) {
    if (!frei('stromausfall') || !raum.stromausfall) return false;
    raum.stromausfall(dauer); sperre('stromausfall'); ton?.ereignis('stromausfall', dauer); gesperrt.flackern = dauer + 1.5; return true;
  }
  function funken(staerke, anker) {
    if (!frei('funken')) return false;
    effekte.treffer(staerke, { funken: true, rauch: false, anker }); sperre('funken'); return true;
  }
  function rauch(staerke) {
    if (!frei('rauch')) return false;
    effekte.treffer(staerke, { funken: false, rauch: true, anker: 1 }); sperre('rauch'); return true;
  }

  /** Reaktor-Zustand (Mittschiffs) 0..1 — beschädigt = mehr Stromschwankungen. */
  function reaktor() {
    const b = zentrale?.zustand?.bereiche;
    if (!b) return 1;
    for (const x of b) if (x.id === 'mitte') return x.zustand;
    return 1;
  }

  /** Ein Ruhe-Ereignis: meist eine Leuchte, manchmal zwei kurz nacheinander, selten Stromausfall oder ein Funke. */
  function ruheEreignis() {
    const r = rnd(), kaputt = 1 - reaktor();
    if (r < 0.1 + kaputt * 0.25) { if (stromausfall(zwischen(0.4, 1.4 + kaputt))) return; }
    if (r > 0.93 && kaputt > 0.2) { funken(0.25, 1); return; }
    flackern(zwischen(0.35, 0.9), zwischen(0.25, 1.6));
    if (rnd() < 0.25) naechste = Math.min(naechste, zwischen(1.5, 4)); // ein Nachzucker
  }

  /** Treffer (gefecht.js über bruecke.treffer, je Bild gesammelt). Liefert den Faktor für den Kamera-Stoß. */
  function treffer(staerke) {
    const s = Math.max(0, Math.min(1, staerke));
    if (s <= 0) return 0;
    last = Math.min(3, last + s);
    // R31 (Nutzer: „die Lichter an der Decke schwingen lassen, wenn es Einschläge gibt“) — Setbauer, E-R31-1
    raum.schwinge?.(s);
    const r = rnd();
    if (s < 0.3) {
      // leicht: Stoß, und nur manchmal EIN Zusatz
      if (r < 0.3) flackern(0.4 + s, zwischen(0.2, 0.7));
      return 0.7;
    }
    if (s < 0.65) {
      // mittel: Stoß + ein bis zwei Dinge
      if (frei('stoerung') && r < 0.55) { raum.stoerung?.(s * 0.8); sperre('stoerung'); }
      else flackern(0.7, zwischen(0.4, 1.0));
      if (rnd() < FUNKEN_P.mittel) funken(s, 1 + (rnd() < 0.3 ? 1 : 0));
      else if (rnd() < 0.3) rauch(s);
      return 1;
    }
    // schwer: Störung, Funken, oft Rauch, bei viel Belastung auch Stromausfall
    if (frei('stoerung')) { raum.stoerung?.(s); sperre('stoerung'); }
    if (rnd() < FUNKEN_P.schwer) funken(s, 2);
    if (rnd() < 0.6) rauch(s);
    if (rnd() < 0.12 + 0.12 * last + 0.3 * (1 - reaktor())) stromausfall(zwischen(0.6, 1.8));
    return 1;
  }

  function aktualisiere(dt) {
    for (const k in gesperrt) if (gesperrt[k] > 0) gesperrt[k] -= dt;
    const rz = reaktor();
    if (rz < REAKTOR_KRIT) {
      const krit = (REAKTOR_KRIT - rz) / REAKTOR_KRIT;
      if ((kritUhr -= dt) <= 0) {
        kritUhr = zwischen(KRIT_TAKT.min, KRIT_TAKT.max) * (1 - 0.6 * krit);
        const r = rnd();
        if (r < 0.06 + 0.1 * krit) stromausfall(zwischen(0.5, 1.2 + 1.5 * krit));
        else if (r < 0.3 && frei('stoerung')) { raum.stoerung?.(0.4 + 0.5 * krit); sperre('stoerung'); }
        else flackern(zwischen(0.5, 1), zwischen(0.15, 0.9)); // Sperre 0,9 s gilt weiter (auch nach Stromausfall)
      }
    }
    last *= Math.exp(-dt / 6);
    naechste -= dt;
    if (naechste <= 0) {
      ruheEreignis();
      // Rot und Reaktorschaden → öfter; unter Dauerbeschuss keine zusätzlichen Ruhe-Ereignisse
      const alarm = zentrale?.zustand?.alarm === 'rot' ? 0.75 : 1, kaputt = 1 - reaktor();
      naechste = Math.max(RUHE.min, -Math.log(1 - rnd() * 0.95) * RUHE.mittel * alarm * (1 - 0.5 * kaputt)) + last * 6;
    }
  }

  return { treffer, aktualisiere, zaehler, get last() { return last; }, ruheEreignis };
}
