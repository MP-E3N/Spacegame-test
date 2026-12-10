# Lernbuch pruefer

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runde 5 Zwischenstand — Einmal-Befehle nicht nur auf „einmal verbraucht“ prüfen, sondern ob die Meldung zum
  Sim-Ergebnis passt (Wrack). Kollision mit Grobtest: gilt die Lage nach dem Herausschieben auch für übersprungene Felsen?
  Stille Abbrüche (return statt throw) lassen Grafik und Sim auseinanderlaufen.
- 2026-11-15 Runde 6 — Test „verbotene APIs“ immer auf ALLE Ordner unter src/sim richten (jetzt in tests/schiffe.mjs).
  Bei Zählern prüfen, was ein „Ereignis“ ist: Splitter-Ticks je Schritt sind keine Treffer (HUD zeigt jetzt Schaden in HP).
  Ein Modul, das eine Ereignisliste leert, muss NACH dem lesenden Modul laufen.
- 2026-11-15 Runde 7 — Bei Betriebsart-Schaltern BEIDE Richtungen prüfen (übernimmt der Wechsel Richtung UND Abstand?);
  ein Sprung ist im Test unsichtbar, solange der Test den Schalter nie mitten im Lauf umlegt.
- 2026-11-15 Runde 8 — Bei Umschaltern prüfen, ob zuruecksetzen() den umgeschalteten Wert mit zurücksetzt (sonst gibt es
  nur Gleichlauf, solange der Aufrufer ihn jeden Takt neu setzt). Mindestmaße (toleranzMin) gegen Deckel (0,05·d) bei
  kleinem d gegenrechnen. Beide Befunde in derselben Runde behoben.
- 2026-11-15 Runde 9 — Kein Sprung der Kastenmitte heißt nicht kein Sprung der Rohre: Neuverteilung der Türme gesondert
  messen. Wächter, die nach einer Balance gelockert werden, an die Zahlentabelle koppeln statt an eine feste Zahl nahe null.
- 2026-11-16 Runde 10 — Neue Zustandsfelder in einem Vorrat (schirmVorrat) brauchen den Reset in zuruecksetzen(), nicht
  nur in einem „bereit“-Startblock: setzt ein anderer Pfad (feste Wand) das Flag, bleiben alte Werte stehen. Gleichlauf
  auch als Reset → Modus A → Modus B gegen eine frische Instanz prüfen. Gegenprobe: alten Stand per git archive ins Scratchpad.
- 2026-11-16 Runde 11 — Wird ein Deckel zum Regler, alle Leser des Deckels suchen: die Waffe nutzte den Reglerwert, die
  KI-Toleranz noch die Konstante. Gefährlich ist die Richtung, in der der Regler UNTER der Konstante steht.
  Bitgleichheit „ohne Regler“ gegen den alten Stand per git archive prüfen, nicht nur gegen Standardwerte im neuen Code.
- 2026-11-19 Runde 12 — Server-Middleware ohne Browser prüfen: vite.config.js ins Scratchpad kopieren (defineConfig durch
  x=>x ersetzen), Handler mit Readable-req/Fake-res aufrufen. Prüfen: Status bei kaputtem JSON/URI (400 statt 500),
  Spread-Reihenfolge (überschreibt der Body Kopf-Felder?). Schutzbedingungen mit Vorzeichen-Abkürzung (kN < 0) gegen alle
  Achsen gegenrechnen, die das Ergebnis verschieben (kG). Eigene Reset-Vergleiche: nach dem Reset denselben Plan.
- 2026-11-21 Runde 14 — Schaden über zwei Module (Angreifer meldet, Gefecht-Welt zieht ab): drei Summen vergleichen
  (Rückgabe je Takt, Zähler der Welt, Statistik des Melders) plus HP-Differenz. Wrack-Test: hp = 0 von außen, 30 s laufen.
  Im Wrack-/Halt-Zweig nach Spread-Objekten je Takt suchen — Gleichlauf-Tests sehen sie nicht.
- 2026-11-22 Runde 15 (Werft) — Eigener Test-Katalog im Test → Prüfung parallel zum Bau. Fand: Startteil hing an der
  Listenreihenfolge (nur im Fall mit zwei Wurzeln sichtbar), Rumpf mit Turmpunkt auf Turmpunkt (→ Buchse/Stecker). Lehren:
  „ungeordnete Liste“ mit allen Fehlerfällen und allen Verschiebungen prüfen; Gegenproben so wählen, dass die Prüfung
  anschlagen kann; Andock-Drehungen brauchen eine Bezugsachse. 55 Zeilen, 0,4 s.
