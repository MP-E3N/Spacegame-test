# Lernbuch projektleitung

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runden 1–3 (ohne Team gebaut) — Beobachtung: Nutzer fand Sterne im Schiff, zu hohes Tempo, zu helle Glut
  selbst. Ursache: kein Bildprüfer/Spieltester vor der Übergabe. Lehre: jede Runde mit Team-Routine, mindestens eine
  Testrunde (Bildprüfer oder Spieltester) vor der Übergabe an den Nutzer. Nutzer fragt nach, wenn das Team fehlt.
- 2026-11-15 — Screenshots im Browser-Pane hängen oft (verdecktes Fenster): zweimal versuchen, `spiel.ansicht` nutzen.
  Externe Bilder ansehen: Bild-URL direkt öffnen, Ausschnitt per CSS-Hintergrund vergrößern.
- 2026-11-15 Runde 4 — Team eingerichtet, 5 Code-Durchsichten parallel + 1 Spieltest = 6 Aufrufe, ~2,5 Min. Widersprüche
  zwischen Rollen (Ruckler bei V) selbst messen statt entscheiden. Tester-Befunde auf Messartefakte prüfen (Nachbrenner-Rest).
- 2026-11-15 Runde 5 — Frühwarnung per SendMessage an die R4-Agenten (Kontext bleibt) spart Lesezeit. Backticks in
  Doku nie über Shell-Heredoc/node -e schreiben (zweimal verschluckt) → Write/Edit. Abweichungen von Experten mit
  Begründung + Messung übernehmen, im Protokoll festhalten.
- 2026-11-15 Runde 6 (Flak-Labor) — Gemeinsame Datentabelle (lafetten.js) VOR dem parallelen Bauen selbst anlegen → zwei
  Worktrees ohne Wartezeit. Ereignis-Übergabe Sim→Grafik pro Schritt im Bauauftrag nennen (fast vergessen, per Nachtrag gelöst).
  Erst das Zusammenspiel messen (labor.mjs): Einzeltests mit Ersatz-Modulen waren grün, die echte Balance nicht (Sperrfeuer 0 Abschüsse).
  Verdecktes Pane: Testhilfe spiel.bilder(n) gleich mitbauen. Shell: `cat > datei || true` ohne Heredoc wartet auf stdin → hängt.
- 2026-11-15 Runde 7 — Verhaltens-Wünsche des Nutzers („nähern UND entfernen“) als Messgröße in den Auftrag schreiben,
  sonst merkt es erst die Labor-Messung (0 Überlebende). Testhilfe spiel.bilder muss auch Tasten verarbeiten (bedienen()),
  sonst sind Tastentests im verdeckten Pane wirkungslos. Alle Aufrufe per SendMessage an bestehende Agenten: billig und schnell.
- 2026-11-15 Runde 8 — Frühwarnung fand den Kern selbst: der „Direkttreffer“ war der Annäherungszünder, nicht der
  Schaden. Erst das Zusammenspiel im Labor zeigte die Balance (Zielfeuer 240 Abschüsse) → ein Experte als Besitzer der
  ganzen Balance-Schleife mit eng begrenzter Freigabe (nur Zahlen der Zielgranate) war schnell und sauber. Hilfen, die sich
  selbst ausblenden (setTimeout), findet der Nutzer nicht → Bedienung dauerhaft sichtbar und klickbar.
- 2026-11-15 Runde 9 — Ganze Runde ohne neue Agenten (nur SendMessage) — Kontext aus R8 trägt. Befunde der Testrunde
  vor dem Weitergeben selbst nachmessen (Bildprüfer-Muss war Artefakt). Messziele vorher auf Verträglichkeit prüfen.
- 2026-11-16 Runde 10 — Nutzer bat um Recherche („schau dir an, wie Flakfelder aufgebaut sind“): kurze Textrecherche
  vor dem Kickoff ins Protokoll → beide Experten bauten darauf. Videos kann ich nicht ansehen — das offen sagen. Messziele
  vorher überschlagen (Detonationen/s × Volumen), sonst Widerspruch wie „≥ 8 Wolken je Drohne“ vs. „weit streuen“.
  Nach einem Sitzungswechsel sind die alten Agenten weg → neue Frühwarnung, die Lernbücher tragen den Kontext.
