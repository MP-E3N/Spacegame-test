// ZWECK: Gefechtstest (Runde 14, Nutzer: „das Schiff fliegen und von gegnerischen Schiffen angegriffen werden“) —
//        Bollwerk mit 14 Flak-Türmen fliegen (Steuerung wie im Freiflug), Kanonenboote greifen in Wellen an.
// ABLAUF: Renderer/Weltraum/Schiff/Kamera wie main.js → feste Sim 60 Hz (src/sim/gefecht.js) → interpolierte Darstellung:
//         Schiff, Turm-Modelle (von der Flak-Grafik gedreht), Flak-Effekte, Angreifer (Drohnen-Platzhalter), deren Geschosse.
// REGEL: Sim kennt keine Grafik; Ereignisse je Sim-Schritt an die Grafik (grafik.nachSchritt). Flak-Standards = Konfig T1.
import * as THREE from 'three';
import { erstelleRenderer } from '../grafik/renderer.js';
import { erstelleStaub } from '../grafik/staub.js';
import { erstelleAsteroiden } from '../grafik/asteroiden.js';
import { erstelleBollwerk } from '../grafik/schiff/bollwerk.js';
import { erstelleKamera } from '../grafik/kamera.js';
import { erstelleActionKamera } from '../grafik/actionkamera.js';
import { erstelleFlakGrafik, GRAFIK_REGLER, SPUR_IMMER_STANDARD } from '../grafik/waffen/flakgrafik.js';
import { erstelleAngreiferGeschossGrafik } from '../grafik/waffen/angreifergeschosse.js';
import { erstelleRaketenGrafik } from '../grafik/waffen/raketengrafik.js';
import { erstelleDrohnenGrafik } from '../labor/drohnen.js';
import { lokaleGeschwindigkeit } from '../sim/schiff.js';
import { erstelleGefecht } from '../sim/gefecht.js';
import { FLAK_REICHWEITE, FLAK_BLASE } from '../sim/waffen/flak.js';
import { erstelleBlasenGrafik } from '../grafik/waffen/blasengrafik.js';
import { leseEingabe } from '../eingabe.js';
import { zeigeHud, zeigeMeldung, hilfeUmschalten, ladenFertig, zeigeSchiff } from '../hud.js';
import { formZuSchiff } from '../sim/form/bauteile.js';
import { formId } from '../sim/form/form.js';
import { erstelleFormSchiff } from '../grafik/form/schiff.js';
import { BEISPIEL_SCHIFFE } from '../sim/form/beispiele.js';
import { erstelleCic } from '../cic/cic.js';
import { erstelleBruecke, BRUECKEN_VARIANTEN } from '../grafik/bruecke/raum.js';
import { erstelleBrueckenAnsicht } from '../bruecke/bruecke.js';
import { schluesselFuer, startVariante, naechsteVariante as folgeVariante } from './brueckenwahl.js';
import { erstelleKonsole } from './konsole.js';
import { erstelleTon } from '../ton/ton.js';
import { erstelleRauschen } from './rauschen.js';

const SCHRITT = 1 / 60;
const LEER_BEFEHL = Object.freeze({});
const KAMERA_NAMEN = { verfolger: 'Verfolger', kino: 'Kino — Action-Kamera (Wackeln: ⚙ REGLER)', weit: 'Übersicht', frei: 'Frei — Maus ziehen, Rad zoomt' };

const bild = erstelleRenderer(document.getElementById('leinwand'));
bild.camera.far = Math.max(bild.camera.far, 12000); bild.camera.updateProjectionMatrix(); // Angreifer sammeln sich auf 1,8–2,6 km
const staub = erstelleStaub(bild.scene);
const asteroiden = erstelleAsteroiden(bild.scene);
// R21 (Nutzer: „ich kann gespeicherte Formen nicht im Gefecht testen“): gefecht.html?form=<Name> lädt eine Werkstatt-Form
// als eigenes Schiff. WARUM vor dem ersten Bild (await): das Schiff bringt sein Heck-Licht mit (Lichtanzahl fest, Regel 5).
// WARUM dasselbe daten-Objekt an Sim und Grafik: die Turm-Modelle werden über die Turm-id den Flak-Lafetten zugeordnet.
const formName = new URLSearchParams(location.search).get('form');
let formDaten = null, formFehler = '';
if (formName) {
  try {
    // R23: eingebaute Beispielschiffe (SL-01 Silberlanze) über ?form=beispiel:<Name> — WARUM nicht in konfig/formen: dort liegen nur die Entwürfe des Nutzers
    const beispiel = formName.startsWith('beispiel:') ? BEISPIEL_SCHIFFE.find((b) => b.name === formName.slice(9)) : null;
    if (beispiel) formDaten = formZuSchiff(structuredClone(beispiel));
    else {
      const r = await fetch('/api/formen/' + encodeURIComponent(formName)); const d = await r.json();
      if (!r.ok) throw new Error(d.fehler ?? r.status);
      formDaten = formZuSchiff(d);
    }
  } catch (f) { console.error(f); formFehler = 'Form „' + formName + '“ ließ sich nicht laden — ' + (f.message ?? f) + ' · Bollwerk statt dessen'; }
}
const modell = formDaten ? erstelleFormSchiff(bild.scene, formDaten) : erstelleBollwerk(bild.scene);
const SCHIFFSNAME = formDaten ? (modell.kennung + ' ' + modell.name).trim() : 'BOLLWERK';
const kamera = erstelleKamera(bild.camera);
kamera.setzeSkala(modell.laenge / 150);
bild.setzeSchattenRadius(Math.max(110, modell.laenge * 0.62));

const gefecht = formDaten ? erstelleGefecht({ typ: formId(formDaten.name), daten: formDaten, werte: formDaten.werte }) : erstelleGefecht();
// R35 (Nutzer: „Action-Cam überarbeiten — bei BSG werden oft Kameras/Winkel gewechselt, herangezoomt und gewackelt“):
// EINE Regie (Flugsystem) für den rechten Brückenschirm (Außen-Feed) und die Außenansicht „Kino“ (C). WARUM eine: Brücke und
// Außenansicht sind nie gleichzeitig zu sehen — es bewegt immer genau ein Aufrufer die Regie.
const kino = erstelleActionKamera({ gefecht, laenge: modell.laenge });
kamera.setzeKino(kino);
const { welt, schiff, flak, angreifer } = gefecht;
const sim = schiff;
// Turm-Modelle des Schiffs in der Reihenfolge der Flak-Lafetten (Zuordnung über die Schiffs-Turm-id)
const grafik = erstelleFlakGrafik(bild.scene, bild.camera, { turmModelle: gefecht.lafetten.map((l) => modell.tuerme[l.id]) });
// WARUM größer als im Labor: Kanonenboote sollen im Gefecht auch auf 1–2 km als Schiff mit rotem Auge lesbar sein (Spieltest R14)
const feindGrafik = erstelleDrohnenGrafik(bild.scene, angreifer.ziele.length, /* R28: 34 Plätze mit Spawns */ { skala: 2, augePx: 6 });
const feindFeuer = erstelleAngreiferGeschossGrafik(bild.scene, { max: angreifer.geschosse.max });
// R36 Testraketen (R38: Abwehrblase/NB-PDC entfernt — die Flak schießt selbst auf Raketen)
const raketenGrafik = erstelleRaketenGrafik({ szene: bild.scene, gefecht });

