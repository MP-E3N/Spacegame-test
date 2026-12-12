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
// R49 (Nutzer): Handsteuerung schaltet in den VOLLBILD-Modus — echte Turm-POV über den ganzen Bildschirm (bruecke.zeichne
//        rendert dann die Außenszene aus dieser Kamera), oben eine Leiste mit den Geschützgruppen: Gruppe wählen = erster
//        Turm der Gruppe, ◀/▶ = Turm innerhalb der Gruppe, Rechtsklick/Esc/✕ = zurück zur Automatik und zur Brücke.
import * as THREE from 'three';
import { geschuetzgruppen, gruppeVon } from './geschuetzgruppen.js';
import { feineRohre } from '../grafik/schiff/bauteile.js';

const AUFL = { b: 896, h: 504 };
const FOV = { weit: 34, tele: 12 };
const SENDE = { min: 1 / 20, halten: 0.4 };   // s: frühestens / spätestens wieder (beim Halten)
const ZUENDER = { min: 200, max: 6000, start: 1500, auto: 4 * Math.PI / 180 }; // m; auto = Visier-Nähe (rad)
const GRUEN = 'rgba(140, 255, 180, 0.92)', MATT = 'rgba(140, 255, 180, 0.55)', ROT = '#ff4a3a', BERN = '#ffc04a';

// R49b/c: Mausweg → Soll-Richtung; die Sicht folgt der Soll-Richtung GEGLÄTTET (glatt = 1/s), Mausspitzen gekappt (spitze px).
// WARUM die Sicht nicht mehr am Rohr hängt (R49c, Nutzer: „viel smoother, nicht so hackig“): das Rohr dreht mit festem Richttempo
// und bleibt ruckartig stehen — die Kamera folgt jetzt dem Zielwunsch, das Rohr läuft sichtbar hinterher (Läufe im Bild, Rohr-Marke).
const STEUER = { empf: 0.0009, glatt: 14, spitze: 120 };
// R49c: Schulterblick über dem Gehäuse — gemessen Flak: Oberkante 2,4 m über dem Drehpunkt, Rohr 4,7 m; Hauptbatterie 3,5 / 8,8 m.
// Über die Schulter: seitlich neben dem Gehäuse (halbe Breite + seite m), hoch × Oberkante, zurueck × Rohrlänge + zurueckPlus m
// dahinter — WARUM seitlich: direkt dahinter verdeckt das Gehäuse die Läufe (Bildprüfung R49c).
const POV = { seite: 0.3, hoch: 0.7, zurueck: 1.6, zurueckPlus: 3, near: 0.2 };
// R49d (Nutzer: „nicht 3. Person, sondern Ich-Perspektive, Läufe unten im Bild“): Auge im Turm über der Rohrachse —
// hoch × Rohrlänge (mind. hochMin m) über dem Drehpunkt, zurueck m dahinter. Gehäuse von innen unsichtbar (einseitige Flächen),
// die Läufe ragen ab ~2 m vor dem Auge unten ins Bild. V = Visierblick an der Mündung.
const ICH = { hoch: 0.14, hochMin: 0.65, zurueck: 0.4 };
// R49f: Kamerawackeln auf Nutzerwunsch wieder entfernt (stattdessen Rohrrücklauf, flakgrafik.js RUECKLAUF)

