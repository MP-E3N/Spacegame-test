// ZWECK: Abwehrblase (Runde 36, Nutzer: „eine unsichtbare Blase, die das Schiff umschließt, und auf deren Oberfläche dann
//        Flak-Explosionen erzeugt werden, wenn ein Objekt zu nahe kommt … reine Verteidigung … kein 100-%iger Schutz“).
//        Kleine Nahabwehr-Lafetten („NB-PDC“, E-R36-3 Variante A — die 10 Gatling-Türme bleiben unberührt) richten sich auf
//        Raketen und Jäger, die die Blase erreichen, und feuern kurze Stöße. Jeder Stoß ist ein Wurf: Rakete zerstört bzw.
//        Jäger beschädigt. Der Ort jedes Stoßes liegt AUF der Blasen-Oberfläche (dort zeichnet die Grafik die Explosion).
// BLASE (E-R36-2): Kapsel um die Rumpfkugeln, Achse = Schiffs-Z von zA bis zB, Kernradius rKern (so gewählt, dass die Kapsel
//        mit Radius rKern die Kugeln seitlich und an den Spitzen umschließt). Blase = Kapsel mit Radius rKern + R,
//        R = Abstand vom Rumpf (Regler 80–250 m, Standard 120). WARUM Kapsel statt Kugel um die Mitte: das Bollwerk ist
//        255 m lang — eine Kugel mit 120 m Radius läge an Bug und Heck im Rumpf.
// NIE 100 % (Nutzer): Sättigung (ein Ziel je Lafette, höchstens proZiel Lafetten je Ziel, Umschwenken kostet Zeit),
//        Totwinkel (Sicht gegen die Rumpfkugeln und den eigenen Deck-Halbraum), Magazin + Nachladen, schmales Feuerfenster
//        um die Blasen-Oberfläche (vorlauf außen, tiefe innen), dazu „zähe“ Raketen (raketen.zaeh, ~3 %).
// LIEFERT: NAHABWEHR (Zahlen) · nahabwehrLafetten(daten, hoehe?) → [{ x, y, z, ny }] · kapselAus(kugeln) → { zA, zB, rKern }
//          · erstelleNahabwehr({ startwert, daten, hoehe? }) → { an, radius, kapsel, lafetten, ereignisse, zaehler,
//          setzeAn(b), setzeRadius(m), schritt(dt, schiffZ, raketen, ziele, flak), abstandBlase(xLokal, yLokal, zLokal),
//          zuruecksetzen(), pruefsumme() }
//          lafetten[i] = { x, y, z (Schiffs-Lokal, Drehpunkt), ny (+1 oben, −1 unten), gier, nick, vorGier, vorNick
//            (Schiffs-Rahmen: gier 0 = +Z, gier > 0 zu +X, nick > 0 nach +Y), ziel (Slot, −1 = keins), zielArt (0 keins,
//            1 Rakete, 2 Jäger), magazin, nachladen (Takte), stoesse }
//          ereignisse = Ring mit NAHABWEHR.ring Einträgen { takt, art ('stoss' | 'abfang' | 'jaeger' | 'durch'), ort (WELT,
//            auf der Blase), pdc (Lafette, −1 bei 'durch') }; zaehler.ereignisse = Gesamtzahl geschrieben → Eintrag n liegt
//            bei ereignisse[n % ring]. zaehler = { ereignisse, stoesse, abfaenge, jaegerTreffer, durch }.
//          'stoss' = Stoß ohne Wirkung, 'abfang' = Rakete zerstört, 'jaeger' = Jäger getroffen, 'durch' = Rakete hat das
//          Feuerfenster nach innen verlassen (Info, sie kann noch verfehlen).
// REGEL: Simulation — kein DOM, kein Math.random (eigener Zufall START.nahabwehr, gewürfelt NUR bei einem Stoß), fester
//        Schritt, keine neuen Objekte im Schritt. Grundwert AUS. Aus oder Wrack → nichts (kein Wurf, keine Ereignisse).
//        Jäger-Schaden geht über flak.fremdTreffer() in flak.ereignisse.treffer (die Angreifer verbuchen ihn im nächsten
//        Schritt wie Flak-Schaden) → schritt() NACH flak.schritt aufrufen. Panzerung: Schaden × (1 − ziel.panzer).
//        „Feuer halt“ schaltet die Blase nicht ab (E-R36-4: selbsttätige Verteidigung).
import { zufall } from '../zufall.js';
import { zuWelt, zuSchiff } from '../ki/schiffsrahmen.js';
import { fusspunkt, alleTeile } from '../schiffe/rumpf.js';

