// ZWECK: Bildschirme an den Pulten der Brücke (R24) — damit der Raum lebt, auch wenn niemand am Posten sitzt:
//        Übersichtsschirm = 2D-Lageschirm der CIC (lageschirm.js) als Textur; Pult-Schirme mit Röhren-Kennzahlen
//        (Navigator: Fahrt/Bug/Route · Waffen: kleiner Lageschirm · Crew & Mechanik: Schadensbalken · Kapitän: Bordbuch).
//        R27: Lage-Schirme neben den Hauptschirmen — Waffen: eigener Lageschirm (Kontakte, Priorität des Kapitäns),
//        Technik: Schadenstafel (schadensbild.js, Schiffbauer). Klicks kommen als UV vom Fadenkreuz (bruecke.js).
//        R30: die Schadenstafel zusätzlich groß als Raum-Projektion (raum.projektion, gleiche Textur).
//        R32 (Nutzer: „die manuelle Turmkontrolle am Waffentechnikerplatz ist nicht intuitiv“): Waffen-Lage-Schirm = Feuerleit-
//        Schirm (feuerleitung.js, Schiffbauer): links Türme auf der Schiffs-Draufsicht wählen, rechts Ziel auf dem Radar anklicken.
// LIEFERT: erstelleSchirme({ raum, gefecht, zentrale, sende?, meldung?, beiKontakt?(zielId) (R31) }) → { aktualisiere(dt, zeit), zeiger(id, u, v),
//          klick(id, u, v, taste, mods, { truppNr }) → true wenn behandelt }
// REGEL: liest nur. Feste Leinwände, Zeichnen ≤ 5 Hz (Übersicht 10 Hz) und nur, solange die Brücke gezeigt wird.
import * as THREE from 'three';
import { erstelleLageschirm } from '../cic/lageschirm.js';
import { FAHRTSTUFEN, STATIONEN } from '../netz/stationsbefehle.js';
import { zuWelt } from '../sim/ki/schiffsrahmen.js';
import { erstelleSchadensbild } from './schadensbild.js';
import { erstelleFluglage } from './fluglage.js';
import { erstelleFeuerleitung } from './feuerleitung.js';
import { erstellePilotRoute } from './pilotroute.js';

const GRUEN = '#8affa8', MATT = '#4f9a66', BERN = '#e0a040', ROT = '#ff5a3a';
const BLAU = '#6ab4ff'; // R33d: Route/Wegpunkte (wie Lagetisch und Lage-Schirme)
const VOR = { x: 0, y: 0, z: 1 };

