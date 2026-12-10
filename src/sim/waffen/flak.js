// ZWECK: Flak-Simulation der Prüfstand-Batterie: Türme richten (Grenzen, Richtgeschwindigkeit), Zwillingsrohre im
//        Wechsel feuern, Streuung mit festem Startwert, Streukugel je Granate (Runde 8), Geschoss-Pool, Zeitzünder
//        (Annäherungszünder abschaltbar), Flächenschaden + Splitterwolke an ALLEN Zielen im Wirkradius.
// LIEFERT: FLAK (Zahlen) · erstelleFlak({ startwert, lafetten, schiff?, vorrat? }) → { tuerme, geschosse, splitter, ereignisse, schritt(dt, befehle, ziele),
//          zuruecksetzen(), pruefsumme(), einstellen(waffe), einstellung, setzeRahmen(r), rahmen (nur lesen), erreichbar(i, g, n),
//          setzeReichweite(m) (R34), fremdTreffer(ziel, schaden) (R36, Nahabwehr), setzeGatlingMunition(m) + gatlingWahl (R37) } · FLAK_REICHWEITE · reichweiteWert(befehl) (R34) — Felder siehe Protokoll Runde 6, Entscheidung 3.
//          R40: WAFFEN_TYP.zerleger · zerlegerFaecher(v0) · SORTE_ZERLEGER (7) · SORTE_TEIL (8) · TEILE_ANZAHL · ereignisse.zerlegungen
//          WAFFEN_REGLER (Export, R11): { deckelQuer, deckelTiefe: { min, max, standard, schritt, text } } — die Seite setzt
//          befehl.waffe, flaklabor.js ruft je Takt flak.einstellen(befehl.waffe) (fehlt/NaN → Standard aus FLAK, geklemmt).
// REGEL: fester Schritt 1/60 s, kein Math.random (zufall je Turm), keine neuen Objekte im Schritt (Pools, Ereignis-Vorrat).
//        Winkel wie turm.js: gier 0 = Rohr nach Welt +Z, gier > 0 zu +X; nick > 0 = nach oben (Turm-Rahmen = Welt-Rahmen).
//        Die HP zieht das Drohnen-Modul ab — hier entstehen nur Ereignisse. Neue Granaten fliegen mit turm.v0
//        (Seite/Labor schalten um), fliegende behalten ihr Tempo.
//        befehle[i].streuKugel (m, fehlt/0 = aus): jede Granate fliegt auf einen eigenen Punkt, gleichverteilt in der
//        Kugel um befehl.punkt, Zeitzünder auf genau diesen Punkt (Runde 8, Nutzer: „Luft sättigen statt treffen“).
//        Seit R10 ein ELLIPSOID: streuKugel = Halbachse quer zur Schusslinie, befehle[i].streuTiefe = Halbachse längs
//        (fehlt → = streuKugel). Deckel FLAK.deckelQuer/-QuerLeucht/-Tiefe · d; jede Kürzung zählt geschosse.gedeckelt.
//        Sperr-Schutz (R12): versetzte Granaten nie unter den Mindest-Nick der Nachbar-Sperre (zählt geschosse.unterSperre).
//        Detonations-Ereignis trägt `streu` (m) = größere benutzte Halbachse (Grafik streut die Zusatz-Explosionen damit).
// AM SCHIFF (R14, Entscheidungen 3–5): erstelleFlak({ startwert, lafetten, schiff: { hindernisse, rumpf, mitte,
//        mindestAbstand } }) — lafetten = Flaktürme des Schiffs in SCHIFFS-LOKALKOORDINATEN (turmDaten, oben/unten),
//        hindernisse = ALLE Türme (schwere als Hindernis), rumpf(lafette) → Mindest-Nick je Gier-Sektor im Turm-Rahmen
//        (Sektor k deckt gier ∈ [−π + k·2π/n, −π + (k+1)·2π/n)), mitte = Schiffs-Lokalpunkt für den Mindestabstand.
//        flak.setzeRahmen({ pos, rot: {x,y,z,w}, vel }) je Schritt NACH dem Schiffsschritt, VOR KI und flak.schritt.
//        Befehls-`punkt` in Schiffs-Lokal; t.muendung lokal (für die KI), t.muendungWelt in Welt. Granaten, Ereignisse,
//        Splitter in WELT; neue Granate = R·Rohr·v0 + Schiffstempo, vorPos aus dem vorigen Rahmen (Interpolation).
//        Mit Rahmen keine Detonation näher als mindestAbstand (150 m) an der Schiffsmitte (Zünder verlängert).
//        Die Flak schadet nur `ziele` — das eigene Schiff gehört nicht hinein (Gefecht-Welt).
//        Ohne schiff/Rahmen läuft der Prüfstand-Zweig bitgleich zu R13 (gleiche Werte vorausgesetzt).
//        erreichbar(turmIndex, gier, nick) (Turm-Rahmen): Grenzen + Nachbar- + Rumpf-Sperre — für die Turm-KI.
// R23 (E2, Nutzer: „die Türme alle funktionsfähig“, „Flak zu Gatlings, große Batteriegeschütze mit zwei Munitionstypen“):
//        lafetten enthalten jetzt auch typ 'schwer'. Je Turm zusätzlich t.typ ('flak' | 'schwer'), t.munition (geladen:
//        'flak' | 'panzer'), t.v0 + t.reichweite (zur geladenen Munition), t.nachladen (0 = geladen, 1 = Wechsel beginnt
//        gerade — verbleibender Anteil), t.spin (0..1 Gatling-Drehzahl, Grafik). Zahlen + WARUM in WAFFEN_TYP.
//        · typ 'flak' AM SCHIFF = Zwillings-Gatling: spin steigt bei befehl.feuer, fällt in der Pause; Kadenz
//          kadenzMax · spin (ab spinMin), Bündel abwechselnd; Schaden/Splitter je Granate × schadenFaktor (Sorten 2/3).
//          OHNE schiff (Prüfstand/Labor) bleibt der alte Zwilling (10 Schuss/s, Sorten 0/1) — bitgleich zu R22.
//        · typ 'schwer' = Hauptbatterie: befehle[i].munition 'flak' (fehlt) | 'panzer'. Wechsel → Nachladen (kein Feuer).
//          Salve beider Rohre im selben Schritt. 'flak' = Großgranate mit Zeitzünder (Sorte 4, großer Wirk-/Splitterradius),
//          'panzer' = Panzergranate (Sorte 5): kein Zünder, keine Streukugel, Strecke-Kugel-Test gegen ziele (r) je
//          Schritt, voller Schaden über treffe(), Ereignis ereignisse.einschlaege { pos, zielId, richtung }; endet still
//          nach WAFFEN_TYP.schwer.panzer.reichweite.
//        · Panzerung ziel.panzer (0..1, fehlt = 0): Detonations- und Splitterschaden × (1 − panzer); Panzergranate voll.
// R34 (E-R34-2, Nutzer: „Regler, die die Flak-Reichweite umstellen können“): FLAK_REICHWEITE { min, standard, max } +
//        reichweiteWert(befehl) (befehl.reichweite, fehlt/NaN → Standard, sonst geklemmt) — EINE Quelle für Befehls-
//        schema, Gefecht und KI. flak.setzeReichweite(m) (je Schritt erlaubt, gleiche Zahl = nichts): Gatling t.reichweite
//        = m, Großgranate 3000 · m / 2500, Panzergranate unverändert (Direktfeuer, ihre 3000 m sind Lebensdauer).
//        Zündergrenze am Schiff je Turm max(FLAK.zuenderMax, t.reichweite / t.v0 · 1,05) (beim Standard = 4 s → bitgleich).
//        flak.einstellung.reichweite = eingestellter Wert. Prüfstand (ohne schiff): Zündergrenze bleibt FLAK.zuenderMax.
//        · Ereignisse tragen zusätzlich `sorte` (Schuss, Detonation) und `gewicht` (Detonation: Größe für die Grafik).
// R40 (Nutzer: „Autogeschütz … Geschoss explodiert vor oder in der Nähe des Ziels und löst ~6 Explosionen aus, die auf
//        größerer Fläche Schaden machen — so gibt es weniger Explosionen“; Protokoll R40 E-R40-1/2):
//        · t.typ ∈ 'flak' | 'schwer' | 'zerleger', t.gatling (am Schiff = typ 'flak', ohne Schiff = lafette.gatling —
//          Labor-Gatling). Rohrwechsel (rohr + 1) % muendungen.length (Zerleger: Einzelrohr).
//        · Zerleger feuert Sorte 7 (alle WAFFEN_TYP.zerleger.schussAbstand Schritte, Mindestzündstrecke 200 m). Am Zünder
//          detoniert sie NICHT, sondern zerlegt sich: Ereignis ereignisse.zerlegungen { pos, richtung, vel, turmIndex,
//          turmId, gruppe } und NACH der Geschoss-Schleife teil.anzahl Teilgeschosse Sorte 8 im selben Pool (Fächer siehe
//          zerlegerFaecher). Jedes Teil zündet nach seinem Teilzünder eine normale Detonation (Sorte 8, Flächenschaden +
//          Splitter). Am Schiff liegt auch jeder Teil-Zündort ≥ mindestAbstand von der Schiffsmitte (Teilzünder angepasst).
//        · Detonations-Ereignis zusätzlich `vel` (Geschosstempo beim Zünden, Welt) und `gruppe` (Granaten-Kennung: alle
//          Teile einer Zerleger-Granate tragen dieselbe; jede andere Granate eine eigene). geschosse.gruppe[i],
//          geschosse.zuender[i] (Restzeit bis zum Zünder in s, Float32, nur Anzeige). splitter.ueberschrieben zählt
//          lebende Splitterwolken, die ein voller Ring ersetzt hat (stiller Schadensverlust → Vorrat zu klein).
//        · erstelleFlak({ vorrat: { geschosse, splitter } }) überschreibt die Pool-Größen (Labor mit allen Typen).
//        · Zündergrenze max(4 s, rw/v0 · 1,05) gilt ohne Schiff auch für Hauptbatterie, Zerleger und Labor-Gatling
//          (nicht für den alten Zwilling → Prüfstand bitgleich).
// R41 (Nutzer: „Schrotflinte = Nahverteidigung per Sperrfeuer … zielt NICHT auf einzelne Ziele, füllt den Raum der Blase
//        mit Flak“; Protokoll R41 E-R41-1/4): t.typ 'schrot' (t.gatling false). Befehl { punkt, feuer, toleranz?,
//        schrotRadius? } — `punkt` ist NUR die Richtung (Entfernung egal, keine Reichweitenprüfung), toleranz fehlt →
//        WAFFEN_TYP.schrot.toleranz, schrotRadius geklemmt mit schrotRadiusWert (fehlt → schiff.schrotRadius ?? 250).
//        Feuern = schrotLadung(): WAFFEN_TYP.schrot.kugeln Geschosse Sorte 9 im selben Schritt, Kegel um das Rohr (Ist-
//        Lage), Zündort jeder Kugel IN der Blase: Rumpfabstand h* ∈ [SCHROT_RADIUS.sicher, Radius], verteilt nach dem
//        Volumen der Blase (Tabelle aus den Rumpfkugeln), Strahlsuche gegen die Rumpfkugeln (Schiffs-Lokal).
//        erstelleFlak({ schiff: { kugeln, schrotRadius } }) — kugeln = daten.kugeln (Schiffs-Lokal, wie die Lafetten).
//        OHNE kugeln (Rückfall): Band ab der Schiffsmitte (Abstand zu schiff.mitte, Volumen ∝ h³). Sorte 9 kennt die
//        150-m-Regel NICHT. Ereignisse: 1 Schuss-Ereignis je Ladung (sorte 9, `kugeln` = Zahl der Geschosse dieser Ladung,
//        alle anderen Schüsse kugeln 1, `radius` = Blasenradius); jede Kugel zündet eine normale Detonation (sorte 9,
//        gewicht WAFFEN_TYP.schrot.gewicht, alle Kugeln einer Ladung dieselbe `gruppe`). Zähler geschosse.schrot
//        (Kugeln seit Start), .schrotLadungen, .schrotOhneBand (Strahl fand kein Band → Kugel nicht verschossen).
// R42 (Nutzer: „der ganze Raum der Blase mit Flak-Explosionen gefüllt – ohne zusätzliche Türme … richten trotzdem Schaden
//        an allem in der Blase an“; Test-Schalter): flak.setzeBlase({ an?, radius?, dichte? }) (Teilbefehl, geklemmt nach
//        FLAK_BLASE) VOR schritt(); Lesefeld flak.blase { an, radius, dichte, volumen, proSekunde, gezuendet, gedeckelt,
//        verworfen }. Je Schritt (nach den Geschossen, vor den Türmen) proSekunde · dt Explosionen (Konto), Zündort
//        gleichverteilt im Band Rumpfabstand [FLAK_BLASE.innen, radius] (Schiffs-Lokal, über den Rahmen in die Welt),
//        normale Detonation über detoniere(): sorte 10 (SORTE_BLASE), art 'blase', gewicht FLAK_BLASE.gewicht, vel =
//        Schiffstempo, eigene gruppe; Schaden + Splitterwolke an `ziele` (Jäger + Raketen, nie das eigene Schiff).
//        Splitterwolken der Blase in einem eigenen Ring (FLAK_BLASE.ring, flak.splitter der Türme bleibt unberührt).
//        Deckel: FLAK_BLASE.jeSchritt, belegter Ringplatz (die Blase ersetzt nie eine lebende Wolke). blase.wolken = lebende.
//        Eigener Zufallsstrom; aus = kein Zufall, keine Ereignisse, Prüfsumme mischt die Blase erst nach Benutzung.
// R46 (Nutzer: „Jeder Korridor soll sich über die Zeit aufbauen UND wieder abbauen … Richtungswechsel weich“): Korridore
//        statt EINES Aufbauwerts. setzeBlase({ …, aufbau }) (s, FLAK_BLASE.aufbau 0,5–3, Standard 1,5, geklemmt), Lesefelder
//        blase.aufbauZeit, blase.korridore (Anzahl mit Stärke > 0), blase.korridorListe (FLAK_BLASE.korridor.max feste
//        Plätze { aktiv, staerke 0..1, front m Rumpfabstand, x, y, z Achse Schiffs-Lokal }), blase.korridorVoll. Je Gefahr
//        ein Korridor (Bündelung im Kegel, Zuordnung haftet je Ziel-Index), Stärke ±dt/aufbauZeit, Front = innen +
//        (radius − innen) · Stärke, Rate = proSekunde · (1 − rest) · Stärke (+ Rundum-Rest mit der größten Stärke), Achse
//        schwenkt höchstens FLAK_BLASE.korridor.schwenk °/s. Ohne Gefahr bauen die Korridore ab und zünden dabei weiter.
//        Ausschalten leert die Korridore. blase.aufbau (R45) entfällt.
import { zufall } from '../zufall.js';
import { LAFETTEN } from './lafetten.js';
import { TURM } from '../schiffe/turm.js';

export const FLAK = {
  v0: 1100,                   // m/s Standard (R9, Nutzer: „die höchste“ = Nahbereichsabwehr); je Turm über turm.v0 umschaltbar
  reichweite: 2500,           // m
  schussAbstand: 6,           // Schritte zwischen zwei Schüssen eines Zwillings (10 Schuss/s je Turm)
  streuung: 0.25 * Math.PI / 180, // rad, größte Abweichung je Achse (Dreiecksverteilung); seit R8 streut v. a. die Streukugel
  zuenderMinStrecke: 60, zuenderMax: 4.0, // m bzw. s — WARUM Strecke: bei 1100 m/s wären 0,1 s schon 110 m
  zuenderStreu: 0.04,         // ±4 % Zielgranaten ohne Streukugel
  zuenderStreuKugel: 0.01,    // ±1 % sobald eine Kugel gesetzt ist, auch Sperrgranaten (die Kugel liefert die Tiefe, R8/2, R10/1)
  zuenderStreuSperr: 0.08,    // ±8 % Sperrgranaten ohne Kugel → Schirm ~120 m tief bei 800 m (Runde 7)
  // Deckel der Streuung (R10, Entscheidung 1) — die KI liest sie von HIER (nicht doppelt führen). Anteil der Entfernung d.
  // quer: Seitenversatz kostet Winkel am Rohr. WARUM 0,10 mit Leuchtspur: darüber fliegt die Spur sichtbar schief aus dem
  //       Rohr (≈ 5,7°). WARUM 0,60 ohne (R12, Nutzer: „die Area um die feindlichen Objekte größer machen“; R10: 0,18):
  //       ohne Spur sieht niemand den Abgangswinkel (≈ 31°); die Zielkugel 320 m bleibt so ab d ≈ 530 m ungekürzt.
  //       Versetzte Granaten fliegen nie unter die Nachbar-Sperre (Sperr-Schutz im Schuss).
  // längs: Tiefe entsteht nur über die Zünderzeit (kein Winkel) → großzügig, Tiefenstaffel in Anflugrichtung.
  //       WARUM 0,80 (R10: 0,35): Tiefe 320 m ab d = 400 m; höchstens 0,9, sonst liegt der Punkt an der Mündung und der
  //       Mindestzünder (60 m) zündet die Granate direkt vor der Batterie.
  // R14 (Nutzer: „Nimm die Konfig T1“): 1,0 / 0,9 = die Reglerenden. Folgen: ohne Leuchtspur bis 45° neben dem Rohr
  //       (die Grafik blendet die dauerhafte Spur deshalb erst nach einer Strecke ein); längs liegt der Punkt bei d < 600 m
  //       am Mindestzünder — am Schiff hält der Mindestabstand (150 m zur Schiffsmitte) die Detonationen vom Rumpf fern.
  deckelQuerLeucht: 0.10,
  deckelQuer: 1.00,
  deckelTiefe: 0.90,
  // Annäherungszünder (R8 aus, Code bleibt): er war der eigentliche „Direkttreffer“ — zündete bei r + 12 m an jedem Ziel.
  annaeherung: false,
  naheZuender: 12,            // m über dem Zielradius
  scharfStrecke: 60,          // m: WARUM: kein Annäherungszünder direkt vor dem Rohr
  // Zwei Granatsorten, gewählt nach dem Befehl, je eigener Hebel (Lehre R6: ein Hebel pro Modus):
  //   0 ZIELGRANATE (befehl.zielId gesetzt): Flächenschaden 3 / 30 m + Splitterwolke 42 m · 0,5 s · 15 HP/s (R10-Balance).
  //   1 SPERRGRANATE (zielId null): Flächenschaden 1,5 / 25 m + Splitterwolke 45 m · 0,9 s · 45 HP/s (R10-Balance).
  // WARUM Splitter jetzt auch im Zielfeuer: ohne Annäherungszünder liegt die Detonation im Mittel ~16 m neben dem Ziel.
  // WARUM Sperr-Splitter stärker als R7 (40 m / 0,7 s / 350): die Werte waren MIT Annäherungszünder gemessen; ohne ihn
  //        fiel der Schirm-Durchflug von 75 auf 21 HP. Mit 45 / 0,9 / 500 → 46 HP (tests/waffen.mjs 7); Labor misst nach.
  // Splitter: Schaden/s im Radius, linear mit dem Alter abnehmend, am Rand halb. Dauer in Schritten.
  sorte: [
    // WARUM 1,2 HP / 5 HP/s statt 22 / 120 (Balance R8, KI): 6 Türme × 10 Schuss/s gegen 100-HP-Drohnen — mit 22/120
    // fielen im 5-min-Labor 240 Drohnen im Zielfeuer (Ziel 20–60), Granaten auf schon tote Ziele trieben den
    // Detonationsabstand auf 70 m. 1,2/5 → 41/71/76 Abschüsse (620/1000/1100), Abstand 38/27/26 m. Viele Granaten je
    // Abschuss = „Flak sättigt die Luft“. Wirk- und Splitter-Radius bleiben (sichtbare Wolke um das Ziel).
    // R9 (KI, 1100 m/s, Kästen auf den Drohnen, Kugel 60 m): mit 1,2/5 und Sperr 14/500 fielen im Sperrfeuer 286 Drohnen
    // (Ziel 40–80), im Zielfeuer 26 (Ziel 30–80). Zielgranate 1,6/7, Sperrgranate 1/25 → Sperr 60, Ziel 44 Abschüsse.
    // WARUM die Sperrgranate so schwach: die Kästen sitzen jetzt AUF den Drohnen (Median 100 statt 260 m) — dieselbe
    // Wolke trifft viel öfter; Radien bleiben, damit die Wand sichtbar gleich groß ist.
    // R10 (KI, 1100 m/s, Sättigungsräume: Sperr-Detonation Median 165 m statt 100 m, Zielkugel 140 statt 60 m): mit den
    // R9-Zahlen fielen nur 31 (Sperr) bzw. 18 (Ziel) Drohnen in 5 min, 13–14 von 14 Vorstößen überlebten. Ziel 3 / 15 HP/s,
    // Sperr 1,5 / 45 HP/s (≈ Faktor 1,8–2: dieselbe Feuerrate verteilt sich auf ein ~10× größeres Volumen).
    // WARUM Ziel-Splitter 42 statt 30 m: = sichtbare Hauptwolke (42 m); die weit gestreuten Zielgranaten (Median 105 m)
    // treffen sonst kaum — 30 m: 19–30 Abschüsse, 42 m: 31–37 (2 Startwerte); nah (Kugel ≤ 35 m) ändert sich wenig.
    // Labor (Panzer 0,18), Startwerte 101 / 7 / 202: Sperr 54 / 47 / 46, Ziel 32 / 31 / 32 Abschüsse.
    // R12 (KI, Nutzer: „Explosionen viel mehr verteilen“; Sperr-Median 165 → 270 m, Zielkugel 140 → 320 m): mit den
    // R10-Zahlen nur Sperr 19, Ziel 29 Abschüsse (Startwert 101). Sperrgranate: Splitter 45 → 60 m, 45 → 90 HP/s.
    // WARUM 60 m (über der sichtbaren Hauptwolke 42 m × rauchGroesse): dasselbe Feuer verteilt sich auf ~4× Volumen;
    // ein Splitterfeld von 60 m fasst (60/45)³ ≈ 2,4× Volumen, den Rest trägt die Dauer-Wirkung (Dps). Der Splitter-
    // Kegel liegt um die Wolke, die man sieht — 60 m bleibt unter der Zusatz-Explosionen-Weite (bis 120 m, R12).
    // Zielgranate: Schaden 3 → 5,5, Splitter 15 → 18 HP/s, Radius bleibt 42 m. WARUM nicht der Radius: dieselbe Sorte
    // trifft im Nahbereich (Kugel ≤ 35 m) jeden Vorstoß — 55 m: 1 von 13 Vorstößen überlebt (Startwert 101).
    // Getestet (Labor, 1100 m/s, 5 min): 10 Varianten × 1–3 Startwerte; gewählt mit Panzer 0,13 (DROHNEN.vorstoss),
    // Startwerte 101 / 7 / 202: Sperr 44 / 44 / 45, Ziel 25 / 26 / 22 Abschüsse.
    // R14 (T1-Standard, KI-Messung angr14): mit 90 HP/s nur Sperr 32–36 Abschüsse → Sperr-Splitter 90 → 115 HP/s
    // ergibt 43–46 Abschüsse / 40–60 % Vorstöße (Entscheidung R14/1).
    { wirkRadius: 30, vollRadius: 4, schaden: 5.5, splitterRadius: 42, splitterDauer: 30, splitterDps: 18 },
    { wirkRadius: 25, vollRadius: 6, schaden: 1.5, splitterRadius: 60, splitterDauer: 54, splitterDps: 115 },
  ],
  // am Schiff (R14: 256 / 640 für 14 Zwillinge à 10 Schuss/s). R23: Gatling bis 36 Schuss/s je Turm → 14 × 36 × ~1,5 s
  // Flug ≈ 760 Granaten, Splitter 504 Det./s × 0,9 s ≈ 450 — Vorräte mit Reserve (ein voller Ring ersetzte lebende
  // Splitter = stiller Schadensverlust).
  poolSplitter: 96, poolSplitterSchiff: 1024, poolGeschosseSchiff: 2048,
  // Nachbar-Sperre: Rohre dürfen nicht flach über den Nachbarturm schießen (Turmhülle ~3,7 m, Oberkante ~5,2 m — Werte
  // für Größe s = 1 auf Sockel 1,4 m; am Schiff mit Größe/Sockel/Fußhöhe des Nachbarn umgerechnet, R14)
  nachbarHuelle: 3.7, nachbarHoehe: 5.2, nachbarWeite: 40,
  nachbarBezugSockel: 1.4, nachbarKranzJeS: 3.8, // Oberkante = nachbarHoehe + (sockel − 1,4) + (s − 1) · 3,8 + Fußhöhe
  mindestAbstandSchiff: 150, // m zur Schiffsmitte, nur mit Rahmen (Entscheidung R14/5)
  richtGeschw: [60 * Math.PI / 180, 50 * Math.PI / 180], // rad/s [gier, nick] (Nick 50°/s ab Runde 7)
  // Leuchtspur nur auf Befehl (Runde 7, Nutzer: bei BSG sieht man sie „so gut wie nie“). befehl.leuchtspur fehlt →
  // dieser Anteil, über einen Zähler je Turm. WARUM Zähler statt Zufall: die Zufallsfolge (Streuung/Zünder) bleibt gleich.
  leuchtAnteil: 0,
  poolGeschosse: 256,
  vorratEreignisse: 128,
};