export const NAHABWEHR = Object.freeze({
  radius: Object.freeze({ min: 80, max: 250, standard: 120 }),
  ring: 128,
  vorlauf: 80,         // m außerhalb der Blase: ab hier fliegen die Stöße (Explosion trotzdem AUF der Blase)
  tiefe: 30,           // m innerhalb: danach gilt das Ziel als durch
  zuweisRand: 400,     // m außerhalb der Blase: ab hier richten sich Lafetten auf das Ziel ein (Vorlauf zum Schwenken)
  zuweisTakte: 6,      // Zuweisung alle 0,1 s neu (Leistung)
  richt: Math.PI,      // rad/s (180°/s, kleine Lafette)
  zielFehler: 0.12,    // rad: Feuer erst, wenn das Rohr so genau steht
  stossAbstand: 4,     // Takte zwischen zwei Stößen einer Lafette (0,1 s)
  magazin: 30, nachladen: 120, // Stöße, Takte (2 s)
  proZiel: 3,          // höchstens so viele Lafetten auf ein Ziel — WARUM: Sättigung, nie alle auf eine Rakete
  pRakete: 0.22,        // Wurf je Stoß gegen eine Rakete (abgestimmt: Salve 4 → 70–85 %, tests/nahabwehr.mjs)
  pJaeger: 0.5, jaegerSchaden: 12, // Wurf je Stoß gegen einen Jäger, Schaden (× (1 − panzer))
  sichtSchrumpf: 1,    // m: Rumpfkugeln für den Sichttest verkleinert (sie sind bewusst eher zu groß)
  deckHalbraum: -0.15, // cos-Grenze zum Deck-Normalenvektor: nicht durch das eigene Deck schießen
  sockel: 1.6,         // m Drehpunkt über dem Deck
});
const MAXZ = 128; // Kandidaten je Zuweisung (Raketen 64 + Angreifer-Plätze)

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
  const zaehler = { ereignisse: 0, stoesse: 0, abfaenge: 0, jaegerTreffer: 0, durch: 0 };
  // Arbeitsfelder (fest): lokale Lagen der Kandidaten, Fenster-Zustand der Raketen
  const kArt = new Uint8Array(MAXZ), kSlot = new Int16Array(MAXZ), kD = new Float64Array(MAXZ);
  const lok = new Float64Array(MAXZ * 3); // Lokal-Lage je Kandidat (Index = Art 1: Slot, Art 2: 64 + Slot)
  const lokGueltig = new Int32Array(MAXZ).fill(-1); // Takt, für den lok gilt
  const drin = new Uint8Array(MAXZ); // Rakete war schon im Fenster/innen (für 'durch')
  const belegt = new Uint8Array(MAXZ);
  const v = { x: 0, y: 0, z: 0 }, w = { x: 0, y: 0, z: 0 };
  let rnd = zufall(startwert >>> 0), takt = 0;
  const api = { an: false, radius: N.radius.standard, kapsel, lafetten, ereignisse, zaehler,
    setzeAn, setzeRadius, schritt, abstandBlase, zuruecksetzen, pruefsumme };

  function setzeAn(b) { api.an = !!b; if (!api.an) loslassen(); }
  function setzeRadius(m) { api.radius = Math.max(N.radius.min, Math.min(N.radius.max, m)); }
  function loslassen() { for (const l of lafetten) { l.ziel = -1; l.zielArt = 0; } drin.fill(0); }

  /** Abstand eines Schiffs-Lokal-Punkts zur Blasen-Oberfläche (> 0 außen). */
  function abstandBlase(x, y, z) {
    const zc = Math.max(kapsel.zA, Math.min(kapsel.zB, z));
    return Math.hypot(x, y, z - zc) - kapsel.rKern - api.radius;
  }

  /** Lokal-Lage des Kandidaten (Art, Slot) → lok[idx*3]; idx = Art 1: slot, Art 2: 64 + slot. */
  function lokal(art, slot, schiffZ, raketen, ziele) {
    const idx = art === 1 ? slot : 64 + slot;
    if (lokGueltig[idx] === takt) return idx;
    const sp = schiffZ.pos;
    if (art === 1) { const j = slot * 3; v.x = raketen.pos[j] - sp.x; v.y = raketen.pos[j + 1] - sp.y; v.z = raketen.pos[j + 2] - sp.z; }
    else { const p = ziele[slot].pos; v.x = p.x - sp.x; v.y = p.y - sp.y; v.z = p.z - sp.z; }
    zuSchiff(schiffZ, v, w);
    lok[idx * 3] = w.x; lok[idx * 3 + 1] = w.y; lok[idx * 3 + 2] = w.z; lokGueltig[idx] = takt;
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

  function ereignis(art, ortLokal, pdc, schiffZ) {
    const e = ereignisse[zaehler.ereignisse % N.ring];
    e.takt = takt; e.art = art; e.pdc = pdc;
    zuWelt(schiffZ, ortLokal, e.ort);
    e.ort.x += schiffZ.pos.x; e.ort.y += schiffZ.pos.y; e.ort.z += schiffZ.pos.z;
    zaehler.ereignisse++;
  }

  /** Lokal-Punkt (x, y, z) auf die Blasen-Oberfläche projizieren → v. */
  function aufBlase(x, y, z) {
    const zc = Math.max(kapsel.zA, Math.min(kapsel.zB, z));
    const dx = x, dy = y, dz = z - zc, d = Math.hypot(dx, dy, dz) || 1, R = kapsel.rKern + api.radius;
    v.x = dx / d * R; v.y = dy / d * R; v.z = zc + dz / d * R;
    return v;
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
      if (d > grenze || d < -N.tiefe || n >= MAXZ) return;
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

  function schritt(dt, schiffZ, raketen, ziele, flak) {
    takt++;
    for (let li = 0; li < NL; li++) { const l = lafetten[li]; l.vorGier = l.gier; l.vorNick = l.nick; }
    if (!api.an || schiffZ.zerstoert) { if (api.an) loslassen(); return; }
    // nur rechnen, wenn überhaupt etwas da ist (sonst: kein Zufall, keine Bewegung → bitgleich)
    let etwas = raketen ? raketen.anzahlAktiv > 0 : false;
    if (!etwas && ziele) for (let i = 0; i < ziele.length; i++) if (ziele[i].aktiv) { etwas = true; break; }
    if (!etwas) { for (const l of lafetten) { l.ziel = -1; l.zielArt = 0; } return; }
    // Ziele, die weg sind, sofort loslassen
    for (const l of lafetten) {
      if (l.zielArt === 1 && raketen.zustand[l.ziel] !== 2) { l.ziel = -1; l.zielArt = 0; }
      else if (l.zielArt === 2 && !ziele[l.ziel].aktiv) { l.ziel = -1; l.zielArt = 0; }
    }
    if (takt % N.zuweisTakte === 0) zuweisen(schiffZ, raketen, ziele);
    // 'durch': Rakete verlässt das Feuerfenster nach innen
    if (raketen) for (let i = 0; i < raketen.max; i++) {
      if (raketen.zustand[i] !== 2) { drin[i] = 0; continue; }
      if (drin[i] === 2) continue;
      const j = i * 3, sp = schiffZ.pos;
      if (Math.abs(raketen.pos[j] - sp.x) + Math.abs(raketen.pos[j + 1] - sp.y) + Math.abs(raketen.pos[j + 2] - sp.z) > 3 * (kapsel.rKern + api.radius + N.vorlauf) + Math.abs(kapsel.zA) + Math.abs(kapsel.zB)) continue;
      const idx = lokal(1, i, schiffZ, raketen, ziele), x = lok[idx * 3], y = lok[idx * 3 + 1], z = lok[idx * 3 + 2];
      const d = abstandBlase(x, y, z);
      if (d <= N.vorlauf) drin[i] = 1;
      if (d < -N.tiefe && drin[i] === 1) { drin[i] = 2; zaehler.durch++; ereignis('durch', aufBlase(x, y, z), -1, schiffZ); }
    }
    const rmax = N.richt * dt;
    for (let li = 0; li < NL; li++) {
      const l = lafetten[li];
      if (l.nachladen > 0 && --l.nachladen === 0) l.magazin = N.magazin;
      if (l.stossUhr > 0) l.stossUhr--;
      if (l.zielArt === 0) continue;
      const idx = lokal(l.zielArt, l.ziel, schiffZ, raketen, ziele), x = lok[idx * 3], y = lok[idx * 3 + 1], z = lok[idx * 3 + 2];
      // richten (begrenzt)
      const dx = x - l.x, dy = y - l.y, dz = z - l.z, d = Math.hypot(dx, dy, dz) || 1;
      const gS = Math.atan2(dx, dz), nS = Math.asin(Math.max(-1, Math.min(1, dy / d)));
      let dg = gS - l.gier; dg -= Math.round(dg / (2 * Math.PI)) * 2 * Math.PI;
      const dn = nS - l.nick;
      l.gier += Math.max(-rmax, Math.min(rmax, dg)); l.gier -= Math.round(l.gier / (2 * Math.PI)) * 2 * Math.PI;
      l.nick += Math.max(-rmax, Math.min(rmax, dn));
      // feuern: im Fenster, Rohr steht, Munition da
      const db = abstandBlase(x, y, z);
      if (db > N.vorlauf || db < -N.tiefe) continue;
      if (Math.abs(dg) > N.zielFehler + rmax || Math.abs(dn) > N.zielFehler + rmax) continue;
      if (l.stossUhr > 0 || l.magazin <= 0) continue;
      l.stossUhr = N.stossAbstand; l.stoesse++; zaehler.stoesse++;
      if (--l.magazin <= 0) l.nachladen = N.nachladen;
      const u = rnd(), ort = aufBlase(x, y, z);
      if (l.zielArt === 1) {
        const i = l.ziel;
        if (u < N.pRakete && !raketen.zaeh[i]) {
          raketen.zerstoere(i); zaehler.abfaenge++; ereignis('abfang', ort, li, schiffZ);
          for (const m of lafetten) if (m.zielArt === 1 && m.ziel === i) { m.ziel = -1; m.zielArt = 0; }
        } else ereignis('stoss', ort, li, schiffZ);
      } else {
        const zl = ziele[l.ziel];
        if (u < N.pJaeger) {
          flak.fremdTreffer(zl, N.jaegerSchaden * (1 - (zl.panzer ?? 0)));
          zaehler.jaegerTreffer++; ereignis('jaeger', ort, li, schiffZ);
        } else ereignis('stoss', ort, li, schiffZ);
      }
    }
  }

  function zuruecksetzen() {
    api.an = false; api.radius = N.radius.standard; takt = 0; rnd = zufall(startwert >>> 0);
    for (const l of lafetten) { l.gier = l.vorGier = l.gier0; l.nick = l.vorNick = l.nick0; l.ziel = -1; l.zielArt = 0;
      l.magazin = N.magazin; l.nachladen = 0; l.stossUhr = 0; l.stoesse = 0; }
    for (const e of ereignisse) { e.takt = -1; e.art = ''; e.ort.x = e.ort.y = e.ort.z = 0; e.pdc = -1; }
    for (const k of Object.keys(zaehler)) zaehler[k] = 0;
    kArt.fill(0); kSlot.fill(0); kD.fill(0); lok.fill(0); lokGueltig.fill(-1); drin.fill(0); belegt.fill(0);
  }

  /** 0 im Grundzustand (aus, Standard-Radius, nie gefeuert, Lafetten in Ruhe). */
  function pruefsumme() {
    let s = (api.an ? 41 : 0) + (api.radius - N.radius.standard) * 0.43 + zaehler.stoesse * 43 + zaehler.abfaenge * 47
      + zaehler.jaegerTreffer * 53 + zaehler.durch * 59;
    for (const l of lafetten) s += (l.gier - l.gier0) * 2.3 + (l.nick - l.nick0) * 2.9 + (l.ziel + 1) * 0.11;
    return s;
  }

  return api;
}