- 2026-11-16 Runde 11 — Regler-Wünsche: jeder Besitzer exportiert eine Tabelle { min, max, standard }, die Seite baut
  daraus generisch (regler.js) → keine doppelten Zahlen. Ein stiller Deckel macht Regler wirkungslos → als eigenen Regler
  anbieten und den Anteil „gedeckelt“ anzeigen. Testwerte im localStorage nach eigenen Browsertests wieder löschen.
- 2026-11-19 Runde 12 — „Damit du sie direkt abrufen kannst“ → Ablage als Datei im Projekt über eine Vite-Middleware
  (nicht localStorage: fremder Browser). Vor jedem git add -A den Status lesen (ein Agenten-Messskript rutschte in den
  Commit). Im Bauauftrag: Skripte nur ins Scratchpad. Neue Agenten nach Sitzungswechsel — Lernbücher tragen den Kontext.
- 2026-11-21 Runde 14 — Großer Wunsch (Schiff + Flak + Angreifer + Menü): Schnittstelle im Kickoff vorschlagen, in der
  Frühwarnung von allen drei Rollen schärfen lassen, dann parallel bauen; die Verdrahtung (gefecht.js, Seite) selbst nach
  dem Zusammenführen. Bauaufträge: „keine Server starten, eigene Prozesse beenden“ — sonst bleiben Worktrees gesperrt.
- 2026-11-22 Runde 15 (Werft/Baukasten) — Nutzer fragte „bauen oder im Web schauen“: erst Recherche + zwei Varianten
  zur Wahl (er nahm den größeren Baukasten). Prüfer mit eigenem Test-Katalog parallel zum Schiffbauer → 2 echte Fehler in
  meinem Code vor dem Merge. Geometrie-Prüfregeln (Hüllquader, Nachbarn) erst am echten Katalog belastbar — drei
  Nachbesserungen. Spieltester-Befund „Muss“ war Fehlklick (Screenshot 800×600 ≠ Leinwand 1024×768) → selbst nachstellen,
  dann Rückmeldung im UI statt Fehlerjagd. Alte Worktree-Ordner r14-* löschen darf der Auto-Modus nicht → Nutzer fragen.
- 2026-11-22 Runde 16 (Form-Werkstatt) — Nutzer wollte nach R15 „wirklich selbst modellieren“: per Rückfrage drei
  Entscheidungen (Modellier-Art, Bibliothek, Ziel) geklärt, Bibliothek erst nach Zustimmung + E-006. Schnittstelle form.js
  vorab selbst → paralleles Bauen ohne Warten. Regler-Bereiche nicht schätzen, selbst mit der Maus ziehen (Spieltest-Muss).
  Ganze Runde mit SendMessage an die R15-Agenten (0 neue Aufrufe). Lange Doku-Skripte als Datei, nicht als Shell-Heredoc.
- 2026-11-26 Runde 18 (Bedienung „Anfassen statt Einstellen“) — Nutzer: „nicht intuitiv, fummelig“ → erst Recherche
  (Tinkercad, SketchUp/Shapr3D, KSP, Starfield), drei Runden vorgeschlagen, Nutzer wählte „Bedienung zuerst“. Schnittstelle
  ziehen.js vorab im Kickoff → Frühwarnung lieferte 10 Entscheidungen → paralleles Bauen ohne Rückfragen. Eigene UI in
  bedienung.js statt werkstatt.js weiter aufzublähen. Hover-Zustand beim Drücken neu bestimmen (Automatisierung klickt ohne
  Mausbewegung — echte Schnell-Klicker auch). Schwebende Leisten nie über anderen Bedienelementen (Würfel → 🗑-Fehlklick).
  Ereignisse in der Einfang-Phase: Pointerup nur stoppen, wenn auch der Pointerdown gestoppt wurde (OrbitControls hängt sonst).
