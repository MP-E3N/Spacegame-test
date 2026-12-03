// ZWECK: Außen-Feed auf dem großen rechten Schirm der Brücke (R34, Nutzer: „rechts noch einen großen Bildschirm für
//        Außenaufnahmen oder Videofeed, zum Ein- und Ausschalten an der Kapitänskonsole“). Rendert die Außenszene aus einer
//        Begleitkamera in eine Textur; darüber eine Leinwand-Schicht (Kennung, Uhr, „KEIN SIGNAL“ wenn aus).
//        R34 = einfache Begleitkamera (Handkamera-Gefühl: langes Objektiv, langsames Wandern, leichtes Zittern).
//        R35: die Action-Kamera (Flugsystem, src/grafik/actionkamera.js) liefert die Kamera → setzeRegie(regie); der Feed
//        reicht seinen Takt (hz) durch, zeigt regie.name im HUD und bei regie.unschaerfe ein weiches Bild (Fokus sucht).
// LIEFERT: erstelleAussenfeed({ bild, gefecht, mesh, takt? }) → { aktualisiere(dt, zeit, hell), setze(an), get an,
//          setzeRegie(regie | null), leinwand ({ canvas, ctx, tex } für Glitches), kamera }
// REGEL: liest nur. Leistung: Render-Durchgang nur, wenn an, nur alle 1/takt s und nur in der Brücke (Aufrufer); kleine
//        Auflösung, ohne Nachbearbeitung. Math.random erlaubt (Anzeige). Keine neuen Objekte je Bild.
import * as THREE from 'three';

const AUFL = { b: 960, h: 540 };
// Begleitkamera: Abstand/Höhe/Seite in Schiffslängen-Anteilen, Bildwinkel (Grad) — WARUM langes Objektiv: BSG-Dokumentarstil
// (Recherche R34: „very long lenses“, Handkamera), das Schiff füllt das Bild, Hintergrund rückt heran
const BEGLEIT = { hinten: 2.6, hoch: 0.55, seite: 0.9, fov: 22, wandern: 0.07, zittern: 0.0025 };

