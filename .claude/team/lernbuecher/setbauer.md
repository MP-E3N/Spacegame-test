# Lernbuch setbauer

## Regeln
(noch keine — eingestellt Runde 25, 2026-11-28)

## Einträge
- 2026-11-28 Runde 25 (Brücke neu geordnet, erste Aufgabe) — Beobachtung: Stationen 6,5 m weg, Schirm 3,0 × 1,7 m,
  571 Kleinteile; Kickoff-Vorgabe „≤ 3,5 m vom Kapitänsplatz“ widerspricht dem Hufeisen um einen Tisch mit 1,83 m Rand.
  Ursache: Wandaufstellung aus Außenhüllen-Sicht, Bedienelemente als Masse statt Hierarchie, Umweg um den Tisch nicht
  überschlagen (≥ π·2,1 m). Änderung: Hufeisen 1,35 m vor der Tischkante, Gehbogen für den Kapitän, Schirm 4,6 × 2,59 m über
  dem Navigator (Decke 4,8 m), je Station Haupt- + Nebenschirm + 4–5 große Elemente. Messung: 24 Draw-Calls, 39 Kleinteile,
  Ring alle 5° frei, Wege vom Ring ≤ 0,97 m, Übersicht 5/5 Punkte frei von 3 Augpunkten, 41° Bildbreite. Lehre: Wegvorgaben
  vor dem Bauen gegen die Geometrie rechnen; Hängendes gegen die OBERKANTE des Schirms prüfen; Abstände in Suchen als Float64.
- 2026-11-28 Runde 27 (Lageschirme Waffen/Technik, Hüllen/Verdecker, Ambiente-Bausteine) — Zwei Schirme nebeneinander passen
  ins Feld nur mit Technik-Haupt 0,80 statt 0,96; Lage 0,80×0,60 (4:3) bzw. 1,10×0,60 (1,83:1), schirmfeld für den Bildausschnitt;
  5 Leuchtgruppen mit eigenen Materialien statt neuer Lichter, Notlicht = umgefärbtes Halbkugel-Licht; Schirm-Dimmen merkt die
  Grundfarbe beim Beginn und stellt sie exakt zurück. 28 Draw-Calls (24), 5 Lichter. Lehre: jede Sichtprüfung braucht Augpunkte,
  von denen etwas verdeckt SEIN MUSS; geteilte Materialien vor dem Dimmen sichern, nicht auf 1,0 zurücksetzen.
- 2026-11-28 Runde 28 (CIC-Variante B „Gefechtsstand“, Fluglage-Schirm) — Raum + Bausteine steckten in einer Funktion → gemeinsame
  Teile nach bausteine.js (A per Geometrie-Fingerabdruck bitgleich belegt); B als Achteck mit ANGEHOBENEM Rand (Galerie) statt
  abgesenkter Mitte, weil die Laufebene eben ist; Hängeschirme nur außerhalb des Bug-Sektors nach Sichtlinien-Rechnung.
  30 Draw-Calls, 49 Kleinteile, 5 Lichter. Lehre: vor Umbau Fingerabdruck ziehen und vergleichen; breite Doppel-Schirmfelder
  halbieren die Tafel im Bedien-Bild — vorher rechnen (Projektleitung baute dafür G = nah an die Tafel).
- 2026-11-28 Runde 29 (Drehregler Navigator) — Knöpfe auf der schrägen Platte stünden 55° zur Rahmen-Ansicht und hinter dem
  Steuerhorn → Reglerleiste VOR der Schirmebene (Achse = Schirmnormale). Leuchtende Marke ohne Extra-Draw-Call (2×1-Karte als map
  UND emissiveMap). Schirmfeld nach unten verlängern kostet nichts, solange die Breite den Rahmen bestimmt. Lehre: Drehsinn mit
  Gegenprobe der Gegenrichtung prüfen; CRLF-Testdateien → Edit statt Skript-Ersetzung.

