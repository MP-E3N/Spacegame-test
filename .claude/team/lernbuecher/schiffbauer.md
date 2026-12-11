# Lernbuch schiffbauer

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runden 1–3 — Nutzer mag Ambos („hat was von einem U-Boot“, gesichert, nicht umformen). Bollwerk nach
  Pegasus-Blueprints abgewandelt; Nutzer wollte dann: keine runden Tanks hinten, Hangars direkt an der Hülle statt an
  Auslegern. Lehre: Nutzer bevorzugt geschlossene, kompakte, kantige Rümpfe; runde Anbauten wirken für ihn fremd.
- Triebwerksglut zu hell (weiße Scheinwerfer) → Glut ≤ ~3 HDR, Halo klein. Name-Abziehbild nicht dort, wo Anbauten verdecken.
- 2026-11-15 Runde 4 (Bestandsaufnahme) — Beobachtung: Türme schweben (Ambos 0,27/0,6 m) oder schneiden in Panzer/Bug
  (Bollwerk z 22, z 62), Nummer „07“ schwebt 0,5 m. Ursache: Höhen von Hand, nicht aus masse(); Schussfeld nie bedacht.
  Änderung: vorgeschlagen (Höhe = masse(ab, z).y + h; Turm in Sockel/Drehkranz/Wiege/Mündung). Lehre: Anbauteile immer
  vom Querschnitt ableiten; bei Türmen zuerst Schussfeld prüfen.
- 2026-11-15 Runde 5 — Fußpunkt = höchste Oberkante über der Standfläche + Schürze, Daten in der Sim. Messung: Spalt
  0,000 m (Strahltest), Feld bitgleich, Rumpfnetze bitgleich. Lehre: Anbauteile aus dem Querschnitt ableiten und gegen
  die echte Geometrie testen; Kugeln lieber zu groß als zu klein. Kisten unter Türmen überspringen, Zufallsfolge halten.
- 2026-11-21 Runde 14 — Bollwerk +10 Zwillings-PDC an den Außenkanten (ids 7–16), rumpfSperre() je Gier-Sektor.
  Grafik-Anbauten (Kühlrippen, Rohre, Mast, Triebwerke) standen nicht in TEILE → Fußpunkt und Sperre sahen sie nicht;
  unten montierte Türme brauchen gespiegelte gier-Mitte. TEILE.details als Quader, Sperre aus Ober-/Unterkanten (+0,5 m),
  Prüfung per Raycaster gegen die Lofts; Gegenprobe ohne Sperre muss rot werden. Rumpftreffer 0/33 825, Abdeckung 100 % ≥ 1
  / 99,9 % ≥ 2, Draw-Calls +100 (Schatten verdoppelt). Lehre: jedes Netz zählt doppelt (Schattendurchgang).
- 2026-11-22 Runde 15 (Werft-Module) — 15 Module mit Normquerschnitten je Größe (M w10/h8, L w18/h13, fase 0,3),
  Lafettenplatten aus fusspunkt(), Hüllquader mit Aufbau-Zone, Spiegelpaar Hangar, Stecker an Anbau-/Turmfüßen.
  Messung: Nähte 0, S-Spalt 0,000 m, 12 Draw-Calls für 25 Module, ≤ 6,4 ms je Modul, Bollwerk/Ambos bitgleich.
  Lehren: Was die Grafik zufällig anbaut, muss als Zone in den Daten stehen. Quader dünner als 2 × Schrumpf kippen um.
  „Nachbarn ausnehmen“ blendet den Turm im eigenen Elternmodul aus. Veränderliche Lofts → Quader in Scheiben ≤ 5 m.
