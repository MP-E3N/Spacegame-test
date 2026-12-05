// ZWECK: Abwehrblase als WIRKRAUM der Nahabwehr (R36 gebaut, R37 umgestellt — Nutzer: „Innerhalb dieser Blase sind die PDC
//        aktiv und schießen alles ab, was die Blase betritt … die Flak-Effekte und Explosionen werden innerhalb dieser Blase
//        erzeugt“, „das soll kein Schild sein“). Kleine Nahabwehr-Lafetten („NB-PDC“, E-R36-3 Variante A — die 10
//        Gatling-Türme bleiben unberührt) richten sich auf Raketen und Jäger im Anflug und feuern so, dass ihre Geschosse das
//        Ziel INNERHALB der Blase erreichen. Jeder Stoß ist ein „fälliger Treffer“: nach der Geschoss-Flugzeit wird gewürfelt —
//        Rakete zerstört bzw. Jäger beschädigt — und das Ereignis liegt am ECHTEN Ort des Ziels (dort zeichnet die Grafik).
// BLASE (E-R37-1): Raum mit Abstand ≤ R zur nächsten Rumpfkugel (|p − k| − k.r), R = Regler 20–250 m, Standard 40.
//        WARUM nicht mehr die Kapsel (R36): sie ist 31,5 m dick — bei R 20 läge die Blase an Bug/Heck ~38 m vom Rumpf.
//        Feuerfenster: vom Eintritt in die Blase bis zum Rumpf. VORLAUF-FEUER: eine Lafette schießt schon, wenn der
//        vorhergesagte Ort des Ziels nach der Geschoss-Flugzeit (vPdc) in der Blase liegt — WARUM: bei R 20 und 450 m/s
//        bliebe sonst ~0,04 s Zeit; mit Vorlauf sind es ~0,15 s (Geschosse sind schon unterwegs, wenn das Ziel eintritt).
//        Ist das Ziel bei Fälligkeit nicht mehr da, außerhalb der Blase (> R + 1 m) oder am Rumpf, verfällt der Treffer.
//        `kapsel` bleibt als grober Rahmen (Action-Kamera), wirkt aber nicht mehr.
// NIE 100 % (Nutzer): Sättigung (ein Ziel je Lafette, höchstens proZiel Lafetten je Ziel, Umschwenken kostet Zeit),
//        Totwinkel (Sicht gegen die Rumpfkugeln und den eigenen Deck-Halbraum), Magazin + Nachladen, kurze Zeit bis zum Rumpf,
//        dazu „zähe“ Raketen (raketen.zaeh, ~3 %).
// LIEFERT: NAHABWEHR (Zahlen) · nahabwehrLafetten(daten, hoehe?) → [{ x, y, z, ny }] · kapselAus(kugeln) → { zA, zB, rKern }
//          · abstandRumpf(kugeln, x, y, z) · erstelleNahabwehr({ startwert, daten, hoehe? }) → { an, radius, kapsel, lafetten,
//          ereignisse, zaehler, setzeAn(b), setzeRadius(m), schritt(dt, schiffZ, raketen, ziele, flak), abstandBlase(xL, yL, zL)
//          (= Rumpfabstand − R, > 0 außen), abstandRumpf(xL, yL, zL), zuruecksetzen(), pruefsumme() }
//          lafetten[i] = { x, y, z (Schiffs-Lokal, Drehpunkt), ny (+1 oben, −1 unten), gier, nick, vorGier, vorNick
//            (Schiffs-Rahmen: gier 0 = +Z, gier > 0 zu +X, nick > 0 nach +Y), ziel (Slot, −1 = keins), zielArt (0 keins,
//            1 Rakete, 2 Jäger), magazin, nachladen (Takte), stoesse }
//          ereignisse = Ring mit NAHABWEHR.ring Einträgen { takt, art ('stoss' | 'abfang' | 'jaeger' | 'durch'), ort (WELT, am
//            Zielort im Moment des Treffers bzw. Rumpftreffer), pdc (Lafette, −1 bei 'durch') }; zaehler.ereignisse =
//            Gesamtzahl geschrieben → Eintrag n liegt bei ereignisse[n % ring].
//          zaehler = { ereignisse, stoesse (abgegeben), abfaenge, jaegerTreffer, durch, verfallen, ringVoll }.
//          'stoss' = Treffer fällig, aber Wurf daneben · 'abfang' = Rakete zerstört · 'jaeger' = Jäger getroffen ·
//          'durch' (R37) = Rakete hat den Rumpf trotz Blase erreicht (Ort = Einschlag).
// REGEL: Simulation — kein DOM, kein Math.random (eigener Zufall START.nahabwehr, gewürfelt NUR bei einem fälligen Treffer,
//        in Ring-Reihenfolge), fester Schritt, keine neuen Objekte im Schritt (Ring fälliger Treffer fest, 128). Grundwert AUS.
//        Aus oder Wrack → nichts (kein Wurf, keine Ereignisse, fällige Treffer verfallen still).
//        Jäger-Schaden geht über flak.fremdTreffer() in flak.ereignisse.treffer (die Angreifer verbuchen ihn im nächsten
//        Schritt wie Flak-Schaden) → schritt() NACH flak.schritt aufrufen. Panzerung: Schaden × (1 − ziel.panzer).
//        „Feuer halt“ schaltet die Blase nicht ab (E-R36-4: selbsttätige Verteidigung).
import { zufall } from '../zufall.js';
import { zuSchiff } from '../ki/schiffsrahmen.js';
import { fusspunkt, alleTeile } from '../schiffe/rumpf.js';