// Flak-Befehl (Seite → Sim): Standards wie im Labor, Killzone/Räume rechnet die KI im Schiffsrahmen
// R23: modus/Freigabe/Munition/Zielvorgabe kommen aus der Gefechtszentrale (Waffen-Posten) — darum hier ohne modus.
const flakBefehl = { feuerFrei: true, folgen: true, schirmAbstand: 800, v0: 1100 };
const zentrale = gefecht.zentrale;
const cic = erstelleCic({ gefecht, zentrale, flakBefehl, name: SCHIFFSNAME, sende: (b) => zentrale.befehl(b) });
// R24: Tab = begehbare Brücke ↔ Außenansicht (Nutzer: „ein 3D-Raum, in dem die Stationen stehen, an die man laufen kann“).
// Die CIC-Tafeln erscheinen dort einzeln am übernommenen Posten (cic.zeigePosten).
// R28 Ton (Toningenieur): startet bei der ersten Geste (Autoplay-Regel); M = Ton an/aus
const ton = erstelleTon();
const tonStart = () => { ton.start(); removeEventListener('pointerdown', tonStart, true); removeEventListener('keydown', tonStart, true); };
addEventListener('pointerdown', tonStart, true); addEventListener('keydown', tonStart, true);
// R30 (Nutzer: „bitte einen Button hinzufügen, um Sound zu deaktivieren“): Knopf oben rechts (Außenansicht + Brücke), gemerkt
const TON_SCHLUESSEL = 'schwarmfront.tonAus';
const tonKnopf = document.createElement('button'); tonKnopf.id = 'ton-knopf'; tonKnopf.type = 'button';
tonKnopf.title = 'Ton an/aus (Taste M)';
function setzeTon(aus, melden = true) {
  ton.stumm(aus);
  tonKnopf.textContent = aus ? '🔇 TON AUS (M)' : '🔊 TON AN (M)'; tonKnopf.classList.toggle('aus', aus);
  try { if (aus) localStorage.setItem(TON_SCHLUESSEL, '1'); else localStorage.removeItem(TON_SCHLUESSEL); } catch { /* ohne Speicher */ }
  if (melden) zeigeMeldung('Ton ' + (aus ? 'AUS' : 'AN') + ' (M)');
}
let tonAusGemerkt = false;
try { tonAusGemerkt = localStorage.getItem(TON_SCHLUESSEL) === '1'; } catch { /* egal */ }
setzeTon(tonAusGemerkt, false);
tonKnopf.addEventListener('click', () => setzeTon(!ton.istStumm));
document.body.append(tonKnopf);
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyM' || e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  setzeTon(!ton.istStumm);
}, true);
// R33b (Nutzer: „bitte einen Pause-Button hinzufügen“): P / Knopf hält die Simulation an (Bild, Brücke und Umsehen laufen weiter)
let pausiert = false, pauseUhr = 0;
const pauseKnopf = document.createElement('button'); pauseKnopf.id = 'pause-knopf'; pauseKnopf.type = 'button';
pauseKnopf.title = 'Spiel anhalten / weiter (Taste P)';
const pauseSchild = document.createElement('div'); pauseSchild.id = 'pause-schild';
pauseSchild.innerHTML = '⏸ PAUSE<small>P = weiter</small>';
function setzePause(an, melden = true) {
  pausiert = !!an; pauseUhr = 0;
  document.body.classList.toggle('pausiert', pausiert);
  pauseKnopf.textContent = pausiert ? '▶ WEITER (P)' : '⏸ PAUSE (P)'; pauseKnopf.classList.toggle('an', pausiert);
  if (melden) zeigeMeldung(pausiert ? 'PAUSE — Simulation angehalten (P = weiter)' : 'Weiter');
}
setzePause(false, false);
pauseKnopf.addEventListener('click', () => setzePause(!pausiert));
document.body.append(pauseKnopf, pauseSchild);
// R33b (Nutzer: „digitales Bildrauschen, retromäßig, mit Button zum Aktivieren und Deaktivieren“): F9 / Knopf, gemerkt
const RAUSCHEN_SCHLUESSEL = 'schwarmfront.rauschen';
const rauschen = erstelleRauschen();
const rauschenKnopf = document.createElement('button'); rauschenKnopf.id = 'rauschen-knopf'; rauschenKnopf.type = 'button';
rauschenKnopf.title = 'Retro-Bildrauschen an/aus (Taste F9)';
function setzeRauschen(an, melden = true) {
  rauschen.setze(an);
  rauschenKnopf.textContent = an ? '▦ RAUSCHEN AN (F9)' : '▦ RAUSCHEN AUS (F9)'; rauschenKnopf.classList.toggle('an', an);
  try { localStorage.setItem(RAUSCHEN_SCHLUESSEL, an ? '1' : '0'); } catch { /* ohne Speicher */ }
  if (melden) zeigeMeldung('Bildrauschen ' + (an ? 'AN' : 'AUS') + ' (F9)');
}
{ let gemerkt = '1'; try { gemerkt = localStorage.getItem(RAUSCHEN_SCHLUESSEL) ?? '1'; } catch { /* Standard: an */ } setzeRauschen(gemerkt === '1', false); }
rauschenKnopf.addEventListener('click', () => setzeRauschen(!rauschen.an));
document.body.append(rauschenKnopf);
addEventListener('keydown', (e) => {
  if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.code === 'KeyP') setzePause(!pausiert);
  else if (e.code === 'F9') { e.preventDefault(); setzeRauschen(!rauschen.an); }
}, true);
// R35 (Nutzer: „bitte einen FPS-Zähler hinzufügen“): Bilder/s + mittlere und schlechteste Bildzeit der letzten 0,5 s,
// Außenansicht unten rechts über „Esc Menü“, Brücke unten rechts. F7 blendet ihn aus (gemerkt). WARUM schlechteste Bildzeit
// zusätzlich: Ruckler (einzelne lange Bilder) verschwinden im Mittelwert.
const FPS_SCHLUESSEL = 'schwarmfront.fps';
const fpsSchild = document.createElement('div'); fpsSchild.id = 'fps-zaehler'; fpsSchild.title = 'Bilder pro Sekunde (F7 = aus/an)';
const fpsMess = { bilder: 0, summe: 0, max: 0, uhr: 0 };
function setzeFps(an) {
  fpsSchild.classList.toggle('an', an);
  try { localStorage.setItem(FPS_SCHLUESSEL, an ? '1' : '0'); } catch { /* ohne Speicher */ }
}
{ let gemerkt = '1'; try { gemerkt = localStorage.getItem(FPS_SCHLUESSEL) ?? '1'; } catch { /* Standard: an */ } setzeFps(gemerkt === '1'); }
document.body.append(fpsSchild);
addEventListener('keydown', (e) => {
  if (e.code !== 'F7' || e.repeat) return;
  e.preventDefault(); setzeFps(!fpsSchild.classList.contains('an'));
}, true);
/** Je Bild mit der echten Bildzeit (s) — schreibt die Anzeige nur alle 0,5 s. */
function messeFps(echt) {
  fpsMess.bilder++; fpsMess.summe += echt; fpsMess.max = Math.max(fpsMess.max, echt);
  if ((fpsMess.uhr += echt) < 0.5) return;
  const fps = fpsMess.bilder / fpsMess.summe, ms = fpsMess.summe / fpsMess.bilder * 1000;
  fpsSchild.textContent = 'FPS ' + Math.round(fps) + ' · ' + ms.toFixed(1).replace('.', ',') + ' ms · max ' + Math.round(fpsMess.max * 1000) + ' ms';
  fpsSchild.classList.toggle('schlecht', fps < 45); fpsSchild.classList.toggle('mittel', fps >= 45 && fps < 55);
  fpsMess.bilder = 0; fpsMess.summe = 0; fpsMess.max = 0; fpsMess.uhr = 0;
}
// R28 (Nutzer: „erstelle eine andere Variante, gib mir eine Möglichkeit durchzuwechseln“): Wahl gemerkt, F8/Knopf wechselt
// und lädt die Seite neu (WARUM neu laden: Raum, Lichter und Shader hängen an vielen Stellen — ein sauberer Neuaufbau ist sicherer)
// R47 (Nutzer: „Träger gewählt → man sitzt dort“): Schiff mit Brückenanker startet in der Glasfront-Brücke; Varianten mit
// anker: true werden bei Schiffen ohne Anker übersprungen, eigener Merk-Schlüssel je Art (brueckenwahl.js)
const HAT_ANKER = !!modell.bruecke;
const VARIANTE_SCHLUESSEL = schluesselFuer(HAT_ANKER);
let brueckeVariante = null;
try { brueckeVariante = localStorage.getItem(VARIANTE_SCHLUESSEL); } catch { /* ohne Speicher: Standard */ }
brueckeVariante = startVariante(BRUECKEN_VARIANTEN, brueckeVariante, HAT_ANKER);
const raum = erstelleBruecke({ renderer: bild.renderer, variante: brueckeVariante });
// R47 Glasblick: die Außen-Effekte lesen bild.camera (Flak-Rauch: Sortierung, Sonnenrichtung, Mindest-px; Gegner: Mindest-px)
// und der Staub wandert mit der Kamera — in der Glas-Brücke folgen beide der Glasblick-Kamera. WARUM bild.camera nachführen
// statt die Effekte umzubauen: die Effekte halten die Kamera seit dem Erzeugen; ein Bild Verzug (sie rechnen vor dem Kopf
// der Brückenkamera) sieht man nicht. Den Bildwinkel der Außenansicht merken und beim Hinausgehen zurückstellen
// (kamera.js setzt ihn außer im Kino nicht selbst); near/far bleiben unberührt.
let glasFovAussen = null;
function folgeGlasblick(k) {
  if (glasFovAussen === null) glasFovAussen = bild.camera.fov;
  bild.camera.position.copy(k.position); bild.camera.quaternion.copy(k.quaternion);
  if (bild.camera.fov !== k.fov) { bild.camera.fov = k.fov; bild.camera.updateProjectionMatrix(); }
  bild.camera.updateMatrixWorld();
  staub.aktualisiere(k.position, sim.z.vel);
}
function aussenFovZurueck() {
  if (glasFovAussen === null) return;
  bild.camera.fov = glasFovAussen; bild.camera.updateProjectionMatrix(); glasFovAussen = null;
}
const bruecke = erstelleBrueckenAnsicht({ bild, raum, gefecht, zentrale, cic, sende: (b) => zentrale.befehl(b), leinwand: bild.renderer.domElement, meldung: zeigeMeldung, ton,
  turmModell: (i) => modell.tuerme?.[gefecht.lafetten[i]?.id] ?? null, // R34: Geschützkamera hängt am Turm-Modell
  // R47: Schiffslage für den Glasblick — DIESELBEN Objekte wie für modell.darstellen (Getter: lagePos entsteht weiter unten)
  aussen: { get pos() { return lagePos; }, get rot() { return lageRot; }, modell, vorZeichnen: folgeGlasblick } });