/**
 * Flak-Reichweite (R34, E-R34-2): Stationsbefehl waffen.reichweite { m }. WARUM min 1000: darunter schluckt die Killzone
 * (500/600 m bzw. 900/1000 m am Schiff) den ganzen Bereich; WARUM max 6000: Recherche „unter ~6 km“ — über ~4 km ist es
 * nur noch Flächensperre (Sensor 3,4 km), das sieht der Nutzer am Regler selbst. Standard = FLAK.reichweite (bitgleich).
 */
export const FLAK_REICHWEITE = Object.freeze({ min: 1000, standard: FLAK.reichweite, max: 6000 });
/** Wirksame Reichweite (m) aus befehl.reichweite: Zahl → geklemmt, fehlt/NaN → Standard. */
export function reichweiteWert(befehl) {
  const m = befehl ? befehl.reichweite : undefined, R = FLAK_REICHWEITE;
  return Number.isFinite(m) ? Math.min(R.max, Math.max(R.min, m)) : R.standard;
}

// Regler der Waffe (R11, Nutzer: „die Area frei vergrößern“). Nur der Deckel OHNE Leuchtspur und der Längsdeckel —
// WARUM nicht deckelQuerLeucht: die Leuchtspur muss gerade aus dem Rohr kommen (0,10 · d bleibt fest).
// WARUM höchstens 1,0 quer (45°, R12; R11: 0,6): darüber schießt der Turm in eine ganz andere Richtung als das Rohr.
// WARUM höchstens 0,9 längs (R12; R11: 0,8): bei 1,0 · d läge der Punkt an der Mündung — der Mindestzünder (60 m) zündete
// dann direkt vor der Batterie.
export const WAFFEN_REGLER = {
  deckelQuer:  { min: 0.10, max: 1.00, standard: FLAK.deckelQuer,  schritt: 0.01, text: 'Deckel quer ohne Leuchtspur (× Entfernung)' },
  deckelTiefe: { min: 0.10, max: 0.90, standard: FLAK.deckelTiefe, schritt: 0.01, text: 'Deckel längs (× Entfernung)' },
};

/**
 * Waffentypen am Schiff (R23, E2). Der Prüfstand (ohne schiff) nutzt nur FLAK (alter Zwilling).
 * Sorten-Nummern je Granate (geschosse.sorte): 0/1 Ziel-/Sperrgranate (Prüfstand), 2/3 dieselben als Gatling-Granate
 * (Schaden × schadenFaktor), 4 Großgranate der Hauptbatterie, 5 Panzergranate (kein Zünder), 6 Gatling-Vollgeschoss
 * „Wucht“ (R37, Munition NORMAL, kein Zünder), 7 Zerleger-Granate (R40, zerlegt sich, kein Schaden), 8 Zerleger-Teil.
 */
export const WAFFEN_TYP = {
  flak: {
    // Zwillings-Gatling (PDC / Flak-Gatling). WARUM v0 = FLAK.v0: die Turm-KI rechnet Vorhalt und Sättigungsräume mit
    // 1100 m/s (R9, Nutzer „die höchste“) — die Gatling ändert die Kadenz, nicht die Ballistik.
    v0: FLAK.v0,
    // 36 Schuss/s je Turm bei voller Drehzahl (18 je Bündel, abwechselnd). WARUM nicht mehr: ≤ 1 Schuss je Schritt
    // (60 Hz) hält die Rechnung schlicht; 36/s ist das 3,6-Fache des alten Zwillings (10/s) und hörbar „Säge“.
    kadenzMax: 36,
    // Anlauf 0 → 1 in 0,8 s, Auslauf 1 → 0 in 1,5 s; unter spinMin 0,25 kein Schuss. WARUM: echte Gatlings brauchen
    // einige Zehntel bis zur Nenndrehzahl — der erste Feuerstoß beginnt mit ~9 Schuss/s und „sägt“ dann hoch; kurze
    // Feuerpausen (Raumwechsel ~0,2 s) kosten so kaum Drehzahl.
    anlauf: 0.8, auslauf: 1.5, spinMin: 0.25,
    // Schaden und Splitter-Dps je Granate × 0,2 (Sorten 2/3). WARUM: dieselbe Wirkung wie R22 bei ~3,8× Granaten.
    // Bollwerk 3 min (KI R22), Sperr / Ziel: R22 12,0 / 10,3 Abschüsse/min, Rumpf −5,9 / −7,6 %/min.
    // Faktor 0,34: 12,0 / 11,3 und −3,0 / −2,3 (zu stark: Boote sterben vor dem Schuss) · 0,25: −5,7 / −5,9 ·
    // 0,22: −5,3 / −7,2 · 0,2: 12,0 / 11,3 und −6,5 / −7,7 (gewählt) · 0,16: 9,7 / 11,7. Streuung zwischen Läufen ≈ ±1 %/min.
    // Mit der KI R23 (Panzerboote) bei 0,2: Rumpf −9,8 / −8,0 gegen −10,5 / −12,0 mit den alten Waffen.
    schadenFaktor: 0.2,
    // R37 Gatling-Munition NORMAL (Sorte 6 „Wucht“): Vollgeschoss ohne Zünder und ohne Streukugel — trifft nur, wenn es
    // die Trefferkugel r eines Ziels durchfliegt (Strecke in Relativbewegung wie die Panzergranate). v0 = FLAK.v0
    // (WARUM: die Turm-KI rechnet den Vorhalt mit t.v0 — gleiche Ballistik, kein Umrechnen). Reichweite = eingestellte
    // Flak-Reichweite (setzeReichweite), danach endet das Geschoss still. schaden je Treffer, Panzerung zieht ab
    // (× (1 − panzer)) — WARUM: Wuchtgeschosse kleinen Kalibers prallen an Panzerbooten ab; dafür die Hauptbatterie.
    // wechsel 0,5 s ohne Feuer (Gurt umlegen); zurück zur geladenen Munition bricht den Wechsel ab.
    // schaden 0,25 je Treffer. WARUM so klein: das Vollgeschoss trifft mit dem Vorhalt der KI sehr oft (gemessen 31–45 %
    // der Schüsse im Bollwerk-Gefecht) — Bollwerk 120 s, 6 Wellenfolgen gemittelt, Abschüsse/min · Rumpf %/min:
    // FLAK Sperrfeuer 8,8 · −9,2, FLAK Zielfeuer 9,7 · −8,3; NORMAL 0,25: 9,9 · −7,5 (gewählt, ≈ gleichwertig) ·
    // 0,4: 11,5 · −4,8 · 1: 15,9 · −2,3 · 6: 22,2 · −0,2 (erdrückend). Gegen Panzerboote (× 0,15) nahezu wirkungslos.
    // raster: Grobtest über das Ziel-Raster (false = jedes Geschoss gegen alle Ziele — nur Prüfung, Ergebnis gleich)
    // R44 (Nutzer: Gatlings ~70 % Treffer statt gemessen ~41 %): trefferPlus m auf den Zielradius beim Treffertest.
    // WARUM nicht enger zielen: gemessen bringt selbst ein fast fehlerfreies Rohr nur 54 % — die Fehlschüsse kommen vom
    // Ausweichen der Jäger während der Flugzeit. Rohrstreuung (FLAK.streuung) bleibt, einzelne Geschosse gehen vorbei.
    normal: { schaden: 0.25, wechsel: 0.5, raster: true, trefferPlus: 8 }, // gemessen R44 (60 s Bollwerk): +0 → 41 %, +4 → 51 %, +8 → 66 %, +12 → 66 %
  },
  schwer: {
    // Hauptbatterie (s 1,1–1,3). WARUM langsamer richten (35°/25° statt 60°/50° s⁻¹): schwerer Turm, und die
    // Panzergranate trifft nur, wenn der Turm wirklich auf dem Ziel liegt — Feuern erst „ausgerichtet“ (wie bisher).
    richtGeschw: [35 * Math.PI / 180, 25 * Math.PI / 180],
    // Munitionswechsel 3 s (beide Rohre entladen/laden). WARUM spürbar: sonst wechselte die KI je Ziel frei hin und her.
    nachladen: 3.0,
    // Großgranate (Zeitzünder): Salve beider Rohre alle 2 s. WARUM v0 950: großes Kaliber, langsamer als die Gatling —
    // die KI nimmt t.v0 für den Vorhalt. Reichweite 3000 m (Zünder höchstens FLAK.zuenderMax = 4 s ≈ 3800 m).
    // Wirkung: Wirkradius 60 m (voll bis 10 m) 30 HP; Splitterwolke 90 m · 1,2 s · 70 HP/s. WARUM so groß: eine Salve
    // je 2 s muss sichtbar „ein Loch in den Schwarm reißen“; 2 Granaten/2 s × 3 Türme ≈ 3 Granaten/s gegen ~500/s der
    // Gatlings — die Gesamtbalance bleibt bei den Gatlings.
    flak: { v0: 950, salve: 2.0, reichweite: 3000,
      sorte: { wirkRadius: 60, vollRadius: 10, schaden: 30, splitterRadius: 90, splitterDauer: 72, splitterDps: 70 } },
    // Panzergranate: v0 1600 (flach, kurze Flugzeit → trifft mit Vorhalt), Salve alle 2,5 s, 100 HP je Treffer ohne
    // Panzer-Abzug. WARUM 100 (erst 220; Wunsch KI R23: 80–120): Panzerboot (hp 900, panzer 0,85) fällt nach 9 Treffern —
    // gemessen 18,6 s mit EINEM Turm (Treffer 10 von 14 Schuss auf 1000 m), 8,6 s mit allen Türmen; nur Flak 113 s.
    // Ein Kanonenboot (100 HP) fällt mit einem Treffer.
    // Reichweite 3000 m: danach endet die Granate still (kein Zünder). toleranz: höchstens 0,004 rad Richtfehler beim
    // Abfeuern (4 m auf 1000 m) — WARUM: die KI gibt Flak-Toleranzen (bis 0,08 rad) für Streufeuer.
    panzer: { v0: 1600, salve: 2.5, reichweite: 3000, schaden: 100, toleranz: 0.004 },
  },
  // R40 Zerleger (Nutzer: „Autogeschütz … Geschoss explodiert vor oder in der Nähe des Ziels und löst ~6 Explosionen
  // aus, die auf größerer Fläche Schaden machen — so gibt es weniger Explosionen“). GRUNDLAGE der PL nach der Frühwarnung
  // (Vorschlag Waffentechniker, Protokoll R40 E-R40-1); der Waffentechniker stimmt die Zahlen per Messung ab.
  // Einzelrohr (turm.js TURM_ZERLEGER, Mündung x = 0). Granate = Sorte 7 (kein eigener Schaden), Teilgeschoss = Sorte 8.
  // teil.k: Teiltempo = Granatentempo × k (längs weiter in Flugrichtung), Kegel innen/außen abwechselnd um die
  // Flugrichtung, Azimut phase + n · 360°/anzahl (1 Zufallswert je Granate), Teilzünder in ganzen Schritten (kein Zufall).
  zerleger: {
    v0: 950, schussAbstand: 20, richtGeschw: [45 * Math.PI / 180, 40 * Math.PI / 180], zuenderMinStrecke: 200,
    teil: { anzahl: 6, k: 0.45, kegelInnen: 12 * Math.PI / 180, kegelAussen: 25 * Math.PI / 180, schritte: [15, 18, 21] },
    // Teil (Sorte 8). R40 Bau: 10 / 65 HP/s, Splitter 60 m (Ziel: Wirkvolumen je Turm = Gatling-Sperrfeuer, 0,99).
    // R40 Balance (E-R40-12, Messung KI auf d835fa3): damit fielen im Labor mit 2 Zerlegern allein 164–173 (Ziel) bzw.
    // 40–44 (Sperr) Drohnen in 5 min — Ziel der PL 35–55 / 15–25, Bollwerk Sperr + Gatling-Ziel −6,5 … −7,5 %/min.
    // WARUM größerer Splitterradius bei kleinem Dps: im Zielfeuer steht das Ziel IMMER im Fächer (Schaden ∝ Dps), im
    // Sperrfeuer zählt das abgedeckte Volumen (∝ Dps · R³) — so sinkt das Zielfeuer stärker als das Sperrfeuer.
    // Labor 5 min, Startwerte 101/77/55 (Abschüsse Ziel | Sperr), Schaden/Dps/Splitterradius:
    //   10/65/60: 169 | 42 · 3/30/60: 108 | 18 · 5/20/60: 91 | 11 · 1/6/60: 47 | ~5 · 2/15/85: 104 | 23 ·
    //   2/12/95: 103 | 24 · 1/6/95: 67 | 7 · 1/5/110: 65 | 13 · 1,5/10/100: 97 | 22 · 1,5/10/110: 102 | 29 (gewählt).
    // Bollwerk 120 s Sperr + gatlingModus 'zielfeuer' (Startwerte 101/7/33): 1,5/10/110: −7,3 %/min, 10,0 Abschüsse/min
    // (2/12/95: −8,0 · 1,5/10/100: −9,9 — Streuung zwischen den Läufen ±2 %/min, 3 Startwerte reichen nicht).
    // ZIELKONFLIKT: Ziel 35–55 UND Sperr 15–25 geht über Sorte 8 allein nicht (Verhältnis Ziel/Sperr bleibt ≥ 3,5);
    // gewählt nach dem Bollwerk (dort schießen die Zerleger Sperrfeuer). Zielfeuer im Labor bleibt ~100 — Hebel dafür
    // wäre die Streuung der KI im Zerleger-Zielfeuer (Bericht R40).
    sorte: { wirkRadius: 40, vollRadius: 8, schaden: 1.5, splitterRadius: 110, splitterDauer: 36, splitterDps: 10 },
    gewicht: 0.8,
  },
  // R41 Schrot (Nutzer: „Nahverteidigung per Sperrfeuer … zielt NICHT auf einzelne Ziele, füllt den ganzen Raum der
  // Blase mit Flak“). GRUNDLAGE der PL nach der Frühwarnung (Vorschlag Waffentechniker, Protokoll R41 E-R41-1); der
  // Waffentechniker stimmt die Zahlen per Messung ab. Ladung = `kugeln` Geschosse (Sorte 9) im selben Schritt, Kegel
  // `kegel` (halbe Öffnung) um die Rohrrichtung, alle `ladungAbstand` Schritte. Zündort jeder Kugel IN der Blase
  // (Rumpfabstand zwischen SCHROT_RADIUS.sicher und dem eingestellten Radius) — die Waffe rechnet ihn selbst.
  // R41 Messung (tests/schrot.mjs 6, Bollwerk, 4 Schrot-Türme, stetige Bahn über das GANZE Schussfeld, Dauerfeuer):
  // Startwerte 16 Kugeln, Splitter 25 m · 0,4 s · 200 HP/s → Raketen (hp 40, 450 m/s) R 250: 15 % getroffen, 1 %
  // abgeschossen, Ø 1,9 HP — die Blase (~10⁸ m³) ist zu groß für 25-m-Wolken. Varianten (getroffen/abgeschossen % R 250 ·
  // abgeschossen % R 400 · Jäger hp 100, 170 m/s, quer: abgeschossen % / Ø HP):
  //   16 · 45 m/300: 28/9 · 5 · 30/41 · 16 · 60 m/400: 45/23 · 15 · 43/52 · 16 · 60 m/600/0,6 s: 51/28 · 20 · 48/57 ·
  //   16 · 80 m/500/0,6 s: 70/43 · 27 · 57/68 · 12 · 60 m/530: 35/19 · 15 · 38/47 · 12 · 70 m/420: 50/21 · 20 · 43/52 (gewählt).
  // WARUM 12 Kugeln: 4 Türme × ~39 Kugeln/s ≈ 156 Detonationen/s = Grafik-Budget des Lichtsetzers (E-R41-6, ~150/s).
  // WARUM Splitter 70 m (wie Gatling-Sperr 60 m, aber 420 statt 23 HP/s je Wolke): der Raum wird NICHT nach Zielen
  // gefüllt — jede Wolke muss für sich wirken. Ziel der Frühwarnung: Raketen nur Schrot 30–50 % (mit der KI-Bahn, die
  // im Bedrohungssektor verweilen darf). Rest-Hebel splitterDps (Schaden linear). Jäger-Balance misst die KI im Gefecht.
  schrot: {
    v0: 600, ladungAbstand: 15, kugeln: 12, kegel: 15 * Math.PI / 180, zuenderMinStrecke: 20,
    richtGeschw: [60 * Math.PI / 180, 50 * Math.PI / 180],
    // toleranz (rad, Befehl ohne toleranz): WARUM so grob: die Ladung streut selbst ±15°, die KI führt das Rohr über das
    // Schussfeld — ein Feinrichten wie bei der Flak (0,01) ließe den Turm bei jeder Bahn erst „einrasten“.
    toleranz: 0.25,
    sorte: { wirkRadius: 12, vollRadius: 3, schaden: 4, splitterRadius: 70, splitterDauer: 24, splitterDps: 420 },
    gewicht: 0.25,
  },
};