export const NAHABWEHR = Object.freeze({
  radius: Object.freeze({ min: 20, max: 250, standard: 40 }),
  ring: 128,
  faellig: 128,        // Vorrat fälliger Treffer (Geschosse unterwegs)
  vPdc: 1200,          // m/s Geschoss der NB-PDC (nur für Flugzeit/Vorlauf)
  flugMax: 0.4,        // s: längste Geschoss-Flugzeit, die noch gefeuert wird (≈ 480 m)
  zuweisRand: 400,     // m außerhalb der Blase: ab hier richten sich Lafetten auf das Ziel ein (Vorlauf zum Schwenken)
  zuweisTakte: 6,      // Zuweisung alle 0,1 s neu (Leistung)
  richt: Math.PI,      // rad/s (180°/s, kleine Lafette)
  zielFehler: 0.12,    // rad: Feuer erst, wenn das Rohr so genau steht
  stossAbstand: 2,     // Takte zwischen zwei Stößen einer Lafette (30 Stöße/s — kurze Feuerstöße)
  magazin: 90, nachladen: 120, // Stöße (3 s Dauerfeuer), Takte (2 s)
  stoesseJeRakete: 7,  // Feuerleitung: höchstens so viele Stöße je Rakete — WARUM: eine große Blase feuert früher (weiter,
                       // ungenauer) statt länger; so bleibt die Quote über den Regler ähnlich und spart Munition
  proZiel: 3,          // höchstens so viele Lafetten auf ein Ziel — WARUM: Sättigung, nie alle auf eine Rakete
  // Wurf je fälligem Treffer gegen eine Rakete: p = pRef · (dRef / d)^pExp, d = Schussweite (m), höchstens pMax.
  // WARUM mit der Schussweite: die Streuung eines Feuerstoßes wächst mit d — bei großer Blase feuern die PDC länger, aber
  // weiter; bei kleiner kurz, aber nah. So bleibt die Quote über den Regler ähnlich (abgestimmt in tests/nahabwehr.mjs).
  pRef: 0.45, dRef: 50, pExp: 0.8, pMax: 0.6,
  pJaeger: 0.5, jaegerSchaden: 12, // Wurf je Treffer gegen einen Jäger, Schaden (× (1 − panzer))
  sichtSchrumpf: 1,    // m: Rumpfkugeln für den Sichttest verkleinert (sie sind bewusst eher zu groß)
  deckHalbraum: -0.45, // cos-Grenze zum Deck-Normalenvektor: nicht durch das eigene Deck schießen
  sockel: 1.6,         // m Drehpunkt über dem Deck
  toleranz: 1,         // m: Ereignis-Ort darf so weit außerhalb der Blase liegen (sonst verfällt der Treffer)
});
const MAXZ = 128; // Kandidaten je Zuweisung (Raketen 64 + Angreifer-Plätze)