export function erstelleAussenfeed({ bild, gefecht, mesh, takt = 15 }) {
  const ziel = new THREE.WebGLRenderTarget(AUFL.b, AUFL.h, { type: THREE.HalfFloatType, samples: 2 });
  // R35: Fokus-Ersatz der Action-Kamera (regie.unschaerfe) — WARUM kleines Ziel statt Weichzeichner-Shader: ein Render-Durchgang
  // in 1/4 Auflösung, vergrößert gefiltert, sieht wie „Fokus verloren“ aus und kostet weniger als das scharfe Bild
  const zielWeich = new THREE.WebGLRenderTarget(AUFL.b / 4, AUFL.h / 4, { type: THREE.HalfFloatType });
  // R36 (Nutzer: „heranzoomen und fokussieren“): Scharfziehen braucht Zwischenstufen → ½-Auflösung als mittlere Stufe
  const zielHalb = new THREE.WebGLRenderTarget(AUFL.b / 2, AUFL.h / 2, { type: THREE.HalfFloatType });
  const STUFEN = [ziel, zielHalb, zielWeich];
  const regieLage = { hz: takt }; // fest — kein neues Objekt je Aufruf
  let stufe = 0; // 0 scharf · 1 halb · 2 weich
  const kam = new THREE.PerspectiveCamera(BEGLEIT.fov, AUFL.b / AUFL.h, 2, 20000);
  let laenge = 255;
  for (const k of gefecht.daten?.kugeln ?? []) laenge = Math.max(laenge, Math.abs(k.z) * 2 + k.r);
  const ort = new THREE.Vector3(), blick = new THREE.Vector3(), tmp = new THREE.Vector3();
  let an = true, regie = null, uhr = 0, hudUhr = 0, t = Math.random() * 100;

  mesh.material.map = ziel.texture; mesh.material.color.setRGB(1, 1, 1); mesh.material.needsUpdate = true;
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 576;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const hud = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  hud.position.copy(mesh.position); hud.quaternion.copy(mesh.quaternion); hud.scale.copy(mesh.scale);
  hud.translateZ(0.004); hud.renderOrder = 2; mesh.parent?.add(hud);
  // „Aus“-Bild: dunkles Grundmaterial statt der Render-Textur (WARUM: kein Render-Durchgang, wenn aus)
  const schwarz = new THREE.DataTexture(new Uint8Array([3, 6, 4, 255]), 1, 1); schwarz.needsUpdate = true;

  function zeichneHud(zeit) {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.font = 'bold 20px Consolas, monospace'; ctx.textBaseline = 'middle';
    if (!an) {
      ctx.fillStyle = 'rgba(140, 255, 180, ' + (0.35 + 0.25 * Math.sin(zeit * 2)) + ')'; ctx.textAlign = 'center';
      ctx.fillText('AUSSEN-FEED AUS', W / 2, H / 2 - 14);
      ctx.font = '15px Consolas, monospace'; ctx.fillText('Kippschalter am Kapitänspult', W / 2, H / 2 + 16);
    } else {
      ctx.fillStyle = 'rgba(140, 255, 180, 0.85)'; ctx.textAlign = 'left';
      ctx.fillText((regie?.name ?? 'BEGLEITKAMERA') + ' · LIVE', 24, 30);
      if (Math.floor(zeit * 1.5) % 2 === 0) { ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.arc(W - 40, 30, 8, 0, Math.PI * 2); ctx.fill(); }
      const s = Math.floor(zeit), uhrText = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      ctx.fillStyle = 'rgba(140, 255, 180, 0.7)'; ctx.textAlign = 'right'; ctx.fillText('REC ' + uhrText, W - 58, 30);
    }
    tex.needsUpdate = true;
  }

  function begleiten(dt) {
    const z = gefecht.schiff.z;
    t += dt;
    // langsames Wandern um den Platz (zwei Sinus je Achse) — die Kamera „sucht“ ihren Platz wie ein Kameramann
    const w = BEGLEIT.wandern;
    ort.set((BEGLEIT.seite + w * Math.sin(t * 0.21) + w * 0.5 * Math.sin(t * 0.53)) * laenge,
      (BEGLEIT.hoch + w * Math.sin(t * 0.17 + 1)) * laenge, -(BEGLEIT.hinten + w * Math.sin(t * 0.13 + 2)) * laenge);
    kam.position.copy(ort).applyQuaternion(z.rot).add(z.pos);
    blick.set(0, 0, laenge * 0.12).applyQuaternion(z.rot).add(z.pos);
    kam.up.set(0, 1, 0).applyQuaternion(z.rot);
    kam.lookAt(blick);
    // Handzittern (zwei Frequenzen) als kleine Drehung
    const zi = BEGLEIT.zittern;
    kam.rotateX(zi * (Math.sin(t * 5.3) + 0.6 * Math.sin(t * 8.9 + 1)));
    kam.rotateY(zi * (Math.sin(t * 4.1 + 2) + 0.6 * Math.sin(t * 7.7)));
    kam.updateMatrixWorld();
  }

  function aktualisiere(dt, zeit = 0, hell = 1) {
    mesh.material.color.setScalar(hell); hud.material.opacity = Math.max(0.15, hell);
    if ((hudUhr += dt) >= 1 / 8) { hudUhr = 0; zeichneHud(zeit); }
    if (!an) return;
    if ((uhr += dt) < 1 / takt) return;
    const schritt = uhr; uhr = 0;
    let k = kam;
    if (regie) { regie.aktualisiere(schritt, regieLage); k = regie.kamera; } else begleiten(schritt);
    tmp.copy(k.position); // Testhilfe-Wert (letzte Kameralage)
    // R35/R36: Fokus → drei Stufen (scharf / ½ / ¼ Auflösung), Hysterese ±0,05 um die Grenzen 0,15 und 0,45, damit es nicht je Bild springt
    const u = regie?.unschaerfe ?? 0;
    let soll = stufe;
    if (u > 0.5) soll = 2; else if (u > 0.2) soll = Math.max(1, stufe === 2 && u > 0.4 ? 2 : 1); else if (u < 0.1) soll = 0; else if (stufe === 2) soll = 1;
    if (soll !== stufe) { stufe = soll; mesh.material.map = STUFEN[stufe].texture; mesh.material.needsUpdate = true; }
    const r = bild.renderer, alt = r.getRenderTarget();
    r.setRenderTarget(STUFEN[stufe]); r.render(bild.scene, k); r.setRenderTarget(alt);
  }
  function setze(neu) {
    an = !!neu;
    mesh.material.map = an ? STUFEN[stufe].texture : schwarz; mesh.material.needsUpdate = true;
    zeichneHud(0);
  }
  return {
    aktualisiere, setze, get an() { return an; }, setzeRegie(r) { regie = r ?? null; },
    leinwand: { canvas, ctx, tex }, kamera: kam,
  };
}