- 2026-11-22 Runde 16 (Form-Werkstatt) — Nahtpunkte zwischen Profil-Ecken auf doppelte Punkte prüfen; Spiegelung (det −1)
  dreht die Wicklung. Sollwerte aus der exakten Formel (Prismatoid), nicht aus dem aktuellen Verhalten (Kegel-Zeile hielt
  +7 % Trapezfehler fest und wurde beim Beheben rot). 63 Zeilen, 1,2 s.
- 2026-11-26 Runde 18 (tests/ziehen.mjs) — Test gegen eine eigene Ersatz-Umsetzung im Scratchpad vorab laufen lassen →
  zeigt, dass die Prüfungen anschlagen. Bei Klemmung immer gegen das ZURÜCKGEGEBENE d prüfen, nicht gegen das gewünschte
  (eine Zeile war deshalb rot). Durchsicht: Einfang-Phase + stopPropagation gegen OrbitControls' document-Pointerup prüfen.
- 2026-11-26 Runde 19 (tests/bauteile.mjs) — Bei unbekannten Schwellen „Code vorhanden + zeigt aufs Teil“ prüfen; nach dem
  Merge zwei Fälle angepasst (Klickpunkt im Rumpf wird bewusst auf die Fläche gelegt; Schräge muss über der Schwelle liegen).
  Kopien gegen ALLE Kopien auf gleiche Lage prüfen (Befund bauteilListe).
- 2026-11-26 Runde 20 (tests/generator.mjs) — Erst gegen einen bewusst schwachen Ersatz-Generator (GENERATOR_MODUL) laufen
  lassen: echte Fehler wurden rot, alle Gegenproben schlugen an. Gegen den echten Generator drei Annahmen im Test falsch
  („Heck = Hauptrumpf“, „Standard je Regler statt je Klasse“, „Anzahl immer genau“). Lehre: Bezugskörper aus der Geometrie
  bestimmen (hinterster Körper), nicht aus der Rolle; uncommitteten Stand schreibgeschützt über den Modulpfad prüfen.
- 2026-11-28 Runde 21 (tests/kanten.mjs, tests/gefecht.mjs) — Anker auf dem Referenz-Commit messen (MESSEN=1), Fingerabdruck
  aus Float64-Bits statt pruefsumme (zählt leere Plätze, Reset-Befund). Form-Zeilen an „Form wirklich genutzt“ koppeln,
  zu jedem „0 Treffer“ eine Gegenprobe ohne Sperre. Rundungs-Soll aus dem Polygon mit N Sehnen. Eine Prüfung für eine
  später gestrichene Funktion (kanteFlaechen) → bei Schnittstellen-Änderungen nachfragen.
- 2026-11-28 Runde 22 — Darf sich ein Erzeuger ändern (Version), alte Formen als Datei unter tests/daten festhalten.
  CSG läuft in node schnell genug → Dichtheit messen (tests/dicht.mjs), nicht schätzen. Rückbau-Zeilen an „Operation war
  wirksam“ koppeln, sonst auf dem alten Stand trivial grün.
- 2026-11-28 Runde 23 (Durchsicht Zentrale) — Wird ein Befehl per Object.assign in ein festes Objekt gemischt, eine Runde
  mit TEILBEFEHLEN fahren ({ hebel }): Autopilot-Werte und stopp blieben kleben (Schiff drehte nach kursAus weiter).
  Gleichlauf-Tests sehen das nicht (beide Läufe gleich falsch). Bei „von hinten abschalten“ prüfen, welche Typen hinten
  stehen. Zielvorgabe über alle Takte messen (Anteil), nicht nur ob das Feld ankommt.
- 2026-11-28 Runde 24 (Durchsicht Brücke/Route) — Tasten-Verteiler in der Einfang-Phase hatte drei Klebe-Pfade (Alt+Tab,
  Range-Schieber als „Feld“, Auto-Repeat nach Übernahme), keiner im Test sichtbar. Lehre: Zustandstabelle Modus × Taste ×
  keydown/keyup/repeat/blur; jedes „aus“ prüfen, ob blur es wieder einschaltet; Anzeige an ALLE Sim-Schalter koppeln
  (Bahn ohne route.folgt); Ruder-von-Hand-Bedingung gegen ALLE Befehlsfelder. npm test 51 s, Vorhersage 1,7–2,7 ms.