bruecke.feed?.setzeRegie(kino); // R35: rechter Schirm zeigt die Action-Kamera
// R33c: Glitch-Knopf (Schirme/Tafeln/Holo, gemerkt) und Regler-Feld (Rauschen-Stärke, Kopfschwanken, gemerkt)
const merke = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* ohne Speicher */ } };
const lies = (k, std) => { try { return localStorage.getItem(k) ?? std; } catch { return std; } };
const glitchKnopf = document.createElement('button'); glitchKnopf.id = 'glitch-knopf'; glitchKnopf.type = 'button';
glitchKnopf.title = 'Digitale Störungen auf Schirmen und Holo an/aus';
function setzeGlitch(an, melden = true) {
  bruecke.glitch.setze(an);
  glitchKnopf.textContent = an ? '⚡ GLITCH AN' : '⚡ GLITCH AUS'; glitchKnopf.classList.toggle('an', an);
  merke('schwarmfront.glitch', an ? '1' : '0');
  if (melden) zeigeMeldung('Glitches ' + (an ? 'AN' : 'AUS'));
}
setzeGlitch(lies('schwarmfront.glitch', '1') === '1', false);
glitchKnopf.addEventListener('click', () => setzeGlitch(!bruecke.glitch.an));
const reglerKnopf = document.createElement('button'); reglerKnopf.id = 'regler-knopf'; reglerKnopf.type = 'button';
reglerKnopf.textContent = '⚙ REGLER'; reglerKnopf.title = 'Rauschen-Stärke, Kopfschwanken, Flak-Reichweite und Kino-Wackeln einstellen';
const reglerFeld = document.createElement('div'); reglerFeld.id = 'regler-feld';
reglerFeld.innerHTML = '<label>BILDRAUSCHEN <b class="w-r"></b></label><input type="range" class="r-r" min="0" max="200" step="5">' +
  '<label>KOPFSCHWANKEN <b class="w-k"></b></label><input type="range" class="r-k" min="0" max="200" step="5">' +
  // R34 (Nutzer: „Regler hinzufügen, die die Flak-Reichweite umstellen können“) — Stationsbefehl waffen.reichweite, wie der Schieber am Waffen-Pult
  '<label title="Serie: Flakwand unter ~6 km · über ~4 km nur noch Flächensperre">FLAK-REICHWEITE <b class="w-f"></b></label>' +
  '<input type="range" class="r-f" min="' + FLAK_REICHWEITE.min + '" max="' + FLAK_REICHWEITE.max + '" step="100">' +
  // R39b (Nutzer: „im Gefechtstest ein Menü, wo ich das Flak-Profil auswählen kann — ich hab ja diverse angelegt“)
  '<label title="Im Flak-Labor gespeicherte Profile (konfig/flak/*.json): Streuung, Waffen-Deckel, Optik">FLAK-PROFIL</label>' +
  '<select class="r-profil"><option value="">Standard (T1 eingebaut)</option></select>' +
  // R35 (Recherche: „Wackelstärke als Regler“ — Dauerwackeln störte Zuschauer) — Action-Kamera auf dem rechten Schirm + Kino (C)
  '<label>KINO-WACKELN <b class="w-w"></b></label><input type="range" class="r-w" min="0" max="200" step="5">';