/** Abstand eines Schiffs-Lokal-Punkts zur nächsten Rumpfkugel (< 0 = in einer Kugel). */
export function abstandRumpf(kugeln, x, y, z) {
  let m = Infinity;
  for (let k = 0; k < kugeln.length; k++) {
    const q = kugeln[k], d = Math.hypot(x - q.x, y - q.y, z - q.z) - q.r;
    if (d < m) m = d;
  }
  return m;
}

/** Kapsel um die Rumpfkugeln (Schiffs-Z-Achse). */
export function kapselAus(kugeln) {
  let rKern = 0, z0 = Infinity, z1 = -Infinity;
  for (const k of kugeln ?? []) { rKern = Math.max(rKern, Math.hypot(k.x, k.y) + k.r); z0 = Math.min(z0, k.z - k.r); z1 = Math.max(z1, k.z + k.r); }
  if (!(rKern > 0)) return { zA: 0, zB: 0, rKern: 10 };
  let zA = z0 + rKern, zB = z1 - rKern;
  if (zA > zB) zA = zB = (z0 + z1) / 2;
  return { zA, zB, rKern };
}

/** Lafetten-Positionen (Schiffs-Lokal). Bollwerk: Tabelle (Schätzung Waffentechniker, Bildprüfer prüft), Form: Raster. */
export function nahabwehrLafetten(daten, hoehe = null) {
  const liste = [];
  const setze = (x, z, oben) => {
    let y = null;
    if (daten.teile) { const f = fusspunkt(alleTeile(daten.teile), x, z, 1.2, oben); y = f ? f.y : null; }
    else if (hoehe) y = hoehe(x, z, oben);
    if (y === null || !Number.isFinite(y)) return false;
    const ny = oben ? 1 : -1;
    liste.push({ x, y: y + ny * NAHABWEHR.sockel, z, ny });
    return true;
  };
  if (daten.teile) {
    // Bollwerk (BT-12): je 6 oben/unten, Bug · Mitte · Heck, neben den vorhandenen Türmen (bollwerk.js ROH)
    for (const [x, z, oben] of [[6, 112, true], [12, 40, true], [8, -118, true], [6, 112, false], [14, -55, false], [10, -118, false]]) {
      setze(x, z, oben); setze(-x, z, oben);
    }
    return liste;
  }
  // Form: Bug- und Heckpaar oben/unten (bei 0,8 der Länge), je eine Mitte oben/unten — aus den Kugeln geschätzt
  const K = daten.kugeln ?? [];
  let z0 = Infinity, z1 = -Infinity, xb = 0;
  for (const k of K) { z0 = Math.min(z0, k.z); z1 = Math.max(z1, k.z); xb = Math.max(xb, Math.abs(k.x) + k.r * 0.5); }
  if (!K.length) return liste;
  const zm = (z0 + z1) / 2, zh = (z1 - z0) / 2, xs = Math.max(2, xb * 0.4);
  for (const oben of [true, false]) {
    for (const zf of [0.8, -0.8]) for (const s of [1, -1]) if (!setze(s * xs, zm + zf * zh, oben)) setze(0, zm + zf * zh, oben);
    setze(0, zm, oben);
  }
  if (!liste.length) {
    // ohne Höhenquelle: Kugel-Spitzen oben/unten
    for (const k of K.slice(0, 10)) liste.push({ x: k.x, y: k.y + k.r + NAHABWEHR.sockel, z: k.z, ny: 1 });
  }
  return liste;
}

