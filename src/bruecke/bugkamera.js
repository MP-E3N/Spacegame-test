// ZWECK: Bugkamera für den Piloten (R33e, Nutzer: „ein Display, wo er sehen kann, was sich vor dem Schiff befindet — ggf.
//        wegen Kollisionen“). Rendert die Außenszene (Asteroiden, Gegner, Flak) aus einer Kamera an der Bugspitze in eine
//        Textur auf dem rechten Piloten-Monitor; darüber eine Leinwand-Schicht mit Fadenkreuz, Horizont, Fahrt und
//        Kollisionswarnung (Brocken/Kontakt im Schlauch entlang der Fahrt, mit Zeit bis zum Aufprall).
// LIEFERT: erstelleBugkamera({ bild, gefecht, mesh, takt? }) → { aktualisiere(dt, zeit, hell), leinwand ({ canvas, ctx, tex } für Glitches) }
// REGEL: liest nur. Leistung: eigener Render-Durchgang nur alle 1/takt s und nur in der Brücke (Aufrufer), kleine Auflösung,
//        ohne Nachbearbeitung (direkt renderer.render). Halbfloat-Ziel, damit die Brücke die hellen Werte selbst tonemappt.
import * as THREE from 'three';

const AUFL = { b: 768, h: 342 };
const SCHLAUCH = 90;    // m halbe Breite (wie pilotroute.js)
const VORAUS_S = 40;    // s Vorausschau für die Warnung

