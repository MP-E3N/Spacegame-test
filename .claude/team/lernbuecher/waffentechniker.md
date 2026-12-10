# Lernbuch waffentechniker

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runde 4 (Bestandsaufnahme) — turm() fügt Rohre und Gehäuse zu einem Mesh; Turmpositionen nur in der Grafik.
  Lehre: Bei 650 m/s ≈ 11 m pro Schritt → immer Strecke gegen Kugel testen, nie Punkt. Unten montierte Türme
  (rotation.z = π) spiegeln das Vorzeichen der Seitenrichtung.
- 2026-11-15 Runde 6 (Flak-Labor) — Beobachtung: Ereignisse je Schritt gehen bei 0..6 Schritten pro Bild verloren.
  Ursache: Grafik liest nur einmal pro Bild. Änderung: grafik.nachSchritt(flak) nach jedem Sim-Schritt. Messung: 60 Schuss/s,
  0,006 ms/Schritt, Gleichlauf ok. Lehre: Ereignisse immer pro Schritt abholen; Zünder in ganzen Schritten; Annäherungszünder
  als Strecke in Relativbewegung; parallele Nachbarrohre schneiden sich bei flachem Nick. GLSL: smoothstep nie mit edge0 > edge1,
  in Shader-Kommentaren nur ASCII.
- 2026-11-15 Runde 6 (Nachauftrag) — Beobachtung: Sperrfeuer 0 Abschüsse/70 s, Zielfeuer 37. Ursache: Detonation wirkt nur
  1 Schritt, Wand in 0,4 s gequert. Änderung: Sperrgranate mit Splitterwolke (40 m, 0,7 s, 350/s), Zielgranate nur Sofortschaden 11,
  Treffer je Ziel/Schritt zusammengefasst, Nachbar-Sperre. Messung: Sperrfeuer 800 m 7, Zielfeuer 21 Abschüsse/70 s.
  Lehre: Balance nur im echten Labor (KI + Drohnen) messen; ein Hebel pro Modus statt eines globalen Werts.
- 2026-11-15 Runde 7 — Leuchtspur auf Befehl: Anteil per Zähler statt Zufall → Prüfsumme mit/ohne Spur gleich. Lehre:
  Darstellungs-Schalter nie aus dem Sim-Zufall ziehen.
- 2026-11-15 Runde 7 (Testrunde) — Weiße Glut vor der Batterie-Kamera: Blitz 4 m in 30 m ≈ 136 px bei HDR 14 → Bloom.
  Änderung: Glühen je Art in px gedeckelt (Blitz 18, Kern 300), unter 80 m gedämpft, Mündungsrauch ohne Glut. Lehre: jeder
  Effekt braucht eine Nahgrenze; Größe in Bildschirm-Pixeln denken. Wattewurst → Größe 0,6–1,3 + Zünder ±8 % (Sperr).
- 2026-11-15 Runde 8 — Beobachtung: Ohne Annäherungszünder fiel der Schirm-Durchflug von 75 auf 21 HP. Ursache: Die
  Sperr-Werte waren mit Annäherungszünder gemessen, der war der eigentliche Treffer. Änderung: Streukugel je Granate,
  Zündort mit Bruchteil des letzten Schritts, v0 je Turm, Sperr-Splitter 45 m / 0,9 s / 500 HP/s. Messung: Kugel-Median
  15,92 m (Soll 15,9), R = 0 → 0,8 m bei jeder v0-Stufe, Durchflug 46 HP. Lehre: Abgeschaltete Mechaniken auf ihren
  Balance-Anteil prüfen. Ganze Schritte reichen für den Zähler, für den Ort nicht. Umschaltwerte in zuruecksetzen() mitnehmen.
- 2026-11-15 Runde 9 — Effekt-Ring mit gemischten Lebensdauern (kurz/lang) ersetzt schon bei halb vollem Vorrat lebende
  Wolken → nächster freier Platz ab dem Zeiger + Zähler ueberschrieben (277 → 0 in 120 s). Verzögerte Effekte über
  negatives Alter, alle Schleifen müssen a < 0 überspringen.