/** R41: Blase der Schrot-Türme — Abstand ab der Rumpfoberfläche (nächste Rumpfkugel), m. EINE Quelle für Waffe, KI,
 *  Zentrale, Netz-Schema und Seite. sicher = kein Zündort näher am Rumpf (Kugeln stehen ~1,5 m über dem Rumpf vor). */
export const SCHROT_RADIUS = Object.freeze({ min: 50, standard: 250, max: 400, sicher: 25 });
/** R41: befehl.schrotRadius → geklemmter Radius (fehlt/NaN → standard). */
export function schrotRadiusWert(r, standard = SCHROT_RADIUS.standard) {
  const v = Number(r);
  return Number.isFinite(v) ? Math.min(SCHROT_RADIUS.max, Math.max(SCHROT_RADIUS.min, v)) : standard;
}
/** R41: Sorten-Nummer der Schrot-Kugel (geschosse.sorte, Ereignis-`sorte`). */
export const SORTE_SCHROT = 9;
/** R42: Sorten-Nummer der Blasen-Detonation (nur Ereignis-`sorte` und Splitterwolke, kein Geschoss). */
export const SORTE_BLASE = 10;
/** R42 Explosions-Blase (Test-Schalter im Gefechtstest, Nutzer: „der ganze Raum der Blase mit Flak-Explosionen gefüllt –
 *  ohne zusätzliche Türme“). EINE Quelle für Waffe, Zentrale, Seite (Regler) und Tests.
 *  radius: Rumpfabstand außen (m, wie SCHROT_RADIUS, eigener Regler) · dichte: Explosionen je s je Mio m³ Bandvolumen
 *  (Band = Rumpfabstand innen … radius). WARUM je Volumen: derselbe Reglerwert sieht bei 50 und 400 m gleich „voll“ aus.
 *  WARUM Standard 1,0: eine Wolke (70 m, 0,4 s) deckt im Mittel ~0,57 Mio m³ ab → gut die Hälfte des Bandes wirkt.
 *  jeSchritt: harter Deckel (480/s → ≤ 192 lebende Wolken). ring: EIGENER Splitter-Ring der Blase (Plätze) — WARUM nicht
 *  im Ring der Türme: die Blase ließe ihn schneller umlaufen, dann ersetzen die Türme ihre eigenen lebenden Wolken
 *  (gemessen R42: ueberschrieben 0 → 10 in 30 s Volllast, obwohl die Blase selbst nie einen lebenden Platz nahm).
 *  versuche: Zündort-Ziehungen je Explosion (Verwerfen im Kasten), danach zählt `verworfen`.
 *  sorte: Wirkwerte wie die Schrot-Detonation (R41: 70-m-Wolke · 420 HP/s), eigene Kopie, damit Schrot-Abgleich sie
 *  nicht mitverstellt. innen = SCHROT_RADIUS.sicher (kein Zündort näher am Rumpf). */
export const FLAK_BLASE = {
  radius: Object.freeze({ min: SCHROT_RADIUS.min, standard: SCHROT_RADIUS.standard, max: SCHROT_RADIUS.max, schritt: 10 }),
  dichte: Object.freeze({ min: 0.1, standard: 1.0, max: 4, schritt: 0.1, einheit: 'Explosionen/s je Mio m³' }),
  innen: SCHROT_RADIUS.sicher, jeSchritt: 8, ring: 256, versuche: 16,
  // R43 (Nutzer: Feld richtet sich zur Gefahr aus, vorausschauend): Jäger/Raketen bis `reichweite` m ab Schiffsmitte
  // zählen, Ort vorausgesagt (höchstens `vorlauf` s); Zündorte im Kegel (Halbwinkel `kegel` Grad) um die
  // Gefahrenrichtung, Anteil `rest` gleichmäßig rundum; nähere Gefahr zieht die Korridor-Achse bis doppelt so stark
  // (R46: Gewicht nur noch im Achsen-Mittel). Ohne Gefahr: Korridore bauen ab.
  gefahr: Object.freeze({ reichweite: 2000, vorlauf: 4, kegel: 40, // R44: 35 → 45°, R45 (Nutzer): 40° je Seite
    rest: 0.05, max: 64 }),
  // R46 (Nutzer: „Jeder Korridor soll sich über die Zeit aufbauen UND wieder abbauen“): Zeit (s) von Stärke 0 bis 1 eines
  // Korridors, Abbau gleich schnell. Regler im Cheat-Menü; ersetzt R45 gefahr.aufbau (2,5 s, EIN Wert fürs ganze Feld).
  aufbau: Object.freeze({ min: 0.5, max: 3, standard: 1.5, schritt: 0.1, einheit: 's' }),
  // R46: Korridore = je Gefahrenrichtung ein eigener Kegel mit eigener Stärke 0..1 und eigener Achse.
  //  max 8 — WARUM: ein voller Korridor zündet bei R 250 / Dichte 1 schon ~126/s, der Deckel (8 je Schritt = 480/s) ist
  //   mit 4 vollen Korridoren erreicht; mehr Plätze brächten nur Verwaltung. Bei vollen Plätzen schließt sich eine neue
  //   Gefahr dem nächsten Korridor an (Zähler blase.korridorVoll).
  //  schwenk 90 °/s — WARUM: Nutzer will weiche Richtungswechsel; ein Sprung um 90° dauert so 1 s (≈ Aufbauzeit, wirkt
  //   als Schwenk, nicht als Sprung). Ein Jäger in 600 m mit 150 m/s quer dreht sich nur um ~14 °/s → die Achse hält mit.
  korridor: Object.freeze({ max: 8, schwenk: 90 }),
  sorte: { wirkRadius: 12, vollRadius: 3, schaden: 4, splitterRadius: 70, splitterDauer: 24, splitterDps: 420 },
  gewicht: 0.25,
};
/** R42: Wert für den Regler geklemmt; fehlt/NaN → standard. */
function klemmeWert(v, g) { const x = Number(v); return Number.isFinite(x) ? Math.min(g.max, Math.max(g.min, x)) : g.standard; }

/**
 * R40: Fächer der Zerleger-Granate für die Turm-KI (EINE Quelle, nicht doppelt führen). v0 = Granatentempo (m/s).
 * → { zeit: mittlere Teilflugzeit (s), vorlauf: Strecke längs vom Zerlegepunkt bis zur Fächermitte (m),
 *     radius: Fächerradius quer (m, äußere Teile), tiefe: halbe Tiefenstaffel längs (m) }.
 * Die KI legt den Zerlegepunkt um `vorlauf` vor den Vorhaltepunkt (Zünder = Flugzeit bis dahin).
 */
export function zerlegerFaecher(v0 = WAFFEN_TYP.zerleger.v0) {
  const T = WAFFEN_TYP.zerleger.teil, s = T.schritte, dt = 1 / 60;
  const zeit = (s[0] + s[s.length - 1]) / 2 * dt, vt = T.k * v0;
  return {
    zeit,
    vorlauf: vt * Math.cos(T.kegelAussen / 2 + T.kegelInnen / 2) * zeit,
    radius: vt * Math.sin(T.kegelAussen) * zeit,
    tiefe: vt * (s[s.length - 1] - s[0]) / 2 * dt,
  };
}

/** R40: Sorten-Nummern des Zerlegers (geschosse.sorte, Ereignis-`sorte`) und die Teilzahl je Granate (Grafik-Vorräte). */
export const SORTE_ZERLEGER = 7, SORTE_TEIL = 8;
export const TEILE_ANZAHL = WAFFEN_TYP.zerleger.teil.anzahl;

/** Wirkwerte der Sorte k (0..4, 8). WARUM live aus FLAK/WAFFEN_TYP gelesen: Tests und Labor stellen Werte zur Laufzeit um.
 *  Sorte 7 (Zerleger-Granate) detoniert nie — sie zerlegt sich (eigener Zweig in geschosseSchritt). */
const sorteVon = (k) => (k < 2 ? FLAK.sorte[k] : k < 4 ? FLAK.sorte[k - 2] : k === SORTE_TEIL ? WAFFEN_TYP.zerleger.sorte
  : k === SORTE_SCHROT ? WAFFEN_TYP.schrot.sorte : k === SORTE_BLASE ? FLAK_BLASE.sorte : WAFFEN_TYP.schwer.flak.sorte); // R41: Sorte 9, R42: 10
/** Schadensfaktor der Sorte (R41: Schrot 9 = 1, Wirkung steckt in WAFFEN_TYP.schrot.sorte): Gatling-Granaten (2/3) schwächer, sonst 1 (× 1 ist in Gleitkomma exakt → Prüfstand bitgleich). */
const faktorVon = (k) => (k === 2 || k === 3 ? WAFFEN_TYP.flak.schadenFaktor : 1);
/** Größe der Detonation für die Grafik (Ereignisfeld gewicht): Gatling klein, Großgranate groß. WARUM: ~3× mehr
 *  Detonationen dürfen das Rauch-/Glut-Budget der Grafik nicht sprengen (Wolken je Detonation ∝ gewicht). */
const gewichtVon = (k) => (k === 2 || k === 3 ? 0.35 : k === 4 ? 2.2 : k === SORTE_TEIL ? WAFFEN_TYP.zerleger.gewicht
  : k === SORTE_SCHROT ? WAFFEN_TYP.schrot.gewicht : k === SORTE_BLASE ? FLAK_BLASE.gewicht : 1);
const PANZER = 5;
const WUCHT = 6; // R37: Gatling-Vollgeschoss (Munition NORMAL)

const ZWEI_PI = Math.PI * 2;
const umbruch = (w) => w - ZWEI_PI * Math.floor((w + Math.PI) / ZWEI_PI); // → [−π, π)

/** Ereignisliste mit festem Objektvorrat: leeren() + neu() statt push({…}). */
function ereignisListe(n, bauer) {
  const liste = [];
  const vorrat = Array.from({ length: n }, bauer);
  liste.leeren = () => { liste.length = 0; };
  liste.neu = () => {
    if (liste.length >= vorrat.length) vorrat.push(bauer()); // Notfall: einmalig wachsen statt Ereignis verlieren
    const e = vorrat[liste.length]; liste.push(e); return e;
  };
  return liste;
}
const v3 = () => ({ x: 0, y: 0, z: 0 });

/** v um Quaternion q drehen (wie THREE.Vector3.applyQuaternion), Ergebnis in aus. Keine neuen Objekte. */
function drehe(q, x, y, z, aus) {
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  aus.x = x + qw * tx + qy * tz - qz * ty;
  aus.y = y + qw * ty + qz * tx - qx * tz;
  aus.z = z + qw * tz + qx * ty - qy * tx;
  return aus;
}
/** Turm-Rahmen → Schiff (nur Drehung): unten montiert (rotation.z = π) heißt (x, y, z) → (−x, −y, z) (turm.js). */
function turmZuSchiff(l, x, y, z, aus) {
  if (l.oben === false) { aus.x = -x; aus.y = -y; } else { aus.x = x; aus.y = y; }
  aus.z = z; return aus;
}

/** R41: Volumen der Blase um die Rumpfkugeln k (Float64Array [x, y, z, r]*) als Tabelle V[j] = Volumen mit
 *  0 ≤ Rumpfabstand ≤ j · schritt (m³), j = 0 … H / schritt. Gitter mit Zellweite c (Zellmitten, kein Zufall).
 *  WARUM Tabelle: die Zündabstände der Schrot-Kugeln sollen die Blase gleichmäßig füllen — der Anteil einer Schale
 *  [h, h + dh] ist ihr Volumen, und das wächst je nach Rumpfform (lang: ~linear, weit draußen: ~h²). Einmal beim Erzeugen
 *  (Bollwerk ~15 ms), nur wenn ein Schrot-Turm und Rumpfkugeln da sind. */
export function schrotVolumen(k, H = SCHROT_RADIUS.max, schritt = 2, c = 10) {
  const nk = k.length / 4, nb = Math.ceil(H / schritt), V = new Float64Array(nb + 1);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let q = 0; q < nk; q++) {
    const r = k[q * 4 + 3] + H;
    x0 = Math.min(x0, k[q * 4] - r); x1 = Math.max(x1, k[q * 4] + r);
    y0 = Math.min(y0, k[q * 4 + 1] - r); y1 = Math.max(y1, k[q * 4 + 1] + r);
    z0 = Math.min(z0, k[q * 4 + 2] - r); z1 = Math.max(z1, k[q * 4 + 2] + r);
  }
  const zelle = c * c * c;
  for (let x = x0 + c / 2; x < x1; x += c) for (let y = y0 + c / 2; y < y1; y += c) for (let z = z0 + c / 2; z < z1; z += c) {
    let h = Infinity;
    for (let q = 0; q < nk; q++) {
      const a = Math.hypot(x - k[q * 4], y - k[q * 4 + 1], z - k[q * 4 + 2]) - k[q * 4 + 3];
      if (a < h) h = a;
    }
    if (h < 0 || h > H) continue;
    V[Math.min(nb, Math.ceil(h / schritt))] += zelle;
  }
  for (let j = 1; j <= nb; j++) V[j] += V[j - 1];
  return V;
}