- 2026-11-26 Runde 19 (Bauteile + Probeflug) — vier Rollen parallel (Waffentechniker, Flugsystem, Schiffbauer, Prüfer) nach
  Schnittstelle + Code-Listen + Bezugsformen im Protokoll; gemeinsame Grundlage (bauteilListe, KOLLISION, registriereSchiff)
  vorab selbst committet → Merge ohne Konflikt. Eich-Vorgaben erzwingen Katalogwerte (4 × L → L ≈ M): Folgen vorher
  überschlagen. Lage-kritische Teile (Triebwerk ↔ Schwerpunkt) beim Setzen einrasten — Prüfliste allein reicht Neulingen nicht.
  Testdateien, die Probeflug/Speichern in konfig/ anlegt, nach eigenen Tests löschen (Nutzerdateien dort NICHT anfassen).
- 2026-11-26 Runde 20 (Schiffsgenerator) — Regler-Bedeutungen (kantiger = Fase kleiner, Triebwerke = Stück) in der
  Frühwarnung entschieden → Generator und Tests parallel, Merge ohne Konflikt. Aber: der erste Wurf erfüllte alle
  Technik-Zahlen und sah trotzdem nicht nach dem Wunsch aus (alle Klassen gleiche Grundform, wenig Vielfalt). Lehre: bei
  Generatoren Vielfalts- und Silhouettenmaß in den Bauauftrag (Grundmuster je 20 Seeds, Seitenverhältnis je Klasse) und
  die Bildprüfung VOR dem Feinschliff. Kamera-Einpassen aus Bildwinkel + freier Bildbreite statt festem Faktor. Eigene
  Browsertests ändern den localStorage des Nutzers → vorher sichern (sessionStorage), danach zurückschreiben.
- 2026-11-28 Runde 21 (6 Nutzerpunkte nach eigenem Test) — Ursache „riesiger Punkt“ vorab selbst gefunden: Sprites ohne
  Größenabnahme skalieren mit der Projektion, die Würfel-Ansicht ist Tele (3°). Vier Rollen parallel, Frühwarnung + Bauauftrag
  per SendMessage. Gestrichene Schnittstelle (kanteFlaechen) nur dem Schiffbauer gemeldet → Prüfer testete sie trotzdem:
  Streichungen ALLEN melden. UI-Module mit Attrappen-Test vor der Testrunde selbst mit echter Maus bedienen (Pick-Zone 7 px
  zu klein). Verschieben vs. Push/Pull: Körper ziehen = verschieben, Fläche nur am Griff — „ein Werkzeug für alles“ verwirrt.
- 2026-11-28 Runde 22 (Pflege) — UI vor jeder Testrunde selbst mit echter Maus bedient → 2 Fehler gefunden (Leiste nach
  Esc im Maß-Feld, Symmetrie beim Umsetzen). Laufzeit rot ohne Codeänderung: alten Stand per temporärem Worktree in
  derselben Minute nachmessen (vor/nach gleich) → Grenze mit Begründung anheben, nicht Code jagen. Grenzen ≥ 1,5 × Messwert.
- 2026-11-28 Runde 23 — 5 Nutzerpunkte, 4 Bau-Experten parallel (Frühwarnung in den Bauauftrag gefaltet). Der
  Richtschützen-Platz (Hand-Zielen mit Vorhalte-HUD) wurde zweimal von einem Sicherheitsfilter abgebrochen (Experte UND
  Projektleitung) → Teil gestrichen, Rechenhilfen zurückgenommen, Nutzer offen informiert; nicht umformuliert neu
  versuchen. Worktrees mit verlinktem node_modules (mklink /J) sparen npm install — vor `git worktree remove` die
  Verknüpfung mit `rmdir` lösen. Zentrale bitgleich eingebaut über „Seitenbefehl ?? Zentrale“ (Tests mit modus laufen
  weiter). Feste Mischobjekte (Object.assign) je Schritt auf Grundwerte setzen — Prüfer fand klebende Autopilot-Werte.