- 2026-11-29 Runde 30 (große Schadens-Projektion) — Fläche schnell sichtfrei platziert, Projektor-Kopf kollidierte 4× mit Hängeteilen
  → Strahlengitter-Prüfung „fremde Geometrie ≤ 10 cm“ um den Kopf. Nachauftrag „ganz ins Kapitänsbild“ ging nur mit 1,6 m Breite
  (Übersicht belegt die obere Bildhälfte) → Projektleitung übernahm die große Fassung (Nutzer will „groß“), kleine liegt auf dem
  Branch (df77e19). Lehre: für alles, was in einer Standardansicht sichtbar sein soll, ZUERST die echte Kamera nachbauen und den
  freien Bildbereich (inkl. DOM-Tafeln) ausrechnen, dann die Größe festlegen; Nachbau-Kamera gegen ein Browser-Standbild abgleichen
  (Abweichung R30: Nachbau ~70 % außerhalb, Browser ~⅓).

- 2026-11-29 Runde 31 (Drehsirene, Pendelleuchten) — Hängeleuchten waren verschmolzen, B-Pendel schlug bei 15° an den Projektor,
  Sirenenlicht in A klebte an der Bugwand, Sirene erreichte den Zielwert nie exakt. → `W.abseits` + InstancedMesh, Gelenk statt
  zwei Stangen, B-Pendel z 0,9, Licht in Grenzbox gekappt, Einrasten bei 1 %. Messung: 0 Treffer bei 15° in 24 Richtungen, 2 %
  Rest nach 8 s, Licht exakt zurück. Lehre: bewegliche Teile über den GANZEN Bewegungsraum prüfen; Übergänge, die etwas exakt
  zurückgeben, brauchen ein Einrasten; nie `sed -i` auf CRLF.
- 2026-12-02 Runde 34 (Aufsatz, Schwenkarm-Monitor, Bedienelemente, Außen-Schirm) — Beobachtung: die R33e-Monitore verdeckten 7 %
  der Übersicht, der 5-Punkte-Test sah es nicht; über allen Pulten laufen Kapitäns-Sichtlinien bei 1,86–2,02 m; ein Arm-Monitor
  außerhalb der Schirmebene blähte das Schirmfeld per Projektion auf. Änderung: Aufsatz in der Feldebene, Prüfraster 21 × 11 mit
  Gegenprobe, Iteration vom Grundfeld aus, Griffe als EIN InstancedMesh. Messung: Übersicht 0/231, Projektion ≥ 65/66, Draw-Calls A 40.
  Lehre: Sichtprüfungen im Raster, nicht an 5 Punkten; bewegliche Teile über den ganzen Weg prüfen; Gehäuseprüfung in lokalen Koordinaten.
- 2026-12-03 Runde 35 (Waffen-Pult 2,75 m mit Kamera, Navigator-Fach mit Schubhebel, Klappe flach) — Beobachtung: der Schalter
  war nicht verdeckt durch sich selbst, sondern durch den additiven Gradring des Holotischs; der Schubhebel lag „im Feld“, war aber
  schwarz auf schwarz; die Rastschilder steckten 1,5 mm hinter der 12-mm-Rückwand (Text unsichtbar). Änderung: Leuchtstreifen,
  heller Griff, Schilder um FACH_T nach vorn, Test per Raycast + UV. Lehre: „im Feld“ ≠ „sichtbar“ — Kontrast und Verdeckung
  prüfen; Holo-Hüllen (additiv, depthWrite aus) zählen als Verdecker; Schilder immer an die echte Vorderkante der Rückwand setzen.
- 2026-12-03 Runde 36 (Kapitänspult 0,33 m nach außen, Ring 2,65, Ring-Sichttest) — Beobachtung: die Frühwarnung nannte Ring 2,55
  nach der Körperregel 0,3, übersah aber „Stand ≥ 0,40“ und die Pult-ECKEN (x ±0,42 → r 2,27 statt 2,23); ein größerer Ring hätte über
  kapAuge Übersicht, Projektion und Außen-Schirm mitgedreht. Änderung: Ring 2,65, Augpunkte fest über KAP_SICHT +
  kapitaenRing.vorbeugen, Pult-Vorderkante 1,87; Test mit Ersatz-Ringscheibe (Canvas fehlt in Node). Messung: Kante 1,870,
  Ring-Treffer 0/0/0 (alt 159/108/156), Zahlen 0/24 verdeckt, DC 40/44. Lehre: bei Abstandsregeln ALLE Testregeln und die Ecken
  eines Rechtecks gegen einen Kreis rechnen; Augpunkte, die an einer verschobenen Größe hängen, entkoppeln.