- 2026-11-16 Runde 10 — Kugel → Ellipsoid (quer 0,18·d bzw. 0,10·d mit Leuchtspur, längs 0,35·d über den Zünder),
  dieselben 3 Zufallszahlen, rq = rt ergibt die alte Kugel. Zähler gedeckelt macht stumme Kürzungen sichtbar. Lehre:
  Deckel und Testerwartung auf dieselbe Bezugsstrecke rechnen (Mündung statt Zapfen, sonst 1,5 % Fehler); Leuchtspur vor
  der Streuung festlegen, wenn sie einen Deckel bestimmt. Vorrat 1024/384 bei 60 Det./s: 686/108 belegt, 0 überschrieben.
- 2026-11-16 R10-Fix — Additive Glutkerne vieler Detonationen auf einem Fleck werden zum weißen Ballen. Zusatzeffekte
  nur kurz glimmen lassen, ein Kraft-Budget je Bild (KERN_BUDGET) einbauen und Abschüsse davon ausnehmen. Test-Wächter
  nicht mit fester Zahl, sondern aus Bezugsläufen mit Einheitswerten ableiten (Schaden ist linear).
- 2026-11-16 Runde 11 — Reine Füll-Effekte brauchen eine Reserve im Vorrat, sonst verdrängen sie die echten (2806
  überschrieben). Regler multiplizieren nur und ändern die Zahl der Zufallsaufrufe nicht → Standard bleibt bitgleich.
  Vergleich reihenfolgefrei, weil ein größerer Vorrat die Plätze und damit die Zeichenreihenfolge ändert.
- 2026-11-19 Runde 12 — Deckel 0,60/0,80, Sperr-Schutz, Zusatz bis 120 m. Zielfeuer 21,5 % gedeckelt trotz Querdeckel
  0,60: Ursache Leuchtspur-Granaten (Deckel 0,10) mit Zielkugel 320 m — per Gegenlauf (Leucht-Deckel 1 → 3,7 %)
  zugeordnet. Lehre: Kürzung erst per Gegenlauf einer Ursache zuordnen, dann den Besitzer nennen. Sperren, die nur das
  Rohr prüfen, gelten nicht für Granaten mit Versatz: im Schuss nachziehen, ohne Zufall.
- 2026-11-21 Runde 13 — Nutzer wollte „mehr Explosion, weniger Rauch“: Kern-Budget wächst mit der Helligkeit, Taste T
  Leuchtspur dauerhaft (nur Optik). Lehre: ein Budget muss mit seinem Regler mitwachsen.
- 2026-11-21 Runde 14 — Rauch bei Feuer halt: Füll-Flak Quelle B las die Räume der KI, die ohne Feuer weiterbestehen →
  Füllung nur bis 0,5 s nach dem letzten Schuss. Flak am Schiff über Montage-Rahmen (lokal rechnen, beim Abschuss in Welt
  drehen, vorPos aus dem vorigen Rahmen): Prüfstand bitgleich, Richtungsfehler 0, Sperrverletzungen 0, 0,027 ms/Schritt.
  Lehre: Darstellungsquellen an das echte Ereignis koppeln, nicht an den Planungszustand. Bitgleichheit: Differenzen zum
  Bezugswert rechnen (1,4 + 3,8 ≠ 5,2). Dateien kommen mit CRLF — Ersetzungsskripte müssen \r\n behandeln.
- 2026-11-26 Runde 19 (geschuetze.js) — Höhenprobe gegen Form-Lofts statt fusspunkt(TEILE); tragend nur, was von unten
  bis auf Fußhöhe reicht (schwebende Platte hob sonst den Turm). Gier-Spiegel: x/y g → −g, z g → π − g. Erst profilieren,
  dann optimieren (Zwischenlisten waren der Engpass, 7 → 3,4 ms).