reglerKnopf.addEventListener('click', () => { const an = !reglerFeld.classList.contains('an'); reglerFeld.classList.toggle('an', an); reglerKnopf.classList.toggle('an', an); });
const rR = reglerFeld.querySelector('.r-r'), rK = reglerFeld.querySelector('.r-k'), wR = reglerFeld.querySelector('.w-r'), wK = reglerFeld.querySelector('.w-k');
function setzeRauschStaerke(p) { rauschen.setzeStaerke(p / 100); rR.value = String(p); wR.textContent = p + ' %'; merke('schwarmfront.rauschenStaerke', p); }
function setzeSchwanken(p) { bruecke.setzeSchwanken(p / 100); rK.value = String(p); wK.textContent = p + ' %'; merke('schwarmfront.schwanken', p); }
rR.addEventListener('input', () => setzeRauschStaerke(+rR.value));
rK.addEventListener('input', () => setzeSchwanken(+rK.value));
setzeRauschStaerke(+lies('schwarmfront.rauschenStaerke', '100'));
setzeSchwanken(+lies('schwarmfront.schwanken', '100'));
const rW = reglerFeld.querySelector('.r-w'), wW = reglerFeld.querySelector('.w-w');
function setzeKinoWackeln(p) { kino.setzeWackeln(p / 100); rW.value = String(p); wW.textContent = p + ' %'; merke('schwarmfront.kinoWackeln', p); }
rW.addEventListener('input', () => setzeKinoWackeln(+rW.value));
setzeKinoWackeln(+lies('schwarmfront.kinoWackeln', '100'));
const rF = reglerFeld.querySelector('.r-f'), wF = reglerFeld.querySelector('.w-f');
const kmText = (m) => (m / 1000).toFixed(1).replace('.', ',') + ' km';
// R38: live beim Ziehen senden (alle Schirme folgen sofort) — höchstens alle 80 ms, nur bei neuem Wert
let rfGesendet = -1, rfZeit = 0;
rF.addEventListener('input', () => {
  wF.textContent = kmText(+rF.value);
  const jetzt = performance.now();
  if (+rF.value !== rfGesendet && jetzt - rfZeit >= 80) { rfGesendet = +rF.value; rfZeit = jetzt; zentrale.befehl({ station: 'waffen', art: 'reichweite', m: +rF.value }); }
});
rF.addEventListener('change', () => {
  const r = zentrale.befehl({ station: 'waffen', art: 'reichweite', m: +rF.value });
  zeigeMeldung(r && r.ok === false ? 'Reichweite abgewiesen: ' + r.grund : 'Flak-Reichweite ' + kmText(+rF.value));
  rF.blur(); // WARUM: sonst bedienen Pfeiltasten danach den Regler statt des Schiffs
});
// Anzeige folgt dem Sim-Zustand (Schieber am Waffen-Pult, Neustart) — außer während man zieht
setInterval(() => { if (document.activeElement !== rF) { const m = zentrale.zustand.waffen.reichweite ?? FLAK_REICHWEITE.standard; rF.value = String(m); wF.textContent = kmText(m); } }, 300);
// ---- R39b: Flak-Profil aus dem Flak-Labor (konfig/flak/<name>.json über den Dev-Server, vite.config.js) ----
// Übernimmt Streuung (befehl.streu → Turm-KI), Waffen-Deckel (befehl.waffe → KI, flak.einstellen → Geschosse), Optik
// (grafik.regler) und Leuchtspur dauerhaft. WARUM nicht die Reichweite: die gehört der Zentrale (Waffen-Pult/Regler oben).
// v0 bleibt: die Türme laden ihre Mündungsgeschwindigkeit je Munition selbst (Gatling/Hauptbatterie).
const rProfil = reglerFeld.querySelector('.r-profil');
const GRAFIK_STANDARD = Object.fromEntries(Object.entries(GRAFIK_REGLER).map(([k, v]) => [k, v.standard]));
function wendeProfilAn(k) {
  if (k) { flakBefehl.streu = k.streu; flakBefehl.waffe = k.waffe; } else { delete flakBefehl.streu; delete flakBefehl.waffe; }
  flak.einstellen(k?.waffe);
  for (const f in GRAFIK_REGLER) {
    const v = k?.grafik?.[f], R = GRAFIK_REGLER[f];
    grafik.regler[f] = Number.isFinite(v) ? Math.min(R.max, Math.max(R.min, v)) : GRAFIK_STANDARD[f];
  }
  grafik.regler.spurImmer = typeof k?.spurImmer === 'boolean' ? k.spurImmer : SPUR_IMMER_STANDARD;
}
async function waehleProfil(name, melden = true) {
  try {
    let k = null;
    if (name) { const r = await fetch('/api/flak-konfig/' + encodeURIComponent(name)); k = await r.json(); if (!r.ok) throw new Error(k.fehler); }
    wendeProfilAn(k); rProfil.value = name; merke('schwarmfront.flakProfil', name);
    if (melden) zeigeMeldung('Flak-Profil: ' + (name || 'Standard'));
  } catch (f) { wendeProfilAn(null); rProfil.value = ''; if (melden) zeigeMeldung('Flak-Profil nicht geladen: ' + f.message); }
}
rProfil.addEventListener('change', () => { waehleProfil(rProfil.value); rProfil.blur(); });
rProfil.addEventListener('keydown', (e) => e.stopPropagation()); // WARUM: Pfeiltasten in der Liste dürfen das Schiff nicht steuern
(async () => {
  try {
    const namen = await (await fetch('/api/flak-konfig')).json();
    for (const n of namen) rProfil.add(new Option(n, n));
    const gemerkt = lies('schwarmfront.flakProfil', '');
    if (gemerkt && namen.includes(gemerkt)) waehleProfil(gemerkt, false);
  } catch { /* ohne Dev-Server (Build) gibt es keine Ablage — nur Standard */ }
})();
document.body.append(glitchKnopf, reglerKnopf, reglerFeld);
addEventListener('keydown', (e) => { if (e.code === 'Tab') { e.preventDefault(); bruecke.umschalten(); } });
function naechsteVariante() {
  const n = BRUECKEN_VARIANTEN.find((v) => v.id === folgeVariante(BRUECKEN_VARIANTEN, brueckeVariante, HAT_ANKER)); // R47: Anker-Varianten nur mit Anker
  try { localStorage.setItem(VARIANTE_SCHLUESSEL, n.id); if (bruecke.aktiv) sessionStorage.setItem('schwarmfront.inBruecke', '1'); } catch { /* egal */ }
  window.__ohneRueckfrage = true; // die „Seite verlassen?“-Rückfrage der Brücke gilt hier nicht
  zeigeMeldung('CIC-Variante: ' + n.name + ' — lädt neu …');
  setTimeout(() => location.reload(), 150);
}
addEventListener('keydown', (e) => { if (e.code === 'F8' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); naechsteVariante(); } }, true);
{
  const k = document.createElement('button'); k.id = 'variante-knopf'; k.type = 'button';
  k.textContent = 'CIC: ' + (BRUECKEN_VARIANTEN.find((v) => v.id === brueckeVariante)?.name ?? brueckeVariante) + ' ▸ (F8)';
  k.title = 'Nächste Raum-Variante der Gefechtszentrale (Seite lädt neu)';
  k.addEventListener('click', naechsteVariante); document.body.append(k);
}
try { if (sessionStorage.getItem('schwarmfront.inBruecke')) { sessionStorage.removeItem('schwarmfront.inBruecke'); setTimeout(() => { if (!bruecke.aktiv) bruecke.umschalten(); }, 0); } } catch { /* egal */ }
const waffen = () => zentrale.zustand.waffen;
// R28 (Nutzer: „eine Konsole im HUD, damit ich ganz gezielt Gegner spawnen kann“) — Taste ^ oder Knopf
let konsoleNeustart = false;
const konsole = erstelleKonsole({ gefecht, zentrale, flakGrafik: grafik, neustart: () => { konsoleNeustart = true; }, meldung: zeigeMeldung, zeigerFrei: () => bruecke.zeigerFreigeben() });

// ---------------- Flak-Tasten (zusätzlich zur Flugsteuerung aus eingabe.js) ----------------
const flakTasten = new Set();
addEventListener('keydown', (e) => { if (!e.repeat && ['Space', 'Digit1', 'Digit2', 'Numpad1', 'Numpad2', 'KeyL'].includes(e.code)) flakTasten.add(e.code); });
function flakBedienen() {
  // WARUM über die Zentrale: sonst gälten zwei Freigaben nebeneinander (CIC-Waffen-Posten und Tasten)
  if (flakTasten.has('Space')) { const frei = !waffen().frei; zentrale.befehl({ station: 'waffen', art: 'feuer', frei }); zeigeMeldung(frei ? 'Waffen: Feuer frei' : 'Waffen: Feuer halt'); }
  if (flakTasten.has('Digit1') || flakTasten.has('Numpad1')) { zentrale.befehl({ station: 'waffen', art: 'modus', modus: 'sperrfeuer' }); zeigeMeldung('Waffen: Sperrfeuer — Raum vor den Angreifern sättigen'); }
  if (flakTasten.has('Digit2') || flakTasten.has('Numpad2')) { zentrale.befehl({ station: 'waffen', art: 'modus', modus: 'zielfeuer' }); zeigeMeldung('Waffen: Zielfeuer — Türme wählen Ziele'); }
  if (flakTasten.has('KeyL')) { grafik.regler.spurImmer = !grafik.regler.spurImmer; zeigeMeldung(grafik.regler.spurImmer ? 'Leuchtspur dauerhaft' : 'Leuchtspur nur im Nahbereich'); }
  flakTasten.clear();
}