- 2026-12-05 Runde 39 (Kapitänspult Sockel + Steg) — Beobachtung: seit R36 schwebte das Pult (y 0,86–1,16) frei vor dem
  Tisch; seitlich 6770/7044 Strahlen frei durch, Boden unter dem Pult vom Stand 361/760, gebeugt 31/760 sichtbar. Ursache: beim
  Nach-außen-Rücken nur die Oberseite (Ring-Verdeckung) gemessen, nicht den Unterbau. Änderung: EIN Profilkörper (Sockel mit
  Fußnische + Steg) im pult-Netz, greift 4 cm in das Pult, Deckel ≤ 0,998 taucht unter die Randschräge, Stirn ≥ 3 cm im
  Konus, Fußplatte im rahmen-Netz; Hindernis nur tischwärts verlängert. Messung: Durchblick 0/7044, Boden 0 von 11 Augen,
  Ring-Verdeckung 0/0/0, DC 40/44 gleich. Lehre: wer ein Möbel verschiebt, prüft auch Bodenkontakt und Anschluss (Strahlen
  von 4 Seiten + Bodenpunkte von allen Augen); Überlappung statt Berührung; Eintauchen in runde Körper an den ECKEN rechnen.

- 2026-12-10 Runde 47 (Entwurf Glasfront-Brücke, 2 Varianten) — Ein Lagetisch zwischen Kapitän und Scheibe begrenzt den Blick
  nach unten; maßgeblich ist nur Augenhöhe über Platte zu Abstand Tischkante, ein höheres Podest hilft nicht, wenn der Tisch
  mitkommt. V2: Tisch eine Stufe tiefer (16° statt 10°). Lehre: Sichtwinkel durch Fenster VOR dem Grundriss rechnen und dem
  Schiffbauer als Blickkegel melden.
- 2026-12-10 Runde 47 Bau (Variante C „Kommandokanzel“) — Beobachtung: mit einem Pult in der Mitte (wie im Hufeisen) sah der
  Kapitän nur ≈ 8° nach unten, egal wie tief die Brüstung lag; die schräge Glasebene verschob die Brüstungs-Außenkante bei y 0
  nach innen, das ergab 3 cm Raum hinter der Scheibe; seitlich hängende Schirme wurden von Deckenträgern, Sirenen und der
  Projektion in den Eingangs-Sichtlinien verdeckt. Änderung: Mittelgang (Navigator +140°, Waffen −140°), Tisch nach vorn,
  Fensterbank bündig 0,10 m, flaches Pult (FORM_FLACH, Schirmreihe ≤ 1,15 m), Brüstung aus glasPunkt(k, 0), Träger nur bis
  x ±6, Tür und Projektion in einen Quergang hinter dem Podest. Messung: 16,25° geradeaus, 16° bei ±4° frei; 0/65565 Ecken und
  0/2520 Strahlen hinter dem Glas; Licht ≥ 3,32 m am Glas; DC 41; A/B-Fingerabdruck gleich. Lehre: Blickkegel und „nichts hinter
  dem Glas“ ZUERST als Test, dann Grundriss; schräge Ebenen an JEDER Höhe schneiden; Wandschirme brauchen freie Sichtlinien
  vom Eingang — Tür und Kulissen danach legen.
- 2026-12-11 R48 Kanzel C begehbar/2× — (1) Laufregel mit Bodenhöhe in EINER Datei (laufebene.js), die Spiel und Test importieren.
  (2) Körperradius-Randpunkte statt nur der Mitte, sonst steht man halb über der Podestkante; Auftritt > Körperradius. (3) Laufwege
  früh als Kasten-Abstand je Möbelgruppe messen (Pulte vor dem Tisch passten rechnerisch nie). (4) Netz-Ecken gegen ALLE Raumebenen
  prüfen (9 cm Pfosten durch die Decke). (5) Jede neue Kulisse auch als Verdecker anlegen, schräge Teile fein stückeln. (6) Größerer
  Raum: Lesbarkeit vom Eingang neu prüfen (Projektion nur von hinten).
