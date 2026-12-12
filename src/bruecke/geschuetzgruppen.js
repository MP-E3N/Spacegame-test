// ZWECK: Geschützgruppen der Waffenkonsole (R49, Nutzer: „fasse die Türme zusammen … Geschützgruppen zuweisen, man soll
//        nicht einzelne Geschütze auswählen können“). Teilt die Türme eines Schiffs fest in Sektoren: Hauptbatterie (alle
//        schweren) und die übrigen nach Bug/Heck × Backbord/Steuerbord. Leere Gruppen fallen weg.
// LIEFERT: geschuetzgruppen(tuerme) → [{ id, name, kurz, farbe, tuerme: [Index…] }] — farbe = feste Gruppenfarbe (R49c, Nutzer:
//          „farbig hinterlegt“). WARUM diese Töne: gedeckt, weit weg von den Zielfarben (Cyan/Magenta/Violett/Weiß/Gelb/Blau),
//          Feind-Orange, Auswahl-Bernstein und Schadens-Rot · gruppeVon(gruppen, i) → Gruppen-Index | −1
// REGEL: rein rechnend (kein DOM). Schiff lokal: +Z Bug, +X Backbord. Trennlinie Bug/Heck = Mitte der Nicht-Schweren
//        (WARUM nicht z = 0: bei Formschiffen sitzt der Ursprung oft weit hinten, dann wäre alles „Bug“).
const istSchwer = (t) => (t.typ ?? t.lafette?.typ) === 'schwer';

export function geschuetzgruppen(tuerme = []) {
  const laf = tuerme.map((t) => t.lafette ?? t);
  const leicht = [];
  for (let i = 0; i < tuerme.length; i++) if (!istSchwer(tuerme[i])) leicht.push(i);
  let z0 = Infinity, z1 = -Infinity;
  for (const i of leicht) { z0 = Math.min(z0, laf[i].z ?? 0); z1 = Math.max(z1, laf[i].z ?? 0); }
  const mitte = leicht.length ? (z0 + z1) / 2 : 0;
  const g = [
    { id: 'bug-bb', name: 'BUG BACKBORD', kurz: 'BUG BB', farbe: '#1f9e8a', tuerme: [] },
    { id: 'bug-stb', name: 'BUG STEUERBORD', kurz: 'BUG STB', farbe: '#7a9a1e', tuerme: [] },
    { id: 'heck-bb', name: 'HECK BACKBORD', kurz: 'HECK BB', farbe: '#a8622a', tuerme: [] },
    { id: 'heck-stb', name: 'HECK STEUERBORD', kurz: 'HECK STB', farbe: '#5a6fc0', tuerme: [] },
    { id: 'haupt', name: 'HAUPTBATTERIE', kurz: 'HAUPTB.', farbe: '#8a8f96', tuerme: [] },
  ];
  for (let i = 0; i < tuerme.length; i++) {
    if (istSchwer(tuerme[i])) { g[4].tuerme.push(i); continue; }
    const l = laf[i], bug = (l.z ?? 0) >= mitte, bb = (l.x ?? 0) >= 0;
    g[(bug ? 0 : 2) + (bb ? 0 : 1)].tuerme.push(i);
  }
  return g.filter((x) => x.tuerme.length);
}

export function gruppeVon(gruppen, i) {
  for (let k = 0; k < gruppen.length; k++) if (gruppen[k].tuerme.includes(i)) return k;
  return -1;
}