- 2026-11-28 Runde 25 (Durchsicht Brücke R25) — Gehbogen-Vorzeichen per Ableitung prüfen: dP/dw gegen „Bild-rechts =
  vorn × oben“ (stimmte). Ring gegen die ECHTE raum.js im Scratchpad abtasten: Einsteigen griff nur in ±36°, obwohl der Bogen
  ±160° hat (Ring vs. Kandidat-Suche in zwei Funktionen). DOM-Schilder per Vector3.project: matrixWorldInverse erst nach
  render() aktuell → updateMatrixWorld vor der Projektion. Deckel × Amplitude gegen die Protokoll-Grenze rechnen (1,3 × 4 cm).
  Zeitgrenzen-Risse unter Parallel-Last einzeln nachmessen (Generator 16,6 ms bei 50 ms). npm test 60 s.
- 2026-12-03 Runde 35 (Durchsicht Action-Kamera, Tafel-Ruhe) — Leser, die während einer Pause ruhen, sehen beim Aufwachen alte
  Zähler als neue Ereignisse (Phantom-Treffer) → nach Lücken > N Takte neu einlesen. Statusfelder (t.scharf) erst NACH dem Zweig
  setzen, der sie bestimmt, nicht nach einem Platzhalter-Wert. Hysterese immer mit eigenem Feld, nicht mit dem Anzeige-Wert.
- 2026-12-03 Runde 36 (Frühwarnung + Durchsicht Abwehrblase) — Neue Sim-Teile mit Zufall: EIGENER Strom und standardmäßig aus, dann
  bleiben die Anker bitgleich. Wenn die Seite einen Schalter per Befehl über die Warteschlange setzt, die Rückgabe auswerten (in der
  Pause leert sich die Schlange nicht → Anzeige ≠ Sim). Prüfen, ob die neue Waffe im Standardfall überhaupt feuert (Jäger: 0 Stöße
  bei 120 m) — grüne Quoten für Raketen sagen nichts über die zweite Zielart.
- 2026-12-05 Runde 37 Frühwarnung: Neuen Wert nicht in ein bestehendes Enum-Feld schreiben, das eine Code-Tabelle in der Prüfsumme hat
  (MUN_CODE[...] → NaN). Vor jeder neuen Munition alle Stellen suchen, die das Feld JEDEN Takt überschreiben. Neue Taste an Posten gegen
  die bestehende Belegung je Posten prüfen (Kapitän A/D = Ring). Zwischenstand: Messskript mit plan(g, t) + Prüfsumme jeden Takt auf
  Number.isFinite; Umschalt-Knöpfe in der Pause rechnen vom wartenden Befehl, nicht vom Sim-Stand.
- 2026-12-06 Runde 40 — Bitgleichheit mit „Bollwerk ohne Zerleger“ bewiesen, dann neue Anker mit WARUM. Fehlerbild: Test ersetzte `ereignisse.zerlegungen` durch ein Array → TypeError erst im nächsten Sim-Schritt. Ereignislisten nur über leeren()/neu() füllen.
- 2026-12-06 Runde 41 — Ohne-X-Beweis kaskadiert (ohne Schrot = R40, ohne Schrot+Zerleger = R39). Gewollte Änderungen nicht über Grenzen lösen, sondern Szenario ohne die neue Waffe + Zeile „mit ≥ ohne“. Testdateien teils CRLF → Patch-Skripte normalisieren.
- 2026-12-06 Runde 42 — Grenzverletzung in Grafik/Kamera nach Sim-Änderung: das nur angezeigte Feld (zielId) im Test-Klon
  je Schritt auf null setzen — bleibt der Wert, liegt es an der Sim, Grenze darf angepasst werden. Gegenproben mit kleinem
  gültigem Wert statt 0 (0 legte die KI lahm). Fingerabdruck über Object.keys(zaehler) macht jedes neue Zählerfeld zum
  Ankerbruch → Zähler neuer Funktionen ins eigene Objekt. CRLF-Dateien mit Edit statt sed.
- 2026-12-10 Runde 46 (Testrunde nach 3 Runden ohne npm test) — Beobachtung: 7 Dateien rot, „Hand schießt nicht“ sah nach
  Fehler aus. Ursache: R43 (Gatlings nur Vollgeschoss) → 3 Boote überleben, schießen die obere Batterie kaputt → Turm in
  tuermeAus. Änderung: je roter Zeile Zustand des Turms dumpen (tuermeAus, feuer, konto), Szenario entschärft statt Grenze
  gelockert; Anker über „Stand mit den Schaltern zurück = alte Anker“ bewiesen (git archive + 3 Zeilen sed). Messung: alle
  Ursachen gewollt, 0 echte Fehler; 2 Zeitzeilen nur unter Parallel-Last rot. Lehre: Balance-Änderungen brechen Tests über
  Nebenwirkungen (Schaden, Zielwahl ≤ 2 je Ziel) — erst „wer hat den Turm abgeschaltet?“, dann Erwartung ändern; npm test
  jede Runde laufen lassen, sonst stapeln sich Ursachen.
