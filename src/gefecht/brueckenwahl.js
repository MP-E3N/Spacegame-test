// ZWECK: Welche Brücken-Variante (CIC A/B, Glasfront C …) beim Start gilt und wohin F8 weiterschaltet (R47).
// LIEFERT: WAHL_SCHLUESSEL { normal, anker } (localStorage) · STANDARD_VARIANTE ('b') · schluesselFuer(hatAnker)
//          · erlaubt(variante, hatAnker) · startVariante(varianten, gemerkt, hatAnker) · naechsteVariante(varianten, aktuell, hatAnker)
// REGEL: Varianten mit anker: true (Glasfront) gibt es nur bei Schiffen mit Brückenanker (modell.bruecke) — alte Schiffe
//        sehen sie nie, auch nicht über eine gemerkte Wahl. Rein rechnend (kein DOM) → node-prüfbar.
// WARUM zwei Schlüssel: Nutzer R47 „Träger gewählt → man sitzt dort“ — der Träger startet in der Glasfront-Brücke, auch
//        wenn bei den übrigen Schiffen B gemerkt ist; eine F8-Wahl auf dem Träger (z. B. A) bleibt dort gemerkt und ändert
//        die Wahl der übrigen Schiffe nicht (und umgekehrt).

export const WAHL_SCHLUESSEL = { normal: 'schwarmfront.brueckeVariante', anker: 'schwarmfront.brueckeVarianteAnker' };
// R31 (Nutzer: „das neue CIC ist super, nimm das bitte als Standard“): ohne gemerkte Wahl gilt B „Gefechtsstand“
export const STANDARD_VARIANTE = 'b';

export const schluesselFuer = (hatAnker) => (hatAnker ? WAHL_SCHLUESSEL.anker : WAHL_SCHLUESSEL.normal);
export const erlaubt = (v, hatAnker) => !!v && (!v.anker || !!hatAnker);

/** Start-Variante: gemerkte Wahl, wenn erlaubt; sonst bei Schiff mit Anker die erste Anker-Variante, sonst B. */
export function startVariante(varianten, gemerkt, hatAnker) {
  const v = varianten.find((x) => x.id === gemerkt);
  if (erlaubt(v, hatAnker)) return v.id;
  const anker = hatAnker ? varianten.find((x) => x.anker) : null;
  if (anker) return anker.id;
  return varianten.some((x) => x.id === STANDARD_VARIANTE && erlaubt(x, hatAnker)) ? STANDARD_VARIANTE : (varianten.find((x) => erlaubt(x, hatAnker))?.id ?? STANDARD_VARIANTE);
}

/** F8: nächste erlaubte Variante in Listenreihenfolge (ringsum); keine andere erlaubt → aktuell. */
export function naechsteVariante(varianten, aktuell, hatAnker) {
  const n = varianten.length, i = varianten.findIndex((v) => v.id === aktuell);
  for (let k = 1; k <= n; k++) {
    const v = varianten[(((i + k) % n) + n) % n];
    if (erlaubt(v, hatAnker)) return v.id;
  }
  return aktuell;
}
