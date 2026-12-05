// ZWECK: Routen-Monitor des Piloten (R33e, Nutzer: „der Pilot braucht auch noch ein Display mit der Route“). Draufsicht
//        KURS OBEN, Schiff im unteren Drittel (WARUM: der Pilot will sehen, was VOR ihm liegt), Maßstab passt sich der Route
//        an (1,5–30 km). Zeigt Route blau (Schenkel + WP + Endausrichtung), Kontakte orange / Panzerboot gold / Priorität rot,
//        Brocken des Asteroidenfelds grau (rot, wenn sie im Kollisionsschlauch voraus liegen), Fahrtvektor, Kopfzeile mit
//        WP-Nummer, Restweg, Restzeit.
// LIEFERT: erstellePilotRoute({ canvas, gefecht, zentrale }) → { zeichne(zeit) }
// REGEL: liest Sim-Zustand nur; keine neuen Objekte je Bild außer Zeichenketten der Beschriftung.

const F = {
  grund: '#030806', gitter: 'rgba(110, 220, 140, 0.14)', ring: 'rgba(110, 220, 140, 0.35)', text: 'rgba(150, 240, 175, 0.85)',
  route: '#4aa8ff', routeHell: '#9ad0ff', schiff: '#a8ffc0', feind: '#ff9a4a', panzer: '#ffc04a', prio: '#ff2418',
  fels: 'rgba(150, 160, 150, 0.55)', felsGefahr: '#ff4a3a', fahrt: 'rgba(168, 255, 192, 0.8)',
};
const SCHLAUCH = 90; // m: halbe Breite des Kollisionsschlauchs voraus (≈ Schiffsbreite + Sicherheitsabstand)

function rundeSchritt(b) { const roh = b / 3, e = Math.pow(10, Math.floor(Math.log10(roh))); for (const m of [1, 2, 2.5, 5, 10]) if (m * e >= roh) return m * e; return 10 * e; }

