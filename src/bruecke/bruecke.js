// ZWECK: Begehbare Brücke / Gefechtszentrale in der Ich-Sicht (R24, Nutzer: „ein 3D-Raum, in dem die Stationen stehen,
//        an die man laufen kann, um diese zu bedienen per Interaktion — man soll per Tastendruck seinen Kopf im Raum
//        bewegen können, um herumzugucken“). Steuert Laufen, Umsehen, Posten übernehmen/verlassen, Tasten-Verteilung,
//        Lagetisch (lagetisch.js), Pult-Schirme (schirme.js) und die Posten-Tafeln der CIC (cic.zeigePosten).
// LIEFERT: erstelleBrueckenAnsicht({ bild, raum, gefecht, zentrale, cic, sende, leinwand, meldung }) →
//          { get aktiv, umschalten(), aktualisiere(dt, zeit), zeichne(), get lenktSelbst, kamera, lagetisch, test }
// BEDIENUNG: Laufen: W A S D (Umschalt = schneller), Maus = Kopf (Klick fängt den Zeiger, Esc gibt ihn frei),
//        E am Pult = Posten übernehmen. Am Posten: Maus bedient Tafel/Tisch, Alt HALTEN = Kopf frei drehen (loslassen →
//        Blick zurück), E oder Esc = aufstehen. Am Lagetisch: V = Draufsicht ↔ über den Tisch gebeugt. Navigator mit „Ruder von Hand“: Flugtasten steuern das Schiff (E = rollen,
//        darum dort nur Esc zum Aufstehen). Tab = zurück in die Außenansicht (gefecht.js).
// REGEL: liest Sim-Zustand nur, Befehle nur über sende(). In der Brücke erreichen Tasten die Flugsteuerung (eingabe.js),
//        die Flak-Tasten und das Menü-Esc NICHT (Lauscher in der Einfang-Phase) — außer am Navigator mit Ruder von Hand.
//        Keine neuen Objekte je Bild (feste Vektoren).
import * as THREE from 'three';
import './bruecke.css';
import { erstelleLagetisch } from './lagetisch.js';
import { erstelleSchirme } from './schirme.js';
import { STATIONEN } from '../netz/stationsbefehle.js';

const AUGE = 1.7, RADIUS = 0.28;
const TEMPO = { gehen: 2.2, laufen: 4.2, anlauf: 10 };
const MAUS = 0.0022;
const NAH = { abstand: 1.5, winkel: 75 * Math.PI / 180 };
const GLEITEN = 0.45;            // s zum Pult und zurück
const KOPF = { gier: 1.9, nick: 1.1, zurueck: 6 }; // Umsehen am Posten: Grenzen (rad) und Rückkehr (1/s)
const FLUGTASTEN = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyX', 'KeyT', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const LAUFTASTEN = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

const winkelDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Blickrichtung → Kamera-Gier/Nick (Three-Kamera schaut nach −Z; rotation.y = g schaut nach (−sin g, 0, −cos g)). */
function blickWinkel(von, nach, aus) {
  const dx = nach.x - von.x, dy = nach.y - von.y, dz = nach.z - von.z;
  aus.gier = Math.atan2(-dx, -dz); aus.nick = Math.atan2(dy, Math.hypot(dx, dz));
  return aus;
}