// ---------------- Gefecht-Anzeige ----------------
const $ = (id) => document.getElementById(id);
const gel = { raketen: $('g-raketen'), welle: $('g-welle'), angreifer: $('g-angreifer'), abschuesse: $('g-abschuesse'), treffer: $('g-treffer'), flak: $('g-flak'), alarm: $('g-alarm'), bildzeit: $('g-bildzeit') };
const galt = {};
const gsetze = (k, t) => { if (galt[k] !== t) { gel[k].textContent = t; galt[k] = t; } };
let bildMittel = 16, hudUhr = 0;
function gefechtHud(dt) {
  bildMittel += (dt * 1000 - bildMittel) * 0.05;
  if ((hudUhr += dt) < 0.2) return;
  hudUhr = 0;
  const w = angreifer.welle;
  gsetze('welle', w.pause > 0 ? (w.nr ? 'Pause · Welle ' + (w.nr + 1) + ' in ' + Math.ceil(w.pause) + ' s' : 'Anflug in ' + Math.ceil(w.pause) + ' s') : String(w.nr));
  let aktiv = 0; for (const z of angreifer.ziele) if (z.aktiv) aktiv++;
  gsetze('angreifer', String(aktiv));
  gsetze('abschuesse', String(gefecht.zaehler.abschuesse));
  // WARUM „durch Beschuss“: der Rumpf-Wert unten links enthält auch Kollisionen (Asteroiden) — Spieltest R14
  gsetze('treffer', gefecht.zaehler.trefferAmSchiff + ' · −' + Math.round(gefecht.zaehler.schadenAmSchiff / welt.werte.hpMax * 100) + ' % Rumpf');
  const wa = waffen(), frei = zentrale.wirkung.feuerFrei;
  gsetze('flak', (wa.modus === 'sperrfeuer' ? 'Sperrfeuer' : 'Zielfeuer') + ' · ' + (frei ? 'frei' : wa.frei ? 'GESICHERT (Alarm)' : 'HALT'));
  const nah = !!gefecht.ki.lage?.nahbereich;
  gsetze('alarm', nah ? 'NAHBEREICH' : '');
  gel.alarm.classList.toggle('an', nah);
  gsetze('bildzeit', bildMittel.toFixed(1) + ' ms');
}

// ---------------- R36/R38: Raketen-Feld (Waffentechniker) ----------------
// R38 (Nutzer: „PDCs bitte entfernen, auch die Blase“): Blase, Radius, Umriss und Effekt-Knöpfe sind weg. Das Feld behält
// die Gatling-Munition (R37), die Testsalve (J) und bekommt die Zielpriorität AUTO / JÄGER / RAKETEN (wie am Feuerleit-Schirm).
const abwehrKnopf = document.createElement('button'); abwehrKnopf.id = 'abwehr-knopf'; abwehrKnopf.type = 'button';
abwehrKnopf.title = 'Testsalve Raketen, Zielpriorität, Gatling-Munition'; abwehrKnopf.textContent = '🚀 RAKETEN';
const abwehrFeld = document.createElement('div'); abwehrFeld.id = 'abwehr-feld';
abwehrFeld.innerHTML =
  '<label>ZIELPRIORITÄT DER TÜRME</label><div class="zeile"><button type="button" class="a-p" data-p="auto">AUTO</button>' +
  '<button type="button" class="a-p" data-p="jaeger">JÄGER</button><button type="button" class="a-p" data-p="rakete">RAKETEN</button></div>' +
  // R37 (Nutzer: „einen Knopf hinzufügen, um bei den Dual-Gatlings die Flak-Geschosse auf normale zu wechseln“)
  // R40 (Nutzer: „die Gatlings auf Zielfeuer umstellen“, eigener Schalter): Zerleger + Hauptbatterie folgen der Betriebsart
  '<label>DUAL-GATLINGS · FEUERART</label><div class="zeile"><button type="button" class="a-gm" data-g="mit">WIE ALLE</button>' +
  '<button type="button" class="a-gm" data-g="zielfeuer">ZIELFEUER</button><button type="button" class="a-gm" data-g="sperrfeuer">SPERRFEUER</button></div>' +
  // R41 (Nutzer: „Schrotflinte … An/Aus-Schalter“): Nahverteidigung füllt die Blase; Radius im Cheat-Menü
  '<label>SCHROT · NAHVERTEIDIGUNG</label><div class="zeile"><button type="button" class="a-schrot"></button></div>' +
  // R42 (Nutzer: „Blase komplett mit Flak-Explosionen füllen (Test-Ansicht) … Blasengröße einstellbar, am besten mit
  // Live-Vorschau … Dichte einstellbar“; Ort laut Nutzer: 🚀-Feld)
  '<label>BLASE MIT FLAK FÜLLEN (TEST)</label><div class="zeile"><button type="button" class="a-blase"></button>' +
  '<button type="button" class="a-umriss" title="Umriss der Blase dauerhaft zeigen (beim Ziehen am Regler immer)">UMRISS</button></div>' +
  `<label>BLASENGRÖSSE AB RUMPF <b class="a-br-wert"></b></label><input type="range" class="a-br" min="${FLAK_BLASE.radius.min}" max="${FLAK_BLASE.radius.max}" step="10">` +
  `<label>DICHTE <b class="a-bd-wert"></b></label><input type="range" class="a-bd" min="${FLAK_BLASE.dichte.min}" max="${FLAK_BLASE.dichte.max}" step="0.1">` +
  '<div class="a-bstat"></div>' +
  '<label>TESTSALVE RAKETEN</label><div class="zeile"><select class="a-n"><option>4</option><option>8</option><option>16</option><option>24</option></select>' +
  '<select class="a-dir"><option value="zufall">zufällig</option><option value="bug">Bug</option><option value="breit">Breitseite</option><option value="heck">Heck</option><option value="unten">von unten</option></select>' +
  '<button type="button" class="a-feuer">SALVE ▸ (J)</button></div>' +
  '<div class="a-stat"></div>';
