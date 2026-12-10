# Lernbuch flugsystem

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runde 2 — Nutzer: „Bewegungstempo viel zu schnell“ (vMax 140, aVor 16). Änderung: ~40 % (vMax 60, aVor 5,
  Gieren 10°/s). Lehre: Großschiff-Tempo eher zu langsam beginnen; Raumstaub-Striche verstärken den Tempoeindruck.
- 2026-11-15 — Kamera absolut geglättet fiel bei Fahrt um v·dt·(1−k)/k zurück → Versätze relativ zum Schiff glätten.
- 2026-11-15 Runde 4 (Bestandsaufnahme) — Beobachtung: T/X gehen bei > 60 Hz verloren (Bilder ohne Sim-Schritt,
  einmal.clear). Ursache: Einmal-Befehle hängen am Bild, nicht am Sim-Takt. Lehre: Ereignisse an den Sim-Schritt binden,
  Meldungen erst nach dem Verbrauch; Kollisionsdaten (Größen, Asteroiden) gehören in src/sim/.
- 2026-11-15 Runde 5 — aDaempfer 6/9 verfehlte das Driftziel (21,9/70 m/s). Ursache: in voller Kurve wächst Seitendrift
  um vMax·gierMax. Änderung: 9/28. Messung: Spitze 11,7/10,7 m/s, Abbau 3,0/1,8 s. Lehre: Dämpfer-Querbeschleunigung
  ≥ vMax·Drehrate; Nachhüpf-Testfenster an den ersten Treffer binden, nicht an feste Zeiten.
- 2026-11-26 Runde 19 (flug.js) — Flugwerte aus Masse/Schub/Trägheit, geeicht an zwei Bezugsformen (Bollwerk/Ambos);
  K aus der Bezugsform rechnen statt eintippen. WERTE.bollwerk verletzt selbst aDaempfer ≥ vMax·gierMax → mit dem 5-s-Test
  aus tests/flug.mjs messen. Bezugs-Vorgaben können die Katalog-Stufung verbiegen (L ≈ M) → Stufung mitmessen.
- 2026-11-28 Runde 23 — Richt-Rechnung (Vorhalt im Schiffsrahmen, Turm-Rahmen oben/unten) gebaut und getestet (2,7e-13 m
  Fehlabstand), aber der Richtschützen-Platz wurde beim Schreiben des HUD von einem Sicherheitsfilter abgebrochen; der
  Teil ist gestrichen, die Rechenhilfen wurden nicht übernommen. Lehre: Ziel-Geometrie aus derselben Formel wie die Waffe
  ableiten und gegen die echte Waffe testen; eine Gegenprobe (Schiffstempo vergessen = 24 m daneben) belegt den Test.
- 2026-11-28 Runde 24 (Route/Vorhersage) — Vorhersage 4,9 ms statt ≤ 3 ms; Dämpfer aus → Schiff 330 m daneben bei 53 m/s.
  Ursache: fuehre() kostete das 5-Fache des Flugmodells (hypot, acos/tan je Ecke und Schritt); ohne Dämpfer baut nichts die
  Seitendrift ab. Änderung: sqrt statt hypot, Eckenkette nur in Bremsnähe und gespeichert, tan(φ/2) aus Kreuz-/Skalarprodukt;
  Route verlangt den Dämpfer. Messung: 1,9 ms (120 s), 2,2 ms (8-Punkte-Zickzack), Vorhersage = echter Flug auf 0,000 m,
  Überschießen ≤ 0,7 m, Ecken-Drossel 0,38 (Bollwerk). Lehre: Vorhersage = dieselbe Führung + eigene Sim-Kopie + dieselbe
  Mischung; Kreisen verhindert v ≤ ω·d/(2·sin θ); Zeitmessungen im vollen Testlauf als „bester Block“ werten.
