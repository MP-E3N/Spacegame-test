# Lernbuch bildpruefer

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runde 5 / Testrunde 1 — Bündigkeit mit Zahlen: senkrechte Strahlen (Mitte + 4 Ecken des Sockels) gegen
  Rumpfdreiecke; Spalt > 0 = schwebt. Hüllquader in Turm-Koordinaten zeigen, ob Turmteile anschließen. Bei verdecktem
  Pane ist kein Screenshot verlässlich.
- 2026-11-15 Runde 6 — Startkamera immer mit Vordergrund-Objekt prüfen, reiner Himmel wirkt maßstablos. Zielmarker
  (rotes Auge) per Pixelzählung prüfen (0 Treffer = nicht lesbar → Mindestgröße in Pixeln, jetzt 78 rote Px). Verdecktes Pane:
  Screenshot zeigt nur ein Viertel, rAF läuft nicht → spiel.bilder(n) nutzen, Canvas-Größe per JS gegenprüfen.
- 2026-11-15 Runde 7 — Pixelstatistik nur im selben JS-Aufruf direkt nach spiel.bilder() lesen (sonst Puffer leer).
  Heller Fleck: Ausschnitt-Helligkeit gegen Gesamtbild (112 vs 72 → nach Fix 59 vs 57). Spuren-Auslauf ~1,5 s ist kein Fehler.
- 2026-11-15 Runde 8 — Streuung über labor.flak.ereignisse.detonationen je bilder(1) gegen labor.drohnen.ziele[].pos
  messen (Perzentile statt Augenmaß). Spurbreite schnell gerechnet: px = Breite·(H/2)/tan(fov/2)/Abstand. Leuchtspuren
  laufen erst im Nahbereich, vorher etwa 30 bilder laufen lassen. Überdeckung von HUD-Feldern per getBoundingClientRect.
- 2026-11-15 Runde 9 — Abstand der Detonationen längs/quer zur Drohnengeschwindigkeit zerlegen (negativ längs = Vorhalt
  fehlt). Nach Kamerawechsel bildzeit zweimal messen (erstes Bild = Kompilierzeit). FEHLER: Zielfeuer-Kugel während des
  Nahbereichs gemessen (dort bewusst klein) → falsches Muss. Messungen nach Lage trennen (ki.lage.nahbereich).
- 2026-11-16 Runde 10 — Sperrfeuer-Sättigung: Abstand zur nächsten Drohne plus Längsanteil getrennt nach
  ki.lage.nahbereich messen (fern: p50 163 m, 73 % vor der Drohne). Befehlsparameter (labor.ki.befehle[].streuKugel/
  streuTiefe) direkt lesen statt Modus aus dem HUD ableiten. Nicht unbekannte Felder als Funktion aufrufen (bricht die Messung ab).
- 2026-11-16 Runde 11 — Regler einzeln testen (standard() → setze() → bilder(300)), Pixel per gl.readPixels direkt nach
  bilder(1). Bei Umschalt-Tasten den Zustand VORHER lesen (Taste R „öffnete nicht“ = Feld war schon offen).
- 2026-11-19 Runde 12 — computer.type erzeugt im verdeckten Pane keine keydown-Ereignisse → Tastensperre in Feldern per
  dispatchEvent(KeyboardEvent, bubbles) mit Gegenprobe auf body. Streuung je Regler nur nach labor.zuruecksetzen()
  vergleichen. Testdateien, die man anlegt, im Bericht nennen (oder selbst löschen). Konsolenfehler vor dem Melden im
  Netzprotokoll zuordnen (der 400 war ein absichtlicher Test).
- 2026-12-03 Runde 36 (Blase, Kino, Kapitänsposten) — Das Spiel lief zwischen den Aufrufen in Echtzeit weiter; kurze Blitze und
  Kino-Schnitte wurden verpasst (Befund „keine Explosion“, „kein Rohr“ — PL fand beides im pausierten Bild). Lehre: vor Screenshots
  PAUSE (Knopf #pause-knopf), dann spiel.bilder(n) — seit R36 steht auch die Kino-Regie in der Pause. Verfolgerkamera ist zu weit für
  Lafetten-Prüfungen. Vollbild-Streifen mit einem zweiten Bild gegenprüfen. Testfelder vor Abdeckungsprüfungen schließen.
- 2026-12-05 Runde 37: Unter spiel.bilder() läuft im verdeckten Pane die Echtzeit weiter → Ereignis auslösen, wenige Bilder und
  Screenshot in direkt aufeinanderfolgenden Aufrufen, Abstand (raketen.pos/aktiv) mitloggen. Vor einem Urteil „sieht aus wie X“ prüfen,
  ob das Objekt überhaupt im Bild ist (Vector3.project(camera) → |x|,|y| < 1): die „Laserstriche“ waren Weltraumstaub, die Raketen lagen
  außerhalb. Kamera festsetzen: spiel.kamera.update = () => {} und bild.camera selbst stellen (danach neu laden).
- 2026-12-06 Runde 40 — Referenzbilder des Nutzers als Maßstab für Stimmung, nicht zum Kopieren. Soll „Lichthof dominiert, Funken unsichtbar“ war richtig und wurde in derselben Runde behoben. Leuchtspur-Länge ist Nutzerwahl aus R39 → als Frage melden, nicht als Muss.
- 2026-12-06 Runde 41 — Im verdeckten Pane laufen Knopf/J nicht und es gibt kein brauchbares Bild → vorher sichtbar machen lassen. Salven nur über gefecht.befehl (prüft Mindestabstand 1000 m); Direktaufruf aus 450 m ergab einen falschen Muss-Verdacht.
- 2026-12-06 Runde 42 — gefecht.html hat kein spiel.ansicht. Raketen: gefecht.raketen.pos/aktiv, Detonationen:
  spiel.flak.ereignisse.detonationen; Richtungsprüfung per Cosinus zur mittleren Raketenrichtung (Median 0,96). Nach jedem
  Regler-Ereignis den Modell-Zustand lesen, nicht die Beschriftung (Anzeige 4, Modell 1 → echter Drossel-Fehler).
  Pane vorher per show_pane einblenden.