const aq = (k) => abwehrFeld.querySelector(k);
const PRIO_TEXT = { auto: 'AUTOMATIK — Raketen leicht vorn', jaeger: 'JÄGER zuerst', rakete: 'RAKETEN zuerst' };
function setzePrio(p) {
  const r = zentrale.befehl({ station: 'waffen', art: 'prioritaet', wert: p });
  zeigeMeldung(r && r.ok === false ? 'Priorität abgewiesen: ' + (r.grund ?? '?') : 'Türme: Priorität ' + PRIO_TEXT[p]);
}
for (const k of abwehrFeld.querySelectorAll('.a-p')) k.addEventListener('click', () => { setzePrio(k.dataset.p); k.blur(); });
const GM_TEXT = { mit: 'wie die Betriebsart', zielfeuer: 'immer ZIELFEUER', sperrfeuer: 'immer SPERRFEUER' };
for (const k of abwehrFeld.querySelectorAll('.a-gm')) k.addEventListener('click', () => {
  const r = zentrale.befehl({ station: 'waffen', art: 'gatlingModus', wert: k.dataset.g });
  zeigeMeldung(r && r.ok === false ? 'Gatling-Feuerart abgewiesen: ' + (r.grund ?? '?') : 'Dual-Gatlings: ' + GM_TEXT[k.dataset.g]);
  k.blur();
});
// R41: Schrot an/aus. Kann Prüfer R37 (wie Gatling-Munition): in der Pause wartet der Befehl → vom Wunsch aus umschalten
let schrotSoll = null;
const schrotAn = () => { const ist = waffen().schrot !== false; if (schrotSoll === ist) schrotSoll = null; return schrotSoll ?? ist; };
function schrotAnzeige() {
  const k = aq('.a-schrot'), an = schrotAn(), n = gefecht.schrot?.tuerme.length ?? 0;
  const t = !n ? 'KEINE SCHROT-TÜRME AN DIESEM SCHIFF' : (an ? 'AN' : 'AUS') + ' · ' + n + ' Türme · Blase ' + Math.round(waffen().schrotRadius ?? 0) + ' m (Cheat-Menü)';
  if (k.textContent !== t) k.textContent = t;
  k.classList.toggle('an', an && n > 0); k.disabled = !n;
}
aq('.a-schrot').addEventListener('click', () => {
  const an = !schrotAn();
  const r = zentrale.befehl({ station: 'waffen', art: 'schrot', an });
  schrotSoll = r && r.ok === false ? null : an;
  zeigeMeldung(r && r.ok === false ? 'Schrot abgewiesen: ' + (r.grund ?? '?') : an ? 'Schrot-Nahverteidigung AN' : 'Schrot-Nahverteidigung AUS');
  aq('.a-schrot').blur(); schrotAnzeige();
});
// R42: Explosions-Blase (Test-Ansicht). Schalter wie Schrot (in der Pause wartet der Befehl → vom Wunsch aus umschalten).
// Regler senden beim Ziehen gedrosselt (≤ alle 80 ms, wie R38/R41) — der Umriss folgt dem Regler SOFORT (auch in der
// Pause, ohne Sim-Schritt): das ist die Live-Vorschau. Sichtbar beim Ziehen + UMRISS_NACHLAUF s, oder dauerhaft (UMRISS).
const blasenGrafik = erstelleBlasenGrafik(bild.scene, gefecht.daten.kugeln);
const UMRISS_NACHLAUF = 2;
let blaseSoll = null, umrissImmer = false, umrissUhr = 0, blaseZuletzt = 0, blaseZiehen = false;
const blaseZ = () => waffen().blase ?? { an: false, radius: FLAK_BLASE.radius.standard, dichte: FLAK_BLASE.dichte.standard };
const blaseAn = () => { const ist = !!blaseZ().an; if (blaseSoll === ist) blaseSoll = null; return blaseSoll ?? ist; };
const fmtDichte = (d) => (+d).toFixed(1).replace('.', ',');
// Bildprüfer R42 (Muss): gedrosselte Werte gingen verloren (zweiter Regler im selben 80-ms-Fenster, Ziehen ohne „change“)
// → offene Werte sammeln und spätestens im nächsten Bild nach Ablauf der Drossel senden (blaseNachsenden)
let blaseOffen = null;
function blaseSenden(teil, endgueltig) {
  blaseOffen = Object.assign(blaseOffen ?? {}, teil);
  const jetzt = performance.now();
  if (!endgueltig && jetzt - blaseZuletzt < 80) return;
  blaseZuletzt = jetzt;
  const r = zentrale.befehl({ station: 'waffen', art: 'blase', ...blaseOffen });
  blaseOffen = null;
  if (r && r.ok === false) zeigeMeldung('Blase abgewiesen: ' + (r.grund ?? '?'));
}
const blaseNachsenden = () => { if (blaseOffen && performance.now() - blaseZuletzt >= 80) blaseSenden({}, true); };
aq('.a-blase').addEventListener('click', () => {
  const an = !blaseAn();
  const r = zentrale.befehl({ station: 'waffen', art: 'blase', an });
  blaseSoll = r && r.ok === false ? null : an;
  zeigeMeldung(r && r.ok === false ? 'Blase abgewiesen: ' + (r.grund ?? '?') : an ? 'Blase füllt sich mit Flak-Explosionen (Test)' : 'Explosions-Blase AUS');
  aq('.a-blase').blur(); blaseAnzeige();
});
aq('.a-umriss').addEventListener('click', () => { umrissImmer = !umrissImmer; aq('.a-umriss').classList.toggle('an', umrissImmer); aq('.a-umriss').blur(); });
for (const [sel, feld] of [['.a-br', 'radius'], ['.a-bd', 'dichte']]) {
  const r = aq(sel);
  r.addEventListener('input', () => { blaseZiehen = true; umrissUhr = UMRISS_NACHLAUF; blaseSenden({ [feld]: +r.value }, false); blaseAnzeige(); });
  r.addEventListener('change', () => { blaseSenden({ [feld]: +r.value }, true); blaseZiehen = false; r.blur(); });
  r.addEventListener('keydown', (e) => e.stopPropagation());
}
function blaseAnzeige() {
  const z = blaseZ(), an = blaseAn(), br = aq('.a-br'), bd = aq('.a-bd');
  // WARUM nicht beim Ziehen zurücksetzen: der Befehl kommt erst im nächsten Sim-Schritt an (bzw. nach der Pause)
  if (!blaseZiehen) { if (+br.value !== z.radius) br.value = z.radius; if (Math.abs(+bd.value - z.dichte) > 1e-9) bd.value = z.dichte; }
  const t = an ? 'AN — EXPLOSIONEN IN DER BLASE' : 'AUS';
  if (aq('.a-blase').textContent !== t) aq('.a-blase').textContent = t;
  aq('.a-blase').classList.toggle('an', an);
  aq('.a-br-wert').textContent = br.value + ' m';
  aq('.a-bd-wert').textContent = fmtDichte(bd.value) + ' je s · Mio m³';
  const fb = flak.blase;
  const s = an && fb ? '≈ ' + Math.round(fb.proSekunde ?? 0) + ' Explosionen/s' + (fb.gedeckelt ? ' · gedeckelt ' + fb.gedeckelt : '') : '';
  if (aq('.a-bstat').textContent !== s) aq('.a-bstat').textContent = s;
}
/** Je Bild: Umriss an die Schiffslage, Radius = Reglerwert (Live-Vorschau). */
function blaseDarstellen(dt) {
  umrissUhr = Math.max(0, umrissUhr - dt);
  blaseNachsenden();
  blasenGrafik.setze(+aq('.a-br').value, umrissImmer || blaseZiehen || umrissUhr > 0);
  blasenGrafik.aktualisiere(lagePos, lageRot);
}
const vorn = new THREE.Vector3();
function testSalve() {
  const n = +aq('.a-n').value, dir = aq('.a-dir').value;
  vorn.set(0, 0, 1).applyQuaternion(sim.z.rot);
  const bug = Math.atan2(-vorn.x, vorn.z); // Peilung WELT: Richtung (−sin p, 0, cos p)
  // WARUM Math.random hier erlaubt: Seite (Darstellung/Testhilfe) — die Sim bekommt nur den fertigen Befehl
  const peilung = dir === 'bug' ? bug : dir === 'heck' ? bug + Math.PI : dir === 'breit' ? bug + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2
    : dir === 'unten' ? bug + (Math.random() - 0.5) : Math.random() * Math.PI * 2;
  const hoehe = dir === 'unten' ? -2500 : dir === 'zufall' ? (Math.random() - 0.5) * 2000 : 0;
  const r = gefecht.befehl({ art: 'salve', anzahl: n, abstand: 3500, peilung, hoehe });
  zeigeMeldung(r && r.ok === false ? 'Salve abgewiesen: ' + r.grund : 'RAKETEN IM ANFLUG — ' + n + ' Stück, ' + aq('.a-dir').selectedOptions[0].text);
}
// WARUM nur ein Feld offen: beide klappen in der Brücke an derselben Stelle auf
abwehrKnopf.addEventListener('click', () => { const an = !abwehrFeld.classList.contains('an'); abwehrFeld.classList.toggle('an', an); abwehrKnopf.classList.toggle('an', an); if (an) { reglerFeld.classList.remove('an'); reglerKnopf.classList.remove('an'); } });
reglerKnopf.addEventListener('click', () => { if (reglerFeld.classList.contains('an')) { abwehrFeld.classList.remove('an'); abwehrKnopf.classList.remove('an'); } });
// R43 (Nutzer: „Flak-Munition bei allen Gatlings entfernen … FLAK/NORMAL-Knopf entfernen“): Knopf weg, Sim fährt immer NORMAL.
for (const s of abwehrFeld.querySelectorAll('select')) s.addEventListener('change', () => s.blur());
aq('.a-feuer').addEventListener('click', testSalve);
addEventListener('keydown', (e) => { const z = e.target; if (e.code === 'KeyJ' && !e.repeat && !(z instanceof HTMLInputElement || z instanceof HTMLTextAreaElement || z instanceof HTMLSelectElement)) testSalve(); });
document.body.append(abwehrKnopf, abwehrFeld);
let abwehrHudUhr = 0;
function abwehrHud(dt) {
  if ((abwehrHudUhr += dt) < 0.25) return; abwehrHudUhr = 0;
  const p = waffen().prioritaet ?? 'auto';
  for (const k of abwehrFeld.querySelectorAll('.a-p')) k.classList.toggle('an', k.dataset.p === p);
  const gmz = waffen().gatlingModus ?? 'mit'; // R40
  for (const k of abwehrFeld.querySelectorAll('.a-gm')) k.classList.toggle('an', k.dataset.g === gmz);
  schrotAnzeige(); // R41
  blaseAnzeige(); // R42
  const st = gefecht.raketen.statistik;
  const t = 'Raketen ' + st.gestartet + ' · abgeschossen ' + st.abgefangen + ' · Rumpf ' + st.durch;
  if (aq('.a-stat').textContent !== t) aq('.a-stat').textContent = t;
  gsetze('raketen', st.gestartet ? st.abgefangen + ' abgeschossen · ' + st.durch + ' Rumpf' : 'keine');
}