- 2026-11-28 Runde 21 — Form im Gefecht: Rumpfsperre aus Höhenfeld (senkrechte festStrecken-Proben, 0,5 m) statt aus den
  Kollisionskugeln (zu groß). Ein Turm mit Zapfen im Material lässt trotz Höhensperre steile Schüsse zu (Strahl beginnt im
  Rumpf) → Zapfen per punktInForm prüfen, Turm ganz sperren, als stumm melden. Bollwerk bitgleich, 0 Rumpftreffer bei
  ~31 000 Strahlen. Lehre: eine Höhen-Sperre gilt nur für Strahlen, die außerhalb beginnen; Bezug vor der ersten Änderung speichern.
- 2026-11-28 Runde 22 — Neustart ≠ frisch: Resets setzten nur verhaltensrelevante Felder zurück (6729 Restfelder).
  Grundzustand an einer Stelle für Erzeugen und Neustart (ST_GRUND), Pools vollständig füllen. Lehre: ganzen Objektgraphen
  vergleichen (frisch gegen Neustart) — die Prüfsumme sieht nur, was sie mitzählt.
- 2026-11-28 Runde 23 — Beobachtung: mit Gatling blieb die Abschussrate gleich, der Rumpfverlust halbierte sich (5,9 → 3,0
  %/min). Ursache: Abschüsse/min begrenzt der Nachschub an Angreifern; mehr Feuerkraft tötet Boote nur früher. Änderung:
  Schadensfaktor auf den Rumpfverlust eingestellt (0,2), Vorräte vergrößert, Gatling-Wolken/Spuren per Zähler ausgedünnt.
  Messung: 12,0/11,3 Abschüsse, −6,5/−7,7 %/min (R22 −5,9/−7,6); Panzerboot mit Panzergranaten 8,6 s, nur Flak 113 s.
  Lehre: Balance an der empfindlichen Größe (Schaden am eigenen Schiff) messen; neue Mechanik hinter Schalter (amSchiff,
  typ), dann bleibt der Prüfstand bitgleich.
- 2026-12-02 Runde 34 — Handsteuerung als gewöhnlicher Turmbefehl (Punkt an der Kranzachse in Reichweite, toleranz π) statt
  neuer Richtregel: Grenzen, Sperren und Richttempo kommen umsonst mit (0 Verletzungen bei 4032 Schüssen). Erster Stabilisierungstest
  „scheiterte“, weil das Ziel am Rand der Turmgrenze lag. Lehre: Testrichtungen in die Sektormitte; Zünder-Messungen im Zielfeuer
  (Sperrfeuer streicht ohne Ziele eine feste Wand); neue Grenzen als max(alt, neu) → Standard bleibt bitgleich.
- 2026-12-03 Runde 36 (Abwehrblase, NB-PDC, Testraketen) — Eine Kugel um die Schiffsmitte taugt bei 255 m Länge nicht als Blase →
  Kapsel aus den Rumpfkugeln, R vom Rumpf. Beobachtung: die Abfangquote änderte sich zwischen p 0,20 und 0,25 gar nicht — jedes
  neue Gefecht beginnt mit derselben Zufallsfolge, 20 „Läufe“ waren derselbe Lauf. Änderung: startwerte je Messlauf → Salve
  4/8/16/24 = 80/64/52/46 %. Lehre: Quoten über verschiedene Zufallsfolgen messen; ein Parameter ohne Wirkung ist ein Messfehler.
  Fremder Schaden über flak.ereignisse.treffer (fremdTreffer) spart Änderungen in der KI-Datei. Draw-Calls im echten WebGL mit
  einer Wegwerf-Seite messen — und den Wegwerf-Server danach beenden (PL fand ihn noch auf Port 5191).
- 2026-12-05 Runde 37: Wirkraum statt Oberfläche (Rumpfabstand ≤ R); bei kleinem R Vorlauf-Feuer + fällige Treffer im festen Ring,
  Ereignis am echten Zielort. Quote über den Regler flach halten: p über Schussweite UND Stoß-Deckel je Rakete. Direktfeuer mit KI-Vorhalt
  trifft 30–45 % → Schaden sehr klein (0,25). Viele Geschosse × viele Ziele: Hash-Raster aktiver Ziele (Rand = r + Zielschritt + Geschoss-
  schritt), Schalter „raster aus“ als Gegenprobe. Wahl, die KI/Hand nicht überschreiben dürfen, als eigener Zustand der Waffe, nicht in
  befehle[i]. Wer eine Schnittstelle umdeutet (Kapsel → Rumpfabstand), meldet das den Lesern (actionkamera) früh.