export function erstelleNahabwehr({ startwert = 404, daten, hoehe = null } = {}) {
  const N = NAHABWEHR, kugeln = daten.kugeln ?? [];
  const kapsel = kapselAus(kugeln);
  const lafetten = nahabwehrLafetten(daten, hoehe).map((l) => {
    const gier0 = 0, nick0 = l.ny > 0 ? 0.6 : -0.6;
    return { ...l, gier: gier0, nick: nick0, vorGier: gier0, vorNick: nick0, gier0, nick0, ziel: -1, zielArt: 0,
      magazin: N.magazin, nachladen: 0, stossUhr: 0, stoesse: 0 };
  });
  const NL = lafetten.length;
  // Kugeln, in denen eine Lafette sitzt, zählen für ihre Sicht nicht (sonst sähe sie nie etwas) — dafür der Deck-Halbraum
  const eigen = lafetten.map((l) => Uint8Array.from(kugeln, (k) => Math.hypot(l.x - k.x, l.y - k.y, l.z - k.z) < k.r ? 1 : 0));
  const ereignisse = Array.from({ length: N.ring }, () => ({ takt: -1, art: '', ort: { x: 0, y: 0, z: 0 }, pdc: -1 }));
  const zaehler = { ereignisse: 0, stoesse: 0, abfaenge: 0, jaegerTreffer: 0, durch: 0, verfallen: 0, ringVoll: 0 };
  // Arbeitsfelder (fest): lokale Lagen + Relativtempo der Kandidaten
  const kArt = new Uint8Array(MAXZ), kSlot = new Int16Array(MAXZ), kD = new Float64Array(MAXZ);
  const lok = new Float64Array(MAXZ * 3); // Lokal-Lage je Kandidat (Index = Art 1: Slot, Art 2: 64 + Slot)
  const lokV = new Float64Array(MAXZ * 3); // Lokal-Relativtempo
  const lokGueltig = new Int32Array(MAXZ).fill(-1); // Takt, für den lok gilt
  const belegt = new Uint8Array(MAXZ);
  const beschossen = new Uint8Array(64); // Stöße je Raketen-Slot (Feuerleitung)
  // fällige Treffer (Geschosse unterwegs): Takt der Fälligkeit (−1 frei), Lafette, Art, Slot, Kennung des Ziels
  // (Rakete: erwartetes alter bei Fälligkeit — ein neu belegter Slot hat ein anderes; Jäger: ziel.id)
  const fTakt = new Int32Array(N.faellig).fill(-1), fLi = new Int16Array(N.faellig), fArt = new Uint8Array(N.faellig),
    fSlot = new Int16Array(N.faellig), fKenn = new Float64Array(N.faellig), fP = new Float64Array(N.faellig);
  let offen = 0;
  const v = { x: 0, y: 0, z: 0 }, w = { x: 0, y: 0, z: 0 };
  let rnd = zufall(startwert >>> 0), takt = 0;
  const api = { an: false, radius: N.radius.standard, kapsel, lafetten, ereignisse, zaehler,
    setzeAn, setzeRadius, schritt, abstandBlase, abstandRumpf: (x, y, z) => abstandRumpf(kugeln, x, y, z), zuruecksetzen, pruefsumme };

  function setzeAn(b) { api.an = !!b; if (!api.an) loslassen(); }
  function setzeRadius(m) { api.radius = Math.max(N.radius.min, Math.min(N.radius.max, m)); }
  function loslassen() { for (const l of lafetten) { l.ziel = -1; l.zielArt = 0; } if (offen) { fTakt.fill(-1); offen = 0; } }

  /** Abstand eines Schiffs-Lokal-Punkts zur Blasengrenze (> 0 außen). */
  function abstandBlase(x, y, z) { return abstandRumpf(kugeln, x, y, z) - api.radius; }

  /** Lokal-Lage + Relativtempo des Kandidaten (Art, Slot) → lok/lokV[idx*3]; idx = Art 1: slot, Art 2: 64 + slot. */
  function lokal(art, slot, schiffZ, raketen, ziele) {
    const idx = art === 1 ? slot : 64 + slot;
    if (lokGueltig[idx] === takt) return idx;
    const sp = schiffZ.pos, sv = schiffZ.vel;
    if (art === 1) {
      const j = slot * 3; v.x = raketen.pos[j] - sp.x; v.y = raketen.pos[j + 1] - sp.y; v.z = raketen.pos[j + 2] - sp.z;
      zuSchiff(schiffZ, v, w); lok[idx * 3] = w.x; lok[idx * 3 + 1] = w.y; lok[idx * 3 + 2] = w.z;
      v.x = raketen.vel[j] - sv.x; v.y = raketen.vel[j + 1] - sv.y; v.z = raketen.vel[j + 2] - sv.z;
    } else {
      const z = ziele[slot]; v.x = z.pos.x - sp.x; v.y = z.pos.y - sp.y; v.z = z.pos.z - sp.z;
      zuSchiff(schiffZ, v, w); lok[idx * 3] = w.x; lok[idx * 3 + 1] = w.y; lok[idx * 3 + 2] = w.z;
      v.x = z.vel.x - sv.x; v.y = z.vel.y - sv.y; v.z = z.vel.z - sv.z;
    }
    zuSchiff(schiffZ, v, w); lokV[idx * 3] = w.x; lokV[idx * 3 + 1] = w.y; lokV[idx * 3 + 2] = w.z;
    lokGueltig[idx] = takt;
    return idx;
  }

  /** Sicht von Lafette l zum Lokal-Punkt (px, py, pz): Deck-Halbraum + Strecke gegen die (verkleinerten) Rumpfkugeln. */
  function sicht(li, px, py, pz) {
    const l = lafetten[li], dx = px - l.x, dy = py - l.y, dz = pz - l.z, d = Math.hypot(dx, dy, dz) || 1;
    if (dy / d * l.ny < N.deckHalbraum) return false;
    const e = eigen[li], dd = d * d;
    for (let k = 0; k < kugeln.length; k++) {
      if (e[k]) continue;
      const q = kugeln[k], r = q.r - N.sichtSchrumpf;
      const fx = l.x - q.x, fy = l.y - q.y, fz = l.z - q.z;
      const t = Math.max(0, Math.min(1, -(fx * dx + fy * dy + fz * dz) / dd));
      const cx = fx + dx * t, cy = fy + dy * t, cz = fz + dz * t;
      if (cx * cx + cy * cy + cz * cz < r * r) return false;
    }
    return true;
  }

  function ereignis(art, x, y, z, pdc) {
    const e = ereignisse[zaehler.ereignisse % N.ring];
    e.takt = takt; e.art = art; e.pdc = pdc; e.ort.x = x; e.ort.y = y; e.ort.z = z;
    zaehler.ereignisse++;
  }

  function zuweisen(schiffZ, raketen, ziele) {
    // Kandidaten: Raketen (fliegend) und aktive Jäger in der Zuweisungszone, nach Abstand zur Blase sortiert
    let n = 0;
    const grenze = N.zuweisRand, vor = kapsel.rKern + api.radius + grenze + Math.max(Math.abs(kapsel.zA), Math.abs(kapsel.zB));
    const sp = schiffZ.pos;
    const nimm = (art, slot, x, y, z) => {
      // grober Vorfilter in Welt, dann genau lokal
      if (Math.abs(x - sp.x) > vor || Math.abs(y - sp.y) > vor || Math.abs(z - sp.z) > vor) return;
      const idx = lokal(art, slot, schiffZ, raketen, ziele);
      const d = abstandBlase(lok[idx * 3], lok[idx * 3 + 1], lok[idx * 3 + 2]);
      if (d > grenze || n >= MAXZ) return;
      let k = n++;
      while (k > 0 && kD[k - 1] > d) { kArt[k] = kArt[k - 1]; kSlot[k] = kSlot[k - 1]; kD[k] = kD[k - 1]; k--; }
      kArt[k] = art; kSlot[k] = slot; kD[k] = d;
    };
    if (raketen) for (let i = 0; i < raketen.max; i++) if (raketen.zustand[i] === 2) {
      const j = i * 3; nimm(1, i, raketen.pos[j], raketen.pos[j + 1], raketen.pos[j + 2]);
    }
    if (ziele) for (let i = 0; i < ziele.length && 64 + i < MAXZ; i++) if (ziele[i].aktiv) { const p = ziele[i].pos; nimm(2, i, p.x, p.y, p.z); }
    // bestehende Zuweisungen behalten, wenn das Ziel noch Kandidat ist und in Sicht (kein Hin- und Herspringen)
    belegt.fill(0);
    for (let li = 0; li < NL; li++) {
      const l = lafetten[li];
      if (l.zielArt === 0) continue;
      let gefunden = -1;
      for (let k = 0; k < n; k++) if (kArt[k] === l.zielArt && kSlot[k] === l.ziel) { gefunden = k; break; }
      if (gefunden < 0 || belegt[gefunden] >= N.proZiel) { l.ziel = -1; l.zielArt = 0; continue; }
      const idx = l.zielArt === 1 ? l.ziel : 64 + l.ziel;
      if (!sicht(li, lok[idx * 3], lok[idx * 3 + 1], lok[idx * 3 + 2])) { l.ziel = -1; l.zielArt = 0; continue; }
      belegt[gefunden]++;
    }
    // freie Lafetten: nächstes Ziel zuerst, je Ziel die Lafette mit dem kleinsten Schwenkwinkel
    for (let k = 0; k < n; k++) {
      const idx = kArt[k] === 1 ? kSlot[k] : 64 + kSlot[k], px = lok[idx * 3], py = lok[idx * 3 + 1], pz = lok[idx * 3 + 2];
      while (belegt[k] < N.proZiel) {
        let best = -1, bestCos = -2;
        for (let li = 0; li < NL; li++) {
          const l = lafetten[li];
          if (l.zielArt !== 0) continue;
          const dx = px - l.x, dy = py - l.y, dz = pz - l.z, d = Math.hypot(dx, dy, dz) || 1, cn = Math.cos(l.nick);
          const cw = (Math.sin(l.gier) * cn * dx + Math.sin(l.nick) * dy + Math.cos(l.gier) * cn * dz) / d;
          if (cw <= bestCos || !sicht(li, px, py, pz)) continue;
          best = li; bestCos = cw;
        }
        if (best < 0) break;
        lafetten[best].ziel = kSlot[k]; lafetten[best].zielArt = kArt[k]; belegt[k]++;
      }
    }
  }

  /** Fällige Treffer dieses Takts auflösen (Ring-Reihenfolge → deterministisch). */
  function faelligeAufloesen(raketen, ziele, flak, schiffZ) {
    const sp = schiffZ.pos;
    for (let f = 0; f < N.faellig; f++) {
      if (fTakt[f] < 0 || fTakt[f] > takt) continue;
      fTakt[f] = -1; offen--;
      const art = fArt[f], slot = fSlot[f], li = fLi[f];
      let x, y, z;
      if (art === 1) {
        if (raketen.zustand[slot] !== 2 || raketen.alter[slot] !== fKenn[f]) { zaehler.verfallen++; continue; }
        const j = slot * 3; x = raketen.pos[j]; y = raketen.pos[j + 1]; z = raketen.pos[j + 2];
      } else {
        const zl = ziele[slot];
        if (!zl.aktiv || zl.id !== fKenn[f]) { zaehler.verfallen++; continue; }
        x = zl.pos.x; y = zl.pos.y; z = zl.pos.z;
      }
      // in der Blase? (Lokal-Abstand zum Rumpf 0 … R + toleranz)
      v.x = x - sp.x; v.y = y - sp.y; v.z = z - sp.z; zuSchiff(schiffZ, v, w);
      const d = abstandRumpf(kugeln, w.x, w.y, w.z);
      if (d > api.radius + N.toleranz || d < 0) { zaehler.verfallen++; continue; }
      const u = rnd();
      if (art === 1) {
        if (u < fP[f] && !raketen.zaeh[slot]) {
          raketen.zerstoere(slot); zaehler.abfaenge++; ereignis('abfang', x, y, z, li);
          for (const m of lafetten) if (m.zielArt === 1 && m.ziel === slot) { m.ziel = -1; m.zielArt = 0; }
          // übrige Geschosse auf diese Rakete verfallen bei Fälligkeit (Slot leer)
        } else ereignis('stoss', x, y, z, li);
      } else {
        const zl = ziele[slot];
        if (u < N.pJaeger) {
          flak.fremdTreffer(zl, N.jaegerSchaden * (1 - (zl.panzer ?? 0)));
          zaehler.jaegerTreffer++; ereignis('jaeger', x, y, z, li);
        } else ereignis('stoss', x, y, z, li);
      }
    }
  }

  function schritt(dt, schiffZ, raketen, ziele, flak) {
    takt++;
    for (let li = 0; li < NL; li++) { const l = lafetten[li]; l.vorGier = l.gier; l.vorNick = l.nick; }
    if (!api.an || schiffZ.zerstoert) { if (api.an) loslassen(); return; }
    // 'durch': Raketen, die in diesem Schritt (2b) den Rumpf erreicht haben
    const rt = raketen?.treffer;
    if (rt) for (let k = 0; k < rt.length; k++) { zaehler.durch++; ereignis('durch', rt[k].pos.x, rt[k].pos.y, rt[k].pos.z, -1); }
    if (offen) faelligeAufloesen(raketen, ziele, flak, schiffZ);
    // nur rechnen, wenn überhaupt etwas da ist (sonst: kein Zufall, keine Bewegung → bitgleich)
    let etwas = raketen ? raketen.anzahlAktiv > 0 : false;
    if (!etwas && ziele) for (let i = 0; i < ziele.length; i++) if (ziele[i].aktiv) { etwas = true; break; }
    if (!etwas) { for (const l of lafetten) { l.ziel = -1; l.zielArt = 0; } return; }
    // Ziele, die weg sind, sofort loslassen
    for (const l of lafetten) {
      if (l.zielArt === 1 && raketen.zustand[l.ziel] !== 2) { l.ziel = -1; l.zielArt = 0; }
      else if (l.zielArt === 2 && !ziele[l.ziel].aktiv) { l.ziel = -1; l.zielArt = 0; }
    }
    if (raketen) for (let i = 0; i < 64 && i < raketen.max; i++) if (raketen.zustand[i] !== 2) beschossen[i] = 0;
    if (takt % N.zuweisTakte === 0) zuweisen(schiffZ, raketen, ziele);
    const rmax = N.richt * dt;
    for (let li = 0; li < NL; li++) {
      const l = lafetten[li];
      if (l.nachladen > 0 && --l.nachladen === 0) l.magazin = N.magazin;
      if (l.stossUhr > 0) l.stossUhr--;
      if (l.zielArt === 0) continue;
      const idx = lokal(l.zielArt, l.ziel, schiffZ, raketen, ziele), x = lok[idx * 3], y = lok[idx * 3 + 1], z = lok[idx * 3 + 2];
      // Flugzeit des Geschosses und Treffpunkt (Vorhalt, gleichförmig im Schiffsrahmen)
      let tf = Math.hypot(x - l.x, y - l.y, z - l.z) / N.vPdc;
      const qx0 = x + lokV[idx * 3] * tf, qy0 = y + lokV[idx * 3 + 1] * tf, qz0 = z + lokV[idx * 3 + 2] * tf;
      tf = Math.hypot(qx0 - l.x, qy0 - l.y, qz0 - l.z) / N.vPdc; // eine Verfeinerung reicht (Ziel ≪ Geschoss)
      const qx = x + lokV[idx * 3] * tf, qy = y + lokV[idx * 3 + 1] * tf, qz = z + lokV[idx * 3 + 2] * tf;
      // richten (begrenzt) auf den Treffpunkt
      const dx = qx - l.x, dy = qy - l.y, dz = qz - l.z, d = Math.hypot(dx, dy, dz) || 1;
      const gS = Math.atan2(dx, dz), nS = Math.asin(Math.max(-1, Math.min(1, dy / d)));
      let dg = gS - l.gier; dg -= Math.round(dg / (2 * Math.PI)) * 2 * Math.PI;
      const dn = nS - l.nick;
      l.gier += Math.max(-rmax, Math.min(rmax, dg)); l.gier -= Math.round(l.gier / (2 * Math.PI)) * 2 * Math.PI;
      l.nick += Math.max(-rmax, Math.min(rmax, dn));
      // feuern: Treffpunkt in der Blase, Flugzeit nicht zu lang, Rohr steht, Munition da, Vorrat frei
      if (tf > N.flugMax) continue;
      const dq = abstandRumpf(kugeln, qx, qy, qz);
      if (dq > api.radius || dq < 0) continue;
      if (Math.abs(dg) > N.zielFehler + rmax || Math.abs(dn) > N.zielFehler + rmax) continue;
      if (l.stossUhr > 0 || l.magazin <= 0) continue;
      if (l.zielArt === 1 && beschossen[l.ziel] >= N.stoesseJeRakete) continue;
      let f = -1;
      for (let k = 0; k < N.faellig; k++) if (fTakt[k] < 0) { f = k; break; }
      if (f < 0) { zaehler.ringVoll++; continue; }
      const verzug = Math.max(1, Math.round(tf / dt));
      fTakt[f] = takt + verzug; fLi[f] = li; fArt[f] = l.zielArt; fSlot[f] = l.ziel;
      fKenn[f] = l.zielArt === 1 ? raketen.alter[l.ziel] + verzug : ziele[l.ziel].id;
      fP[f] = Math.min(N.pMax, N.pRef * Math.pow(N.dRef / Math.max(1, tf * N.vPdc), N.pExp));
      offen++;
      if (l.zielArt === 1) beschossen[l.ziel]++;
      l.stossUhr = N.stossAbstand; l.stoesse++; zaehler.stoesse++;
      if (--l.magazin <= 0) l.nachladen = N.nachladen;
    }
  }

  function zuruecksetzen() {
    api.an = false; api.radius = N.radius.standard; takt = 0; rnd = zufall(startwert >>> 0);
    for (const l of lafetten) { l.gier = l.vorGier = l.gier0; l.nick = l.vorNick = l.nick0; l.ziel = -1; l.zielArt = 0;
      l.magazin = N.magazin; l.nachladen = 0; l.stossUhr = 0; l.stoesse = 0; }
    for (const e of ereignisse) { e.takt = -1; e.art = ''; e.ort.x = e.ort.y = e.ort.z = 0; e.pdc = -1; }
    for (const k of Object.keys(zaehler)) zaehler[k] = 0;
    beschossen.fill(0); kArt.fill(0); kSlot.fill(0); kD.fill(0); lok.fill(0); lokV.fill(0); lokGueltig.fill(-1); belegt.fill(0);
    fTakt.fill(-1); fLi.fill(0); fArt.fill(0); fSlot.fill(0); fKenn.fill(0); fP.fill(0); offen = 0;
  }

  /** 0 im Grundzustand (aus, Standard-Radius, nie gefeuert, Lafetten in Ruhe). */
  function pruefsumme() {
    let s = (api.an ? 41 : 0) + (api.radius - N.radius.standard) * 0.43 + zaehler.stoesse * 43 + zaehler.abfaenge * 47
      + zaehler.jaegerTreffer * 53 + zaehler.durch * 59 + zaehler.verfallen * 61 + offen * 67;
    for (const l of lafetten) s += (l.gier - l.gier0) * 2.3 + (l.nick - l.nick0) * 2.9 + (l.ziel + 1) * 0.11;
    return s;
  }

  return api;
}
