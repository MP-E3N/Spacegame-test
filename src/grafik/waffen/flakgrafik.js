// ZWECK: Darstellung der Flak-Batterie: 6 Turmmodelle (Rohre drehen interpoliert, Rückstoß), Leuchtspur, Mündungsblitz,
//        Detonationskern, Rauchwolken (Fake-Licht), große Explosion bei Drohnen-Abschuss.
// LIEFERT: erstelleFlakGrafik(scene, camera, { turmModelle }?) → { nachSchritt(flak), aktualisiere(flak, alpha, dt, zeit, lage?), explosion(pos, groesse), puff(pos, groesse) (R36),
//          regler, zaehler: { spuren, gluehen, wolken, belegt, ueberschrieben, fuellVerworfen, fuellGesetzt }, gruppe, maxWolken,
//          groesse (R46: Explosionsgröße 0,5–2, Standard 1 — die Seite schreibt frei hinein, je Schritt/Bild geklemmt gelesen) }
//          FLAK_GROESSE (Export, R46): { min, max, standard, schritt } für den Regler „Explosionsgröße“ (Cheat-Menü).
//          SPUR_IMMER_STANDARD (Export, R14: an) · GRAFIK_REGLER (Export): Tabelle { name: { min, max, standard, schritt, text } } — die Seite baut daraus das Reglerfeld
//          und schreibt Werte in grafik.regler (R11). Standardwerte = R10-Look (bitgleich: gleiche Grafik-Zufallsfolge).
//          lage (optional, nur lesen) = ki.lage → Füll-Flak in den Sättigungsräumen (lage.schirme).
//          Je Detonation: Kern + Wolke + 4 Zusatz-Explosionen (R9/R10, nur Grafik, verzögert über negatives Alter),
//          Versatz wächst mit der benutzten Streuung der Granate (Ereignisfeld detonation.streu, R10).
// REGEL: liest den Sim-Zustand nur. nachSchritt() nach JEDEM flak.schritt (übernimmt Schüsse/Detonationen in die Vorräte),
//        aktualisiere() einmal pro Bild (Interpolation + Alterung). Vorräte fester Größe, keine neuen Objekte pro Bild.
//        Regler wirken nur auf NEUE Effekte (WARUM: lebende Wolken springen sonst beim Ziehen). Füll-Flak hat einen eigenen
//        Zufall und nimmt nur freie Plätze (nie lebende Wolken ersetzen) — was nicht passt, zählt fuellVerworfen.
//        Zusätzliche Draw-Calls: 3 Effekte + 6 × 5 Turmteile (turm() aus bauteile.js, nur lesend). Keine Lichter.
// AM SCHIFF (R14): erstelleFlakGrafik(scene, camera, { turmModelle }) — turmModelle[i] = turm()-Modell des Schiffs zu
//        flak.tuerme[i] (drehkranz/wiege/rohre); dann KEINE eigenen Prüfstand-Türme. Felder je Turm über den Index
//        (Ereignis turmIndex), nie über die Schiffs-Turm-id. Mit flak.rahmen.aktiv: Blitz/Mündungsrauch treiben mit dem
//        Schiffstempo, der Spur-Schweif folgt dem Tempo relativ zum Schiff (sonst stünde er bei 200 m/s ~10° schief),
//        lage.schirme sind Schiffs-Lokal und werden für die Füll-Flak mit dem Rahmen in Welt umgerechnet.
//        Füll-Flak nur, solange zuletzt geschossen wurde (R14, Nutzer: „bei Feuer halt trotzdem Rauchwolken“).
// R23 (Gatling + Hauptbatterie): turmModelle[i].buendel (turm() aus bauteile.js, typ 'flak') drehen mit t.spin, ohne
//        Rückstoß; fehlt buendel → Rohre mit Rückstoß wie bisher (schwer: länger). Blitz/Rauch je Ereignis-`sorte`,
//        Wolken/Kerne je Detonations-`gewicht`, Panzergranaten (geschosse.sorte 5) als heller kurzer Stab, Funken an
//        ereignisse.einschlaege. Ohne diese Felder (Prüfstand) läuft alles wie R22.
// R39: Gatling-Spur (geschosse.sorte 2/3/6) halb so lang (GATLING_SPUR), alle anderen Spuren bitgleich (aAnteil = 1).
// R40 (Nutzer: „Look der Flak-Sperre nach den Referenzbildern“ + neue Flak „Zerleger“; Lichtsetzer, Besitz-Ausnahme R40):
//        · Wolken = Glutballen (rauchMaterial({ blumenkohl })): jung deckend und glühend (Temperatur kühlt in glutDauer s
//          ab), dann dunkelbrauner Rauch mit der alten Deckkraft. Gilt für ALLE Flak-Detonationen.
//        · Funkenstaub: eigener Vorrat (MAX_FUNKEN) + 1 Draw-Call, kurze Striche (Bewegungsunschärfe) aus jeder Detonation,
//          Zusatz-Explosion, Füll-Wolke, Zerlegung, Abschuss. Eigener Zufall (rnd-Folge der übrigen Effekte unverändert).
//        · Kerne mit Lichthof in der Ferne (gluehMaterial({ hof })), Kern-Budget nach Bildgröße statt roher Kraft.
//        · Rumpf warm: Summe der Glut um das Schiff → scene.userData.setzeFlakLicht(richtung, stärke) (renderer.js färbt
//          die VORHANDENE Halbkugel-Leuchte; keine neuen Lichter). Fehlt die Funktion (Node), passiert nichts.
//        · Zerleger: schuesse.sorte 7 (Einzelrohr-Blitz, Rückstoß typ 'zerleger'), geschosse.sorte 7 (Spur wie Großgranate),
//          geschosse.sorte 8 (Teil-Spur, IMMER gezeichnet, eigene Reserve im Spur-Vorrat), ereignisse.zerlegungen
//          { pos, richtung, vel, turmIndex } → Blitz + Puff + Funkenkegel, detonationen.sorte 8 (gewicht 0,8, optional
//          vel/gruppe) OHNE Zusatz-Explosionen (≤ 7 Wolken je Granate). Zerleger-Effekte mit eigenem Zufall.
//        Neue Regler: ballenDeckkraft, glutDauer, klumpen, funken, lichthof, rumpfLicht (Standard = neuer Look).
//        zaehler.funken / funkenVerdraengt (lebende Funken, die der volle Ring ersetzt hat), zaehler.rumpfLicht.
// R41 (Nutzer: „Geschosse von Artillerie und Zerleger größer und mit dünnem Rauchschweif … Gatlings nicht ändern“ +
//        neue Schrotflinte „viele kleine Geschosse sprühen heraus und explodieren verteilt in der Blase“; E-R41-6):
//        · Sorten 4/5/7 eigenes Netz 'flak-spur-schwer' (Breite 0,7 m statt 0,35, mind. 2 px, IMMER sichtbar — auch ohne
//          spurImmer/Leuchtspur; Länge 4/7 25 m, Panzergranate 5 18 m statt 9) + Rauchschweif 'flak-rauchschweif' aus
//          stehenden Band-Segmenten (Ring BAND.max, zaehler.bandUeberschrieben).
//        · Sorte 9 (Schrot-Kugel) eigenes Netz 'flak-spur-schrot' (0,25 m, 5 m, Vorrat SCHROT.spurMax), Schuss je LADUNG
//          (kleiner Blitz, selten ein Hauch, Rückstoß typ 'schrot'), Detonation eigener Zweig mit eigenem Zufall (kleiner
//          Kern, eine kleine Glutwolke, Funken, KEINE Zusatz-Explosionen), Wolken über ein Konto (SCHROT.wolkenRate/s)
//          ausgedünnt. Schrot weckt die Füll-Flak nicht und füllt ihren Detonations-Ring nicht.
//        · Gatling-Spuren (2/3/6) und Teile (8) laufen unverändert durch den Hauptvorrat 'flak-spur'.
//        Effekt-Draw-Calls 4 → 7. zaehler: schwerSpuren, schrotSpuren, schrotVerworfen, baender, bandUeberschrieben,
//        schrotDetonationen, schrotOhneWolke.
// R42 (Nutzer: „der ganze Raum der Blase mit Flak-Explosionen gefüllt“; Test-Schalter): Detonation sorte 10 (SORTE_BLASE)
//        eigener Zweig wie Schrot, aber größer und mit dem Schiff treibend (d.vel = Schiffstempo): Kern BLASE.kernM, eine
//        Glutwolke BLASE.wolkeR über ein EIGENES Konto (BLASE.wolkenRate/s) — WARUM eigenes Konto: teilte sie das
//        Schrot-Konto, nähme die Blase den Schrot-Türmen die Wolken. Eigener Zufall rndB, KEIN neues Netz (7 Effekt-Netze
//        bleiben), weckt die Füll-Flak nicht. zaehler.blaseDetonationen, blaseOhneWolke. Der Umriss liegt in blasengrafik.js.
// R46 (Nutzer, NUR Optik): · Zerleger-Muster zufällig (ZERLEGER_STREU): jede Teil-Detonation (Sorte 8) wird versetzt
//        (quer ≤ 35 m, längs Nachflug + ±15 m, ≤ 83 m < Splitter 110 m), 0–0,15 s verzögert und × 0,7–1,4 groß gezeichnet;
//        das Teil fliegt bis dahin sichtbar weiter (Nachflug-Ring, Hauptspur, zaehler.teilNachflug). Zerlegung: Größe × 0,8–1,25.
//        Zufall rndZ (Grafik), Sim und Schaden unverändert; der Füll-Flak-Ring bekommt weiter den Sim-Punkt.
//        · Explosionsgröße grafik.groesse (FLAK_GROESSE): Ausdehnung ALLER Flak-Explosionen × groesse (Kern/Lichthof,
//        Ballen-/Rauchradius über W.skala beim Zeichnen, Versatz der Zusatz-Explosionen, Funken-Weg) — nicht Anzahl/Dauer,
//        nicht Mündung, Einschläge, Abschuss (explosion()). Bei 1 bitgleich zum alten Stand (nur × 1). Keine neuen Netze/Lichter/Programme.
import * as THREE from 'three';
import { turm, materialien } from '../schiff/bauteile.js';
import { LAFETTEN } from '../../sim/waffen/lafetten.js';
import { SONNE_RICHTUNG } from '../weltraum.js';
import { zufall } from '../zufall.js';
import { uPixel, spurMaterial, gluehMaterial, rauchMaterial, rauchBandMaterial } from './shader.js';
import { SORTE_SCHROT, SORTE_BLASE } from '../../sim/waffen/flak.js';

// WARUM 384/2048: R10 je Detonation 1 + 4 Zusatz-Explosionen; 60 Det./s × (2,8 s + 4 × 2,0 s) ≈ 650 Wolken. R11 Regler am
//        Anschlag (Leben × 2, 6 Zusatz): 60 × (5,6 + 6 × 4 s) ≈ 1780, gemessen bis 2048 voll → 3072 (Node-Messung R11). Glühen: Füll-Flak glüht
//        nicht, Kerne bleiben kurz.
// R14 (Bollwerk, 14 Flaktürme ≈ 140 Det./s): Spur 640 (= Granaten-Vorrat am Schiff), Glühen 768 (140 × (0,66 + 6 × 0,36 s) ≈ 400 + Blitze).
// R23 (Gatling ≈ 500 Det./s, Blitze ~36/s je Turm, Einschlag-Funken): Glühen 768 → 1280 (gemessen im Bollwerk-Gefecht).
// R40: Spur 640 → 1024 (E-R40-9), davon TEIL_RESERVE nur für Zerleger-Teile (geschosse.sorte 8). WARUM Reserve: die
// Schleife läuft in Pool-Reihenfolge — mit ~560 Gatling-Spuren (R23) bekämen die Teile sonst keinen Platz. Die übrigen
// Spuren haben weiter ≥ 896 Plätze (vorher 640) → keine Spur fällt gegen R39 weg.
const MAX_SPUR = 1024, TEIL_RESERVE = 128, MAX_GLUEH = 1280, MAX_RAUCH = 3072;
// R40 Funkenstaub (Referenz: Hunderte weiße/gelbe Punkte und kurze Striche zwischen den Wolken). je = Funken je
// Detonation mit gewicht 1 (Gatling × 0,5, Großgranate × 2, Teil × 0,8; Zusatz-Explosion 1, Füll-Wolke 1,5 Glimmer).
// Schnelle Funken: 80–320 m/s (fliegen weit zwischen die Wolken), 0,3–0,9 s; Glimmer (30 %): 4–20 m/s, 0,9–1,8 s,
// flackern. Strich = Bewegungsunschärfe relativ zum Schiff über `blur` s (1,2–9 m). Hell 9 / Breite 0,3 m: im Headless-Bild
// R40 (Labor, 800 m) waren 5 / 0,22 m kaum zu sehen.
// R40 Nachbesserung (je 36, Striche 3–12 m): Spitze ~6250 lebende Funken (Bollwerk-Gefecht 60 s), ~7100 (Dauerfeuer 17 Türme + 4 Zerleger, 276 Det./s).
// 6144 + Drossel: über FUNKEN_DROSSEL × Vorrat lebender Funken (letztes Bild) entsteht nur noch die Hälfte — WARUM: im
// Gatling-Dauerfeuer (R23: bis ~500 Det./s) liefe der Ring sonst über und ersetzte lebende Glimmer.
const MAX_FUNKEN = 12288, FUNKEN_SUCHE = 16, FUNKEN_DROSSEL = 0.75;
const FUNKEN = { je: 36, v: [80, 320], leben: [0.3, 0.9], glimmAnteil: 0.15, glimmV: [4, 20], glimmLeben: [0.9, 1.8],
  blur: 0.06, laenge: [3, 12], hell: 15, glimmHell: 3.5, bremse: 0.8, fuell: 1.5, zusatz: 2.5, breite: 0.45 };
// R40 Glutballen: Kern-Fleck kleiner (der Ballen leuchtet selbst), Zusatz-Wolken glühen mit (Referenz: viele amberfarbene
// Ballen), Temperatur der Hauptwolke 1. Deckkraft jung = Regler ballenDeckkraft, Übergang zur Rauch-Deckkraft zwischen
// 0,8 und 2 × glutDauer (WARUM so spät: erst glüht der Ballen aus, dann wird er durchscheinend — R13 „wenig Rauch“ bleibt).
// Temperatur T = glut · (1 − (a/kühl)²): erst ein heißes Plateau, dann schnelles Erlöschen (Referenz ~0,3–0,6 s).
// kernDauer: der weiße Kern-Fleck ist nur noch der erste Blitz (× 0,5 der Regler-Dauer) — das Nachglühen trägt der Ballen.
// Nachbesserung R40 (Bildprüfung): Kern ×0,55 Kraft und ×0,64 Größe, Ballen ×1,9 Größe und ×1,3 Leben (gilt auf die Regler-Werte, Profile bleiben).
const BALLEN = { kernAnteil: 0.32, kernKraft: 0.55, kernDauer: 0.5, zusatzGlut: 0.7, deckAb: 0.5, deckBis: 1.5, glutKraft: 5, groesse: 1.9, leben: 1.3 };
// R40 Zerleger (Ereignis-Sorte 7 = Granate/Schuss, 8 = Teil). Mündung: Einzelrohr, größer als der Zwilling, Rauch jeder
// 2. Schuss. Zerlegung: kleiner Blitz + Puff + Funkenkegel nach vorn (der Fächer der Teile soll sichtbar aufgehen).
const ZERLEGER = { blitzM: 3.2, blitzS: 0.06, rauchJeder: 2, rueck: 1.0, rueckZeit: 0.28,
  zerlegBlitz: 7, zerlegBlitzS: 0.09, zerlegKraft: 0.9, puffR: 10, puffLeben: 1.2, funken: 10, kegel: 0.45, funkenV: 0.35 };
