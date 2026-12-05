// ZWECK: Einfache Test-Raketen (Runde 36, Nutzer: „Jäger und neue einfache Test-Raketen … per Test-Knopf als Salve“):
//        eine Salve startet in 1–6 km Abstand, fliegt mit begrenzter Wendigkeit auf einen Rumpfpunkt des Schiffs und
//        richtet beim Einschlag Schaden an. Keine KI, keine Zielauswahl (Raketenboot/KI kommen später).
// LIEFERT: RAKETE (Zahlen) · erstelleRaketen({ startwert }) → { max, anzahlAktiv, aktiv, zustand, pos, vorPos, vel, alter,
//          zaeh, statistik { gestartet, abgefangen, durch, verfehlt }, treffer [{ pos, schaden }], frei(),
//          salve(anzahl, abstand, peilung, hoehe, schiffZ, kugeln) → gesetzte Anzahl, schritt(dt, schiffZ, kugeln),
//          zerstoere(i), zuruecksetzen(), pruefsumme() }
//          Pool in WELT: aktiv (Uint8, 1 = fliegt — für Grafik/Kamera), zustand (Uint8: 0 frei, 1 wartet auf Start, 2 fliegt),
//          pos/vorPos/vel (Float64 ×3), alter (Uint16, Takte seit Start), zaeh (Uint8: 1 = Zünder der Abwehr versagt sicher).
//          statistik.durch = Rumpftreffer (die Rakete kam durch), verfehlt = Lebensdauer abgelaufen.
// R38 (Nutzer: „PDCs entfernen … die Flak soll auch auf Raketen schießen … wird eine Rakete zerstört, eine große
//        Explosion“): ziele[i] = Zielansicht je Pool-Platz { id (ID0 + laufende Nummer), aktiv, art 'rakete', pos, vel,
//        vorPos, r, hp, hpMax, angriff, panzer 0 } — dieselbe Form wie angreifer.ziele, damit Turm-KI und Flak sie wie
//        Jäger behandeln. flakTreffer(liste) zieht den Flak-Schaden ab (ereignisse.treffer, zielId ≥ ID0) → zerstoere(i).
//        Jede Zerstörung schreibt in den Ring explosionen { anzahl, pos (Float64 × 3 × ring) } — Eintrag n bei n % ring.
// REGEL: Simulation — kein DOM, kein Math.random (eigener Zufall, nur bei einer Salve gezogen), fester Schritt, keine
//        neuen Objekte im Schritt. Peilung WELT wie gefecht.befehl spawn (0 = +Z, Richtung (−sin p, 0, cos p)).
//        Der Schaden am Schiff wird nur gemeldet (treffer) — die Gefecht-Welt bucht ihn (wie Angreifer-Treffer).
import { zufall } from '../zufall.js';
import { zuWelt, zuSchiff } from '../ki/schiffsrahmen.js';

export const RAKETE = Object.freeze({
  max: 64,          // Pool: zwei volle Salven (24) + Reserve
  anzahlMax: 24, abstandMin: 1000, abstandMax: 6000, hoeheMax: 6000,
  tempo: 450,       // m/s — WARUM: 7,5 m je Schritt, schnell genug für „kurz vor dem Einschlag“, langsam genug zum Sehen
  wende: 25 * Math.PI / 180, // rad/s — WARUM begrenzt: ein manövrierendes Schiff kann eine Rakete auch verfehlen lassen
  leben: 20,        // s, danach „verfehlt“
  staffel: 2,       // Takte zwischen zwei Starts der Salve (0,15 s)
  streu: 40,        // m: Startpunkte ± streu um den Salvenpunkt
  schaden: 75,      // HP je Einschlag (1,5 % des Bollwerks)
  zaeh: 0.03,       // Anteil der Raketen, deren Abfang sicher misslingt (Zünder/Härtung) — WARUM: nie 100-%-Schutz
  // R38: als Flak-Ziel. WARUM hp 30 (Messung R38, Bollwerk stehend, 7 Salven 8–24 aus verschiedenen Richtungen):
  // hp 20 → 73 % abgefangen, 30 → 60 %, 40 → 30 %, 60 → 9 %. Genau von achtern (Triebwerke) bleibt ein toter Winkel.
  // R38b: hp 40 — WARUM: die Raketen-Killzone (turmziel RAKETE_KZ) richtet Türme ab 1,8 km; mit hp 30 fielen dann 98 %
  // einer 8er-Salve. Mit 40: Sperrfeuer 88/76/57 % (Salve 8/16/24), Zielfeuer 100/99/94 %.
  r: 3, hp: 40, ID0: 1000000, ring: 32,
});