- 2026-11-22 Runde 16 (Form-Werkstatt) — Lofts als Dreieckssuppe → toCreasedNormals 30° → mergeVertices (harte Kanten
  getrennt, Lage geschlossen). CSG in Sätzen nicht berührender Körper (30 Körper: 3 statt 39 Schritte, ~5× schneller).
  Schweißzugabe 1–3 mm nach Listenplatz (id % 3 versagte bei regelmäßiger Nummerierung). Offene Kanten nur mit T-Stoß-Teilung
  zählen. Lehre: Annahmen der Frühwarnung erst messen (Zugabe half bei deckungsgleichen Flächen, nicht bei bündigen).
- 2026-11-26 Runde 18 (ziehen.js) — Kappe nur am End-Spant erkennen (Flanken von Keil/Bug hätten sonst als Kappe gegolten);
  Dreieck-Index des rohen Netzes gibt Kante/Abschnitt sicher. Kanten gleiten entlang der Nachbarkanten, Klemmung gegen
  Länge < 6 cm, Selbstschnitt UND Kippen (Halbierungssuche). Strahl-Treffer runden (0,1 mm), sonst 5,9999999 in den Daten.
- 2026-11-26 Runde 19 (Form-Schiff) — Feste Bauteile mit der CSG-Hülle zu einem Netz je Material, nur Türme eigene Gruppen;
  Gehäuselänge aus der Materialtiefe; Kugeln je Zelle um die Oberflächenpunkte statt je Körper (r 103 → ≤ 15 m). Gegen
  Ersatz-Module messen, kennzeichnen und nach dem Merge mit den echten wiederholen.
- 2026-11-26 Runde 20 (Generator) — Flugtauglich per Bau: erst alles außer den Haupttriebwerken, dann Schwerpunkt
  rechnen, Triebwerke genau auf seine Höhe (Fixpunkt, Hebel 0). Antriebsblock als eigener Körper hält den Hauptrumpf
  unabhängig (Teilstrom bitgleich). Regler monoton: gierig über ALLE Kandidaten annehmen, dann Präfix k. Grenzfälle
  (alle Regler am Anschlag) zuerst messen. v2 nach Spieltest: Klassencharakter + Seed wählt Grundmuster (Bug, Profil,
  Brücke, Seiten, Rücken) — Technik-Zahlen allein sagen nichts übers Aussehen. Offene Kanten kamen von verschiedenen
  Schweißzugaben für Original und Spiegelkopie (0,25 mm versetzt → Splitter); kleine Teile (Antennen) auf großen Decks
  reißen beim Triangulieren.
- 2026-11-28 Runde 21 (Kanten) — Kanten-Maß in Metern je Ecke als optionales Spant-Feld (ecken), Kappenkanten als echte
  Spanten mit kf-Marker am End-Spant; PROFIL_N bleibt 32. Jede Funktion, die Spanten kopiert/spiegelt, muss neue Felder
  kennen. Im Browser: Pick-Zone 7 px wurde verfehlt → 12 px (Projektleitung); Bildraum-Picking vor Abgabe mit echter Maus.
- 2026-11-28 Runde 22 — Splitter-Risse hängen an der Kombination der Schweißzugaben, nicht an einem Körper; erneutes
  Verschweißen mit anderer Zugaben-Reihenfolge (bis 3 Versuche) machte 675/675 dicht, Generator-Tricks nur 17 → 12.
  Kern-Suche: entfernte Körper durch ferne Mini-Würfel ersetzen (Listenplätze bleiben). Regex mit Backslash nie im Heredoc.
- 2026-11-28 Runde 23 (Silberlanze, Gatling) — Beobachtung: PDC auf gerundeter Schulter `schraeg`, schwerer Zwilling bei
  x ±9 `rohre_kreuzen`. Ursache: Rundung 0,6 lässt auf dem Achterschiff nur ±5 m flache Fläche; Schwenkkreis zweier schwerer
  Türme braucht 23,8 m. Änderung: Rundung 0,45–0,5, schwere Türme x ±12, PDC x ±6,5, Höhen per punktInForm gemessen.
  Messung: 0 Fehler/Warnungen, 0 stumm, dicht im 2. Versuch; Gatling 1 Netz je Bündel → 0 Draw-Calls mehr. Lehre: erst
  Turmplätze/Abstände festlegen, dann Rundung; drehbare Teile mit Achse im Netz-Ursprung bauen.