const TEIL_SPUR = { laenge: 9, hell: 6 };
// R46 (Nutzer: „Das Explosionsmuster sieht jedes Mal gleich aus. Mehr Zufall bei Lage, Zeitpunkt und Größe der
// Explosionen. Schaden und Trefferwirkung bleiben gleich“ — NUR Optik). Die Sim legt die 6 Teile fest: zwei Kegel 12°/25°,
// Azimut in 60°-Schritten, Zünder 15/18/21 Schritte → quer ein Sechseck-Ring mit 22–31 m (innen) und 45–63 m (außen)
// Radius, längs ±21 m. Gezeichnet wird je Teil-Detonation (Sorte 8) an einem versetzten Punkt, verzögert und skaliert:
// · quer: gleichverteilt in einer Scheibe ⊥ Flugrichtung, Radius ≤ quer. WARUM 35 m: ≈ Abstand innerer ↔ äußerer Ring und
//   mehr als der innere Radius — Ecken und Ringe verschwimmen, die Traube bleibt aber als EINE Salve lesbar.
// · Zeitpunkt: Verzögerung 0 … verz s gleichverteilt (≤ 9 Bilder). Das Teil fliegt in der Zwischenzeit sichtbar weiter
//   (Nachflug, s. u.), der Ballen liegt deshalb längs um |v| · Verzögerung (≤ nachMax) + laengs-Streuung weiter vorn.
//   WARUM so: eine verzögerte Explosion AM Sim-Punkt sähe aus wie „Teil verschwindet, später knallt es daneben“.
// · Größe: Kern und Ballen × groesse[0..1] (die Ballen streuen zusätzlich 0,6–1,3 wie alle Wolken).
// Größter Abstand Ballen ↔ Sim-Zündpunkt √(35² + (60 + 15)²) ≈ 83 m < Splitterradius 110 m (WAFFEN_TYP.zerleger.sorte)
// → der Ballen bleibt im Wirkbereich. Zerlegung selbst (Fächer-Ursprung, Lage bleibt): Blitz + Puff × puff[0..1].
// Nachflug: kurze Teil-Spur vom Sim-Zündpunkt zum Ballen, nur wenn sie höchstens 45° abknickt (längs ≥ quer) — sonst
// erscheint der Ballen ohne Spur (kurze Verzögerung, kaum zu sehen). Fester Ring nachflugMax (Spitze ~72 Teil-Det./s ×
// 0,15 s ≈ 11), voll → ohne Spur. WARUM keine eigene Warteschlange für die Explosion: Kern, Ballen und Funken warten
// schon über das negative Alter (wie die Zusatz-Explosionen) — ohne Allokation, Vorräte und Zähler wie bisher.
const ZERLEGER_STREU = { quer: 35, laengs: 15, verz: 0.15, nachMax: 60, groesse: [0.7, 1.4], puff: [0.8, 1.25], nachflugMax: 64 };
// R46 Regler „Explosionsgröße“ (Nutzer: „Die aktuelle Größe ist gut und bleibt der Standard (100 %). Ein Regler zum
// Testen, 50–200 %. Nur Optik.“): Feld grafik.groesse, je Bild gelesen (geklemmt, NaN → standard). Wirkt auf ALLE
// Flak-Explosionen (Turm-Granaten + Zusatz-Explosionen, Zerleger-Zerlegung + Teile, Schrot, Blase, Füll-Flak, puff):
// Glutkern (→ Lichthof, der hängt am Kernradius), Ballen-/Rauchradius, Versatz der Zusatz-Explosionen, Funken-Weg.
// NICHT: Anzahl, Dauer, Helligkeit, Mündung, Einschläge, Abschuss (explosion()). Wirkt wie die übrigen Regler nur auf
// NEUE Explosionen. WARUM nicht in GRAFIK_REGLER: der landet in den gespeicherten Flak-Labor-Profilen (Entscheidung PL R46).
export const FLAK_GROESSE = Object.freeze({ min: 0.5, max: 2, standard: 1, schritt: 0.05 });
// R41 schwere Granaten (Sorten 4/5/7, Nutzer: „etwa doppelt so groß“): Breite 0,35 → 0,7 m, mindestens 2 px (shader.js),
// Helligkeit wie bisher (Großgranate/Zerleger 4, Panzer 10 — die doppelte Fläche macht sie schon doppelt so kräftig).
// Länge 25 m bleibt bei 4/7 (Perlenkette, siehe SPUR_LAENGE); Panzer 9 → 18 m. max = Vorrat (Bollwerk: 3 Hauptbatterien
// + Zerleger ≈ 25 gleichzeitig im Flug).
const SCHWER_SPUR = { breite: 0.7, minPx: 2, laenge: 25, panzerLaenge: 8, max: 256 }; // R43: panzerLaenge 18 → 8
// R41 Rauchschweif: alle `abstand` m Flugweg (WELT) ein stehendes Band-Segment, dazu je Granate ein lebendes Segment vom
// letzten Punkt bis zum Kopf. Breite b0 → bMax (wächst in ~0,4 s), Deckkraft deckkraft · (1 − u)^1,5 über `leben` s.
// WARUM Band statt Puffs (raketengrafik): ein dünner Puff-Schweif (r ~2 m) bräuchte ~3 m Abstand = ~300 Puffs/s je
// Granate; das Band braucht bei 20 m ~50 Segmente/s. Vorrat 2048: ~25 Granaten × 1600/20 Seg./s × 0,7 s ≈ 1400 (Panzer
// am schnellsten, Messung tests/flakgrafik.mjs). Länge des sichtbaren Schweifs ≈ Tempo × leben ≈ 650 m.
const BAND = { max: 2048, abstand: 20, leben: 0.7, b0: 1.2, bMax: 4, deckkraft: 0.42, minPx: 1.5 };
// R41 Schrot (Sorte 9): kleine helle Leuchtpunkte (5-m-Spur, 0,25 m), Vorrat 512 (4 Türme × 16 Kugeln × 4 Ladungen/s ×
// 0,7 s ≈ 180 im Flug). Ladung: kleiner Blitz, alle `rauchJeder` Ladungen ein Hauch, Rückstoß rueck m.
// Detonation (Wirkradius 12 m): Kern kernM m / kernS s, eine Glutwolke wolkeR m (≈ Wirkradius, wie Runde 7: Sichtgröße ≈
// Wirkradius), funken je Detonation. Wolken-Konto: wolkenRate/s, Deckel wolkenDeckel — WARUM: bei 256 Det./s (4 Türme
// Dauerfeuer) bekommen nur ~150/s eine Wolke, der Rest Kern + Funken (der Rauch-Vorrat bleibt für die übrige Flak).
const SCHROT = { spurBreite: 0.25, spurLaenge: 5, hell: 6, spurMax: 512, blitzM: 1.8, blitzS: 0.04, blitzKraft: 1.1, rauchJeder: 4,
  rueck: 0.3, rueckZeit: 0.12, kernM: 2.2, kernS: 0.15, kernKraft: 0.75, wolkeR: 13, wolkeLeben: 1.0, kuehl: 0.7, funken: 6,
  wolkenRate: 150, wolkenDeckel: 20 };
// R42 Blase (Sorte 10): Wirkradius 12 m, Splitter 70 m. Sichtgröße bewusst über dem Wirkradius (wolkeR 20) — WARUM: die
// Blase soll aus Kameraentfernung (300–800 m) „voll“ aussehen; bei 130/s (R 250, Dichte 1) und 1,2 s Leben ≈ 160 Wolken.
// wolkenRate 200/s (Deckel 24): bis ~200 Det./s bekommt jede eine Wolke, darüber (große Blase, hohe Dichte) nur Kern +
// Funken (Rauch-Vorrat ≤ 240 Wolken + Reserve der Füll-Flak bleiben frei).
const BLASE = { kernM: 3.2, kernS: 0.2, kernKraft: 0.9, wolkeR: 20, wolkeLeben: 1.2, kuehl: 0.8, funken: 4, wolkenRate: 200, wolkenDeckel: 24 };
// Rumpf warm (R40): Glut-Gewicht T² · r² / max(d², NAH²) je Wolke/Kern um die Schiffsmitte, × RUMPF.k, geglättet über
// RUMPF.tau s. WARUM geglättet: einzelne Kerne würden die Halbkugel-Leuchte sonst flackern lassen.
// k 60: eine einzelne Hauptwolke in ~280 m ergibt ~0,08 (kaum sichtbar), eine Sperre nahe am Schiff sättigt bei 1.
const RUMPF = { k: 80, nah: 150, tau: 0.08, max: 1 };
const SPUR_LAENGE = 25;        // m (R8, Nutzer: „kleiner“) — WARUM nicht kürzer: unter ~1 Schrittweg (17 m bei 1000 m/s) wird die Spur zur Perlenkette
// R39 Gatling-Spur (Nutzer: „Geschosse zu lang, ziehen zu lange Streifen“ → halb so lang, beide Gatling-Munitionen,
// geschosse.sorte 2/3/6): heller Teil 12,5 m statt 25 m, gleiche Helligkeit und Breite. Großgranate/Labor (25 m) und
// Panzergranate (9 m) bleiben. WARUM eine Brücke: 1100 m/s relativ zum Schiff = 18,3 m Kopf-Weg je Bild bei 60 FPS
// (aktualisiere-dt). 12,5 m < 18,3 m → zwischen zwei Bildern bliebe eine Lücke (Perlenkette, R8). Die Spur reicht
// deshalb bis zum Kopf des vorigen Bildes (höchstens SPUR_LAENGE), der Teil hinter den 12,5 m leuchtet nur schwach
// (bruecke × Kopf-Helligkeit, Shader). Die alte 25-m-Spur hatte an genau dieser Stelle (18,3 m hinter dem Kopf) auch
// nur noch 12 % ((1 − 18,3/25)^1,6) — die Bild-zu-Bild-Verbindung bleibt also gleich hell, der helle Strich halbiert sich.
// Ab ~88 FPS (Schrittweg ≤ 12,5 m) entfällt die Brücke.
const GATLING_SPUR = { laenge: 12.5, bruecke: 0.12 };
// Nahe der Kamera (Runde 7, Bildprüfer: weiße Glut vor der Batterie-Kamera): Glühen unter NAH_VOLL m gedämpft,
// Bildschirmradius gedeckelt (Blitz klein, Kern groß). Kamera steht im Prüfstand-Blick ~30 m vom nächsten Turm.
const NAH_MIN = 15, NAH_VOLL = 80, BLITZ_PX = 18, KERN_PX = 300;
const WOLKE_R = 42, WOLKE_DECKKRAFT = 0.7; // Quad-Radius m (dichter Kern ~28 m), Deckkraft — Runde 7 (Nutzer: „größer“)
const SIM_DT = 1 / 60;
const RUECK = 0.7, RUECK_ZEIT = 0.17; // m, s
// Mündung (R8, Nutzer: „zu rauchig“): Blitz kleiner/kürzer, Rauch nur jeder 3. Schuss, klein, kurz und durchscheinend
// R49d (Nutzer: „stärkeres Mündungsfeuer, aktuell nur ein Lichtblitz — BSG-Mündungsfeuer der großen Artillerie“):
// Flammenzunge = Kette von Glühpunkten längs des Rohrs, die nach vorn schießen und nach außen kleiner werden, dazu ein glühender
// Feuerball (Wolke mit Innenglut) und ein Funkenkegel. Eigener Zufall rndM — die rnd-Folge der übrigen Effekte bleibt bitgleich.
const FLAMME = {
  schwer: { glieder: 6, abstand: 3.2, start: 2.5, groesse: 8.5, schrumpf: 0.13, dauer: 0.16, kraft: 2.6, tempo: 55, takt: 0.014,
    ball: { r0: 3, rMax: 11, dauer: 1.4, tempo: 22, deckkraft: 0.5, jung: 0.95, kuehl: 0.22 }, funken: 0, kegel: 0 }, // R49e: keine Funken (Nutzer: „keine Streupartikel bei der Artillerie“)
  flak: { glieder: 3, abstand: 1.6, start: 1.2, groesse: 3.4, schrumpf: 0.2, dauer: 0.07, kraft: 1.6, tempo: 30, takt: 0.01,
    ball: null, funken: 0, kegel: 0 },
};
const BLITZ_M = 2.5, BLITZ_S = 0.05, MRAUCH_JEDER = 3, MRAUCH_M = 2.5, MRAUCH_S = 0.3, MRAUCH_DECKKRAFT = 0.3;
// R23 Gatling (Nutzer: „die Flak-Geschütze zu Gatlings machen“, nur am Schiff, Ereignis sorte 2/3): bis 36 Schuss/s je
// Turm → Blitz kleiner und kürzer (sonst steht ein Dauerball am Rohr), Mündungsrauch nur jeder 10. Schuss, KEIN Rückstoß
// (die Bündel drehen: 3 U/s bei voller Drehzahl t.spin = 1), Dauer-Leuchtspur nur jede 3. Granate (Spur-Vorrat 640).
const GATLING = { blitzM: 1.4, blitzS: 0.03, rauchJeder: 10, drehzahl: 6 * Math.PI, spurJeder: 3 };
// Hauptbatterie (sorte 4/5): großer Blitz und Rauch je Rohr, langer Rückstoß. Panzergranate (5): heller kurzer Stab,
// immer sichtbar. Einschlag: Funkenkern + Funken entgegen der Flugrichtung + Rauchpuff. Großgranate: Wolke und Kern größer
// (Ereignis gewicht 2,2), Gatling-Detonation kleiner (gewicht 0,35: Zusatz-Explosionen anteilig über einen Zähler).
const SCHWER = { blitzM: 6, blitzS: 0.09, rauchM: 6, rauchS: 0.8, rauchDeckkraft: 0.35, rueck: 1.4, rueckZeit: 0.45 };
// R49f (Nutzer: „einen richtigen Rückstoß bei großen Geschützen“): Rohrrücklauf wie Schiffsartillerie — in stoss s um weg m
// zurückschlagen, halt s hinten bleiben, dann in vorlauf s hydraulisch wieder vor (schnell anlaufend, weich auslaufend).
// Dazu kippt die Wiege kurz nach oben (Mündung springt, kipp rad, klingt in kippZeit s ab). Nur Grafik.
// R49g (Nutzer: „Mündungsfeuer der großen Geschütze in der Turmansicht drastisch reduzieren, das blendet“): solange
// scene.userData.turmSicht gesetzt ist (Geschützkamera im Vollbild), Hauptbatterie-Blitz/-Flamme/-Feuerball gedämpft.
// WARUM nur Faktoren: gleiche Anzahl Zufallsaufrufe → übrige Effekte bitgleich.
// Bildprüfung R49g: der Feuerball füllte trotz 0,4 × Größe das Bild → in der Turmsicht unsichtbar (deckkraft 0, Zufallsaufruf bleibt),
// Mündungsrauch ohne Glut und durchsichtiger.
const TURMSICHT = { kraft: 0.12, groesse: 0.4, ball: 0.4, deckkraft: 0, rauch: 0.3 };
const RUECKLAUF = { weg: 2.6, stoss: 0.035, halt: 0.09, vorlauf: 1.5, kipp: 0.035, kippSpitze: 0.05, kippZeit: 0.55 };
const PANZER_SPUR = { laenge: 9, hell: 3 }; // R43: hell 10 → 3, der Granatenkörper trägt das Bild
// R44 (Nutzer: „bei jedem Artillerie-Treffer eine eindeutige Einschlag-Explosion“): Kern 9 → 26 m, länger, mehr Funken,
// dazu ein Feuerball (wolke) und ein Nachglühen. Nur Grafik, Schaden unverändert.
const EINSCHLAG = { kern: 26, kernS: 0.35, kraft: 2.2, funken: 14, funkenM: 3, funkenS: 0.6, funkenV: 120, nach: 14, nachS: 0.7, wolkeR: 22, wolkeS: 2.2 };
// R37 Vollgeschoss (Gatling NORMAL, Ereignis einschlaege sorte 6): nur jeder `jeder`-te Treffer sprüht (Zähler, kein
// Zufall) — kleiner Kern + 2 Funken, kein Rauch. WARUM ausgedünnt: im Dauerfeuer bis ~150 Treffer/s (Messung R37); jeder
// mit Funken füllte den Glüh-Vorrat. Schuss/Spur der Sorte 6 wie die Gatling (2/3).
// R44 (Nutzer: „Treffer erzeugen kleine Lichtblitze am Ziel“): JEDER Treffer blitzt (Kern 3,5 → 5 m, heller); Funken nur
// jeder `jeder`-te Treffer (Glüh-Vorrat, s. o.).
const WUCHT = { jeder: 4, kern: 5, kernS: 0.08, kraft: 1.8, funken: 2, funkenM: 1.2, funkenS: 0.25, funkenV: 50 };
// Zusatz-Explosionen je Detonation (R9, Nutzer: „3 weitere Explosionseffekte, nur visuell, für mehr Fülle“; R10: 4, weiter,
// länger — „das Areal um ein Ziel viel weiter gestreut mit Flak-Wolken gesättigt“). Nur Grafik-Zufall (rnd), die Sim merkt
// nichts — diese Wolken tragen KEINEN Schaden (Absicht, Entscheidung R10/3). Verzögerung über negatives Alter.
// Versatz: 20 m bis versatzMax = clamp(30 + versatzJeStreu · streu, 30, 120) m (R12; R10: 0,15 · streu bis 60 m).
// WARUM mitwachsend: im Nahbereich (Kugel ≤ 35 m) bleibt die Traube eng wie in R9 (≤ 39 m), die Zielkugel 320 m füllt
// bis 110 m, ab 360 m bis 120 m. Alles mal zusatzWeite (Standard 1,5).
// WARUM höchstens 120 m (R12, Nutzer: „die Flak-Explosionen viel mehr verteilen“; vorher 60 m): die Sim streut jetzt bis
// 320 m — die Traube bleibt kleiner als die echte Streuung, weiter wirkt eine Zusatzwolke wie eine Granate ohne Schaden.
const ZUSATZ = { anzahl: 4, versatz: [20, 30, 120], versatzJeStreu: 0.25, verzoegerung: [0.06, 0.12, 0.18, 0.26], verzoegerungStreu: 0.05,
  kern: [4, 6], kernDauer: 0.12, kernKraft: 0.3, glut: 0.25, wolke: [0.5, 0.65], leben: 2.0 };