- 2026-12-05 Runde 39 — Beobachtung: Nutzer will die Gatling-Spur halb so lang (25 → 12,5 m), R8 warnte vor der Perlenkette.
  Ursache: die Lücke entsteht zwischen zwei Bildern — 1100 m/s relativ = 18,3 m Kopf-Weg je Bild bei 60 FPS; die Spur ist
  schon interpoliert. Änderung: heller Teil 12,5 m + schwache Brücke (12 % = Helligkeit der alten Spur an derselben Stelle)
  bis zum Kopf des vorigen Bildes (v · Bild-dt, ≤ 25 m), Shader-Variante mit aAnteil (1 = altes Profil). Messung: hell
  12,50 m (0,50×), 0 Lücken (Gegenprobe ohne Brücke 3848–13962), Labor/Großgranate/Panzer-Hash gleich. Lehre: „sichtbare
  Länge“ und „Bild-zu-Bild-Verbindung“ trennen — die Verbindung darf schwach sein, nur lückenlos. Git-Bash-sed -i entfernt
  CRLF → Ersetzungen per node-Skript.
- 2026-12-06 Runde 40 — Zerleger: Granate (Sorte 7, kein Schaden) → Ereignis `zerlegungen` → 6 Teile (Sorte 8) NACH der Geschoss-Schleife erzeugen (sonst Schreiben in die laufende Liste). Teilschaden zuerst viel zu hoch; mit Variantentabelle auf 1,5 HP / Splitter 110 m · 0,6 s · 10 HP/s gesenkt. Lehre: neue Waffe immer gegen die alte Batterie messen, bevor man meldet; Pool-Größen (LABOR_VORRAT) mit messen.
- 2026-12-06 Runde 41 — Raum füllen statt Ziele treffen: Wirkung hängt an Wolke × Blasenvolumen; 25-m-Wolken gaben 1 % Abschuss → Splitter 70 m · 420 HP/s. Zündorte per Strahlsuche gegen Rumpfkugeln + Volumentabelle. Eigene Testlogs je Rolle (Scratchpad wird geteilt).
- 2026-12-06 Runde 42 (Explosions-Blase) — Beobachtung: Füll-Explosionen im gemeinsamen Splitter-Ring ließen `ueberschrieben`
  der Türme 0 → 10 steigen, obwohl die Blase nie einen lebenden Platz nahm. Ursache: zusätzlicher Schreiber lässt den
  Zeiger-Ring schneller umlaufen. Änderung: eigener Ring (256), Splitter-Schleife mit Vortest im Quadrat statt hypot
  (1,29 → 0,23 ms). Messung: Rate −1,7…0 %, 100 % im Band, außen 0 HP, aus bitgleich. Lehre: Test-Effekte bekommen eigene
  Vorräte statt Reserven; Stichproben brauchen eine Mindestzahl an Ereignissen.

- 2026-12-10 Runde 46 (Blase-Korridore) — Beobachtung: neuer Korridor stand nach dem ersten Gegner sofort voll, ohne Gefahr sofort weg.
  Ursache: EIN Aufbauwert fürs Feld, Zündorte vom ersten Schuss bis zum Radius, `return` vor dem Konto, ungeglättete Achse.
  Änderung: 8 Korridor-Plätze mit eigener Stärke/Front/Achse, Zuordnung haftet je Ziel-Index, Schwenk ≤ 90 °/s, Abbau zündet weiter.
  Messung: 0 → voll in 90 Schritten, Front 62 → 250 m, Abbau 59 → 3 → 0 je 0,25 s, +0,001…0,021 ms, Blase AUS bitgleich.
  Lehre: Kennung über die Schritte entscheidet „schwenken oder neu“; Summen aus dt/T an der Grenze einrasten; Tests am Ausgangsstand
  vorher laufen lassen; Kosten als Wechsel-Messung alt gegen neu.