// ---------------- Hauptschleife ----------------
const lagePos = new THREE.Vector3(), lageRot = new THREE.Quaternion(), vl = new THREE.Vector3();
let zeit = 0, rest = 0, zuletzt = performance.now(), gelesen = 0, raketenGelesen = 0;
const rakPos = { x: 0, y: 0, z: 0 };
const offen = { stopp: false, daempfer: false };
const schrittBefehl = {};
let schuesseImBild = 0, flakRate = 0;
const tonLage = { flakRate: 0, alarm: 'gruen', schaden: 0, stromAus: false };
let schadenImBild = 0, trefferImBild = 0, wrackGemeldet = false;

function simSchritt(befehl) {
  Object.assign(schrittBefehl, befehl);
  schrittBefehl.stopp = offen.stopp; schrittBefehl.daempferUmschalten = offen.daempfer;
  const daempferVorher = sim.z.daempfer;
  // R39b: Flak-Profil-Deckel je Schritt nachziehen — WARUM: Neustart (flak.zuruecksetzen) stellt sie auf FLAK zurück
  if (flakBefehl.waffe) flak.einstellen(flakBefehl.waffe);
  const r = gefecht.schritt(SCHRITT, schrittBefehl, flakBefehl);
  if (r.kollision?.schaden > 0) schadenImBild += r.kollision.schaden;
  trefferImBild += r.treffer;
  schuesseImBild += flak.ereignisse.schuesse.length;
  if (offen.daempfer && sim.z.daempfer !== daempferVorher) zeigeMeldung(sim.z.daempfer ? 'Trägheitsdämpfer EIN' : 'Trägheitsdämpfer AUS — das Schiff treibt');
  offen.stopp = false; offen.daempfer = false;
  grafik.nachSchritt(flak);
  while (gelesen < gefecht.zaehler.abschuesse) { grafik.explosion(gefecht.abschuesse[gelesen % gefecht.abschuesse.length], 1); gelesen++; }
  // R38 (Nutzer: „wenn eine Rakete zerstört wird, bitte eine große Explosion darstellen“): Gefechtskopf geht hoch —
  // größer als ein Jäger-Abschuss (1,4) und zwei versetzte Nachdetonationen
  const RX = gefecht.raketen.explosionen, ringN = RX.pos.length / 3;
  if (raketenGelesen > RX.anzahl) raketenGelesen = 0; // Neustart
  while (raketenGelesen < RX.anzahl) {
    const o = (raketenGelesen % ringN) * 3; rakPos.x = RX.pos[o]; rakPos.y = RX.pos[o + 1]; rakPos.z = RX.pos[o + 2];
    grafik.explosion(rakPos, 1.4); grafik.puff?.(rakPos, 2.5); raketenGelesen++;
  }
}

function darstellen(dt, alpha) {
  sim.lage(alpha, lagePos, lageRot);
  modell.darstellen(lagePos, lageRot, sim.z, zeit, dt);
  asteroiden.aktualisiere(zeit);
  bild.folgeSchatten(lagePos);
  // WARUM nach modell.darstellen: die Turm-Modelle hängen am Schiff — erst die Schiffslage, dann die Rohre
  grafik.aktualisiere(flak, alpha, dt, zeit, gefecht.ki.lage);
  blaseDarstellen(dt); // R42: Umriss der Explosions-Blase (Live-Vorschau)
  raketenGrafik.aktualisiere(dt, alpha, sim.z.vel);
  feindGrafik.aktualisiere(angreifer.ziele, alpha, zeit, bild.camera);
  feindFeuer.aktualisiere(angreifer.geschosse, alpha, sim.z.vel);
  zeigeHud(sim.z, lokaleGeschwindigkeit(sim.z, vl), welt.werte);
}

// R36 (Nutzer: „aus dem herausgezoomten Bild heranzoomen und fokussieren“): Fokus der Kino-Regie als CSS-Unschärfe auf der
// Leinwand. WARUM in 0,5-px-Stufen und sonst filter none: ein dauerhafter Filter kostet auch bei 0 px Leistung (Flugsystem R36)
let kinoBlurPx = 0;
function setzeKinoUnschaerfe(u) {
  const px = u > 0.05 ? Math.round(u * 10) / 2 : 0; // u 1 → 5 px
  if (px === kinoBlurPx) return;
  kinoBlurPx = px; bild.renderer.domElement.style.filter = px ? 'blur(' + px + 'px)' : 'none';
}