// Glut (R10-Testrunde, Bildprüfer: „überstrahlter Ballen aus Glutkernen statt Wolkenfeld“): der Rauch trägt das Feld, Glut
// blitzt nur kurz. Zusatz-Kerne 0,3 Kraft / 0,12 s (vorher 0,8 / 0,25), Zusatz-Wolken mit 25 % Innenglut, Hauptkern 0,22 s.
// KERN_BUDGET: Summe der Kraft aller Granaten-Kerne (art 1) im Bild — darüber werden alle gleichmäßig gedämpft (Wert des
// Vorbilds, 1 Bild Verzug). WARUM: viele Detonationen auf einem Fleck addieren sich (additiv) zur weißen Fläche.
// Abschuss-Explosionen (art 2) zählen nicht und werden nie gedämpft — ein Abschuss soll knallen.
// R13 (Nutzer: „Explosionen mehr zu sehen, viel weniger Rauch“): Budget 16 → 28, zusätzlich mal explosionHell —
// WARUM mitwachsen: sonst dämpft das Budget die hellere Glut gleich wieder weg.
const KERN_DAUER = 0.22, KERN_BUDGET = 28;
const HAUPT_LEBEN = 2.8; // s, Hauptwolke einer Detonation
// Regler (R11, Nutzer: „Schieberegler für einen rein visuellen Flak-Screen, der die Leere zwischen den Points of Action
// füllt“ / „für die Länge der Explosionen und die Rauchentwicklung“). Nur Grafik, die Sim merkt nichts.
// R14 (Nutzer: „Nimm die Konfig T1“): alle Standards aus konfig/flak/T1.json (R13: fuellen 0, leben 0,6, Dauer 1,6,
// Hell 1,8, Deckkraft 0,3, Größe 1, Zusatz 4, Weite 1,5).
export const GRAFIK_REGLER = {
  fuellen:        { min: 0,   max: 3, standard: 2,    schritt: 0.1,  text: 'Füll-Flak (× 30 Wolken/s)' },
  // R13 (Nutzer: „Explosionen mehr zu sehen und viel weniger Rauch“): Rauch kürzer/durchscheinender,
  // Glut länger und heller (explosionHell neu). Rauch-Deckkraft ab 0,05 regelbar (vorher 0,2).
  lebenFaktor:    { min: 0.3, max: 2, standard: 0.4,  schritt: 0.05, text: 'Rauch-Lebensdauer (× 2,8 / 2,0 s)' },
  explosionDauer: { min: 0.5, max: 3, standard: 3,    schritt: 0.05, text: 'Explosionsdauer Glut (× 0,22 / 0,12 s)' },
  explosionHell:  { min: 0.5, max: 3, standard: 2.35, schritt: 0.05, text: 'Explosion: Helligkeit/Größe der Glut' },
  rauchDeckkraft: { min: 0.05, max: 1, standard: 0.1, schritt: 0.05, text: 'Rauch-Deckkraft' },
  rauchGroesse:   { min: 0.5, max: 2, standard: 0.55, schritt: 0.05, text: 'Rauch-Größe (× 42 m)' },
  zusatzAnzahl:   { min: 0,   max: 6, standard: 6,    schritt: 1,    text: 'Zusatz-Explosionen je Detonation' },
  // zusatzWeite R12 (Nutzer: „die Area größer machen … als konfigurierbaren Slider“): 0,5–6, Standard 1,05 (T1) → 21–126 m
  zusatzWeite:    { min: 0.5, max: 6, standard: 1.05, schritt: 0.05, text: 'Zusatz-Weite (× 20–120 m)' },
  // R40 (Referenz-Look): fehlen in alten Profilen (T1–T3) → Standard = neuer Look. Mit klumpen 0, funken 0, lichthof 0,
  // rumpfLicht 0, ballenDeckkraft = rauchDeckkraft kommt man nahe an den R39-Look heran (Vergleich im Labor).
  ballenDeckkraft: { min: 0,    max: 1,   standard: 0.75, schritt: 0.05, text: 'Glutballen: Deckkraft solange er glüht' },
  glutDauer:       { min: 0.15, max: 1.5, standard: 0.45, schritt: 0.05, text: 'Glutballen: Abkühlzeit (s)' },
  klumpen:         { min: 0,    max: 1,   standard: 1,    schritt: 0.05, text: 'Wolkenform: Kugel (0) … Blumenkohl (1)' },
  funken:          { min: 0,    max: 3,   standard: 1,    schritt: 0.1,  text: 'Funkenstaub (×)' },
  lichthof:        { min: 0,    max: 2,   standard: 1,    schritt: 0.05, text: 'Lichthof ferner Explosionen' },
  rumpfLicht:      { min: 0,    max: 2,   standard: 1,    schritt: 0.05, text: 'Rumpf warm anleuchten' },
};
// Leuchtspur dauerhaft (R13 Taste T; R14 Standard an, T1). Kein Regler (Schalter), steht in regler.spurImmer.
export const SPUR_IMMER_STANDARD = true;
// WARUM einblenden (Entscheidung R14/5): mit spurImmer bekommt auch jede Granate ohne Leuchtspur-Befehl eine Spur — die
// fliegen mit Querdeckel 1,0 bis 45° neben dem Rohr ab. Erst ab SPUR_EIN_AB m (relativ zum Schiff) zeigen, voll ab
// + SPUR_EIN_WEG m: dort ist der Abgang schon weit vom Rohr weg und fällt nicht mehr als „schief aus dem Rohr“ auf.
// Echte Leuchtspur-Granaten (Deckel 0,10, gerade) bleiben ab der Mündung sichtbar.
const SPUR_EIN_AB = 40, SPUR_EIN_WEG = 60;
// Füll-Flak nur bis FUELL_NACHLAUF s nach dem letzten Schuss (R14). WARUM nicht bis zur letzten Detonation: fliegende
// Granaten zünden noch ~2,3 s nach dem Halt — echte Wolken dürfen kommen, erfundene nicht.
const FUELL_NACHLAUF = 0.5;
// Füll-Flak: FUELL_RATE Wolken/s je Reglereinheit. Quelle A (immer): zwischen zwei Detonationen der letzten FUELL_FENSTER s,
// die höchstens FUELL_PAAR m auseinander liegen. Quelle B (mit lage): gleichverteilt in einem Kasten von lage.schirme
// (Lage-Mitte ± breite/hoehe quer, ± max(tiefeHalb, lagenAbstand/2) längs). WARUM kaum Glut und kein Kern: Füllwolken
// tragen keinen Schaden — ein Blitz sähe nach Treffer aus; die Wolke soll nur das Feld größer wirken lassen.
// FUELL_RESERVE: Füll-Flak setzt nur, solange weniger als MAX_RAUCH − Reserve belegt sind. WARUM: nimmt sie die letzten freien
// Plätze, müssen die echten Detonationswolken danach lebende ersetzen (Messung R11: 2806 überschrieben).
// WARUM FUELL_PAAR 800 (R12; vorher 400): die Sim streut bis 320 m, Nachbar-Detonationen liegen weiter auseinander — bei
// 400 m fände Quelle A kaum noch Paare.
// R40: Teil-Spur-Schleife nur bis TEILE_NACHLAUF s nach der letzten Zerlegung (Teile leben ≤ 21 Schritte) — spart den 2. Durchlauf.
const TEILE_NACHLAUF = 1.5, KERN_BUDGET_PX = 60; // KERN_BUDGET_PX: Kerne ab dieser Bildgröße (px Radius) zählen voll ins Budget
const FUELL_RATE = 30, FUELL_FENSTER = 2, FUELL_PAAR = 800, FUELL_RING = 64, FUELL_GLUT = 0.15, FUELL_RESERVE = 1024;
const klemme = (w, a, b) => (w < a ? a : w > b ? b : w);
const ZWEI_PI = Math.PI * 2;
const umbruch = (w) => w - ZWEI_PI * Math.floor((w + Math.PI) / ZWEI_PI);

/** Billboard-Quad (x, y ∈ −1..1) als InstancedBufferGeometry mit den genannten Instanz-Attributen. */
function quadGeometrie(attribute, max, spur = false) {
  const g = new THREE.InstancedBufferGeometry();
  const p = spur ? [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0] : [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const puffer = {};
  for (const [name, n] of Object.entries(attribute)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a); puffer[name] = a;
  }
  g.instanceCount = 0;
  return { g, puffer };
}
function effektNetz(scene, geo, mat, name, reihe) {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.renderOrder = reihe; m.name = name;
  scene.add(m);
  return m;
}