- 2026-11-28 Runde 27 (Kurvenneigung) — Route rollte nicht / nickte mit Neigung hoch / Nase sank im Handflug: Waagerecht-
  Regler der Autopiloten regeln die Rolle weg, Peilfehler im geneigten Rahmen erscheinen „oben“, Gieren um die schräge Hochachse
  senkt die Nase. Änderung: Autopiloten senden rollen = 0 solange neigungsGewicht > 0 und rechnen im zurückgerollten Rahmen;
  Nick-Kopplung mit Vorhalt; Regler aperiodisch (kr = 4·kp). Messung 3,7/8,4/9,7° nach 1/2/3 s, max 10,004°, < 1° nach 2,1–2,4 s.
  Lehre: neue Lageregelung gegen JEDEN Autopiloten prüfen, der dieselbe Achse regelt; Bitgleichheit über den Schalter belegen
  (Wert 0 = alter Anker); Getter auf heißen Zustandsobjekten vermeiden. (Projektleitung: Kurs-Autopilot nur bei VOLLER Hilfe
  ≥ 0,999 neigen lassen — im Übergang bei steilem Bug rollte er sonst 18°.)
- 2026-12-03 Runde 35 (Action-Kamera BSG-Stil, Modus kino) — Beobachtung: im ersten Browser-Lauf blickte die Rumpfkamera mit
  einem Angreifer als Motiv ins All und direkt in die Sonne (Bild weiß); der Test mit einem Seed sah es nicht. Änderung: Sonnen-Rand
  bei Auswahl, im Lauf und beim Reißschwenk, Hülle immer Motiv; nach Ruhe der Regie Zähler neu einlesen (sonst Phantom-Treffer).
  Messung: 10 Seeds, Sonne 0 Bilder, Rumpf mit Schiff 100 %, Einstellung 2,5–3,0 s. Lehre: Regie-Bündel immer über mehrere Seeds
  messen; jede Kamera, die ins All blicken kann, gegen die Sonnenrichtung prüfen; Ereignis-Leser nach Pausen neu synchronisieren.
- 2026-12-03 Runde 36 (Heranzoomen, Turm-POV, Abfang) — Beobachtung: Ruck-Zoom schwang 2,2× zurück, Abfang-Kamera verfehlte den
  Ort in 33–40 %, Turm-POV 3 %, A = B war schon in R35 wackelig (Math.random in randomDirection); am echten Stand fehlten alle
  Abfang-Arten, weil der Test-Stub nur ohne gefecht.raketen griff. Änderung: Zoom-Feder auf ln(fov), Eintrittspunkt nachführen,
  Zufall nur aus der Saat, Test mit echten Salven, Turmanteil geregelt (10,7 %, inkl. NB-PDC). Lehre: Zoom-Federn im Logarithmus;
  bewegte Ziele nachführen statt einmal vorhersagen; Stubs nur bis zum Merge — danach gegen den echten Stand messen; Verfügbarkeit
  einer Einstellungsart vor ihrem Anteil messen.
- 2026-12-05 Runde 37 (Regie-Statistik): Bevor man an einer Regie-Quote dreht, im selben Gefecht ohne Kamera messen, wie lange es
  überhaupt etwas zu zeigen gibt — 10 Seeds auf einem Gefecht messen nur einen Verlauf; eine Art, die nur „feuert gerade“ kennt, fällt
  mit jeder Feuerpause aus (Turm-Bild jetzt auch „· FOLGT“). Turm-/PDC-Kamera nach hinaus() zusätzlich entlang der Turm-Hochachse aus
  dem Rumpf schieben (überlappende Kugeln).

- 2026-12-10 Runde 46 (Raketen-Vorrang Action-Kamera) — Beobachtung: bei Salven zeigte der Feed Raketen nur 18–29 % der Zeit, erstes
  Raketen-Bild 3,5–4,9 s nach Salvenstart. Ursache: 20-s-Gewöhnung, Treffer-Bündel verschluckte das Raketen-Ereignis, Abfang-Fenster
  zu kurz (Flak fängt früher ab). Änderung: Salvenstart prio 60 + 6 s Gewöhnung, Ereignis vor das Bündel schieben, Regelung über die
  Feed-Zeit (Raketen ≤ 42 %, Jäger-Schutz < 38 %). Messung: Raketen 22,5 → 40,1 %, Jäger gemischt 30–37 %, Reaktion −1,1 s, ohne
  Raketen gleiche Schnittfolge (Fingerabdruck). Lehre: Anteile regeln statt Gewichte tippen; „ohne X wie heute“ per Fingerabdruck
  belegen, neue Zufallszüge nur im X-Zweig.