/** Seitenverhältnis einer PlaneGeometry (Breite/Höhe) oder null. */
export const seiten = (m) => { const p = m?.geometry?.parameters; return p?.width && p?.height ? p.width / p.height : null; };
function textur(mesh, breite, hoehe) {
  const canvas = document.createElement('canvas');
  canvas.width = breite; canvas.height = hoehe;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (mesh?.material) { mesh.material.map = tex; mesh.material.color.setRGB(1.15, 1.15, 1.15); mesh.material.needsUpdate = true; }
  return { canvas, ctx: canvas.getContext('2d'), tex };
}
const grad3 = (rad) => String(Math.round(((rad * 180 / Math.PI) % 360 + 360) % 360) % 360).padStart(3, '0');
const uhrzeit = (takt) => { const s = Math.floor(takt / 60); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

export function erstelleSchirme({ raum, gefecht, zentrale, sende = () => {}, meldung = () => {}, beiKontakt = null, turmWahl = null, weiseZu = null }) {
  const Zs = zentrale.zustand, P = raum.posten;
  const ueber = raum.uebersicht ? textur(raum.uebersicht, 1024, 576) : null;
  const ueberSchirm = ueber ? erstelleLageschirm({ canvas: ueber.canvas, gefecht, zentrale, feste: { breite: 1024, hoehe: 576 } }) : null;
  if (ueberSchirm) ueberSchirm.massstab = 3500;
  const nav = P.navigator?.schirm ? textur(P.navigator.schirm, 512, 320) : null;
  const waf = P.waffen?.schirm ? textur(P.waffen.schirm, 512, 384) : null;
  const wafSchirm = waf ? erstelleLageschirm({ canvas: waf.canvas, gefecht, zentrale, feste: { breite: 512, hoehe: 384 } }) : null;
  if (wafSchirm) wafSchirm.massstab = 2200;
  const tech = P.technik?.schirm ? textur(P.technik.schirm, 512, 320) : null;
  const kap = P.kapitaen?.schirm ? textur(P.kapitaen.schirm, 512, 320) : null;
  // R27: Lage-Schirme
  const wafLage = P.waffen?.lage ? textur(P.waffen.lage, 768, 576) : null;
  // R32: mit gemeinsamer Turm-Auswahl (CIC) → Feuerleit-Schirm; ohne (Tests/alte Aufrufer) der Lageschirm wie bisher
  const feuer = wafLage && turmWahl ? erstelleFeuerleitung({ canvas: wafLage.canvas, gefecht, zentrale, wahl: turmWahl,
    weiseZu: weiseZu ?? ((zielId, tuerme) => sende({ station: 'waffen', art: 'zuweisung', tuerme, zielId })), meldung }) : null;
  const wafLageSchirm = wafLage && !feuer ? erstelleLageschirm({ canvas: wafLage.canvas, gefecht, zentrale, feste: { breite: 768, hoehe: 576 } }) : null;
  if (wafLageSchirm) wafLageSchirm.massstab = 3000;
  const tecLage = P.technik?.lage ? textur(P.technik.lage, 880, 480) : null;
  const schaden = tecLage ? erstelleSchadensbild({ canvas: tecLage.canvas, gefecht, zentrale }) : null;
  // R30 (Nutzer: „die Schadensanzeige auch nochmal groß in den Raum projizieren“): dieselbe Textur auf die Raum-Projektion
  // (Setbauer, E-R30-2) — WARUM dieselbe: kein zweites Zeichnen, Projektion und Pult zeigen garantiert dasselbe
  if (tecLage && raum.projektion) raum.projektion.setzeKarte(tecLage.tex);
  // R28: Navigator-Lage-Schirm = Fluglage (Gier/Nick/Roll in drei Ansichten, Schiffbauer)
  const navLage = P.navigator?.lage ? textur(P.navigator.lage, 1056, 480) : null;
  const fluglage = navLage ? erstelleFluglage({ canvas: navLage.canvas, gefecht }) : null;
  // R33e: Routen-Monitor des Piloten auf der Navigator-Haube (bausteine.js nav.oben.route)
  const pilotMesh = P.navigator?.oben?.route ?? null;
  // R34: Leinwand im Seitenverhältnis des Monitors (Aufsatz 3:1, Setbauer) — sonst verzerrt
  const pilot = pilotMesh ? textur(pilotMesh, 1200, Math.round(1200 / (seiten(pilotMesh) ?? 1024 / 455))) : null;
  const pilotRoute = pilot ? erstellePilotRoute({ canvas: pilot.canvas, gefecht, zentrale }) : null;
  // R34 Aufsatz-Monitore (Setbauer, 3:1): Waffen-Status und Reaktor/Energie — Kennzahlen auf einen Blick
  const statusMesh = P.waffen?.oben?.status ?? null, reaktorMesh = P.technik?.oben?.reaktor ?? null;
  const status = statusMesh ? textur(statusMesh, 960, Math.round(960 / (seiten(statusMesh) ?? 3))) : null;
  const reaktor = reaktorMesh ? textur(reaktorMesh, 960, Math.round(960 / (seiten(reaktorMesh) ?? 3))) : null;
  function zeichneStatus() {
    const { ctx, canvas: c, tex } = status, W = c.width, H = c.height, Wz = Zs.waffen, Wk = zentrale.wirkung;
    ctx.fillStyle = '#040806'; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = 'bold 26px Consolas, monospace';
    ctx.fillStyle = Wk.feuerFrei ? GRUEN : BERN; ctx.fillText(Wk.feuerFrei ? 'FEUER FREI' : 'GESICHERT', 18, H * 0.22);
    ctx.fillStyle = GRUEN; ctx.font = '21px Consolas, monospace';
    ctx.fillText((Wz.modus === 'zielfeuer' ? 'ZIELFEUER' : 'SPERRFEUER') + ' · REICHWEITE ' + ((Wz.reichweite ?? 2500) / 1000).toFixed(1).replace('.', ',') + ' km', 18, H * 0.5);
    const aus = Wk.tuermeAus?.length ?? 0, n = gefecht.flak.tuerme.length;
    ctx.fillStyle = aus ? BERN : MATT; ctx.fillText('TÜRME ' + (n - aus) + '/' + n + ' BEREIT · ABSCHÜSSE ' + (gefecht.zaehler?.abschuesse ?? 0), 18, H * 0.78);
    const h = Wz.hand?.turm ?? -1;
    ctx.textAlign = 'right'; ctx.font = 'bold 24px Consolas, monospace';
    ctx.fillStyle = h >= 0 ? BERN : MATT; ctx.fillText(h >= 0 ? 'HAND · TURM ' + String(h).padStart(2, '0') : 'AUTOMATIK', W - 18, H * 0.22);
    if (Wz.zielVorgabe !== null) { ctx.fillStyle = ROT; ctx.font = '21px Consolas, monospace'; ctx.fillText('PRIO ZIEL ' + String(Wz.zielVorgabe).padStart(2, '0'), W - 18, H * 0.5); }
    tex.needsUpdate = true;
  }
  function zeichneReaktor() {
    const { ctx, canvas: c, tex } = reaktor, W = c.width, H = c.height, E = Zs.energie;
    ctx.fillStyle = '#040806'; ctx.fillRect(0, 0, W, H);
    const mitte = Zs.bereiche.find((b) => b.id === 'mitte'), rz = mitte ? mitte.zustand : 1;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = 'bold 24px Consolas, monospace';
    ctx.fillStyle = rz < 0.4 ? ROT : rz < 0.7 ? BERN : GRUEN; ctx.fillText('REAKTOR ' + Math.round(rz * 100) + ' %', 18, H * 0.2);
    ctx.textAlign = 'right'; ctx.fillStyle = GRUEN;
    ctx.fillText('RUMPF ' + Math.round(100 * gefecht.schiff.z.hp / (gefecht.welt?.werte?.hpMax || 1)) + ' %', W - 18, H * 0.2);
    const reihen = [['ANTRIEB', E.antrieb], ['WAFFEN', E.waffen], ['REPARATUR', E.reparatur]];
    ctx.font = '19px Consolas, monospace';
    reihen.forEach(([name, wert], i) => {
      const y = H * (0.45 + i * 0.19), x0 = 190, b = W - x0 - 90;
      ctx.textAlign = 'left'; ctx.fillStyle = MATT; ctx.fillText(name, 18, y);
      ctx.strokeStyle = '#2c4a34'; ctx.strokeRect(x0, y - 9, b, 18);
      ctx.fillStyle = GRUEN; ctx.fillRect(x0 + 1, y - 8, Math.max(0, (b - 2) * wert / 100), 16);
      ctx.textAlign = 'right'; ctx.fillText(wert + ' %', W - 18, y);
    });
    tex.needsUpdate = true;
  }
  let uhrU = 0, uhrP = 0, uhrL = 0, uhrF = 0, uhrR = 0;
  const bug = { x: 0, y: 0, z: 0 }, buch = [];

  function kopf(ctx, b, h, titel) {
    ctx.fillStyle = '#030805'; ctx.fillRect(0, 0, b, h);
    ctx.fillStyle = 'rgba(40, 90, 55, 0.25)'; ctx.fillRect(0, 0, b, 34);
    ctx.font = 'bold 22px Consolas, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = BERN; ctx.fillText(titel, 14, 18);
    ctx.font = '22px Consolas, monospace';
  }
  function zeile(ctx, y, links, rechts, farbe = GRUEN) {
    ctx.fillStyle = MATT; ctx.textAlign = 'left'; ctx.fillText(links, 14, y);
    ctx.fillStyle = farbe; ctx.textAlign = 'right'; ctx.fillText(rechts, 498, y);
  }

  function zeichneNavigator() {
    const { ctx, tex } = nav, z = gefecht.schiff.z, N = Zs.navigator, Rt = Zs.route;
    kopf(ctx, 512, 320, 'NAVIGATOR · RUDER');
    zuWelt(z, VOR, bug);
    const routeAn = Rt && Rt.folgt && Rt.anzahl > 0;
    zeile(ctx, 62, 'RUDER', routeAn ? 'ROUTE' : N.kursAktiv ? 'AUTOPILOT' : 'HAND', routeAn ? BLAU : GRUEN); // R33d: Route = blau
    zeile(ctx, 96, 'BUG', grad3(Math.atan2(-bug.x, bug.z)) + '°');
    zeile(ctx, 130, 'FAHRT', Math.round(Math.hypot(z.vel.x, z.vel.y, z.vel.z)) + ' m/s');
    zeile(ctx, 164, 'STUFE', N.fahrtAktiv ? FAHRTSTUFEN[N.stufe + 1].name.toUpperCase() : 'Hand');
    zeile(ctx, 198, 'HEBEL', Math.round(z.hebel * 100) + ' %');
    zeile(ctx, 232, 'WEGPUNKTE', Rt && Rt.anzahl ? (Math.min(Rt.ziel + 1, Rt.anzahl)) + ' / ' + Rt.anzahl : '—', Rt && Rt.anzahl ? BLAU : undefined);
    zeile(ctx, 266, 'REST', Rt && Rt.anzahl && Number.isFinite(Rt.restWeg) ? (Rt.restWeg / 1000).toFixed(2) + ' km' : '—');
    tex.needsUpdate = true;
  }
  function zeichneTechnik() {
    const { ctx, tex } = tech;
    kopf(ctx, 512, 320, 'CREW & MECHANIK');
    Zs.bereiche.forEach((b, i) => {
      const y = 52 + i * 42;
      ctx.fillStyle = MATT; ctx.textAlign = 'left'; ctx.font = '18px Consolas, monospace'; ctx.fillText(b.name.toUpperCase(), 14, y + 10);
      ctx.strokeStyle = '#2c4a34'; ctx.strokeRect(14, y + 20, 484, 12);
      ctx.fillStyle = b.stufe === 2 ? ROT : b.stufe === 1 ? BERN : GRUEN;
      ctx.fillRect(15, y + 21, Math.max(0, 482 * b.zustand), 10);
    });
    tex.needsUpdate = true;
  }
  function zeichneKapitaen() {
    const { ctx, tex } = kap;
    kopf(ctx, 512, 320, 'BORDBUCH · ALARM ' + ({ gruen: 'GRÜN', gelb: 'GELB', rot: 'ROT' })[Zs.alarm]);
    ctx.font = '17px Consolas, monospace'; ctx.textAlign = 'left';
    zentrale.ansagen(9, buch).forEach((a, i) => {
      ctx.fillStyle = MATT; ctx.fillText(uhrzeit(a.takt) + ' ' + (STATIONEN[a.station] ?? a.station).slice(0, 9).toUpperCase(), 14, 56 + i * 29);
      ctx.fillStyle = /AUSGEFALLEN|ALARM ROT/.test(a.text) ? ROT : GRUEN; ctx.fillText(a.text.slice(0, 30), 190, 56 + i * 29);
    });
    tex.needsUpdate = true;
  }

  function aktualisiere(dt, zeit) {
    ueberSchirm?.spurTakt(dt); wafSchirm?.spurTakt(dt); wafLageSchirm?.spurTakt(dt);
    if (pilotRoute && (uhrR += dt) >= 1 / 8) { uhrR = 0; pilotRoute.zeichne(zeit); pilot.tex.needsUpdate = true; pilotMesh.material.color.setScalar(1.1 * (raum.schirmHell ?? 1)); }
    if (fluglage && (uhrF += dt) >= 1 / 24) { uhrF = 0; fluglage.zeichne(zeit); navLage.tex.needsUpdate = true; }
    if ((uhrL += dt) >= 1 / 12) {
      uhrL = 0;
      if (feuer) { feuer.zeichne(zeit); wafLage.tex.needsUpdate = true; }
      else if (wafLageSchirm) { wafLageSchirm.zeichne(zeit); wafLage.tex.needsUpdate = true; }
      if (schaden) { schaden.zeichne(zeit); tecLage.tex.needsUpdate = true; }
    }
    if (ueberSchirm && (uhrU += dt) >= 0.1) { uhrU = 0; ueberSchirm.zeichne(zeit); ueber.tex.needsUpdate = true; }
    if ((uhrP += dt) >= 0.2) {
      uhrP = 0;
      if (nav) zeichneNavigator();
      if (waf) { wafSchirm.zeichne(zeit); waf.tex.needsUpdate = true; }
      if (tech) zeichneTechnik();
      if (status) zeichneStatus();
      if (reaktor) zeichneReaktor();
      if (kap) zeichneKapitaen();
    }
  }
  /** Hover auf den Lage-Schirmen (u/v null = weg). R32: Feuerleit-Schirm hebt Turm/Kontakt hervor. */
  function zeiger(id, u, v) { if (feuer) feuer.zeiger(id === 'waffen' ? u : null, id === 'waffen' ? v : null); }
  /** Klick auf einen Lage-Schirm (UV, v = 1 oben). Technik: Bereich anklicken = gewählten Trupp dorthin schicken. */
  function klick(id, u, v, taste, mods, { truppNr = 1 } = {}) {
    if (id === 'technik' && schaden && taste === 0) {
      const bereich = schaden.bereichAm(u, v);
      if (!bereich) return true;
      const r = sende({ station: 'technik', art: 'trupp', nr: truppNr, bereich });
      meldung(r && r.ok === false ? 'Trupp abgewiesen: ' + r.grund : 'Trupp ' + truppNr + ' → ' + (Zs.bereiche.find((b) => b.id === bereich)?.name ?? bereich));
      return true;
    }
    // R31 (Nutzer: „der Waffentechniker kann keine Ziele auf seinem Radar anklicken“): Klick auf einen Kontakt = auswählen
    // (sind Türme gewählt, bekommen sie das Ziel — cic.waehleKontakt)
    if (id === 'waffen' && feuer) return feuer.klick(u, v, taste, { strg: !!mods?.strg, umschalt: !!mods?.umschalt }) || true;
    if (id === 'waffen' && wafLageSchirm && taste === 0) {
      const zid = wafLageSchirm.kontaktAm(u * wafLage.canvas.width, (1 - v) * wafLage.canvas.height);
      if (zid !== null) { beiKontakt?.(zid); meldung('Waffen: Kontakt ' + String(zid).padStart(2, '0') + ' gewählt'); }
      return true;
    }
    return true;
  }
  // R33c: alle Schirm-Leinwände für die Glitch-Regie (glitch.js) — { canvas, ctx, tex }
  const leinwaende = [ueber, nav, waf, tech, kap, wafLage, tecLage, navLage, pilot, status, reaktor].filter(Boolean);
  return { aktualisiere, zeiger, klick, fluglage, leinwaende, ueberSchirm }; // R34: ueberSchirm folgt dem Lagetisch (bruecke.js)
}