export function erstelleFlakGrafik(scene, camera, { turmModelle = null } = {}) {
  const rnd = zufall(4711);
  const rndF = zufall(9001); // eigener Zufall der Füll-Flak — WARUM: fuellen > 0 darf die Folge der echten Effekte nicht ändern
  // R40: eigener Zufall für Funken und für Zerleger-Effekte — WARUM: die rnd-Folge (4711) der übrigen Effekte bleibt gleich,
  // auch wenn Funken an/aus sind oder Zerleger feuern
  const rndS = zufall(5150), rndZ = zufall(6061), rndM = zufall(7717); // rndM: R49d Mündungsfeuer
  /** R49d: Flammenzunge + Feuerball + Funken an der Mündung (p = Mündung, r = Rohrrichtung, v = Schiffstempo). */
  function muendungsFeuer(F_, p, r, vx, vy, vz, D = null) {
    const fg = D ? D.groesse : 1, fk = D ? D.kraft : 1;
    for (let j = 0; j < F_.glieder; j++) {
      const d = F_.start + j * F_.abstand, g = F_.groesse * Math.max(0.25, 1 - j * F_.schrumpf) * (0.85 + 0.3 * rndM()) * fg;
      neuesGluehen(p.x + r.x * d, p.y + r.y * d, p.z + r.z * d, g, F_.dauer * (1 + j * 0.15), F_.kraft * (1 - j * 0.08) * fk, 0, j * F_.takt,
        vx + r.x * F_.tempo, vy + r.y * F_.tempo, vz + r.z * F_.tempo);
    }
    const B = F_.ball;
    if (B) {
      const d = F_.start + 2;
      const fb = D ? D.ball : 1, fd = D ? D.deckkraft : 1;
      setzeWolke(freierPlatz(W, MAX_RAUCH), rndM, p.x + r.x * d, p.y + r.y * d, p.z + r.z * d, B.r0 * fb, B.rMax * fb, B.dauer,
        vx + r.x * B.tempo, vy + r.y * B.tempo, vz + r.z * B.tempo, 1, B.deckkraft * fd, 0, true, B.jung * fd, B.kuehl);
    }
    if (F_.funken) funkenBuendel(p.x + r.x * F_.start, p.y + r.y * F_.start, p.z + r.z * F_.start, F_.funken, r.x, r.y, r.z, F_.kegel, 0, vx, vy, vz);
  }
  const regler = Object.fromEntries(Object.entries(GRAFIK_REGLER).map(([k, v]) => [k, v.standard]));
  regler.spurImmer = SPUR_IMMER_STANDARD;
  /** Reglerwert geklemmt (die Seite schreibt frei hinein). */
  const rw = (k) => { const R = GRAFIK_REGLER[k], w = regler[k]; return Number.isFinite(w) ? klemme(w, R.min, R.max) : R.standard; };
  // ---------- Turmmodelle ----------
  // Prüfstand: eigene Batterie aus LAFETTEN. Am Schiff: die Turm-Modelle des Schiffs (Reihenfolge = flak.tuerme).
  const gruppe = new THREE.Group(); gruppe.name = 'flak-batterie'; scene.add(gruppe);
  const modelle = turmModelle ?? (() => { const mats = materialien(); return LAFETTEN.map((l) => turm(gruppe, mats, l, { gatling: false })); })(); // R23: Prüfstand = Zwilling
  const NT = modelle.length;
  // R43 (Nutzer: „Granaten als echtes Objekt darstellen, nicht als Lichtstrahl“): Körper der schweren Granaten (Sorte 4/5/7)
  // als InstancedMesh — Messinghülse mit glühendem Boden, längs der Flugrichtung. WARUM übergroß (7 × 1,6 m): in 1–3 km
  // wäre eine echte Granate unsichtbar (vgl. R41 „doppelt so groß“). MeshBasic = keine Lichtabhängigkeit.
  const GRANATE = { laenge: 7, dicke: 1.6, max: 256 };
  const granatenGeo = new THREE.CapsuleGeometry(GRANATE.dicke / 2, GRANATE.laenge - GRANATE.dicke, 3, 8); granatenGeo.rotateX(Math.PI / 2);
  const granaten = new THREE.InstancedMesh(granatenGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.55) }), GRANATE.max);
  granaten.name = 'flak-granaten'; granaten.frustumCulled = false; granaten.count = 0; scene.add(granaten);
  const gM = new THREE.Matrix4(), gQ = new THREE.Quaternion(), gV = new THREE.Vector3(), gZ = new THREE.Vector3(0, 0, 1), gS = new THREE.Vector3(1, 1, 1);
  let cG = 0;
  const rueck = new Float32Array(NT * 2).fill(1); // s seit dem letzten Schuss je Rohr (Index = flak.tuerme-Platz)
  const drehPhase = new Float32Array(NT); // R23: Winkel der Gatling-Bündel je Turm (rad, nur Grafik)
  let wolkeKonto = 0; // R23: Hauptwolken-Zähler der Gatling-Detonationen
  let zusatzKonto = 0; // R23: Bruchteile der Zusatz-Explosionen kleiner Detonationen (kein Zufall → Prüfstand gleich)

  // ---------- Effekt-Vorräte ----------
  // aAnteil (R39): heller Anteil der Spur von vorne (1 = ganze Spur wie bisher; Gatling mit Brücke < 1)
  const spur = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1, aAnteil: 1 }, MAX_SPUR, true);
  const glueh = quadGeometrie({ aPos: 3, aGroesse: 1, aFarbe: 3 }, MAX_GLUEH);
  const rauch = quadGeometrie({ aPos: 3, aRadius: 1, aAlpha: 1, aGlut: 1, aSaat: 1 }, MAX_RAUCH);
  const gluehListe = Object.values(glueh.puffer), rauchListe = Object.values(rauch.puffer);
  const rauchMat = rauchMaterial({ blumenkohl: true }); // R40 Glutballen
  rauchMat.uniforms.uGlutKraft.value = BALLEN.glutKraft;
  const gluehMat = gluehMaterial({ hof: true, minPx: 1.5 }); // R40 Lichthof fern + Mindestgröße
  // R40 Funkenstaub: Striche mit dem Shader der Leuchtspur (gleicher Code wie die Angreifer-Spur → kein neues Programm,
  // wenn diese schon da ist), eigene Farben/Breite als Uniform-Werte
  const funk = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1 }, MAX_FUNKEN, true);
  const funkListe = Object.values(funk.puffer);
  // Reihenfolge: Rauch (sortiert) → Glühen/Funken → Spur (additiv darüber)
  effektNetz(scene, rauch.g, rauchMat, 'flak-rauch', 10);
  effektNetz(scene, glueh.g, gluehMat, 'flak-gluehen', 11);
  effektNetz(scene, funk.g, spurMaterial({ breite: FUNKEN.breite, farbeRand: [1.0, 0.62, 0.25], farbeKern: [1.0, 0.95, 0.8] }), 'flak-funken', 11);
  effektNetz(scene, spur.g, spurMaterial({ bruecke: GATLING_SPUR.bruecke }), 'flak-spur', 12);
  // R41: schwere Granaten, Schrot-Kugeln (beide Shader-Code der Leuchtspur ohne Brücke → kein neues Programm) und der
  // Rauchschweif (rauchBandMaterial, 1 neues Programm beim Start). Band hinter dem übrigen Rauch (gleiche Reihe 10).
  const schwerSpur = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1 }, SCHWER_SPUR.max, true);
  const schrotSpur = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1 }, SCHROT.spurMax, true);
  const band = quadGeometrie({ aA: 3, aB: 3, aBreite: 1, aAlpha: 1 }, BAND.max + SCHWER_SPUR.max, true);
  const schwerListe = Object.values(schwerSpur.puffer), schrotListe = Object.values(schrotSpur.puffer), bandListe = Object.values(band.puffer);
  effektNetz(scene, band.g, rauchBandMaterial({ minPx: BAND.minPx }), 'flak-rauchschweif', 10);
  effektNetz(scene, schwerSpur.g, spurMaterial({ breite: SCHWER_SPUR.breite, minPx: SCHWER_SPUR.minPx }), 'flak-spur-schwer', 12);
  effektNetz(scene, schrotSpur.g, spurMaterial({ breite: SCHROT.spurBreite, farbeRand: [1.0, 0.55, 0.18], farbeKern: [1.0, 0.92, 0.7] }), 'flak-spur-schrot', 12);
  // Band-Ring: Segment von a nach b (WELT), Alter (s; ≥ leben = frei). Je Pool-Platz (lazy, Größe gs.max): letzter
  // Band-Punkt, Alter der Granate im letzten Bild (Platz neu belegt = Alter kleiner), ob dort ein Schweif läuft.
  const BR = { a: new Float32Array(BAND.max * 3), b: new Float32Array(BAND.max * 3), alter: new Float32Array(BAND.max).fill(99), zeiger: 0 };
  let BS = null;
  const lebend = new Float32Array(SCHWER_SPUR.max * 6); // lebende Kopf-Segmente dieses Bildes (a, b)
  const rndQ = zufall(8123); // R41 eigener Zufall der Schrot-Effekte (die rnd-Folge der übrigen Effekte bleibt gleich)
  let schrotKonto = SCHROT.wolkenDeckel; // Wolken-Konto der Schrot-Detonationen (füllt sich mit wolkenRate/s)
  const rndB = zufall(9421); // R42 eigener Zufall der Blasen-Effekte
  let blaseKonto = BLASE.wolkenDeckel; // R42 Wolken-Konto der Blase (eigenes, nimmt Schrot nichts weg)

  // Glühen: art 0 = Mündungsblitz, 1 = Detonationskern (Granate), 2 = Abschuss-Kern (ohne Budget)
  // vel: Treiben (R14, Mündungsblitz fährt mit dem Schiff; sonst 0)
  const G = { pos: new Float32Array(MAX_GLUEH * 3), vel: new Float32Array(MAX_GLUEH * 3), alter: new Float32Array(MAX_GLUEH).fill(99), dauer: new Float32Array(MAX_GLUEH).fill(1),
    groesse: new Float32Array(MAX_GLUEH), kraft: new Float32Array(MAX_GLUEH), art: new Uint8Array(MAX_GLUEH), zeiger: 0 };
  const W = { pos: new Float32Array(MAX_RAUCH * 3), vel: new Float32Array(MAX_RAUCH * 3), alter: new Float32Array(MAX_RAUCH).fill(99),
    dauer: new Float32Array(MAX_RAUCH).fill(1), r0: new Float32Array(MAX_RAUCH), rMax: new Float32Array(MAX_RAUCH),
    saat: new Float32Array(MAX_RAUCH), glut: new Float32Array(MAX_RAUCH), deckkraft: new Float32Array(MAX_RAUCH), zeiger: 0,
    jung: new Float32Array(MAX_RAUCH), kuehl: new Float32Array(MAX_RAUCH).fill(0.4), // R40: Deckkraft solange glühend, Abkühlzeit (s)
    skala: new Float32Array(MAX_RAUCH).fill(1) }; // R46: Größe (FLAK_GROESSE × Zerleger-Streuung) — WARUM beim Zeichnen: so wächst auch das Nachquellen (a · 1,5 m/s) mit, Radius exakt × skala
  // R46 Explosionsgröße dieses Bildes/Schritts (liesGroesse() am Anfang von nachSchritt, aktualisiere, puff)
  let skala = FLAK_GROESSE.standard;
  function liesGroesse() { const w = api.groesse; skala = Number.isFinite(w) ? klemme(w, FLAK_GROESSE.min, FLAK_GROESSE.max) : FLAK_GROESSE.standard; }
  // R40 Funken: Ring (alle leben 0,25–1,8 s — ein reiner Ring reicht), glimm = 1 für langsame flackernde Glimmer
  const F = { pos: new Float32Array(MAX_FUNKEN * 3), vel: new Float32Array(MAX_FUNKEN * 3), alter: new Float32Array(MAX_FUNKEN).fill(99),
    dauer: new Float32Array(MAX_FUNKEN).fill(1), hell: new Float32Array(MAX_FUNKEN), saat: new Float32Array(MAX_FUNKEN), glimm: new Uint8Array(MAX_FUNKEN), zeiger: 0 };
  let funkenKonto = 0; // Bruchteile der Funken-Anzahl (kein Zufall bei der Anzahl)
  const mRauchZaehler = new Uint8Array(NT); // je Turm: nur jeder MRAUCH_JEDER-te Schuss raucht
  let wuchtZaehler = 0; // R37: nur jeder WUCHT.jeder-te Vollgeschoss-Treffer sprüht
  // ueberschrieben: Effekte, die der volle Ring ersetzt hat, obwohl sie noch lebten/warteten (soll 0 bleiben)
  const zaehler = { spuren: 0, gluehen: 0, wolken: 0, ueberschrieben: 0, fuellVerworfen: 0, fuellGesetzt: 0, belegt: 0, // belegt: lebende + wartende Wolken (letztes Bild)
    funken: 0, funkenVerdraengt: 0, teilSpuren: 0, zerlegungen: 0, rumpfLicht: 0, // R40
    schwerSpuren: 0, schrotSpuren: 0, schrotVerworfen: 0, baender: 0, bandUeberschrieben: 0, schrotDetonationen: 0, schrotOhneWolke: 0, // R41
    blaseDetonationen: 0, blaseOhneWolke: 0, // R42
    teilNachflug: 0, nachflugVoll: 0, teilVersatz: 0, teilVerz: 0, teilGroesse: 1 }; // R46 (teil*: letzte Teil-Detonation, nur Prüfung)

  /** Nächster freier Platz ab dem Ring-Zeiger. WARUM Suche (R9): kurze (Mündungsrauch 0,3 s) und lange Effekte
   *  (Abschuss 5 s) mischen sich — ein reiner Ring ersetzte lebende Wolken, obwohl der Vorrat nur halb voll war.
   *  Ist alles belegt, wird der Platz am Zeiger ersetzt und gezählt. */
  function freierPlatz(V, max) {
    for (let n = 0; n < max; n++) {
      const i = (V.zeiger + n) % max;
      if (V.alter[i] >= V.dauer[i]) { V.zeiger = (i + 1) % max; return i; }
    }
    const i = V.zeiger; V.zeiger = (i + 1) % max; zaehler.ueberschrieben++;
    return i;
  }
  function neuesGluehen(x, y, z, groesse, dauer, kraft, art, verzoegerung = 0, vx = 0, vy = 0, vz = 0) {
    const i = freierPlatz(G, MAX_GLUEH);
    G.pos[i * 3] = x; G.pos[i * 3 + 1] = y; G.pos[i * 3 + 2] = z;
    G.vel[i * 3] = vx; G.vel[i * 3 + 1] = vy; G.vel[i * 3 + 2] = vz;
    G.alter[i] = -verzoegerung; G.dauer[i] = dauer; G.groesse[i] = groesse; G.kraft[i] = kraft; G.art[i] = art;
  }
  // jung/kuehl (R40): Deckkraft solange die Wolke glüht (fehlt = deckkraft → wie bisher) und Abkühlzeit der Temperatur
  // skala (R46): Radius beim Zeichnen × skala (1 = bitgleich wie vorher)
  function neueWolke(x, y, z, r0, rMax, dauer, vx = 0, vy = 0, vz = 0, glut = 1, deckkraft = WOLKE_DECKKRAFT, verzoegerung = 0, groesseStreuen = true, jung = deckkraft, kuehl = 0.4, skala = 1) {
    setzeWolke(freierPlatz(W, MAX_RAUCH), rnd, x, y, z, r0, rMax, dauer, vx, vy, vz, glut, deckkraft, verzoegerung, groesseStreuen, jung, kuehl, skala);
  }
  function setzeWolke(i, rnd, x, y, z, r0, rMax, dauer, vx, vy, vz, glut, deckkraft, verzoegerung, groesseStreuen, jung = deckkraft, kuehl = 0.4, skala = 1) {
    W.jung[i] = jung; W.kuehl[i] = kuehl; W.skala[i] = skala;
    W.pos[i * 3] = x; W.pos[i * 3 + 1] = y; W.pos[i * 3 + 2] = z;
    W.vel[i * 3] = vx + (rnd() - 0.5) * 3; W.vel[i * 3 + 1] = vy + (rnd() - 0.5) * 3; W.vel[i * 3 + 2] = vz + (rnd() - 0.5) * 3;
    W.alter[i] = -verzoegerung; W.dauer[i] = dauer; W.r0[i] = r0; W.saat[i] = rnd(); W.glut[i] = glut; W.deckkraft[i] = deckkraft;
    // WARUM breite Größenstreuung 0,6–1,3: gleich große Wolken verschmelzen zu einer glatten „Wattewurst“
    W.rMax[i] = groesseStreuen ? rMax * (0.6 + rnd() * 0.7) : rMax;
  }

  /** Nach JEDEM flak.schritt aufrufen: Ereignisse des Schritts in die Effekt-Vorräte übernehmen. */
  function nachSchritt(flak) {
    const e = flak.ereignisse;
    liesGroesse();
    for (const s of e.schuesse) {
      // WARUM vorPos und Tempo (R14): das Schiffsmodell wird zwischen vorigem und aktuellem Schritt gezeichnet — an der
      // Mündung des vorigen Rahmens beginnend und mit dem Schiff treibend bleibt der Blitz am Rohr (Prüfstand: vorPos = pos, vel 0).
      const p = s.vorPos ?? s.pos, v = s.vel, vx = v ? v.x : 0, vy = v ? v.y : 0, vz = v ? v.z : 0, k = s.turmIndex ?? s.turmId;
      const so = s.sorte ?? 0;
      // R41: Schrot weckt die Füll-Flak nicht — WARUM: die Nahverteidigung feuert dauernd, die Füll-Flak legte sonst
      // große Wolken um das Schiff, die keine Sperre der übrigen Türme sind
      if (so === SORTE_SCHROT) {
        // Ladung (EIN Ereignis je Ladung): kleiner Blitz, alle rauchJeder Ladungen ein Hauch, kurzer Rückstoß.
        // WARUM vor dem Zweig „so >= 4“: der würde Sorte 9 sonst als Hauptbatterie zeichnen
        neuesGluehen(p.x + s.richtung.x * 1.5, p.y + s.richtung.y * 1.5, p.z + s.richtung.z * 1.5, SCHROT.blitzM, SCHROT.blitzS, SCHROT.blitzKraft, 0, 0, vx, vy, vz);
        if (k < NT && ++mRauchZaehler[k] >= SCHROT.rauchJeder) {
          mRauchZaehler[k] = 0;
          setzeWolke(freierPlatz(W, MAX_RAUCH), rndQ, p.x + s.richtung.x * 2.5, p.y + s.richtung.y * 2.5, p.z + s.richtung.z * 2.5, 0.6, 2, 0.3,
            s.richtung.x * 6 + vx, s.richtung.y * 6 + vy, s.richtung.z * 6 + vz, 0, MRAUCH_DECKKRAFT, 0, true);
        }
        if (k < NT) rueck[k * 2 + ((s.rohr ?? 0) & 1)] = 0;
        continue;
      }
      schussUhr = uhr;
      if (so === 2 || so === 3 || so === 6) { // Gatling (R23; 6 = Vollgeschoss R37)
        neuesGluehen(p.x + s.richtung.x * 1.2, p.y + s.richtung.y * 1.2, p.z + s.richtung.z * 1.2, GATLING.blitzM, GATLING.blitzS, 1, 0, 0, vx, vy, vz);
        if (k < NT && ++mRauchZaehler[k] >= GATLING.rauchJeder) {
          mRauchZaehler[k] = 0;
          neueWolke(p.x + s.richtung.x * 2, p.y + s.richtung.y * 2, p.z + s.richtung.z * 2, 0.6, MRAUCH_M, MRAUCH_S,
            s.richtung.x * 6 + vx, s.richtung.y * 6 + vy, s.richtung.z * 6 + vz, 0, MRAUCH_DECKKRAFT);
        }
        continue;
      }
      if (so === 7) { // R40 Zerleger: Einzelrohr — Blitz größer als beim Zwilling, Rauch jeder 2. Schuss, Rückstoß
        // WARUM vor dem Zweig „so >= 4“: der würde Sorte 7 sonst als Hauptbatterie zeichnen
        neuesGluehen(p.x + s.richtung.x * 2, p.y + s.richtung.y * 2, p.z + s.richtung.z * 2, ZERLEGER.blitzM, ZERLEGER.blitzS, 1.2, 0, 0, vx, vy, vz);
        if (k < NT && ++mRauchZaehler[k] >= ZERLEGER.rauchJeder) {
          mRauchZaehler[k] = 0;
          setzeWolke(freierPlatz(W, MAX_RAUCH), rndZ, p.x + s.richtung.x * 3, p.y + s.richtung.y * 3, p.z + s.richtung.z * 3, 1, 3.5, 0.45,
            s.richtung.x * 8 + vx, s.richtung.y * 8 + vy, s.richtung.z * 8 + vz, 0, MRAUCH_DECKKRAFT, 0, true);
        }
        if (k < NT) rueck[k * 2 + ((s.rohr ?? 0) & 1)] = 0;
        continue;
      }
      if (so === 8) continue; // Teile werden nicht abgefeuert (nur Sicherheit)
      if (so >= 4) { // Hauptbatterie (R23): großer Blitz + Rauch je Rohr, Rückstoß
        const D = scene.userData?.turmSicht ? TURMSICHT : null; // R49g
        neuesGluehen(p.x + s.richtung.x * 3, p.y + s.richtung.y * 3, p.z + s.richtung.z * 3, SCHWER.blitzM * (D ? D.groesse : 1), SCHWER.blitzS, 1.4 * (D ? D.kraft : 1), 0, 0, vx, vy, vz);
        muendungsFeuer(FLAMME.schwer, p, s.richtung, vx, vy, vz, D); // R49d
        neueWolke(p.x + s.richtung.x * 4, p.y + s.richtung.y * 4, p.z + s.richtung.z * 4, 1.5, SCHWER.rauchM, SCHWER.rauchS,
          s.richtung.x * 12 + vx, s.richtung.y * 12 + vy, s.richtung.z * 12 + vz, D ? 0 : 0.3, SCHWER.rauchDeckkraft * (D ? D.rauch : 1));
        if (k < NT) rueck[k * 2 + s.rohr] = 0;
        continue;
      }
      neuesGluehen(p.x + s.richtung.x * 1.2, p.y + s.richtung.y * 1.2, p.z + s.richtung.z * 1.2, BLITZ_M, BLITZ_S, 1, 0, 0, vx, vy, vz);
      muendungsFeuer(FLAMME.flak, p, s.richtung, vx, vy, vz); // R49d: kurze Flammenzunge auch an der Flak
      // Mündungsrauch: kleiner Puff, treibt etwas mit dem Rohr — WARUM: ohne Leuchtspur soll man trotzdem sehen, dass
      // geschossen wird. WARUM nur jeder 3. Schuss: bei 10 Schuss/s standen sonst ~6 Puffs je Turm übereinander (Wurst).
      if (k < NT && ++mRauchZaehler[k] >= MRAUCH_JEDER) {
        mRauchZaehler[k] = 0;
        neueWolke(p.x + s.richtung.x * 2, p.y + s.richtung.y * 2, p.z + s.richtung.z * 2, 0.8, MRAUCH_M, MRAUCH_S,
          s.richtung.x * 6 + vx, s.richtung.y * 6 + vy, s.richtung.z * 6 + vz, 0, MRAUCH_DECKKRAFT); // ohne Innenglut: grauer Hauch
      }
      if (k < NT) rueck[k * 2 + s.rohr] = 0;
    }
    // Panzergranaten-Einschläge (R23, Ereignis einschlaege): Funkenkern (ohne Kern-Budget) + Funken zurück + Rauchpuff
    if (e.einschlaege) for (const ei of e.einschlaege) {
      const q = ei.pos, r = ei.richtung;
      if (ei.sorte === 6) { // R37 Vollgeschoss: ausgedünnt, klein, ohne Rauch
        neuesGluehen(q.x, q.y, q.z, WUCHT.kern, WUCHT.kernS, WUCHT.kraft, 2); // R44: jeder Treffer blitzt
        if (++wuchtZaehler < WUCHT.jeder) continue;
        wuchtZaehler = 0;
        for (let f = 0; f < WUCHT.funken; f++) {
          const V = WUCHT.funkenV;
          neuesGluehen(q.x, q.y, q.z, WUCHT.funkenM, WUCHT.funkenS * (0.6 + 0.6 * rnd()), 1, 0, 0,
            (-r.x + rnd() - 0.5) * V, (-r.y + rnd() - 0.5) * V, (-r.z + rnd() - 0.5) * V);
        }
        continue;
      }
      neuesGluehen(q.x, q.y, q.z, EINSCHLAG.kern, EINSCHLAG.kernS, EINSCHLAG.kraft, 2);
      for (let f = 0; f < EINSCHLAG.funken; f++) {
        const V = EINSCHLAG.funkenV;
        neuesGluehen(q.x, q.y, q.z, EINSCHLAG.funkenM, EINSCHLAG.funkenS * (0.6 + 0.6 * rnd()), 1, 0, 0,
          (-r.x + rnd() - 0.5) * V, (-r.y + rnd() - 0.5) * V, (-r.z + rnd() - 0.5) * V);
      }
      neuesGluehen(q.x, q.y, q.z, EINSCHLAG.nach, EINSCHLAG.nachS, 1.2, 2, 0.1); // R44: Nachglühen
      neueWolke(q.x, q.y, q.z, 4, EINSCHLAG.wolkeR, EINSCHLAG.wolkeS, -r.x * 8, -r.y * 8, -r.z * 8, 1, 0.45); // R44: Feuerball statt Wölkchen
    }
    // R40 Zerleger: Zerlegung der Granate (Ereignis zerlegungen; fehlt im alten Stand → nichts)
    if (e.zerlegungen && e.zerlegungen.length) { teileBis = uhr + TEILE_NACHLAUF; for (const z of e.zerlegungen) zerlegung(z); }
    if (!e.detonationen.length) return;
    const leben = rw('lebenFaktor') * BALLEN.leben, dauer = rw('explosionDauer'), deck = rw('rauchDeckkraft'), gr = rw('rauchGroesse') * BALLEN.groesse, hell = rw('explosionHell') * BALLEN.kernKraft;
    const kernGr = (0.8 + 0.2 * hell) * BALLEN.kernAnteil; // Glut wächst etwas mit (R13); R40: Kern-Fleck kleiner, der Ballen glüht selbst
    const jung = rw('ballenDeckkraft'), kuehl = rw('glutDauer'), fn = rw('funken');
    for (const d of e.detonationen) {
      // R41 Schrot: eigener Zweig, NICHT in den Detonations-Ring der Füll-Flak (sonst lägen deren Paare dauernd am Schiff)
      if (d.sorte === SORTE_SCHROT) { schrotDetonation(d.pos, dauer, deck, jung, kuehl, fn); continue; }
      if (d.sorte === SORTE_BLASE) { blasenFlug(d, dauer, deck, jung, kuehl, fn); continue; } // R42, R45: erst Flug, dann Explosion
      // R23: gewicht (fehlt = 1 → wie bisher) skaliert Kern und Hauptwolke; kleine Detonationen (Gatling) bekommen
      // anteilig Zusatz-Explosionen. WARUM: ~3× mehr Detonationen dürfen Rauch-/Glut-Vorrat und Kern-Budget nicht sprengen.
      const gw = d.gewicht ?? 1, gk = gw === 1 ? 1 : gw < 1 ? 0.7 : 1.5, gwW = gw === 1 ? 1 : gw < 1 ? 0.75 : 1.6;
      if (d.sorte === 8) {
        // R40 Zerleger-Teil: eigener Kern + IMMER eine eigene Wolke, KEINE Zusatz-Explosionen (≤ 1 + 6 Wolken je Granate;
        // die 6 Teile sind die Fülle), Funken in Flugrichtung (vel, falls vorhanden). Eigener Zufall rndZ.
        // R46: versetzt, verzögert, skaliert (ZERLEGER_STREU); der Füll-Ring unten bekommt weiter den Sim-Punkt.
        teilDetonation(d, kernGr, dauer, hell, leben, deck, gr, jung, kuehl, fn);
      } else {
        neuesGluehen(d.pos.x, d.pos.y, d.pos.z, (d.art === 'nah' ? 13 : 11) * kernGr * gk * skala, KERN_DAUER * dauer * BALLEN.kernDauer, gw < 1 ? hell * 0.75 : hell, 1);
        // Sichtgröße ≈ Splitter-Wirkradius (Runde 7) beim Standard-Regler
        // R23: Gatling-Detonation nur jede 2. mit Hauptwolke (Zähler) — WARUM: ohne das +70 % Wolken gegen R22 (Messung)
        if (gw >= 1 || (wolkeKonto += 0.5) >= 1) { if (gw < 1) wolkeKonto -= 1;
          neueWolke(d.pos.x, d.pos.y, d.pos.z, 6, WOLKE_R * gr * gwW, HAUPT_LEBEN * leben, 0, 0, 0, 1, deck, 0, true, jung, kuehl, skala); }
        funkenBuendel(d.pos.x, d.pos.y, d.pos.z, FUNKEN.je * (gw < 1 ? 0.5 : gw > 1 ? 2 : 1) * fn, 0, 0, 0, 0, 0, 0, 0, 0, false, skala);
        let anzahl = -1; // −1 = Regler (bisheriger Weg)
        if (gw < 1) { zusatzKonto += Math.round(rw('zusatzAnzahl')) * gw; anzahl = Math.floor(zusatzKonto); zusatzKonto -= anzahl; }
        zusatzExplosionen(d.pos, d.streu || 0, leben, dauer, deck, gr * (gw > 1 ? 1.3 : 1), hell, kernGr, anzahl, jung, kuehl, fn);
      }
      // Detonations-Ring für die Füll-Flak (Quelle A)
      const j = detRing.zeiger; detRing.zeiger = (j + 1) % FUELL_RING;
      detRing.pos[j * 3] = d.pos.x; detRing.pos[j * 3 + 1] = d.pos.y; detRing.pos[j * 3 + 2] = d.pos.z; detRing.zeit[j] = uhr;
    }
  }

  // R46 Nachflug-Ring (ZERLEGER_STREU): Teil-Spur vom Sim-Zündpunkt e zum versetzten Ballen p, Zeit t0 → t1 (uhr)
  const NFM = ZERLEGER_STREU.nachflugMax;
  const NF = { an: new Uint8Array(NFM), e: new Float64Array(NFM * 3), p: new Float64Array(NFM * 3), t0: new Float64Array(NFM), t1: new Float64Array(NFM), zeiger: 0, aktiv: 0 };
  /** R46 Zerleger-Teil (Sorte 8): Kern + Ballen + Funken an einem versetzten Punkt, verzögert und in der Größe gestreut
   *  (ZERLEGER_STREU, Zufall rndZ — nur Grafik). Ereignis d ist ein Sim-Vorratsobjekt: Werte kopieren, nie merken. */
  function teilDetonation(d, kernGr, dauer, hell, leben, deck, gr, jung, kuehl, fn) {
    const ZS = ZERLEGER_STREU, v = d.vel, vl = v ? Math.hypot(v.x, v.y, v.z) : 0;
    // immer genau 5 Zufallszahlen je Teil (Folge unabhängig davon, ob vel fehlt)
    const warte = ZS.verz * rndZ(), g = ZS.groesse[0] + rndZ() * (ZS.groesse[1] - ZS.groesse[0]);
    const qr = ZS.quer * Math.sqrt(rndZ()), qw = ZWEI_PI * rndZ(), lj = (2 * rndZ() - 1) * ZS.laengs;
    const qc = qr * Math.cos(qw), qs = qr * Math.sin(qw);
    let ox, oy, oz, fx = 0, fy = 0, fz = 0, laengs = 0;
    if (vl > 1e-6) {
      fx = v.x / vl; fy = v.y / vl; fz = v.z / vl;
      // Querbasis u ⊥ f (f × Y, bei steiler Flugrichtung f × X), w = f × u
      let ux, uy, uz;
      if (Math.abs(fy) < 0.9) { ux = -fz; uy = 0; uz = fx; } else { ux = 0; uy = fz; uz = -fy; }
      const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
      const wx = fy * uz - fz * uy, wy = fz * ux - fx * uz, wz = fx * uy - fy * ux;
      laengs = Math.min(vl * warte, ZS.nachMax) + lj;
      ox = fx * laengs + ux * qc + wx * qs; oy = fy * laengs + uy * qc + wy * qs; oz = fz * laengs + uz * qc + wz * qs;
    } else { ox = qc; oy = qs; oz = lj; } // ohne vel (Prüfstand/alter Stand): Scheibe quer zu z, kein Nachflug
    const x = d.pos.x + ox, y = d.pos.y + oy, z = d.pos.z + oz, gs = g * skala;
    neuesGluehen(x, y, z, (d.art === 'nah' ? 13 : 11) * kernGr * 0.85 * gs, KERN_DAUER * dauer * BALLEN.kernDauer, hell * 0.85, 1, warte);
    setzeWolke(freierPlatz(W, MAX_RAUCH), rndZ, x, y, z, 5, WOLKE_R * gr * 0.9, HAUPT_LEBEN * leben, 0, 0, 0, 1, deck, warte, true, jung, kuehl, gs);
    if (vl > 1e-6) funkenBuendel(x, y, z, FUNKEN.je * 0.8 * fn, fx, fy, fz, 0.9, warte, 0, 0, 0, false, skala);
    else funkenBuendel(x, y, z, FUNKEN.je * 0.8 * fn, 0, 0, 0, 0, warte, 0, 0, 0, false, skala);
    zaehler.teilVersatz = Math.hypot(ox, oy, oz); zaehler.teilVerz = warte; zaehler.teilGroesse = g; // letzte Werte (Prüfung)
    // Nachflug nur bei ≥ 1 Bild Verzögerung und höchstens 45° Knick (längs ≥ quer)
    if (vl > 1e-6 && warte >= SIM_DT && laengs >= qr) {
      for (let n = 0; n < NFM; n++) {
        const i = (NF.zeiger + n) % NFM;
        if (NF.an[i]) continue;
        const j = i * 3;
        NF.an[i] = 1; NF.aktiv++; NF.zeiger = (i + 1) % NFM;
        NF.e[j] = d.pos.x; NF.e[j + 1] = d.pos.y; NF.e[j + 2] = d.pos.z; NF.p[j] = x; NF.p[j + 1] = y; NF.p[j + 2] = z;
        NF.t0[i] = uhr; NF.t1[i] = uhr + warte;
        return;
      }
      zaehler.nachflugVoll++;
    }
  }

  /** R41 Schrot-Detonation (Sorte 9): kleiner Kern (art 1, zählt ins Kern-Budget), eine kleine Glutwolke im R40-Look
   *  (solange das Wolken-Konto reicht), Funken; KEINE Zusatz-Explosionen. Eigener Zufall rndQ. Regler wirken relativ zu
   *  ihrem Standard (beim Standard gelten genau die SCHROT-Werte). */
  function schrotDetonation(p, dauer, deck, jung, kuehl, fn) {
    zaehler.schrotDetonationen++;
    const hellR = rw('explosionHell') / GRAFIK_REGLER.explosionHell.standard;
    neuesGluehen(p.x, p.y, p.z, SCHROT.kernM * (0.8 + 0.2 * hellR) * skala, SCHROT.kernS * dauer / GRAFIK_REGLER.explosionDauer.standard, SCHROT.kernKraft * hellR, 1);
    if (schrotKonto >= 1) {
      schrotKonto -= 1;
      setzeWolke(freierPlatz(W, MAX_RAUCH), rndQ, p.x, p.y, p.z, 2, SCHROT.wolkeR * rw('rauchGroesse') / GRAFIK_REGLER.rauchGroesse.standard,
        SCHROT.wolkeLeben * rw('lebenFaktor') / GRAFIK_REGLER.lebenFaktor.standard, 0, 0, 0, 1, deck, 0, true, jung, kuehl * SCHROT.kuehl, skala);
    } else zaehler.schrotOhneWolke++;
    funkenBuendel(p.x, p.y, p.z, SCHROT.funken * fn, 0, 0, 0, 0, 0, 0, 0, 0, false, skala);
  }

  // R45 (Nutzer: „Geschosse fliegen aus dem Schiff zu den Explosionen, damit jede Explosion einen Ursprung hat“ — reine
  // Optik): jede Blasen-Detonation wartet in einem festen Ring, bis ihr Leuchtgeschoss vom Rumpf (d.quelle, Sim) dort
  // ankommt (Tempo FLUG.v, ≤ ~0,45 s bei 400 m). Schaden/Treffer rechnet die Sim unverändert sofort. Ring voll oder
  // keine Quelle → Explosion sofort (wie R42). Start und Ziel treiben mit dem Schiff (d.vel).
  // R45b (Nutzer: „Menge drastisch verringern … nur 30 % … viel langsamer, 600“): nur jede ~3. Explosion bekommt ein
  // Geschoss (Zähler, kein Zufall), die übrigen explodieren sofort wie R42; Tempo 900 → 600 m/s (≤ ~0,7 s bei 400 m).
  // R45c (Nutzer: „noch weniger, 15 % … kleiner und kürzer als die regulären, aber gleiche Kugel vorne“): Anteil 0,15,
  // Schweif 14 → 5 m, hell 5 → 2,5 (Gatling-Spur 12,5 m).
  // R45e (Nutzer: „Kugel-Effekte für Gatlings und optische Geschosse wieder weg — zu viel im Bild“): Kopfkugeln entfernt.
  const FLUG = { v: 600, anteil: 0.15, max: 512, schweif: 5, hell: 2.5 };
  let flugKonto = 0;
  const FR = { an: new Uint8Array(FLUG.max), q: new Float64Array(FLUG.max * 3), p: new Float64Array(FLUG.max * 3), v: new Float64Array(FLUG.max * 3),
    t0: new Float64Array(FLUG.max), t1: new Float64Array(FLUG.max), zeiger: 0, aktiv: 0 };
  const flugPos = { x: 0, y: 0, z: 0 }, flugVel = { x: 0, y: 0, z: 0 };
  function blasenFlug(d, dauer, deck, jung, kuehl, fn) {
    const q = d.quelle, dist = q ? Math.hypot(d.pos.x - q.x, d.pos.y - q.y, d.pos.z - q.z) : 0;
    let i = -1;
    flugKonto += FLUG.anteil;
    const mitFlug = flugKonto >= 1; if (mitFlug) flugKonto -= 1;
    if (dist > 1 && mitFlug) for (let n = 0; n < FLUG.max; n++) { const k = (FR.zeiger + n) % FLUG.max; if (!FR.an[k]) { i = k; FR.zeiger = (k + 1) % FLUG.max; break; } }
    if (i < 0) { blasenDetonation(d.pos, d.vel, dauer, deck, jung, kuehl, fn); return; }
    const j = i * 3;
    FR.an[i] = 1; FR.aktiv++;
    FR.q[j] = q.x; FR.q[j + 1] = q.y; FR.q[j + 2] = q.z; FR.p[j] = d.pos.x; FR.p[j + 1] = d.pos.y; FR.p[j + 2] = d.pos.z;
    FR.v[j] = d.vel.x; FR.v[j + 1] = d.vel.y; FR.v[j + 2] = d.vel.z; FR.t0[i] = uhr; FR.t1[i] = uhr + dist / FLUG.v;
  }
  /** R45: Flüge je Bild — fliegende als kurze Leuchtspur in den Schrot-Spurpuffer, angekommene explodieren. */
  function blasenFluegeSchritt() {
    if (!FR.aktiv) return;
    let dauer = -1, deck = 0, jung = 0, kuehl = 0, fn = 0;
    const KK = schrotSpur.puffer.aKopf.array, SS = schrotSpur.puffer.aSchweif.array, HH = schrotSpur.puffer.aHell.array;
    for (let i = 0; i < FLUG.max; i++) {
      if (!FR.an[i]) continue;
      const j = i * 3, el = uhr - FR.t0[i], vx = FR.v[j], vy = FR.v[j + 1], vz = FR.v[j + 2];
      if (uhr >= FR.t1[i]) {
        if (dauer < 0) { dauer = rw('explosionDauer'); deck = rw('rauchDeckkraft'); jung = rw('ballenDeckkraft'); kuehl = rw('glutDauer'); fn = rw('funken'); }
        flugPos.x = FR.p[j] + vx * el; flugPos.y = FR.p[j + 1] + vy * el; flugPos.z = FR.p[j + 2] + vz * el;
        flugVel.x = vx; flugVel.y = vy; flugVel.z = vz;
        FR.an[i] = 0; FR.aktiv--;
        blasenDetonation(flugPos, flugVel, dauer, deck, jung, kuehl, fn);
        continue;
      }
      if (cQ >= SCHROT.spurMax) continue;
      const f = el / Math.max(1e-6, FR.t1[i] - FR.t0[i]);
      const ax = FR.q[j] + vx * el, ay = FR.q[j + 1] + vy * el, az = FR.q[j + 2] + vz * el;
      const bx = FR.p[j] + vx * el, by = FR.p[j + 1] + vy * el, bz = FR.p[j + 2] + vz * el;
      const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(f, FLUG.schweif / L);
      const x = ax + dx * f, y = ay + dy * f, z = az + dz * f, n = cQ;
      KK[n * 3] = x; KK[n * 3 + 1] = y; KK[n * 3 + 2] = z;
      SS[n * 3] = x - dx * k; SS[n * 3 + 1] = y - dy * k; SS[n * 3 + 2] = z - dz * k;
      HH[n] = FLUG.hell; cQ++;
    }
  }

  /** R42 Blasen-Detonation: Kern + (über das eigene Konto) eine Glutwolke + Funken, alles treibt mit dem Schiff (v). */
  function blasenDetonation(p, v, dauer, deck, jung, kuehl, fn) {
    zaehler.blaseDetonationen++;
    const hellR = rw('explosionHell') / GRAFIK_REGLER.explosionHell.standard;
    const vx = v ? v.x : 0, vy = v ? v.y : 0, vz = v ? v.z : 0;
    neuesGluehen(p.x, p.y, p.z, BLASE.kernM * (0.8 + 0.2 * hellR) * skala, BLASE.kernS * dauer / GRAFIK_REGLER.explosionDauer.standard, BLASE.kernKraft * hellR, 1, 0, vx, vy, vz);
    if (blaseKonto >= 1) {
      blaseKonto -= 1;
      setzeWolke(freierPlatz(W, MAX_RAUCH), rndB, p.x, p.y, p.z, 2, BLASE.wolkeR * rw('rauchGroesse') / GRAFIK_REGLER.rauchGroesse.standard,
        BLASE.wolkeLeben * rw('lebenFaktor') / GRAFIK_REGLER.lebenFaktor.standard, vx, vy, vz, 1, deck, 0, true, jung, kuehl * BLASE.kuehl, skala);
    } else zaehler.blaseOhneWolke++;
    funkenBuendel(p.x, p.y, p.z, BLASE.funken * fn, 0, 0, 0, 0, 0, vx, vy, vz, false, skala);
  }

  /** R40 Zerlegung (Ereignis { pos, richtung, vel?, turmIndex }): kleiner Blitz, kleiner Glutpuff, Funkenkegel nach vorn —
   *  der Fächer der 6 Teile (Teil-Spuren) soll sichtbar aus einem Punkt aufgehen. Eigener Zufall rndZ.
   *  R46: Blitz und Puff × ZERLEGER_STREU.puff × Explosionsgröße (Lage bleibt: hier beginnen die sichtbaren Teil-Spuren). */
  function zerlegung(z) {
    const p = z.pos, r = z.richtung, v = z.vel, hell = rw('explosionHell'), gr = rw('rauchGroesse');
    const P = ZERLEGER_STREU.puff, gz = (P[0] + rndZ() * (P[1] - P[0])) * skala;
    zaehler.zerlegungen++;
    neuesGluehen(p.x, p.y, p.z, ZERLEGER.zerlegBlitz * (0.8 + 0.2 * hell) * gz, ZERLEGER.zerlegBlitzS * rw('explosionDauer'), ZERLEGER.zerlegKraft * hell, 1);
    setzeWolke(freierPlatz(W, MAX_RAUCH), rndZ, p.x, p.y, p.z, 2, ZERLEGER.puffR * gr / GRAFIK_REGLER.rauchGroesse.standard,
      ZERLEGER.puffLeben * rw('lebenFaktor') / GRAFIK_REGLER.lebenFaktor.standard, 0, 0, 0, 0.5, rw('rauchDeckkraft'), 0, true,
      rw('ballenDeckkraft') * 0.7, rw('glutDauer') * 0.6, gz);
    // Kegel um die Flugrichtung; Funken fliegen mit einem Teil des Granatentempos mit (wie die Teile)
    let rx = r ? r.x : 0, ry = r ? r.y : 0, rz = r ? r.z : 1;
    const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
    const k = ZERLEGER.funkenV;
    funkenBuendel(p.x, p.y, p.z, ZERLEGER.funken * rw('funken'), rx, ry, rz, ZERLEGER.kegel, 0, v ? v.x * k : 0, v ? v.y * k : 0, v ? v.z * k : 0, false, skala);
  }

  /** R40 Funken: anzahl (Bruchteile über ein Konto, kein Zufall bei der Zahl) an (x, y, z). Richtung gleichverteilt oder im
   *  Kegel (halber Winkel kegel rad) um (rx, ry, rz); Grundtempo (bx, by, bz); nurGlimm = nur langsame Glimmer (Füll-Flak).
   *  Ring mit kurzer Suche (≤ FUNKEN_SUCHE Plätze): Glimmer (bis 1,8 s) und schnelle Funken (≤ 0,9 s) mischen sich, ein reiner
   *  Ring ersetzte bei Feuerstößen lebende Glimmer (Messung R40: 154 im Bollwerk-Gefecht). Ist auch nach der Suche
   *  alles belegt, wird ersetzt und funkenVerdraengt gezählt (soll im Gefecht 0 bleiben).
   *  weg (R46): Eigentempo × weg → Funken-Weg × weg (Explosionsgröße); Grundtempo, Anzahl, Dauer bleiben. 1 = bitgleich. */
  function funkenBuendel(x, y, z, anzahl, rx = 0, ry = 0, rz = 0, kegel = 0, verz = 0, bx = 0, by = 0, bz = 0, nurGlimm = false, weg = 1) {
    funkenKonto += zaehler.funken > FUNKEN_DROSSEL * MAX_FUNKEN ? anzahl * 0.5 : anzahl;
    const n = Math.floor(funkenKonto); funkenKonto -= n;
    const tk = Math.tan(kegel);
    for (let m = 0; m < n; m++) {
      let i = F.zeiger;
      for (let s = 0; s < FUNKEN_SUCHE && F.alter[i] < F.dauer[i]; s++) i = (i + 1) % MAX_FUNKEN;
      F.zeiger = (i + 1) % MAX_FUNKEN;
      if (F.alter[i] < F.dauer[i]) zaehler.funkenVerdraengt++;
      const glimm = nurGlimm || rndS() < FUNKEN.glimmAnteil;
      const cz = 2 * rndS() - 1, phi = ZWEI_PI * rndS(), sz = Math.sqrt(1 - cz * cz);
      let dx = sz * Math.cos(phi), dy = sz * Math.sin(phi), dz = cz;
      if (kegel > 0) { // in den Kegel ziehen: Achse + Kugelrichtung × tan(kegel) · √zufall, dann normieren
        const t = tk * Math.sqrt(rndS());
        dx = rx + dx * t; dy = ry + dy * t; dz = rz + dz * t;
        const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      }
      const V = glimm ? FUNKEN.glimmV : FUNKEN.v, v = (V[0] + rndS() * (V[1] - V[0])) * weg;
      const L = glimm ? FUNKEN.glimmLeben : FUNKEN.leben;
      const j = i * 3;
      F.pos[j] = x; F.pos[j + 1] = y; F.pos[j + 2] = z;
      F.vel[j] = bx + dx * v; F.vel[j + 1] = by + dy * v; F.vel[j + 2] = bz + dz * v;
      F.alter[i] = -verz; F.dauer[i] = L[0] + rndS() * (L[1] - L[0]);
      F.hell[i] = glimm ? FUNKEN.glimmHell : FUNKEN.hell * (0.6 + 0.4 * rndS());
      F.glimm[i] = glimm ? 1 : 0; F.saat[i] = rndS() * ZWEI_PI;
    }
  }

  /** Kleinere, leicht verzögerte Explosionen um den Zündpunkt (nur Grafik, R9/R10); streu = benutzte Streuung (m).
   *  Anzahl/Weite/Leben/Dauer/Deckkraft/Größe aus den Reglern (R11); Standard = R10 (gleich viele rnd-Aufrufe).
   *  R46: Versatz, Kern, Wolke und Funken-Weg × skala (Explosionsgröße dieses Schritts). */
  function zusatzExplosionen(p, streu, leben, dauer, deck, gr, hell = 1, kernGr = 1, anzahlVorgabe = -1, jung = deck, kuehl = 0.4, fn = 0) {
    const Z = ZUSATZ, weite = rw('zusatzWeite'), anzahl = anzahlVorgabe >= 0 ? anzahlVorgabe : Math.round(rw('zusatzAnzahl'));
    const vMax = Math.min(Z.versatz[2], Math.max(Z.versatz[1], Z.versatz[1] + Z.versatzJeStreu * streu));
    for (let k = 0; k < anzahl; k++) {
      // Richtung gleichverteilt auf der Kugel, Abstand 20 m … vMax
      const cz = 2 * rnd() - 1, phi = ZWEI_PI * rnd(), sz = Math.sqrt(1 - cz * cz);
      const r = (Z.versatz[0] + rnd() * (vMax - Z.versatz[0])) * weite * skala;
      const x = p.x + r * sz * Math.cos(phi), y = p.y + r * sz * Math.sin(phi), z = p.z + r * cz;
      // ab der 5. Explosion eine Runde später (0,04 s je Runde) — WARUM: sonst blitzen je zwei gleichzeitig
      const nv = Z.verzoegerung.length, warte = Z.verzoegerung[k % nv] + 0.04 * Math.floor(k / nv) + rnd() * Z.verzoegerungStreu;
      neuesGluehen(x, y, z, (Z.kern[0] + rnd() * (Z.kern[1] - Z.kern[0])) * kernGr * skala, Z.kernDauer * dauer, Z.kernKraft * hell, 1, warte);
      // R40: Zusatz-Wolken glühen als Ballen mit (BALLEN.zusatzGlut statt Z.glut) — gleich viele rnd-Aufrufe wie bisher
      neueWolke(x, y, z, 3, WOLKE_R * gr * (Z.wolke[0] + rnd() * (Z.wolke[1] - Z.wolke[0])), Z.leben * leben, 0, 0, 0, BALLEN.zusatzGlut, deck, warte, false, jung, kuehl, skala);
      if (fn > 0) funkenBuendel(x, y, z, FUNKEN.zusatz * fn, 0, 0, 0, 0, warte, 0, 0, 0, false, skala);
    }
  }

  /** Große Detonation (Drohnen-Abschuss): Kern + Nachblitze + mehrere Rauchballen, die auseinandertreiben. */
  function explosion(pos, groesse = 1) {
    const g = groesse;
    neuesGluehen(pos.x, pos.y, pos.z, 34 * g, 0.55, 1.6, 2);
    for (let k = 0; k < 3; k++) neuesGluehen(pos.x + (rnd() - 0.5) * 14 * g, pos.y + (rnd() - 0.5) * 14 * g, pos.z + (rnd() - 0.5) * 14 * g, 14 * g, 0.4 + rnd() * 0.3, 1, 2);
    for (let k = 0; k < 7; k++) {
      const vx = rnd() - 0.5, vy = rnd() - 0.5, vz = rnd() - 0.5, l = Math.hypot(vx, vy, vz) || 1, v = (10 + rnd() * 12) * g;
      neueWolke(pos.x + vx / l * 5 * g, pos.y + vy / l * 5 * g, pos.z + vz / l * 5 * g, 8 * g, 46 * g, 4 + rnd() * 1.5, vx / l * v, vy / l * v, vz / l * v);
    }
    funkenBuendel(pos.x, pos.y, pos.z, 30 * g * rw('funken')); // R40: ein Abschuss sprüht kräftig
  }

  // ---------- Füll-Flak (R11) ----------
  const detRing = { pos: new Float32Array(FUELL_RING * 3), zeit: new Float32Array(FUELL_RING).fill(-1e9), zeiger: 0 };
  let uhr = 0, fuellRest = 0, schussUhr = -1e9, teileBis = -1e9;
  const qa = new THREE.Vector3(), qb = new THREE.Vector3(), qe = new THREE.Vector3(), qr = new THREE.Vector3(), qo = new THREE.Vector3();
  const rahmenQ = new THREE.Quaternion();
  const OBEN = new THREE.Vector3(0, 1, 0), fuellPunkt = new THREE.Vector3();
  /** Freier Platz ohne Ersetzen (−1 = voll). */
  function freierPlatzFuell() {
    for (let n = 0; n < MAX_RAUCH; n++) {
      const i = (W.zeiger + n) % MAX_RAUCH;
      if (W.alter[i] >= W.dauer[i]) { W.zeiger = (i + 1) % MAX_RAUCH; return i; }
    }
    return -1;
  }
  /** Quelle A: Punkt zwischen zwei jungen Detonationen (≤ FUELL_PAAR m). false = kein Paar gefunden. */
  function punktZwischen(aus) {
    for (let versuch = 0; versuch < 4; versuch++) {
      const i = (rndF() * FUELL_RING) | 0, j = (rndF() * FUELL_RING) | 0;
      if (i === j || uhr - detRing.zeit[i] > FUELL_FENSTER || uhr - detRing.zeit[j] > FUELL_FENSTER) continue;
      qa.fromArray(detRing.pos, i * 3); qb.fromArray(detRing.pos, j * 3);
      const d = qa.distanceTo(qb);
      if (d < 1 || d > FUELL_PAAR) continue;
      aus.lerpVectors(qa, qb, 0.25 + 0.5 * rndF());
      const cz = 2 * rndF() - 1, phi = ZWEI_PI * rndF(), sz = Math.sqrt(1 - cz * cz), r = 0.15 * d * Math.cbrt(rndF());
      aus.x += r * sz * Math.cos(phi); aus.y += r * sz * Math.sin(phi); aus.z += r * cz;
      return true;
    }
    return false;
  }
  /** Quelle B: gleichverteilt im Kasten einer Lage eines Sättigungsraums (lage.schirme, nur lesen). */
  function punktImRaum(lage, aus) {
    const S = lage.schirme, s = S[(rndF() * S.length) | 0];
    if (!s || !s.mitte) return false;
    const L = s.lagen && s.lagen.length ? s.lagen[(rndF() * s.lagen.length) | 0] : s.mitte;
    qe.set(s.laengs?.x ?? 0, s.laengs?.y ?? 0, s.laengs?.z ?? 1);
    if (qe.lengthSq() < 1e-9) qe.set(0, 0, 1);
    qe.normalize();
    qr.crossVectors(qe, OBEN); if (qr.lengthSq() < 1e-6) qr.set(1, 0, 0); qr.normalize();
    qo.crossVectors(qr, qe);
    const b = s.breite ?? 150, h = s.hoehe ?? 80, t = Math.max(s.tiefeHalb ?? 0, (s.lagenAbstand ?? 100) / 2);
    const u = 2 * rndF() - 1, v = 2 * rndF() - 1, w = 2 * rndF() - 1;
    aus.set(L.x, L.y, L.z).addScaledVector(qr, u * b).addScaledVector(qo, v * h).addScaledVector(qe, w * t);
    return true;
  }
  function fuellFlak(dt, lage, flak) {
    const rate = FUELL_RATE * rw('fuellen');
    // R14: ohne Schuss in den letzten FUELL_NACHLAUF s keine Füllwolken (Feuer halt = kein erfundener Rauch)
    if (rate <= 0 || !(dt > 0) || uhr - schussUhr > FUELL_NACHLAUF) { fuellRest = 0; return; }
    const R = flak && flak.rahmen && flak.rahmen.aktiv ? flak.rahmen : null; // lage.schirme sind dann Schiffs-Lokal
    if (R) rahmenQ.set(R.rot.x, R.rot.y, R.rot.z, R.rot.w);
    fuellRest = Math.min(fuellRest + rate * dt, 10); // WARUM Deckel: ein Ruckler (dt groß) soll keinen Schwall erzeugen
    const leben = rw('lebenFaktor'), deck = rw('rauchDeckkraft'), gr = rw('rauchGroesse');
    const mitRaum = !!(lage && lage.schirme && lage.schirme.length);
    while (fuellRest >= 1) {
      fuellRest -= 1;
      // halb A, halb B (mit Räumen); ohne Räume (Nahbereich/keine lage) nur A
      const ausRaum = mitRaum && rndF() < 0.5;
      const ok = ausRaum ? punktImRaum(lage, fuellPunkt) : punktZwischen(fuellPunkt);
      if (!ok) continue;
      if (ausRaum && R) fuellPunkt.applyQuaternion(rahmenQ).add(R.pos); // Schiffs-Lokal → Welt (Quelle A ist schon Welt)
      const i = zaehler.belegt < MAX_RAUCH - FUELL_RESERVE ? freierPlatzFuell() : -1;
      if (i < 0) { zaehler.fuellVerworfen++; continue; }
      zaehler.belegt++; zaehler.fuellGesetzt++;
      setzeWolke(i, rndF, fuellPunkt.x, fuellPunkt.y, fuellPunkt.z, 4, WOLKE_R * gr * (0.5 + 0.4 * rndF()),
        ZUSATZ.leben * leben * (0.8 + 0.4 * rndF()), 0, 0, 0, FUELL_GLUT, deck, 0, false, deck, 0.4, skala); // R46: Füllwolken wachsen mit (sollen wie Flak aussehen)
      // R40: ein paar Glimmer je Füll-Wolke — WARUM: der Funkenstaub soll den Raum ZWISCHEN den Explosionen füllen
      funkenBuendel(fuellPunkt.x, fuellPunkt.y, fuellPunkt.z, FUNKEN.fuell * rw('funken'), 0, 0, 0, 0, 0, 0, 0, 0, true, skala);
    }
  }

  // ---------- R41: schwere Granaten (Spur + Rauchschweif) und Schrot-Kugeln ----------
  let cS = 0, cQ = 0, cL = 0; // geschriebene schwere Spuren / Schrot-Spuren / lebende Kopf-Segmente in diesem Bild
  /** Schwere Granate (Sorte 4/5/7) im Pool-Platz i: Spur in 'flak-spur-schwer' + Rauchschweif. Immer sichtbar; Granaten
   *  ohne Leuchtspur-Befehl (4/7) erst ab SPUR_EIN_AB m eingeblendet (Entscheidung R14/5: schiefer Abgang neben dem Rohr),
   *  ihr Schweif beginnt dort ebenfalls. Panzergranate (5) gerade ab der Mündung. */
  function schwereSpur(gs, i, so, alpha, sx, sy, sz) {
    const j = i * 3, panzer = so === 5, echt = gs.leucht[i] === 1;
    const vx = gs.vel[j] - sx, vy = gs.vel[j + 1] - sy, vz = gs.vel[j + 2] - sz, v = Math.hypot(vx, vy, vz) || 1;
    const strecke = (gs.alter[i] + alpha) * v * SIM_DT;
    let hell = panzer ? PANZER_SPUR.hell : 4;
    if (!panzer && !echt) {
      if (strecke <= SPUR_EIN_AB) { BS.an[i] = 0; return; }
      hell = 4 * Math.min(1, (strecke - SPUR_EIN_AB) / SPUR_EIN_WEG);
    }
    const x = gs.vorPos[j] + (gs.pos[j] - gs.vorPos[j]) * alpha, y = gs.vorPos[j + 1] + (gs.pos[j + 1] - gs.vorPos[j + 1]) * alpha,
      z = gs.vorPos[j + 2] + (gs.pos[j + 2] - gs.vorPos[j + 2]) * alpha;
    const l = Math.min(panzer ? SCHWER_SPUR.panzerLaenge : SCHWER_SPUR.laenge, strecke) / v;
    const K = schwerSpur.puffer.aKopf.array, S = schwerSpur.puffer.aSchweif.array, n = cS;
    K[n * 3] = x; K[n * 3 + 1] = y; K[n * 3 + 2] = z;
    S[n * 3] = x - vx * l; S[n * 3 + 1] = y - vy * l; S[n * 3 + 2] = z - vz * l;
    schwerSpur.puffer.aHell.array[n] = hell; cS++;
    if (cG < GRANATE.max) { // R43: Körper
      gV.set(vx / v, vy / v, vz / v); gQ.setFromUnitVectors(gZ, gV); gV.set(x, y, z);
      gM.compose(gV, gQ, gS); granaten.setMatrixAt(cG++, gM);
    }
    // Rauchschweif (WELT): neuer Schweif, wenn der Platz vorher leer war oder neu belegt ist (Alter kleiner als zuletzt)
    const L = BS.letzt;
    if (!BS.an[i] || gs.alter[i] < BS.alter[i]) { L[j] = x; L[j + 1] = y; L[j + 2] = z; BS.an[i] = 1; }
    BS.alter[i] = gs.alter[i];
    const lx = L[j], ly = L[j + 1], lz = L[j + 2], dx = x - lx, dy = y - ly, dz = z - lz, weg = Math.hypot(dx, dy, dz);
    if (weg >= BAND.abstand) {
      // Deckel 16 je Bild: ein Bildsprung (Pause, Tab im Hintergrund) erzeugt keine Segment-Lawine
      const k = Math.min(16, Math.floor(weg / BAND.abstand));
      let ax = lx, ay = ly, az = lz;
      for (let m = 1; m <= k; m++) {
        const t = m * BAND.abstand / weg, bx = lx + dx * t, by = ly + dy * t, bz = lz + dz * t;
        neuesSegment(ax, ay, az, bx, by, bz); ax = bx; ay = by; az = bz;
      }
      if (k === 16) { ax = x; ay = y; az = z; }
      L[j] = ax; L[j + 1] = ay; L[j + 2] = az;
    }
    if (cL < SCHWER_SPUR.max) { const q = cL * 6; lebend[q] = L[j]; lebend[q + 1] = L[j + 1]; lebend[q + 2] = L[j + 2]; lebend[q + 3] = x; lebend[q + 4] = y; lebend[q + 5] = z; cL++; }
  }
  function neuesSegment(ax, ay, az, bx, by, bz) {
    const k = BR.zeiger; BR.zeiger = (k + 1) % BAND.max;
    if (BR.alter[k] < BAND.leben) zaehler.bandUeberschrieben++;
    const k3 = k * 3;
    BR.a[k3] = ax; BR.a[k3 + 1] = ay; BR.a[k3 + 2] = az; BR.b[k3] = bx; BR.b[k3 + 1] = by; BR.b[k3 + 2] = bz; BR.alter[k] = 0;
  }
  /** Schrot-Kugel (Sorte 9): kurzer heller Leuchtpunkt (5 m), immer sichtbar, kein Rauchschweif. */
  function schrotKugel(gs, i, alpha, sx, sy, sz) {
    const j = i * 3;
    const vx = gs.vel[j] - sx, vy = gs.vel[j + 1] - sy, vz = gs.vel[j + 2] - sz, v = Math.hypot(vx, vy, vz) || 1;
    const l = Math.min(SCHROT.spurLaenge, (gs.alter[i] + alpha) * v * SIM_DT) / v;
    const x = gs.vorPos[j] + (gs.pos[j] - gs.vorPos[j]) * alpha, y = gs.vorPos[j + 1] + (gs.pos[j + 1] - gs.vorPos[j + 1]) * alpha,
      z = gs.vorPos[j + 2] + (gs.pos[j + 2] - gs.vorPos[j + 2]) * alpha;
    const K = schrotSpur.puffer.aKopf.array, S = schrotSpur.puffer.aSchweif.array, n = cQ;
    K[n * 3] = x; K[n * 3 + 1] = y; K[n * 3 + 2] = z;
    S[n * 3] = x - vx * l; S[n * 3 + 1] = y - vy * l; S[n * 3 + 2] = z - vz * l;
    schrotSpur.puffer.aHell.array[n] = SCHROT.hell; cQ++;
  }

  // ---------- pro Bild ----------
  const kamPos = new THREE.Vector3(), kamDir = new THREE.Vector3();
  const tiefe = new Float32Array(MAX_RAUCH), reihe = [];
  let kernKraftVorher = 0; // Summe Kraft der Granaten-Kerne im letzten Bild (KERN_BUDGET)
  const hintenZuerst = (p, q) => tiefe[q] - tiefe[p]; // einmal angelegt (keine Closure pro Bild)

  function aktualisiere(flak, alpha, dt, zeit, lage) {
    uhr += dt;
    liesGroesse(); // R46 (Füll-Flak, Blasen-Flüge entstehen hier)
    if (dt > 0) schrotKonto = Math.min(SCHROT.wolkenDeckel, schrotKonto + SCHROT.wolkenRate * dt); // R41 Wolken-Konto Schrot
    if (dt > 0) blaseKonto = Math.min(BLASE.wolkenDeckel, blaseKonto + BLASE.wolkenRate * dt); // R42 Wolken-Konto Blase
    fuellFlak(dt, lage, flak);
    camera.updateMatrixWorld();
    camera.getWorldPosition(kamPos); camera.getWorldDirection(kamDir);
    const hoehe = (globalThis.innerHeight || 1080);
    uPixel.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / hoehe;
    rauchMat.uniforms.uSonne.value.copy(SONNE_RICHTUNG).transformDirection(camera.matrixWorldInverse);
    // R40: Form und Lichthof wirken auf ALLE lebenden Effekte (WARUM erlaubt: sie verschieben nichts, ändern nur das Aussehen)
    rauchMat.uniforms.uKlumpen.value = rw('klumpen');
    gluehMat.uniforms.uHof.value = rw('lichthof');
    // Schiffsmitte für das Rumpf-Licht (Labor: Prüfstand im Ursprung)
    const RA_ = flak.rahmen && flak.rahmen.aktiv ? flak.rahmen.pos : null;
    const mx = RA_ ? RA_.x : 0, my = RA_ ? RA_.y : 0, mz = RA_ ? RA_.z : 0;
    let lx = 0, ly = 0, lz = 0, lsum = 0;

    // Türme: interpolierte Winkel + Rückstoß
    for (let i = 0; i < NT; i++) {
      const t = flak.tuerme[i], m = modelle[i];
      if (!t || !m) continue;
      m.drehkranz.rotation.y = t.vorGier + umbruch(t.gier - t.vorGier) * alpha;
      m.wiege.rotation.x = -(t.vorNick + (t.nick - t.vorNick) * alpha);
      // R23: Gatling-Bündel drehen mit t.spin (Turmmodell liefert buendel, sonst nichts tun) — kein Rückstoß.
      // WARUM das zweite Bündel um 0,5 rad versetzt: beide drehen gleich schnell und sähen sonst starr gespiegelt aus.
      // R41 Schrot: kurzer Rückstoß des Rohrbündels (Modell vom Schiffbauer: rohre[0] oder buendel[0], Ursprung in der
      // Wiege, position.z = Rückstoß). WARUM vor dem Gatling-Zweig: ein buendel-Feld darf hier nicht drehen.
      if (t.typ === 'schrot') {
        const z = (rueck[i * 2] += dt), ziel = (m.rohre && m.rohre[0]) || (m.buendel && m.buendel[0]);
        if (ziel) ziel.position.z = z < 0.03 ? -SCHROT.rueck * z / 0.03 : -SCHROT.rueck * Math.max(0, 1 - (z - 0.03) / (SCHROT.rueckZeit - 0.03)) ** 2;
        continue;
      }
      const B = m.buendel;
      if (B && B.length) {
        drehPhase[i] = (drehPhase[i] + (t.spin ?? 0) * GATLING.drehzahl * dt) % ZWEI_PI;
        for (let r = 0; r < B.length; r++) B[r].rotation.z = drehPhase[i] + r * 0.5;
        continue;
      }
      // R40: Zerleger = Einzelrohr (rohre[1] fehlt → wird unten übersprungen), eigener Rückstoß
      const schwer = t.typ === 'schwer', zl = t.typ === 'zerleger';
      if (schwer) { // R49f: Rohrrücklauf + Wiegen-Kippen
        const R = RUECKLAUF; let kipp = 0;
        for (let r = 0; r < 2; r++) {
          const k = i * 2 + r, z = (rueck[k] += dt);
          if (!m.rohre[r]) continue;
          const w = z < R.stoss ? Math.sin(z / R.stoss * Math.PI / 2) : z < R.stoss + R.halt ? 1 : Math.max(0, 1 - (z - R.stoss - R.halt) / R.vorlauf) ** 2.2;
          m.rohre[r].position.z = -R.weg * w;
          if (z < R.kippZeit) kipp = Math.max(kipp, z < R.kippSpitze ? z / R.kippSpitze : Math.max(0, 1 - (z - R.kippSpitze) / (R.kippZeit - R.kippSpitze)) ** 2);
        }
        m.wiege.rotation.x -= R.kipp * kipp;
        continue;
      }
      const RU = schwer ? SCHWER.rueck : zl ? ZERLEGER.rueck : RUECK, RZ = schwer ? SCHWER.rueckZeit : zl ? ZERLEGER.rueckZeit : RUECK_ZEIT;
      for (let r = 0; r < 2; r++) {
        const k = i * 2 + r, z = (rueck[k] += dt);
        if (!m.rohre[r]) continue;
        m.rohre[r].position.z = z < 0.03 ? -RU * z / 0.03 : -RU * Math.max(0, 1 - (z - 0.03) / (RZ - 0.03)) ** 2;
      }
    }

    // Leuchtspur aus dem Geschoss-Pool (interpoliert)
    const gs = flak.geschosse, K = spur.puffer.aKopf.array, S = spur.puffer.aSchweif.array, H = spur.puffer.aHell.array, AN = spur.puffer.aAnteil.array;
    const bildDt = dt > 0 ? dt : 0; // R39: Kopf-Weg je Bild = v · bildDt (Brücke der Gatling-Spur)
    // Schweif relativ zum Schiff (R14): aus dessen Sicht fliegt die Granate genau in Rohrrichtung (Prüfstand: Tempo 0)
    const fr = flak.rahmen && flak.rahmen.aktiv ? flak.rahmen.vel : null;
    const sx = fr ? fr.x : 0, sy = fr ? fr.y : 0, sz = fr ? fr.z : 0;
    let n = 0;
    // R41: Platz-Gedächtnis des Rauchschweifs einmal anlegen (Größe des Pools; keine neuen Objekte pro Bild)
    if (!BS || BS.n !== gs.max) BS = { n: gs.max, letzt: new Float64Array(gs.max * 3), alter: new Float32Array(gs.max), an: new Uint8Array(gs.max) };
    cS = 0; cQ = 0; cL = 0; cG = 0;
    blasenFluegeSchritt(); // R45
    let schrotVoll = 0;
    // R41: die Schleife läuft über den ganzen Pool (vorher Abbruch bei vollem Hauptvorrat) — WARUM: schwere Granaten und
    // Schrot haben eigene Vorräte und dürfen nicht hinter ~900 Gatling-Spuren verloren gehen. Für die Hauptspur gilt der
    // Deckel weiter (gleiche Spuren wie R40, nur ohne die Sorten 4/5/7/9).
    for (let i = 0; i < gs.max; i++) {
      if (!gs.aktiv[i]) { BS.an[i] = 0; continue; }
      const so = gs.sorte ? gs.sorte[i] : 0;
      if (so === 4 || so === 5 || so === 7) { if (cS < SCHWER_SPUR.max) schwereSpur(gs, i, so, alpha, sx, sy, sz); continue; }
      BS.an[i] = 0;
      if (so === SORTE_SCHROT) { if (cQ < SCHROT.spurMax) schrotKugel(gs, i, alpha, sx, sy, sz); else schrotVoll++; continue; }
      if (n >= MAX_SPUR - TEIL_RESERVE) continue;
      // Spur nur für Leuchtspur-Granaten (Runde 7) — außer regler.spurImmer (R13, Knopf „Leuchtspur dauerhaft“, nur Optik)
      const echt = gs.leucht[i] === 1, panzer = so === 5, gatling = so === 2 || so === 3 || so === 6;
      if (so === 8 || (!echt && !panzer && !regler.spurImmer)) continue; // R40: Teile (8) im 2. Durchlauf
      // R23: Gatling-Granaten ohne Leuchtspur-Befehl nur jede 3. als Dauerspur (Vorrat 640 bei ~1000 Granaten im Flug)
      // Echte Leuchtspur der Gatling (KI im Nahbereich: alle Türme) jede 2. — WARUM: sonst 563 von 640 Spuren belegt
      // (Messung R23 nach KI-Merge); auch echte Gatlings tragen Leuchtspur nur in jeder n-ten Patrone.
      if (gatling && i % (echt ? 2 : GATLING.spurJeder) !== 0) continue;
      const j = i * 3;
      const vx = gs.vel[j] - sx, vy = gs.vel[j + 1] - sy, vz = gs.vel[j + 2] - sz, v = Math.hypot(vx, vy, vz) || 1;
      const strecke = (gs.alter[i] + alpha) * v * SIM_DT;
      let hell = 4;
      if (panzer) hell = PANZER_SPUR.hell; // Panzergranate: heller kurzer Stab ab der Mündung (gerade, keine Streukugel)
      else if (!echt) { // dauerhafte Spur: erst nach SPUR_EIN_AB m einblenden (Entscheidung R14/5)
        if (strecke <= SPUR_EIN_AB) continue;
        hell = 4 * Math.min(1, (strecke - SPUR_EIN_AB) / SPUR_EIN_WEG);
      }
      const x = gs.vorPos[j] + (gs.pos[j] - gs.vorPos[j]) * alpha, y = gs.vorPos[j + 1] + (gs.pos[j + 1] - gs.vorPos[j + 1]) * alpha,
        z = gs.vorPos[j + 2] + (gs.pos[j + 2] - gs.vorPos[j + 2]) * alpha;
      let l, anteil = 1;
      if (gatling) { // R39: heller Teil 12,5 m, schwache Brücke bis zum Kopf des vorigen Bildes (≤ SPUR_LAENGE, ≤ Flugstrecke)
        const kern = Math.min(GATLING_SPUR.laenge, strecke), gesamt = Math.max(kern, Math.min(v * bildDt, SPUR_LAENGE, strecke));
        l = gesamt / v; anteil = gesamt > 0 ? kern / gesamt : 1;
      } else l = Math.min(panzer ? PANZER_SPUR.laenge : SPUR_LAENGE, strecke) / v;
      K[n * 3] = x; K[n * 3 + 1] = y; K[n * 3 + 2] = z;
      S[n * 3] = x - vx * l; S[n * 3 + 1] = y - vy * l; S[n * 3 + 2] = z - vz * l;
      H[n] = hell; AN[n] = anteil; n++;
    }
    // R40 Zerleger-Teile (geschosse.sorte 8): IMMER sichtbar (auch ohne Leuchtspur-Befehl/spurImmer), kurze helle Spur ab
    // dem Zerlegepunkt (alter 0) → der Fächer geht sichtbar auf. Eigene Reserve (TEIL_RESERVE), Schleife nur kurz nach
    // einer Zerlegung.
    let teile = 0;
    if (gs.sorte && uhr < teileBis) for (let i = 0; i < gs.max && n < MAX_SPUR; i++) {
      if (!gs.aktiv[i] || gs.sorte[i] !== 8) continue;
      const j = i * 3;
      const vx = gs.vel[j] - sx, vy = gs.vel[j + 1] - sy, vz = gs.vel[j + 2] - sz, v = Math.hypot(vx, vy, vz) || 1;
      const strecke = (gs.alter[i] + alpha) * v * SIM_DT, l = Math.min(TEIL_SPUR.laenge, strecke) / v;
      const x = gs.vorPos[j] + (gs.pos[j] - gs.vorPos[j]) * alpha, y = gs.vorPos[j + 1] + (gs.pos[j + 1] - gs.vorPos[j + 1]) * alpha,
        z = gs.vorPos[j + 2] + (gs.pos[j + 2] - gs.vorPos[j + 2]) * alpha;
      K[n * 3] = x; K[n * 3 + 1] = y; K[n * 3 + 2] = z;
      S[n * 3] = x - vx * l; S[n * 3 + 1] = y - vy * l; S[n * 3 + 2] = z - vz * l;
      H[n] = TEIL_SPUR.hell; AN[n] = 1; n++; teile++;
    }
    zaehler.teilSpuren = teile;
    // R46 Nachflug: Teil-Spur vom Sim-Zündpunkt zum (verzögerten, versetzten) Ballen; Kopf linear e → p über t0 … t1,
    // Länge wie die Teil-Spur. Ab t1 zeigt der Ballen (gleiche Verzögerung über das negative Alter) — nahtlos.
    let nach = 0;
    if (NF.aktiv) for (let i = 0; i < NFM; i++) {
      if (!NF.an[i]) continue;
      if (uhr >= NF.t1[i]) { NF.an[i] = 0; NF.aktiv--; continue; }
      if (n >= MAX_SPUR) continue;
      const j = i * 3, f = (uhr - NF.t0[i]) / (NF.t1[i] - NF.t0[i]);
      const dx = NF.p[j] - NF.e[j], dy = NF.p[j + 1] - NF.e[j + 1], dz = NF.p[j + 2] - NF.e[j + 2], L = Math.hypot(dx, dy, dz) || 1, k = TEIL_SPUR.laenge / L;
      const x = NF.e[j] + dx * f, y = NF.e[j + 1] + dy * f, z = NF.e[j + 2] + dz * f;
      K[n * 3] = x; K[n * 3 + 1] = y; K[n * 3 + 2] = z;
      S[n * 3] = x - dx * k; S[n * 3 + 1] = y - dy * k; S[n * 3 + 2] = z - dz * k;
      H[n] = TEIL_SPUR.hell; AN[n] = 1; n++; nach++;
    }
    zaehler.teilNachflug = nach;
    spur.g.instanceCount = zaehler.spuren = n;
    spur.puffer.aKopf.needsUpdate = spur.puffer.aSchweif.needsUpdate = spur.puffer.aHell.needsUpdate = spur.puffer.aAnteil.needsUpdate = true;
    // R41: schwere Spuren, Schrot-Kugeln (in der Schleife oben geschrieben)
    schwerSpur.g.instanceCount = zaehler.schwerSpuren = cS;
    granaten.count = zaehler.granaten = cG; if (cG) granaten.instanceMatrix.needsUpdate = true; // R43
    schrotSpur.g.instanceCount = zaehler.schrotSpuren = cQ;
    zaehler.schrotVerworfen += schrotVoll;
    for (const a of schwerListe) a.needsUpdate = cS > 0;
    for (const a of schrotListe) a.needsUpdate = cQ > 0;
    // R41 Rauchschweif: stehende Segmente altern lassen und dicht schreiben, danach die lebenden Kopf-Segmente
    const BA = band.puffer.aA.array, BB = band.puffer.aB.array, BW = band.puffer.aBreite.array, BL = band.puffer.aAlpha.array;
    let nb = 0;
    for (let k = 0; k < BAND.max; k++) {
      const a = BR.alter[k];
      if (a >= BAND.leben) continue;
      BR.alter[k] = a + dt;
      const k3 = k * 3, b3 = nb * 3;
      BA[b3] = BR.a[k3]; BA[b3 + 1] = BR.a[k3 + 1]; BA[b3 + 2] = BR.a[k3 + 2];
      BB[b3] = BR.b[k3]; BB[b3 + 1] = BR.b[k3 + 1]; BB[b3 + 2] = BR.b[k3 + 2];
      BW[nb] = BAND.b0 + (BAND.bMax - BAND.b0) * (1 - Math.exp(-a / 0.4));
      BL[nb] = BAND.deckkraft * (1 - a / BAND.leben) ** 1.5;
      nb++;
    }
    for (let m = 0; m < cL; m++) {
      const q = m * 6, b3 = nb * 3;
      BA[b3] = lebend[q]; BA[b3 + 1] = lebend[q + 1]; BA[b3 + 2] = lebend[q + 2];
      BB[b3] = lebend[q + 3]; BB[b3 + 1] = lebend[q + 4]; BB[b3 + 2] = lebend[q + 5];
      BW[nb] = BAND.b0; BL[nb] = BAND.deckkraft; nb++;
    }
    band.g.instanceCount = zaehler.baender = nb;
    for (const a of bandListe) a.needsUpdate = nb > 0;

    // Glühen altern lassen
    const GP = glueh.puffer.aPos.array, GG = glueh.puffer.aGroesse.array, GF = glueh.puffer.aFarbe.array;
    n = 0;
    const kb = KERN_BUDGET * rw('explosionHell');
    const budget = kernKraftVorher > kb ? kb / kernKraftVorher : 1;
    kernKraftVorher = 0;
    for (let i = 0; i < MAX_GLUEH; i++) {
      const a = (G.alter[i] += dt), u = a / G.dauer[i];
      if (a < 0 || u >= 1) continue; // a < 0: Zusatz-Explosion wartet noch
      const ij = i * 3; // Treiben (R14: Mündungsblitz mit dem Schiff; sonst vel 0)
      G.pos[ij] += G.vel[ij] * dt; G.pos[ij + 1] += G.vel[ij + 1] * dt; G.pos[ij + 2] += G.vel[ij + 2] * dt;
      let k, gr;
      if (G.art[i] === 0) { k = 1 - u; gr = G.groesse[i] * (0.7 + 0.3 * u); }
      else {
        // Kern (Lichtsetzer): erste 50 ms bis 30, dann Abfall über ~0,3 s; Orange übertreiben (AgX entsättigt)
        k = a < 0.05 ? 30 / 18 : Math.max(0, 1 - (a - 0.05) / (G.dauer[i] - 0.05)) ** 2;
        gr = G.groesse[i] * (0.35 + 0.65 * Math.sqrt(Math.min(1, a / 0.12)));
      }
      k *= G.kraft[i];
      GP[n * 3] = G.pos[i * 3]; GP[n * 3 + 1] = G.pos[i * 3 + 1]; GP[n * 3 + 2] = G.pos[i * 3 + 2];
      // Nahe der Kamera: Größe auf Bildschirm-Pixel deckeln, Helligkeit dämpfen (sonst füllt Bloom das halbe Bild)
      const ex = G.pos[i * 3] - kamPos.x, ey = G.pos[i * 3 + 1] - kamPos.y, ez = G.pos[i * 3 + 2] - kamPos.z;
      const d = Math.max(1, Math.hypot(ex, ey, ez));
      // R40 Kern-Budget nach Bildgröße: ein Kern zählt mit (Bildradius / KERN_BUDGET_PX), 0,1 … 1. WARUM: das Budget soll
      // die weiße Fläche naher, überlappender Kerne verhindern — ferne Punkte (wenige px) machen keine Fläche und sollen
      // bei > 100 Treffern im Bild nicht mitgedämpft werden.
      if (G.art[i] === 1) { kernKraftVorher += G.kraft[i] * klemme(gr / (uPixel.value * d) / KERN_BUDGET_PX, 0.1, 1); k *= budget; }
      if (G.art[i] !== 0) { // R40 Rumpf-Licht: Kerne/Abschüsse um die Schiffsmitte
        const qx = G.pos[i * 3] - mx, qy = G.pos[i * 3 + 1] - my, qz = G.pos[i * 3 + 2] - mz, q2 = Math.max(qx * qx + qy * qy + qz * qz, RUMPF.nah * RUMPF.nah);
        const w = 0.3 * Math.min(k, 4) * gr * gr / q2, ql = Math.sqrt(q2);
        lx += w * qx / ql; ly += w * qy / ql; lz += w * qz / ql; lsum += w;
      }
      gr = Math.min(gr, (G.art[i] === 0 ? BLITZ_PX : KERN_PX) * uPixel.value * d);
      const t = Math.min(1, Math.max(0, (d - NAH_MIN) / (NAH_VOLL - NAH_MIN)));
      k *= 0.12 + 0.88 * t * t * (3 - 2 * t);
      GG[n] = gr;
      if (G.art[i] === 0) { GF[n * 3] = 7 * k; GF[n * 3 + 1] = 2.4 * k; GF[n * 3 + 2] = 0.5 * k; } // orangeroter Funke
      else { GF[n * 3] = 18 * k; GF[n * 3 + 1] = 9 * k; GF[n * 3 + 2] = 3.5 * k; }
      n++;
    }
    glueh.g.instanceCount = zaehler.gluehen = n;
    for (const a of gluehListe) a.needsUpdate = true;

    // Rauch altern, treiben, nach Tiefe sortieren (hinten zuerst, vormultipliertes Alpha)
    reihe.length = 0;
    let belegt = 0;
    for (let i = 0; i < MAX_RAUCH; i++) {
      const a = (W.alter[i] += dt);
      if (a < W.dauer[i]) belegt++;
      if (a < 0 || a >= W.dauer[i]) continue; // a < 0: Zusatz-Explosion wartet noch
      const j = i * 3, bremse = Math.exp(-dt * 0.8);
      W.pos[j] += W.vel[j] * dt; W.pos[j + 1] += W.vel[j + 1] * dt; W.pos[j + 2] += W.vel[j + 2] * dt;
      W.vel[j] *= bremse; W.vel[j + 1] *= bremse; W.vel[j + 2] *= bremse;
      tiefe[i] = (W.pos[j] - kamPos.x) * kamDir.x + (W.pos[j + 1] - kamPos.y) * kamDir.y + (W.pos[j + 2] - kamPos.z) * kamDir.z;
      if (tiefe[i] > -40) reihe.push(i); // hinter der Kamera weglassen
    }
    reihe.sort(hintenZuerst);
    const RP = rauch.puffer.aPos.array, RR = rauch.puffer.aRadius.array, RA = rauch.puffer.aAlpha.array,
      RG = rauch.puffer.aGlut.array, RS = rauch.puffer.aSaat.array;
    for (n = 0; n < reihe.length; n++) {
      const i = reihe[n], a = W.alter[i], u = a / W.dauer[i];
      RP[n * 3] = W.pos[i * 3]; RP[n * 3 + 1] = W.pos[i * 3 + 1]; RP[n * 3 + 2] = W.pos[i * 3 + 2];
      // Radius: schnell auf rMax (0,4 s), danach langsam weiter
      RR[n] = (W.r0[i] + (W.rMax[i] - W.r0[i]) * (1 - Math.exp(-a / 0.13)) + a * 1.5) * W.skala[i]; // R46 × skala (1 = bitgleich)
      // R40: Deckkraft jung (glühender Ballen) → alt (Rauch) zwischen deckAb und deckBis × Abkühlzeit; jung = alt → wie bisher
      const kuehl = W.kuehl[i], jw = W.jung[i], aw = W.deckkraft[i];
      let deckNun = aw;
      if (jw !== aw) { const s = klemme((a - BALLEN.deckAb * kuehl) / ((BALLEN.deckBis - BALLEN.deckAb) * kuehl), 0, 1); deckNun = jw + (aw - jw) * s * s * (3 - 2 * s); }
      RA[n] = Math.min(1, a / 0.05) * deckNun * (1 - u) ** 1.4;
      // R40: aGlut = Temperatur (Shader-Rampe Kern → Glut → Rand → Rauch), kühlt in kuehl s ab
      const T = a < kuehl ? W.glut[i] * (1 - (a / kuehl) * (a / kuehl)) : 0;
      RG[n] = T;
      RS[n] = W.saat[i];
      if (T > 0.02) { // R40 Rumpf-Licht: glühende Ballen um die Schiffsmitte
        const qx = W.pos[i * 3] - mx, qy = W.pos[i * 3 + 1] - my, qz = W.pos[i * 3 + 2] - mz, q2 = Math.max(qx * qx + qy * qy + qz * qz, RUMPF.nah * RUMPF.nah);
        const w = T * T * RR[n] * RR[n] * RA[n] / q2, ql = Math.sqrt(q2);
        lx += w * qx / ql; ly += w * qy / ql; lz += w * qz / ql; lsum += w;
      }
    }
    rauch.g.instanceCount = zaehler.wolken = n; zaehler.belegt = belegt;
    for (const a of rauchListe) a.needsUpdate = true;

    // R40 Funkenstaub: altern, fliegen, Strich = Bewegung relativ zum Schiff über FUNKEN.blur s (Bewegungsunschärfe)
    const FK = funk.puffer.aKopf.array, FS = funk.puffer.aSchweif.array, FH = funk.puffer.aHell.array;
    const bremseF = Math.exp(-dt * FUNKEN.bremse);
    n = 0;
    for (let i = 0; i < MAX_FUNKEN; i++) {
      const a = (F.alter[i] += dt);
      if (a < 0 || a >= F.dauer[i]) continue; // a < 0: wartet (verzögerte Zusatz-Explosion)
      const j = i * 3;
      F.pos[j] += F.vel[j] * dt; F.pos[j + 1] += F.vel[j + 1] * dt; F.pos[j + 2] += F.vel[j + 2] * dt;
      F.vel[j] *= bremseF; F.vel[j + 1] *= bremseF; F.vel[j + 2] *= bremseF;
      const u = a / F.dauer[i];
      let h = F.hell[i] * (1 - u) ** 1.5 * Math.min(1, a / 0.03);
      if (F.glimm[i]) h *= 0.55 + 0.45 * Math.sin(a * 23 + F.saat[i]); // Glimmer flackern
      let ux = F.vel[j] - sx, uy = F.vel[j + 1] - sy, uz = F.vel[j + 2] - sz;
      let ul = Math.hypot(ux, uy, uz);
      if (ul < 1e-6) { ux = 0; uy = 1; uz = 0; ul = 1; }
      const L = klemme(ul * FUNKEN.blur, FUNKEN.laenge[0], FUNKEN.laenge[1]) / ul;
      FK[n * 3] = F.pos[j]; FK[n * 3 + 1] = F.pos[j + 1]; FK[n * 3 + 2] = F.pos[j + 2];
      FS[n * 3] = F.pos[j] - ux * L; FS[n * 3 + 1] = F.pos[j + 1] - uy * L; FS[n * 3 + 2] = F.pos[j + 2] - uz * L;
      FH[n] = h; n++;
    }
    funk.g.instanceCount = zaehler.funken = n;
    for (const a of funkListe) a.needsUpdate = true;

    // R40 Rumpf warm: Richtung + Stärke geglättet an den Renderer (färbt die vorhandene Halbkugel-Leuchte, renderer.js)
    const ziel = Math.min(RUMPF.max, lsum * RUMPF.k), f = Math.min(1, dt / RUMPF.tau);
    rumpf.staerke += (ziel - rumpf.staerke) * f;
    if (lsum > 0) { const ll = Math.hypot(lx, ly, lz) || 1; rumpf.x += (lx / ll - rumpf.x) * f; rumpf.y += (ly / ll - rumpf.y) * f; rumpf.z += (lz / ll - rumpf.z) * f; }
    zaehler.rumpfLicht = rumpf.staerke * rw('rumpfLicht');
    scene.userData.setzeFlakLicht?.(rumpf.x, rumpf.y, rumpf.z, zaehler.rumpfLicht);
  }
  const rumpf = { x: 0, y: 1, z: 0, staerke: 0 }; // R40 geglättetes Rumpf-Licht (Richtung Welt, Stärke 0..1)

  // ---------- R36: Flak-Puff der Nahabwehr (Explosion auf der Blasen-Oberfläche) ----------
  const rndP = zufall(7331); // WARUM eigener Zufall: Puffs dürfen die Folge der Flak-Effekte nicht verschieben
  /** Kleine Flak-Explosion (Kern + Wolke) an pos (WELT), groesse ~1 = NB-PDC-Stoß. Nimmt die gemeinsamen Vorräte und das
   *  Kern-Budget (art 1), Größe/Helligkeit folgen den Reglern. Kein Ersatz für explosion() (Abschuss). */
  function puff(pos, groesse = 1) {
    liesGroesse(); // R46: puff kommt auch außerhalb von nachSchritt (Raketen-Abschuss)
    const g = groesse, hell = rw('explosionHell'), deck = rw('rauchDeckkraft');
    neuesGluehen(pos.x, pos.y, pos.z, 6 * g * (0.8 + 0.2 * hell) * skala, 0.14 * rw('explosionDauer'), hell * 0.8, 1);
    setzeWolke(freierPlatz(W, MAX_RAUCH), rndP, pos.x, pos.y, pos.z, 1.5 * g, 24 * g * rw('rauchGroesse'), 3.5 * rw('lebenFaktor'), 0, 0, 0, 0.8, deck * 0.8, 0, true,
      rw('ballenDeckkraft') * 0.8, rw('glutDauer'), skala);
    funkenBuendel(pos.x, pos.y, pos.z, 6 * g * rw('funken'), 0, 0, 0, 0, 0, 0, 0, 0, false, skala);
  }

  // R46: groesse = Explosionsgröße (FLAK_GROESSE); die Seite schreibt frei hinein (Cheat-Menü), gelesen je Schritt/Bild
  const api = { nachSchritt, aktualisiere, explosion, puff, regler, zaehler, gruppe, maxWolken: MAX_RAUCH, maxFunken: MAX_FUNKEN, groesse: FLAK_GROESSE.standard };
  return api;
}