export function erstelleFlak({ startwert = 303, lafetten = LAFETTEN, schiff = null, vorrat = null } = {}) {
  // WARUM ein eigener Schalter: jede Schiffs-Regel (Granate in Grenzen klemmen, Schwenk-Schutz) ändert die Zufalls- bzw.
  // Bahnfolge — der Prüfstand muss ohne `schiff` bitgleich zu R13 bleiben.
  const amSchiff = !!schiff;
  const hindernisse = schiff?.hindernisse ?? lafetten;
  const schiffMitte = schiff?.mitte ?? { x: 0, y: 0, z: 0 };
  const mindestAbstand = schiff?.mindestAbstand ?? FLAK.mindestAbstandSchiff;
  // WARUM größere Vorräte am Schiff: 14 Flaktürme × 10 Schuss/s × ~2 s Flug ≈ 280 Granaten > 256; Splitter 140/s × 0,9 s.
  // Der Prüfstand behält seine Größen (die Platzwahl geht in die Prüfsumme ein).
  // R40: vorrat.geschosse/.splitter (Labor mit allen Typen) — fehlt → wie bisher
  const N = vorrat?.geschosse ?? (amSchiff ? (schiff.poolGeschosse ?? FLAK.poolGeschosseSchiff) : FLAK.poolGeschosse);
  const geschosse = {
    max: N, anzahlAktiv: 0, verworfen: 0,
    abstandVerlaengert: 0, // Granaten, deren Zünder der Mindestabstand zur Schiffsmitte verlängert hat (R14, nur Zähler)
    unterSperre: 0, // Granaten, die der Sperr-Schutz auf den Mindest-Nick angehoben hat (R12, nur Zähler)
    einschlaege: 0, // Panzergranaten-Treffer seit dem Start (R23, nur Zähler)
    wuchtTreffer: 0, wuchtVoll: 0, // R37: Treffer der Vollgeschosse · Schritte mit vollem Raster (Notfall: alle Ziele)
    gedeckelt: 0, // Schüsse, deren Streuung (quer oder längs) der Deckel gekürzt hat (R10: stumme Kürzung sichtbar machen)
    streu: new Float32Array(N), // benutzte Streuung je Granate (m), geht ans Detonations-Ereignis
    // sorte (R23; bis R22 „sperr“ 0/1): 0 Ziel, 1 Sperr, 2/3 Gatling Ziel/Sperr, 4 Großgranate, 5 Panzergranate
    aktiv: new Uint8Array(N), turm: new Uint8Array(N), sorte: new Uint8Array(N),
    leucht: new Uint8Array(N), // 1 = Leuchtspur-Granate (beim Abschuss festgelegt)
    anzahlLeucht: 0,
    pos: new Float64Array(N * 3), vorPos: new Float64Array(N * 3), vel: new Float64Array(N * 3),
    alter: new Uint16Array(N),  // Schritte seit dem Abschuss (Grafik: Leuchtspur wächst aus der Mündung)
    rest: new Uint16Array(N),   // Schritte bis zum Zeitzünder
    // Anteil des letzten Schritts bis zum Zünden (0..1]. WARUM: ganze Schritte wären bei 1000 m/s ±8 m ungenau;
    // so bleibt der Zähler ganzzahlig (Gleichlauf) und der Detonationsort trotzdem genau.
    bruch: new Float64Array(N),
    // R40: Granaten-Kennung (Teile erben die ihrer Zerleger-Granate) · Restzeit bis zum Zünder (s, nur Anzeige) ·
    // Fächer-Drehwinkel der Zerleger-Granate (1 Zufallswert je Granate, beim Abschuss gezogen)
    gruppe: new Uint32Array(N), zuender: new Float32Array(N), phase: new Float64Array(N),
    zerlegungen: 0, teile: 0, teileVerworfen: 0, teilAbstand: 0, // R40 Zähler (nur Anzeige/Prüfung)
    // R41: Schrot-Kugeln seit Start · Ladungen · Kugeln ohne Zündort im Band (Strahlsuche erfolglos, nicht verschossen)
    schrot: 0, schrotLadungen: 0, schrotOhneBand: 0,
  };
  let gruppeZaehler = 0; // R40: fortlaufende Granaten-Kennung (nicht in der Prüfsumme)
  geschosse.sperr = geschosse.sorte; // alter Name (R22), gleiche Werte 0/1 auf dem Prüfstand
  const ereignisse = {
    // turmIndex = Platz in tuerme[] (Grafik-Felder), turmId = Schiffs-Turm-id. vorPos = Mündung im vorigen Rahmen
    // (= pos ohne Rahmen), richtung = Rohrrichtung in Welt (ohne Schiffstempo), vel = Schiffstempo (Blitz/Rauch treiben mit).
    // sorte (R23) = Granatsorte (siehe WAFFEN_TYP) — die Grafik wählt danach Blitz und Wolke
    // R41: kugeln = Geschosse dieses Schusses (Schrot-Ladung 1…WAFFEN_TYP.schrot.kugeln, sonst 1), radius = Blasenradius
    // (m, nur Schrot, sonst 0)
    schuesse: ereignisListe(FLAK.vorratEreignisse, () => ({ turmId: 0, turmIndex: 0, rohr: 0, sorte: 0, pos: v3(), vorPos: v3(), richtung: v3(), vel: v3(), kugeln: 1, radius: 0 })),
    // R40: vel = Geschosstempo beim Zünden (Welt), gruppe = Granaten-Kennung (Teile einer Zerleger-Granate gleich)
    detonationen: ereignisListe(FLAK.vorratEreignisse, () => ({ quelle: v3(), pos: v3(), radius: FLAK.sorte[1].wirkRadius, art: 'zeit', streu: 0, sorte: 1, gewicht: 1, vel: v3(), gruppe: 0 })),
    // R40: Zerlegung einer Zerleger-Granate: pos = Zerlegepunkt, richtung = Flugrichtung (Einheit), vel = Granatentempo
    // (Welt), turmIndex/turmId wie beim Schuss, gruppe = Kennung ihrer Teile. phase/bruch nur intern (Teile anlegen).
    zerlegungen: ereignisListe(16, () => ({ pos: v3(), richtung: v3(), vel: v3(), turmIndex: 0, turmId: 0, gruppe: 0, phase: 0, bruch: 1 })),
    treffer: ereignisListe(FLAK.vorratEreignisse, () => ({ zielId: 0, schaden: 0, pos: v3() })),
    // Panzergranaten-Treffer (R23, E2): pos = Einschlagort (Welt), richtung = Flugrichtung (Einheit, Welt)
    // R37: sorte 5 Panzergranate | 6 Gatling-Vollgeschoss (die Grafik dünnt die Funken der 6 aus)
    einschlaege: ereignisListe(32, () => ({ zielId: 0, sorte: PANZER, pos: v3(), richtung: v3() })),
  };
  // R40 (E-R40-2): Gatling am Schiff = jeder typ 'flak' (E2, R23); ohne Schiff nur Lafetten mit `gatling: true`
  // (Labor-Gatling) — WARUM: LAFETTEN (Prüfstand) bleibt der alte Zwilling, bitgleich.
  // R41: 'schrot' eigener Typ (WARUM ausdrücklich: alles Unbekannte wird 'flak' und am Schiff damit Gatling)
  const typVon = (l) => (l.typ === 'schwer' ? 'schwer' : l.typ === 'zerleger' ? 'zerleger' : l.typ === 'schrot' ? 'schrot' : 'flak');
  const tuerme = lafetten.map((l, index) => ({
    id: l.id, index, lafette: l, typ: typVon(l), gatling: typVon(l) === 'flak' && (amSchiff || !!l.gatling),
    gier: 0, nick: 0, vorGier: 0, vorNick: 0, sollGier: 0, sollNick: 0,
    imBereich: false, ausgerichtet: false, bereit: true, gesperrt: false,
    v0: FLAK.v0, reichweite: FLAK.reichweite, muendung: v3(), muendungWelt: v3(),
    richtGeschw: FLAK.richtGeschw.slice(), streuung: FLAK.streuung, leuchtZaehler: 0,
    abklingen: 0, rohr: 0, schuesse: 0, rnd: null, rumpf: null,
    // R23: geladene Munition, Nachladen (Rest in Schritten, Ziel, Anteil 0..1), Gatling-Drehzahl + Schusskonto
    munition: 'flak', nachladeRest: 0, nachladeZiel: 'flak', nachladen: 0, spin: 0, konto: 0,
    // R37: Gatling-Munition (geladen 'flak' | 'normal'), Wechsel-Rest in Schritten, Anteil 1 → 0 (Grafik/Anzeige)
    gMunition: 'flak', gWechselRest: 0, gWechsel: 0,
  }));
  // R37: gewählte Gatling-Munition (setzeGatlingMunition). WARUM eigenes Feld statt befehle[i].munition: das Feld
  // belegen KI (turmziel: Gatling → 'flak') und Hand-Befehl für die Hauptbatterie — die Wahl würde Schritt für Schritt
  // überschrieben. So gilt sie für alle Gatlings, egal wer zielt (KI, Zuweisung, Hand).
  let gatlingWahl = 'flak';
  /** v0/Reichweite/Richttempo zur geladenen Munition (R23). Prüfstand-Zwilling: FLAK-Werte wie bisher. */
  function ladeWerte(t) {
    if (t.typ === 'schwer') {
      const M = WAFFEN_TYP.schwer[t.munition];
      // R34: die Großgranate wächst mit der Flak-Reichweite (3000 · rw / 2500 — beim Standard exakt 3000), die
      // Panzergranate nicht (Direktfeuer ohne Zünder)
      t.v0 = M.v0; t.reichweite = t.munition === 'flak' ? M.reichweite * einstellung.reichweite / FLAK_REICHWEITE.standard : M.reichweite;
      t.richtGeschw[0] = WAFFEN_TYP.schwer.richtGeschw[0]; t.richtGeschw[1] = WAFFEN_TYP.schwer.richtGeschw[1];
    } else if (t.typ === 'zerleger') {
      // R40: Zerleger — eigenes v0 und Richttempo, Reichweite = eingestellte Flak-Reichweite (Regler gilt)
      const Z = WAFFEN_TYP.zerleger;
      t.v0 = Z.v0; t.reichweite = einstellung.reichweite;
      t.richtGeschw[0] = Z.richtGeschw[0]; t.richtGeschw[1] = Z.richtGeschw[1];
    } else if (t.typ === 'schrot') {
      // R41: Schrot — eigenes v0/Richttempo; reichweite nur Anzeige (= größter Blasenradius): der Befehls-punkt ist
      // eine Richtung, die Waffe prüft keine Entfernung
      const S = WAFFEN_TYP.schrot;
      t.v0 = S.v0; t.reichweite = SCHROT_RADIUS.max;
      t.richtGeschw[0] = S.richtGeschw[0]; t.richtGeschw[1] = S.richtGeschw[1];
    } else { t.v0 = t.gatling ? WAFFEN_TYP.flak.v0 : FLAK.v0; t.reichweite = einstellung.reichweite; }
  }
  let zeiger = 0, schrittNr = 0;
  const NS = vorrat?.splitter ?? (amSchiff ? (schiff.poolSplitter ?? FLAK.poolSplitterSchiff) : FLAK.poolSplitter);
  // ueberschrieben (R40): lebende Wolken, die der volle Ring ersetzt hat (stiller Schadensverlust → Vorrat zu klein)
  // R41: Rumpfkugeln (Schiffs-Lokal) für die Schrot-Blase, Volumen-Tabelle, Standard-Radius des Schiffs
  const schrotDa = tuerme.some((t) => t.typ === 'schrot');
  const rk = amSchiff && schiff.kugeln?.length ? Float64Array.from(schiff.kugeln.flatMap((k) => [k.x, k.y, k.z, k.r])) : null;
  // R42: let — die Explosions-Blase baut die Tabelle beim ersten Einschalten auch ohne Schrot-Turm (einmal ~15 ms)
  const VOL_SCHRITT = 2;
  let volTab = schrotDa && rk ? schrotVolumen(rk, SCHROT_RADIUS.max, VOL_SCHRITT) : null;
  const schrotStandard = schrotRadiusWert(schiff?.schrotRadius);
  const splitter = { max: NS, anzahlAktiv: 0, pos: new Float64Array(NS * 3), rest: new Uint16Array(NS), sorte: new Uint8Array(NS), zeiger: 0, ueberschrieben: 0 };
  // Montage-Rahmen (R14): Lage des Schiffs nach dem Schiffsschritt + die des vorigen Schritts (Interpolation der Granaten)
  const rahmen = { aktiv: false, pos: v3(), rot: { x: 0, y: 0, z: 0, w: 1 }, vel: v3(), vorPos: v3(), vorRot: { x: 0, y: 0, z: 0, w: 1 } };
  // R42 Explosions-Blase: Einstellung (setzeBlase) + Zähler, NUR hier (nicht in Feldern, die gefecht.zaehler speisen —
  // tests/gefecht.mjs hasht deren Schlüssel). volumen = Bandvolumen (m³), proSekunde = Soll-Explosionen/s (vor Deckel).
  // gezuendet/gedeckelt/verworfen: Explosionen seit Start · vom Deckel (je Schritt, Splitter-Reserve, belegter Ringplatz)
  // gestrichen · ohne Zündort nach FLAK_BLASE.versuche Ziehungen · lebende Wolken im eigenen Ring. Eigener Zufallsstrom.
  // R46: aufbauZeit (s, Regler) · korridore = Korridore mit Stärke > 0 · korridorListe = feste Plätze (Lesefeld für Tests/HUD,
  // in place aktualisiert): { aktiv (Platz belegt), staerke 0..1, front (m Rumpfabstand, äußere Grenze der Zündorte),
  // x, y, z (Achse, Schiffs-Lokal, Einheitsvektor) } · korridorVoll = Gefahren, die keinen freien Platz mehr fanden.
  const KM = FLAK_BLASE.korridor.max;
  const blase = { an: false, radius: FLAK_BLASE.radius.standard, dichte: FLAK_BLASE.dichte.standard, aufbauZeit: FLAK_BLASE.aufbau.standard,
    volumen: 0, proSekunde: 0, gezuendet: 0, gedeckelt: 0, verworfen: 0, wolken: 0, gefahren: 0, korridore: 0, korridorVoll: 0,
    korridorListe: Array.from({ length: KM }, () => ({ aktiv: false, staerke: 0, front: FLAK_BLASE.innen, x: 0, y: 0, z: 1 })) };
  // R43: Gefahrenrichtungen dieses Schritts (Schiffs-Lokal, Einheitsvektoren) + Gewichte; gefahrIq = Rückdrehung.
  // R46: zi = Index des Ziels in `ziele` (Kennung über die Schritte), k = zugeordneter Korridor
  const gefahr = { n: 0, dir: new Float64Array(FLAK_BLASE.gefahr.max * 3), w: new Float64Array(FLAK_BLASE.gefahr.max),
    zi: new Int32Array(FLAK_BLASE.gefahr.max), k: new Int8Array(FLAK_BLASE.gefahr.max), summe: 0 };
  const gefahrIq = { x: 0, y: 0, z: 0, w: 1 };
  const NB = FLAK_BLASE.ring, blaseRing = { pos: new Float64Array(NB * 3), rest: new Uint16Array(NB), zeiger: 0 };
  // R46: takt = Blasen-Schritte · stempel/zuord je Ziel-Index: in welchem takt welchem Korridor zugeordnet (wächst nur,
  // wenn `ziele` länger wird — keine Allokation im laufenden Gefecht) · kx/ky/kz/kw = Achsen-Summe je Korridor dieses
  // Schritts · kn = Gefahren je Korridor · rate = Explosionen/s je Korridor · tBasis = größter Abstand Mitte → Rumpfoberfläche
  const blaseIntern = { rnd: null, konto: 0, kasten: new Float64Array(6), kastenR: -1, tBasis: -1,
    kugeln: rk ?? Float64Array.from([schiffMitte.x, schiffMitte.y, schiffMitte.z, 0]),
    takt: 0, stempel: new Int32Array(0), zuord: new Int8Array(0),
    kx: new Float64Array(KM), ky: new Float64Array(KM), kz: new Float64Array(KM), kw: new Float64Array(KM), kn: new Int16Array(KM),
    rate: new Float64Array(KM), cosK: Math.cos(FLAK_BLASE.gefahr.kegel * Math.PI / 180) };
  // Nachbar-Sperrzonen je Turm: { gier, halb, nickMin } aus der Hindernis-Tabelle (einmal berechnet). Am Schiff (R14) nur
  // Nachbarn auf derselben Rumpfseite (die andere Seite verdeckt der Rumpf), Lage im Turm-Rahmen (unten: x gespiegelt),
  // Höhe aus Größe, Sockel und Fußhöhe des Nachbarn. WARUM die Umrechnung über Differenzen zum Bezug (s 1, Sockel 1,4):
  // auf dem Prüfstand ergeben sich exakt die alten Zahlen (1,4 + 3,8 wäre 5,199999… statt 5,2 → nicht mehr bitgleich).
  for (const t of tuerme) {
    const l = t.lafette, sx = l.oben === false ? -1 : 1;
    t.sperrzonen = [];
    for (const n of hindernisse) {
      if (n === l || (n.id === l.id && n.x === l.x && n.z === l.z)) continue;
      if ((n.oben === false) !== (l.oben === false)) continue;
      const dx = (n.x - l.x) * sx, dz = n.z - l.z, d = Math.hypot(dx, dz);
      if (d > FLAK.nachbarWeite) continue;
      const ns = n.s ?? 1, fuss = l.oben === false ? l.y - n.y : n.y - l.y; // Fuß des Nachbarn „vom Rumpf weg“
      const hoehe = FLAK.nachbarHoehe + ((n.sockel ?? FLAK.nachbarBezugSockel) - FLAK.nachbarBezugSockel) + (ns - 1) * FLAK.nachbarKranzJeS + fuss;
      const frei = Math.max(1, d - l.zapfen.z - TURM.fussR * ns); // waagrecht vom Zapfen bis zur Hülle des Nachbarn
      t.sperrzonen.push({ gier: Math.atan2(dx, dz), halb: Math.atan2(FLAK.nachbarHuelle * ns, d),
        nickMin: Math.atan2(hoehe - l.zapfen.y, frei) });
    }
    // Rumpf-Sperre (R14, Entscheidung 4): Mindest-Nick je Gier-Sektor im Turm-Rahmen, von schiff.rumpf geliefert
    if (amSchiff && schiff.rumpf) { const r = schiff.rumpf(l); t.rumpf = r ? Float64Array.from(r.nick ?? r) : null; }
  }
  /** Mindest-Nick für Gier g (−∞ = keine Sperre): Nachbar-Sperrzonen und (am Schiff) Rumpf-Sektoren. */
  function sperrNick(t, g) {
    let m = -Infinity;
    for (const z of t.sperrzonen) if (Math.abs(umbruch(g - z.gier)) < z.halb && z.nickMin > m) m = z.nickMin;
    const R = t.rumpf;
    if (R) {
      const n = R.length; let k = Math.floor((umbruch(g) + Math.PI) / ZWEI_PI * n);
      k = k < 0 ? 0 : k >= n ? n - 1 : k;
      if (R[k] > m) m = R[k];
    }
    return m;
  }
  /** Kann Turm i (Index in tuerme) die Richtung (gier, nick) im Turm-Rahmen erreichen und dort feuern? (für die Turm-KI) */
  function erreichbar(i, gier, nick) {
    const t = tuerme[i]; if (!t) return false;
    const l = t.lafette;
    if (l.gier[1] < Math.PI - 1e-6 && Math.abs(umbruch(gier - l.gier[0])) > l.gier[1]) return false;
    if (nick < l.nick[0] || nick > l.nick[1]) return false;
    return nick >= sperrNick(t, gier);
  }
  /** Montage-Rahmen des Schiffs setzen (je Schritt nach dem Schiffsschritt). null → Prüfstand (Turm-Rahmen = Welt). */
  function setzeRahmen(r) {
    if (!r) { rahmen.aktiv = false; return; }
    const war = rahmen.aktiv, q = rahmen.aktiv ? rahmen : r;
    rahmen.vorPos.x = q.pos.x; rahmen.vorPos.y = q.pos.y; rahmen.vorPos.z = q.pos.z;
    rahmen.vorRot.x = q.rot.x; rahmen.vorRot.y = q.rot.y; rahmen.vorRot.z = q.rot.z; rahmen.vorRot.w = q.rot.w;
    rahmen.pos.x = r.pos.x; rahmen.pos.y = r.pos.y; rahmen.pos.z = r.pos.z;
    rahmen.rot.x = r.rot.x; rahmen.rot.y = r.rot.y; rahmen.rot.z = r.rot.z; rahmen.rot.w = r.rot.w;
    rahmen.vel.x = r.vel?.x ?? 0; rahmen.vel.y = r.vel?.y ?? 0; rahmen.vel.z = r.vel?.z ?? 0;
    rahmen.aktiv = true;
    if (!war) for (const t of tuerme) weltMuendung(t);
  }
  /** t.muendung (lokal) → t.muendungWelt (ohne Rahmen: Kopie). */
  function weltMuendung(t) {
    const m = t.muendung, w = t.muendungWelt;
    if (!rahmen.aktiv) { w.x = m.x; w.y = m.y; w.z = m.z; return; }
    drehe(rahmen.rot, m.x, m.y, m.z, w); w.x += rahmen.pos.x; w.y += rahmen.pos.y; w.z += rahmen.pos.z;
  }
  const MITTE = []; // Mitte zwischen den Rohren je Lafette (einmal angelegt)
  // Eingestellte Deckel (R11). WARUM an der Instanz statt in FLAK: zwei Flak-Instanzen (Tests, später Koop) dürfen sich nicht
  // gegenseitig umstellen; ohne einstellen() gelten die FLAK-Werte (bitgleich zu R10).
  // R34: reichweite (m) — nur über setzeReichweite() (Stationsbefehl), NICHT über einstellen() (Labor-Regler je Takt)
  const einstellung = { deckelQuer: FLAK.deckelQuer, deckelTiefe: FLAK.deckelTiefe, reichweite: FLAK_REICHWEITE.standard };
  /** Regler übernehmen (je Takt erlaubt, keine neuen Objekte): fehlt/NaN → Standard, sonst in [min, max] geklemmt. */
  function einstellen(waffe) {
    for (const k in WAFFEN_REGLER) {
      const R = WAFFEN_REGLER[k], w = waffe ? waffe[k] : undefined;
      einstellung[k] = Number.isFinite(w) ? Math.min(R.max, Math.max(R.min, w)) : R.standard;
    }
  }

  /** R34: Flak-Reichweite setzen (m, geklemmt wie reichweiteWert). Gleiche Zahl → nichts (je Schritt aufrufbar). */
  function setzeReichweite(m) {
    const rw = reichweiteWert({ reichweite: m });
    if (rw === einstellung.reichweite) return;
    einstellung.reichweite = rw;
    for (const t of tuerme) ladeWerte(t);
  }

  /** R37: Gatling-Munition wählen ('flak' | 'normal', sonst nichts). Je Schritt aufrufbar; gleiche Wahl = nichts.
   *  Die Türme legen in gatlingSchritt um (WAFFEN_TYP.flak.normal.wechsel s ohne Feuer). */
  function setzeGatlingMunition(m) { if (m === 'flak' || m === 'normal') gatlingWahl = m; }

  function zuruecksetzen() {
    gatlingWahl = 'flak'; wuchtAktiv = 0; wuchtVmax = 0; rasterVoll = false; rKopf.fill(-1); // R37
    geschosse.aktiv.fill(0); geschosse.anzahlAktiv = 0; geschosse.verworfen = 0; geschosse.leucht.fill(0); geschosse.anzahlLeucht = 0;
    geschosse.gedeckelt = 0; geschosse.einschlaege = 0; geschosse.wuchtTreffer = 0; geschosse.wuchtVoll = 0; geschosse.unterSperre = 0; geschosse.abstandVerlaengert = 0; geschosse.streu.fill(0);
    // WARUM auch die inaktiven Plätze (Pflege R22): Neustart = frische Instanz bis ins letzte Feld (Koop: Host und Gast
    // starten neu und vergleichen Zustände) — gelesen werden sie nur hinter `aktiv`, aber Prüfungen sehen sie.
    geschosse.turm.fill(0); geschosse.sorte.fill(0); geschosse.alter.fill(0); geschosse.rest.fill(0); geschosse.bruch.fill(0);
    geschosse.pos.fill(0); geschosse.vorPos.fill(0); geschosse.vel.fill(0);
    geschosse.gruppe.fill(0); geschosse.zuender.fill(0); geschosse.phase.fill(0); gruppeZaehler = 0; // R40
    geschosse.zerlegungen = geschosse.teile = geschosse.teileVerworfen = geschosse.teilAbstand = 0;
    geschosse.schrot = geschosse.schrotLadungen = geschosse.schrotOhneBand = 0; // R41
    rahmen.aktiv = false; // die Gefecht-Welt setzt ihn im nächsten Schritt neu
    for (const v of [rahmen.pos, rahmen.vel, rahmen.vorPos]) v.x = v.y = v.z = 0;
    for (const q of [rahmen.rot, rahmen.vorRot]) { q.x = q.y = q.z = 0; q.w = 1; }
    einstellung.deckelQuer = FLAK.deckelQuer; einstellung.deckelTiefe = FLAK.deckelTiefe; // Umschalter mit zurücksetzen (Lehre R8)
    einstellung.reichweite = FLAK_REICHWEITE.standard; // R34, vor ladeWerte()
    splitter.rest.fill(0); splitter.anzahlAktiv = 0; splitter.zeiger = 0; splitter.pos.fill(0); splitter.sorte.fill(0); splitter.ueberschrieben = 0;
    zeiger = 0; schrittNr = 0;
    // R42: Blase aus, Standardwerte, Zufall/Konto/Zähler frisch (Neustart = frisch, Lehre R22)
    blase.an = false; blase.radius = FLAK_BLASE.radius.standard; blase.dichte = FLAK_BLASE.dichte.standard;
    blase.gezuendet = blase.gedeckelt = blase.verworfen = blase.wolken = 0; blaseRechnen();
    blase.aufbauZeit = FLAK_BLASE.aufbau.standard; blase.gefahren = blase.korridorVoll = 0; korridoreLeeren(); // R46
    blaseRing.pos.fill(0); blaseRing.rest.fill(0); blaseRing.zeiger = 0;
    blaseIntern.rnd = zufall((startwert ^ 0x5b1a5e42) >>> 0); blaseIntern.konto = 0; blaseIntern.kastenR = -1;
    blaseIntern.takt = 0; blaseIntern.stempel.fill(-10); blaseIntern.zuord.fill(-1); // R46
    for (const t of tuerme) {
      t.leuchtZaehler = 0; // Umschalter mit zurücksetzen (Befund Prüfer R8)
      t.munition = t.nachladeZiel = 'flak'; t.nachladeRest = 0; t.nachladen = 0; t.spin = 0; t.konto = 0; // R23
      t.gMunition = 'flak'; t.gWechselRest = 0; t.gWechsel = 0; // R37
      ladeWerte(t); // v0 (Prüfstand: FLAK.v0 wie bisher), Reichweite, Richttempo der Hauptbatterie
      t.gier = t.vorGier = t.sollGier = t.lafette.gier[0];
      t.nick = t.vorNick = t.sollNick = 0.2;
      t.imBereich = t.ausgerichtet = t.gesperrt = false; t.bereit = true;
      t.abklingen = 0; t.rohr = 0; t.schuesse = 0;
      t.rnd = zufall((startwert + t.id * 7919) >>> 0);
      muendungLokal(t, -1, t.muendung); weltMuendung(t);
    }
    ereignisse.schuesse.leeren(); ereignisse.detonationen.leeren(); ereignisse.treffer.leeren(); ereignisse.einschlaege.leeren();
    ereignisse.zerlegungen.leeren(); // R40
  }

  /** Mündung in Montage-Koord. (Prüfstand = Welt, am Schiff = Schiffs-Lokal; rohr −1 = Mitte zwischen beiden Rohren).
   *  Kette wie bauteile.js turm(); unten montiert: Turm-Rahmen (x, y, z) → (−x, −y, z). */
  const tv = v3();
  function muendungLokal(t, rohr, aus) {
    const l = t.lafette, sg = Math.sin(t.gier), cg = Math.cos(t.gier), sn = Math.sin(t.nick), cn = Math.cos(t.nick);
    const m = rohr < 0 ? MITTE[l.id] ??= { x: 0, z: l.muendungen[0].z } : l.muendungen[rohr];
    // Wiege: (m.x, mz·sin n, mz·cos n), dann Zapfen-Versatz, dann um Y gedreht (gier)
    const a = m.x, b = l.zapfen.y + m.z * sn, c = l.zapfen.z + m.z * cn;
    if (l.oben !== false) { aus.x = l.x + a * cg + c * sg; aus.y = l.y + b; aus.z = l.z - a * sg + c * cg; return aus; }
    turmZuSchiff(l, a * cg + c * sg, b, -a * sg + c * cg, tv);
    aus.x = l.x + tv.x; aus.y = l.y + tv.y; aus.z = l.z + tv.z;
    return aus;
  }

  // ---------- Detonation: Schaden mit Abfall auf alle aktiven Ziele ----------
  /** Panzerung (R23, E2): ziel.panzer 0..1 mindert Detonations- und Splitterschaden. Fehlt/0 → Wert unverändert. */
  const gepanzert = (ziel, schaden) => (ziel.panzer > 0 ? schaden * (1 - Math.min(1, ziel.panzer)) : schaden);
  /** gi = Index des zündenden Geschosses (R40: Ereignis-vel und -gruppe). */
  function detoniere(x, y, z, art, ziele, sorte, streu, gi) {
    const S = sorteVon(sorte), W = S.wirkRadius, V = S.vollRadius, fk = faktorVon(sorte);
    const d = ereignisse.detonationen.neu();
    d.pos.x = x; d.pos.y = y; d.pos.z = z; d.radius = W; d.art = art; d.streu = streu; d.sorte = sorte; d.gewicht = gewichtVon(sorte);
    if (gi >= 0) {
      const gj = gi * 3;
      d.vel.x = geschosse.vel[gj]; d.vel.y = geschosse.vel[gj + 1]; d.vel.z = geschosse.vel[gj + 2]; d.gruppe = geschosse.gruppe[gi];
    } else { // R42 Blase: kein Geschoss → die Wolke treibt mit dem Schiff, eigene Kennung je Detonation
      d.vel.x = rahmen.vel.x; d.vel.y = rahmen.vel.y; d.vel.z = rahmen.vel.z;
      gruppeZaehler = (gruppeZaehler + 1) >>> 0; d.gruppe = gruppeZaehler;
    }
    for (let k = 0; k < ziele.length; k++) {
      const ziel = ziele[k];
      if (!ziel.aktiv) continue;
      const ab = Math.max(0, Math.hypot(ziel.pos.x - x, ziel.pos.y - y, ziel.pos.z - z) - ziel.r);
      if (ab >= W) continue;
      const f = ab <= V ? 1 : (1 - (ab - V) / (W - V)) ** 2; // voll bis V, dann quadratisch auf 0 am Wirkradius
      treffe(ziel, gepanzert(ziel, S.schaden * fk * f));
    }
    if (gi < 0) { // R42 Blase: eigener Ring (blasenSchritt hat den Platz frei geprüft)
      const b = blaseRing.zeiger; blaseRing.zeiger = (b + 1) % NB; blase.wolken++;
      blaseRing.pos[b * 3] = x; blaseRing.pos[b * 3 + 1] = y; blaseRing.pos[b * 3 + 2] = z; blaseRing.rest[b] = S.splitterDauer;
      return;
    }
    // Splitterwolke: Ring fester Größe, ist er voll, wird die älteste ersetzt (deterministisch)
    const i = splitter.zeiger; splitter.zeiger = (i + 1) % NS;
    if (splitter.rest[i] === 0) splitter.anzahlAktiv++; else splitter.ueberschrieben++;
    splitter.pos[i * 3] = x; splitter.pos[i * 3 + 1] = y; splitter.pos[i * 3 + 2] = z;
    splitter.sorte[i] = sorte; splitter.rest[i] = S.splitterDauer;
  }

  /** Höchstens EIN Treffer-Ereignis je Ziel und Schritt (Schaden summiert). */
  function treffe(ziel, schaden) {
    const liste = ereignisse.treffer;
    for (let k = 0; k < liste.length; k++) if (liste[k].zielId === ziel.id) { liste[k].schaden += schaden; return; }
    const tr = liste.neu();
    tr.zielId = ziel.id; tr.schaden = schaden; tr.pos.x = ziel.pos.x; tr.pos.y = ziel.pos.y; tr.pos.z = ziel.pos.z;
  }

  /** Splitterwolken wirken nach: Schaden/s im Radius, linear mit dem Alter abnehmend. Vor den neuen Detonationen. */
  function splitterSchritt(dt, ziele) {
    if (!splitter.anzahlAktiv) return;
    for (let i = 0; i < NS; i++) {
      if (!splitter.rest[i]) continue;
      const so = splitter.sorte[i], S = sorteVon(so), R = S.splitterRadius, fk = faktorVon(so);
      const staerke = splitter.rest[i] / S.splitterDauer; // 1 → 0
      const sx = splitter.pos[i * 3], sy = splitter.pos[i * 3 + 1], sz = splitter.pos[i * 3 + 2];
      for (let k = 0; k < ziele.length; k++) {
        const ziel = ziele[k];
        if (!ziel.aktiv) continue;
        const ab = Math.hypot(ziel.pos.x - sx, ziel.pos.y - sy, ziel.pos.z - sz) - ziel.r;
        if (ab < R) treffe(ziel, gepanzert(ziel, S.splitterDps * fk * staerke * dt * (1 - Math.max(0, ab) / R * 0.5)));
      }
      if (--splitter.rest[i] === 0) splitter.anzahlAktiv--;
    }
  }

  // ---------- Geschosse bewegen, Zünder ----------
  function geschosseSchritt(dt, ziele) {
    const { aktiv, pos, vorPos, vel, alter, rest } = geschosse;
    for (let i = 0; i < N; i++) {
      if (!aktiv[i]) continue;
      const j = i * 3;
      const x0 = pos[j], y0 = pos[j + 1], z0 = pos[j + 2];
      vorPos[j] = x0; vorPos[j + 1] = y0; vorPos[j + 2] = z0;
      const dx = vel[j] * dt, dy = vel[j + 1] * dt, dz = vel[j + 2] * dt;
      pos[j] = x0 + dx; pos[j + 1] = y0 + dy; pos[j + 2] = z0 + dz;
      alter[i]++;
      const so = geschosse.sorte[i];
      if (so === PANZER || so === WUCHT) { (so === WUCHT ? wuchtSchritt : panzerSchritt)(i, x0, y0, z0, dx, dy, dz, ziele); continue; }
      // Annäherungszünder (nur mit FLAK.annaeherung): Strecke in RELATIVBEWEGUNG gegen Kugel r + 12
      // (WARUM: ~17 m/Schritt → Punkttest tunnelt)
      let bestS = 2, bestZiel = -1;
      if (FLAK.annaeherung && alter[i] * dt * Math.hypot(vel[j], vel[j + 1], vel[j + 2]) > FLAK.scharfStrecke) {
        for (let k = 0; k < ziele.length; k++) {
          const zl = ziele[k];
          if (!zl.aktiv) continue;
          const vp = zl.vorPos ?? zl.pos;
          const ax = x0 - vp.x, ay = y0 - vp.y, az = z0 - vp.z;               // relativ am Schrittanfang
          const ex = pos[j] - zl.pos.x, ey = pos[j + 1] - zl.pos.y, ez = pos[j + 2] - zl.pos.z; // am Ende
          const ux = ex - ax, uy = ey - ay, uz = ez - az;
          const uu = ux * ux + uy * uy + uz * uz;
          let s = uu > 1e-9 ? -(ax * ux + ay * uy + az * uz) / uu : 0;
          s = s < 0 ? 0 : s > 1 ? 1 : s;
          const cx = ax + ux * s, cy = ay + uy * s, cz = az + uz * s;
          const rr = zl.r + FLAK.naheZuender;
          if (cx * cx + cy * cy + cz * cz <= rr * rr && s < bestS) { bestS = s; bestZiel = k; }
        }
      }
      if (bestZiel >= 0) {
        aktiv[i] = 0; geschosse.anzahlAktiv--; geschosse.anzahlLeucht -= geschosse.leucht[i];
        if (so === SORTE_ZERLEGER) zerlege(i, x0 + dx * bestS, y0 + dy * bestS, z0 + dz * bestS, bestS);
        else detoniere(x0 + dx * bestS, y0 + dy * bestS, z0 + dz * bestS, 'nah', ziele, so, geschosse.streu[i], i);
      } else if (--rest[i] === 0) {
        aktiv[i] = 0; geschosse.anzahlAktiv--; geschosse.anzahlLeucht -= geschosse.leucht[i];
        const b = geschosse.bruch[i]; // genauer Zündort innerhalb des letzten Schritts
        // R40: die Zerleger-Granate detoniert nicht, sie zerlegt sich (Teile entstehen NACH dieser Schleife)
        if (so === SORTE_ZERLEGER) zerlege(i, x0 + dx * b, y0 + dy * b, z0 + dz * b, b);
        else detoniere(x0 + dx * b, y0 + dy * b, z0 + dz * b, 'zeit', ziele, so, geschosse.streu[i], i);
      } else geschosse.zuender[i] = (rest[i] - 1 + geschosse.bruch[i]) * dt; // R40: Restzeit (Anzeige)
    }
  }

  // ---------- R40: Zerleger — Zerlegung merken, Teile nach der Geschoss-Schleife anlegen ----------
  /** Zerlegung der Granate i am Punkt (x, y, z); b = Anteil des Schritts bis dorthin (0..1]. Nur Ereignis — WARUM Teile
   *  erst später: ein freier Platz hinter i würde sonst noch in DIESEM Schritt bewegt (Reihenfolge-Fehler). */
  function zerlege(i, x, y, z, b) {
    const e = ereignisse.zerlegungen.neu(), j = i * 3;
    const vx = geschosse.vel[j], vy = geschosse.vel[j + 1], vz = geschosse.vel[j + 2], v = Math.hypot(vx, vy, vz) || 1;
    e.pos.x = x; e.pos.y = y; e.pos.z = z;
    e.vel.x = vx; e.vel.y = vy; e.vel.z = vz;
    e.richtung.x = vx / v; e.richtung.y = vy / v; e.richtung.z = vz / v;
    const id = geschosse.turm[i]; let ti = 0;
    for (let k = 0; k < tuerme.length; k++) if (tuerme[k].id === id) { ti = k; break; }
    e.turmIndex = ti; e.turmId = id; e.gruppe = geschosse.gruppe[i]; e.phase = geschosse.phase[i]; e.bruch = b;
    geschosse.zerlegungen++;
  }
  /** Teile aller Zerlegungen dieses Schritts anlegen (nach geschosseSchritt). Fächer: Teil n fliegt mit k × Granatentempo
   *  auf einem Kegel um die Flugrichtung (n gerade = innen, ungerade = außen), Azimut phase + n · 2π/anzahl, Teilzünder
   *  schritte[n % len]. Start am Zerlegepunkt, um den Rest (1 − b) des Schritts vorgerückt → Zündzeit ab der Zerlegung
   *  exakt schritte · dt (rest = schritte, bruch = b). Kein Zufall (phase wurde beim Abschuss gezogen).
   *  WARUM k × Granatentempo (Welt) statt Schiffstempo + k · v0: dann braucht die Granate kein gespeichertes
   *  Schiffstempo; der Fehler am Schiff ist ≈ k · |v_Schiff| · 0,3 s ≈ 13 m bei 100 m/s — klein gegen den Fächer (~110 m). */
  function teileAnlegen(dt) {
    const Z = ereignisse.zerlegungen;
    if (!Z.length) return;
    const T = WAFFEN_TYP.zerleger.teil, nT = T.anzahl, S = T.schritte;
    const ci = Math.cos(T.kegelInnen), si = Math.sin(T.kegelInnen), ca = Math.cos(T.kegelAussen), sa = Math.sin(T.kegelAussen);
    let mx = 0, my = 0, mz = 0;
    if (rahmen.aktiv) { // Schiffsmitte in Welt (Mindestabstand der Teil-Zündorte)
      drehe(rahmen.rot, schiffMitte.x, schiffMitte.y, schiffMitte.z, tv2);
      mx = tv2.x + rahmen.pos.x; my = tv2.y + rahmen.pos.y; mz = tv2.z + rahmen.pos.z;
    }
    for (let z = 0; z < Z.length; z++) {
      const e = Z[z], f = e.richtung, b = e.bruch, vg = Math.hypot(e.vel.x, e.vel.y, e.vel.z) * T.k;
      // Querbasis u, w ⊥ f (fest gewählt: Hilfsachse Y, bei steiler Flugrichtung X)
      let ax = 0, ay = 1, az = 0;
      if (Math.abs(f.y) > 0.9) { ax = 1; ay = 0; }
      let ux = ay * f.z - az * f.y, uy = az * f.x - ax * f.z, uz = ax * f.y - ay * f.x;
      const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const wx = f.y * uz - f.z * uy, wy = f.z * ux - f.x * uz, wz = f.x * uy - f.y * ux;
      for (let n = 0; n < nT; n++) {
        const i = freiesGeschoss();
        if (i < 0) { geschosse.verworfen++; geschosse.teileVerworfen++; continue; }
        const aussen = (n & 1) === 1, c = aussen ? ca : ci, s = aussen ? sa : si;
        const az2 = e.phase + n * ZWEI_PI / nT, cq = Math.cos(az2) * s, sq = Math.sin(az2) * s;
        const dx = f.x * c + ux * cq + wx * sq, dy = f.y * c + uy * cq + wy * sq, dz = f.z * c + uz * cq + wz * sq;
        const vx = dx * vg, vy = dy * vg, vz = dz * vg, j = i * 3;
        let zeit = S[n % S.length] * dt; // Teilzünder ab der Zerlegung (s)
        if (rahmen.aktiv) {
          // Mindestabstand (R14/5) auch für Teile: Zündort relativ zum Schiff (Schiffstempo abgezogen) ≥ mindestAbstand.
          // Liegt er darin: Zerlegepunkt AUSSERHALB → Teil zündet früher, beim Eintritt in die Kugel (WARUM: ein nach innen
          // gerichtetes Teil soll nicht über den Rumpf fliegen); Zerlegepunkt innen (Schiffsbewegung) → beim Austritt.
          const rx = vx - rahmen.vel.x, ry = vy - rahmen.vel.y, rz = vz - rahmen.vel.z;
          const qx = e.pos.x - mx, qy = e.pos.y - my, qz = e.pos.z - mz, R2 = mindestAbstand * mindestAbstand;
          const px = qx + rx * zeit, py = qy + ry * zeit, pz = qz + rz * zeit;
          if (px * px + py * py + pz * pz < R2) {
            const a = rx * rx + ry * ry + rz * rz, bb = qx * rx + qy * ry + qz * rz, cc = qx * qx + qy * qy + qz * qz - R2;
            const w = Math.sqrt(Math.max(0, bb * bb - a * cc));
            if (a > 1e-9) { zeit = Math.max(0, (cc > 0 ? -bb - w : -bb + w) / a); geschosse.teilAbstand++; }
          }
        }
        const vor = Math.min((1 - b) * dt, zeit); // Vorrücken bis zum Schrittende, nie über den Zündzeitpunkt
        geschosse.aktiv[i] = 1; geschosse.anzahlAktiv++; geschosse.turm[i] = e.turmId; geschosse.sorte[i] = SORTE_TEIL;
        geschosse.leucht[i] = 0; geschosse.streu[i] = 0; geschosse.gruppe[i] = e.gruppe; geschosse.alter[i] = 0; geschosse.phase[i] = 0;
        geschosse.vorPos[j] = e.pos.x; geschosse.vorPos[j + 1] = e.pos.y; geschosse.vorPos[j + 2] = e.pos.z;
        geschosse.pos[j] = e.pos.x + vx * vor; geschosse.pos[j + 1] = e.pos.y + vy * vor; geschosse.pos[j + 2] = e.pos.z + vz * vor;
        geschosse.vel[j] = vx; geschosse.vel[j + 1] = vy; geschosse.vel[j + 2] = vz;
        // Restschritte nach dem Vorrücken: (zeit − vor)/dt — ohne Mindestabstand = schritte − 1 + b (siehe oben)
        const schritte = (zeit - vor) / dt, rest = Math.max(1, Math.ceil(schritte - 1e-9));
        geschosse.rest[i] = rest; geschosse.bruch[i] = Math.min(1, Math.max(0, schritte - (rest - 1)));
        geschosse.zuender[i] = (rest - 1 + geschosse.bruch[i]) * dt;
        geschosse.teile++;
      }
    }
  }

  /** Panzergranate (R23, E2): Strecke dieses Schritts in RELATIVBEWEGUNG gegen die Trefferkugel r jedes Ziels (bei
   *  1600 m/s ≈ 27 m je Schritt — ein Punkttest tunnelte durch 6-m-Boote). Erster Treffer längs der Strecke zählt:
   *  voller Schaden (keine Panzerung), Einschlag-Ereignis. Ohne Treffer endet sie nach der Reichweite still. */
  function panzerSchritt(i, x0, y0, z0, dx, dy, dz, ziele) {
    let bestS = 2, bestK = -1;
    for (let k = 0; k < ziele.length; k++) {
      const zl = ziele[k];
      if (!zl.aktiv) continue;
      const vp = zl.vorPos ?? zl.pos;
      const ax = x0 - vp.x, ay = y0 - vp.y, az = z0 - vp.z;
      const ux = x0 + dx - zl.pos.x - ax, uy = y0 + dy - zl.pos.y - ay, uz = z0 + dz - zl.pos.z - az;
      const uu = ux * ux + uy * uy + uz * uz;
      let s = uu > 1e-9 ? -(ax * ux + ay * uy + az * uz) / uu : 0;
      s = s < 0 ? 0 : s > 1 ? 1 : s;
      const cx = ax + ux * s, cy = ay + uy * s, cz = az + uz * s, r = zl.r ?? 0;
      if (cx * cx + cy * cy + cz * cz <= r * r && s < bestS) { bestS = s; bestK = k; }
    }
    if (bestK < 0) {
      if (--geschosse.rest[i] === 0) { geschosse.aktiv[i] = 0; geschosse.anzahlAktiv--; geschosse.anzahlLeucht -= geschosse.leucht[i]; }
      return;
    }
    geschosse.aktiv[i] = 0; geschosse.anzahlAktiv--; geschosse.anzahlLeucht -= geschosse.leucht[i];
    const zl = ziele[bestK], e = ereignisse.einschlaege.neu(), j = i * 3;
    treffe(zl, WAFFEN_TYP.schwer.panzer.schaden);
    e.zielId = zl.id; e.sorte = PANZER; e.pos.x = x0 + dx * bestS; e.pos.y = y0 + dy * bestS; e.pos.z = z0 + dz * bestS;
    const v = Math.hypot(geschosse.vel[j], geschosse.vel[j + 1], geschosse.vel[j + 2]) || 1;
    e.richtung.x = geschosse.vel[j] / v; e.richtung.y = geschosse.vel[j + 1] / v; e.richtung.z = geschosse.vel[j + 2] / v;
    geschosse.einschlaege++;
  }

  // ---------- R37: Vollgeschoss „Wucht“ (Sorte 6) ----------
  // Grobtest über ein Raster aktiver Ziele (Hash-Fächer, feste Vorräte). WARUM: ~1100 Vollgeschosse im Dauerfeuer
  // (14 Gatlings × 36/s × 2,3 s Flugzeit) gegen alle Ziele einzeln wären ~50 000 Streckentests je Schritt. Jedes aktive
  // Ziel steht in allen Zellen, die seine Kugel r + eigener Schritt + längster Geschossschritt berührt; ein Geschoss
  // prüft nur das Fach der Zelle seines Endpunkts. WARUM reicht das: trifft die Relativstrecke a→e die Kugel r, liegt
  // ihr Endpunkt höchstens r + |e − a| ≤ r + Zielschritt + Geschossschritt vom Zielmittelpunkt entfernt (Dreieck).
  // Fach voll (Vorrat) → in diesem Schritt alle Ziele prüfen (rasterVoll, zählt geschosse.wuchtVoll).
  const RZ = 64, RF = 1024, RE = 4096; // Zellkante m, Fächer (Zweierpotenz), Einträge
  const rKopf = new Int32Array(RF).fill(-1), rZiel = new Int32Array(RE), rNach = new Int32Array(RE);
  let rasterVoll = false, wuchtVmax = 0;
  const fach = (ix, iy, iz) => (Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(iz, 83492791)) & (RF - 1);
  function rasterBauen(dt, ziele) {
    rKopf.fill(-1); rasterVoll = false;
    let n = 0;
    const S = wuchtVmax * dt + 1;
    for (let k = 0; k < ziele.length && !rasterVoll; k++) {
      const zl = ziele[k];
      if (!zl.aktiv) continue;
      const p = zl.pos, vp = zl.vorPos ?? p;
      const rand = (zl.r ?? 0) + WAFFEN_TYP.flak.normal.trefferPlus + Math.hypot(p.x - vp.x, p.y - vp.y, p.z - vp.z) + S;
      const x0 = Math.floor((p.x - rand) / RZ), x1 = Math.floor((p.x + rand) / RZ);
      const y0 = Math.floor((p.y - rand) / RZ), y1 = Math.floor((p.y + rand) / RZ);
      const z0 = Math.floor((p.z - rand) / RZ), z1 = Math.floor((p.z + rand) / RZ);
      for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) {
        if (n >= RE) { rasterVoll = true; geschosse.wuchtVoll++; break; }
        const h = fach(ix, iy, iz);
        rZiel[n] = k; rNach[n] = rKopf[h]; rKopf[h] = n; n++;
      }
    }
  }
  /** Relativstrecke gegen die Kugel des Ziels: Anteil s (0..1) des nächsten Punkts, 2 = kein Treffer. */
  function streckeTrifft(zl, x0, y0, z0, dx, dy, dz) {
    const vp = zl.vorPos ?? zl.pos;
    const ax = x0 - vp.x, ay = y0 - vp.y, az = z0 - vp.z;
    const ux = x0 + dx - zl.pos.x - ax, uy = y0 + dy - zl.pos.y - ay, uz = z0 + dz - zl.pos.z - az;
    const uu = ux * ux + uy * uy + uz * uz;
    let s = uu > 1e-9 ? -(ax * ux + ay * uy + az * uz) / uu : 0;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    const cx = ax + ux * s, cy = ay + uy * s, cz = az + uz * s, r = (zl.r ?? 0) + WAFFEN_TYP.flak.normal.trefferPlus; // R44
    return cx * cx + cy * cy + cz * cz <= r * r ? s : 2;
  }
  /** Vollgeschoss: wie die Panzergranate (erster Treffer längs der Strecke), Schaden WAFFEN_TYP.flak.normal.schaden
   *  abzüglich Panzerung, Einschlag-Ereignis sorte 6. Ohne Treffer endet es nach der Reichweite still. */
  function wuchtSchritt(i, x0, y0, z0, dx, dy, dz, ziele) {
    let bestS = 2, bestK = -1;
    if (rasterVoll) {
      for (let k = 0; k < ziele.length; k++) {
        if (!ziele[k].aktiv) continue;
        const s = streckeTrifft(ziele[k], x0, y0, z0, dx, dy, dz);
        if (s < bestS) { bestS = s; bestK = k; }
      }
    } else {
      const h = fach(Math.floor((x0 + dx) / RZ), Math.floor((y0 + dy) / RZ), Math.floor((z0 + dz) / RZ));
      for (let e = rKopf[h]; e >= 0; e = rNach[e]) {
        const k = rZiel[e];
        // WARUM bei gleichem s der kleinere Index: dieselbe Wahl wie der volle Durchlauf (Reihenfolge im Fach egal)
        const s = streckeTrifft(ziele[k], x0, y0, z0, dx, dy, dz);
        if (s < bestS || (s === bestS && s < 2 && k < bestK)) { bestS = s; bestK = k; }
      }
    }
    if (bestK < 0) {
      if (--geschosse.rest[i] === 0) { geschosse.aktiv[i] = 0; geschosse.anzahlAktiv--; geschosse.anzahlLeucht -= geschosse.leucht[i]; wuchtAktiv--; }
      return;
    }
    geschosse.aktiv[i] = 0; geschosse.anzahlAktiv--; geschosse.anzahlLeucht -= geschosse.leucht[i]; wuchtAktiv--;
    const zl = ziele[bestK], e = ereignisse.einschlaege.neu(), j = i * 3;
    treffe(zl, gepanzert(zl, WAFFEN_TYP.flak.normal.schaden));
    e.zielId = zl.id; e.sorte = WUCHT; e.pos.x = x0 + dx * bestS; e.pos.y = y0 + dy * bestS; e.pos.z = z0 + dz * bestS;
    const v = Math.hypot(geschosse.vel[j], geschosse.vel[j + 1], geschosse.vel[j + 2]) || 1;
    e.richtung.x = geschosse.vel[j] / v; e.richtung.y = geschosse.vel[j + 1] / v; e.richtung.z = geschosse.vel[j + 2] / v;
    geschosse.wuchtTreffer++;
  }
  let wuchtAktiv = 0; // aktive Vollgeschosse (Raster nur bauen, wenn > 0 → FLAK-Betrieb kostet nichts)

  function freiesGeschoss() {
    for (let n = 0; n < N; n++) {
      const i = (zeiger + n) % N;
      if (!geschosse.aktiv[i]) { zeiger = (i + 1) % N; return i; }
    }
    return -1;
  }

  // ---------- Turm richten + feuern ----------
  const tmp = v3(), tv2 = v3();
  /** Hauptbatterie (R23): gewünschte Munition (befehl.munition, fehlt → 'flak') laden. Wechsel = nachladen Sekunden
   *  ohne Feuer; zurück zur geladenen Munition bricht den Wechsel ab. t.nachladen = verbleibender Anteil (1 → 0). */
  function munitionSchritt(t, dt, b) {
    const soll = b ? (b.munition === 'panzer' ? 'panzer' : 'flak') : (t.nachladeRest > 0 ? t.nachladeZiel : t.munition);
    const N = Math.max(1, Math.round(WAFFEN_TYP.schwer.nachladen / dt));
    if (t.nachladeRest > 0) {
      if (soll === t.munition) t.nachladeRest = 0; // Wechsel abgebrochen, die geladene Munition bleibt
      else if (--t.nachladeRest === 0) { t.munition = soll; ladeWerte(t); }
    } else if (soll !== t.munition) { t.nachladeZiel = soll; t.nachladeRest = N; }
    t.nachladen = t.nachladeRest / N;
  }
  /** Gatling (R23, nur am Schiff): Drehzahl folgt dem Abzug (befehl.feuer), Schusskonto füllt sich mit kadenzMax · spin.
   *  WARUM Deckel 1 + Zuwachs: im Dauerfeuer geht kein Bruchteil verloren, nach einer Pause gibt es keinen Feuerstoß. */
  function gatlingSchritt(t, dt, b) {
    const G = WAFFEN_TYP.flak, will = !!(b && b.punkt && b.feuer);
    t.spin = will ? Math.min(1, t.spin + dt / G.anlauf) : Math.max(0, t.spin - dt / G.auslauf);
    if (t.spin >= G.spinMin) { const a = G.kadenzMax * t.spin * dt; t.konto = Math.min(1 + a, t.konto + a); } else t.konto = 0;
    // R37: Munition umlegen (WAFFEN_TYP.flak.normal.wechsel s, kein Feuer). Zurück zur geladenen bricht ab.
    if (t.gWechselRest > 0) {
      if (gatlingWahl === t.gMunition) t.gWechselRest = 0;
      else if (--t.gWechselRest === 0) t.gMunition = gatlingWahl;
    } else if (gatlingWahl !== t.gMunition) t.gWechselRest = Math.max(1, Math.round(G.normal.wechsel / dt));
    t.gWechsel = t.gWechselRest > 0 ? t.gWechselRest / Math.max(1, Math.round(G.normal.wechsel / dt)) : 0;
    t.bereit = t.konto >= 1 && t.gWechselRest === 0;
  }
  function turmSchritt(t, dt, b) {
    const l = t.lafette;
    t.vorGier = t.gier; t.vorNick = t.nick;
    if (t.abklingen > 0) t.abklingen--;
    t.bereit = t.abklingen === 0;
    const schwer = t.typ === 'schwer', gatling = t.gatling; // R40: t.gatling (E-R40-2) statt „am Schiff und nicht schwer“
    if (schwer) munitionSchritt(t, dt, b); else if (gatling) gatlingSchritt(t, dt, b);
    const p = b && b.punkt;
    if (!p) { t.imBereich = t.ausgerichtet = t.gesperrt = false; return; }

    // Sollwinkel vom Zapfen aus (Gier um die Kranzachse, Nick vom Wiegen-Drehpunkt), im TURM-Rahmen
    // (unten montiert: x und y gespiegelt, turm.js — der Prüfstand rechnet unverändert)
    let dx = p.x - l.x, dy;
    const dz = p.z - l.z;
    if (l.oben === false) { dx = -dx; dy = (l.y - p.y) - l.zapfen.y; } else dy = p.y - (l.y + l.zapfen.y);
    const h = Math.max(0.1, Math.hypot(dx, dz) - l.zapfen.z);
    const entf = Math.hypot(h, dy);
    let sollG = Math.atan2(dx, dz), sollN = Math.atan2(dy, h);
    const gMitte = l.gier[0], gHalb = l.gier[1], nMin = l.nick[0], nMax = l.nick[1];
    const volleDrehung = gHalb >= Math.PI - 1e-6;
    let relSoll = umbruch(sollG - gMitte);
    let gesperrt = false;
    if (!volleDrehung && Math.abs(relSoll) > gHalb) { relSoll = Math.sign(relSoll) * gHalb; gesperrt = true; }
    if (sollN < nMin) { sollN = nMin; gesperrt = true; } else if (sollN > nMax) { sollN = nMax; gesperrt = true; }
    // Nachbar-Sperre (am Schiff auch Rumpf-Sperre): Soll zeigt flach auf ein Hindernis → Nick klemmen, nicht feuern
    const nSperr = sperrNick(t, gMitte + relSoll);
    if (sollN < nSperr) { sollN = nSperr; gesperrt = true; }
    t.sollGier = gMitte + relSoll; t.sollNick = sollN; t.gesperrt = gesperrt;
    t.imBereich = !gesperrt && (t.typ === 'schrot' || entf <= t.reichweite); // R41: Schrot ohne Entfernung · R23: Reichweite der geladenen Munition (Prüfstand = FLAK.reichweite)

    // Richten mit begrenzter Geschwindigkeit. WARUM ohne Umbruch bei Grenzen: der Turm darf nicht durch die Sperrzone drehen.
    const dG = volleDrehung ? umbruch(t.sollGier - t.gier) : relSoll - umbruch(t.gier - gMitte);
    const mg = t.richtGeschw[0] * dt, mn = t.richtGeschw[1] * dt;
    const neuG = umbruch(t.gier + Math.max(-mg, Math.min(mg, dG)));
    let nZiel = t.sollNick;
    if (amSchiff) {
      // Schwenk-Schutz (R14): liegt die nächste Gier über Rumpf/Nachbar, erst das Rohr heben, dann weiterdrehen.
      // WARUM: sonst streicht das Rohr beim Schwenken sichtbar durch den eigenen Rumpf. Kann der Nick nicht weiter
      // (Grenze), dreht der Turm trotzdem (kein Festhängen); gefeuert wird dort ohnehin nicht (Ist-Prüfung unten).
      const nNeu = sperrNick(t, neuG);
      if (nNeu > nZiel) nZiel = Math.min(nMax, nNeu);
      if (t.nick >= nNeu - 1e-9 || t.nick >= nMax - 1e-9) t.gier = neuG;
    } else t.gier = neuG;
    const dN = nZiel - t.nick;
    t.nick += Math.max(-mn, Math.min(mn, dN));

    const fehlG = umbruch(sollG - t.gier) * Math.cos(t.nick), fehlN = Math.atan2(dy, h) - t.nick;
    const fehl = Math.hypot(fehlG, fehlN);
    t.ausgerichtet = fehl <= (b.toleranz ?? (t.typ === 'schrot' ? WAFFEN_TYP.schrot.toleranz : 0.01)); // R41
    muendungLokal(t, -1, t.muendung);

    // WARUM auch die IST-Lage prüfen: beim Schwenken streicht das Rohr evtl. flach über den Nachbarn
    if (t.nick < sperrNick(t, t.gier)) { t.gesperrt = true; t.imBereich = false; }
    if (schwer) {
      // Hauptbatterie (R23): Salve beider Rohre im selben Schritt, nur geladen (kein Wechsel läuft).
      // WARUM eigene Toleranz für die Panzergranate: sie hat keine Streukugel und keinen Zünder — sie trifft nur,
      // wenn das Rohr wirklich auf dem Vorhaltepunkt liegt.
      const pz = t.munition === 'panzer';
      if (!(b.feuer && t.imBereich && t.bereit && t.nachladeRest === 0)) return;
      if (pz ? !(fehl <= Math.min(b.toleranz ?? 0.01, WAFFEN_TYP.schwer.panzer.toleranz)) : !t.ausgerichtet) return;
      const sorte = pz ? PANZER : 4;
      const a = feuere(t, b, 0, sorte, entf, dt), c = feuere(t, b, 1, sorte, entf, dt);
      if (a || c) { t.abklingen = Math.max(1, Math.round(WAFFEN_TYP.schwer[t.munition].salve / dt)); t.bereit = false; }
      return;
    }
    if (t.typ === 'schrot') {
      // R41: eine Ladung je ladungAbstand Schritte, nur ausgerichtet und nicht gesperrt (Ist-Lage geprüft, s. o.)
      if (!(b.feuer && t.imBereich && t.ausgerichtet && t.bereit)) return;
      if (schrotLadung(t, b, dt)) { t.abklingen = WAFFEN_TYP.schrot.ladungAbstand; t.bereit = false; }
      return;
    }
    if (gatling) {
      if (!(b.feuer && t.imBereich && t.ausgerichtet && t.konto >= 1 && t.gWechselRest === 0)) return;
      if (feuere(t, b, t.rohr, t.gMunition === 'normal' ? WUCHT : b.zielId == null ? 3 : 2, entf, dt)) { t.rohr = (t.rohr + 1) % l.muendungen.length; t.konto -= 1; t.bereit = false; }
      return;
    }
    if (!(b.feuer && t.imBereich && t.ausgerichtet && t.bereit)) return;
    const rohr = t.rohr, zerleger = t.typ === 'zerleger';
    // R40: Zerleger = Einzelrohr-Autogeschütz, Sorte 7, eigener Schussabstand; sonst der alte Zwilling (Sorten 0/1)
    if (!feuere(t, b, rohr, zerleger ? SORTE_ZERLEGER : b.zielId == null ? 1 : 0, entf, dt)) return;
    // R40: (rohr + 1) % Mündungen — beim Zwilling exakt rohr ^ 1, beim Einzelrohr immer 0
    t.rohr = (rohr + 1) % l.muendungen.length; t.abklingen = zerleger ? WAFFEN_TYP.zerleger.schussAbstand : FLAK.schussAbstand; t.bereit = false;
  }

  /** Eine Granate der Sorte `sorte` aus Rohr `rohr` (false = Vorrat voll, verworfen). Prüfstand-Folge wie bis R22:
   *  dieselben Rechenschritte und Zufallsaufrufe in derselben Reihenfolge (Panzergranate: nur die Rohrstreuung). */
  function feuere(t, b, rohr, sorte, entf, dt) {
    const l = t.lafette, p = b.punkt;
    const gMitte = l.gier[0], gHalb = l.gier[1], nMin = l.nick[0], nMax = l.nick[1];
    const volleDrehung = gHalb >= Math.PI - 1e-6;
    const i = freiesGeschoss();
    if (i < 0) { geschosse.verworfen++; return false; }
    t.schuesse++;
    muendungLokal(t, rohr, tmp);
    // R37: direkt = ohne Streu-Ellipsoid und Zünder (Panzergranate, Vollgeschoss)
    const v0 = t.v0, panzer = sorte === PANZER, direkt = panzer || sorte === WUCHT;
    // Leuchtspur VOR der Streuung festlegen: sie bestimmt den Querdeckel (R10). Der Zähler nutzt keinen Zufall.
    let leucht = b.leuchtspur;
    if (leucht == null) { t.leuchtZaehler += FLAK.leuchtAnteil; leucht = t.leuchtZaehler >= 1; if (leucht) t.leuchtZaehler -= 1; }
    // Streu-Ellipsoid (R8 Kugel, R10 Ellipsoid): Punkt gleichverteilt in der Einheitskugel — genau 3 Zufallszahlen
    // (Richtung + Kubikwurzel-Radius) —, dann längs der Schusslinie mit rt, quer mit rq gestreckt. rq = rt → alte Kugel.
    // WARUM Versatz als Winkeldifferenz auf die Rohrrichtung: der Turm richtet nur auf p (Richttempo), jede Granate
    // bekommt ihren eigenen Punkt, der Richtfehler des Turms bleibt erhalten. Alles im Turm-Rahmen (unten gespiegelt).
    // R23: die Panzergranate streut nicht (gezielter Einzelschuss; die Streukugel des Befehls gilt der Flak).
    let kG = 0, kN = 0, zuender = 0, zStreu = 0;
    if (direkt) geschosse.streu[i] = 0;
    else {
      let qx0 = p.x - tmp.x, qy0 = p.y - tmp.y;
      const qz0 = p.z - tmp.z, dp = Math.hypot(qx0, qy0, qz0);
      if (l.oben === false) { qx0 = -qx0; qy0 = -qy0; }
      const wunschQ = b.streuKugel || 0, wunschT = b.streuTiefe ?? wunschQ;
      const rq = Math.min(wunschQ, (leucht ? FLAK.deckelQuerLeucht : einstellung.deckelQuer) * dp);
      const rt = Math.min(wunschT || 0, einstellung.deckelTiefe * dp);
      if (rq < wunschQ || rt < wunschT) geschosse.gedeckelt++;
      geschosse.streu[i] = Math.max(rq, rt);
      if ((rq > 0 || rt > 0) && dp > 1e-6) {
        const cz = 2 * t.rnd() - 1, phi = ZWEI_PI * t.rnd(), r = Math.cbrt(t.rnd()), sz = Math.sqrt(1 - cz * cz);
        const ux = r * sz * Math.cos(phi), uy = r * sz * Math.sin(phi), uz = r * cz;
        const ex = qx0 / dp, ey = qy0 / dp, ez = qz0 / dp, l = ux * ex + uy * ey + uz * ez; // Anteil längs der Schusslinie
        const qx = qx0 + rq * (ux - l * ex) + rt * l * ex, qy = qy0 + rq * (uy - l * ey) + rt * l * ey, qz = qz0 + rq * (uz - l * ez) + rt * l * ez;
        kG = umbruch(Math.atan2(qx, qz) - Math.atan2(qx0, qz0));
        kN = Math.atan2(qy, Math.hypot(qx, qz)) - Math.atan2(qy0, Math.hypot(qx0, qz0));
        zuender = Math.hypot(qx, qy, qz) / v0; zStreu = FLAK.zuenderStreuKugel;
      } else {
        zuender = b.zuender ?? entf / v0; zStreu = b.zielId == null ? FLAK.zuenderStreuSperr : FLAK.zuenderStreu;
      }
    }
    // Streuung: zwei Achsen, je Dreiecksverteilung (Summe zweier Zufallszahlen) → dichte Mitte, weicher Rand
    let g = t.gier + kG + (t.rnd() + t.rnd() - 1) * t.streuung / Math.max(0.2, Math.cos(t.nick));
    let n = t.nick + kN + (t.rnd() + t.rnd() - 1) * t.streuung;
    if (amSchiff) {
      // Am Schiff (R14): auch die versetzte Granate bleibt in den Grenzen der Lafette (sie stehen für den Rumpf).
      if (!volleDrehung) { const rel = umbruch(g - gMitte); if (rel > gHalb) g = gMitte + gHalb; else if (rel < -gHalb) g = gMitte - gHalb; }
      if (n < nMin) n = nMin; else if (n > nMax) n = nMax;
    }
    // Sperr-Schutz (R12): der Ellipsoid-Versatz lenkt die Granate bis zu 45° vom Rohr ab, die Sperre prüft aber nur das
    // Rohr. WARUM: sonst fliegt eine nach unten versetzte Granate durch den Nachbarturm. Kein Zufall → Folge bleibt gleich.
    // WARUM immer (Prüfer R12, vorher nur bei kN < 0): auch der Gier-Versatz kG und die Rohrstreuung legen die Granate
    // seitlich in die Sperrzone des Nachbarn — maßgeblich ist die tatsächliche Gier g der Granate, nicht die des Rohrs.
    // Am Schiff gilt dieselbe Regel für die Rumpf-Sperre (sperrNick enthält sie).
    const sperrMin = sperrNick(t, g);
    if (n < sperrMin) { n = sperrMin; geschosse.unterSperre++; }
    const cn = Math.cos(n);
    let rx = Math.sin(g) * cn, ry = Math.sin(n);
    const rz = Math.cos(g) * cn;
    if (l.oben === false) { rx = -rx; ry = -ry; } // Turm-Rahmen → Schiff
    if (!direkt) {
      // R34: Zündergrenze am Schiff aus der Reichweite (max(4 s, rw/v0 · 1,05)) — WARUM 1,05: die Granate soll die
      // eingestellte Reichweite sicher erreichen; WARUM max mit 4 s: beim Standard (2500 m) bleibt alles bitgleich
      // R40: ohne Schiff gilt dieselbe Regel für Hauptbatterie, Zerleger und Labor-Gatling — WARUM: mit dem Reichweiten-
      // Regler > 3600 m zündete die Großgranate (950 m/s · 4 s) sonst vor der eingestellten Reichweite. Alter Zwilling: 4 s.
      const zMax = amSchiff || t.typ !== 'flak' || t.gatling ? Math.max(FLAK.zuenderMax, t.reichweite / v0 * 1.05) : FLAK.zuenderMax;
      // R40: Zerleger-Mindestzündstrecke 200 m — WARUM: der Fächer fliegt ~120 m weiter, er darf nie vor dem eigenen Turm liegen
      const zMin = (sorte === SORTE_ZERLEGER ? WAFFEN_TYP.zerleger.zuenderMinStrecke : FLAK.zuenderMinStrecke) / v0;
      zuender = Math.min(zMax, Math.max(zMin, zuender)) * (1 + (t.rnd() + t.rnd() - 1) * zStreu);
      // R40: Fächer-Drehwinkel — der EINZIGE neue Zufallswert, nur für Zerleger-Granaten (andere Folgen bleiben gleich)
      if (sorte === SORTE_ZERLEGER) geschosse.phase[i] = t.rnd() * ZWEI_PI;
      if (rahmen.aktiv) {
        // Mindestabstand (R14/5): im Schiffsrahmen fliegt die Granate geradlinig mit v0 (das Schiffstempo erbt sie).
        // Liegt der Zündort näher als mindestAbstand an der Schiffsmitte, zündet sie erst beim Austritt aus der Kugel.
        const wx = tmp.x - schiffMitte.x, wy = tmp.y - schiffMitte.y, wz = tmp.z - schiffMitte.z;
        const st = zuender * v0, px = wx + rx * st, py = wy + ry * st, pz = wz + rz * st, R2 = mindestAbstand * mindestAbstand;
        if (px * px + py * py + pz * pz < R2) {
          const bb = wx * rx + wy * ry + wz * rz, c = wx * wx + wy * wy + wz * wz - R2;
          zuender = (-bb + Math.sqrt(Math.max(0, bb * bb - c))) / v0; geschosse.abstandVerlaengert++;
        }
      }
    } else zuender = (panzer ? WAFFEN_TYP.schwer.panzer.reichweite : t.reichweite) / v0; // Lebensdauer: danach endet sie still (kein Zünder)
    const j = i * 3;
    geschosse.aktiv[i] = 1; geschosse.anzahlAktiv++; geschosse.turm[i] = t.id;
    geschosse.sorte[i] = sorte;
    geschosse.leucht[i] = leucht ? 1 : 0;
    if (leucht) geschosse.anzahlLeucht++;
    const s = ereignisse.schuesse.neu();
    if (rahmen.aktiv) {
      // Schiffs-Lokal → Welt: Mündung mit dem aktuellen Rahmen, vorPos mit dem vorigen (die Grafik interpoliert die
      // Granate dann genau wie das Schiffsmodell), Tempo = gedrehtes Rohr · v0 + Schiffstempo.
      drehe(rahmen.rot, tmp.x, tmp.y, tmp.z, s.pos); s.pos.x += rahmen.pos.x; s.pos.y += rahmen.pos.y; s.pos.z += rahmen.pos.z;
      drehe(rahmen.vorRot, tmp.x, tmp.y, tmp.z, s.vorPos); s.vorPos.x += rahmen.vorPos.x; s.vorPos.y += rahmen.vorPos.y; s.vorPos.z += rahmen.vorPos.z;
      drehe(rahmen.rot, rx, ry, rz, s.richtung);
      s.vel.x = rahmen.vel.x; s.vel.y = rahmen.vel.y; s.vel.z = rahmen.vel.z;
      geschosse.pos[j] = s.pos.x; geschosse.pos[j + 1] = s.pos.y; geschosse.pos[j + 2] = s.pos.z;
      geschosse.vorPos[j] = s.vorPos.x; geschosse.vorPos[j + 1] = s.vorPos.y; geschosse.vorPos[j + 2] = s.vorPos.z;
      geschosse.vel[j] = s.richtung.x * v0 + rahmen.vel.x; geschosse.vel[j + 1] = s.richtung.y * v0 + rahmen.vel.y; geschosse.vel[j + 2] = s.richtung.z * v0 + rahmen.vel.z;
    } else {
      geschosse.pos[j] = geschosse.vorPos[j] = tmp.x;
      geschosse.pos[j + 1] = geschosse.vorPos[j + 1] = tmp.y;
      geschosse.pos[j + 2] = geschosse.vorPos[j + 2] = tmp.z;
      geschosse.vel[j] = rx * v0; geschosse.vel[j + 1] = ry * v0; geschosse.vel[j + 2] = rz * v0;
      s.pos.x = s.vorPos.x = tmp.x; s.pos.y = s.vorPos.y = tmp.y; s.pos.z = s.vorPos.z = tmp.z;
      s.richtung.x = rx; s.richtung.y = ry; s.richtung.z = rz;
      s.vel.x = s.vel.y = s.vel.z = 0;
    }
    geschosse.alter[i] = 0;
    if (sorte === WUCHT) { // R37: Zähler fürs Raster, längster Geschossschritt (Rand der Rasterzellen)
      wuchtAktiv++;
      const vg = Math.hypot(geschosse.vel[j], geschosse.vel[j + 1], geschosse.vel[j + 2]);
      if (vg > wuchtVmax) wuchtVmax = vg;
    }
    // WARUM ganze Schritte + Bruch: Zähler ohne Zeitrundung (Gleichlauf), Zündort trotzdem auf den Meter genau
    const schritte = zuender / dt, rest = Math.max(1, Math.ceil(schritte - 1e-9));
    geschosse.rest[i] = rest; geschosse.bruch[i] = Math.min(1, Math.max(0, schritte - (rest - 1)));
    geschosse.zuender[i] = (rest - 1 + geschosse.bruch[i]) * dt; // R40: Restzeit (Anzeige)
    gruppeZaehler = (gruppeZaehler + 1) >>> 0; geschosse.gruppe[i] = gruppeZaehler; // R40: Granaten-Kennung
    s.turmId = t.id; s.turmIndex = t.index; s.rohr = rohr; s.sorte = sorte; s.kugeln = 1; s.radius = 0;
    return true;
  }

  // ---------- R41: Schrot ----------
  /** Rumpfabstand des Schiffs-Lokalpunkts (m): kleinster Abstand zur Oberfläche einer Rumpfkugel (innen negativ);
   *  ohne Kugeln (Rückfall) der Abstand zur Schiffsmitte. 1-Lipschitz → Strahlsuche überspringt nie den ersten Eintritt. */
  function rumpfAbstand(x, y, z) {
    if (!rk) return Math.hypot(x - schiffMitte.x, y - schiffMitte.y, z - schiffMitte.z);
    let h = Infinity;
    for (let q = 0; q < rk.length; q += 4) { const a = Math.hypot(x - rk[q], y - rk[q + 1], z - rk[q + 2]) - rk[q + 3]; if (a < h) h = a; }
    return h;
  }
  /** Soll-Rumpfabstand aus u ∈ [0, 1) für Radius R: Volumen der Blase gleich aufgeteilt (Tabelle), ohne Kugeln
   *  Kugelschalen um die Mitte (Volumen ∝ h³). */
  function schrotZiel(u, R) {
    const s0 = SCHROT_RADIUS.sicher;
    if (!volTab) return Math.cbrt(s0 * s0 * s0 + u * (R * R * R - s0 * s0 * s0));
    const V = (h) => { const x = h / VOL_SCHRITT, j = Math.min(volTab.length - 2, Math.floor(x)); return volTab[j] + (volTab[j + 1] - volTab[j]) * (x - j); };
    const v0 = V(s0), soll = v0 + u * (V(R) - v0);
    let lo = s0, hi = R; // V wächst monoton → Halbierung (Tabellenauflösung 2 m, 12 Schritte ≈ 0,1 m)
    for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (V(m) < soll) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /** Strecke längs des Strahls m + s · r (Schiffs-Lokal, |r| = 1) bis zum ersten Punkt mit Rumpfabstand ≥ hs, ab der
   *  Mindestzündstrecke. Kugel-Schritte (Schritt = hs − h, nie über den ersten Eintritt). −1 = kein Zündort im Band. */
  function schrotStrecke(m, rx, ry, rz, hs, R) {
    let s = WAFFEN_TYP.schrot.zuenderMinStrecke;
    for (let k = 0; k < 64; k++) {
      const h = rumpfAbstand(m.x + rx * s, m.y + ry * s, m.z + rz * s);
      if (h >= hs) return h <= R ? s : -1;
      s += Math.max(hs - h, 0.05);
    }
    return -1;
  }
  /** Eine Schrot-Ladung (R41): WAFFEN_TYP.schrot.kugeln Geschosse Sorte 9 aus der Mündung, Richtung gleichverteilt im
   *  Kegel (halbe Öffnung kegel) um die IST-Lage des Rohrs, Grenzen/Sperr-Schutz wie feuere(). Zünder je Kugel auf den
   *  ersten Punkt mit Rumpfabstand h* (schrotZiel). 3 Zufallszahlen je Kugel, IMMER gezogen (auch bei vollem Vorrat →
   *  Folge unabhängig vom Pool). Im Schiffsrahmen fliegt die Kugel geradlinig mit v0 (Schiffstempo geerbt), deshalb gilt
   *  die Strecke im Schiffs-Lokal; Drehung des Schiffs während der Flugzeit (≤ 0,8 s) bleibt unberücksichtigt.
   *  false = keine Kugel verschossen. */
  function schrotLadung(t, b, dt) {
    const S = WAFFEN_TYP.schrot, l = t.lafette, v0 = t.v0;
    const gMitte = l.gier[0], gHalb = l.gier[1], nMin = l.nick[0], nMax = l.nick[1];
    const volleDrehung = gHalb >= Math.PI - 1e-6;
    const R = schrotRadiusWert(b.schrotRadius, schrotStandard);
    muendungLokal(t, 0, tmp);
    const cg = Math.cos(t.gier), sg = Math.sin(t.gier), cn = Math.cos(t.nick), sn = Math.sin(t.nick);
    const d0x = sg * cn, d0y = sn, d0z = cg * cn;                 // Rohr (Turm-Rahmen)
    const e1x = cg, e1z = -sg;                                    // quer waagrecht (e1y = 0)
    const e2x = -sg * sn, e2y = cn, e2z = -cg * sn;               // quer senkrecht
    const cK = Math.cos(S.kegel);
    gruppeZaehler = (gruppeZaehler + 1) >>> 0;
    let n = 0;
    for (let k = 0; k < S.kugeln; k++) {
      const ct = 1 - t.rnd() * (1 - cK), phi = ZWEI_PI * t.rnd(), u = t.rnd();
      const st = Math.sqrt(Math.max(0, 1 - ct * ct)), a = st * Math.cos(phi), c = st * Math.sin(phi);
      const dx = d0x * ct + e1x * a + e2x * c, dy = d0y * ct + e2y * c, dz = d0z * ct + e1z * a + e2z * c;
      let g = Math.atan2(dx, dz), nn = Math.asin(Math.max(-1, Math.min(1, dy)));
      if (amSchiff) {
        if (!volleDrehung) { const rel = umbruch(g - gMitte); if (rel > gHalb) g = gMitte + gHalb; else if (rel < -gHalb) g = gMitte - gHalb; }
        if (nn < nMin) nn = nMin; else if (nn > nMax) nn = nMax;
      }
      const sperrMin = sperrNick(t, g);
      if (nn < sperrMin) { nn = sperrMin; geschosse.unterSperre++; }
      const cnn = Math.cos(nn);
      let rx = Math.sin(g) * cnn, ry = Math.sin(nn);
      const rz = Math.cos(g) * cnn;
      if (l.oben === false) { rx = -rx; ry = -ry; } // Turm-Rahmen → Schiff
      const strecke = schrotStrecke(tmp, rx, ry, rz, schrotZiel(u, R), R);
      if (strecke < 0) { geschosse.schrotOhneBand++; continue; }
      const i = freiesGeschoss();
      if (i < 0) { geschosse.verworfen++; continue; }
      const j = i * 3;
      geschosse.aktiv[i] = 1; geschosse.anzahlAktiv++; geschosse.turm[i] = t.id; geschosse.sorte[i] = SORTE_SCHROT;
      geschosse.leucht[i] = 0; geschosse.streu[i] = 0; geschosse.alter[i] = 0; geschosse.phase[i] = 0; geschosse.gruppe[i] = gruppeZaehler;
      if (rahmen.aktiv) {
        drehe(rahmen.rot, tmp.x, tmp.y, tmp.z, tv2);
        geschosse.pos[j] = tv2.x + rahmen.pos.x; geschosse.pos[j + 1] = tv2.y + rahmen.pos.y; geschosse.pos[j + 2] = tv2.z + rahmen.pos.z;
        drehe(rahmen.vorRot, tmp.x, tmp.y, tmp.z, tv2);
        geschosse.vorPos[j] = tv2.x + rahmen.vorPos.x; geschosse.vorPos[j + 1] = tv2.y + rahmen.vorPos.y; geschosse.vorPos[j + 2] = tv2.z + rahmen.vorPos.z;
        drehe(rahmen.rot, rx, ry, rz, tv2);
        geschosse.vel[j] = tv2.x * v0 + rahmen.vel.x; geschosse.vel[j + 1] = tv2.y * v0 + rahmen.vel.y; geschosse.vel[j + 2] = tv2.z * v0 + rahmen.vel.z;
      } else {
        geschosse.pos[j] = geschosse.vorPos[j] = tmp.x; geschosse.pos[j + 1] = geschosse.vorPos[j + 1] = tmp.y; geschosse.pos[j + 2] = geschosse.vorPos[j + 2] = tmp.z;
        geschosse.vel[j] = rx * v0; geschosse.vel[j + 1] = ry * v0; geschosse.vel[j + 2] = rz * v0;
      }
      const schritte = strecke / v0 / dt, rest = Math.max(1, Math.ceil(schritte - 1e-9));
      geschosse.rest[i] = rest; geschosse.bruch[i] = Math.min(1, Math.max(0, schritte - (rest - 1)));
      geschosse.zuender[i] = (rest - 1 + geschosse.bruch[i]) * dt;
      n++;
    }
    if (!n) return false;
    t.schuesse++; geschosse.schrot += n; geschosse.schrotLadungen++;
    // EIN Schuss-Ereignis je Ladung (Mündungsblitz, Rückstoß): Richtung = Rohr, kugeln = verschossene Geschosse
    let qx = d0x, qy = d0y;
    if (l.oben === false) { qx = -qx; qy = -qy; }
    const e = ereignisse.schuesse.neu();
    if (rahmen.aktiv) {
      drehe(rahmen.rot, tmp.x, tmp.y, tmp.z, e.pos); e.pos.x += rahmen.pos.x; e.pos.y += rahmen.pos.y; e.pos.z += rahmen.pos.z;
      drehe(rahmen.vorRot, tmp.x, tmp.y, tmp.z, e.vorPos); e.vorPos.x += rahmen.vorPos.x; e.vorPos.y += rahmen.vorPos.y; e.vorPos.z += rahmen.vorPos.z;
      drehe(rahmen.rot, qx, qy, d0z, e.richtung);
      e.vel.x = rahmen.vel.x; e.vel.y = rahmen.vel.y; e.vel.z = rahmen.vel.z;
    } else {
      e.pos.x = e.vorPos.x = tmp.x; e.pos.y = e.vorPos.y = tmp.y; e.pos.z = e.vorPos.z = tmp.z;
      e.richtung.x = qx; e.richtung.y = qy; e.richtung.z = d0z; e.vel.x = e.vel.y = e.vel.z = 0;
    }
    e.turmId = t.id; e.turmIndex = t.index; e.rohr = 0; e.sorte = SORTE_SCHROT; e.kugeln = n; e.radius = R;
    return true;
  }

  // ---------- R42 Explosions-Blase ----------
  /** Volumen mit Rumpfabstand ≤ h (m³): Tabelle aus den Rumpfkugeln, ohne Kugeln Kugel um die Mitte. */
  function volumenBis(h) {
    if (!rk) return 4 / 3 * Math.PI * h * h * h;
    const x = h / VOL_SCHRITT, j = Math.min(volTab.length - 2, Math.floor(x));
    return volTab[j] + (volTab[j + 1] - volTab[j]) * (x - j);
  }
  /** Bandvolumen und Soll-Rate neu (nur mit Tabelle — die entsteht beim ersten Einschalten). */
  function blaseRechnen() {
    if (rk && !volTab) { blase.volumen = 0; blase.proSekunde = 0; return; }
    blase.volumen = Math.max(0, volumenBis(blase.radius) - volumenBis(FLAK_BLASE.innen));
    blase.proSekunde = blase.dichte * blase.volumen / 1e6;
  }
  /** Teilbefehl: nur übergebene Felder ändern sich; Radius/Dichte/Aufbau geklemmt (NaN → Standard). Kostet nichts, wenn sich
   *  nichts ändert (die Gefecht-Welt ruft je Schritt VOR schritt()). */
  function setzeBlase(e) {
    if (!e) return blase;
    if (e.an !== undefined) {
      const an = !!e.an;
      // R46: WARUM Korridore beim Ausschalten leeren: sonst stünde beim Wiedereinschalten das alte Feld sofort voll da
      if (blase.an && !an) { korridoreLeeren(); blaseIntern.konto = 0; }
      blase.an = an;
    }
    if (e.radius !== undefined) blase.radius = klemmeWert(e.radius, FLAK_BLASE.radius);
    if (e.dichte !== undefined) blase.dichte = klemmeWert(e.dichte, FLAK_BLASE.dichte);
    if (e.aufbau !== undefined) blase.aufbauZeit = klemmeWert(e.aufbau, FLAK_BLASE.aufbau); // R46
    // WARUM erst beim Einschalten: die Tabelle kostet einmal ~15 ms — Gefechte ohne Blase sollen sie nicht bezahlen
    if (blase.an && rk && !volTab) volTab = schrotVolumen(rk, SCHROT_RADIUS.max, VOL_SCHRITT);
    blaseRechnen();
    return blase;
  }
  /** R46: alle Korridor-Plätze frei, Stärke 0 (Neustart, Ausschalten). */
  function korridoreLeeren() {
    for (const K of blase.korridorListe) { K.aktiv = false; K.staerke = 0; K.front = FLAK_BLASE.innen; K.x = 0; K.y = 0; K.z = 1; }
    blase.korridore = 0;
  }
  /** Zündort gleichverteilt im Band [innen, front] (Schiffs-Lokal) → aus; false = keiner nach `versuche` Ziehungen.
   *  WARUM Verwerfen im Kasten: exakt gleichmäßig im Volumen, egal welche Rumpfform (Strahl + Tabelle wäre es nicht).
   *  R46: front statt radius — der Rundum-Rest wächst mit dem stärksten Korridor vom Rumpf nach außen. */
  function blasenOrt(aus, front) {
    const B = blaseIntern, k = B.kasten;
    if (B.kastenR !== front) {
      k[0] = k[1] = k[2] = Infinity; k[3] = k[4] = k[5] = -Infinity;
      for (let q = 0; q < B.kugeln.length; q += 4) for (let a = 0; a < 3; a++) {
        const r = B.kugeln[q + 3] + front;
        k[a] = Math.min(k[a], B.kugeln[q + a] - r); k[a + 3] = Math.max(k[a + 3], B.kugeln[q + a] + r);
      }
      B.kastenR = front;
    }
    for (let v = 0; v < FLAK_BLASE.versuche; v++) {
      const x = k[0] + (k[3] - k[0]) * B.rnd(), y = k[1] + (k[4] - k[1]) * B.rnd(), z = k[2] + (k[5] - k[2]) * B.rnd();
      const h = rumpfAbstand(x, y, z);
      if (h >= FLAK_BLASE.innen && h <= front) { aus.x = x; aus.y = y; aus.z = z; return true; }
    }
    return false;
  }
  /** R43: Gefahren sammeln — aktive Ziele bis FLAK_BLASE.gefahr.reichweite ab Schiffsmitte, Ort vorausgesagt (Schließtempo,
   *  höchstens `vorlauf` s), Richtung ins Schiffs-Lokal gedreht. WARUM vorausgesagt: das Feld soll schon stehen, BEVOR
   *  der Gegner die Blase erreicht. R46: zi = Index in `ziele` (Kennung für die Korridor-Zuordnung über die Schritte). */
  function gefahrSammeln(ziele) {
    const G = FLAK_BLASE.gefahr, ra = rahmen.aktiv, B = blaseIntern;
    // R46: Zuordnungs-Tabelle wächst nur mit der Ziel-Liste (einmalig, nicht je Schritt)
    if (B.stempel.length < ziele.length) {
      const n = Math.max(64, ziele.length * 2), st = new Int32Array(n).fill(-10), zu = new Int8Array(n).fill(-1);
      st.set(B.stempel); zu.set(B.zuord); B.stempel = st; B.zuord = zu;
    }
    let cx = schiffMitte.x, cy = schiffMitte.y, cz = schiffMitte.z;
    if (ra) { drehe(rahmen.rot, cx, cy, cz, tv2); cx = tv2.x + rahmen.pos.x; cy = tv2.y + rahmen.pos.y; cz = tv2.z + rahmen.pos.z; }
    gefahrIq.x = -rahmen.rot.x; gefahrIq.y = -rahmen.rot.y; gefahrIq.z = -rahmen.rot.z; gefahrIq.w = rahmen.rot.w;
    let n = 0, summe = 0;
    for (let k = 0; k < ziele.length && n < G.max; k++) {
      const z = ziele[k];
      if (!z.aktiv) continue;
      const dx = z.pos.x - cx, dy = z.pos.y - cy, dz = z.pos.z - cz, d = Math.hypot(dx, dy, dz);
      if (d > G.reichweite || d < 1) continue;
      const v = z.vel;
      const rvx = v ? v.x - (ra ? rahmen.vel.x : 0) : 0, rvy = v ? v.y - (ra ? rahmen.vel.y : 0) : 0, rvz = v ? v.z - (ra ? rahmen.vel.z : 0) : 0;
      const schliess = -(rvx * dx + rvy * dy + rvz * dz) / d;
      const tau = schliess > 1 ? Math.min(G.vorlauf, Math.max(0, (d - blase.radius) / schliess)) : 0;
      let px = dx + rvx * tau, py = dy + rvy * tau, pz = dz + rvz * tau;
      const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
      if (ra) { drehe(gefahrIq, px, py, pz, tv2); px = tv2.x; py = tv2.y; pz = tv2.z; }
      gefahr.dir[n * 3] = px; gefahr.dir[n * 3 + 1] = py; gefahr.dir[n * 3 + 2] = pz; gefahr.zi[n] = k;
      const w = 1 + (G.reichweite - d) / G.reichweite; gefahr.w[n] = w; summe += w; n++;
    }
    gefahr.n = n; gefahr.summe = summe; blase.gefahren = n;
  }
  /** R46: Gefahren → Korridore, Achsen schwenken, Stärke auf-/abbauen, Front setzen.
   *  Zuordnung haftet je Ziel (zi): ein Ziel bleibt in seinem Korridor; WARUM: springt die Richtung EINES Gegners (Vorhalt,
   *  Wende), soll derselbe Korridor schwenken statt ein neuer bei 0 zu beginnen. Ausnahme: teilt das Ziel den Korridor mit
   *  anderen und liegt außerhalb seines Kegels, löst es sich (Gruppe läuft auseinander). Ein Ziel ohne Korridor geht in
   *  den Korridor mit der nächsten Achse, wenn es in dessen Kegel liegt, sonst auf einen freien Platz (Stärke 0, Achse =
   *  seine Richtung). Korridore ohne Ziel bauen ab und sind bei Stärke 0 wieder frei. */
  function korridoreZuordnen(dt) {
    const B = blaseIntern, L = blase.korridorListe, cosK = B.cosK, alt = B.takt - 1;
    for (let k = 0; k < KM; k++) { B.kx[k] = B.ky[k] = B.kz[k] = B.kw[k] = 0; B.kn[k] = 0; }
    // A) Zuordnung des vorigen Schritts übernehmen (nur wenn das Ziel da schon Gefahr war und der Korridor noch lebt)
    for (let g = 0; g < gefahr.n; g++) {
      const zi = gefahr.zi[g];
      let k = B.stempel[zi] === alt ? B.zuord[zi] : -1;
      if (k >= 0 && !L[k].aktiv) k = -1;
      gefahr.k[g] = k; if (k >= 0) B.kn[k]++;
    }
    // B) prüfen/neu zuordnen, Achsen-Summen bilden
    for (let g = 0; g < gefahr.n; g++) {
      const dx = gefahr.dir[g * 3], dy = gefahr.dir[g * 3 + 1], dz = gefahr.dir[g * 3 + 2];
      let k = gefahr.k[g];
      if (k >= 0 && B.kn[k] > 1 && dx * L[k].x + dy * L[k].y + dz * L[k].z < cosK) { B.kn[k]--; k = -1; }
      if (k < 0) {
        let best = -2, frei = -1;
        for (let j = 0; j < KM; j++) {
          const K = L[j];
          if (!K.aktiv) { if (frei < 0) frei = j; continue; }
          const c = dx * K.x + dy * K.y + dz * K.z;
          if (c > best) { best = c; k = j; }
        }
        if (best < cosK && frei >= 0) { // neue Richtung → neuer Korridor bei 0
          k = frei; const K = L[k]; K.aktiv = true; K.staerke = 0; K.front = FLAK_BLASE.innen; K.x = dx; K.y = dy; K.z = dz;
        } else if (best < cosK) blase.korridorVoll++; // alle Plätze belegt → nächster Korridor
        B.kn[k]++;
      }
      gefahr.k[g] = k; B.zuord[gefahr.zi[g]] = k; B.stempel[gefahr.zi[g]] = B.takt;
      const w = gefahr.w[g]; B.kx[k] += dx * w; B.ky[k] += dy * w; B.kz[k] += dz * w; B.kw[k] += w;
    }
    // C) Schwenk (höchstens schwenk · dt), Stärke linear in aufbauZeit, Front linear vom Rumpf (innen) bis radius
    const da = dt / blase.aufbauZeit, phi = FLAK_BLASE.korridor.schwenk * Math.PI / 180 * dt, cf = Math.cos(phi), sf = Math.sin(phi);
    let anz = 0;
    for (let k = 0; k < KM; k++) {
      const K = L[k];
      if (!K.aktiv) continue;
      if (B.kw[k] > 0) {
        const tl = Math.hypot(B.kx[k], B.ky[k], B.kz[k]);
        if (tl > 1e-9) {
          const tx = B.kx[k] / tl, ty = B.ky[k] / tl, tz = B.kz[k] / tl, c = K.x * tx + K.y * ty + K.z * tz;
          if (c >= cf) { K.x = tx; K.y = ty; K.z = tz; } // Rest kleiner als ein Schwenkschritt → am Ziel
          else {
            // Senkrechtanteil des Ziels zur Achse; genau gegenüber (Länge 0) → beliebige Senkrechte, fest gewählt
            let px = tx - K.x * c, py = ty - K.y * c, pz = tz - K.z * c, pl = Math.hypot(px, py, pz);
            if (pl < 1e-9) { const ux = Math.abs(K.x) < 0.9 ? 1 : 0, uy = 1 - ux; px = -K.z * uy; py = K.z * ux; pz = K.x * uy - K.y * ux; pl = Math.hypot(px, py, pz); }
            const nx = K.x * cf + px / pl * sf, ny = K.y * cf + py / pl * sf, nz = K.z * cf + pz / pl * sf, nl = Math.hypot(nx, ny, nz);
            K.x = nx / nl; K.y = ny / nl; K.z = nz / nl;
          }
        }
        K.staerke = Math.min(1, K.staerke + da); if (K.staerke > 1 - 1e-9) K.staerke = 1; // WARUM: Summe aus dt/aufbau trifft 1 sonst erst einen Schritt später
      } else {
        K.staerke = Math.max(0, K.staerke - da);
        if (K.staerke <= 1e-9) { K.aktiv = false; K.staerke = 0; K.front = FLAK_BLASE.innen; continue; }
      }
      K.front = FLAK_BLASE.innen + (blase.radius - FLAK_BLASE.innen) * K.staerke;
      anz++;
    }
    blase.korridore = anz;
  }
  /** R43: Zündort im Kegel um die Achse eines Korridors, gleichmäßig im Volumen (Abstand ∝ ∛u), nur im Band
   *  [innen, K.front] → aus; false = keiner nach 2·versuche Ziehungen.
   *  R46: Strecke ab Mitte bis tBasis + front (statt + radius) — WARUM: bei kleiner Front (Aufbau) läge sonst fast jede
   *  Ziehung außerhalb des Bandes und würde verworfen. */
  function blasenOrtGerichtet(aus, K) {
    const B = blaseIntern;
    if (B.tBasis < 0) { // größter Abstand Mitte → Rumpfoberfläche (hängt nur am Schiff)
      let t = 0;
      for (let q = 0; q < B.kugeln.length; q += 4)
        t = Math.max(t, Math.hypot(B.kugeln[q] - schiffMitte.x, B.kugeln[q + 1] - schiffMitte.y, B.kugeln[q + 2] - schiffMitte.z) + B.kugeln[q + 3]);
      B.tBasis = t;
    }
    const front = K.front, tmax = B.tBasis + front, ax = K.x, ay = K.y, az = K.z;
    // Basis senkrecht zur Achse
    const ux = Math.abs(ax) < 0.9 ? 1 : 0, uy = Math.abs(ax) < 0.9 ? 0 : 1;
    let bx = ay * 0 - az * uy, by = az * ux - ax * 0, bz = ax * uy - ay * ux; const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const cosK = B.cosK;
    for (let v = 0; v < FLAK_BLASE.versuche * 2; v++) {
      const ct = 1 - B.rnd() * (1 - cosK), st = Math.sqrt(Math.max(0, 1 - ct * ct)), ph = 2 * Math.PI * B.rnd();
      const c = Math.cos(ph) * st, s2 = Math.sin(ph) * st;
      const dx = ax * ct + bx * c + cx * s2, dy = ay * ct + by * c + cy * s2, dz = az * ct + bz * c + cz * s2;
      const t = tmax * Math.cbrt(B.rnd());
      const x = schiffMitte.x + dx * t, y = schiffMitte.y + dy * t, z = schiffMitte.z + dz * t;
      const h = rumpfAbstand(x, y, z);
      if (h >= FLAK_BLASE.innen && h <= front) { aus.x = x; aus.y = y; aus.z = z; return true; }
    }
    return false;
  }
  /** R45: nächster Rumpfoberflächen-Punkt zu (x,y,z) Schiffs-Lokal → Welt in aus. */
  function blasenQuelle(x, y, z, aus) {
    const K = blaseIntern.kugeln; let best = Infinity, q = 0;
    for (let k = 0; k < K.length; k += 4) { const h = Math.hypot(x - K[k], y - K[k + 1], z - K[k + 2]) - K[k + 3]; if (h < best) { best = h; q = k; } }
    const dx = x - K[q], dy = y - K[q + 1], dz = z - K[q + 2], dl = Math.hypot(dx, dy, dz) || 1, r = K[q + 3];
    let ox = K[q] + dx / dl * r, oy = K[q + 1] + dy / dl * r, oz = K[q + 2] + dz / dl * r;
    if (rahmen.aktiv) { drehe(rahmen.rot, ox, oy, oz, aus); aus.x += rahmen.pos.x; aus.y += rahmen.pos.y; aus.z += rahmen.pos.z; }
    else { aus.x = ox; aus.y = oy; aus.z = oz; }
    return aus;
  }
  /** Explosionen dieses Schritts: Konto (Rate · dt, ganze Explosionen, kein Zufall bei der Zahl), Deckel je Schritt,
   *  freier Platz im eigenen Ring, dann normale Detonation Sorte 10 über detoniere() (Schaden + Splitter an `ziele`).
   *  R46: Rate je Korridor = proSekunde · (1 − rest) · Stärke (ein voller Korridor = das R45-Feld mit EINER Gefahr —
   *  WARUM: dieses Bild hat der Nutzer abgenommen; ein zweiter Korridor nimmt dem ersten nichts weg), Rundum-Rest =
   *  proSekunde · rest · größte Stärke. Je Explosion EINE Zufallszahl wählt den Korridor nach Rate. Zünden auch beim
   *  Abbau, bis die Stärke 0 ist. */
  function blasenSchritt(dt, ziele) {
    const B = blaseIntern, L = blase.korridorListe, rest = FLAK_BLASE.gefahr.rest;
    B.takt++;
    gefahrSammeln(ziele);
    korridoreZuordnen(dt);
    if (blase.korridore === 0) { B.konto = 0; return; } // kein Korridor (mehr) → nichts zu zünden
    let summe = 0, maxS = 0, maxF = FLAK_BLASE.innen;
    for (let k = 0; k < KM; k++) {
      const K = L[k], r = K.aktiv ? blase.proSekunde * (1 - rest) * K.staerke : 0;
      B.rate[k] = r; summe += r;
      if (K.aktiv && K.staerke > maxS) { maxS = K.staerke; maxF = K.front; }
    }
    const rund = blase.proSekunde * rest * maxS, gesamt = summe + rund;
    B.konto += gesamt * dt;
    let n = Math.floor(B.konto); B.konto -= n;
    if (n > FLAK_BLASE.jeSchritt) { blase.gedeckelt += n - FLAK_BLASE.jeSchritt; n = FLAK_BLASE.jeSchritt; }
    for (let e = 0; e < n; e++) {
      // WARUM nie einen lebenden Platz nehmen: sonst stiller Schadensverlust (R40 ueberschrieben)
      if (blaseRing.rest[blaseRing.zeiger] !== 0) { blase.gedeckelt++; continue; }
      let r = B.rnd() * gesamt, k = 0;
      while (k < KM && r >= B.rate[k]) { r -= B.rate[k]; k++; } // k = KM → Rundum-Rest
      const ok = k < KM ? blasenOrtGerichtet(tmp, L[k]) : blasenOrt(tmp, maxF);
      if (!ok) { blase.verworfen++; continue; }
      let x = tmp.x, y = tmp.y, z = tmp.z;
      if (rahmen.aktiv) { drehe(rahmen.rot, x, y, z, tv2); x = tv2.x + rahmen.pos.x; y = tv2.y + rahmen.pos.y; z = tv2.z + rahmen.pos.z; }
      // R45 (reine Optik): Startpunkt des Grafik-Geschosses = nächster Punkt der Rumpfoberfläche (Kugel mit kleinstem
      // Abstand), kein Zufall → Prüfsumme/Schaden unverändert
      blasenQuelle(tmp.x, tmp.y, tmp.z, tv2);
      detoniere(x, y, z, 'blase', ziele, SORTE_BLASE, 0, -1);
      const dq = ereignisse.detonationen[ereignisse.detonationen.length - 1];
      if (dq) { dq.quelle.x = tv2.x; dq.quelle.y = tv2.y; dq.quelle.z = tv2.z; }
      blase.gezuendet++;
    }
  }

  /** Splitterwolken der Blase wirken nach (wie splitterSchritt, Werte FLAK_BLASE.sorte). WARUM eigene Schleife mit
   *  Quadrat-Vortest statt hypot: bei 192 Wolken × 150 Zielen kostete hypot > 1 ms je Schritt (Ziel ≤ 0,5 ms). */
  function blasenSplitterSchritt(dt, ziele) {
    const S = FLAK_BLASE.sorte, R = S.splitterRadius, k0 = S.splitterDps * dt / S.splitterDauer, pos = blaseRing.pos, rest = blaseRing.rest;
    for (let i = 0; i < NB; i++) {
      if (!rest[i]) continue;
      const sx = pos[i * 3], sy = pos[i * 3 + 1], sz = pos[i * 3 + 2], k = k0 * rest[i];
      for (let j = 0; j < ziele.length; j++) {
        const ziel = ziele[j];
        if (!ziel.aktiv) continue;
        const dx = ziel.pos.x - sx, dy = ziel.pos.y - sy, dz = ziel.pos.z - sz, g = R + ziel.r, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= g * g) continue;
        const ab = Math.sqrt(d2) - ziel.r;
        treffe(ziel, gepanzert(ziel, k * (1 - Math.max(0, ab) / R * 0.5)));
      }
      if (--rest[i] === 0) blase.wolken--;
    }
  }

  /** befehle[i] gehört zu tuerme[i] (Turm-Reihenfolge); fehlt er, hält der Turm still. */
  function schritt(dt, befehle, ziele) {
    schrittNr++;
    ereignisse.schuesse.leeren(); ereignisse.detonationen.leeren(); ereignisse.treffer.leeren(); ereignisse.einschlaege.leeren();
    ereignisse.zerlegungen.leeren(); // R40
    splitterSchritt(dt, ziele);           // Nachwirkung älterer Detonationen (die neue wirkt in diesem Schritt sofort)
    if (blase.wolken > 0) blasenSplitterSchritt(dt, ziele); // R42 (läuft nach dem Ausschalten aus)
    if (wuchtAktiv > 0) { if (WAFFEN_TYP.flak.normal.raster) rasterBauen(dt, ziele); else rasterVoll = true; } // R37: nur mit Vollgeschossen im Flug
    geschosseSchritt(dt, ziele);          // erst fliegen (neue Geschosse starten an der Mündung, sichtbar ab diesem Bild)
    teileAnlegen(dt);                     // R40: Teile der Zerlegungen dieses Schritts (vor den neuen Schüssen der Türme)
    if (blase.an) blasenSchritt(dt, ziele); // R42: Explosions-Blase (aus → kein Zufall, keine Ereignisse)
    for (let i = 0; i < tuerme.length; i++) turmSchritt(tuerme[i], dt, befehle ? befehle[i] : null);
    for (let i = 0; i < tuerme.length; i++) weltMuendung(tuerme[i]); // auch stillstehende Türme fahren mit dem Schiff
  }

  /** FNV-1a über Turmwinkel, Geschosse und Ereigniszahlen (Gleichlauf-Prüfung). */
  function pruefsumme() {
    let h = 2166136261 >>> 0;
    const mische = (v) => { h ^= (Math.round(v * 1000) | 0); h = Math.imul(h, 16777619) >>> 0; };
    mische(schrittNr);
    // R41: Schrot-Türme erst, sobald eine Ladung fiel (WARUM: mit Schrot-Turm, aber feuer = false bitgleich zu R40)
    for (const t of tuerme) { if (t.typ === 'schrot') continue; mische(t.gier); mische(t.nick); mische(t.schuesse); }
    // R23: Zustand der Gatlings/Hauptbatterie nur am Schiff (WARUM: Prüfstand-Prüfsumme bleibt wie R22)
    if (amSchiff) for (const t of tuerme) { if (t.typ === 'schrot') continue; mische(t.spin); mische(t.konto); mische(t.nachladeRest); mische(t.munition === 'panzer' ? 1 : 0); }
    // R37: Gatling-Munition nur, wenn NORMAL geladen oder ein Wechsel läuft (WARUM: bei FLAK bitgleich zu R36)
    if (amSchiff) for (const t of tuerme) if (t.gMunition !== 'flak' || t.gWechselRest > 0) { mische(t.gMunition === 'normal' ? 7 : 3); mische(t.gWechselRest); }
    // R40: Labor-Gatling (ohne Schiff) wie am Schiff; Zerlegungen nur, wenn es welche gab (WARUM: Prüfstand bitgleich)
    if (!amSchiff) for (const t of tuerme) if (t.gatling) { mische(t.spin); mische(t.konto); }
    if (geschosse.zerlegungen > 0) { mische(geschosse.zerlegungen); mische(geschosse.teile); }
    // R42: Blase erst, sobald sie etwas tat (WARUM: aus = bitgleich zu R41)
    if (blase.gezuendet + blase.gedeckelt + blase.verworfen > 0) { mische(blase.gezuendet); mische(blase.gedeckelt); mische(blase.verworfen); mische(blase.wolken); mische(blase.korridore); } // R46 korridore
    if (geschosse.schrotLadungen > 0) {
      mische(geschosse.schrot); mische(geschosse.schrotLadungen); mische(geschosse.schrotOhneBand);
      for (const t of tuerme) if (t.typ === 'schrot') { mische(t.gier); mische(t.nick); mische(t.schuesse); mische(t.abklingen); }
    }
    for (let i = 0; i < N; i++) if (geschosse.aktiv[i]) { mische(i); mische(geschosse.pos[i * 3]); mische(geschosse.pos[i * 3 + 1]); mische(geschosse.pos[i * 3 + 2]); }
    mische(ereignisse.detonationen.length); mische(ereignisse.treffer.length); mische(splitter.anzahlAktiv);
    return h.toString(16);
  }

  zuruecksetzen();
  /** R36 (Nahabwehr, Prüfer-Muss): Schaden einer anderen Waffe an `ziel` in ereignisse.treffer dieses Schritts
   *  (zusammengefasst je Ziel wie treffe()). NACH schritt() aufrufen — schritt() leert die Liste. Die Angreifer verbuchen
   *  ihn im nächsten Schritt wie Flak-Schaden (keine Änderung an der KI nötig). Panzerung rechnet der Aufrufer. */
  function fremdTreffer(ziel, schaden) { if (schaden > 0) treffe(ziel, schaden); }

  return { tuerme, geschosse, splitter, ereignisse, schritt, zuruecksetzen, pruefsumme, einstellen, einstellung, setzeRahmen, rahmen, setzeReichweite,
    erreichbar, amSchiff, fremdTreffer, setzeGatlingMunition, setzeBlase, blase, get gatlingWahl() { return gatlingWahl; }, get schrittNr() { return schrittNr; } };
}