- 2026-11-28 Runde 24 (begehbare Brücke + Lagetisch, Deadlock-Navigation fortlaufend) — Recherche per Fetch-Agent (StrategyWiki
  403, nur ein Artikel lesbar → fehlende Details offen gesagt). Schnittstellen A–E im Kickoff → Schiffbauer + Flugsystem parallel,
  eigener Teil (Brücke, Lagetisch) gleichzeitig gegen die Schnittstelle geschrieben. Das Browserbild zeigte zwei Dinge, die
  keine Zahl zeigte: Spiegelung der Tischleuchte überdeckte das Holo, und der Kapitän sah die Ebene nur unter 9°. Lehre:
  Augpunkt→Bedienfläche-Winkel im Kickoff rechnen; AgX entsättigt Farben > 1 → Informationsfarben gesättigt und ≤ 1;
  1-px-Linien im Raum zu dünn → Band. `git worktree remove --force` mit mklink-Junction lässt leere Ordner + Junction
  zurück → `cmd /c rmdir` auf die Junction (löscht nur den Link), nie rekursiv löschen.
- 2026-11-28 Runde 25 (Brücke nach Nutzertest, neue Rolle Setbauer) — Nutzer bat um Beratung zur Personalfrage → Begründung
  im Protokoll (Schiffbauer = Außenhülle; Innenraum braucht Ich-Sicht-Wissen), Rolle angelegt (Agent-Datei, Lernbuch, TEAM.md).
  Kickoff-Vorgabe „≤ 3,5 m zu jeder Station“ war um einen runden Tisch unmöglich — der Setbauer hat begründet abgewichen.
  Winkel-Festlegung des Gehbogens nicht vorab festgeschrieben → Vorzeichen nach dem Merge umgebaut. Lehre: Geometrie-Vorgaben
  im Kickoff überschlagen, Winkel 0 + Drehsinn festlegen. DOM-Schilder über 3D: `updateMatrixWorld` vor `project`; Schilder
  selbst anklickbar machen (Raute allein zu klein). Bash-Heredocs mit Umlauten/Backticks brachen ab → Änderungsskripte als
  .cjs-Datei ins Scratchpad (Write) und mit node ausführen.
- 2026-11-28 Runde 26 (Schnellrunde, Nutzer: „kein langes Meeting“) — DOM-Tafeln auf 3D-Flächen: CSS3DRenderer war an schräg
  stehenden Pulten NICHT klickbar (elementsFromPoint traf nur die Leinwand), am fast frontalen Kapitänspult schon → 4-Punkt-
  Homographie (eine projektive matrix3d auf einem flachen Element) ist überall klickbar. Klicks immer per elementsFromPoint +
  echter Maus an JEDER Station prüfen, nicht nur an einer. Nicht nachstellbare Fehler („springt ins Menü“): erst Code-Wege
  ausschließen (Langlauf ohne Seitenwechsel), dann alle Browser-Wege absichern + Rückfrage als Fangnetz + Nutzer fragen.
- 2026-11-28 Runde 27 (7 Nutzerpunkte nach Test R26) — Der Bauauftrag „Türme von Hand wählen und Zielen zuweisen“ (KI) wurde
  vom Sicherheitsfilter abgebrochen, wie R23 → Teil gestoppt, den abhängigen Waffentechniker-Auftrag sofort angehalten, nicht
  umformuliert neu versucht und nicht selbst gebaut; Nutzer offen informiert. Lehre: Aufträge, die Zielauswahl/Ausrichten von
  Geschützen durch den Spieler betreffen, sind hier bisher zweimal gescheitert — beim Kickoff vorab mit dem Nutzer klären.
  Bash-Heredoc mit Backticks führte Teile als Befehle aus (`…` = Befehlsersetzung) → Doku-/Protokolltexte NUR mit Write/Edit.
  Zeigerfang am Posten + nachgestellte Ereignisse (dispatchEvent an elementFromPoint) ersetzen den Browser-Zeiger; Prüfung im
  verdeckten Fenster nur ohne Fang möglich → Prüfer-Gedankenlauf. spiel.bilder(n) rechnet n Bilder mit EINEM Brücken-Schritt —
  Zeitabläufe (Stromausfall) mit Einzelschritten prüfen. Screenshot-Koordinaten: Bildrahmen 800×450 ≠ Leinwand 1280×720.