- 2026-11-28 Runde 24 (Brückenraum) — Ohne Browser keine Bildkontrolle, Canvas-Texturen verhindern Node-Tests. Änderung:
  DataTexture-Pinsel, Raum in Node baubar, grobes Prüfbild per Strahlverfolger, Begehbarkeit per Rasterflutung, Sichtlinien
  per Raycaster (je mit Gegenprobe). 20 Draw-Calls, 5 Lichter. Lehre: Stand/Blick/Schirm aus denselben Matrizen wie die
  Geometrie ableiten; Hängendes gegen Kopfhöhe rechnen. Nachtrag PL: Tischglas roughness 0,12 spiegelte die Tischleuchte als
  weißen Fleck über das Holo → 0,85 (glänzende Flächen unter Punktlichtern im Bild prüfen lassen).
- 2026-11-28 Runde 27 (Schadenstafel) — Umriss einmal rastern (teile → Höhenfeld → Kugeln), Alpha-Maske mit Umriss/Kante/
  Schattierung; je Bild Bandfarbe per „destination-in“ in EINEM Schritt. Bänder spaltenweise aus zentrale.ordneZu → deckungsgleich
  mit der Sim (68/68). Silberlanze: Antriebsband ohne Material auf der Mittellinie — Tests nie nur auf x = 0 prüfen. Ohne Browser:
  Maske als PNG ausgeben und ansehen. Im Browser (Projektleitung): Tafel auf Anhieb gut lesbar.
- 2026-11-28 Runde 28 (Schadenstafel 2, Fluglage) — Nutzer konnte Treffer nicht von Türmen unterscheiden (beide runde Punkte).
  Zwei Formensprachen (Turm = Sockel + Rohr, neutral-hell; Treffer = Stern, auch als Brandfleck; × nur „Turm aus“), Einschlag-Ring
  in der Zentrale außerhalb der Prüfsumme. Fluglage: Silhouetten je Sicht einmal rastern (umriss.js), je Bild setTransform.
  Lehre: Unterscheidbarkeit über FORM, nicht Farbe; ohne Browser rolldown-IIFE + Edge headless --screenshot für Tafelbilder.
- 2026-11-28 Runde 29 (Soll-Marken Fluglage) — neue Zeilen kosten Ringgröße → erst messen, welche Testgrenze kippt, dann Platz
  gewinnen (Kopf 44→36). Soll- und Kurvenmarke gleiche Farbe → über Form/Größe unterscheiden. Edge-Harness braucht
  <meta charset="utf-8"> (°, −, ◄).

- 2026-11-29 Runde 32 (Feuerleit-Schirm) — Silberlanze-Türme paarweise oben/unten an derselben Stelle, Bug-Gruppe 20 m gestaffelt →
  Symbole lagen übereinander. Rumpf quer schematisch gestreckt, Symbole beim Aufbau entzerrt (Zwillinge vorsortiert, Abstoßen +
  Feder, Führungslinie), Schildlage aus 7 Kandidaten. Messung: ≥ 42 px Abstand bei 19 px Fangradius, 0 Fehltreffer (170/220),
  0,02 ms je Bild. Lehre: bei Bedienflächen zuerst Klickbarkeit (Abstand ≥ 2 × Fangradius), dann Maßstab; Farbtabellen gegen
  belegte Bedeutungen (rot = Schaden, grün = frei) prüfen.