export function erstelleBrueckenAnsicht({ bild, raum, gefecht, zentrale, cic, sende, leinwand, meldung = () => {} }) {
  const kamera = new THREE.PerspectiveCamera(70, 1, 0.05, 80);
  kamera.rotation.order = 'YXZ';
  const passeAn = () => { kamera.aspect = (leinwand.clientWidth || innerWidth) / (leinwand.clientHeight || innerHeight); kamera.updateProjectionMatrix(); };
  addEventListener('resize', passeAn); passeAn();

  // Holo-Ebene dicht über der Platte (Bildprüfung PL: 0,35 m darüber sah man sie vom Kapitänsplatz fast nur von der Kante)
  const T = raum.lagetisch, holoY = (T.platte ?? T.mitte.y - 0.35) + 0.16;
  const tisch = { mitte: new THREE.Vector3(T.mitte.x, holoY, T.mitte.z), radius: T.radius, hoehe: 0.5 };
  const lagetisch = erstelleLagetisch({ szene: raum.szene, tisch, gefecht, zentrale, sende, leinwand, kamera, meldung });
  // Sitz je Posten = Augpunkt + Blickziel. Kapitän: über den Tisch gebeugt (≈ 27° von oben) und mit V eine Draufsicht
  // (≈ 60°, wie eine Lagekarte) — WARUM eigene Punkte: aufrecht am Pult sähe er die Holo-Ebene fast nur von der Kante.
  // Blick leicht nach Steuerbord (−X) versetzt: der Tisch rückt im Bild nach links, die Tafeln rechts verdecken ihn nicht (Spieltest R24).
  const kapZ = raum.posten.kapitaen.stand.z;
  const SITZ_KAP = [
    { stand: new THREE.Vector3(0, 2.02, kapZ + 0.45), blick: new THREE.Vector3(T.mitte.x - 0.35, holoY, T.mitte.z + 0.15) },
    { stand: new THREE.Vector3(0, 3.15, kapZ + 1.5), blick: new THREE.Vector3(T.mitte.x - 0.5, holoY, T.mitte.z + 0.1) },
  ];
  let kapAnsicht = 0;
  const sitzFuer = (id) => (id === 'kapitaen' ? SITZ_KAP[kapAnsicht] : raum.posten[id]);
  const schirme = erstelleSchirme({ raum, gefecht, zentrale });
  // WARUM vorab übersetzen: sonst ruckelt das erste Betreten (eigene Szene = eigene Shader-Programme, Regel 5)
  try { bild.renderer.compile(raum.szene, kamera); } catch { /* ältere three-Versionen: übersetzt beim ersten Bild */ }

  // ---------- Anzeige-Elemente ----------
  const hinweis = document.createElement('div'); hinweis.id = 'br-hinweis'; document.body.append(hinweis);
  const ziel = document.createElement('div'); ziel.id = 'br-ziel'; document.body.append(ziel);
  const kreuz = document.createElement('div'); kreuz.id = 'br-kreuz'; document.body.append(kreuz);
  const setzeText = (e, t) => { if (e._t !== t) { e.textContent = t; e._t = t; } };
  const setzeHtml = (e, t) => { if (e._t !== t) { e.innerHTML = t; e._t = t; } };

  // ---------- Zustand ----------
  let aktiv = false, modus = 'laufen', posten = null, umsehen = false, alarmAlt = '', hinweisFuer = '';
  const pos = new THREE.Vector3().copy(raum.eingang.pos); pos.y = AUGE;
  const kopf = blickWinkel(raum.eingang.pos, raum.eingang.blick, { gier: 0, nick: 0 });
  kopf.nick = Math.max(-0.4, Math.min(0.4, kopf.nick));
  const versatz = { gier: 0, nick: 0 };              // Umsehen am Posten
  const basis = { gier: 0, nick: 0 };                // Blick aufs Pult
  const glt = { t: 1, von: new THREE.Vector3(), nach: new THREE.Vector3(), vonG: 0, vonN: 0, nachG: 0, nachN: 0, danach: null };
  const vel = new THREE.Vector2(), tasten = new Set();
  let kandidat = null, zieht = false;

  // ---------- Bewegung mit Kollision (2D-Kästen) ----------
  const B = raum.begehbar;
  function frei(x, z) {
    const g = B.grenze;
    if (x < g.minX + RADIUS || x > g.maxX - RADIUS || z < g.minZ + RADIUS || z > g.maxZ - RADIUS) return false;
    for (const h of B.hindernisse) if (x > h.minX - RADIUS && x < h.maxX + RADIUS && z > h.minZ - RADIUS && z < h.maxZ + RADIUS) return false;
    return true;
  }
  function laufe(dt) {
    let vx = 0, vz = 0;
    for (const c of tasten) { const l = LAUFTASTEN[c]; if (l) { vx += l[0]; vz += l[1]; } }
    const len = Math.hypot(vx, vz), v = tasten.has('ShiftLeft') || tasten.has('ShiftRight') ? TEMPO.laufen : TEMPO.gehen;
    // vor/zurück entlang der Blickrichtung (Gier), seitlich quer dazu
    const sg = Math.sin(kopf.gier), cg = Math.cos(kopf.gier);
    let wx = 0, wz = 0;
    if (len > 0) { vx /= len; vz /= len; wx = (-sg * vz + cg * vx) * v; wz = (-cg * vz - sg * vx) * v; }
    const k = Math.min(1, TEMPO.anlauf * dt);
    vel.x += (wx - vel.x) * k; vel.y += (wz - vel.y) * k;
    const nx = pos.x + vel.x * dt, nz = pos.z + vel.y * dt;
    if (frei(nx, pos.z)) pos.x = nx; else vel.x = 0;
    if (frei(pos.x, nz)) pos.z = nz; else vel.y = 0;
  }
  const POSTEN_IDS = Object.keys(raum.posten), wTmp = { gier: 0, nick: 0 }; // fest — Befund Prüfer R24 (Soll 6)
  function sucheKandidat() {
    let best = null, bestD = NAH.abstand;
    for (const id of POSTEN_IDS) {
      const p = raum.posten[id], d = Math.hypot(p.stand.x - pos.x, p.stand.z - pos.z);
      if (d > bestD) continue;
      const w = blickWinkel(pos, p.blick, wTmp);
      if (Math.abs(winkelDiff(w.gier, kopf.gier)) > NAH.winkel) continue;
      best = id; bestD = d;
    }
    return best;
  }

  // ---------- Posten ----------
  const lenktSelbst = () => {
    if (posten !== 'navigator' || modus !== 'posten') return false;
    const Rt = zentrale.zustand.route, N = zentrale.zustand.navigator;
    return !(Rt && Rt.folgt && Rt.anzahl > 0) && !N.kursAktiv;
  };
  function gleite(nachPos, nachBlick, danach) {
    glt.t = 0; glt.von.copy(pos); glt.nach.copy(nachPos);
    glt.vonG = kopf.gier + versatz.gier; glt.vonN = kopf.nick + versatz.nick;
    const w = blickWinkel(nachPos, nachBlick, { gier: 0, nick: 0 });
    glt.nachG = glt.vonG + winkelDiff(w.gier, glt.vonG); glt.nachN = w.nick;
    glt.danach = danach; modus = 'gleiten';
  }
  // Befund Prüfer R24 (Soll 3): beim Übernehmen gehaltene Tasten erst nach neuem Drücken als Flugtaste durchlassen —
  // sonst gäbe die Auto-Wiederholung eines gehaltenen W am Navigator (Ruder von Hand) ungewollt Schub
  const gesperrt = new Set();
  function uebernehme(id) {
    const p = sitzFuer(id);
    for (const c of tasten) gesperrt.add(c);
    tasten.clear(); vel.set(0, 0);
    if (document.pointerLockElement) document.exitPointerLock();
    gleite(p.stand, p.blick, () => {
      modus = 'posten'; posten = id; pos.copy(p.stand);
      blickWinkel(p.stand, p.blick, basis); kopf.gier = basis.gier; kopf.nick = basis.nick; versatz.gier = versatz.nick = 0;
      cic.zeigePosten(id);
      lagetisch.setzeEingabe(id === 'kapitaen');
      meldung(STATIONEN[id] + ' übernommen');
    });
  }
  function wechsleAnsicht() {
    kapAnsicht = 1 - kapAnsicht;
    const p = SITZ_KAP[kapAnsicht];
    lagetisch.setzeEingabe(false);
    gleite(p.stand, p.blick, () => {
      modus = 'posten'; pos.copy(p.stand);
      blickWinkel(p.stand, p.blick, basis); kopf.gier = basis.gier; kopf.nick = basis.nick; versatz.gier = versatz.nick = 0;
      lagetisch.setzeEingabe(true);
    });
  }
  function stehAuf() {
    if (modus !== 'posten') return;
    const id = posten;
    // zurück auf den Boden vor dem Pult (der Kapitäns-Sitz liegt über dem Tisch)
    const st = raum.posten[id].stand;
    if (frei(st.x, st.z)) { pos.x = st.x; pos.z = st.z; }
    cic.zeigePosten(null); lagetisch.setzeEingabe(false); umsehen = false;
    kopf.gier = basis.gier + versatz.gier; kopf.nick = Math.max(-0.5, Math.min(0.5, basis.nick + versatz.nick));
    versatz.gier = versatz.nick = 0;
    posten = null; modus = 'laufen';
    tasten.clear();
    meldung(STATIONEN[id] + ' verlassen');
  }

  // ---------- Tasten (Einfang-Phase, siehe REGEL) ----------
  // Nur Textfelder (Befund Prüfer R24, Soll 2: ein fokussierter Energie-Schieber schluckte sonst E/Esc)
  const TEXT = new Set(['text', 'search', 'number']);
  const istFeld = (t) => (t instanceof HTMLInputElement && TEXT.has(t.type)) || t instanceof HTMLTextAreaElement;
  function taste(e) {
    if (!aktiv || e.code === 'Tab') return;
    const runter = e.type === 'keydown';
    if (istFeld(e.target)) {
      if (runter && e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
      e.stopImmediatePropagation(); // Tippen: Zeichen kommen an (kein preventDefault), Flug/Flak/Menü nicht
      return;
    }
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault(); // WARUM: sonst springt der Fokus beim Loslassen in die Menüleiste des Browsers
      if (modus === 'posten') { umsehen = runter; lagetisch.setzeEingabe(!umsehen && posten === 'kapitaen'); }
      e.stopImmediatePropagation(); return;
    }
    const selbst = lenktSelbst();
    if (!runter) { tasten.delete(e.code); gesperrt.delete(e.code); lagetisch.beiTaste(e); return; } // keyup immer durch (eingabe.js braucht es)
    if (gesperrt.has(e.code)) { if (!e.repeat) gesperrt.delete(e.code); else { e.stopImmediatePropagation(); return; } }
    // Schieber/Knöpfe der Tafeln nicht fokussiert lassen — sonst bedient die Leertaste/Pfeile sie statt des Spiels
    if (document.activeElement instanceof HTMLInputElement && !istFeld(document.activeElement)) document.activeElement.blur();
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (modus === 'posten') stehAuf(); else if (document.pointerLockElement) document.exitPointerLock();
      return;
    }
    if (modus === 'posten' && selbst && FLUGTASTEN.has(e.code)) return; // Navigator fliegt von Hand: durchlassen
    e.stopImmediatePropagation();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (modus === 'laufen') {
      tasten.add(e.code);
      if (e.code === 'KeyE' && kandidat) uebernehme(kandidat);
    } else if (modus === 'posten') {
      if (e.code === 'KeyE') stehAuf();
      else if (e.code === 'KeyV' && posten === 'kapitaen') wechsleAnsicht();
      else lagetisch.beiTaste(e);
    }
  }
  addEventListener('keydown', taste, true);
  addEventListener('keyup', taste, true);
  // Befund Prüfer R24 (Soll 1): nach Alt+Tab kommt das Alt-Keyup nie an → hier ALLES zurückstellen, was Alt abschaltet
  addEventListener('blur', () => {
    tasten.clear(); gesperrt.clear(); umsehen = false; zieht = false;
    if (modus === 'posten') lagetisch.setzeEingabe(posten === 'kapitaen');
  });

  // ---------- Maus ----------
  leinwand.addEventListener('pointerdown', (e) => {
    if (!aktiv || modus !== 'laufen' || e.button !== 0) return;
    // Zeiger fangen (Maus = Kopf); WARUM zusätzlich Ziehen: im verdeckten Fenster / bei Automatisierung gibt es keinen Fang
    zieht = true;
    try { const r = leinwand.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* kein Fang möglich */ }
  });
  addEventListener('pointerup', () => { zieht = false; });
  addEventListener('mousemove', (e) => {
    if (!aktiv) return;
    if (modus === 'laufen' && (document.pointerLockElement === leinwand || zieht)) {
      kopf.gier -= e.movementX * MAUS; kopf.nick = Math.max(-1.35, Math.min(1.35, kopf.nick - e.movementY * MAUS));
    } else if (modus === 'posten' && umsehen) {
      versatz.gier = Math.max(-KOPF.gier, Math.min(KOPF.gier, versatz.gier - e.movementX * MAUS));
      versatz.nick = Math.max(-KOPF.nick, Math.min(KOPF.nick, versatz.nick - e.movementY * MAUS));
    }
  });

  // ---------- Umschalten ----------
  function umschalten() {
    aktiv = !aktiv;
    document.body.classList.toggle('in-bruecke', aktiv);
    if (aktiv) {
      dispatchEvent(new Event('blur')); // eingabe.js: gehaltene Flugtasten gelten als losgelassen
      if (modus === 'posten') cic.zeigePosten(posten);
      meldung('Brücke · W A S D laufen · Maus umsehen (Klick) · E Posten übernehmen · Tab Außenansicht');
    } else {
      if (modus === 'gleiten') { glt.t = 1; glt.danach?.(); }
      cic.zeigePosten(null); lagetisch.setzeEingabe(false); umsehen = false; tasten.clear();
      if (document.pointerLockElement) document.exitPointerLock();
    }
    return aktiv;
  }

  // ---------- Bild ----------
  function aktualisiere(dt, zeit) {
    if (!aktiv) return;
    if (zentrale.zustand.alarm !== alarmAlt) { alarmAlt = zentrale.zustand.alarm; raum.setzeAlarm(alarmAlt); }
    raum.aktualisiere(zeit, dt);
    if (modus === 'laufen') laufe(dt);
    if (modus === 'gleiten') {
      glt.t = Math.min(1, glt.t + dt / GLEITEN);
      const t = glt.t * glt.t * (3 - 2 * glt.t);
      pos.lerpVectors(glt.von, glt.nach, t);
      kopf.gier = glt.vonG + (glt.nachG - glt.vonG) * t; kopf.nick = glt.vonN + (glt.nachN - glt.vonN) * t;
      if (glt.t >= 1) glt.danach?.();
    }
    if (modus === 'posten' && !umsehen) {
      const k = Math.min(1, KOPF.zurueck * dt);
      versatz.gier -= versatz.gier * k; versatz.nick -= versatz.nick * k;
    }
    kamera.position.copy(pos);
    if (modus === 'laufen') kamera.position.y = AUGE;
    kamera.rotation.set(kopf.nick + versatz.nick, kopf.gier + versatz.gier, 0);
    lagetisch.aktualisiere(dt);
    schirme.aktualisiere(dt, zeit);

    // Hinweise
    kandidat = modus === 'laufen' ? sucheKandidat() : null;
    setzeHtml(ziel, kandidat ? '<b>E</b> ' + STATIONEN[kandidat].toUpperCase() + ' übernehmen' : '');
    kreuz.classList.toggle('an', modus === 'laufen');
    const fang = document.pointerLockElement === leinwand, selbstJetzt = lenktSelbst();
    const schluessel = modus + '|' + posten + '|' + fang + '|' + kapAnsicht + '|' + selbstJetzt;
    if (schluessel === hinweisFuer) return;
    hinweisFuer = schluessel;
    let h;
    if (modus === 'laufen') h = '<b>W A S D</b> laufen · <b>Umschalt</b> schneller · ' + (fang ? '<b>Maus</b> umsehen · <b>Esc</b> Zeiger frei' : '<b>Klick</b> = mit der Maus umsehen') + ' · <b>E</b> am Pult übernehmen · <b>Tab</b> Außenansicht';
    else if (modus === 'posten') {
      const auf = selbstJetzt ? '<b>Esc</b> aufstehen · Flugtasten steuern das Schiff' : '<b>E</b>/<b>Esc</b> aufstehen';
      h = '<b>Alt halten</b> = Kopf drehen · ' + auf + ' · <b>Tab</b> Außenansicht';
      if (posten === 'kapitaen') h += '<br><b>Klick</b> Ziel · <b>Strg</b> anhängen · <b>Umschalt</b> Höhe · <b>ziehen</b> Ausrichtung · <b>Rechtsklick</b> löschen · <b>Rad</b> Maßstab · <b>V</b> ' + (kapAnsicht ? 'gebeugt' : 'Draufsicht');
    } else h = '';
    setzeHtml(hinweis, h);
  }
  function zeichne() { bild.zeichnen(raum.szene, kamera); }

  return {
    get aktiv() { return aktiv; }, umschalten, aktualisiere, zeichne, kamera, lagetisch,
    get lenktSelbst() { return aktiv && lenktSelbst(); },
    get modus() { return modus; }, get posten() { return posten; },
    // Testhilfen (verdecktes Pane, Konsole)
    test: {
      geheZu(id) { const p = raum.posten[id]; pos.set(p.stand.x, AUGE, p.stand.z); blickWinkel(pos, p.blick, kopf); return id; },
      uebernehme, stehAuf, get pos() { return pos.clone(); }, get kopf() { return { ...kopf }; }, versatz,
      setzeUmsehen(an) { umsehen = !!an; },
      taste(code, art = 'keydown') { taste({ type: art, code, key: code === 'Escape' ? 'Escape' : code, target: document.body, repeat: false, preventDefault() {}, stopImmediatePropagation() {} }); },
    },
  };
}