export function erstelleBugkamera({ bild, gefecht, mesh, takt = 15 }) {
  // R34: Bildformat folgt dem Monitor (Aufsatz 3:1 statt Haube 2,25:1)
  const p = mesh.geometry?.parameters, format = p?.width && p?.height ? p.width / p.height : AUFL.b / AUFL.h;
  const B = AUFL.b, H0 = Math.round(B / format);
  const ziel = new THREE.WebGLRenderTarget(B, H0, { type: THREE.HalfFloatType, samples: 2 });
  const kam = new THREE.PerspectiveCamera(48 * (AUFL.b / AUFL.h) / format, format, 2, 12000); // gleicher Querwinkel wie vorher
  // Bugspitze aus den Kollisionskugeln (lokal +Z vorn): weitester Punkt nach vorn, etwas über der Mitte
  let vorn = 120, hoch = 10;
  for (const k of gefecht.daten?.kugeln ?? gefecht.welt?.daten?.kugeln ?? []) { vorn = Math.max(vorn, k.z + k.r); hoch = Math.max(hoch, (k.y + k.r) * 0.4); }
  const ort = new THREE.Vector3(0, hoch, vorn + 6), blick = new THREE.Vector3(0, hoch - 30, vorn + 1000);
  const tmp = new THREE.Vector3();

  // Bild-Ebene: die Render-Textur; darüber eine transparente Leinwand (HUD)
  mesh.material.map = ziel.texture; mesh.material.color.setRGB(1, 1, 1); mesh.material.needsUpdate = true;
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.round(1024 / format);
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const hud = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  hud.position.copy(mesh.position); hud.quaternion.copy(mesh.quaternion); hud.scale.copy(mesh.scale);
  hud.translateZ(0.003); hud.renderOrder = 2; mesh.parent?.add(hud);
  let uhr = 0, hudUhr = 0;

  function warnung() {
    const z = gefecht.schiff.z, v = Math.hypot(z.vel.x, z.vel.y, z.vel.z);
    if (v < 2) return null;
    const vx = z.vel.x / v, vy = z.vel.y / v, vz = z.vel.z / v, weit = v * VORAUS_S;
    let best = null;
    const pruefe = (x, y, zz, r, was) => {
      const dx = x - z.pos.x, dy = y - z.pos.y, dz = zz - z.pos.z, lang = dx * vx + dy * vy + dz * vz;
      if (lang <= 0 || lang > weit + r) return;
      const qx = dx - vx * lang, qy = dy - vy * lang, qz = dz - vz * lang;
      if (Math.sqrt(qx * qx + qy * qy + qz * qz) > r + SCHLAUCH) return;
      if (!best || lang < best.lang) best = { lang: Math.max(0, lang - r), t: Math.max(0, lang - r) / v, was };
    };
    for (const f of gefecht.welt?.feld ?? []) pruefe(f.x, f.y, f.z, f.r, 'BROCKEN');
    for (const g of gefecht.angreifer.ziele) if (g.aktiv) pruefe(g.pos.x, g.pos.y, g.pos.z, 20, 'KONTAKT ' + String(g.id).padStart(2, '0'));
    return best;
  }

  function zeichneHud(zeit) {
    const W = canvas.width, H = canvas.height, z = gefecht.schiff.z;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(140, 255, 180, 0.8)'; ctx.fillStyle = 'rgba(140, 255, 180, 0.9)'; ctx.lineWidth = 2;
    // Fadenkreuz (Bugrichtung) + Rahmenecken
    const cx = W / 2, cy = H / 2;
    ctx.beginPath(); ctx.moveTo(cx - 40, cy); ctx.lineTo(cx - 12, cy); ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 40, cy);
    ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 10); ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy + 30); ctx.stroke();
    for (const [x, y, sx, sy] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x, y + sy * 30); ctx.lineTo(x, y); ctx.lineTo(x + sx * 30, y); ctx.stroke();
    }
    ctx.font = 'bold 18px Consolas, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText('BUGKAMERA', 26, 34);
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(Math.hypot(z.vel.x, z.vel.y, z.vel.z)) + ' m/s', W - 26, 34);
    // Fahrtrichtung (wohin das Schiff wirklich fliegt) als Kreis-Marke
    tmp.set(z.vel.x, z.vel.y, z.vel.z);
    if (tmp.lengthSq() > 4) {
      tmp.normalize().multiplyScalar(1000).add(kam.position).project(kam);
      if (tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1) {
        const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.moveTo(x - 18, y); ctx.lineTo(x - 9, y); ctx.moveTo(x + 9, y); ctx.lineTo(x + 18, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 16); ctx.stroke();
      }
    }
    const w = warnung();
    if (w && w.t < 30) {
      const blink = Math.floor(zeit * 3) % 2 === 0;
      ctx.strokeStyle = '#ff3a2a'; ctx.lineWidth = 6; if (blink) ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.fillStyle = 'rgba(60, 4, 2, 0.85)'; ctx.fillRect(W / 2 - 260, H - 66, 520, 46);
      ctx.fillStyle = '#ff4a3a'; ctx.textAlign = 'center'; ctx.font = 'bold 22px Consolas, monospace';
      ctx.fillText('⚠ KOLLISION ' + w.was + ' · ' + Math.round(w.lang) + ' m · ' + w.t.toFixed(0) + ' s', W / 2, H - 43);
    } else {
      ctx.fillStyle = 'rgba(140, 255, 180, 0.6)'; ctx.textAlign = 'center'; ctx.font = '16px Consolas, monospace';
      ctx.fillText('KURS FREI · ' + VORAUS_S + ' s VORAUS', W / 2, H - 30);
    }
    tex.needsUpdate = true;
  }

  function aktualisiere(dt, zeit = 0, hell = 1) {
    mesh.material.color.setScalar(hell); hud.material.opacity = Math.max(0.15, hell);
    if ((hudUhr += dt) >= 1 / 8) { hudUhr = 0; zeichneHud(zeit); }
    if ((uhr += dt) < 1 / takt) return;
    uhr = 0;
    const z = gefecht.schiff.z;
    kam.position.copy(ort).applyQuaternion(z.rot).add(z.pos);
    tmp.copy(blick).applyQuaternion(z.rot).add(z.pos);
    kam.up.set(0, 1, 0).applyQuaternion(z.rot);
    kam.lookAt(tmp); kam.updateMatrixWorld();
    const r = bild.renderer, alt = r.getRenderTarget();
    r.setRenderTarget(ziel); r.render(bild.scene, kam); r.setRenderTarget(alt);
  }
  return { aktualisiere, leinwand: { canvas, ctx, tex }, kamera: kam };
}