export function erstellePilotRoute({ canvas, gefecht, zentrale }) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H * 0.74;
  const bug = { x: 0, z: 1 };
  let bereich = 3000;

  function zeichne(zeit = 0) {
    const z = gefecht.schiff.z, Rt = zentrale.zustand.route, vorgabe = zentrale.zustand.waffen.zielVorgabe;
    // Bugrichtung (waagerecht) aus der Lage: Welt → Bild dreht so, dass der Bug nach oben zeigt
    const q = z.rot, bx = 2 * (q.x * q.z + q.w * q.y), bz = 1 - 2 * (q.x * q.x + q.y * q.y);
    const bl = Math.hypot(bx, bz) || 1; bug.x = bx / bl; bug.z = bz / bl;
    // Bild: oben = Bug, rechts = Steuerbord (−X lokal) — Welt-Versatz (dx, dz) → (u rechts, v vorwärts)
    const proj = (dx, dz, aus) => { aus.u = -(dx * bug.z - dz * bug.x); aus.v = dx * bug.x + dz * bug.z; return aus; };
    // Maßstab: ganze Route (ab angeflogenem Punkt) passt hinein, mindestens 1,5 km, weich nachgeführt
    let weit = 1500;
    if (Rt && Rt.anzahl > Rt.ziel) for (let i = Rt.ziel; i < Rt.anzahl; i++) { const p = Rt.punkte[i]; weit = Math.max(weit, Math.hypot(p.x - z.pos.x, p.z - z.pos.z) * 1.15); }
    bereich += (Math.min(30000, weit) - bereich) * 0.15;
    const k = (H * 0.68) / bereich; // px je m (vorwärts reicht das Bild ~0,68 H)

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = F.grund; ctx.fillRect(0, 0, W, H);
    // Ringe + Raster
    const schritt = rundeSchritt(bereich);
    ctx.strokeStyle = F.gitter; ctx.lineWidth = 1;
    for (let x = cx % (schritt * k); x < W; x += schritt * k) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = cy % (schritt * k); y < H; y += schritt * k) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = F.ring; ctx.fillStyle = F.text; ctx.font = '15px Consolas, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let r = schritt; r <= bereich * 1.5; r += schritt) {
      ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke();
      ctx.fillText(r >= 1000 ? (r / 1000).toString().replace('.', ',') + ' km' : r + ' m', cx + 4, cy - r * k - 9);
    }
    // R38: Flak-Reichweite (live aus der Zentrale)
    { const rwF = zentrale.zustand.waffen.reichweite ?? 2500;
      ctx.setLineDash([10, 6]); ctx.strokeStyle = 'rgba(255, 170, 70, 0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rwF * k, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
      ctx.fillStyle = 'rgba(255, 170, 70, 0.85)'; ctx.fillText('FLAK ' + (rwF / 1000).toFixed(1).replace('.', ',') + ' km', cx + rwF * k * 0.71 + 4, cy - rwF * k * 0.71 - 4); }
    // Kollisionsschlauch voraus (entlang der Fahrt)
    const v = Math.hypot(z.vel.x, z.vel.z), p = {};
    const vx = v > 3 ? z.vel.x / v : bug.x, vz = v > 3 ? z.vel.z / v : bug.z;
    proj(vx, vz, p);
    const sl = Math.min(bereich * 1.4, Math.max(800, v * 40)); // ~40 s voraus
    ctx.fillStyle = 'rgba(168, 255, 192, 0.05)'; ctx.beginPath();
    const nx = -p.v, ny = p.u; // quer
    ctx.moveTo(cx + nx * SCHLAUCH * k, cy - ny * SCHLAUCH * k); ctx.lineTo(cx + (p.u * sl + nx * SCHLAUCH) * k, cy - (p.v * sl + ny * SCHLAUCH) * k);
    ctx.lineTo(cx + (p.u * sl - nx * SCHLAUCH) * k, cy - (p.v * sl - ny * SCHLAUCH) * k); ctx.lineTo(cx - nx * SCHLAUCH * k, cy + ny * SCHLAUCH * k); ctx.fill();
    // Brocken (Asteroidenfeld): grau, rot im Schlauch voraus
    const feld = gefecht.welt?.feld ?? [];
    let gefahr = null;
    for (const f of feld) {
      const dx = f.x - z.pos.x, dz = f.z - z.pos.z;
      if (Math.abs(dx) > bereich * 1.6 || Math.abs(dz) > bereich * 1.6) continue;
      if (Math.abs(f.y - z.pos.y) > f.r + 200) continue; // weit über/unter der Ebene
      proj(dx, dz, p);
      const lang = dx * vx + dz * vz, quer = Math.abs(dx * vz - dz * vx);
      const imWeg = lang > 0 && lang < sl && quer < f.r + SCHLAUCH;
      if (imWeg && (!gefahr || lang < gefahr.lang)) gefahr = { lang, r: f.r };
      ctx.fillStyle = imWeg ? F.felsGefahr : F.fels;
      ctx.beginPath(); ctx.arc(cx + p.u * k, cy - p.v * k, Math.max(2, f.r * k), 0, Math.PI * 2); ctx.fill();
    }
    // Route (blau)
    if (Rt && Rt.anzahl > Rt.ziel) {
      ctx.strokeStyle = F.route; ctx.lineWidth = 3; ctx.setLineDash([14, 8]); ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let i = Rt.ziel; i < Rt.anzahl; i++) { const q2 = Rt.punkte[i]; proj(q2.x - z.pos.x, q2.z - z.pos.z, p); ctx.lineTo(cx + p.u * k, cy - p.v * k); }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.font = 'bold 16px Consolas, monospace';
      for (let i = Rt.ziel; i < Rt.anzahl; i++) {
        const q2 = Rt.punkte[i]; proj(q2.x - z.pos.x, q2.z - z.pos.z, p);
        const x = cx + p.u * k, y = cy - p.v * k, s = i === Rt.ziel ? 10 : 7;
        ctx.fillStyle = i === Rt.ziel ? F.routeHell : F.route;
        ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill();
        ctx.fillText('WP' + (i + 1), x + 12, y - 12);
      }
    }
    // Kontakte
    const ziele = gefecht.zieleAlle ?? gefecht.angreifer.ziele, rs = zentrale.wirkung.sensorReichweite; // R38: + Raketen
    ctx.font = '14px Consolas, monospace';
    for (const g of ziele) {
      if (!g.aktiv) continue;
      const dx = g.pos.x - z.pos.x, dz = g.pos.z - z.pos.z;
      if (Math.hypot(dx, g.pos.y - z.pos.y, dz) > rs) continue;
      proj(dx, dz, p);
      const x = cx + p.u * k, y = cy - p.v * k;
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      const prio = g.id === vorgabe, panzer = g.art === 'panzer' || (g.panzer ?? 0) >= 0.5;
      if (g.art === 'rakete') { // R38: Rakete = gefüllter Pfeil zum Schiff
        const ax = cx - x, ay = cy - y, al = Math.hypot(ax, ay) || 1, ux = ax / al, uy = ay / al, s = 9;
        ctx.fillStyle = '#ff3d6a'; ctx.beginPath(); ctx.moveTo(x + ux * s, y + uy * s); ctx.lineTo(x - ux * s * 0.7 - uy * s * 0.75, y - uy * s * 0.7 + ux * s * 0.75);
        ctx.lineTo(x - ux * s * 0.3, y - uy * s * 0.3); ctx.lineTo(x - ux * s * 0.7 + uy * s * 0.75, y - uy * s * 0.7 - ux * s * 0.75); ctx.closePath(); ctx.fill();
        continue;
      }
      ctx.strokeStyle = ctx.fillStyle = prio ? F.prio : panzer ? F.panzer : F.feind; ctx.lineWidth = prio ? 3 : 2;
      if (panzer) ctx.fillRect(x - 6, y - 6, 12, 12); else { ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y); ctx.closePath(); ctx.stroke(); }
      if (prio) { ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillText(String(g.id).padStart(2, '0'), x + 11, y - 10);
    }
    // Schiff + Fahrtvektor
    proj(z.vel.x, z.vel.z, p);
    ctx.strokeStyle = F.fahrt; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + p.u * 10 * k, cy - p.v * 10 * k); ctx.stroke();
    ctx.fillStyle = 'rgba(120, 255, 160, 0.25)'; ctx.strokeStyle = F.schiff; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx + 9, cy + 12); ctx.lineTo(cx - 9, cy + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Kopfzeile
    ctx.fillStyle = 'rgba(3, 8, 6, 0.8)'; ctx.fillRect(0, 0, W, 34);
    ctx.font = 'bold 18px Consolas, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = F.text;
    ctx.fillText('ROUTE · KURS OBEN', 12, 17);
    ctx.textAlign = 'right';
    if (Rt && Rt.anzahl > 0 && Rt.phase !== 'leer') {
      const rz = Rt.restZeit > 0 ? Math.round(Rt.restZeit) : -1;
      ctx.fillStyle = F.routeHell;
      ctx.fillText('WP ' + Math.min(Rt.ziel + 1, Rt.anzahl) + '/' + Rt.anzahl + ' · REST ' + (Rt.restWeg / 1000).toFixed(2).replace('.', ',') + ' km' +
        (rz >= 0 ? ' · ' + Math.floor(rz / 60) + ':' + String(rz % 60).padStart(2, '0') : '') + (Rt.folgt ? '' : ' · ANGEHALTEN'), W - 12, 17);
    } else { ctx.fillStyle = 'rgba(150, 240, 175, 0.5)'; ctx.fillText('KEINE ROUTE — Kapitän setzt sie am Lagetisch', W - 12, 17); }
    // Kollisionswarnung
    if (gefahr && v > 2) {
      const t = gefahr.lang / v;
      if (t < 30 && Math.floor(zeit * 3) % 2 === 0) {
        ctx.fillStyle = 'rgba(60, 4, 2, 0.85)'; ctx.fillRect(W / 2 - 230, H - 46, 460, 36);
        ctx.fillStyle = F.felsGefahr; ctx.textAlign = 'center'; ctx.font = 'bold 20px Consolas, monospace';
        ctx.fillText('⚠ KOLLISIONSKURS · ' + Math.round(gefahr.lang) + ' m · ' + t.toFixed(0) + ' s', W / 2, H - 28);
      }
    }
  }
  return { zeichne };
}