- 2026-12-05 Runde 39 (TR-20 Hochburg, 600 m) — Beobachtung: verschweißte Hülle mit 2194 offenen Kanten; danach noch 11 im
  ersten Versuch (die Grafik verschweißt mit pruefen:false, zeigt also NUR Versuch 0). Ursache: 270 m lange, schmale
  Loft-Dreiecke; Kühlrippe genau auf einer Fasenkante; Tunnel-Ende deckungsgleich mit dem Warnrahmen-Ende. Änderung: LANG()
  setzt Zwischenspanten (20–30 m, versetzt), Rippen 64/60/56 m, Tunnel endet im Rahmen-Leerraum. Messung: 0 offene Kanten in
  Versuch 0, 461 ms. normalisiere() schneidet still nach 24 Spanten ab (jetzt im Test gezählt). kugeln.js deckt an
  Zellgrenzen (x = 0) nur 77 % der Mittellinie. Lehren: Dichtheit des ERSTEN Versuchs messen; lange Körper unterteilen;
  keine Körperkante auf eine Fasenkante; Spantzahl nach normalisiere() prüfen; Prüfbild per BVH-Strahlen in node (~1 s).
- 2026-12-06 Runde 40 — Zerleger-Turm (4 Meshes, Einzelrohr) über `muendungenFuer(typ, s)`; neue Türme ans ENDE der Bauteilliste, damit Turm-Indizes und alte Anker stabil bleiben. turmSperren-Radius mit Turmgröße mitführen.
- 2026-12-06 Runde 41 — Turmplätze auch gegen die Schadens-Zuordnung der Zentrale prüfen (16-m-Turmradius schluckt Bereichstreffer, Antrieb wurde fast unverwundbar). Vor dem Festlegen zentrale.mjs laufen lassen.

- 2026-12-10 Runde 47 (Entwurf Brückenturm TR-30) — Die sichtbare Decklänge hängt am Blickwinkel nach unten, nicht an der
  Turmhöhe: bei gleichem Winkel trifft die Linie bei höherem Turm weiter vorn aufs Deck. Lehre: zuerst die Winkel mit dem
  Setbauer abstimmen, dann die Turmhöhe festlegen.
- 2026-12-10 Runde 47 (Bau TR-30 Warte) — Beobachtung: ein 60 m hoher Turm machte die Höhe zur dritten Achse in kugeln.js
  → 6 Kugeln mit r 68 m (Schüsse prallten 50 m über Deck ab); Turmhaut nur 94 % gedeckt. Änderung: Körper-Feld teil
  ('turm'/'kopf') → Rumpf und Turm getrennt gekugelt, Kugel um den Zellen-Quader (an inneren Grenzen verlängert);
  Turmkopf getrennt verschweißt (eigene Gruppe, Glasblick blendet ihn aus). Messung: 25 Kugeln r ≤ 40 m, Turmhaut 100 %,
  Höhenfeld 99,9 %, Draw-Calls 305 (Hochburg 396, node-Zählung), dicht in Versuch 0 (Rumpf, Kopf, ganz). Lehren: neue
  Felder nur setzen, wenn vorhanden (alte Formen bitgleich); Sichtprüfung an der echten Glasfront messen — aus dem Sitz
  begrenzt die Brüstung den Blick (≈ 14° statt 16° → Deck erst ab 192 m); Strahl-Einordnung per Netzname, nicht per
  Turm-Rückgabewert; nicht oben/unten gespiegelte Schiffe: Triebwerksreihen symmetrisch um die gemessene Schwerpunkthöhe.
- 2026-12-11 R48 Entwurf + Bau TR-30 Woge (A1) — Entwürfe als grobe Formdaten (beispiele.js-Format) messen statt Skizzen raten
  (Masse, Turmplätze, Sicht). Überlappende Plus-Körper zählen doppelt (≤ 1 m halten; Muffen an Gliedenden, keine Klammerringe, kein
  Rückgrat durch Module). Kugeln je Körper: Radius aus Oberflächenpunkten der Zelle, Details als Minus-Körper (sonst Kugelbudget).
  Kreuzende Minus-Fugen gleicher Tiefe → CSG-Lecks (Fuge unterbrechen). Bauteil-CSG einmal am Ursprung, dann verschieben.
  Triebwerksreihen symmetrisch zum gemessenen Schwerpunkt-y.