export function erstelleRaketen({ startwert = 505 } = {}) {
  const R = RAKETE, N = R.max, LEBEN = Math.round(R.leben * 60);
  const aktiv = new Uint8Array(N), zustand = new Uint8Array(N), warte = new Uint16Array(N), alter = new Uint16Array(N);
  const zielKugel = new Uint16Array(N), zaeh = new Uint8Array(N);
  const pos = new Float64Array(N * 3), vorPos = new Float64Array(N * 3), vel = new Float64Array(N * 3);
  const statistik = { gestartet: 0, abgefangen: 0, durch: 0, verfehlt: 0 };
  const trefferVorrat = Array.from({ length: N }, () => ({ pos: { x: 0, y: 0, z: 0 }, schaden: 0 }));
  const treffer = [];
  // R38: Zielansicht je Platz (Turm-KI + Flak) und Explosions-Ring
  const ziele = Array.from({ length: N }, () => ({ id: 0, aktiv: false, art: 'rakete', angriff: true, panzer: 0, r: R.r, hp: 0, hpMax: R.hp,
    pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, vorPos: { x: 0, y: 0, z: 0 } }));
  const explosionen = { anzahl: 0, pos: new Float64Array(R.ring * 3) };
  let laufNr = 0;
  const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 }, c = { x: 0, y: 0, z: 0 };
  let rnd = zufall(startwert >>> 0), imPool = 0; // imPool = belegte Plätze (wartend + fliegend)
  const api = {
    max: N, anzahlAktiv: 0, aktiv, zustand, pos, vorPos, vel, alter, zaeh, statistik, treffer, ziele, explosionen,
    frei, salve, schritt, zerstoere, flakTreffer, zuruecksetzen, pruefsumme,
  };

  function frei() { let n = 0; for (let i = 0; i < N; i++) if (!zustand[i]) n++; return n; }

  /** Salve: anzahl Raketen um den Punkt (Abstand waagerecht, Peilung WELT, Höhe) zum Schiff, gestaffelter Start. */
  function salve(anzahl, abstand, peilung, hoehe, schiffZ, kugeln) {
    const p = schiffZ.pos;
    const mx = p.x - Math.sin(peilung) * abstand, my = p.y + hoehe, mz = p.z + Math.cos(peilung) * abstand;
    const nk = Math.max(1, kugeln?.length ?? 1);
    let n = 0;
    for (let i = 0; i < N && n < anzahl; i++) {
      if (zustand[i]) continue;
      const j = i * 3;
      pos[j] = mx + (rnd() - 0.5) * 2 * R.streu; pos[j + 1] = my + (rnd() - 0.5) * 2 * R.streu; pos[j + 2] = mz + (rnd() - 0.5) * 2 * R.streu;
      vorPos[j] = pos[j]; vorPos[j + 1] = pos[j + 1]; vorPos[j + 2] = pos[j + 2];
      zielKugel[i] = Math.min(nk - 1, Math.floor(rnd() * nk));
      zaeh[i] = rnd() < R.zaeh ? 1 : 0;
      // Anfangskurs aufs Schiff
      const dx = p.x - pos[j], dy = p.y - pos[j + 1], dz = p.z - pos[j + 2], d = Math.hypot(dx, dy, dz) || 1;
      vel[j] = dx / d * R.tempo; vel[j + 1] = dy / d * R.tempo; vel[j + 2] = dz / d * R.tempo;
      zustand[i] = 1; imPool++; warte[i] = n * R.staffel; alter[i] = 0; aktiv[i] = 0;
      const zl = ziele[i]; zl.id = R.ID0 + (++laufNr); zl.hp = R.hp; zl.aktiv = false;
      n++;
    }
    return n;
  }

  function beende(i) {
    if (zustand[i] === 2) api.anzahlAktiv--;
    if (zustand[i]) imPool--;
    zustand[i] = 0; aktiv[i] = 0; alter[i] = 0; warte[i] = 0; ziele[i].aktiv = false;
  }

  /** Abgeschossen (Flak): große Explosion am Ort (Ring), Platz frei. */
  function zerstoere(i) {
    if (zustand[i] !== 2) return;
    const e = (explosionen.anzahl % R.ring) * 3, j = i * 3;
    explosionen.pos[e] = pos[j]; explosionen.pos[e + 1] = pos[j + 1]; explosionen.pos[e + 2] = pos[j + 2]; explosionen.anzahl++;
    beende(i); statistik.abgefangen++;
  }

  /** R38: Flak-Treffer (Liste { zielId, schaden }) auf Raketen anwenden — NACH flak.schritt im selben Schritt. */
  function flakTreffer(liste) {
    if (!api.anzahlAktiv) return;
    for (let k = 0; k < liste.length; k++) {
      const t = liste[k];
      if (t.zielId < R.ID0) continue;
      for (let i = 0; i < N; i++) {
        const zl = ziele[i];
        if (!zl.aktiv || zl.id !== t.zielId) continue;
        zl.hp -= t.schaden;
        if (zl.hp <= 0) { zl.hp = 0; zerstoere(i); }
        break;
      }
    }
  }

  /** Zielansicht von Platz i aus dem Pool nachziehen (nur fliegende Raketen sind aktiv). */
  function zielNach(i) {
    const zl = ziele[i], j = i * 3;
    zl.pos.x = pos[j]; zl.pos.y = pos[j + 1]; zl.pos.z = pos[j + 2];
    zl.vorPos.x = vorPos[j]; zl.vorPos.y = vorPos[j + 1]; zl.vorPos.z = vorPos[j + 2];
    zl.vel.x = vel[j]; zl.vel.y = vel[j + 1]; zl.vel.z = vel[j + 2];
    zl.aktiv = zustand[i] === 2;
  }

  function schritt(dt, schiffZ, kugeln) {
    treffer.length = 0;
    if (!imPool) return; // kein Platz belegt: nichts zu tun (Grundzustand)
    const sp = schiffZ.pos, sv = schiffZ.vel, wmax = R.wende * dt;
    for (let i = 0; i < N; i++) {
      const zs = zustand[i];
      if (!zs) continue;
      const j = i * 3;
      if (zs === 1) {
        if (warte[i] > 0) { warte[i]--; continue; }
        zustand[i] = 2; aktiv[i] = 1; api.anzahlAktiv++; statistik.gestartet++;
      }
      vorPos[j] = pos[j]; vorPos[j + 1] = pos[j + 1]; vorPos[j + 2] = pos[j + 2];
      // Zielpunkt: Rumpfkugel-Mitte in Welt, mit Vorhalt auf das Schiffstempo
      const k = kugeln?.[zielKugel[i]];
      a.x = k ? k.x : 0; a.y = k ? k.y : 0; a.z = k ? k.z : 0;
      zuWelt(schiffZ, a, b);
      let tx = sp.x + b.x - pos[j], ty = sp.y + b.y - pos[j + 1], tz = sp.z + b.z - pos[j + 2];
      const flug = Math.hypot(tx, ty, tz) / R.tempo;
      tx += sv.x * flug; ty += sv.y * flug; tz += sv.z * flug;
      const td = Math.hypot(tx, ty, tz) || 1;
      // Kurs um höchstens wmax zum Ziel drehen
      const vx = vel[j] / R.tempo, vy = vel[j + 1] / R.tempo, vz = vel[j + 2] / R.tempo;
      const ux = tx / td, uy = ty / td, uz = tz / td;
      const cw = Math.max(-1, Math.min(1, vx * ux + vy * uy + vz * uz)), w = Math.acos(cw);
      let nx = ux, ny = uy, nz = uz;
      if (w > wmax) {
        // senkrechter Anteil von u zu v, normiert → v·cos + s·sin
        let sx = ux - vx * cw, sy = uy - vy * cw, sz = uz - vz * cw;
        const sl = Math.hypot(sx, sy, sz);
        if (sl > 1e-9) { sx /= sl; sy /= sl; sz /= sl; const co = Math.cos(wmax), si = Math.sin(wmax);
          nx = vx * co + sx * si; ny = vy * co + sy * si; nz = vz * co + sz * si; }
        else { nx = vx; ny = vy; nz = vz; } // genau entgegen: weiterfliegen, Kurve folgt im nächsten Schritt nicht nötig
      }
      vel[j] = nx * R.tempo; vel[j + 1] = ny * R.tempo; vel[j + 2] = nz * R.tempo;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      alter[i]++;
      // Rumpftreffer: Strecke in RELATIVBEWEGUNG gegen die Rumpfkugeln (Schiffs-Lokal) — WARUM Strecke: 7,5 m je Schritt
      a.x = pos[j] - sp.x; a.y = pos[j + 1] - sp.y; a.z = pos[j + 2] - sp.z;
      zuSchiff(schiffZ, a, b); // Ende lokal
      c.x = (vel[j] - sv.x) * dt; c.y = (vel[j + 1] - sv.y) * dt; c.z = (vel[j + 2] - sv.z) * dt;
      zuSchiff(schiffZ, c, a); // Weg lokal
      const t = kugeln ? streckeKugeln(b.x - a.x, b.y - a.y, b.z - a.z, a.x, a.y, a.z, kugeln) : -1;
      if (t >= 0) {
        const tr = trefferVorrat[i];
        tr.pos.x = vorPos[j] + (pos[j] - vorPos[j]) * t; tr.pos.y = vorPos[j + 1] + (pos[j + 1] - vorPos[j + 1]) * t;
        tr.pos.z = vorPos[j + 2] + (pos[j + 2] - vorPos[j + 2]) * t;
        tr.schaden = R.schaden; treffer.push(tr);
        beende(i); statistik.durch++;
        continue;
      }
      if (alter[i] >= LEBEN) { beende(i); statistik.verfehlt++; continue; }
      zielNach(i);
    }
  }

  function zuruecksetzen() {
    aktiv.fill(0); zustand.fill(0); warte.fill(0); alter.fill(0); zielKugel.fill(0); zaeh.fill(0);
    pos.fill(0); vorPos.fill(0); vel.fill(0);
    for (const k of Object.keys(statistik)) statistik[k] = 0;
    for (const t of trefferVorrat) { t.pos.x = t.pos.y = t.pos.z = 0; t.schaden = 0; }
    treffer.length = 0; api.anzahlAktiv = 0; imPool = 0; laufNr = 0;
    for (const zl of ziele) { zl.id = 0; zl.aktiv = false; zl.hp = 0; zl.pos.x = zl.pos.y = zl.pos.z = 0; zl.vel.x = zl.vel.y = zl.vel.z = 0; zl.vorPos.x = zl.vorPos.y = zl.vorPos.z = 0; }
    explosionen.anzahl = 0; explosionen.pos.fill(0);
    rnd = zufall(startwert >>> 0);
  }

  /** 0 im Grundzustand (nie eine Salve). */
  function pruefsumme() {
    let s = statistik.gestartet * 31 + statistik.abgefangen * 37 + statistik.durch * 41 + statistik.verfehlt * 43;
    for (let i = 0; i < N; i++) {
      if (!zustand[i]) continue;
      const j = i * 3;
      s += zustand[i] * 3 + pos[j] * 0.3 + pos[j + 1] * 0.5 + pos[j + 2] * 0.7;
    }
    return s;
  }

  return api;
}

/** Strecke s0 + t·d (t ∈ [0,1]) gegen Kugeln → kleinstes t des Eintritts oder −1. */
function streckeKugeln(x0, y0, z0, dx, dy, dz, kugeln) {
  const dd = dx * dx + dy * dy + dz * dz;
  let best = -1;
  for (let k = 0; k < kugeln.length; k++) {
    const q = kugeln[k], fx = x0 - q.x, fy = y0 - q.y, fz = z0 - q.z;
    const cc = fx * fx + fy * fy + fz * fz - q.r * q.r;
    if (cc <= 0) return 0; // Start schon drin
    if (dd < 1e-12) continue;
    const bb = fx * dx + fy * dy + fz * dz, disk = bb * bb - dd * cc;
    if (disk < 0) continue;
    const t = (-bb - Math.sqrt(disk)) / dd;
    if (t >= 0 && t <= 1 && (best < 0 || t < best)) best = t;
  }
  return best;
}
