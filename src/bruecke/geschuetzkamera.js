// ZWECK: Geschützkamera am Waffen-Pult (R34, Nutzer: „ein neuer Bildschirm, über den man ein Geschütz auswählen und manuell
//        feuern kann, mit entsprechendem HUD auf dem Display“). Rendert die Außenszene aus dem gewählten Turm (Kamera hängt an
//        der Wiege des Turm-Modells, schaut längs der Rohre) und legt ein Visier-HUD darüber.
//        Bedienung (Nutzer-Entscheidung B a, Protokoll R34): Turm auf dem Feuerleit-Schirm wählen → Klick auf diesen Schirm
//        (oder H) = HANDSTEUERUNG. Maus über dem Schirm zeigt, wohin der Turm dreht (Welt-Richtung durch den Zeiger, der Turm
//        folgt mit seinem Richttempo); linke Maustaste halten = Feuer; Rad = Zünder-Entfernung (AUTO, sobald ein Ziel nahe am
//        Visier liegt); Rechtsklick oder H = zurück zur Automatik. Tasten zusätzlich: Leertaste = Feuer, ← / → = Turm wechseln.
// LIEFERT: erstelleGeschuetzkamera({ bild, gefecht, zentrale, mesh, turmModell(i), sende, turmWahl (Set), meldung, takt? })
//          → { aktualisiere(dt, zeit, hell, sichtbar), maus(art, u, v, taste, mods) → bool, rad(deltaY) → bool,
//              taste(code, art) → bool, waehle(i | null), get turm, leinwand, kamera }
//          art = 'bewegung' | 'druck' | 'los'. u, v = UV auf dem Schirm (0..1, v = 1 oben).
// REGEL: liest nur; Befehle über sende() (waffen.hand / waffen.richten, Schnittstelle E-R34-1). Richtung in WELT (der Turm hält
//        sie, auch wenn das Schiff dreht). Sendet Drücken/Loslassen sofort, beim Halten ≥ 2 Hz (Totmann der Sim), sonst ≤ 20 Hz
//        und nur bei Änderung. Leistung: Render-Durchgang 15 Hz nur, wenn sichtbar (Waffen-Posten oder Hand aktiv), sonst 2 Hz.
import * as THREE from 'three';

const AUFL = { b: 896, h: 504 };
const FOV = { weit: 34, tele: 12 };
const SENDE = { min: 1 / 20, halten: 0.4 };   // s: frühestens / spätestens wieder (beim Halten)
const ZUENDER = { min: 200, max: 6000, start: 1500, auto: 4 * Math.PI / 180 }; // m; auto = Visier-Nähe (rad)
const GRUEN = 'rgba(140, 255, 180, 0.92)', MATT = 'rgba(140, 255, 180, 0.55)', ROT = '#ff4a3a', BERN = '#ffc04a';