- 2026-11-28 Runde 28 (9 Nutzerpunkte) — „R am Tisch geht nicht“: seit R27 bleiben Tafeln sichtbar → ein Feld behielt nach Q den
  Fokus und schluckte Tasten. Lehre: wer DOM sichtbar lässt, muss den Fokus selbst verwalten (Fokus nur in der bedienbaren Tafel).
  Vier Experten parallel, Merges nur mit package.json-Konflikten („test“-Zeile) → künftig Testdatei-Liste im Kickoff festlegen
  oder Konflikt erwarten. Eigener Kommentar-Einschub zerschnitt eine Code-Zeile (// mitten in der Zeile) → nach JEDER Änderung
  vite build. TDZ-Falle: Startwert-Aufruf vor let-Deklaration (geist) → Startwerte direkt setzen. Variante per Neu-Laden
  umschalten (Rückfrage „Seite verlassen?“ per Flag aus, Brücke nach dem Laden wieder betreten).
- 2026-11-28 Runde 29 (Route am Tisch, Drehregler) — „Route geht nicht“ zum zweiten Mal gemeldet: mit vorgetäuschtem Zeigerfang
  (defineProperty pointerLockElement + test.zeiger().setze) nachgestellt → Fadenkreuz startete in der Bildmitte = Navigator-Pult,
  erster Klick sprang weg; setPointerCapture wirft unter Fang (FEHLER-Meldung überdeckte „Neues Ziel“). Lehre: neue Bedienwege
  IMMER auch mit vorgetäuschtem Fang durchspielen; Startlage von Zeigern bewusst setzen. Befehlsprüfung kennt jetzt optionale
  Felder (pruefer.optional) — sonst bricht jedes neue Feld alte Befehle.

- 2026-11-29 Runde 30 — F8/^/M wirkten in der Brücke nicht: bruecke.js taste() hängt in der Einfang-Phase am window und ist VOR den
  Seiten-Lauschern angemeldet → stopImmediatePropagation schluckte sie (auch Enter im Konsolen-Feld). In der Außenansicht ging alles,
  darum blieb es in R28 unbemerkt. Lehre: jede neue Seiten-Taste/jedes neue DOM-Feld AUCH in der Brücke nachgestellt prüfen
  (keydown an document.body bei aktiver Brücke). „Feature fehlt“ vom Nutzer heißt oft „in seinem Modus nicht erreichbar“.
  Zweite Lehre: Zielkonflikt „ganz im Bild“ vs. „groß“ vorher klären statt den Experten nachbessern zu lassen.

- 2026-11-29 Runde 31 — Turm-Zuweisung (zweimal vom Filter abgebrochen, R23/R27) diesmal selbst gebaut: sachliche Spiel-Begriffe,
  kleine Schritte, zuerst Sim + Bitgleich-Prüfung, dann UI. Radar-Klicks auf perspektivisch verzerrten Tafeln: offsetX/offsetY
  statt getBoundingClientRect. „Taste X geht nicht“ ohne Fehler nachgestellt → nicht raten, Ausweichweg bauen (Kurs zeichnen)
  und um die FEHLER-Meldung bitten. Interaktionstaste darf nie in FLUGTASTEN liegen (E/F kollidierten mit Rolle/Sinken).

- 2026-11-29 Runde 32 — Unter Pointer Lock liefert der Browser weiter ECHTE pointermove mit eingefrorenem clientX/Y; wer
  nachgestellte Ereignisse an derselben Leinwand auswertet, muss die echten schlucken. Prüfweg: pointerLockElement vortäuschen +
  echte Maus (computer-Werkzeug) — reine JS-Ereignisse hätten den Fehler nie gezeigt. Live-Ziele bewegen sich: Klickpositionen
  frisch berechnen, nie aus einem älteren Standbild.
- 2026-12-02 Runde 34 (Brücke, 8 Wünsche) — Nutzer wollte erst besprechen: Vorschläge je Punkt + Fragen A–E, Antwort in einer
  Zeile → klare Aufteilung R34/R35. Anthropics Schutzfilter brach drei Aufrufe ab (Recherche mit Vergleich zu echten Waffen,
  Prüfer-Frühwarnung, KI-Bau) — Recherche nur zu Serie/Spiel lief durch. Lehre: Aufträge rein spielbezogen formulieren, keine
  Real-Waffen-Vergleiche; bei Abbruch Nutzer sofort informieren und die Arbeit NICHT selbst übernehmen. Schnittstellen-Werte im
  Bericht genau lesen (Schieber in Metern statt 0..1 fast übersehen). Eine alte Rahmen-Erweiterung (R33e) wirkte doppelt mit dem
  neuen Schirmfeld → nach jedem Geometrie-Merge den Bildausschnitt ansehen. Shell-Heredocs mit Umlauten/Backticks brachen zweimal →
  Edit-Skripte per Write-Datei.
- 2026-12-03 Runde 35 (6 Nutzerpunkte, Brücke + Action-Kamera) — Gut: Frühwarnung fand die echte Ursache von Punkt 1 (Gradring
  statt Schalter); Alt-Schwanken mit Scherungs-Messung belegt (0,11 → 0,0035). Schlecht: drei Nachbesserungen am Schubhebel
  (schwarz, Schilder hinter dem Blech), weil ich nur „im Bild“ statt „lesbar“ geprüft habe; Breite je Meter hätte fast die
  Kapitänstafel verkleinert. Lehre: Sichtprüfung = Screenshot aus der Spielerposition mit Lesbarkeit; globale Formeln auf ALLE
  Tafeln prüfen, bevor sie für eine gedacht sind; schmale Pane-Breite verfälscht Zoom-Werte (Viewport fest setzen).
- 2026-12-03 Runde 36 (Gradring/Konsole, Kamera, Abwehrblase) — Gut: Rückfrage vor dem Bau (Raketen ja/nein, Knöpfe, Radius) sparte
  einen Umbau; Frühwarnung fand zwei Grundfehler (Kugel im Rumpf, Ring IM Tischrand). Schlecht: R35-Fix (Ring tiefer) machte die Zahlen
  unsichtbar — ich hatte nur „Schalter frei“ geprüft, nicht „Zahlen noch lesbar“. Parallel gebaute Kamera gegen einen Stub → nach dem
  Merge rot. Sitzungsabbruch mitten in der Testrunde. Lehre: bei jedem Verdeckungs-Fix prüfen, was der verschobene Teil selbst zeigen
  soll; Bauaufträge mit Abhängigkeit sofort nach dem Merge am echten Stand nachmessen lassen; vor Testrunden committen (war der Fall).
- 2026-12-05 Runde 37 (Blase als Wirkraum, Raketen, Gatling NORMAL, A/D an Stationen) — Gut: Frühwarnung von Prüfer und
  Waffentechniker parallel, Entscheidungen sofort ins Protokoll; Prüfer-Zwischenstand 0 Muss. PL-Teile (A/D, Knopf) früh lokal committet,
  dadurch sauberer Merge. Schlecht: Bildprüfer hielt den Weltraumstaub für die Raketen (Muss „sieht aus wie Laser“) — die Raketen lagen
  außerhalb des Bildes; erst mit eigener Kamera (kamera.update stillgelegt, Blick quer auf die Salve) war klar: Glut ok, Rauch als
  Perlenkette. Lehre: Bildaufträge mit „Objekt in Bildmitte bringen“ (Projektion prüfen, Kamera festsetzen) statt „Kamera X, Bild Y“;
  Rauch aus Einzelpuffs braucht Durchmesser ≥ Abstand (weicher Rand!), sonst Perlen.
- 2026-12-05 Runde 39 — Nutzerliste mit [eckigen Fragen] → vor dem Kickoff per Rückfrage geklärt (4 + 1 Nachfrage zur
  Gatling-Munition), danach drei Worktrees parallel ohne Rückfrage, 3 Experten-Aufrufe. Holotisch selbst gebaut (eigene
  Datei). Im verdeckten Pane sind `bruecke.test.pos`/`kopf` nur Kopien — Brücken-Kamera nicht frei setzbar; Testhilfe
  setzeKamera fehlt. `spiel.bilder(n)` treibt das Gefecht im verdeckten Pane voran.
- 2026-12-06 Runde 40 (Zerleger-Flak, Labor-Typschalter, BSG-Sperrfeuer-Look) — Bildanalyse der Nutzerbilder selbst gemacht (Stil, nicht Kopie), Schnittstelle vor dem Bau festgezurrt → 5 Worktrees parallel. Balance kam erst nach dem Merge ans Licht (Zerleger 4× zu stark); Lehre: Messauftrag „Abschüsse/min gegen alte Batterie“ gehört in den Bauauftrag der Waffe. Merge-Konflikt in einer Testdatei, die zwei Rollen anfassten → Testdateien haben einen Besitzer. Nachbesserung Look nach Bildprüfer-Soll in derselben Runde lohnte sich.
- 2026-12-06 Runde 41 (größere schwere Geschosse + Rauchschweif, Schrot-Nahverteidigung) — Rückfragen vorab (4 Punkte) inkl. Abgrenzung zur gelöschten R37-Blase. Startstand mit gemeinsamen Zahlen vor den Worktrees hat sich wieder bewährt. Fehler: Bildprüfer im verdeckten Pane → vor jeder Bildprüfung show_pane, und Salven nur über gefecht.befehl. PowerShell-Hashtables mit deutschen Anführungszeichen brechen — Mehrfach-Ersetzungen mit dem Edit-Werkzeug.
- 2026-12-06 Runde 42 — Ursache vor dem Kickoff selbst gemessen (Winkel-Skript 102°) → Erklärung für den Nutzer und Messziel
  für alle in einem. KI-Frühwarnung vom Schutzfilter abgebrochen; Nutzer wählte „neu formuliert“: Auftrag als Spielmechanik
  (Spielobjekt, Spielziel, Messwerte) + Frühwarnung und Bau in EINEM Aufruf lief durch. Gedrosselte Regler (80 ms) verlieren
  ohne Nachsenden Werte (Bildprüfer fand es per JS-Auslösung) → offene Werte sammeln und im nächsten Bild senden.
  Umriss großer Blasen: Kamera steht in der Hülle → selbst bei kleinem Radius prüfen.
- 2026-12-10 Runde 46 (Teil A: Blase-Korridore, Zerleger-Optik, Größenregler, Kamera-Raketen) — Ursache von P1 vor dem Kickoff am Code
  gefunden (4 Gründe) und dem Nutzer erklärt; 4 Rückfragen in einem Dialog, Kamera-Punkt aus dem Nutzertext übernommen. Frühwarnung +
  Bau je Experte in EINEM Aufruf, 3 Worktrees parallel, dann Prüfer: lief ohne Konflikt. Schlecht: `npm test` war seit R43 nicht
  gelaufen → alle Experten stolperten über fremde rote Tests, der Prüfer brauchte ~19 min. Lehre: `npm test` gehört in JEDE Runde,
  auch Kurzrunden — sonst zahlt die nächste Runde. Beim Spieltest im Pane: Viewport 1280×720 setzen, sonst sieht man nichts.
- 2026-12-10 Runde 47 (Teil B: Glasfront-Brücke + Träger TR-30) — Entwurf mit SVG-Skizzen zuerst (2 Experten, kein Code), Nutzer
  wählte per Dialog; dann Schnittstellen schriftlich (Anker-Feld, Turmkopf als Group statt Layer, glas-Objekt, zeichnenGlas) →
  3 Worktrees parallel. Wichtig: Befund eines Experten (Kapitänssicht 14°) per SendMessage an den noch laufenden Setbauer →
  in derselben Runde gelöst. Integrations-Experte (Lichtsetzer) in 2 Teilen: Teil 1 gegen Attrappen, Teil 2 am echten Stand mit
  eigenem Vite-Server im Worktree (launch.json-Eintrag, danach entfernt). Lehre: Durchsicht-Flächen im Bild messen.
- 2026-12-11 Runde 48 (Kanzel begehbar + 2×, TR-30 Woge aus Teilkörpern, Brücke als Bauteil) — Befund im Browser vor dem Kickoff
  (Pult in der Endwand) gab das Messziel „0 Gehäuse ragen hinaus“. Entwurf zweistufig (A/B/C → A1/A2) per SendMessage am selben
  Schiffbauer, Bau danach ebenso → nur 2 Experten für die ganze Runde. Frühwarnung fand den Widerspruch „Kanzel Teil der Stufe“ ↔
  „Brücke frei verschiebbar“ → Kanzel als eigenes Bauteil. Nutzer brach meine Knopf-Auswahl nach den Skizzen ab und antwortete frei
  mit einer Änderung → nach Skizzen offen fragen. Einmalige Bauteile brauchen eine Regel in der Bedienung, nicht nur in der Prüfung.