export function erstelleGeschuetzkamera({ bild, gefecht, zentrale, mesh, turmModell, sende, turmWahl = null, meldung = () => {}, takt = 15, zeigerFrei = () => {} }) {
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

  // ---------- R49: Vollbild-Overlay (DOM) ----------
  let vollbild = false, gruppen = [], gruppenFlak = null;
  const ov = document.createElement('div');
  ov.id = 'gk-vollbild';
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;cursor:crosshair;user-select:none;font:bold 18px Consolas,monospace';
  const hudBild = document.createElement('canvas'); hudBild.width = canvas.width; hudBild.height = canvas.height;
  hudBild.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  const leiste = document.createElement('div');
  leiste.style.cssText = 'position:absolute;left:50%;top:56px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;max-width:96vw;gap:6px;cursor:default;background:rgba(3,8,5,0.72);border:2px solid #2c4a34;padding:6px';
  ov.append(hudBild, leiste); document.body.append(ov);
  const knopfStil = (an, farbe = null) => 'font:inherit;white-space:nowrap;padding:6px 12px;cursor:pointer;border:2px solid ' + (an ? '#ffc04a' : farbe ?? '#2c4a34') + ';background:' + (an ? '#ffc04a' : farbe ? farbe + '66' : '#06100a') + ';color:' + (an ? '#030805' : '#e8fff0');
  function baueLeiste() {
    if (gruppenFlak !== gefecht.flak) { gruppenFlak = gefecht.flak; gruppen = geschuetzgruppen(gefecht.flak.tuerme); oberkante.clear(); }
    leiste.textContent = '';
    const gAkt = gruppeVon(gruppen, turm);
    const knopf = (text, an, tu, farbe) => { const b = document.createElement('button'); b.textContent = text; b.style.cssText = knopfStil(an, farbe); b.onmousedown = (e) => { e.stopPropagation(); e.preventDefault(); if (e.button === 0) tu(); }; leiste.append(b); };
    gruppen.forEach((g, k) => knopf((k + 1) + ' ' + g.kurz + ' (' + g.tuerme.length + ')', k === gAkt, () => { const i = g.tuerme.find(nutzbar); if (i === undefined) meldung('Gruppe ' + g.name + ': alle Türme stumm'); else waehle(i); }, g.farbe));
    knopf('Q ◀ TURM', false, () => weiterInGruppe(-1));
    knopf('TURM ▶ E', false, () => weiterInGruppe(1));
    knopf('✕ ZURÜCK (F/Esc)', false, () => waehle(null));
  }
  function weiterInGruppe(d) {
    const g = gruppen[gruppeVon(gruppen, turm)]; if (!g) return weiter(d);
    let k = g.tuerme.indexOf(turm);
    for (let n = 0; n < g.tuerme.length; n++) { k = (k + d + g.tuerme.length) % g.tuerme.length; if (nutzbar(g.tuerme[k])) break; }
    waehle(g.tuerme[k]);
  }
  // R49e (Nutzer: „Läufe verfeinern … detailreiches Modell nur in der Turmansicht“): beim Betreten tauscht der gesteuerte
  // Turm seine Rohr-/Wiege-Geometrien gegen feine (×4 Segmente, einmal je Turm gebaut und behalten), beim Verlassen zurück.
  let feinTurm = -1, feinModell = null;
  function feinAus() {
    if (feinModell?._grob) { feinModell.rohre.forEach((r, k) => { r.geometry = feinModell._grob.rohre[k]; }); if (feinModell.wiegeNetz) feinModell.wiegeNetz.geometry = feinModell._grob.wiege; }
    feinTurm = -1; feinModell = null;
  }
  function feinAn(i) {
    feinAus();
    const m = turmModell?.(i);
    if (!m?.daten || !m.rohre?.length) return;
    try {
      m._fein ??= feineRohre(m);
      m._grob ??= { rohre: m.rohre.map((r) => r.geometry), wiege: m.wiegeNetz?.geometry };
      m.rohre.forEach((r, k) => { if (m._fein.rohre[k]) r.geometry = m._fein.rohre[k]; });
      if (m.wiegeNetz) m.wiegeNetz.geometry = m._fein.wiege;
      feinTurm = i; feinModell = m;
    } catch (e) { console.warn('Feine Läufe nicht gebaut:', e?.message ?? e); }
  }

  // R49b (Nutzer-Test): Brücken-Tafeln/Hinweise im Vollbild verstecken — alles außer der 3D-Leinwand (samt Vorfahren) und dem Overlay
  let versteckt = [], rauschVorher = false;
  function verberge(an) {
    // R49d (Nutzer: „in der Turmansicht auch das digitale Rauschen anschalten“): im Vollbild immer an, danach wie vorher
    const rausch = document.getElementById('rauschen');
    if (rausch) { if (an) { rauschVorher = rausch.classList.contains('an'); rausch.classList.add('an'); } else if (!rauschVorher) rausch.classList.remove('an'); }
    if (!an) { for (const [el, v] of versteckt) el.style.visibility = v; versteckt = []; return; }
    let el = bild.renderer.domElement;
    while (el && el.parentElement && el !== document.body) {
      for (const sib of el.parentElement.children) {
        if (sib === el || sib === ov || sib.tagName === 'SCRIPT' || sib.id === 'rauschen') continue; // R49d: Rauschen bleibt
        versteckt.push([sib, sib.style.visibility]); sib.style.visibility = 'hidden';
      }
      el = el.parentElement;
    }
  }
  function setzeVollbild(an) {
    if (an === vollbild) { if (an) baueLeiste(); return; }
    vollbild = an; ov.style.display = an ? 'block' : 'none';
    bild.scene.userData.turmSicht = an; // R49g: flakgrafik dämpft das Hauptbatterie-Mündungsfeuer
    verberge(an);
    if (an) {
      baueLeiste();
      // R49b: Zeiger fangen — relative Steuerung ohne Bildrand (Wechsel Leinwand → Overlay gilt der Brücke nicht als Aufstehen)
      zeigerFrei(); try { const r = ov.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* ohne Fang: movementX geht trotzdem */ }
    } else {
      kam.aspect = AUFL.b / AUFL.h; kam.updateProjectionMatrix(); feinAus();
      if (document.pointerLockElement === ov) { zeigerFrei(); document.exitPointerLock(); }
    }
  }
  // Esc löst den Fang im Browser selbst (keydown kommt dann nicht an) → Fang verloren = Geschütz verlassen, Posten bleibt
  document.addEventListener('pointerlockchange', () => {
    if (vollbild && document.pointerLockElement !== ov && gefangen) { gefangen = false; zeigerFrei(); waehle(null); return; }
    gefangen = document.pointerLockElement === ov;
  });
  let gefangen = false;

  // R49b (Nutzer: „viel zu sensitiv“): RELATIVE Steuerung — Mausweg dreht die Soll-Richtung um Kamera-Hoch/-Rechts.
  // WARUM nicht mehr „Richtung durch den Zeiger“: die Kamera hängt am Turm, der dreht nach → das Ziel unter dem Zeiger wandert
  // mit, die Soll-Richtung rennt davon (Rückkopplung). Jetzt: Weg × Empfindlichkeit, im Tele um den Bildwinkel feiner.
  const achse = new THREE.Vector3(), qTmp = new THREE.Quaternion();
  function dreheRelativ(dx, dy) {
    if (turm < 0) return;
    const k = STEUER.empf * (kam.fov / FOV.weit), c = STEUER.spitze;
    dx = Math.max(-c, Math.min(c, dx)); dy = Math.max(-c, Math.min(c, dy));
    achse.set(0, 1, 0).applyQuaternion(kam.quaternion); qTmp.setFromAxisAngle(achse, -dx * k); richtung.applyQuaternion(qTmp);
    achse.set(1, 0, 0).applyQuaternion(kam.quaternion); qTmp.setFromAxisAngle(achse, -dy * k); richtung.applyQuaternion(qTmp);
    richtung.normalize(); geaendert = true;
  }
  const aufLeiste = (e) => !gefangen && e.target?.closest?.('#gk-vollbild > div');
  // Fang-Lauscher am window (Einfang-Phase, vor der Brücke angemeldet): im Vollbild gehören Maus und Tasten dem Geschütz
  addEventListener('mousemove', (e) => { if (!vollbild) return; e.stopImmediatePropagation(); dreheRelativ(e.movementX || 0, e.movementY || 0); }, true);
  addEventListener('mousedown', (e) => {
    if (!vollbild || aufLeiste(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.button === 2) { waehle(null); return; }
    if (e.button === 0) { if (!gefangen) { try { ov.requestPointerLock?.()?.catch?.(() => {}); } catch { /* */ } } feuer = true; sendeRichten(); }
  }, true);
  addEventListener('mouseup', (e) => { if (!vollbild) return; e.stopImmediatePropagation(); if (feuer) { feuer = false; sendeRichten(); } }, true);
  addEventListener('pointerdown', (e) => { if (vollbild && !aufLeiste(e)) e.stopImmediatePropagation(); }, true);
  addEventListener('pointerup', (e) => { if (vollbild) { e.stopImmediatePropagation(); if (feuer) { feuer = false; sendeRichten(); } } }, true);
  addEventListener('click', (e) => { if (vollbild && !aufLeiste(e)) e.stopImmediatePropagation(); }, true);
  addEventListener('contextmenu', (e) => { if (vollbild) e.preventDefault(); }, true);
  addEventListener('wheel', (e) => { if (!vollbild) return; e.preventDefault(); e.stopImmediatePropagation(); rad(e.deltaY, e.shiftKey); }, { capture: true, passive: false });
  // Tasten: Tab gesperrt (keine Außenansicht aus dem Geschütz), F/Esc/H = zurück an den Posten, 1–5 Gruppe, ←/→ Turm, Leertaste Feuer
  const FREI = new Set(['Backquote', 'KeyM', 'KeyP', 'F9']);
  addEventListener('keydown', (e) => {
    if (!vollbild || FREI.has(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat && e.code !== 'Space') return;
    if (e.code === 'Escape' || e.code === 'KeyF' || e.code === 'KeyH') { waehle(null); return; }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyQ' || e.code === 'KeyE') { weiterInGruppe(e.code === 'ArrowLeft' || e.code === 'KeyQ' ? -1 : 1); return; }
    const z = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (z) { const g = gruppen[+z[2] - 1]; if (g) { const i = g.tuerme.find(nutzbar); if (i !== undefined) waehle(i); } return; }
    if (e.code === 'KeyV') { schulter = !schulter; meldung(schulter ? 'Ich-Perspektive — Läufe im Bild' : 'Visierblick — freie Sicht über der Mündung'); return; }
    if (e.code === 'Space' || e.code === 'KeyY' || e.code === 'KeyZ') taste(e.code, 'keydown');
  }, true);
  addEventListener('keyup', (e) => { if (vollbild && e.code === 'Space') { e.stopImmediatePropagation(); taste('Space', 'keyup'); } }, true);
  const stumm = new Set((gefecht.stumm ?? []).map((s) => s.index));
  const nutzbar = (i) => i >= 0 && i < anzahl() && !stumm.has(i);
  const typName = (i) => { const l = gefecht.lafetten[i]; return l?.typ === 'schwer' ? 'HAUPTBATTERIE' : l?.typ === 'zerleger' ? 'ZERLEGER' : l?.typ === 'schrot' ? 'SCHROT' : 'FLAK'; };
  const nr = (i) => String(i).padStart(2, '0');

  /** Kameralage aus dem Turm-Modell: Mitte der Mündungen, etwas darüber, Blick längs Wiege +Z. */
  function setzeKamera(i) {
    if (vollbild && i === turm) return povKamera(i);
    if (kam.near !== 1) { kam.near = 1; kam.up.set(0, 1, 0); kam.updateProjectionMatrix(); }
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

  const sicht = new THREE.Vector3(0, 0, 1), hochV = new THREE.Vector3(), drehPunkt = new THREE.Vector3(), rohrV = new THREE.Vector3(), blick = new THREE.Vector3();
  let rohrLaenge = 4, sichtStart = true, schulter = true; // R49c: V schaltet Schulterblick (Läufe im Bild) ↔ Visierblick
  /** R49c: Vollbild-POV — hinter/über dem Drehpunkt, Blick = geglättete Soll-Richtung, oben = Turmsockel (unten montiert: kopfüber). */
  function povKamera(i) {
    const m = turmModell?.(i);
    if (!m) return false;
    m.wiege.updateWorldMatrix(true, false);
    m.wiege.getWorldPosition(drehPunkt);
    rohrLaenge = 2;
    for (const o of m.muendungen) { o.getWorldPosition(tmp2); rohrLaenge = Math.max(rohrLaenge, tmp2.distanceTo(drehPunkt)); }
    (m.wiege.parent ?? m.wiege).getWorldQuaternion(qTmp2); hochV.set(0, 1, 0).applyQuaternion(qTmp2);
    m.wiege.getWorldQuaternion(qTmp2); rohrV.set(0, 0, 1).applyQuaternion(qTmp2);
    rechtsV.crossVectors(sicht, hochV); if (rechtsV.lengthSq() < 1e-6) rechtsV.set(1, 0, 0); rechtsV.normalize();
    let mass = oberkante.get(i);
    if (mass === undefined) { // einmal je Turm: Gehäuse-Ausdehnung nach oben und zur Seite (Ecken der Hülle, gekappt)
      box.setFromObject(m.gruppe ?? m.wiege); let ob = 0, br = 0;
      for (let c = 0; c < 8; c++) {
        tmp.set(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).sub(drehPunkt);
        ob = Math.max(ob, tmp.dot(hochV)); br = Math.max(br, Math.abs(tmp.dot(rechtsV)));
      }
      mass = { ob: Math.min(ob, 12), br: Math.min(br, 12) }; oberkante.set(i, mass);
    }
    if (!schulter) { // V: Visierblick — an der Mündung, Läufe außer Bild, freie Sicht
      kam.position.copy(drehPunkt).addScaledVector(hochV, 1.2).addScaledVector(sicht, rohrLaenge + 0.5);
    } else kam.position.copy(drehPunkt).addScaledVector(hochV, Math.max(ICH.hochMin, ICH.hoch * rohrLaenge)).addScaledVector(sicht, -ICH.zurueck);
    kam.up.copy(hochV); blick.copy(kam.position).add(sicht); kam.lookAt(blick);
    if (kam.near !== POV.near) { kam.near = POV.near; kam.updateProjectionMatrix(); }
    kam.updateMatrixWorld();
    return true;
  }
  const qTmp2 = new THREE.Quaternion(), box = new THREE.Box3(), oberkante = new Map(), rechtsV = new THREE.Vector3();

  function schicke(art, felder) { return sende({ station: 'waffen', art, ...felder }); }
  function sendeRichten() {
    sendeUhr = 0; geaendert = false;
    schicke('richten', { rx: richtung.x, ry: richtung.y, rz: richtung.z, feuer, zuender: Math.round(zuender) });
  }

  function waehle(i) {
    if (i === null || i < 0) {
      if (turm >= 0) { feuer = false; sendeRichten(); schicke('hand', { turm: null }); meldung('Turm ' + nr(turm) + ' zurück auf AUTOMATIK'); }
      turm = -1; setzeVollbild(false); return true;
    }
    if (!nutzbar(i)) { meldung('Turm ' + nr(i) + ' ist stumm — nicht wählbar'); return false; }
    const r = schicke('hand', { turm: i });
    if (r && r.ok === false) { meldung('Handsteuerung abgelehnt: ' + (r.grund ?? '')); return false; }
    turm = i; vorschau = i; feuer = false; sichtStart = true;
    // Start-Richtung = wohin das Rohr gerade zeigt (kein Ruck beim Übernehmen)
    if (setzeKamera(i)) kam.getWorldDirection(richtung);
    sendeRichten();
    setzeVollbild(true);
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
    if (art === 'bewegung') { maus = u === null ? null : { u, v }; if (turm >= 0 && u !== null && !vollbild) zielAus(u, v); return turm >= 0; }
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
    if (turm >= 0 && vollbild) {
      // R49c: Mitte = Zielwunsch; die Marke zeigt, wohin das ROHR gerade zeigt (läuft der Mitte nach)
      const p = bildPunkt(drehPunkt.x + rohrV.x * 3000, drehPunkt.y + rohrV.y * 3000, drehPunkt.z + rohrV.z * 3000, W, H);
      if (p) { ctx.strokeStyle = BERN; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = BERN; ctx.font = '14px Consolas, monospace'; ctx.textAlign = 'left'; ctx.fillText('ROHR', p.x + 13, p.y + 4); }
    } else if (turm >= 0) {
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
    ctx.fillText(turm >= 0 ? 'Maus = richten · Linke Taste/Leertaste = Feuer · Rad = Zünder · Y = Tele · 1–5 Gruppe · Q/E Turm · V Blick · F/Esc = zurück'
      : 'Turm auf dem Feuerleit-Schirm wählen · Klick hier oder H = HANDSTEUERUNG · ←/→ Vorschau wechseln', W / 2, H - 26);
    tex.needsUpdate = true;
  }

  function aktualisiere(dt, zeit = 0, hell = 1, sichtbar = true) {
    mesh.material.color.setScalar(hell); hud.material.opacity = Math.max(0.15, hell);
    // Turm verloren (Neustart, Schaden)? Sim-Zustand ist die Wahrheit
    const simTurm = zentrale.zustand.waffen.hand?.turm ?? turm;
    if (turm >= 0 && simTurm !== turm && simTurm === -1) { turm = -1; feuer = false; setzeVollbild(false); }
    if (vollbild) {
      // R49: Kamera jedes Bild aus dem Turm (flüssige POV), Seitenverhältnis = Fenster; gezeichnet wird in bruecke.zeichne()
      const a = innerWidth / Math.max(1, innerHeight);
      if (Math.abs(kam.aspect - a) > 1e-3) { kam.aspect = a; kam.updateProjectionMatrix(); }
      if (feinTurm !== turm) feinAn(turm);
      if (sichtStart) { sicht.copy(richtung); sichtStart = false; }
      else sicht.lerp(richtung, 1 - Math.exp(-STEUER.glatt * Math.min(dt, 0.1))).normalize();
      setzeKamera(turm);
    }
    if (turm >= 0) {
      sendeUhr += dt;
      if ((geaendert && sendeUhr >= SENDE.min) || (feuer && sendeUhr >= SENDE.halten)) sendeRichten();
    }
    if ((hudUhr += dt) >= (vollbild ? 0 : 1 / 10)) { // R49c: im Vollbild jedes Bild (Marken ruckeln sonst gegen die Sicht)
      hudUhr = 0; if (!vollbild) setzeKamera(turm >= 0 ? turm : vorschau); zeichneHud(zeit);
      if (vollbild) { const c = hudBild.getContext('2d'); c.clearRect(0, 0, hudBild.width, hudBild.height); c.drawImage(canvas, 0, 0); }
    }
    if (vollbild) return; // kein Schirm-Durchgang nötig — das Vollbild zeigt die POV direkt
    const hz = sichtbar || turm >= 0 ? takt : 2;
    if ((uhr += dt) < 1 / hz) return;
    uhr = 0;
    if (!setzeKamera(turm >= 0 ? turm : vorschau)) return;
    const r = bild.renderer, alt = r.getRenderTarget();
    r.setRenderTarget(ziel); r.render(bild.scene, kam); r.setRenderTarget(alt);
  }

  return {
    get vollbild() { return vollbild; },
    aktualisiere, maus: maus_, rad, taste, waehle, leinwand: { canvas, ctx, tex }, kamera: kam,
    get turm() { return turm; }, get feuer() { return feuer; }, get richtung() { return richtung.clone(); }, get zuender() { return zuender; },
  };
}