export function erstelleGeschuetzkamera({ bild, gefecht, zentrale, mesh, turmModell, sende, turmWahl = null, meldung = () => {}, takt = 15 }) {
  const ziel = new THREE.WebGLRenderTarget(AUFL.b, AUFL.h, { type: THREE.HalfFloatType, samples: 2 });
  const kam = new THREE.PerspectiveCamera(FOV.weit, AUFL.b / AUFL.h, 1, 12000);
  const ndc = new THREE.Vector2(), strahl = new THREE.Raycaster(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const qDreh = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const richtung = new THREE.Vector3(0, 0, 1);  // gewünschte Rohrrichtung (Welt)
  let turm = -1, vorschau = 0, feuer = false, zuender = ZUENDER.start, zuenderAuto = true, tele = false;
  let uhr = 0, hudUhr = 0, sendeUhr = 0, geaendert = false, maus = null, zielInfo = null;

  mesh.material.map = ziel.texture; mesh.material.color.setRGB(1, 1, 1); mesh.material.needsUpdate = true;
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 576;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const hud = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  hud.position.copy(mesh.position); hud.quaternion.copy(mesh.quaternion); hud.scale.copy(mesh.scale);
  hud.translateZ(0.003); hud.renderOrder = 2; mesh.parent?.add(hud);

  const anzahl = () => gefecht.flak.tuerme.length;
  const stumm = new Set((gefecht.stumm ?? []).map((s) => s.index));
  const nutzbar = (i) => i >= 0 && i < anzahl() && !stumm.has(i);
  const typName = (i) => { const l = gefecht.lafetten[i]; return l?.typ === 'schwer' ? 'HAUPTBATTERIE' : l?.typ === 'zerleger' ? 'ZERLEGER' : l?.typ === 'schrot' ? 'SCHROT' : 'FLAK'; };
  const nr = (i) => String(i).padStart(2, '0');

  /** Kameralage aus dem Turm-Modell: Mitte der Mündungen, etwas darüber, Blick längs Wiege +Z. */
  function setzeKamera(i) {
    const m = turmModell?.(i);
    if (!m) return false;
    m.wiege.updateWorldMatrix(true, false);
    tmp.set(0, 0, 0);
    for (const o of m.muendungen) { o.getWorldPosition(tmp2); tmp.add(tmp2); }
    if (m.muendungen.length) tmp.multiplyScalar(1 / m.muendungen.length); else m.wiege.getWorldPosition(tmp);
    m.wiege.getWorldQuaternion(kam.quaternion);
    kam.quaternion.multiply(qDreh);                      // Three-Kamera schaut nach −Z, die Rohre zeigen nach +Z
    tmp2.set(0, 1.2, 0).applyQuaternion(kam.quaternion);  // Visier über den Rohren
    kam.position.copy(tmp).add(tmp2);
    kam.updateMatrixWorld();
    return true;
  }

  function schicke(art, felder) { return sende({ station: 'waffen', art, ...felder }); }
  function sendeRichten() {
    sendeUhr = 0; geaendert = false;
    schicke('richten', { rx: richtung.x, ry: richtung.y, rz: richtung.z, feuer, zuender: Math.round(zuender) });
  }

  function waehle(i) {
    if (i === null || i < 0) {
      if (turm >= 0) { feuer = false; sendeRichten(); schicke('hand', { turm: null }); meldung('Turm ' + nr(turm) + ' zurück auf AUTOMATIK'); }
      turm = -1; return true;
    }
    if (!nutzbar(i)) { meldung('Turm ' + nr(i) + ' ist stumm — nicht wählbar'); return false; }
    const r = schicke('hand', { turm: i });
    if (r && r.ok === false) { meldung('Handsteuerung abgelehnt: ' + (r.grund ?? '')); return false; }
    turm = i; vorschau = i; feuer = false;
    // Start-Richtung = wohin das Rohr gerade zeigt (kein Ruck beim Übernehmen)
    if (setzeKamera(i)) kam.getWorldDirection(richtung);
    sendeRichten();
    meldung('HANDSTEUERUNG Turm ' + nr(i) + ' (' + typName(i) + ') — Maus richtet, Taste halten = Feuer, Rechtsklick = Automatik');
    return true;
  }
  /** Erster gewählter Turm (Feuerleit-Schirm), sonst der zuletzt gezeigte. */
  function vorschlag() {
    if (turmWahl) for (const i of turmWahl) if (nutzbar(i)) return i;
    return nutzbar(vorschau) ? vorschau : 0;
  }
  function weiter(d) {
    const n = anzahl(); if (!n) return;
    let i = turm >= 0 ? turm : vorschau;
    for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (nutzbar(i)) break; }
    if (turm >= 0) waehle(i); else vorschau = i;
  }

  /** Zeiger (UV) → Welt-Richtung durch die aktuelle Turmkamera. */
  function zielAus(u, v) {
    ndc.set(u * 2 - 1, v * 2 - 1);
    strahl.setFromCamera(ndc, kam);
    richtung.copy(strahl.ray.direction).normalize();
    geaendert = true;
  }

  function maus_(art, u, v, taste) {
    if (art === 'bewegung') { maus = u === null ? null : { u, v }; if (turm >= 0 && u !== null) zielAus(u, v); return turm >= 0; }
    if (art === 'druck') {
      if (taste === 2) { if (turm >= 0) waehle(null); return true; }
      if (taste !== 0) return false;
      if (turm < 0) { waehle(vorschlag()); return true; }
      if (u !== null) zielAus(u, v);
      feuer = true; sendeRichten(); return true;
    }
    if (art === 'los') { if (feuer) { feuer = false; sendeRichten(); } return turm >= 0; }
    return false;
  }
  function rad(deltaY, umschalt = false) {
    if (umschalt) { tele = deltaY < 0; kam.fov = tele ? FOV.tele : FOV.weit; kam.updateProjectionMatrix(); return true; }
    zuenderAuto = false;
    zuender = Math.max(ZUENDER.min, Math.min(ZUENDER.max, zuender * Math.exp(-deltaY * 0.0012)));
    geaendert = true; return true;
  }
  function taste(code, art = 'keydown') {
    if (code === 'Space') { if (turm < 0) return false; const neu = art === 'keydown'; if (neu !== feuer) { feuer = neu; sendeRichten(); } return true; }
    if (art !== 'keydown') return false;
    if (code === 'KeyH') { waehle(turm >= 0 ? null : vorschlag()); return true; }
    if (code === 'ArrowLeft' || code === 'ArrowRight') { weiter(code === 'ArrowLeft' ? -1 : 1); return true; }
    if (code === 'KeyZ' || code === 'KeyY') { rad(tele ? 1 : -1, true); return true; } // Tele umschalten (dt. Tastatur: Y)
    return false;
  }

  /** Ziel am nächsten zum Visier: Vorhaltepunkt (Welt) + Entfernung. Vorgabe des Kapitäns zuerst. */
  function sucheZiel(t) {
    const v0 = t.v0 || 1000, vorgabe = zentrale.zustand.waffen.zielVorgabe;
    let best = null, bestW = Infinity;
    kam.getWorldDirection(tmp2);
    for (const g of gefecht.angreifer.ziele) {
      if (!g.aktiv) continue;
      let d = kam.position.distanceTo(g.pos), flug = d / v0;
      for (let k = 0; k < 2; k++) { tmp.set(g.pos.x + g.vel.x * flug, g.pos.y + g.vel.y * flug, g.pos.z + g.vel.z * flug); d = kam.position.distanceTo(tmp); flug = d / v0; }
      tmp.sub(kam.position).normalize();
      const w = Math.acos(Math.max(-1, Math.min(1, tmp.dot(tmp2)))) - (g.id === vorgabe ? 0.2 : 0);
      if (w < bestW) { bestW = w; best = { id: g.id, d, flug, vorgabe: g.id === vorgabe, x: g.pos.x + g.vel.x * flug, y: g.pos.y + g.vel.y * flug, z: g.pos.z + g.vel.z * flug, w: w + (g.id === vorgabe ? 0.2 : 0) }; }
    }
    return best;
  }
  function bildPunkt(x, y, z, W, H) {
    tmp.set(x, y, z).project(kam);
    if (tmp.z > 1 || Math.abs(tmp.x) > 1.2 || Math.abs(tmp.y) > 1.2) return null;
    return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H };
  }

  function zeichneHud(zeit) {
    const W = canvas.width, H = canvas.height, i = turm >= 0 ? turm : vorschau, t = gefecht.flak.tuerme[i];
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 2; ctx.strokeStyle = GRUEN; ctx.fillStyle = GRUEN; ctx.textBaseline = 'middle';
    // Rahmen-Ecken + Kopfzeile
    for (const [x, y, sx, sy] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x, y + sy * 34); ctx.lineTo(x, y); ctx.lineTo(x + sx * 34, y); ctx.stroke();
    }
    ctx.font = 'bold 22px Consolas, monospace'; ctx.textAlign = 'left';
    ctx.fillText('GESCHÜTZKAMERA · TURM ' + nr(i) + ' · ' + typName(i), 28, 36);
    ctx.textAlign = 'right';
    if (turm >= 0) { ctx.fillStyle = Math.floor(zeit * 2) % 2 ? BERN : '#ffe08a'; ctx.fillText('HAND', W - 28, 36); }
    else { ctx.fillStyle = MATT; ctx.fillText('VORSCHAU · AUTOMATIK', W - 28, 36); }
    if (!t) return;
    const cx = W / 2, cy = H / 2;
    // Rohr-Visier (Mitte = wohin das Rohr zeigt)
    ctx.strokeStyle = GRUEN; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.moveTo(cx - 70, cy); ctx.lineTo(cx - 32, cy); ctx.moveTo(cx + 32, cy); ctx.lineTo(cx + 70, cy);
    ctx.moveTo(cx, cy - 52); ctx.lineTo(cx, cy - 32); ctx.moveTo(cx, cy + 32); ctx.lineTo(cx, cy + 52); ctx.stroke();
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    // Soll-Richtung (Hand): kleiner Kreis, wandert zur Mitte, während der Turm nachdreht
    if (turm >= 0) {
      const p = bildPunkt(kam.position.x + richtung.x * 2000, kam.position.y + richtung.y * 2000, kam.position.z + richtung.z * 2000, W, H);
      if (p) { ctx.strokeStyle = BERN; ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2); ctx.moveTo(p.x - 16, p.y); ctx.lineTo(p.x - 10, p.y); ctx.moveTo(p.x + 10, p.y); ctx.lineTo(p.x + 16, p.y); ctx.stroke(); }
    }
    // Ziel + Vorhaltepunkt
    zielInfo = sucheZiel(t);
    if (zielInfo && zielInfo.d < 8000) {
      const z = zielInfo, g = gefecht.angreifer.ziele.find((q) => q.id === z.id);
      const pz = g ? bildPunkt(g.pos.x, g.pos.y, g.pos.z, W, H) : null, pv = bildPunkt(z.x, z.y, z.z, W, H);
      ctx.strokeStyle = ctx.fillStyle = z.vorgabe ? ROT : '#ff9a4a'; ctx.font = '16px Consolas, monospace'; ctx.textAlign = 'left';
      if (pz) { ctx.strokeRect(pz.x - 14, pz.y - 14, 28, 28); ctx.fillText(nr(z.id) + (z.vorgabe ? ' PRIO' : '') + ' · ' + (z.d / 1000).toFixed(2) + ' km', pz.x + 20, pz.y - 14); }
      if (pv) {
        ctx.beginPath(); ctx.moveTo(pv.x, pv.y - 10); ctx.lineTo(pv.x + 10, pv.y); ctx.lineTo(pv.x, pv.y + 10); ctx.lineTo(pv.x - 10, pv.y); ctx.closePath(); ctx.stroke();
        if (pz) { ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(pz.x, pz.y); ctx.lineTo(pv.x, pv.y); ctx.stroke(); ctx.setLineDash([]); }
        ctx.fillText('VORHALT', pv.x + 14, pv.y + 14);
      }
      if (zuenderAuto && z.w < ZUENDER.auto) { zuender = Math.max(ZUENDER.min, Math.min(ZUENDER.max, z.d)); geaendert = turm >= 0 || geaendert; }
    }
    // Werte unten links: Winkel, Zünder, Reichweite
    ctx.fillStyle = GRUEN; ctx.font = '17px Consolas, monospace'; ctx.textAlign = 'left';
    const g2 = (r) => (r >= 0 ? '+' : '−') + Math.abs(r * 180 / Math.PI).toFixed(1).padStart(5, '0') + '°';
    ctx.fillText('GIER ' + g2(t.gier ?? 0) + '   NICK ' + g2(t.nick ?? 0), 28, H - 82);
    ctx.fillText('ZÜNDER ' + (zuender / 1000).toFixed(2) + ' km ' + (zuenderAuto ? 'AUTO' : 'HAND') + '   REICHW. ' + ((t.reichweite ?? 2500) / 1000).toFixed(1) + ' km', 28, H - 58);
    // Zustand unten rechts
    ctx.textAlign = 'right';
    const zst = t.gesperrt ? ['RUMPF IM WEG', ROT] : (t.nachladen ?? 0) > 0 ? ['NACHLADEN ' + Math.round((t.nachladen ?? 0) * 100) + ' %', BERN]
      : feuer && turm >= 0 ? ['FEUER', Math.floor(zeit * 6) % 2 ? ROT : '#ffd0c0'] : t.ausgerichtet ? ['GERICHTET', GRUEN] : ['SCHWENKT', BERN];
    ctx.fillStyle = zst[1]; ctx.font = 'bold 20px Consolas, monospace'; ctx.fillText(zst[0], W - 28, H - 70);
    // Hinweis
    ctx.fillStyle = MATT; ctx.font = '14px Consolas, monospace'; ctx.textAlign = 'center';
    ctx.fillText(turm >= 0 ? 'Maus = richten · Taste halten = Feuer · Rad = Zünder · Umschalt+Rad = Tele · ←/→ Turm · Rechtsklick = Automatik'
      : 'Turm auf dem Feuerleit-Schirm wählen · Klick hier oder H = HANDSTEUERUNG · ←/→ Vorschau wechseln', W / 2, H - 26);
    tex.needsUpdate = true;
  }

  function aktualisiere(dt, zeit = 0, hell = 1, sichtbar = true) {
    mesh.material.color.setScalar(hell); hud.material.opacity = Math.max(0.15, hell);
    // Turm verloren (Neustart, Schaden)? Sim-Zustand ist die Wahrheit
    const simTurm = zentrale.zustand.waffen.hand?.turm ?? turm;
    if (turm >= 0 && simTurm !== turm && simTurm === -1) { turm = -1; feuer = false; }
    if (turm >= 0) {
      sendeUhr += dt;
      if ((geaendert && sendeUhr >= SENDE.min) || (feuer && sendeUhr >= SENDE.halten)) sendeRichten();
    }
    if ((hudUhr += dt) >= 1 / 10) { hudUhr = 0; setzeKamera(turm >= 0 ? turm : vorschau); zeichneHud(zeit); }
    const hz = sichtbar || turm >= 0 ? takt : 2;
    if ((uhr += dt) < 1 / hz) return;
    uhr = 0;
    if (!setzeKamera(turm >= 0 ? turm : vorschau)) return;
    const r = bild.renderer, alt = r.getRenderTarget();
    r.setRenderTarget(ziel); r.render(bild.scene, kam); r.setRenderTarget(alt);
  }

  return {
    aktualisiere, maus: maus_, rad, taste, waehle, leinwand: { canvas, ctx, tex }, kamera: kam,
    get turm() { return turm; }, get feuer() { return feuer; }, get richtung() { return richtung.clone(); }, get zuender() { return zuender; },
  };
}