function frame(jetzt) {
  const dt = Math.min(0.1, (jetzt - zuletzt) / 1000);
  if (jetzt > zuletzt) messeFps(Math.min(1, (jetzt - zuletzt) / 1000)); // R35: echte Bildzeit (ungedeckelt bis 1 s)
  zuletzt = jetzt;
  const e = leseEingabe();
  flakBedienen();
  // R24: in der Brücke steuern die Tasten nur den Läufer — außer am Navigator mit Ruder von Hand (bruecke.lenktSelbst)
  const drinnen = bruecke.aktiv, selbst = bruecke.lenktSelbst;
  const roh = drinnen && !selbst ? LEER_BEFEHL : e.befehl;
  const befehl = window.spiel.befehlErsatz ? { ...roh, ...window.spiel.befehlErsatz } : roh;
  // Ruder in die Hand nehmen schaltet Route/Autopilot ab (Vorschlag Netz-Architekt R23) — WARUM: sonst kämpfen
  // Spieler und Autopilot ums Ruder, und das Schiff „hört nicht“. R24: gilt auch für die Kapitäns-Route.
  const nav = zentrale.zustand.navigator, rt = zentrale.zustand.route;
  const autopilot = nav.kursAktiv || (rt && rt.folgt && rt.anzahl > 0);
  // Befund Prüfer R24 (Soll 4): auch seitlich/hoch/Nachbrenner zählen als Hand am Ruder (sonst überschießt die Route)
  if (!pausiert && (!drinnen || selbst) && ((autopilot && (befehl.gieren || befehl.nicken || befehl.rollen || befehl.quer || befehl.hoch || befehl.nachbrenner)) || ((nav.fahrtAktiv || autopilot) && befehl.hebel))) {
    zentrale.befehl({ station: 'navigator', art: 'kursAus' });
    zeigeMeldung(rt?.anzahl ? 'Route angehalten — Ruder von Hand (Navigator-Posten: ROUTE FOLGEN)' : 'Navigator aus — Ruder und Fahrt von Hand');
  }
  if (!drinnen) {
    if (e.neustart || konsoleNeustart) { konsoleNeustart = false; gefecht.zuruecksetzen(); gatlingSoll = null; blaseSoll = null; gelesen = 0; raketenGelesen = 0; wrackGemeldet = false; zeigeMeldung('Neustart — Angreifer im Anflug'); }
    if (e.hilfe) hilfeUmschalten();
    if (e.kamera) zeigeMeldung('Kamera: ' + KAMERA_NAMEN[kamera.naechsterModus()]);
    if ((e.maus.dx || e.maus.dy) && kamera.modus() !== 'frei') { kamera.setzeModus('frei'); zeigeMeldung('Kamera: ' + KAMERA_NAMEN.frei + ' (C = zurück)'); }
  }
  if (befehl.stopp) offen.stopp = true;
  if (befehl.daempferUmschalten) offen.daempfer = !offen.daempfer;

  // R33b: in der Pause steht die Simulation (keine Schritte, keine Spielzeit); dargestellt wird weiter (Effekte mit dt 0)
  const simDt = pausiert ? 0 : dt;
  rest += simDt; zeit += simDt;
  while (rest >= SCHRITT) { simSchritt(befehl); rest -= SCHRITT; }
  rauschen.aktualisiere(dt);
  // R33c: Pause-Schild unten links — in der Brücke direkt über der Hinweiszeile (deren Höhe wechselt je Posten), außen neben dem Stationsfeld
  if (pausiert && (pauseUhr -= dt) <= 0) {
    pauseUhr = 0.3;
    const h = drinnen ? document.getElementById('br-hinweis')?.getBoundingClientRect() : null;
    pauseSchild.style.setProperty('--pause-links', drinnen ? '12px' : '270px');
    pauseSchild.style.setProperty('--pause-unten', h && h.height > 0 ? Math.round(innerHeight - h.top + 6) + 'px' : '12px');
  }
  if (schadenImBild > 0) { zeigeMeldung('KOLLISION — Rumpf −' + Math.max(1, Math.round(schadenImBild / welt.werte.hpMax * 100)) + ' %'); schadenImBild = 0; }
  if (trefferImBild > 0) { bruecke.treffer(Math.min(1, trefferImBild / 45)); /* R25: 3 Autokanonen-Treffer = voller Stoß */ document.body.classList.add('treffer'); setTimeout(() => document.body.classList.remove('treffer'), 120); trefferImBild = 0; }
  if (sim.z.zerstoert && !wrackGemeldet) { zeigeMeldung(SCHIFFSNAME + ' ZERSTÖRT — N = Neustart'); wrackGemeldet = true; }
  darstellen(simDt, rest / SCHRITT);
  if (drinnen) {
    // WARUM darstellen trotzdem: Flak-Effekte und Turm-Modelle laufen weiter, sonst platzt beim Hinausgehen alles auf einmal
    bruecke.aktualisiere(dt, zeit);
    bruecke.zeichne();
    setzeKinoUnschaerfe(0);
  } else {
    aussenFovZurueck(); // R47: Bildwinkel der Außenansicht nach der Glas-Brücke
    // R36: in der Pause steht auch die Kino-Regie (offener R35-Punkt „schneidet in der Pause weiter“); freie Kamera bleibt beweglich
    kamera.update(kamera.modus() === 'kino' ? simDt : dt, lagePos, lageRot, e, rest / SCHRITT); // R35: alpha für die Kino-Regie (Gegner ruckeln sonst im Tele)
    setzeKinoUnschaerfe(kamera.modus() === 'kino' ? kino.unschaerfe ?? 0 : 0);
    staub.aktualisiere(bild.camera.position, sim.z.vel);
    bild.zeichnen();
  }
  gefechtHud(dt); abwehrHud(dt);
  cic.aktualisiere(dt);
  // Ton: Flak-Rate geglättet (Schüsse/s, ~150/s = alle Türme), Schaden = 1 − Mittel der Bereiche
  if (dt > 0) { flakRate += (Math.min(1, schuesseImBild / dt / 150) - flakRate) * Math.min(1, dt * 3); schuesseImBild = 0; }
  let zs = 0; for (const b of zentrale.zustand.bereiche) zs += b.zustand;
  tonLage.flakRate = flakRate; tonLage.alarm = zentrale.zustand.alarm; tonLage.schaden = 1 - zs / zentrale.zustand.bereiche.length; tonLage.stromAus = !!raum.stromAus;
  ton.aktualisiere(dt, tonLage);
  requestAnimationFrame(frame);
}

// ---------------- DEBUG / Testhilfen (Browser-Konsole) ----------------
window.spiel = {
  THREE, bild, gefecht, welt, sim, flak, angreifer, grafik, modell, kamera, kino, flakBefehl, SCHRITT, cic, zentrale, bruecke, raum, konsole, ton,
  befehlErsatz: null,
  /** n ganze Bilder von Hand (verdecktes Pane: requestAnimationFrame läuft nicht). */
  bilder(n = 60, befehl = {}) {
    flakBedienen();
    for (let i = 0; i < n; i++) { simSchritt({ ...befehl, ...(this.befehlErsatz ?? {}) }); zeit += SCHRITT; darstellen(SCHRITT, 1); kamera.update(SCHRITT, lagePos, lageRot, null, 1); }
    if (bruecke.aktiv) { bruecke.aktualisiere(SCHRITT * n, zeit); bruecke.zeichne(); setzeKinoUnschaerfe(0); }
    else { aussenFovZurueck(); setzeKinoUnschaerfe(kamera.modus() === 'kino' ? kino.unschaerfe ?? 0 : 0); staub.aktualisiere(bild.camera.position, sim.z.vel); bild.zeichnen(); }
    gefechtHud(SCHRITT * n); abwehrHud(SCHRITT * n); cic.aktualisiere(SCHRITT * n);
    return { ...gefecht.zaehler, hp: Math.round(sim.z.hp), welle: angreifer.welle.nr, ...grafik.zaehler };
  },
  taste(code) { flakTasten.add(code); return code; },
  bildzeit(n = 60) {
    const t = [];
    for (let i = 0; i < n; i++) { const a = performance.now(); bild.zeichnen(); bild.renderer.getContext().finish(); t.push(performance.now() - a); }
    t.sort((x, y) => x - y);
    return { median: +t[n >> 1].toFixed(2), max: +t[n - 1].toFixed(2), ...bild.messwerte() };
  },
};

// ---------------- Schiffswahl (R21): Bollwerk oder gespeicherte Form → Seite neu laden ----------------
const wahl = $('g-schiff');
if (wahl) {
  wahl.innerHTML = '<option value="">BT-12 Bollwerk</option>' + BEISPIEL_SCHIFFE.map((b) => '<option value="beispiel:' + b.name + '">' + b.name + '</option>').join('');
  fetch('/api/formen').then((r) => r.json()).then((namen) => {
    for (const n of namen) { const o = document.createElement('option'); o.value = n; o.textContent = n; wahl.append(o); }
    wahl.value = formDaten ? formName : '';
  }).catch(() => { /* ohne Dev-Server nur Bollwerk + Beispiele */ });
  if (formDaten) wahl.value = formName; // Beispielschiff sofort sichtbar gewählt (die Liste der Formen kommt später)
  wahl.addEventListener('change', () => { location.href = wahl.value ? '/gefecht.html?form=' + encodeURIComponent(wahl.value) : '/gefecht.html'; });
  // WARUM blur: sonst steuern Pfeil-/Buchstabentasten danach die Auswahl statt des Schiffs
  wahl.addEventListener('keydown', (e) => { if (e.key === 'Escape') wahl.blur(); });
}
if (formDaten) zeigeSchiff(SCHIFFSNAME); // Spieltest R21 (Soll): oben stand weiter „STEUER · BT-12 BOLLWERK“
setTimeout(() => {
  if (formFehler) zeigeMeldung(formFehler);
  else if (formDaten) {
    const stumm = gefecht.stumm?.length ?? gefecht.stumm ?? 0;
    zeigeMeldung(`Gefecht mit ${SCHIFFSNAME}: ${gefecht.lafetten.length} Türme${stumm ? ` (${stumm} stumm — Montage prüfen)` : ''}` +
      (formDaten.flugtauglich ? '' : ' · NICHT flugtauglich: ' + (formDaten.meldungen.find((m) => m.stufe === 'fehler')?.text ?? '')));
  }
}, 300);

ladenFertig();
requestAnimationFrame(frame);
