# HANDOFF — Schwarmfront

> **Einstieg für die nächste Sitzung:** Diese Datei lesen, dann `CLAUDE.md` (Regeln), `PROJEKT.md` (Aufbau +
> Schnittstellen), `docs/IDEE.md` (Spielidee), `.claude/team/TEAM.md` (Team + Testrunden-Regel).
> **Jede Runde läuft mit dem Team** nach `.claude/skills/schwarmfront-team/SKILL.md` (Nutzer hat nachgefragt, als ohne
> Team gebaut wurde). Repo: https://github.com/MP-E3N/Spacegame-test (Branch `main`; **bis Runde 49 gepusht** 2026-12-12).
>
> **Hier stehen geblieben (2026-12-12, Runde 49, Schnellrunden ohne Team auf Nutzerwunsch, 7 Nutzertests, gepusht):**
> Nutzer: „erstmal nichts mehr an den Brücken, Fokus CIC“. Endstand:
> - **Geschützgruppen statt Einzeltürme** (`src/bruecke/geschuetzgruppen.js`): BUG BB · BUG STB · HECK BB · HECK STB · HAUPTB.,
>   je feste Farbe. Feuerleitung + CIC-Tafel wählen/zuweisen nur ganze Gruppen.
> - **Geschützkamera im Vollbild** (`geschuetzkamera.js`): Ich-Perspektive mit Läufen unten (V = Visierblick), relative,
>   geglättete Maussteuerung mit Zeigerfang, Marke „ROHR“, Leiste mit Gruppen; Tasten 1–5 Gruppe · Q/E Turm · F/Esc zurück an
>   den Posten · Tab gesperrt; Rauschen an, Brücken-Tafeln aus; feine Läufe (×4 Segmente) nur für den gesteuerten Turm.
> - **Hauptbatterie:** BSG-artige Flammenzunge + Feuerball (ohne Funken), Rohrrücklauf 2,6 m + Wiegen-Kippen; in der
>   Turmsicht stark gedämpft. Kamerawackeln wieder entfernt (Nutzer).
> - **Fix:** eigene Formen mit CSG-Fehler beim Verschweißen laden wieder (`schweissen.js` `sicher()`, Träger_Test_1).
> - `npm test` grün (Exit 0); `route.mjs` „Zickzack“ wackelt an der 4-ms-Zeitgrenze gelegentlich (auch ohne R49-Änderungen).
>
> **Offen / Rückfragen:** Mitte-Türme (x = 0) zählen zu Backbord (Bollwerk 7/4) — so lassen? · gedämpftes Mündungsfeuer in der
> Turmsicht jetzt zu schwach? · Naht an der übersprungenen Schweißstelle von Träger_Test_1 nicht angesehen · `cic.js` liest
> `t.schuesse` (gibt es nicht → Feuer-Blinken der Kacheln tot, alter Befund) · Zeigerfang nur mit echter Maus prüfbar.
> Verlauf der Runde im Abschnitt „Runde 49“ unten.
>
> **Davor (2026-12-11, Runde 48, Team, vom Nutzer getestet und abgenommen („passt“), gepusht):**
> - **Kanzel 'c' begehbar und 2× so groß** (Setbauer): 30 × 21,6 × 4,6 m, Glasfront 7 Facetten (Sehne 26 m), Podest 0,6 m
>   begehbar über 2 Treppen an den hinteren Ecken (Sperrbügel weg), Augenhöhe folgt dem Boden (`laufebene.js`), Holotisch-Stand
>   an der Bugseite, Navigator/Waffen neben der Mittelinsel, Wege ≥ 1,55 m, 0 Gehäuse ragen in Wand/Glas.
> - **TR-30 „Woge“ ersetzt „Warte“** (Schiffbauer, Nutzer-Wahl A1 nach zwei Skizzenrunden): Kern + Kopfscheibe + Heckmodul an
>   Hälsen, Rückenwelle mit Kinn-Stufe, 4 Kapselgondeln an Bogenstegen; 480 m, 34 Türme, 16 Triebwerke, 305 Draw-Calls.
>   `gefecht.html?form=beispiel:TR-30 Woge`. Kugeln je Körper (Lücke Kern ↔ Kapsel trifft nicht).
> - **Brücke = Bauteil `bruecke`** (Kanzelmodul, max 1, Oberseite); Werkstatt-Palette „◈ Brücke (Kanzel)“, erneutes Setzen versetzt,
>   nie Spiegelkopie. Glasblick und Anker folgen dem Bauteil.
> - `npm test` auf main grün (Exit 0). Protokoll `.claude/team/protokolle/2026-12-11-runde48.md`, Skizzen `r48-entwurf/`.
> - **Nutzertest bestanden** (Brücke ablaufen, Stationen, Holotisch, Woge, Werkstatt). Von mir nicht gesondert gemessen: FPS, Probeflug/Gefecht mit
>   versetzter Brücke, Freiflug mit Woge.
> - **Kann/Ideen:** Brücke drehbar (Bauteile ohne Gierfeld) · HP-Deckel 10 000 für große Schiffe · Werkstatt-Schalter
>   `kugeln: 'jeKoerper'` · Projektion vom Eingang nur von hinten lesbar · Kapitäns-Sitzansichten (absolute Augpunkte) auf dem Podest prüfen.
>
> **Davor (2026-12-10, Runde 47 = Teil B, Team, gepusht 2026-12-11 zusammen mit R46):**
> - **Neuer Träger TR-30 „Warte“** (483 m, Pfeilrumpf, Startgraben + Bugtunnel, 2 Seitenhangars, 34 Türme, 15 Triebwerke,
>   Brückenturm mittig hinten, Kopf mit dunklem Fensterband). Gefecht-Schiffswahl, `freiflug.html?form=beispiel:TR-30 Warte`,
>   Werkstatt-Beispiele. Anker `daten.bruecke.pos` [0, 62.461, −78.687]; `modell.turmkopf` eigene Group. Test `tests/warte.mjs`.
> - **Brücke 'c' „Kommandokanzel“** (`raum_c.js`): gebogene Glasfront 5 Facetten, Podest (Kulisse, Kapitänsplatz per F),
>   Tisch eine Stufe tiefer, Navigator/Waffen/Technik flach im Halbkreis mit Mittelgang, Kapitän sieht 16° nach unten.
>   Startet automatisch mit dem Träger; F8 schaltet A/B/C, alte Schiffe sehen nie C (`anker: true`).
> - **Glasblick** (`glasblick.js`, `renderer.zeichnenGlas`): Außenwelt aus der echten Brückenlage + Innenraum in einem HDR-Bild,
>   near je Bild (`glas.nahVon`), Turmkopf nur im Außen-Durchgang aus, Raum glimmt bei Flak (`aussenLicht`).
>   Gemessen ~350 Draw-Calls (außen 285 + innen 65), Glas-Bild ≈ 2,6 ms im verdeckten Tab, Programme unverändert.
> - **Nicht geprüft:** FPS auf dem Laptop (nur Nutzer), Zittern während der Fahrt, Turm-Glas von außen (Leuchten 0,35),
>   F8 im Browser gedrückt (nur Node), Freiflug/Werkstatt mit TR-30 im Browser.
> - **Kann/Ideen:** Außen-Feed in der Glasbrücke standardmäßig aus (spart einen Durchgang) · Raumlicht folgt noch nicht der Sonne ·
>   Werkstatt-Materialliste kennt `glas` nicht · Podest nicht begehbar (feste Augenhöhe in bruecke.js).
> - Protokoll `.claude/team/protokolle/2026-12-10-runde47.md`, Bilder `r47-entwurf/bild-kanzel-*.png`.
>
> **Davor (2026-12-10, Runde 46 = Teil A, Team, gepusht 2026-12-11):**
> - **Blase in Korridoren:** je Gefahrenrichtung ein Korridor, wächst in 1,5 s vom Rumpf nach außen + wird dichter, baut beim
>   Abbau ebenso lange ab (zündet weiter), Richtung schwenkt ≤ 90 °/s. Cheat-Menü **BLASE AUFBAU** 0,5–3 s.
> - **Zerleger** zeichnet seine 6 Teil-Explosionen gestreut (Lage, 0–0,15 s, Größe) — nur Optik, Sim bitgleich.
> - **FLAK-GRÖSSE** 50–200 % im Cheat-Menü (alle Flak-Explosionen, nur Optik, neue Explosionen).
> - **Action-Kamera:** anfliegende Raketen 22 → 40 % der Feed-Zeit bei Salven, Jäger bleiben ≥ 30 %.
> - **`npm test` wieder grün** (7 Dateien seit R43 rot, alle gewollt, nachgezogen). Protokoll `.claude/team/protokolle/2026-12-10-runde46.md`.
> - **Nutzer fragen:** Gatlings seit R43 fast wirkungslos gegen Boote (Batterie in ~10 s still) — Balance nachziehen? ·
>   Hochburg: 20/34 Gatlings schweigen (`maxJeZiel 2`) · mehrere Korridore = mehr Explosionen (6 Richtungen 469/s) ok?
> - **Kann:** BLASE-AUFBAU-Regler springt in der Pause zurück (wie SCHROT).
> - **Regel ab R46:** `npm test` in JEDER Runde laufen lassen, auch in Kurzrunden.
>
> **Davor (2026-12-06, Runde 45, Kurzrunde, committet + gepusht zusammen mit R43–R44):** Blase: Kegel 40° je Seite, Aufbau in 2,5 s
> (blase.aufbau), optische Geschosse vom Rumpf (Sim-Ereignis quelle, Grafik-Flugring in flakgrafik.js, Explosion bei Ankunft); R45b/c: nur 15 % der Explosionen mit Geschoss, 600 m/s, Schweif 5 m (FLUG in flakgrafik.js); Kopfkugeln (R45c/d) auf Nutzerwunsch wieder entfernt (R45e: zu viel im Bild).
> flakblase.mjs grün. **npm test R43–R45 offen**, Bildprüfung Geschosse offen. Protokoll .claude/team/protokolle/2026-12-06-runde45.md.
>
> **Davor (2026-12-06, Runde 44, Kurzrunde, mit R45 committet + gepusht):** Kegel der Blase 45° je Seite · Artillerie-
> Einschlag groß (Kern 26 m + Feuerball, EINSCHLAG in flakgrafik.js; normale Granate platzt nur bei Treffer, war schon so) ·
> Gatlings: jeder Treffer blitzt, Treffer 41 → 66 % über WAFFEN_TYP.flak.normal.trefferPlus 8 m (Balance: ~60 % mehr Wirkung).
> R43-Rückmeldung: Ausrichtung früh genug, Granatengröße passt. **npm test für R43+R44 offen**, Bildprüfung Einschlag offen.
> Protokoll .claude/team/protokolle/2026-12-06-runde44.md.
>
> **Davor (2026-12-06, Runde 43, Kurzrunde 10 Min., mit R45 committet + gepusht):** (1) Explosions-Blase richtet sich
> zur Gefahr aus: Jäger/Raketen ≤ 2 km, Ort vorausgesagt, Kegel 35°, 5 % rundum, ohne Gefahr AUS (`FLAK_BLASE.gefahr`,
> flak.js). (2) Gatlings nur noch normale Munition, FLAK/NORMAL-Knopf entfernt. (3) Hauptbatterie startet mit normaler
> Granate (`waffen.munition` 'panzer', Flak weiter umschaltbar), Granaten als Körper (InstancedMesh `flak-granaten`).
> flakblase.mjs grün; **`npm test` noch nicht gelaufen** — gefecht.mjs-Anker vermutlich neu setzen; flakblase Teil 7 hat
> keine Ziele (Blase zündet dort 0) → nachziehen. Protokoll `.claude/team/protokolle/2026-12-06-runde43.md`. Nutzertest offen.
>
> **Davor (2026-12-06, Runde 42):** Schrot-Türme zielen jetzt auf ihr eigenes Ziel (Vorhalt + Fächer ±8°) —
> **vom Nutzer abgenommen („1. passt“)**. Neuer Test-Schalter **Explosions-Blase** im 🚀-Feld — Nutzer-Urteil zu Punkt 2
> noch offen. **R42 committet und gepusht** (2026-12-06), `npm test` grün. Abschnitt „Runde 42“ unten,
> Protokoll `.claude/team/protokolle/2026-12-06-runde42.md`.
> - **Schnell testen:** Gefecht → 🚀 RAKETEN → „BLASE MIT FLAK FÜLLEN (TEST)“ AN · Regler Größe 50–400 m / Dichte 0,1–4 ·
>   Knopf UMRISS (sonst Umriss nur beim Ziehen + 2 s) · J = Raketensalve (Schrot-Garben zeigen auf die Raketen).
> - **Nutzer fragen:** Schrot fängt jetzt 32/32 Raketen (R41 23/32) — R38b-Regel „es soll immer etwas durchgehen“ →
>   drosseln (`TURMKI.schrot.feuerWinkel`/`faecher` oder `WAFFEN_TYP.schrot.sorte.splitterDps`)? · Wabenmuster des Umrisses
>   ok? · Blase bei 400 m/Dichte 4 zu 72 % gedeckelt (8 je Schritt) — reicht das Bild?
> - **Schutzfilter:** erster KI-Aufruf R42 abgebrochen, zweiter rein als Spielmechanik formuliert lief durch.
>
> **Davor (2026-12-06):** Runde 41 (Team) — **schwere Geschosse doppelt + Rauchschweif** und neue
> **Schrot-Nahverteidigung** (Blase um das Schiff). **R40 + R41 committet und gepusht** (2026-12-06), `npm test` grün
> (≈ 250 s). Abschnitt „Runde 41“ unten, Protokoll `.claude/team/protokolle/2026-12-06-runde41.md`. R40-Look vom Nutzer
> abgenommen („so lassen“). **Nutzer testet R41 selbst** — Rückmeldung abwarten, dann nächste Runde mit Team.
> - **Schnell testen:** Gefecht (Bollwerk/Hochburg) → Taste **J** = Raketensalve · 🚀-Feld „SCHROT · NAHVERTEIDIGUNG“ an/aus ·
>   Cheat-Menü (^) Reihe SCHROT = Blasenradius 50–400 m (Standard 250, Hochburg 350).
> - **Offene Nutzerfragen:** Schrot wirkt kaum auf Jäger (sie schießen aus 380–700 m, nur ~10 % ihrer Zeit in der Blase) —
>   Jäger-KI näher heranholen oder Blase größer? · Schweif/Größe der schweren Geschosse richtig? · FPS mit Schrot (im
>   Browser-Pane nicht messbar, dort gedrosselt)? · Aus R40 noch offen: Zerleger-Stärke, Leuchtspur „wie Laser“.
> - **Nächste Kandidaten:** Jäger-Wirkung Schrot (Angreifer-KI `angreifer.js` Feuerabstand oder Standardradius) · `npm test`
>   kürzen (gefecht.mjs R39-Satz auf 1 Lauf) · Kann-Punkte R41 (Schrot-Rückstoß eigene Werte flakgrafik.js:730, 3 WARN in der
>   Testausgabe zuordnen, eigenes Schrot-Symbol in Feuerleitung/CIC) · ältere: Gatlings verstummen nach ~60 s, Raketen auf
>   dem Holotisch, Kollisionskugeln großer Formschiffe.
> - **Bildprüfung:** nur mit sichtbarem Browser-Pane (vorher `show_pane`), Gefecht per `spiel.bilder(n)` vorantreiben,
>   Salven nur über `gefecht.befehl({ art: 'salve', … })` (Mindestabstand 1000 m).
> - Referenzbilder liegen NICHT im Repo (nur im Chat gezeigt). Nutzer-Speicherstände `konfig/flak/*.json` (T2, T3,
>   StandardNeu), `konfig/formen/`, `konfig/schiffe/` bewusst NICHT committen.
>
> **Runde 40 (2026-12-06):** Zerleger-Flak + Labor-Typschalter + Flak-Look nach BSG-Referenzbildern (Abschnitt „Runde 40“).
>
> **Vorher (2026-12-05):** Runde 39 (Team) + 39b (Schnellanpassung) sind committet und gepusht.
> - R39: Holotisch-Inhalt bleibt auf der Tischfläche · Kapitänspult steht auf Sockel und geht in den Tisch über · Gatling-Spur
>   halb so lang (12,5 m + schwache Brücke) · neuer 600-m-Träger **TR-20 Hochburg** (Gefecht-Schiffswahl, Werkstatt-Beispiele,
>   `freiflug.html?form=beispiel:TR-20 Hochburg`).
> - R39b: Gefechtstest **⚙ REGLER → FLAK-PROFIL** wählt die im Flak-Labor gespeicherten Profile (T1/T2/T3 …).
> - **Nutzer testet selbst.** Offene Fragen: Hochburg seitlich zu flach (47 m)? Gatling-Spur richtig (Brücke sichtbar)?
>   Konsole von allen Seiten ohne Lücke (nur rechnerisch geprüft)? FPS mit Hochburg (332 Draw-Calls)? Welches Flak-Profil passt?
> - **Nächste Kandidaten:** Kollisionskugeln (`kugeln.js`) decken die Mittellinie großer Formschiffe nur ~77 % · Testhilfe
>   `bruecke.test.setzeKamera` · Gatlings verstummen nach ~60 s (seit R36) · Raketen auf dem Holotisch · Wackler
>   `route.mjs` Zeitgrenze „Zickzack“ · Freiflug-Menü ohne Schiffswahl für Beispielschiffe (nur per Adresse).
> - Schnellrunden: Nutzer sagt ausdrücklich „kein Kickoff, nur schnelle Anpassung“ → ohne Team-Meetings bauen, trotzdem im
>   Browser prüfen und HANDOFF nachtragen.
> **R38b (gleicher Tag):** Sperrfeuer bekämpft Raketen ab 1,8 km gezielt (1 Turm, 120 m Streuung), Raketen-hp 40 — gepusht (d231741), siehe Abschnitt R38b.
> **Runde 38 (2026-12-05, Schnellrunde OHNE Kickoff auf Nutzerwunsch):** PDC + Blase entfernt, Flak schießt auf
> Raketen (große Explosion), Zielpriorität AUTO/JÄGER/RAKETE, Sperrfeuer ohne Gegner behoben, Flak-Reichweite live auf allen
> Schirmen, A/D schneller. **R38 committet + gepusht** (57fceb6), `npm test` grün. Nutzer testet selbst. Offen: Gatlings
> verstummen nach ~60 s (R36/R37); Raketen auf dem Holotisch; Nutzerfragen am Ende des R38-Abschnitts. Nicht im Repo (bewusst):
> `konfig/flak/T2.json`, `konfig/formen/`, `konfig/schiffe/` (Nutzer-Speicherstände).
> Start: Vorschau „schwarmfront“ bzw. `npm run dev` → http://localhost:5180 (Startmenü) · Tests: `npm test` (27 Dateien, ~180 s).

## Runde 49 (2026-12-12, Schnellrunden) — CIC-Waffenkonsole, Geschützkamera, Hauptbatterie
- **Geschützgruppen** (`src/bruecke/geschuetzgruppen.js`): Türme fest in BUG BB · BUG STB · HECK BB · HECK STB · HAUPTB.
  Feuerleitung (`feuerleitung.js`): keine Einzeltürme mehr — Turm-Klick wählt die ganze Gruppe, Rechtsklick = Gruppe
  Automatik, Knöpfe = Gruppen + ALLE (bei Platzmangel zwei Reihen); gewählte Gruppe = Auswahl-Winkel an allen ihren Türmen.
- **Geschützkamera im Vollbild** (`geschuetzkamera.js`, `bruecke.zeichne`): Handsteuerung schaltet auf echte Turm-POV über
  den ganzen Bildschirm, Leiste oben mit den Gruppen (Gruppe = erster nutzbarer Turm), ◀/▶ bzw. ←/→ = Turm in der Gruppe,
  Rechtsklick/Esc/✕ = Automatik + zurück. Im Browser geprüft: Vollbild an, Leiste (Bollwerk 7/4/7/4/3), Esc zurück, keine Konsolenfehler.
- **Nachgezogen (gleicher Tag):** `tests/feuerleitung.mjs` auf Gruppen umgeschrieben (grün) · CIC-Tafel (`cic.js`): Knöpfe =
  Gruppen + ALLE/KEINE, Kachel-Klick wählt die ganze Gruppe (im Browser geprüft: 7 Kacheln) · Feuerleit-Schirm im Bild geprüft,
  gestrichelte Gruppenrahmen wieder raus (überlappten auf dem Bollwerk). **`npm test` grün (Exit 0)**, nur die bekannten WARN-Zeilen.
- **R49b nach Nutzertest (3 Punkte):** (1) Vollbild versteckt alle DOM-Elemente außer 3D-Leinwand + Overlay (CIC-Tafel,
  Hinweise, Hilfeleiste) · (2) Geschütz RELATIV gesteuert: Zeigerfang auf dem Overlay, Mausweg dreht die Soll-Richtung
  (`STEUER.empf` 0,0011 rad/px ≈ 12,6° je 200 px, im Tele ×12/34) statt „Richtung durch den Zeiger“ (Rückkopplung, zu
  empfindlich) · (3) im Vollbild gehören alle Tasten dem Geschütz: Tab gesperrt, F/Esc/H = zurück an den Posten (ohne
  Aufstehen, `zeigerFrei`-Rückruf setzt `eigenesLoesen` der Brücke), 1–5 = Gruppe, ←/→ Turm, Leertaste/Linksklick Feuer, Y Tele.
  Im Browser geprüft (Tab, 5, F, Ausblenden, Winkel); Zeigerfang selbst nur mit echter Maus prüfbar.
  `npm test`: nur `route.mjs` rot (Zickzack-Zeitgrenze 4,3–4,4 ms > 4 ms) — auf unverändertem Stand ebenso rot = bekannter Wackler.
- **R49c nach 2. Nutzertest (6 Punkte):** (1) Sicht folgt der Soll-Richtung GEGLÄTTET (`STEUER.glatt` 14/s, Mausspitzen
  gekappt 120 px, empf 0,0009), nicht mehr dem ruckartig drehenden Rohr; HUD jedes Bild; Bernstein-Marke „ROHR“ zeigt, wohin
  das Rohr gerade zeigt · (2) Läufe im Bild: Schulterblick seitlich/über dem Gehäuse (`POV`, Gehäusemaß je Turm aus der
  Hülle), **V** schaltet auf Visierblick (Mündung, freie Sicht) — je nach Turmlage verdecken Aufbauten im Schulterblick
  · (3) Zünder = Zerlegeentfernung der Granate, nur erklärt, nichts geändert · (4) Turmwechsel **Q/E** (Pfeile bleiben),
  Leiste „Q ◀ TURM / TURM ▶ E“; beim Wechsel bleibt die Zielrichtung · (5) Gruppenfarben (`geschuetzgruppen.js` farbe):
  Scheiben hinter den Türmen der Feuerleitung, Knöpfe getönt, CIC-Kacheln/Knöpfe mit Farbstreifen, Vollbild-Leiste getönt
  · (6) **Träger_Test_1 lud nicht**: three-bvh-csg warf beim Verschweißen („groupIndices[index] undefined“) → `schweissen.js`
  `sicher()`: fehlgeschlagener CSG-Schritt lässt die Teile unverschweißt statt abzubrechen (lädt jetzt, 28 Türme; mögliche
  sichtbare Naht an der Stelle nicht geprüft). Testablauf-Wackler: Hand gleich nach `uebernehme` kann verloren gehen (nur Testskript).
- **R49d nach 3. Nutzertest („sehr viel besser“):** (1) **Ich-Perspektive** statt Schulterblick: Auge über der Rohrachse
  (`ICH` in geschuetzkamera.js), beide Läufe unten im Bild (Hauptbatterie im Browser gesehen), V = Visierblick · (2) Rauschen
  (`#rauschen`) bleibt im Vollbild sichtbar und wird dort eingeschaltet, danach wie vorher · (3) **Mündungsfeuer** neu
  (`FLAMME` + `muendungsFeuer()` in flakgrafik.js, eigener Zufall rndM): Hauptbatterie 6-gliedrige Flammenzunge + glühender
  Feuerball + Funkenkegel, Flak kurze 3-gliedrige Zunge · (4) **Kamerawackeln** (`WACKELN`): eigener Schuss Hauptbatterie 1,0 /
  Flak 0,22 / Gatling 0,06, fremde Hauptbatterie 0,25, klingt mit 7/s ab; gelesen aus `flak.ereignisse.schuesse` je Sim-Takt.
  Nicht im Bild bestätigt: die Flammenzunge selbst (lebt ~0,2 s), Wackeln (nur Code). Nebenbei: `cic.js` liest `t.schuesse`,
  das es an den Türmen nicht gibt (Feuer-Blinken der Kacheln dadurch tot — alter Befund, nicht angefasst).
- **R49e nach 4. Nutzertest:** (1) Hauptbatterie-Mündungsfeuer ohne Funken (`FLAMME.schwer.funken` 0 — die
  Streifen im Bild waren der Funkenkegel) · (2) Wackeln nur noch große Kaliber (`WACKELN.flak/gatling` 0) · (3) **feine Läufe
  nur in der Turmsicht**: `rohrTeile()` aus `turm()` herausgelöst (bitgleich), `feineRohre(modell)` baut Rohre + Wiege mit
  ×4 Segmenten (`FEIN` in rohrZ/kegelZ, sonst 1); geschuetzkamera tauscht die Geometrien des gesteuerten Turms beim Betreten
  und gibt sie beim Verlassen zurück (geprüft: 2112 ↔ 528 Punkte). Modell liefert jetzt `daten`, `gatling`, `wiegeNetz`.
- **R49f:** Kamerawackeln komplett entfernt (Nutzer). Stattdessen **Rohrrücklauf der Hauptbatterie** (`RUECKLAUF` in
  flakgrafik.js): 2,6 m zurück in 0,035 s, 0,09 s halten, 1,5 s hydraulischer Vorlauf (Kurve ^2,2), Wiege kippt 0,035 rad nach
  oben und fängt sich in 0,55 s. Gemessen per `spiel.bilder` (Pane gedrosselt): beide Rohre −2,6 m, Wiege −0,526 → −0,559 rad.
- **R49g:** Hauptbatterie-Mündungsfeuer in der Turmsicht gedämpft (`TURMSICHT` in flakgrafik.js, Schalter
  `bild.scene.userData.turmSicht` aus geschuetzkamera): Blitz/Flamme Kraft ×0,12, Größe ×0,4, Feuerball unsichtbar, Rauch ohne
  Glut ×0,3. Außenansicht unverändert. Bildprüfung: 3 Bilder nach dem Schuss kein Blenden mehr.
- **Offen:** Mitte-Türme (x = 0) zählen zu Backbord (daher 7/4) · Nutzertest (Gruppen sinnvoll geschnitten? Vollbild-Bedienung?).

## Runde 42 (2026-12-06, Team) — Schrot zielt auf Bedrohungen (abgenommen), Explosions-Blase (gepusht)
Protokoll `.claude/team/protokolle/2026-12-06-runde42.md` (Befund, E-R42-1 … 3, Messungen, Retro). Nutzer-Antworten vorab:
Ziel + kleiner Fächer · Schalter im 🚀-Feld · Größe 50–400 m · eigener Regler (nicht an Schrot gekoppelt).
- **Ursache P1:** R41-Bauweise — Rohre fuhren eine Suchbahn über das ganze Feld (≤ 40 % im Sektor), Feuer sobald IRGENDEIN
  Ziel in der Blase war. Gemessen beim Feuern: 102° neben der nächsten Bedrohung, nur 15 % < 30°.
- **Fix (KI, `turmziel.js`):** je Rohr das dringendste erreichbare Ziel (Drohne/Rakete), Vorhalt mit v0 600, Fächer ±8°,
  Feuer nur auf das eigene Ziel ≤ 12° neben dem Vorhaltpunkt, Vorab-Schwenk 5 s vor dem Rand, Verteilung auf mehrere Ziele;
  ohne erreichbares Ziel steht das Rohr. `befehle[i].zielId` jetzt gesetzt. Gemessen: **6,9°** zur nächsten Bedrohung (91 %
  < 15°), Feuer ohne Ziel 0, Raketen 2×16 mit Jägern 32/32 (R41 23/32). Gegen Jäger weiter kaum (stehen außerhalb).
- **Explosions-Blase (Waffentechniker, `flak.js`, `flakgrafik.js`, neu `blasengrafik.js`):** Sorte 10 `SORTE_BLASE`
  (Schaden wie Schrot), Tabelle `FLAK_BLASE`, `flak.setzeBlase({ an, radius, dichte })`, Lesefeld `flak.blase`. Zündorte
  gleichmäßig im Band 25 m … R ab Rumpf, eigener Zufallsstrom und eigener Splitter-Ring 256. Dichte = Explosionen je s je
  Mio m³ (Standard 1,0 → R 250 ≈ 133/s), Deckel 8 je Schritt (R 400/D 4 zu 72 % gedeckelt). Schaden an Jägern + Raketen
  innen, außen 0, eigenes Schiff 0. AUS bitgleich. Umriss: InstancedMesh (Kugel je Rumpfkugel, r + R), 2 Durchgänge.
- **Bedienung (PL):** 🚀-Feld „BLASE MIT FLAK FÜLLEN (TEST)“, UMRISS, Regler Größe/Dichte (Umriss folgt dem Regler sofort,
  auch in der Pause), Befehl `waffen.blase { an?, radius?, dichte? }`, Zentrale `waffen.blase` (Start AUS, unabhängig von
  Feuer halt/Wrack). Regler senden gedrosselt mit Nachsenden (Bildprüfer-Muss behoben).
- **Tests:** neu `tests/flakblase.mjs` (in npm test); `schrotki.mjs` Teil B neu; `gefecht.mjs` R42-Anker
  `e76ee5a249798211 / ee0c67f3ca04eca7 / ef6065f558c11f1a`; `traeger.mjs` Schrot separat; `actionkamera.mjs` Vorlauf ≥ 0,9 s;
  `hand.mjs` Grenze 40 s.
- **Kann:** `spiel.ansicht` fehlt in gefecht.html · Hülle bei 250–400 m nur sichtbar, wenn man herauszoomt (Kamera steht drin).

## Runde 41 (2026-12-06, Team) — schwere Geschosse + Rauchschweif, Schrot-Nahverteidigung (gepusht)
Protokoll `.claude/team/protokolle/2026-12-06-runde41.md` (E-R41-1 … 9, Messungen, Retro). Nutzer-Antworten vorab: Größe
etwa doppelt · Blase Regler 50–400 m im Cheat-Menü · feuert nur bei Gegner/Rakete in oder kurz vor der Blase, An/Aus-Schalter ·
Bollwerk + Hochburg je 4 Türme.
- **Abgrenzung zur alten Blase (R36/R37, in R38 gelöscht):** damals zielten kleine PDC auf einzelne Raketen, Treffer wurden
  abstrakt ausgewürfelt. Schrot zielt auf nichts, verteilt echte Flak-Geschosse in der Blase; nichts aus nahabwehr.js zurückgeholt.
- **Geschosse (Lichtsetzer):** Sorten 4/5 (Hauptbatterie) + 7 (Zerleger-Granate) im eigenen Netz `flak-spur-schwer`, 0,7 m
  breit, mindestens 2 px, immer sichtbar, dünner Rauchschweif als Band (Ring 2048, 1 neues Shader-Programm beim Start).
  Gatling-Spuren und Zerleger-Teile unverändert. Draw-Calls Effekte 4 → 7.
- **Schrot-Waffe (Waffentechniker, `flak.js`):** typ 'schrot', Ladung 12 Kugeln (Sorte 9) alle 0,25 s, Kegel 15°, v0 600;
  jede Kugel zündet zwischen 25 m (`SCHROT_RADIUS.sicher`) und dem Radius ab Rumpf (Rumpfkugeln), nach Volumen verteilt.
  Sorte 9: Splitter 70 m · 0,4 s · 420 HP/s (Hebel `splitterDps`). Keine 150-m-Regel für Sorte 9. +0,02 ms/Schritt.
- **Schrot-KI (`turmziel.js`):** eigene Gruppe (nicht Räume/Killzone/Zielwahl/Zuweisung/Hand), stetige Bahn über das ganze
  Schussfeld (71 % Abdeckung je 3 s), verweilt bei Bedrohung im Sektor (±40°, ≤ 40 % der Zeit). Feuer nur bei Ziel im
  Rand (max(50 m, Annäherung · 1,5 s)), 1 s Nachlauf, unabhängig von der Priorität, aber Feuer halt gilt.
- **Türme (Schiffbauer):** „Schrotkasten“ (9 kurze Rohre 3×3, `TURM_SCHROT`). Bollwerk ids 21–24 (oben z 76 / −70, unten
  z 86 / −74 — Heck nicht −122, sonst Antrieb unverwundbar), Hochburg +4 (Bug z 272, Heck z −236). Abdeckung ≥ 1 Schrot 99 %.
- **Bedienung (PL):** 🚀-Feld „SCHROT · NAHVERTEIDIGUNG“ (AN/AUS, zeigt Türme + Radius); Cheat-Menü Reihe SCHROT = Regler
  50–400 m. Zentrale `waffen.schrot`/`schrotRadius` (Befehle `schrot { an }`, `schrotRadius { m }`). Standard je Schiff:
  250 m, Schiffe > 450 m (Hochburg) 350 m. Handbetrieb auf Schrot wird abgewiesen.
- **Messung:** Bollwerk, 2 × 16 Raketen: mit Schrot 22/32 abgefangen, Rumpf −810 · ohne 5/32, −2340. Nur Schrot aus einer
  Richtung 23–27 von 32. Jäger: kaum Wirkung (Nutzerfrage). Browser: Salve 16 aus 1,5 km → 16 abgeschossen, 0 Rumpf.
- **Tests:** neu `tests/schrot.mjs`, `tests/schrotki.mjs`; Anker-Kaskade (ohne Schrot = R40, ohne Schrot+Zerleger = R39).
  `npm test` ≈ 250 s (kürzen bei der nächsten Pflege).

## Runde 40 (2026-12-06, Team) — Zerleger-Flak, Labor-Typschalter, BSG-Sperrfeuer-Look (gepusht, Look abgenommen)
Protokoll `.claude/team/protokolle/2026-12-06-runde40.md` (Bildanalyse, E-R40-1 … 12, Testbericht, Retro). Nutzer-Antworten
vorab: Labor + am Schiff · eigener Gatling-Schalter · Labor-Schalter für Zwilling/Gatling/Hauptbatterie (+ Zerleger) ·
Teile fliegen sichtbar aus.
- **Zerleger (Waffentechniker, `flak.js`, `turm.js`):** Maschinenkanone, Einzelrohr, v0 950, Granate (Sorte 7, kein Schaden)
  zerlegt sich ~122 m vor dem Ziel (min. 200 m Flugstrecke) → 6 Teile (Sorte 8) im Kegel 12°/25°, Zündung nach 15/18/21
  Schritten → Fächer Ø ≈ 108 m. Balance E-R40-12: Teil 1,5 HP, Splitter 110 m · 0,6 s · 10 HP/s.
- **KI (`turmziel.js`):** eigener Abfangweg, 1 Zerleger je Ziel, Sperrfeuer-Gitter ≈ 2 · Fächerradius.
- **Am Schiff (Schiffbauer):** Bollwerk +4 Zerleger (ids 17–20, ±19/−4 oben, ±9/100 unten), Hochburg +4 (Indizes 38–41),
  Modell in `bauteile.js turm()`. Silberlanze/Ambos unverändert.
- **Gatling-Feuerart (PL):** 🚀-Feld „DUAL-GATLINGS · FEUERART“ WIE ALLE / ZIELFEUER / SPERRFEUER (`gatlingModus` in der
  Zentrale, Netz-Befehl geprüft). „WIE ALLE“ = alter Codepfad, Anker bitgleich.
- **Flak-Labor (PL):** `LABOR_LAFETTEN` = 6 Zwillinge + 2 Gatlings + Hauptbatterie + 2 Zerleger; Feld „Flak-Typen (an / aus)“,
  Tasten 5–8, Gatling-Feuerart Taste G; Wahl gemerkt (`schwarmfront.laborTypen`). Prüfstand vergrößert (74 × 60 m).
- **Look (Lichtsetzer, gilt für alle Flak-Detonationen):** Blumenkohl-Ballen Kern → Glut → Rand → braunem Rauch, Funken als
  3–12-m-Striche (eigener Vorrat 12288, 1 Draw-Call), Lichthof schwach, Rumpf warm über vorhandenes Licht (keine neuen
  Lichter). Neue Regler mit Namen im Reglerfeld; alte Profile T1–T3 behalten ihre Werte.
- **Tests:** neue `tests/zerleger.mjs`, `tests/flakgrafik.mjs`; Labor/Prüfstand/Bollwerk-ohne-Zerleger bitgleich, neue
  Gefecht-Anker mit WARUM. Messung Bollwerk Sperr + Gatling-Ziel: Rumpf −7,3 %/min (R39 −8,8), 10 Abschüsse/min.
- **Nicht geändert:** Leuchtspur-Länge (R39-Nutzerwahl) → Nutzerfrage oben.

## Runde 39b (2026-12-05, Schnellanpassung ohne Kickoff auf Nutzerwunsch) — Flak-Profil im Gefechtstest
- **⚙ REGLER → FLAK-PROFIL** (gefecht.js, gefecht.css): Liste aus `/api/flak-konfig` (konfig/flak/*.json, im Flak-Labor
  gespeichert) + „Standard (T1 eingebaut)“. Übernimmt `streu` → `flakBefehl.streu` (Turm-KI), `waffe` → `flakBefehl.waffe` +
  `flak.einstellen` (je Schritt nachgezogen, sonst setzt Neustart die Deckel zurück), `grafik` → `grafik.regler` (geklemmt),
  `spurImmer`. Reichweite und v0 bleiben (Zentrale bzw. Turm-Munition). Wahl gemerkt (`schwarmfront.flakProfil`).
  Browser: Liste T1/T2/T3, T3 gewählt → Streuung/Optik übernommen, nach Neuladen wieder T3 ✔. Committet + gepusht.

## Runde 39 (2026-12-05, Team) — Nutzerliste 4 Punkte (committet + gepusht)
Protokoll `.claude/team/protokolle/2026-12-05-runde39.md` (E-R39-1 … 5, Messungen, Retro). Nutzer-Antworten vorab:
Holotisch „beides“ (setzen nur auf dem Tisch + abschneiden) · Gatling halb so lang, beide Munitionen · Träger in Werkstatt,
Freiflug, Gefecht · mit Türmen + Hangars (ohne Jäger).
- **P1 Holotisch (PL, `lagetisch.js`):** Klick zwischen Rand und Gradring-Außenkante (1,16 · R) → Wegpunkt am Rand
  (`aufTisch`, `WP_RAND`), weiter außen nichts. Wegpunkte jenseits des Rands (Bereich verkleinert, Schiff weiter) werden nicht
  gezeichnet, ihr Schenkel endet am Rand. Bahn-Band, Ausrichtungspfeile, Fahrtstrich enden am Rand. Browser: ✔ bei 0,9 km.
- **P2 Kapitänspult (Setbauer, `bausteine.js`):** Sockel + Steg zum Tischkörper + Fußplatte; Durchblick 0/7044, Boden
  0 von 11 Augen, Ring-Verdeckung weiter 0, Draw-Calls gleich. **Nur rechnerisch geprüft**, nicht im echten Bild.
- **P3 Gatling-Spur (Waffentechniker, `flakgrafik.js`, `shader.js`):** Sorte 2/3/6 heller Teil 12,5 m (war 25), plus
  schwache Brücke (12 %) bis zum Kopf des vorigen Bildes gegen Perlenkette (60 FPS: 18 m, ab ~88 FPS keine).
  Zu lang → `GATLING_SPUR.bruecke` senken. Hauptbatterie/Panzer/Labor unverändert (Hash).
- **P4 TR-20 Hochburg (Schiffbauer, `beispiele.js`, `tests/traeger.mjs`):** 600 m Träger (Typ nach Referenz, eigener
  Entwurf): Hammer-Bugkopf mit Zinnen, zwei Flugdeck-Ausleger mit durchgehendem Tunnel + Warnrahmen, Heckblock 3 × 4 Düsen
  + 2 Gondeln. 38 Türme (4 HB, 14 Gatling, 20 PDC), alle feuern. Wählbar: Gefecht-Schiffswahl,
  `freiflug.html?form=beispiel:TR-20 Hochburg`, Werkstatt-Beispiele. Browser: Freiflug + Gefecht ✔ (Werkstatt nicht geöffnet).
- **Offen / Nutzer fragen:** Seitenansicht flach (47 m hoch)? Gatling-Spur jetzt richtig (Brücke sichtbar)? Konsole von allen
  Seiten ok? FPS mit Hochburg (332 Draw-Calls)? **Kann:** Kollisionskugeln (`kugeln.js`) decken die Mittellinie der
  Hochburg nur zu 77 % (Silberlanze ähnlich) — Fix ändert Silberlanze-Werte. Testhilfe `bruecke.test.setzeKamera` fehlt.
  `route.mjs` Zeitgrenze „Zickzack“ wackelt (3,02–3,12 ms).

## Runde 38b (2026-12-05, Nachtrag ohne Kickoff) — Sperrfeuer gegen Raketen (committet + gepusht)
- **Befund (Nutzerfrage „Raketen nehmen erst Schaden unter dem Mindestabstand“):** gemessen im Sperrfeuer 95 % des
  Raketen-Schadens erst unter 900 m (Killzone). Räume sind für Jäger (~130 m/s) gebaut; eine Rakete (450 m/s) ist in
  ~0,25 s durch eine 60-m-Splitterwolke. Zielfeuer traf schon ab 2,5 km (100 %).
- **Änderung:** `RAKETE_KZ` in turmziel.js — Raketen treten schon bei **1800 m** (aus 1900) in die Killzone, dort aber nur
  **1 Turm** je Rakete mit **120 m** Streuung; unter 900 m wie bisher 2–3 Türme eng. Alarm/Leuchtspur aller Türme nur für
  echte Nähe (< 900 m). Raketen-**hp 30 → 40** (sonst 98–100 % jeder Salve).
- **Messung** (stehend, 6 Richtungen, % abgeschossen Salve 8/16/24): Sperrfeuer vorher 92/82/62, mit 6 Jägern 67/50/38 →
  jetzt **88/76/57**, mit Jägern **71/70/59**. Zielfeuer 100/99/94 (mit Jägern 90/84/80). Es geht immer etwas durch.
  Der Gewinn kommt v. a. daher, dass die Türme bei 900 m schon auf der Rakete liegen; Treffer > 1 km bleiben im Sperrfeuer selten (~7 %).
- `tests/actionkamera.mjs`: Untergrenze „Anteil neue Arten“ 33 → 30 % (gemessen 31,8 %, weniger Abfang-Bilder). `npm test` grün.
- **Nutzer fragen:** Quote so richtig? Im Spiel sichtbar, dass die Türme früher auf Raketen schwenken?

## Runde 38 (2026-12-05, Schnellrunde ohne Kickoff) — Nutzerliste 5 Punkte
- **PDC + Blase entfernt:** `src/sim/waffen/nahabwehr.js`, `src/grafik/waffen/nahabwehrgrafik.js`, `tests/nahabwehr.mjs` gelöscht
  (git rm). `gefecht.nahabwehr = null`, Befehl `nahabwehr` unbekannt. Action-Kamera liest Nahabwehr nur optional (PDC-/Blasen-
  Einstellungen fallen weg). Knopf heißt jetzt **🚀 RAKETEN** (Priorität, Gatling-Munition, Testsalve J); HUD-Zeile „Raketen“.
- **Sperrfeuer ohne Gegner (Ursache):** die Sperrräume blieben nach dem letzten Gegner auf ihrer alten Soll-Lage, die Rohre
  bestrichen sie weiter — gemessen 8660 Schuss in 38 s ohne Gegner. Fix `turmziel.js` `raumFeuer`: Räume (Gatlings, Raumfeuer der
  Hauptbatterie, feste Wand) feuern nur, wenn ein aktives Ziel ≤ Reichweite + 400 m (`TURMKI.feuerRand`) ist. Jetzt 0 Schuss.
  Anker Lauf 1 in `tests/gefecht.mjs` neu (db7c554f8887175f), Zielfeuer/Halt bitgleich.
- **Flak gegen Raketen:** `raketen.ziele` (Zielansicht je Pool-Platz, `art: 'rakete'`, id ≥ 1 000 000, r 3, **hp 30**);
  `gefecht.zieleAlle` = Angreifer + Raketen → Turm-KI (MAXZ 160) und Flak; `raketen.flakTreffer()` direkt nach `flak.schritt`.
  Abschuss → Ring `raketen.explosionen` → Seite zeichnet `grafik.explosion(pos, 1,4)` + Puff (Jäger-Abschuss = 1,0).
  Messung (stehend, 7 Salven): hp 20 → 73 %, **30 → 60–65 %**, 40 → 30 %, 60 → 9 %. Genau von achtern (Triebwerke) toter Winkel.
- **Priorität:** Befehl `{ station: 'waffen', art: 'prioritaet', wert: 'auto'|'jaeger'|'rakete' }`, Zustand `waffen.prioritaet`.
  `PRIO` in turmziel.js: Zuschlag Zielwahl, Gewicht im Sperrraum, Killzone-Reihenfolge; Turm auf „falscher“ Art wechselt ohne
  Haltezeit. Gemessen (gleiche Richtung): RAKETE 46 % der Turm-Takte auf Raketen, JÄGER 0 %. Knöpfe **PRIO AUTO/JÄGER/RAKETE** oben
  links im Feuerleit-Radar (Waffen-Pult) und im 🚀-Feld.
- **Radar:** Raketen = roter gefüllter Pfeil zum Schiff (Feuerleitung blinkt mit Ring, Kennung R01…), auch Lageschirm + Piloten-Route.
  Holotisch (lagetisch.js) zeigt Raketen noch NICHT (eigener InstancedMesh-Vorrat je Angreifer-Platz).
- **Reichweite live:** Waffen-Pult-Schieber und ⚙-Regler senden schon beim Ziehen (neuer 100-m-Wert, ≤ alle 80 ms). Gestrichelter
  oranger Flak-Ring jetzt auch auf Feuerleit-Radar, Lageschirm und Piloten-Route (Holotisch hatte ihn).
- **A/D am Posten:** `SEIT_GANG` 0,9 → 2,2 m/s, Anlauf 14, Auslauf 16.
- Neuer Test `tests/raketen.mjs` (ersetzt nahabwehr.mjs in npm test).
- **Action-Kamera:** meldet Flak-Abschüsse jetzt aus `raketen.explosionen` als „abfang“ (sonst kein einziger Abschuss mehr im Feed).
  `tests/actionkamera.mjs` feuert wieder echte Salven ohne Nahabwehr, Art „blase“ aus der Pflichtliste gestrichen.
  Beobachtung im 180-s-Gefecht mit Jägern (Prio AUTO, Schiff fährt): nur 4 von 62 Raketen abgeschossen — die Flak ist mit Jägern
  beschäftigt. Bei Prio RAKETE deutlich mehr (siehe Priorität). `npm test` komplett grün (2026-12-05).
- **Nutzer fragen:** Abschussquote ~60 % passend? Explosion groß genug? A/D-Tempo jetzt gut? Raketen auch auf dem Holotisch?

## Runde 37 (2026-12-05, Team) — Wirkraum-Blase, Raketen, Gatling NORMAL, A/D (Nutzerliste 5 Punkte)
Protokoll: `.claude/team/protokolle/2026-12-05-runde37.md` (E-R37-1 … 5, Quoten, Retro). Zur Action-Kamera sagte der Nutzer „sehr cool, passt“.
- **P1 Blase:**
  - Gemessen wird der Abstand zur nächsten Rumpfkugel (`nahabwehr.abstandBlase`). Regler 20–250 m, Standard 40.
  - Kein Schild mehr: Hülle und Ringwellen sind weg. Der Knopf UMRISS zeigt nur einen Debug-Umriss.
  - Die PDC feuern mit Vorlauf (fällige Treffer im Ring). Puffs und Explosionen entstehen am Trefferort IN der Blase.
  - Quote bei Salve 4: R 20 56 %, R 40 74 %, R 80 81 %, R 120 79 %. Größere Salven fallen ab (bis 35 %), nie 100 %.
  - `durch` heißt jetzt: Rumpf trotz Blase erreicht.
- **P2 Raketen:**
  - Körper 9 m, Glut mit Mindestgröße (weiß mit grünem Saum, in 5 km 6 px).
  - Rauchfahne aus stehenden Puffs (eigener Vorrat 2048, 10 m Abstand, r0 6) statt Laserstrich.
- **P3 Gatling:**
  - Knopf im Abwehr-Feld: FLAK (Zünder) ↔ NORMAL (Aufschlag). Befehl `{ station: 'waffen', art: 'gatlingMunition', munition }`, Feld `waffen.gatling`.
  - Bei NORMAL läuft automatisch Zielfeuer; das gilt für alle Türme, auch die Hauptbatterie.
  - NORMAL: v0 1100 m/s, Schaden 0,25 × (1 − Panzerung), 0,5 s Wechsel, Hash-Raster (+0,04 ms).
- **P5 A/D:**
  - An allen Posten außer dem Kapitänsposten geht man mit A/D seitlich vor dem Pult, um 0,6 der halben Pultbreite, höchstens 1,0 m.
  - Am Navigator nur, wenn Route oder Kurs aktiv ist; bei „Ruder von Hand“ bleibt A/D Gieren.
  - Tafeln werden erst wieder SCHARF, wenn man steht.
- **Action-Kamera (Flugsystem):** Das Turm-Bild ist auch erlaubt, wenn der Turm einem Ziel nur folgt („· FOLGT“). Die PDC-Kamera sitzt über dem Rumpf. Kamera im Rumpf: 0.
- **Offen / Nutzer fragen:**
  - **Gatlings verstummen nach ~60 s Gefecht**, obwohl Ziele in 300–700 m sind und das Rohr ausgerichtet ist (`turmziel.js`, `feuer = false`; vermutlich `feuerFrei` oder `ueb[i]`). Besteht schon seit R36.
  - Bei R 40 kommen ~40 % einer Salve 8 durch. Ist das gewollt?
  - NORMAL hat im Messlauf mehr Abschüsse als FLAK (7 gegen 4 in 30 s). Ist das zu stark?
  - NORMAL ist von außen kaum von FLAK zu unterscheiden.
  - Jäger kommen nicht in eine kleine Blase (sie drehen bei ~380 m ab).
  - Die R36-Kann-Punkte bleiben offen.

## Runde 36 (2026-12-03 bis 12-05, Team) — Gradring, Action-Kamera, Abwehrblase (Nutzerliste 3 Punkte)
Protokoll `.claude/team/protokolle/2026-12-03-runde36.md` (E-R36-1 … 6, Messungen, Retro). Nutzer-Antworten: Jäger + einfache
Testraketen · Knöpfe Blase an/aus, sichtbar, Testsalve, Effekte · Radius ~100–150 m mit Regler.
- **P1 Gradzahlen:** Ring zurück auf Holo-Höhe (R35 lag er IM Tischrand-Drehkörper → unsichtbar), Zahlen 000/090/180/270 nicht mehr
  angeschnitten. Kapitänspult 0,33 m nach außen (ganz außerhalb des Rings), Kapitänsring 2,65, Augpunkte fest
  (`kapitaenRing.vorbeugen`). Gemessen: Ring verdeckt Pult/Schirm/Schalter 0/0/0 (alt 159/108/156), Zahlen 0/24 verdeckt.
- **P2 Action-Kamera:** neue Arten **anzoom** (Totale → Tele 45° → ~8°, Unschärfe 0,66 → 0, langsam oder ruckartig), **turm**
  (Flak-/Batterie-Turm und NB-PDC, Rohr im Bild, Variante OPTIK), **blase** (Totale mit Blasen-Hülle), **abfang** (Hüllenkamera auf
  den Eintrittspunkt), **verfolger** (hinter der Rakete). Echt gemessen: neue Arten 38 %, Turm 11 %, anzoom 18 %, Sonne 0.
  Unschärfe: Feed in 3 Stufen, Außenansicht per CSS-Blur (nur Kino, ≤ 5 px). Kino-Regie steht jetzt in der Pause.
- **P3 Abwehrblase** (`src/sim/waffen/nahabwehr.js`, `raketen.js`): Kapsel um die Rumpfkugeln, Radius = Abstand vom Rumpf
  (80–250 m, Standard 120). 12 kleine NB-PDC am Bollwerk (6 an der Silberlanze), eigene Lafetten neben den 10 Gatling-Türmen.
  Testraketen (Salve 1–24, 450 m/s, 75 HP je Treffer). Sim-Grundwert AUS, die Seite schaltet nach gemerktem Zustand (Standard AN).
  Abfangquote (R 120): Salve 4 → 80 %, 8 → 64 %, 16 → 52 %, 24 → 46 %; nie 100 %. Heck schwach (25 %), Breitseite 94 %.
  **Knopf 🛡 ABWEHR** (außen unten, Brücke rechte Spalte): Blase an/aus, Hülle sichtbar, Effekte an/aus, Radius-Regler,
  Testsalve (Größe 4/8/16/24, Richtung zufällig/Bug/Breitseite/Heck/unten) — Taste **J** feuert die Salve. Anzeige „Abwehrblase“.
- **Offen / Nutzer fragen:**
  - Jäger fliegen nur bis ~380 m an die Schiffsmitte → die Blase trifft sie erst bei Radius ~250 m. Sollen Jäger näher kommen (KI)?
  - Heck mit 25 % Abfang gewollt oder 2 Heck-NB-PDC dazu?
  - Kann-Punkte: OPTIK-Turm bei Sperrfeuer ohne Ziel zeigt nur Glut; UNTEN-Türme: Rohr am oberen Bildrand; NB-PDC laden in Ruhe
    nicht nach; V-Draufsicht: untere Zahlen unter Hilfetext/Lagetisch-Feld; NB-PDC-Sitz am Rumpf aus der Nähe ungeprüft.
  - Gehbogen des Kapitäns läuft 7–16 cm durch die Stände Waffen/Technik (nur Optik, kein Hindernis).

## Runde 35 (2026-12-03, Team) — Brücke + Action-Kamera (Nutzerliste 6 Punkte)
Protokoll `.claude/team/protokolle/2026-12-03-runde35.md` (Recherche BSG-Kamera, Entscheidungen E-R35-1 … 5, Spieltest, Retro).
- **P1 Schalter verdeckt:** Ursache war der additive Gradring des Holotischs (y 1,12) über dem Kapitänspult → Ring liegt jetzt auf
  dem Tischglas (`tisch.platte` + 3 mm, lagetisch.js). Rote Schutzklappe am AUSSEN-Schalter flach geklappt.
- **P2 Tafeln schwanken nach Alt:** `tafeln.aktualisiere(…, ruhig)` — SCHARF (affin + Zoom) nur bei ruhigem Kopf (Posten, kein Alt,
  |Versatz| < 0,006 rad), sonst matrix3d; Zoom-Hysterese mit eigenem Feld. Scherung 0,11 → ≤ 0,0035, genau 2 Wechsel.
- **P3 Waffen-Pult:** 2,75 m breit, Geschützkamera 0,80 × 0,45 im Schirmfeld (Kamera | Tafel | Lage), Schwenkarm entfällt.
- **P4 Action-Kamera** (`src/grafik/actionkamera.js`, Flugsystem): Regie mit Ereignissen (Treffer, Abschuss, Salve), 6 Einstellungen
  (Tele, Totale, Rumpf, Vorbeiflug, Schulter, Crash-Zoom) + Reißschwenk, Schnitt ~2,5–3 s, Handwackeln, Fokus-Suchen (weiches Bild im
  Feed), meidet die Sonne. Läuft auf dem großen rechten Schirm (O) und als Außenansicht **kino** (C). Regler **KINO-WACKELN** 0–200 %
  im ⚙-Feld. `spiel.kino` (Testwert `einstellung.art/.schnitte`).
- **P5 FPS-Zähler:** unten rechts (außen über „Esc Menü“, Brücke Ecke), FPS + mittlere/schlechteste ms, gelb < 55, rot < 45, **F7**.
- **P6 Navigator:** Tafel 0,45 × 0,56 rechts (800 px/m → 360 × 448 px), links Fach mit senkrechtem Schubhebel (oben = mehr),
  Leuchtstreifen, Rastschilder SCHUB/VOLLE/HALBE/LANGSAM/HALT/ZURÜCK lesbar.
- **Spieltest:** alle 6 Punkte OK, kein Muss. **Kann (offen):** Debug-Leiste oben rechts liegt in der Q-Ansicht halb über dem
  AUSSEN-Hebel; Schubgriff in HALT verdeckt „ZURÜCK“ teilweise.
- **Offen/ungeprüft:** Gradring-Parallaxe bis ~9° (Schätzung); Action-Kamera schneidet auch in der Pause weiter; Feed-Takt 15 Hz
  (24 Hz im verdeckten Pane nicht messbar); Sonnen-Abstand 2° (bei Blendung `KINO.sonne.halten` 4–6°); Crash-Zoom-Häufung ~alle 20 s.
- **Nutzer fragen:** Action-Kamera — Schnitte zu schnell/langsam, Wackeln zu stark (Regler)? Crash-Zooms zu oft? Schubhebel-Lage gut?
  Waffen-Pult mit Kamera so richtig? Tafeln nach Alt jetzt ruhig? Kann-Punkte beheben? Push gewünscht?

## Runde 34 (2026-12-02, Team) — Brücke (Nutzerliste 8 Punkte, aufgeteilt: R34 Brücke, R35 Gefecht)
Protokoll `.claude/team/protokolle/2026-12-02-runde34.md` (Recherche BSG-Kamera/Deadlock/Flak, Entscheidungen E-R34-1 … 6).
Nutzer-Entscheidungen: A aufteilen · B Maus auf dem Schirm richtet, Taste halten = Feuer · C Schubhebel mit Rasten · D Action-Kamera
auf dem rechten Schirm UND als Außenansicht (R35) · E Gegner können eigene Raketen abschießen (R35).
- **Schutzfilter:** Recherche (1. Versuch), Prüfer-Frühwarnung und der KI-Bau wurden von Anthropics Filter abgebrochen
  (`[general_harms]`). Nutzer: „ohne KI-Teil weiter“. **Offen:** `turmziel.js` liest die Reichweite NICHT (Sperrräume ≤ 2000 m,
  KI-Zünder ≤ 4 s) → über 2,5 km wirkt der Regler nur auf Hand-Feuer; bei 1000 m zünden Granaten bis ~1,4 km. Im Worktree
  `../Schwarmfront-wt/ki` liegt eine halbfertige, nicht committete Änderung (nicht übernommen) — Nutzer 2026-12-03: „vorerst behalten“ (nicht löschen, nicht übernehmen).
- **Pulte (Setbauer 38c4e15):** Aufsatz in der Schirmebene (Navigator `oben.route`/`voraus` 0,90 × 0,30, Waffen `oben.status`,
  Technik `oben.reaktor` je 0,54 × 0,18), Geschützkamera-Monitor 0,64 × 0,36 am Schwenkarm links außen am Waffen-Pult,
  Tastenblöcke/Schieber/Kippschalter statt Hebel/Pilz, Griffe als EIN InstancedMesh (`raum.griffe`), `raum.aussenSchirm` (3,0 m, 16:9)
  rechts. Übersicht jetzt 0/231 verdeckt (vorher 16 durch die R33e-Monitore). Draw-Calls A 40 / B 44, Kleinteile 44 / 54.
  Schnittstelle `posten.<id>.bedien.<name> = { setze, wert, art, min, max, rasten, mitte, achse, weg, treffer }`.
- **Bedienen (PL, bruecke.js):** Griffe folgen dem Sim-Zustand; Ziehen per Maus, Schubhebel rastet in FAHRTSTUFEN und sendet
  `navigator.fahrt`; Waffen-Schieber (Meter) → `waffen.reichweite`; Technik-Schieber → `technik.energie` (Rest anteilig); Kippschalter
  bzw. **O** am Kapitänsposten = Außen-Feed. **G am Waffen-Pult:** Pult → Tafel nah → Geschützkamera nah.
- **Handsteuerung (Waffentechniker b4af423):** `waffen.hand { turm | null }`, `waffen.richten { rx, ry, rz, feuer, zuender }` (Welt),
  `src/sim/waffen/hand.js`, Totmann 60 Schritte, `tests/hand.mjs`. **Geschützkamera** (`src/bruecke/geschuetzkamera.js`): Turm am
  Feuerleit-Schirm wählen → Klick auf die Kamera oder H; Maus richtet, Taste/Leertaste = Feuer, Rad = Zünder (AUTO am Ziel),
  Umschalt+Rad/Y = Tele, ←/→ Turm, Rechtsklick = Automatik. HUD: Visier, Soll-Marke, Ziel + Vorhaltepunkt, Winkel, Zünder, Zustand.
- **Reichweite:** `FLAK_REICHWEITE` 1000 / 2500 / 6000 m (`flak.js`, `reichweiteWert`), Panzergranate ausgenommen, Großgranate
  skaliert, Zündergrenze max(4 s, rw/v0·1,05). Regler im ⚙-Feld, Schieber am Waffen-Pult, gestrichelter Ring am Holotisch.
  Recherche: Serie „Flakwand unter ~6 km“, Deadlock Flak ≈ 1–2 km (Schätzung), über ~4 km nur Flächensperre.
- **PL sonst:** Übersicht folgt Lagetisch (`lageschirm.kursOben`, Bereich), Glitches × 0,85 (`MENGE`, glitch.js), Außen-Feed
  (`src/bruecke/aussenfeed.js`, Begleitkamera mit langem Objektiv, `setzeRegie()` für die R35-Action-Kamera), Aufsatz-Inhalte
  Waffen-Status + Reaktor (schirme.js), Piloten-Monitore im 3:1-Format.
- **Runde 35 (geplant, Protokoll „Ausblick“):** Gegner-Modelle (heute Labor-Drohnen ×2), Raketenboot, Zange/Ausweichen/Rückzug,
  Raketen beider Seiten (abfangbar, Flak-Vorrang, 2 eigene Rohre), Action-Kamera nach Recherche (Crash-Zoom 0,15–0,3 s, Nachführen
  mit Verspätung, Handwackeln 0,3–1,5 Hz, Schnitt 2–5 s, ≥ 4–6 s Pause, Wackel-Regler). Hinweis KI: `MAXZ` = 64 knapp, Raketen nicht
  in Raumgruppen, Killzone in Zeit statt Metern.
- **Nutzer fragen:** Geschützkamera-Bedienung verständlich? Bild aus dem Turm zu dunkel? Waffen-Pult-Gesamtbild (Tafel klein, G hilft)?
  Schubhebel-Gefühl? Außen-Feed-Blickwinkel? Glitch-Menge jetzt richtig?

## Runde 33 (2026-11-30, Schnellrunde ohne Kickoff auf Nutzerwunsch) — Kapitäns-Navigation
Nutzer: „Die Navigation über den Kapitänsposten geht nicht ganz — zu Beginn hat es recht gut funktioniert, schau, wann die
Fehler begonnen haben.“ **Gepusht (2026-12-02).**
- **Wann es anfing:** R24–R26 normaler Browser-Zeiger am Tisch → lief (R25 Nutzer: „guter Schritt“). **R27 (e042b76)** Fadenkreuz
  per Zeigerfang: seitdem wird jeder Klick/jedes Ziehen am Tisch nachgestellt. Erste Beschwerde direkt danach (R28: „R geht nicht,
  nicht beschleunigen“), dann R29, R31, R32 — jede Runde ein anderes Fang-Symptom geflickt; echter Fang ist im Agenten-Browser
  gesperrt (pointerlockerror), alle Prüfungen liefen mit vorgetäuschtem Fang. R32-Restpunkt „erst nach Außenansicht“ = genau der
  Weg ohne Fang (Außenansicht löst den Fang).
- **Sim ausgeschlossen:** Routenflug im echten Gefecht (4 Szenarien) bei R26/R27/R27-Neigung/heute gleich (Ankunft 38/51/58 s).
- **Fix:** Am Kapitänsposten (alle Ansichten) **kein Zeigerfang** — Browser-Zeiger unsichtbar (`body.zeiger-frei`), Fadenkreuz folgt
  ihm (`zeiger.js` FREI, `frei: tischFrei` aus bruecke.js); Klicks/Ziehen gehen nativ an Tisch, Schilder, Tafeln (wie R24–R26).
  Beim Einsteigen am Tisch wird der Fang gelöst; Alt am Tisch fängt nur fürs Umsehen (lehnt der Browser ab: Umsehen bis Fensterrand);
  F (aufstehen) und Klick-Sprung zu einer anderen Station fangen wieder. R28-Kniff „Fadenkreuz auf Tischmitte“ entfernt.
- **Mit echter Maus geprüft (Pane, ohne Fang):** Kurs zeichnen beim ersten Versuch (3 WP), R + Klick, Strg+Klick (WP 2), Rechtsklick
  löscht, Entf, W/S, K, Klick auf Kontakt = Priorität, Sprung zum Navigator und zurück, Q-Pult-Knopf VOLLE, keine FEHLER-Meldung.
- **Nutzer fragen:** Geht die Route jetzt gleich beim ersten Mal? Alt am Tisch: 360° oder stoppt es am Fensterrand?
- Kann (offen): zwei Tisch-Klicks im selben Sim-Schritt lesen die alte Route (Befehle wirken erst im nächsten Schritt) — für
  Menschen praktisch unerreichbar, nur im Automatik-Test gesehen.

## Runde 33e (2026-12-02, Schnellfix ohne Kickoff) — **Gepusht (2026-12-02).**
1. **Technik-Tafel wieder unscharf:** SCHARF (tafeln.js) fiel bei Kopfschwanken/Neigung/Ruck/Zoom auf matrix3d zurück (feste 3-px-
   Toleranz). Jetzt Toleranz 6 % der Tafelbreite (mind. 3 px). Geprüft: Neigung ±8° + Schwanken 200 % → 8/8 Proben scharf.
   (Nutzer schrieb „linker Bildschirm“, im Bild war es die rechte Crew-&-Mechanik-Tafel.)
2. **Bahn-Vorhersage blau** (war grün): fliegbar blau, gedrosselt hellblau, nicht erreicht violett (`ART_FARBE`, lagetisch.js).
3. **Piloten-Monitore** auf der Navigator-Haube (bausteine.js `nav.oben` → `posten.navigator.oben = { route, voraus }`):
   links **ROUTE** (`src/bruecke/pilotroute.js`: KURS OBEN, Schiff unten, Maßstab folgt der Route, Route blau, Kontakte, Brocken
   grau/rot im Kollisionsschlauch, Kopfzeile WP/Rest/Zeit, Warnung „KOLLISIONSKURS“), rechts **BUGKAMERA**
   (`src/bruecke/bugkamera.js`: Außenszene von der Bugspitze, 768×342 Halbfloat, 15 Hz, ohne Nachbearbeitung; HUD-Schicht mit
   Fadenkreuz, Fahrtrichtungs-Marke, „⚠ KOLLISION … m · s“ / „KURS FREI“). Navigator-Bildausschnitt um die Monitore erweitert
   (tafeln.js rahmen). Beide Monitore nehmen an den Glitches teil. Kollisionsschlauch 90 m halbe Breite, 40 s voraus.
- Nutzer fragen: Bugkamera-Blickwinkel/Höhe ok? FPS mit der Kamera ok (zusätzlicher Render-Durchgang 15 Hz)? Navigator-Tafel jetzt
  kleiner im Bild — noch lesbar (sonst G = nah)?

## Runde 33d (2026-12-02, ohne Kickoff) — Farben, Reaktor-Glitches, weicher Zoom. **Gepusht (2026-12-02).**
1. **Farben überall gleich:** Route/Wegpunkte/Schenkel/Geist/gezeichneter Kurs/Navigationsrand **blau** (Lagetisch `ROUTE_FARBE`,
   Lage-Schirme `FARBE.kurs`, Navigator-Schirm `BLAU`, WP-Schilder), **priorisiertes Ziel rot** (Holo-Raute je Exemplar rot + größer,
   Schild rot/fett, Lage-Schirme rot, Feuerleit-Schirm rot + „PRIO“-Ring, CIC-Kontaktzeile rot). **Panzerboot jetzt bernstein/gold**
   (war rot → Verwechslung mit Priorität; bleibt am Quadrat erkennbar).
2. **Glitches stärker** (glitch.js: Ruhe 4–11 s, Dauer 0,12–0,55 s, mehr Streifen/Blöcke, Signalverlust bei heftigen) und
   **Reaktor < 40 %** (Bereich `mitte`): Druck ×3…×7, mehrere Ziele je Ereignis. ambiente.js: eigener Flacker-Takt unter 40 %
   (+ Störung, Stromausfall öfter). Gemessen (Gelb, 2 min): Glitch-Starts 14 / 57 / 142 je min, Flackern 1,5 / 16,5 / 26,5 je min
   bei Reaktor 100 / 35 / 10 %. Stellschrauben: `RUHE`, `DAUER`, `REAKTOR_KRIT` (glitch.js), `KRIT_TAKT` (ambiente.js).
3. **Weicher Zoom:** Rad setzt `fovZiel` (stufenlos nach deltaY, Touchpad-tauglich), Bildwinkel gleitet (≈ 90 % in 0,25 s).

## Runde 33c (2026-12-01, ohne Kickoff) — Nutzer: „Rauschen sieht mega gut aus“, Gehen am Tisch „gefällt mir schon sehr“. **Gepusht (2026-12-02).**
1. **Regler-Feld** (`⚙ REGLER`, gefecht.js): BILDRAUSCHEN 0–200 % (`rauschen.setzeStaerke`, > 100 % = dichteres Korn) und
   KOPFSCHWANKEN 0–200 % (`bruecke.setzeSchwanken`), gemerkt (`schwarmfront.rauschenStaerke`, `schwarmfront.schwanken`).
2. **Pause-Schild klein unten links** (außen neben dem Stationsfeld, in der Brücke über der Hinweiszeile, je 0,3 s nachgeführt).
3. **Umschalt + A/D** am Tisch = schnell (3,4 statt 1,5 m/s, `KAP_GANG.schnell`).
4. **Glitches** (`src/bruecke/glitch.js`, Knopf `⚡ GLITCH`, gemerkt `schwarmfront.glitch`, Standard an): Schirm-Leinwände
   (Streifenversatz, Farbband, Pixelblöcke — auch großer Schirm und Projektion), Pult-Tafeln (CSS `.glitch`/`.glitch-stark` über
   `translate`/filter/clip-path), Holo (zuckt, staucht, blinkt; Schilder springen). Ruhe alle 8–20 s ein Ziel (Alarm Rot/Schaden
   öfter), Treffer je Stärke 0–3 Ziele, Sperre je Ziel → nie alle zugleich. Debug: `spiel.bruecke.glitch.stoere(n, staerke)`.
5. **Kopfschwanken:** Gehen = Rollen/Nicken im Schritt + bisheriges Wippen; am Posten langsames „Atmen“ (≈ 0,2–0,4°), alles × Regler.
- Geprüft (verdecktes Pane, `spiel.bilder`): Umschalt 2,5 m/s gegen 1,2 m/s, Schwanken 0 % = exakt still, Glitch auf 3 Tafeln + Holo
  und zurückgesetzt, Regler wirken + werden gemerkt. **Nicht mit laufendem Bild geprüft:** Pause-Schild in der Brücke, Aussehen der
  Glitches in Bewegung → Nutzer urteilt (Häufigkeit/Heftigkeit: `RUHE`, `DAUER` in glitch.js).

## Runde 33b (2026-12-01, ohne Kickoff) — Nutzerliste nach Test von R33 (6 Punkte). **Gepusht (2026-12-02).**
Nutzer: Route setzen „funktioniert jetzt gut“. Rest:
1. **Technik-Tafel unlesbar** („Schrift nicht immer erkennbar“; im Bild die Crew-&-Mechanik-Tafel als Striche): Chrome rastert die
   perspektivische matrix3d-Ebene in der Auflösung vom Herangehen und bleibt dabei, solange die Kamera wackelt. Fix `tafeln.js`
   SCHARF: die EIGENE Tafel liegt am Posten als Rechteck im Bild (gemessen 0,0 px Abweichung) → CSS-zoom = Bildmaßstab (Stufen 0,02),
   Transform nur eben (`matrix`), sonst wie bisher matrix3d. Gemessen: mit zoom z müssen Linear- UND Verschiebungsteil / z.
   Klick-Treffer geprüft (7/7 Knöpfe). **Nicht nachstellbar im Agenten-Browser (zu kleines Bild) → Nutzer prüfen lassen.**
   Falls er den LINKEN Schirm (Schadenskontrolle, Leinwand-Textur 880×480) meinte: nachfragen.
2. **Route:** (a) Schenkel Schiff → WP → WP als feste Linie (`lagetisch.js` schenkel, am Tischrand gekürzt) — die Bahn-Vorhersage
   reicht nur 120 s. (b) Eine Höhe je Route (`routenHoehe`). (c) **Höhenfehler seit R24** (nicht R27): beim Wenden zu einem Punkt
   HINTER dem Schiff nickte die Führung mit (Nickfehler im Schiffsrahmen → Mitkopplung, Nase −48°, −158 m). `route.js lenke()`:
   Nickfehler jetzt gegen die Welt-Waagerechte. Messung eng: −158 m → 0 m (Nick ≤ 1,8°); `tests/route.mjs` alles ok.
3. **Kein Fadenkreuz ohne R:** mein R33-Fehler — FREI-Kreuz wurde immer in die Bildmitte gezeichnet (`sicht === 'posten'` statt
   `'posten frei'`); mit R sah man die Maus nur am Geist. Behoben; zusätzlich am Tisch nie Fang (auch nicht bei Alt; hängender Fang
   wird je Bild gelöst), Umsehen am Bildrand dreht weiter (360°). Geprüft: Kreuz folgt der Maus, Klick auf Kontakt = Priorität ohne R.
4. **Um den Tisch gehen:** Anlauf/Auslauf, 1,5 m/s auf dem Bogen, Schrittwippen + Schritte, Blick eilt 7° voraus (`KAP_GANG`).
5. **Pause:** Knopf + Taste **P** (`gefecht.js`, Sim steht, Bild/Brücke laufen), Schild „PAUSE“.
6. **Retro-Bildrauschen:** `src/gefecht/rauschen.js` (Korn-Kachel, Zeilen, Vignette, seltenes Störband), Knopf + **F9**,
   gemerkt in `localStorage['schwarmfront.rauschen']`, **Standard an**.
- Nutzer fragen: Tafel jetzt immer scharf? Gehen am Tisch angenehm (Tempo, Wippen)? Rauschen zu stark/schwach, Standard an ok?
- Beobachtung: bei KURS OBEN drehen sich die Kontakte mit, wenn das Schiff kurvt — Anklicken bewegter Ziele ist schwer (ggf. NORD OBEN).

## HIER STEHEN GEBLIEBEN (2026-11-29, nach Runde 32)
- **Runden 30–32 gepusht (2026-11-30).** Nutzer testet mit Checkliste (Chat) und schickt eine nummerierte Liste.
- Nicht im Repo (Nutzer-Entwürfe, bewusst nicht mitgepusht): `konfig/formen/*.json`, `konfig/schiffe/*.json`.
- **Nutzer fragen (R32):** Feuerleit-Schirm verständlich? Turmnummern ab 00 ok? Farben kräftig genug? Kurs zeichnen jetzt ohne
  Umweg über die Außenansicht? (Sirene bei „60 %“ und kein roter Rand: Nutzer zufrieden, R31.)
- **Nutzer fragen (R31):** Kurs zeichnen am Tisch ok? Kam bei R wieder ein Fehler — Text der FEHLER-Meldung bzw.
  `sessionStorage['schwarmfront.letzterFehler']`? Sirenen groß genug / Finger sichtbar? Pendeln zu stark/zu schwach? Funken jetzt selten genug?
- **Nutzer fragen (R30):** (1) Ton jetzt „echt“ genug? (`spiel.ton.hoerprobe()`: Alarm Gelb/Rot, dann Treffer leicht/mittel/schwer) — sonst
  CC0-Aufnahmen als Schicht unter der Synthese (Freigabe + ENTSCHEIDUNGEN nötig).
- **Projektion: Nutzer-Entscheidung 2026-11-29 „So lassen“** — große Fassung bleibt, auch wenn sie aus der Kapitäns-Standardansicht
  links angeschnitten ist (Hinsehen per Alt / A-D). Kleine Fassung (Branch `runde30/setbauer`, df77e19) verworfen; nicht ungefragt ändern.
- **Turm-Zuweisung gebaut (R31, Nutzerwunsch)** — die alte Sperre gilt nicht mehr.
- Weiter offen: Funken/Rauch fallen in B durch die Galerie (braucht
  Bodenhöhe je x,z in effekte.js — Setbauer bietet `raum.bodenHoehe(x, z)` an); G-Nah-Ansicht ohne Navigator-Knöpfe; Holo-Tisch im
  Stromausfall; Pult-Summer noch leicht tonal (Toningenieur ersetzt sie bei Bedarf durch Klicks).

## Runde 32 (2026-11-29, Team)
Nutzerliste nach Test R31; Protokoll `.claude/team/protokolle/2026-11-29-runde32.md`. **Gepusht.**
1. **Kurs zeichnen** blieb auf einer Stelle: unter Zeigerfang kamen echte pointermove mit eingefrorenem clientX/Y an die Leinwand →
   `zeiger.js` schluckt sie, solange der Fang aktiv ist (8f40947).
2. **Feuerleit-Schirm** (`src/bruecke/feuerleitung.js`, Schiffbauer) auf dem Lage-Schirm am Waffen-Pult: Türme auf der Draufsicht
   wählen (Klick, Strg = dazu, Gruppenknöpfe), Ziel im Radar (Kurs oben) anklicken = zuweisen, Rechtsklick = Automatik, Farben je Ziel.
   Auswahl gemeinsam mit der Tafel (`cic.turmWahl`, `cic.weiseZu`).

## Runde 31 (2026-11-29, Team)
Nutzerliste nach Test R30 (8 Punkte); Protokoll `.claude/team/protokolle/2026-11-29-runde31.md`. **Gepusht.**
1. **Cheat-Menü** (`src/gefecht/konsole.js`, ^ oder Knopf): Typ · Anzahl · Richtung (relativ zum Bug, Rundum) · Abstand → ERSCHEINEN
   LASSEN, Schnell-Knöpfe, Wellen/Leeren/Neu; Befehlszeile unter „Erweitert“; gibt in der Brücke den Zeigerfang frei.
2. **Kurs zeichnen** am Lagetisch (`lagetisch.js`): Maustaste auf leerem Tisch halten + ziehen → bis 8 Wegpunkte; R bleibt;
   Knopf ROUTE PLANEN (R) in der Tafel. R-Fehler des Nutzers nicht nachstellbar.
3. Funken selten (Sperre 8 s, mittel 15 %, schwer 35 %, `ambiente.js`), kein roter Bildrand in der Brücke.
4. **Alt** = 360° umsehen, Fadenkreuz springt in die Mitte. 5. **F** = Interaktion (nicht mehr E); Navigator sinkt auch mit Y.
6. **Variante B Standard**; **rote Drehsirenen** (Setbauer) ab Rumpf < 50 % oder ausgefallenem Bereich (bruecke.js `SIRENE_AB`).
7. **Pendelleuchten** (Setbauer): schwingen bei Treffern (`ambiente.treffer → raum.schwinge`) und mit der Neigung (`raum.setzeNeigung`).
8. **Turm-Zuweisung**: `waffen.zuweisung { tuerme, zielId }` → `zentrale W.zuweisung` → `turmziel.js zugewiesenSchritt`; Waffen-Tafel:
   Kacheln/OBEN/UNTEN/HAUPTBATT. wählen, Kontakt anklicken (Liste, Tafel-Radar, Lage-Schirm am Pult) = zuweisen, AUTOMATIK.
- Debug: `spiel.konsole.spawne({ typ, anzahl, abstand, richtung })`, `spiel.cic.waehleKontakt(id)`, `spiel.raum.sirene(true)`,
  `spiel.raum.schwinge(1)`, `spiel.zentrale.zustand.waffen.zuweisung`.

## Runde 30 (2026-11-29, Team)
Nutzerliste (6 Punkte); Protokoll `.claude/team/protokolle/2026-11-29-runde30.md`. **Gepusht.**
1. **F8 / ^ / M in der Brücke** gingen nicht: `bruecke.js taste()` (Einfang-Phase, vor gefecht.js/konsole.js angemeldet) schluckte
   sie per stopImmediatePropagation → `DURCHLASSEN` + alles im `#konsole` durch. Darum wirkte auch die **Konsole (spawn)** „nicht
   umgesetzt“: Knopf war in der Brücke ausgeblendet, jetzt oben rechts.
2. **Ton-Knopf** `#ton-knopf` (unten rechts / in der Brücke oben rechts), gemerkt in `localStorage['schwarmfront.tonAus']`, M wie bisher.
3. **Ton echt statt Glockenspiel** (Toningenieur): Horn-Alarm, Metall-Einschläge in 5 Schichten, Bedienklänge geräuschhaft, Hall ohne
   hohe Sinus-Moden, Ausgangs-Decke; Prüfstand `src/ton/pruefstand.js` (`node tests/ton.mjs --wav <ordner>` rechnet WAVs).
4. **Schadens-Projektion** (Setbauer): `raum.projektion` (A 3,30 × 1,80 m, B 3,60 × 1,96 m, Bug-Backbord-Ecke, Projektor + Kegel),
   gleiche Textur wie die Technik-Schadenstafel (schirme.js). Aus der Kapitäns-Standardansicht links angeschnitten — Nutzer: „So lassen“.
- Debug: `spiel.raum.projektion`, `spiel.ton.messe().spitzeDb` (Browser −4,1 dBFS bei Alarm Rot + 4 Treffern).

## Stand davor (2026-11-28, nach Runde 29)
- **Bis Runde 29 gepusht** (2026-11-28). Nutzer testet selbst und schickt eine nummerierte Liste.
- **NUTZER-RÜCKMELDUNG TON (wichtig, nächste Ton-Runde):** „Der Sound hört sich wie ein Glockenspiel an — ich brauche echten
  Sound, vor allem für den Alarm und die Einschläge auf der Panzerung.“ → Toningenieur: Alarm als echter Gefechtsalarm (Klaxon/
  Hupe: rauer, obertonreicher Ton, Rechteck/Sägezahn + Verzerrung + Raumhall, statt Glocken-/Sinus-Terz), Einschläge als schwere
  Metall-Treffer (tiefer Druckstoß + breitbandiges Rauschen/Krachen + metallische Resonanz/Nachhall der Panzerplatten, Trümmer-
  Rieseln), allgemein weniger „tonal/musikalisch“, mehr Geräusch. Prüfen, ob synthetisch reicht — sonst den Nutzer um Freigabe
  für lizenzfreie Tondateien (CC0) fragen (Downloads nur mit Freigabe, CLAUDE.md). Hörprobe: `spiel.ton.hoerprobe()`.
- **Turm-Zuweisung / Türme von Hand: NICHT gebaut** — zweimal (R23, R27) vom Sicherheitsfilter abgebrochen; nicht ungefragt neu versuchen.
- **Nutzer fragen:** Route am Tisch jetzt ok (Fadenkreuz startet auf der Tischmitte)? Drehregler am Navigator gut bedienbar
  (5°/Rastung)? Variante A oder B? Gradring zu hell?
- Offen (Soll/Kann): Prüfer-Durchsicht von Kurs-oben-Klickrechnung, Konsole, Ton-Verdrahtung, Reglern; in der Nah-Ansicht (G) sind
  die Navigator-Knöpfe nicht im Bild; Funken/Rauch fallen in B durch die Galerie; Holo-Tisch im Stromausfall.

## Runde 29 (2026-11-28, kleine Team-Runde)
Protokoll `.claude/team/protokolle/2026-11-28-runde29.md`. **Gepusht.**
1. **Route am Kapitänstisch** (R28b): Fadenkreuz startet nach dem Einsteigen auf der Tischmitte (vorher Bildmitte = Navigator-Pult →
   erster Klick sprang weg und schaltete die Navigation aus); im Navigationsmodus keine Stationssprünge; `setPointerCapture` in
   eingabe.js unter Zeigerfang abgefangen (war „FEHLER“-Meldung); Seitenverhältnis der Kamera robust.
2. **Drehregler am Navigator** (Setbauer: Reglerleiste mit 3 Knöpfen unter den Fluglage-Feldern, beide Varianten · Schiffbauer:
   Soll-/Vorschau-Marken + „SOLL/EINST“-Zeile · Projektleitung: `src/bruecke/regler.js`): **Rad** über dem Knopf 5° (Umschalt 1°),
   **ziehen** 0,4°/px, **Rechtsklick** = zurück; nach 0,6 s Ruhe → `navigator.kurs { peilung, hoehe, rolle }` (Autopilot).
   Sim: `navigator.rolle` (± 90°, optional; ≠ 0 → Autopilot regelt Rolle selbst, keine Kurvenneigung).
- Testhilfe: `spiel.bruecke.test.zeiger().setze(x, y)` + `Object.defineProperty(document, 'pointerLockElement', { get: () => leinwand })`
  = Zeigerfang im verdeckten Fenster vortäuschen.

## Runde 28 (2026-11-28, Team)
Nutzerliste nach Test R27 (9 Punkte); Protokoll `.claude/team/protokolle/2026-11-28-runde28.md`. **Gepusht (22ca1f0).**
**Neue Rolle Toningenieur** (`.claude/agents/toningenieur.md`, besitzt `src/ton/*`).
1. **R/W am Tisch gingen nicht:** Fokus blieb im Durchsage-Feld (Tafeln bleiben seit R27 sichtbar) → Fokus nur in der bedienbaren
   Tafel. **Fadenkreuz:** jeder Klick am Posten fängt den Zeiger (vorher nur ein Klick ins 3D-Bild).
2. **Lagetisch** (`lagetisch.js`): **K** = KURS OBEN ↔ NORD OBEN (gruppe dreht, Bild↔Holo nur über localToWorld/worldToLocal),
   Gradring 000–355° am Rand, Tafel „LAGETISCH“ rechts unten (Kurs, Knöpfe, **Bereichsregler 0,5–30 km**, logarithmisch),
   + / − = Bereich ×1,4, Ringe in runden Abständen.
3. **Navigator-Fluglage** (`src/bruecke/fluglage.js`, Schiffbauer): DRAUFSICHT·GIER / SEITE·NICK / HECK·ROLL mit 360°-Skalen,
   Silhouette dreht, Trendbogen, Kurvenneigungs-Marke; auf `posten.navigator.lage` (1056×480, 24 Hz). **G** = nah an die Tafel.
4. **Schadenstafel 2:** Türme = Sockel + Rohr (neutral-hell, aus = rot ×), Treffer = glühender Stern → Brandfleck; Einschlag-Ring
   `zentrale.zustand.einschlaege` (48, außerhalb der Prüfsumme); frischester Treffer 4 s mit Ring + Bereichsname.
5. **CIC-Variante B „Gefechtsstand“** (`raum_b.js`, gemeinsame Teile `bausteine.js`, Setbauer): Achteck, Galerie mit Geländer
   (Rand angehoben), Hängeschirme über dem Tisch, Nebenplätze, Rohre/Trassen. **F8 / Knopf „CIC: … ▸“** wechselt (lädt neu, gemerkt).
6. **Konsole** (`src/gefecht/konsole.js`, Taste **^** oder Knopf unten rechts): `spawn [boot|panzer] [anzahl] [abstand] [peilung°|°r] [höhe]`,
   `wellen an|aus`, `leeren`, `neu`, `hilfe`. Sim: `gefecht.befehl` (KI), 24 Spawn-Plätze (34 gesamt), Gespawnte zählen nicht zur Welle.
7. **Ton** (`src/ton/*`): Grundschicht (Brummen, Lüftung, Relais, Funk, Flak dumpf), Bedienklänge, Treffer, Alarm, Flackern,
   Stromausfall/-anlauf, räumlich (Hörer = Kamera). Start bei erster Geste, **M** = Ton an/aus. Regler: `spiel.ton.KLANG`, dann
   `spiel.ton.neuAufbauen()`; Messung `spiel.ton.messe()`.
- Debug: `spiel.konsole.ausfuehren('spawn boot 3 1500 90r')`, `localStorage['schwarmfront.brueckeVariante']`, `spiel.raum.variante`.

## Stand davor (nach Runde 27)
- R27 vom Nutzer getestet → Liste R28 (oben).

## Runde 27 (2026-11-28, Team)
Nutzerliste nach Test R26 (7 Punkte); Protokoll `.claude/team/protokolle/2026-11-28-runde27.md`. **Lokal committet, nicht gepusht.**
1. **Fadenkreuz = Zeiger** (`src/bruecke/zeiger.js`): Zeigerfang bleibt am Posten, das Fadenkreuz wandert mit der Maus, Klicks/
   Schieber/Felder/Tisch/Schilder werden an der Kreuz-Stelle nachgestellt (dispatchEvent). Esc löst den Fang = aufstehen;
   ohne Fang (Alt+Tab) gilt der Browser-Zeiger, nächster Klick fängt wieder. **Rad geht in der Brücke nie an den Browser**
   (Ursache „Seite verlassen“: Alt/Umschalt+Rad = Verlauf in manchen Browsern); über überlanger Tafel scrollt das Rad sie.
2. **Sprung zu Stationen:** am Posten Fadenkreuz auf ein anderes Pult/den Tisch → Schild „▶ … — Klick“ + Tafel leuchtet → Klick
   gleitet hin (`springe`); als Kapitän Klick aufs eigene Pult = Q-Ansicht; im Laufen Klick auf ein Pult (≤ 8 m) = übernehmen.
3. **Alle Pult-Tafeln immer sichtbar** (`tafeln.js`), nur die eigene bedienbar; Sichtprüfung gegen `raum.verdecker` (10 Hz),
   Helligkeit = `raum.schirmHell`; CIC-Werte laufen in der Brücke immer (`cic.setzeLive`).
4. **Kurvenneigung** (Flugsystem, `schiff.js`): bis 10° in die Kurve, nur mit Dämpfer, Rolltaste hat Vorrang, |Rolle| < 35°;
   `z.neigung`, `neigungAus(rot)`, `neigungsGewicht`; Route + Kurs-Autopilot rechnen im waagerechten Rahmen. Brücke: Kamera kippt
   um 0,6 × Neigung um die Längsachse.
5. **Ambiente-Regie** (`src/bruecke/ambiente.js`): Ruhe alle ~12–60 s ein Ereignis (meist EINE Leuchtengruppe flackert, ~10 %
   kurzer Stromausfall, öfter bei Alarm Rot/Reaktorschaden); Treffer je nach Stärke nur 1–2 Effekte mit Sperrzeiten.
   Bausteine (Setbauer, `raum.js`): 5 Leuchtgruppen, `flackern(s, dauer, gruppe?)`, `stromausfall(dauer)` (rotes Notlicht,
   Schirme 15 %, versetztes Anlaufen), `schirmHell`, `stromAus`; `effekte.treffer(s, { funken, rauch, anker })`.
6. **Lage-Schirme** (Setbauer): Waffen 0,80 × 0,60 m rechts = Lageschirm (Kontakte, Priorität des Kapitäns, nur Anzeige);
   Technik 1,10 × 0,60 m links = **Schadenstafel** (`src/bruecke/schadensbild.js`, Schiffbauer, BSG-Stimmung, eigener Entwurf):
   Draufsicht + Seitenansicht des aktuellen Schiffs, Bereiche farbig (rot blinkt < 30 %), Trupps, Türme; Klick auf Bereich =
   gewählten Trupp schicken. Sitz rahmt Haupt- + Lage-Schirm (`posten[id].schirmfeld`). Technik-Hauptschirm jetzt 0,80 m (4:3).
7. **Turm-Zuweisung von Hand: GESTOPPT** (Sicherheitsfilter beim Bauauftrag, siehe oben).
- Debug: `spiel.raum.stromausfall(2)`, `spiel.raum.flackern(1, 1, 'heck')`, `spiel.bruecke.treffer(s)` (geht durch die Regie),
  `spiel.gefecht.schiff.z.neigung`. Achtung: `spiel.bilder(n)` = EIN Brücken-Schritt mit dt·n → Zeitabläufe mit bilder(1) prüfen.

## Stand davor (2026-11-28, nach Runde 26)
- **Thema seit R23:** die Gefechtszentrale wird zur **begehbaren Brücke** (Gefecht → **Tab**). R24 Brücke + Lagetisch mit
  Wegpunkten (Deadlock-Bedienung, fortlaufend) · R25 Stationen nah am Tisch, großer Schirm, schlichte Pulte, Schilder,
  Ziel-Priorität, Schub am Tisch, A/D um den Tisch, Treffer-Wackeln/Flackern/Funken/Rauch, **neue Rolle Setbauer** ·
  R26 Tafeln klickbar AUF den Pult-Schirmen, Navigationsmodus **R**, Menü-Rücksprung abgesichert.
- **Nutzer testet gerade R26 selbst** und schickt danach wie immer eine nummerierte Liste. Kein Schritt beauftragt.
- **Offene Fragen an den Nutzer:** (1) Springt es in der Brücke noch ins Menü? Kam die Rückfrage „Seite verlassen?“, was
  wurde kurz davor gedrückt? (Ursache nicht nachgestellt.) (2) Wackeln/Flackern zu viel oder gut? (3) Tafeln auf den Pulten
  gut lesbar (Kamera rahmt den Schirm, Rad = Zoom)?
- **Bekannte offene Punkte (Kann):** überlappende Kontakt-Schilder auffächern, Rauch sichtbarer, Kapitänspult zeigt alle
  Schnellbefehle (auf dem Pult-Schirm statt „BEFEHLE ▸“), Laufen/Umsehen/Wackeln nur per Code + Standbild geprüft.
- **Ideen danach (nicht beauftragt):** Koop übers Netz (Befehle sind schon Daten, `src/netz/stationsbefehle.js`), Spielziel im
  Gefecht (Sieg/Niederlage, Punkte), Kanonenboot-Modell statt Drohnen-Platzhalter, weitere Innenräume (Setbauer).
- **Arbeitsweise:** Team-Routine je Runde, außer der Nutzer sagt „kurz/ohne Meeting/Schnellfix“ (dann allein wie R26).
  UI immer mit echter Maus an JEDER Station prüfen (R26-Lehre). Push nur auf Wunsch.

## Runde 26 (2026-11-28, Schnellrunde)
Protokoll `.claude/team/protokolle/2026-11-28-runde26.md`. **Gepusht 2026-11-28.**
1. **Rücksprung ins Menü:** im Code nicht nachstellbar (3 min Brücke ohne Fehler); alle Browser-Wege abgesichert (Esc beim
   Zeigerfang, Maus-Seitentasten, Alt+←, Wischgeste) + Rückfrage „Seite verlassen?“ in der Brücke + Fehler als Meldung
   (`sessionStorage['schwarmfront.letzterFehler']`). **Nutzer fragen, ob es wieder passiert und ob die Rückfrage kam.**
2. **Tafeln auf den Pult-Schirmen** (`src/bruecke/tafeln.js`, Homographie statt CSS3D — CSS3D war an schrägen Pulten nicht
   klickbar). Kamera rahmt den Schirm; Kapitän **Q** = Kapitänspult. Keine Extra-Fenster mehr übers Bild.
3. **Navigationsmodus** am Tisch: **R** / Knopf „ROUTE PLANEN“, sonst setzen Klicks keine Wegpunkte.

## Runde 25 (2026-11-28, Team)
Nutzer nach eigenem Test von R24 („schon ein guter Schritt“), 8 Punkte; Protokoll `.claude/team/protokolle/2026-11-28-runde25.md`.
**Lokal committet, NICHT gepusht.** **Neue Rolle Setbauer** (`.claude/agents/setbauer.md`, besitzt `src/grafik/bruecke/*` außer
`effekte.js`) auf Nutzerwunsch „ggf. neuen Designer einstellen“.
1. **Kontakte beschriftet:** DOM-Schilder am Tisch (Kennung, Typ, Leben %, Abstand), Wegpunkte „WP n“.
2. **Stationen nah:** Hufeisen 1,35 m vor der Tischkante (Navigator vorn, Waffen Backbord, Technik Steuerbord), Raum 12 × 10 × 4,8 m.
3. **Am Tisch A/D = um den Tisch gehen** (Gehbogen ±160°, `raum.kapitaenRing`: Punkt = mitte + r·(−sin w, 0, −cos w)),
   **Rad = Zoom** (Bildwinkel, an jedem Posten), Maßstab jetzt **+ / −**. Kapitän lässt sich am ganzen Bogen übernehmen.
4. **Schub am Kapitänsplatz:** W/S = Fahrtstufe (S hält bei Halt), Knöpfe „SCHUB“ in der Tafel. **Navigation nur 2D**
   (Wegpunkte auf Schiffshöhe, keine Höhengeste). **Klick auf Kontakt oder sein Schild = Ziel-Priorität** (`waffen.zielVorgabe`,
   roter Ring + „PRIORITÄT“, nochmal = aufheben; **Strg+Klick = immer Wegpunkt**). Leben in % im Schild.
5. **Laufen wackelt leicht; Treffer** (`bruecke.treffer(min(1, schaden/45))`): Kamera-Stoß ≤ 4 cm / 1,2°, Licht flackert
   (`raum.stoerung`), Funken + Rauch (`src/grafik/bruecke/effekte.js`, Lichtsetzer).
6. **Großer Schirm 4,6 × 2,59 m** über dem Navigator; gebeugter Kapitänsblick zeigt Tisch, Stationen und Schirm.
8. **Kampfstationen schlicht:** 39 statt 571 Kleinteile (Haupt- + Nebenschirm + 4–5 große Bedienelemente je Station);
   Kapitänstafel: Schnellbefehle hinter „BEFEHLE ▸“.
- **Offen:** Nutzer-Urteil; überlappende Schilder auffächern, Rauch sichtbarer (Kann); Laufen/Wackeln/Flackern nur per Code
  und Standbild geprüft (Fenster verdeckt) — Übelkeit/Flackergefühl beurteilt der Nutzer.
- Debug zusätzlich: `spiel.bruecke.treffer(1)`, `spiel.bruecke.effekte.zaehler`, `spiel.raum.stoerung(1)`, `spiel.raum.kapitaenRing`.

## Runde 24 (2026-11-28, Team)
Nutzer: „3D-Raum, an die Stationen laufen und per Interaktion bedienen, per Taste den Kopf bewegen“ · „Navigator (Kurs)
streichen — der Captain macht das am Lagetisch per Wegpunkte, wie BSG Deadlock, aber fortlaufend“ · „Navigator-Posten
beibehalten“. Protokoll `.claude/team/protokolle/2026-11-28-runde24.md` (Recherche, Schnittstellen A–E). **Lokal committet,
NICHT gepusht** (letzter Commit nach 331f586).
- **Gefecht → Tab = begehbare Brücke** (eigene Szene, `src/grafik/bruecke/raum.js` Schiffbauer, 16 × 12 m, 20 Draw-Calls,
  5 Lichter). Bedienung `src/bruecke/bruecke.js`: **W A S D** laufen (Umschalt schneller), Klick = Zeiger fangen → Maus = Kopf,
  **E** am Pult = Posten übernehmen (Kamera gleitet hin, Tafel des Postens rechts), **Alt halten** = am Posten umsehen,
  **E/Esc** = aufstehen. In der Brücke erreichen Flug-/Flak-Tasten und Menü-Esc das Spiel nicht (Einfang-Phase).
- **Kapitän / Lagetisch** (`src/bruecke/lagetisch.js`): Holo weltfest (oben = Welt +Z), Mitte = Schiff, Ebene = Schiffshöhe,
  Kontakte mit Höhenstielen. **Klick = Ziel**, **Strg+Klick = anhängen**, **Umschalt+Maus = Höhe**, **ziehen = Endausrichtung**,
  **Rechtsklick = Wegpunkt löschen**, Entf = letzten, Rad = Maßstab, **V = Draufsicht ↔ gebeugt**. Bahnvorhersage als Band:
  grün fliegbar · gelb gedrosselt · rot nicht erreicht (≤ 2 Hz, Geist ≤ 5 Hz). Fortlaufend: das Schiff fliegt sofort.
- **Sim** (Flugsystem): `src/sim/route.js` (Führung, Drossel an Ecken, Bremskurve, kein Kreisen, Spirale bei steilen Punkten,
  Endausrichtung am letzten Punkt, Halten), `zentrale.vorhersage(aus, punkte?)` (= echter Flug, 1,7–2,7 ms), Befehle
  `kapitaen.route { punkte }` (ganze Liste, max 8) und `navigator.route { folgen }`, `zustand.route`. Route verlangt den
  Trägheitsdämpfer. Ohne Route bitgleich. Bordbuch: „Route übernommen“, „Wegpunkt n erreicht“, „Ziel erreicht“.
- **Navigator-Posten bleibt:** Fahrtstufe = Höchstfahrt auf der Route, ROUTE FOLGEN / **RUDER VON HAND** (dann fliegen die
  Flugtasten das Schiff vom Pult aus; Aufstehen dort nur mit Esc, weil E = rollen). Kein eigenes Kurssetzen mehr
  (`navigator.kurs` nur noch im Schema). Außen: Steuern von Hand hält die Route an.
- Pult-Schirme leben (`src/bruecke/schirme.js`: Übersicht = 2D-Lageschirm mit Route, Navigator-Werte, Waffen-Radar,
  Schadensbalken, Bordbuch). Die alte 2D-Vollbild-CIC gibt es nicht mehr; ihre Tafeln erscheinen einzeln am Posten.
- **Offen:** Nutzer-Urteil; Kontakte am Tisch ohne Beschriftung (Soll); Hinweisleiste am Tisch → „?“, Ton beim Setzen (Kann);
  echtes Laufen/Alt-Umsehen/Höhe per Umschalt nur per Code, nicht mit echter Maus geprüft (Fenster verdeckt); FPS/Textur-
  Upload (~38 MB/s) beurteilt der Nutzer; Vorhersage direkt nach dem Senden bei > 60 Hz ohne Sim-Schritt (Kann).
- Debug: `spiel.bruecke` (umschalten, modus, posten, lagetisch.setzeTest(x, z, y, ausrichtung, anhaengen), test.geheZu(id),
  test.uebernehme(id), test.stehAuf()), `spiel.raum` (lichter, setzeAlarm), `spiel.zentrale.zustand.route`.

## Runde 23 (2026-11-28, Team)
Nutzerliste mit 5 Punkten; Protokoll `.claude/team/protokolle/2026-11-28-runde23.md`. **Gepusht 47d4b36 (2026-11-28).**
1. **Werkstatt:** Spiegelkopien zeigen jetzt auch Drahtgitter + Spant-Ring („nur die Punkte wurden gespiegelt“).
2. **SL-01 Silberlanze** (Typ Aurora, eigener Entwurf nach E-005): 370 m, Nadelbug, vier X-Ausleger über das Heck, 6 schwere
   Türme + 16 Gatlings, 4 Triebwerke M. `BEISPIEL_SCHIFFE` in `src/sim/form/beispiele.js`; wählbar im Gefecht (Schiff-Liste),
   `freiflug.html?form=beispiel:SL-01 Silberlanze`, Werkstatt „Beispiele …“. Träger (aVor 3,25 m/s²). Test `tests/silberlanze.mjs`.
3. **Alle Türme feuern:** `schiffsLafetten` liefert flak + schwer (Bollwerk 17, Silberlanze 22, 0 stumm).
4. **Gatling** (typ flak, nur am Schiff): Anlauf 0,8 s, 36 Schuss/s, Schaden × 0,2, Bündel drehen (`turm().buendel`).
   **Hauptbatterie** (typ schwer): Flak-Großgranate (v0 950, Salve/2 s) oder Panzergranate (v0 1600, 100 HP, Treffertest,
   `ereignisse.einschlaege`), Wechsel 3 s. **Panzerung** `ziel.panzer` dämpft Flak. **Panzerboot** (`art 'panzer'`, r 16,
   900 HP, panzer 0,85) ab Welle 2; KI wählt Munition selbst (`GEGNER_TYP` in angreifer.js).
   **Richtschützen-Platz (selbst zielen, Vorhalte-HUD) GESTRICHEN:** beim Bau zweimal von einem Sicherheitsfilter
   abgebrochen; nicht in derselben Form neu versuchen. `befehl.manuell` der KI existiert, ist ungenutzt.
5. **Gefechtszentrale (CIC), Taste Tab im Gefecht:** Lageschirm in der Mitte + Posten Navigator (Kurs per Klick „AM
   SCHIRM“, Fahrtstufen, Autopilot), Waffen & Sensorik (Kontakte, Zielvorgabe, Freigabe, Modus, Hauptbatterie-Munition,
   Turmraster), Crew & Mechanik (6 Schadensbereiche, 3 Trupps, Energie), Kapitän (Alarm Grün/Gelb/Rot, Schnellbefehle,
   Bordbuch). Befehle = Daten (`src/netz/stationsbefehle.js`, Koop-Grundlage), Sim `src/sim/zentrale.js`, UI `src/cic/*`.
   Leertaste/1/2 gehen über den Waffen-Posten; Ruder/Fahrt von Hand schaltet den Navigator ab. Unbedient = bitgleich.
- **Nachtrag (Nutzer „mach weiter“):** Kennung aus dem Formnamen („SL-01 Silberlanze“ → Kennung SL-01, sonst „EF“,
  `formZuSchiff`); CIC bei 1280×720 geprüft (alles passt, 4 px Überlauf im Mittschiffs-Feld).
- **Offen:** Nutzer-Urteil zu allem; Zielvorgabe auf dem Bollwerk nur 71 % bedient (schwere Türme alle oben) — der
  KI-Auftrag dazu wurde von den Sicherheitsvorkehrungen abgebrochen, nicht selbst übernommen; Gatling-Bewegung/FPS beurteilt der Nutzer.
- Debug Gefecht: `spiel.cic`, `spiel.zentrale` (zustand, wirkung, befehl({station, art, …})), `spiel.bilder(n)`.

## Kurzfassung für einen frischen Chat (2026-11-28, nach Runde 22)
- **Letzter Stand:** Runden 20–22 fertig und gepusht. Kein nächster Schritt beauftragt; der Nutzer testet nach jeder
  Runde selbst und schickt dann eine **nummerierte Befundliste**. Nutzer-Urteile zu R19–R22 stehen noch aus.
- **Ideen für die nächste größere Runde (nicht beauftragt):** echtes Kanonenboot-/Drohnen-Modell + Spielziel im Gefecht
  (Wellen-Ende, Sieg/Niederlage, Punkte) · erste weitere Station fürs Koop (Waffen/Maschine/Taktik) · Geschütze an
  Seitenflächen · Gefecht-Balance für kleine eigene Schiffe (Korvetten mit 1–2 Türmen).
- **Form-Werkstatt (Menü 5) heute:**
  - **Bedienung:** Körper/Bauteil ziehen = verschieben (Körper auf der Ebene der angefassten Fläche, Raster 0,5 m, Strg
    frei; Bauteile = umsetzen, Symmetrie-Schalter gilt). Fläche länger/kürzer nur am **blauen Pfeil-Griff** in der
    Flächenmitte; in gerader Ansicht (Würfel-Fläche) Pfeile an allen von der Kante gesehenen Seiten. Zahl + Enter = genau.
  - **Kanten wie Inventor:** Leiste „◢ Fase“ (R) / „◜ Rundung“ (T) → Kanten anklicken (Umschalt = mehrere) → Maß in m →
    Enter. IDs: Längskanten `L0–L3` (Spant-Feld `ecken`), Stirnkanten `K0o…K1r` (Normprofil) bzw. `K<e>P<j>` (eigener
    Umriss), Umriss-Ecken `P<j>`; Stirnkanten über echte Spanten + Marker `kf`. Rechnung `src/sim/form/kanten.js`,
    UI `src/werkstatt/kanten.js` (Schiffbauer).
  - **Schiffsgenerator** (links oben 🎲): Klasse, Seed + Würfeln (G), Regler, ★ Favoriten — Ergebnis ist eine normale,
    flugtaugliche Form. `src/sim/form/generator.js`, GENERATOR_VERSION 2. Beispiel-Seeds: Korvette 24757/8919/40595 ·
    Fregatte 24757/16838/72271 · Träger 24757/32676/8919.
  - **🗋 Neu anfangen**, **◐ Hintergrund Weltall/Studio** (auch in der Werft; `src/menue/stimmung.js`,
    `bild.setzeStimmung`), **✈ Probeflug**, **⚔ Gefecht** (speichert und öffnet `gefecht.html?form=<Name>`).
  - Verschweißen (`src/grafik/form/schweissen.js`): bei offenen Kanten bis 3 Versuche mit anderer Zugaben-Reihenfolge
    (`spiel.info.versuche`) — Generator-Formen sind dicht (`tests/dicht.mjs`).
- **Gefechtstest (Menü 1):** oben „Schiff“-Auswahl (Bollwerk oder gespeicherte Form). Sim
  `erstelleGefecht({ typ, daten, werte })`, Rumpfsperre aus Höhenfeld (`formHoehenfeld`), Türme mit Zapfen im Material
  = `gefecht.stumm`. Neustart (N) = frische Instanz im ganzen Zustand (Koop-Grundlage).
- **Offen (Kann):** Stirnkanten-Fase nach Punkt einfügen/löschen nicht mehr als Kante bearbeitbar; Rundung als
  4-Stufen-Näherung (bis ~10 % mehr Abtrag); Verschweißen-Ausreißer bis ~270 ms (3–6 % der Formen); offen aus R18/R19:
  Geist zeigt künftige Spiegelkopie nicht, L-Düse ragt an schmalen Hecks über, Turm-Spiegelkopie kann zu dicht stehen.
- **Arbeitsweise mit dem Nutzer:** Jede Runde mit Team-Routine (`schwarmfront-team`), AUSSER er sagt „ohne Team“/„Schnellfix“.
  Testrunden ≤ 3 Min., ≤ 3 je Runde, ihm vorher/nachher einen Satz sagen. UI vor jeder Testrunde selbst mit echter Maus
  bedienen (Lehre R21/R22). Commit lokal ok, **Push nur auf ausdrücklichen Wunsch**. `konfig/formen/` und
  `konfig/schiffe/` sind ungetrackt und enthalten SEINE Entwürfe (Test1.json, Triebwerksgondel.json, Beispiel1.json) —
  nicht löschen, nicht committen; eigene Testdateien dort nach dem Test wieder entfernen. Eigene Browsertests ändern
  seinen localStorage → vorher in sessionStorage sichern, danach zurückschreiben.
- **Verdeckter Browser:** Ist der Browser-Bereich ausgeblendet, läuft requestAnimationFrame nicht → `resize_window` 1280×720,
  Kamerafahrten mit `spiel.wuerfel.schritt(performance.now() + 5000)` abschließen, `spiel.bedienung.jedesBild()` legt
  Griffe neu; Screenshots 800×450 (Faktor 0,625). Debug: `spiel.generator`, `spiel.stimmung`, `spiel.bild`, `spiel.bedienung`.
- Protokolle der letzten Runden: `.claude/team/protokolle/2026-11-26-runde20.md`, `2026-11-28-runde21.md`, `2026-11-28-runde22.md`.

## Worum es geht
Koop-Weltraumspiel im Browser (Three.js + Vite, alles aus Code): bis zu 4 Spieler bedienen gemeinsam ein Kriegsschiff
(Stationen Steuer · Waffen · Maschine · Taktik) und halten gegen einen **Drohnenschwarm** stand. Stil industriell,
militärisch, abgenutzt, keine Fenster (angelehnt an das Gefühl von Battlestar Galactica, eigene Entwürfe).

## Ansichten im Detail (gewachsen bis Runde 21 — Kurzfassung oben ist aktueller)
**Startmenü** `http://localhost:5180/` (`index.html`, `src/menue/*`): Tasten 1–5 / Pfeile + Enter / Klick; aus jeder
Ansicht Esc oder Knopf „Menü“ zurück (`src/menue/zurueck.js`).
1. **Gefechtstest** (`gefecht.html`, `src/gefecht/gefecht.js`, Sim `src/sim/gefecht.js`) — das Bollwerk fliegen
   (Steuerung wie Freiflug) und gegen Wellen von Kanonenbooten bestehen (4 → 6 → 8, Rotten zu zweit, Autokanone mit
   grüner Spur, Schaden am Rumpf). **14 Flak-Türme** (4 alte + 10 neue PDC, oben/unten; `rumpfSperre()` verhindert
   Schüsse in den eigenen Rumpf). Flak am fliegenden Schiff über `flak.setzeRahmen()`, Turm-KI im Schiffsrahmen
   (Momentaufnahme `inSchiffsrahmen`, Killzone 900/1000 m). Tasten: Leertaste Flak frei/halt · 1 Sperrfeuer · 2 Zielfeuer
   · L Leuchtspur dauerhaft · N Neustart · C Kamera · H Hilfe. Balance: ~12 Abschüsse/min, Schiff −6 … −9 % Rumpf/min.
2. **Flak-Labor** (`flak.html`, `src/labor/*`, Sim `src/sim/flaklabor.js`) — Prüfstand ohne Schiff: Bedienfeld rechts,
   **Reglerfeld** links (Taste R; Streuung, Waffen-Grenzen, Optik inkl. Füll-Flak, Explosion-Helligkeit), **Konfig unter
   Namen speichern/laden** → Datei `konfig/flak/<name>.json` (Dev-Server, `vite.config.js`). **Konfig T1 = Standard.**
3. **Freiflug** (`freiflug.html`, `src/main.js`) — Bollwerk oder Ambos (V) frei durch das Asteroidenfeld.
4. **Werft** (`werft.html`, `src/werft/werft.js`, Runde 15) — Schiffs-Baukasten mit Andockpunkten (Nutzer: „Shipbuilding-
   Editor“, nach Web-Recherche Variante „Baukasten“ gewählt). Modul links wählen → passende Punkte leuchten (blau Rumpf,
   grün Anbau, gelb Turm, durch den Rumpf sichtbar) → darüberfahren zeigt Geist (grün passt / rot Fehler) → Klick setzt.
   R drehen, T andere Seite, Klick aufs Schiff wählt, Entf löscht mit Anbauten, Strg+Z/Y, P Punkte, F Kamera. Rechts Werte,
   FLUGFÄHIG/NICHT FLUGFÄHIG, Meldungen (Klick springt zum Teil), Speichern/Laden → `konfig/schiffe/<name>.json`
   (`server/ablage.js`), Zwischenstand im localStorage. Start = Beispielschiff WS-01 (25 Module, flugfähig).
   Rechnung `src/sim/werft/zusammenbau.js` (rein), Katalog `src/sim/werft/module.js` (15 Module), Grafik
   `src/grafik/schiff/module.js` (12 Draw-Calls). Regeln E1–E9 im Protokoll `.claude/team/protokolle/2026-11-22-runde15.md`.
   Debug: `spiel.bau`, `spiel.entwurf`, `spiel.setze(modul, {nr, punkt}, punkt, dreh)`, `spiel.bildpunkt(nr)`, `spiel.ansicht([x,y,z])`.
   R16: lädt beim Start alle Formen aus `konfig/formen/` → Palette ganz oben „Eigene Formen“.
5. **Form-Werkstatt** (`werkstatt.html`, `src/werkstatt/werkstatt.js`, Runde 16) — Nutzer: „wirklich eigene Formen machen —
   Rechtecke ziehen, Trapeze ansetzen, verschweißen, Übergänge eckig → rund“. Körper aus Vorlagen (Quader, Platte, Trapez,
   Keil, Zylinder, Kegel, Rumpf eckig → rund, Rumpf-Anschluss M/L = Werft-Norm) ansetzen; Griffe W schieben / E drehen /
   S Größe (Raster 0,5 m / 15°, Strg = frei); rechts je **Spant** (Querschnitt) Breite, Höhe, Rundung, Fase, Versatz, Lage
   (Regler + Zahlenfeld; Haken „auf alle Spanten“). Plus/Minus (Minus schneidet aus, roter Geist), „gespiegelt“ (Kopie an
   x = 0), Material, Andockpunkte (+), V verschweißt/Einzelteile, Strg+Z/Y, Speichern → `konfig/formen/<name>.json`,
   „In die Werft“. Beispiele: Brückenturm, Rumpfstück rund, Triebwerksgondel.
   Daten `src/sim/form/form.js` (rein; Regeln F1–F9 im Protokoll `…/2026-11-22-runde16.md`), Grafik `src/grafik/form/*`
   (Loft, CSG mit **three-bvh-csg**, E-006), Beispiele `src/sim/form/beispiele.js`.
   Debug: `spiel.form`, `spiel.info` (ms, offeneKanten), `spiel.setze(vorlage)`, `spiel.spant(feld, wert)`, `spiel.waehle(id)`.
   **Runde 17** (2026-11-22, Schnellrunde OHNE Team auf Nutzerwunsch „keine volle Sitzung mit dem Team“):
   - **Skizze** (Taste K, `src/werkstatt/skizze.js`): Fläche auf der Ebene der aktuellen Ansicht zeichnen (Linienzug /
     Rechteck / Kreis, Raster 0,5 m, Strg frei, schließen per Klick auf Punkt 1 / Doppelklick / Enter), dann **nach hinten
     ziehen** (Maus am grünen Pfeil oder Zahl, ⇄ Richtung, Plus/Minus) → Körper `typ: skizze` mit eigenem Umriss.
   - **Punkte an Kanten** (Taste P): gelbe Punkte des aktuellen Spants ziehen (Raster 0,25 m), grünes + an jeder Kante =
     neuer Punkt (gleich weiterziehen), Rechtsklick = Punkt löschen; Quader/Trapez/Zylinder werden dabei in 4/8/32 Punkte
     umgewandelt; „Umriss zurücksetzen“. Haken „auf alle Spanten“ an = ganze Form, aus = nur dieser Querschnitt.
   - **Spiegeln** an drei Ebenen: „Spiegeln“ (verbunden, formt sich mit; x/y/z kombinierbar, M = Seite) und „Kopie“
     (eigenständiger gespiegelter Körper, `spiegelKoerper`).
   - **Ansichtswürfel** oben rechts (`src/werkstatt/ansichtswuerfel.js`, wie Inventor): Fläche/Kante/Ecke anklicken →
     Kamera fährt hin; VORNE = Bug (+Z), LINKS = Backbord (+X), OBEN mit Bug unten. ⌂ = Startansicht.
   - Daten (`form.js`): Spant `p` = Umriss relativ zu b × h, `spiegel` = Achsenliste (altes `true` = `["x"]`), neue
     Warnung `umriss_kreuzt`. Tests `tests/form.mjs` Abschnitt 8. Werte-Feld zeigt „dicht“ nach Flächenschluss (T-Stöße
     an Fläche-an-Fläche-Fugen zählt die Kantenprüfung als „offen“, die Hülle ist trotzdem dicht).
   - **Runde 17b** (Schnellfix ohne Team, Nutzer-Spieltest): Punkte **aller Spanten** an Original **und Spiegelkopien**;
     ziehen nur in **gerader Ansicht** (Würfel-Fläche; schräg = stumpfe, gesperrte Punkte). Punkte, die entlang der
     Blickachse hintereinander liegen, ziehen zusammen (3D-Prüfung, nicht Bildabstand — Perspektive). Blick längs des
     Körpers: grünes + = neuer Punkt; Blick quer: blaues + = **neuer Spant**, Ziehen längs verschiebt den ganzen Spant;
     Rechtsklick löscht Punkt bzw. (quer) Spant. **Umklappen** (an der eigenen Mitte spiegeln), **Fixieren** (Taste L,
     Körper-Feld `fest`: Griffe, Punkte, Spanten, Lage, Löschen gesperrt). **Maße oben im Bild** (Werkstatt: Form +
     gewählter Körper; Werft: Schiff). `form.js`: verschiebePunkte, fuegeSpantEin, loescheSpant, klappeKoerper.
   - **Runde 18 „Anfassen statt Einstellen“** (mit Team, nach Recherche Tinkercad/SketchUp/Shapr3D/KSP/Starfield; Protokoll
     `.claude/team/protokolle/2026-11-26-runde18.md`): Körper anklicken → **Fläche leuchtet blau → linke Maus ziehen =
     Push/Pull** (Kappe/Seite/Umriss-Kante; Maß am Mauszeiger; Raster 0,5 m, Strg frei; rastet bündig an Flächen anderer
     Körper; **Zahl tippen + Enter = genaue Zugweite**, auch direkt nach dem Loslassen). **Vorlage links → Geist liegt bündig
     auf der Fläche unter der Maus → Klick setzt** (ohne Fläche auf dem Boden). **Symmetrie-Schalter** links (Standard an:
     neue Körper bekommen die Spiegelkopie, außer sie liegen über der Mitte). **Leiste fest unten**: Ziehen (Q), Schieben (W),
     Drehen (E), Kopie, Ausschneiden, Spiegeln, Fixieren, Löschen, Mehr (Details rechts: Spanten, Punkte, Lage).
     **Rechte Maus = Kamera drehen** (links im Leeren auch). **Würfel-Fläche → Tele-Ansicht** (3° Bildwinkel, wirkt wie
     ohne Perspektive; beim Wegdrehen zurück). Rechnung `src/sim/form/ziehen.js` (Schiffbauer; Tests `tests/ziehen.mjs`,
     Prüfer), Maus/Anzeige `src/werkstatt/bedienung.js`. Debug: `spiel.bedienung`, `spiel.modus(m)`, `spiel.kamera`.
   - **Runde 19 Bauteile + Probeflug** (Team, Protokoll `…/2026-11-26-runde19.md`): links **GESCHÜTZE** (PDC 12 t, Flak-Turm
     35 t, Schwerer Turm 90 t — nur Ober-/Unterseite) und **ANTRIEBE** (Haupttriebwerk S 3,5 / M 8 / L 12,7 MN — nur Heck;
     Manöverdüsen-Block — überall). Knopf → Geist + Ring (grün/rot) → Klick setzt (bleibt im Modus, Esc beendet); rastet
     auf die Schwerpunkt-Achse (Triebwerke) bzw. x = 0 (nahe der Mitte, dann ohne Spiegelkopie). Klick auf ein Bauteil wählt
     es (Entf löscht, M spiegelt). **Marker:** gelb = Schwerpunkt, blau = Schubpunkt + Pfeil. Rechts **FLUGTAUGLICH / NICHT
     FLUGTAUGLICH**, Masse, Schub, Beschleunigung, Höchstfahrt, Wendigkeit, Prüfliste (Klick zeigt aufs Teil). **✈ Probeflug**
     speichert und öffnet `freiflug.html?form=<Name>` (nur wenn flugtauglich): eigenes Schiff mit Flugwerten, Türmen,
     Düsen-Glut, Kollisionskugeln; V wechselt zu Bollwerk/Ambos. Module: `src/sim/form/geschuetze.js` (Waffentechniker),
     `flug.js` (Flugsystem, geeicht an Bollwerk/Ambos-Bezugsformen), `kugeln.js` + `src/grafik/form/schiff.js` (Schiffbauer),
     `bauteile.js` (formZuSchiff, Projektleitung); Tests `tests/bauteile.mjs`. Debug: `spiel.pruefung`, `spiel.setzeBauteil(typ, p, n)`.
   - **Runde 20 Schiffsgenerator** (Team, Protokoll `…/2026-11-26-runde20.md`): `src/sim/form/generator.js` (Schiffbauer,
     rein: `generiere(einst)` → normalisierte Form, `KLASSEN`, `GENERATOR_REGLER` mit `text(v, einst)`, `standardEinstellung`,
     `grundmuster`, `GENERATOR_VERSION` 2; je Stufe eigener Zufallsstrom, Selbsttest, Triebwerke auf Schwerpunkt-Höhe im
     eingezogenen Antriebsblock), Seite `src/werkstatt/generator-tafel.js` (Projektleitung), Tests `tests/generator.mjs`
     (Prüfer, ~360 Formen, `GENERATOR_MODUL=<pfad>` prüft einen anderen Generator). `schweissen.js`: Spiegelkopie ohne
     Berührung = gleiche Zugabe wie Original. Werkstatt: `fokus(true)` passt die ganze Form ein, Spiegelebenen wachsen mit
     der Form. Debug: `spiel.generator.wuerfeln()`, `spiel.generator.einstellung()`.
   - Debug: `spiel.skizze` (start, zeichneDirekt(punkte, tiefe), erstellen, zustand), `spiel.wuerfel.drehNach(r)`,
     `spiel.punkte(an)`, `spiel.spantNr`, `spiel.punktBild(art, j)`, `spiel.spiegeln(achse)`, `spiel.spiegelKopie(achse)`.

**Wichtige Sim-Module:** `src/sim/waffen/flak.js` (Granaten, Streu-Ellipsoid, Flächenschaden, Montage-Rahmen, Sperren),
`src/sim/waffen/lafetten.js` (Prüfstand + `schiffsLafetten()`), `src/sim/ki/turmziel.js` (Sperrfeuer = Sättigungsräume mit
3 Tiefenlagen, Zielfeuer, Nahbereich), `src/sim/ki/angreifer.js`, `src/sim/ki/zieldrohnen.js` (Labor),
`src/sim/schiffe/*` (Schiffsdaten, Türme, `sperre.js`). Grafik: `src/grafik/waffen/flakgrafik.js`,
`angreifergeschosse.js`. Regler-Tabellen (je Besitzer, eine Quelle): `STREU_REGLER`, `WAFFEN_REGLER`, `GRAFIK_REGLER`.

**Offen / nächste Schritte (Vorschlag, nicht beauftragt):**
- **Plan nach Recherche (Nutzer 2026-11-26):** R18 Bedienung (fertig) → R19 Bauteile + Probeflug im Freiflug (fertig) →
  R20 Schiffsgenerator (fertig, Nutzer-Urteil offen). Danach kein beauftragter Schritt — Nutzer fragen.
  Offen aus R18: Geist zeigt die künftige Spiegelkopie nicht; bündig an die eigene Spiegelkopie rasten geht nicht;
  Setzen am Trefferpunkt (nicht Flächenmitte); Kamera nach dem Setzen nicht nachgeführt; Kanten-Zug im Grenzfall 0,56 ms.
- **Offen aus R19:** Gefechtstest mit eigenem Schiff (Flak braucht rumpfSperre für Formen); Geschütze an Seitenflächen
  (Sim-Turmrahmen nur oben/unten); Bauteile verschieben (heute: löschen + neu setzen); L-Düse ragt an schmalen Hecks seitlich
  über; Turm-Spiegelkopie kann zu dicht stehen (Warnung rohre_kreuzen); Fehlerfall beim Laden lässt evtl. Reste in der Szene.
- **Form-Werkstatt:** Nutzer-Urteil zu Runde 18 + 19 einholen (Push/Pull-Gefühl, Bauteile, Probeflug). Per Maus geprüft: Skizze
  zeichnen + schließen + erstellen, Punkt ziehen, + herausziehen, Rechtsklick löschen, Würfel OBEN. Ideen R17: Skizze auf
  einer Körperfläche starten (Inventor), Bögen/Kreisbogen im Linienzug, Punkte im Spant-Feld als Zahlen. Nicht per Maus
  geprüft: W schieben, S Größe ziehen.
  Ideen: Spant direkt im Bild ziehen (Griffe an den Ecken), Kantenrundung zwischen Körpern, Web Worker bei > 100 ms,
  **Funktionen** der Formen (Turm, Triebwerk, Hangar) — vom Nutzer für „später“ genannt. Konsole: three-bvh-csg meldet
  `BVH: "maxLeafSize" deprecated` je Schritt (harmlos). Gondel (28,5 m) passt an WS-01 nur anstelle der Panzerplatten.
  `konfig/schiffe/Beispiel1.json` (13:32) stammt vermutlich vom Nutzer — nicht löschen.
- **Werft:** Nutzer-Urteil einholen. Nächster Schritt wäre der **Probeflug**: gebautes Schiff im Freiflug/Gefecht fliegen
  (Flugwerte aus Masse/Schub, Kollision aus `kugeln`, Türme aus `tuerme[].lage` — Flak-Sperre `rumpfSperre` kann
  gedrehte Module noch nicht, braucht vollen Turm-Rahmen). Nicht im Bild geprüft: Neu → Kommando → Rumpf per Maus,
  Drehen per R. Andock-Marken = 2 Netze je Punkt (bei vielen freien Punkten → InstancedMesh). Mehr Module/Farben später.
- Aufräumen: alte Ordner `../Schwarmfront-wt/r14-schatten` und `r14-schiffbauer` liegen noch (Löschen im Auto-Modus
  abgelehnt — Nutzer fragen oder von Hand löschen).
- Nutzer-Urteil zum Gefechtstest einholen (Spieltester R14: „Zahlen erzählen ein Gefecht, aber man sieht noch kaum, wer
  wen beschießt“) → **Kanonenboot-Modell** (Schiffbauer) statt Drohnen-Platzhalter, ggf. Zielmarkierungen im HUD.
- Schwierigkeit/Spielziel im Gefecht (Wellen-Ende, Sieg/Niederlage, Punktestand), Angreifer als Wrack-Verhalten.
- Flak-Labor: Feuerrate als Hebel für dichtere Sättigung; Zielfeuer-Balance (getrennte Splitter fern/nah wäre Code);
  Schadensskala ordnen (1,5–5,5 HP je Granate). Station unten links verdeckt im Labor die linken Türme.
- Später: Stationen (Waffen/Maschine/Taktik), Koop übers Netz (Netz-Architekt).

## Neu in Runde 6 (2026-11-15): Flak-Labor — Demo ohne Schiff
Nutzerwunsch: „Flak-System wie bei Battlestar Galactica, kleine Demo ohne Schiff, nur die Kanonen und ein paar Objekte am
Himmel“. **http://localhost:5180/flak.html** (Spiel bleibt unter `/`).
- 6 Zwillings-Flaktürme auf einem Stahl-Prüfstand, 10 Zieldrohnen (Platzhalter, rotes Sensorauge) kreisen, fliegen
  Schlangenlinien und Angriffsläufe, weichen Detonationen aus, kommen 4 s nach dem Abschuss neu.
- **Sperrfeuer (1)**: Türme streichen einen Sektor ab, Zeitzünder → Wand aus Flak-Wolken in einstellbarer Entfernung
  (+/− 400–2000 m, Start 800), Splitterwolke wirkt 0,7 s nach. **Zielfeuer (2)**: KI wählt Ziele (≤ 2 Türme je Ziel), Vorhalt,
  Zünder auf den Abfangpunkt. F Schirm folgt/fest, Leertaste Feuer frei/halt, N neue Drohnen, P Pause, C Kamera Prüfstand/Übersicht, Maus/Rad.
- Sim (alle Gleichlauf-getestet): `src/sim/flaklabor.js` (Drohnen → Turm-KI → Waffen), `src/sim/waffen/{lafetten,flak}.js`,
  `src/sim/ki/{turmziel,zieldrohnen}.js`. Grafik: `src/grafik/waffen/{flakgrafik,shader}.js` (Leuchtspur, Mündungsblitz,
  Kern, Rauch mit Fake-Licht; 3 Draw-Calls). Seite: `flak.html`, `src/labor/*` (Prüfstand, Drohnen-Platzhalter, Kamera, HUD).
- Messwerte: 60 Schuss/s; Abschüsse in 70 s: Sperrfeuer 600/800/1200 m → 1/7/15, Zielfeuer 21. CPU-Bildzeit ~1 ms.
- Testhilfen (verdecktes Pane!): `spiel.bilder(n)` rechnet ganze Bilder, `spiel.kamera('batterie'|'uebersicht')`,
  `spiel.befehl`, `spiel.bildzeit(n)`, `spiel.takt(n)`.
- **Runde 7 (Nutzer-Rückmeldung zur Demo, umgesetzt):** (1) Wolken größer (42 m, Größe streut 0,6–1,3, Sperr-Zünder ±8 %
  → lockere, ~120 m tiefe Wand); (2) **Schirm folgt den Drohnen** (Taste F an/aus, Standard an): 1–2 Schirme aus der
  vorausgesagten Lage, 120 m vor der Bedrohung, Nachführen 20°/s; +/− = fester Abstand (Wand bleibt, wo sie ist);
  (3) **Leuchtspur nur im Nahbereich** (Killzone < 500 m / aus > 600 m + 0,5 s): sonst 0 Spuren, mit Eindringling alle Türme
  Spur, 2–3 nächste Türme Direktbeschuss; HUD blinkt „NAHBEREICH“; Mündungsblitz klein/orangerot, nahe der Kamera gedämpft;
  (4) **Vorstöße**: alle ~20 s fliegt eine Drohne bis ~250 m heran und zieht sich auf 1600–1900 m zurück (gepanzert im
  Vorstoß → ~50 % überleben); Kreiser „atmen“ 900 ↔ 1500 m. Labor 5 min: 61 Abschüsse, 7/14 Vorstöße überlebt,
  Nahbereich 30 % der Zeit. Protokoll `…/2026-11-15-runde7.md`.
- Nutzer zu R7: „schon besser, aber …“ → **Runde 8 (umgesetzt, gepusht e22a475):**
  (1) **Streukugel + Flächenschaden:** kein Annäherungszünder mehr (`FLAK.annaeherung = false`), jede Zielgranate fliegt
  auf einen eigenen Punkt in einer unsichtbaren Kugel um den Vorhaltepunkt (Zielfeuer 20 m, Nahbereich min(12, 0,05·d),
  `befehle[i].streuKugel`, KI entscheidet), Zeitzünder dorthin; Schaden nur als Fläche an allen Drohnen im Radius.
  Zielfeuer: Detonationen im Median 27 m von der nächsten Drohne. (2) **Mündungsgeschwindigkeit umschaltbar**
  (Taste V / Knöpfe): 620 „Film“ · 820 schwere Flak · **1000 40-mm-Flak (Standard)** · 1100 Nahbereichsabwehr — reale
  Flak 760–1150 m/s, im All ohne Abbremsen; gilt für neue Granaten (`befehl.v0` → `turm.v0`). (3) **Bedienfeld** rechts
  oben, dauerhaft, klickbar, aktive Schalter hervorgehoben (H blendet aus). (4) Leuchtspur 0,35 m / 25 m. (5) Mündungsrauch
  nur jeder 3. Schuss, klein und kurz. Labor 5 min bei 1000 m/s: Sperrfeuer 58 Abschüsse / 8 von 14 Vorstößen überlebt,
  Zielfeuer 71 / 3 von 14 (620: 41, 1100: 76). Protokoll `…/2026-11-15-runde8.md`.
- Nutzer zu R8 → **Runde 9 (umgesetzt, gepusht e22a475):** (1) **Streukugel 60 m** im Zielfeuer
  (Waffen-Deckel 0,10·d, Nahbereich bewusst min(20, 0,06·d), damit die Leuchtspur gerade aus dem Rohr kommt) → Median
  50 m um das Ziel; **3 Zusatz-Explosionen je Detonation** (nur Grafik, versetzt 15–30 m, verzögert 0,06–0,27 s);
  (2) **Standard 1100 m/s**; (3) **Sperrkästen:** Sperrfeuer legt bis zu 3 Kästen direkt auf die Drohnengruppen
  (Größe aus der Gruppenstreuung) statt einer Wand auf festem Radius → Median 260 → 100 m. Balance 1100 m/s, 5 min:
  Sperr 60 Abschüsse / 5 von 14 Vorstößen überlebt, Ziel 44 / 5 von 14. Protokoll `…/2026-11-15-runde9.md`.
- Nutzer zu R9 („noch viel weiter streuen; in Richtung der Gefahr den Raum sättigen, wenig gezieltes Feuer“) →
  **Runde 10 (2026-11-16, umgesetzt, gepusht e22a475):** Recherche im Protokoll (Kasten-/Tiefensperrfeuer,
  Manöverraum füllen). **Sättigungsräume:** je Drohnengruppe ein Raum in Flugrichtungs-Achsen mit **3 Tiefenlagen**
  vor / auf / hinter der Gruppe (Abstand ≥ 120 m, Vorlauf gegen Nachhinken), Lagen fest je Turm. **Streu-Ellipsoid:**
  `streuKugel` quer + neu `streuTiefe` längs über den Zünder (Deckel in `FLAK`: quer 0,10·d mit / 0,18·d ohne
  Leuchtspur, längs 0,35·d). Zielfeuer 140 m. **4 Zusatz-Explosionen** (20–60 m, mit der Streuung wachsend), Glut
  gedämpft + `KERN_BUDGET` (kein weißer Ballen). Sperrfeuer: Median 163 m, **73 % der Detonationen vor der Drohne**
  (vorher 9 %); Zielfeuer Median 110 m. Balance 1100, 3 Startwerte: Sperr 46–54 Abschüsse / 36–50 % Vorstöße überlebt,
  Ziel 31–32 / 33–43 %. Protokoll `…/2026-11-16-runde10.md`.
- Nutzer zu R10: „nach dem Test viel besser“ → **Runde 11 (2026-11-16, gepusht 2026-11-22): Reglerfeld**
  links oben (Taste R) mit 15 Schiebereglern zum Abstimmen + Konfig: **Streuung (Sim)** `befehl.streu` (sperrQuer,
  sperrTiefe, raumZuschlag, lagenAnteil, ziel, nahMax — Tabelle `STREU_REGLER` in turmziel.js), **Grenzen der Waffe
  (Sim)** `befehl.waffe` (deckelQuer, deckelTiefe — `WAFFEN_REGLER` in flak.js; KI-Toleranz liest dieselben Werte),
  **Optik (nur Grafik)** `grafik.regler` (fuellen = Füll-Flak, lebenFaktor, explosionDauer, rauchDeckkraft,
  rauchGroesse, zusatzAnzahl, zusatzWeite — `GRAFIK_REGLER` in flakgrafik.js; Vorrat 3072, 1024 Reserve für echte Wolken).
  Knöpfe Standard / Konfig kopieren (JSON), Werte im Browser gemerkt (`localStorage` „schwarmfront.flaklabor.konfig“).
  Ohne Regler bitgleich zu R10. Seite: `src/labor/regler.js`. Protokoll `…/2026-11-16-runde11.md`.
- Nutzer zu R11 („auf einem guten Weg“) → **Runde 12 (2026-11-19, gepusht 2026-11-22):**
  (1) **Konfig speichern unter Namen** oben im Reglerfeld → Datei **`konfig/flak/<name>.json`** über den Dev-Server
  (`vite.config.js`, `/api/flak-konfig`), Liste + Laden (inkl. v0). **Die KI liest Nutzer-Konfigs direkt aus diesem Ordner.**
  (2) **Viel weitere Streuung:** Gesamtregler **„Streuung gesamt ×“** (`faktor` 0,5–3) skaliert alle Sim-Streuungen und
  Räume; neue Standards Sperr 120/80, Zuschlag 340, Ziel 320; Waffen-Deckel 0,6/0,8 (bis 1,0/0,9), Sperr-Schutz für
  versetzte Granaten, Zenit-Bremse, Leuchtspur-Kugel ≤ 0,10·d; Zusatz-Explosionen bis 120 m (zusatzWeite 0,5–6).
  Median fern: Sperr 269 m (vorher 164), Ziel 227 m (vorher 103); faktor 3 → Sperr ~410–550 m. Balance (3 Startwerte):
  Sperr 44–45 Abschüsse / 50–64 % Vorstöße, Ziel 22–26 / 36–57 % (knapp unter Ziel, gemeinsamer Panzer 0,13).
  Protokoll `…/2026-11-19-runde12.md`.
- **Runde 13 (2026-11-21, Schnellrunde ohne Besprechung auf Nutzerwunsch, lokal committet):** „Explosionen mehr zu sehen,
  viel weniger Rauch“ → Grafik-Standards Rauch-Deckkraft 0,7 → 0,3 (Regler ab 0,05), Rauch-Lebensdauer 1 → 0,6, Glutdauer
  1 → 1,6, neuer Regler **„Explosion: Helligkeit“** (explosionHell 0,5–3, Standard 1,8; Kern-Budget 16 → 28 × hell);
  **Taste T / Knopf „Leuchtspur dauerhaft“** (grafik.regler.spurImmer, nur Optik, wird in der Konfig mitgespeichert).
  Browser: weiße Pixel 0,15 ‰, Bildzeit 0,4 ms, 68 Spuren mit T. Keine Sim-Änderung.
- **Runde 14 (2026-11-21, mit Team, gepusht 2026-11-22): Startmenü + Gefechtstest.** `index.html` = Startmenü
  (Gefechtstest · Flak-Labor · Freiflug; Freiflug jetzt `freiflug.html`; Esc = zurück). **Gefechtstest** `gefecht.html`:
  Bollwerk fliegen (Steuerung wie Freiflug), 14 Flak-Türme (10 neue PDC, ids 7–16, oben/unten; `rumpfSperre()`), Turm-KI
  im Schiffsrahmen (Killzone 900/1000), Angreifer-KI `src/sim/ki/angreifer.js` (Kanonenboote in Rotten, Wellen 4/6/8,
  Autokanone mit grüner Spur, Schaden am Rumpf). Sim-Welt `src/sim/gefecht.js` (Schiff → Angreifer → Rahmen → KI → Flak),
  Flak am Schiff über `flak.setzeRahmen()`. Konfig **T1 = Standard**, Füll-Flak nur bis 0,5 s nach dem letzten Schuss
  (kein Rauch bei Feuer halt). Tasten im Gefecht: Leertaste Flak frei/halt, 1/2 Modus, L Leuchtspur, N Neustart.
  Balance: ~12 Abschüsse/min, Schiff −6 … −9 % Rumpf/min (3 min Kurvenflug: 35 Abschüsse, −19 %). Protokoll `…/2026-11-21-runde14.md`.
  Aufräumen offen: alte Ordner `Schwarmfront-wt/r14-schiffbauer` und `r14-schatten` (gesperrt von Vite-Servern 5191–5193 eines Agenten).
- **Nächster Schritt:** Nutzer speichert seine Lieblings-Konfig → aus `konfig/flak/` lesen, als neue Standardwerte in die
  Tabellen übernehmen (STREU_REGLER, WAFFEN_REGLER, GRAFIK_REGLER), Balance nachmessen (labor8.mjs-Muster, 3 Startwerte).
  Offen: Feuerrate als Hebel für dichtere Sättigung; Station unten links verdeckt die linken Türme; Zielfeuer-Balance
  (getrennte Splitter fern/nah wäre Code); Rauch-Größe 2 = weiße Flächen. Stellschrauben: `FLAK.sorte`,
  `DROHNEN.vorstoss.panzer` 0,13 (steil!). Offen (Kann): Schadensskala, Turmteile 30 Draw-Calls.
- **Weg ins Spiel (nicht beauftragt):** Lafetten aus `SCHIFFSDATEN.<typ>.tuerme` ableiten (Turm-Rahmen ≠ Welt-Rahmen
  am fahrenden Schiff), Flak + Turm-KI in `welt.schritt`, Drohnen-Modell (Schiffbauer) statt Platzhalter, Schwarm-KI v1.

## Stand (2026-11-15, nach Runde 5) — historisch, Freiflug-Grundlage
- **Spielbar:** Einzelspieler-Steuer-Station. Bollwerk (Hauptschiff, ~255 m) und Ambos (~150 m, Taste V) fliegen durch
  ein Asteroidenfeld vor einem Gasriesen. Schubhebel, Nachbrenner, Trägheitsdämpfer, 3 Kameras.
- **Simulation** (`src/sim/`, grafikfrei, fester 60-Hz-Schritt, Gleichlauf getestet): Welt (Schiff → Kollision),
  Flugwerte je Schiff, Kollision mit Abprall + Rumpfschaden, Wrack bei 0 %, Schiffsdaten (Rumpf, 11 Türme mit Typ
  flak/schwer, Mündungen, Drehgrenzen, Kollisionskugeln), Asteroidenfeld, Zufall mit Startwert.
- **Grafik:** Weltraum (Nebel, 14 000 Sterne, Sonne, Gasriese, Raumstaub), zwei Schiffe aus Code mit Rumpftexturen,
  Triebwerksglut, Steuerdüsen, Positionslichtern; Türme gegliedert (Sockel → Drehkranz → Wiege → Rohre → Mündungen),
  bündig gemessen. ~2,9 ms/Bild (RTX 4050).
- **HUD:** Fahrt, Schubhebel, Dämpfer, Nachbrenner, Drift, Rumpf %; Meldungen bei Kollision/Wrack; Hilfe klappt nach 10 s ein.
- `npm test`: alles grün (Messflüge je Schiff, Kollision, Gleichlauf, Turm-Spaltmaß, Feld, Import-Regel).

## Nutzerregeln und Vorlieben
- **Mit Team arbeiten**; Testrunden max. 3 Minuten, max. 3 pro Runde, Nutzer vor/nach jeder Testrunde informieren.
- Commit lokal ok, **Push nur auf Wunsch**.
- **Ambos-Design gesichert** („hat was von einem U-Boot“): Form nicht ohne Rückfrage ändern.
- Vorbilder (z. B. Pegasus-Blueprints) **nur als Stil, nie nachbauen** — „abgewandelt, damit keine Lizenzen verletzt werden“.
- Mag kompakte, kantige, geschlossene Rümpfe; runde Anbauten (Tanks) und Ausleger mochte er nicht.
- Tempo eher langsam (Runde 1 „viel zu schnell“), Raumstaub dezent, Triebwerksglut nicht grell.

## Nutzer-Entscheidungen (Runde 4, gelten)
Türme v1 schießen **automatisch** (KI) · **Flak + schwere Geschütze** · Gegner **Robot-/Drohnenschwarm** (keine Aliens;
unbemannt, mechanisch, rotes Sensorauge) · Schaden erst nur **Gesamt-HP** · weniger Drift + Tempolimit (✅ R5) ·
Asteroiden abprallen + Schaden (✅ R5) · Ambos nur Turm-/Nummernhöhe korrigieren (✅ R5).

## Plan aus Runde 5 (historisch — Waffen v1 ist mit Runde 6–14 umgesetzt)
- **Waffentechniker:** `src/sim/waffen/` (Turmwerte Flak/schwer, Drehen mit Grenzen, Geschoss-Pool, Treffertest Strecke
  gegen Kugel, Schaden, Feuersperre gegen eigenen Rumpf, **Zieldrohne** zum Messen), `src/grafik/waffen/` (Rohre drehen,
  Leuchtspur, Mündungsblitz, Flak-Wolke).
- **KI-Beauftragter:** `src/sim/ki/` Turm-Zielsuche (Gewichte, Verteilung höchstens 2 Türme pro Ziel, Vorhalt über
  Abfang-Gleichung, Feuerfreigabe).
- Schnittstelle (R4 abgestimmt): KI → je Turm `{ turmId, zielId, punkt (Welt, mit Vorhalt), feuer, toleranz }`;
  Waffen → `{ id, imBereich, ausgerichtet, bereit, gesperrt, v0, reichweite }` + Treffer-Ereignisse.
  Reihenfolge in `welt.schritt`: Schiff → Kollision → (Drohnen-KI) → Turm-KI → Waffen → Treffer.
- Lichtsetzer-Budget: Effekte als Vorrat + Instanzen, `depthTest` an, keine Lichter pro Treffer, ≤ +10 Draw-Calls.
- Danach **Runde 7:** Drohnen-Modell (Schiffbauer) + Schwarm-KI v1 (6 Drohnen, 2 Ketten, angekündigte Angriffe).
- Später: Stationen-Bildschirme, Koop übers Netz (Netz-Architekt), Maschinen-Station mit Teilschaden.

## Offen / nicht geprüft
- **Fluggefühl, Kollision und Türme vom Nutzer noch nicht selbst getestet** (Pane meist verdeckt → keine verlässlichen
  Sichtbilder; geprüft per Messflug und Strahltest).
- Ambos „07“ wurde zusätzlich ~3 m zur Mitte verschoben (hing über der Kante) — Nutzer informiert, keine Rückmeldung.
- Kann: Kollisions-Grobtest nutzt Lage vor dem Herausschieben (1 Schritt Überlappung möglich); Stoß ohne Drehimpuls;
  Schatten-Einrasten im Welt- statt Licht-Raum (Kantenflimmern im Flug möglich); Sonne HDR 40 > Regel 30;
  Bugturm-Sockel Bollwerk hinten 1,56 m versenkt; 404 in der Konsole (vermutlich favicon).
- Bollwerk-Kopf wirkt in der Draufsicht etwas kurz (Feinschliff nach Nutzer-Urteil).

## Hinweise für die Arbeit
- Testhilfen Gefecht/Labor (verdecktes Pane: requestAnimationFrame läuft nicht): `spiel.bilder(n, befehl)` rechnet ganze
  Bilder, `spiel.taste(code)`, `spiel.gefecht.zaehler`, `spiel.angreifer.welle`, `spiel.flak.tuerme[i]` (Modell dazu:
  `spiel.gefecht.lafetten[i].id`), `spiel.regler.setze/konfig/standard()` (Labor), `spiel.bildzeit(n)`.
- Bauaufträge: Skripte nur ins Scratchpad, **keine Dev-Server starten bzw. eigene Prozesse am Ende beenden**.
- Testhilfen Freiflug: `spiel.ansicht(name)` (heck, seite, oben, unten, bug, weit — friert ein), `spiel.standbildWeg()`,
  `spiel.takt(n, befehl)` (rechnet die ganze Sim-Welt), `spiel.kamera.setzeFrei(gier, nick, abstand)`,
  `spiel.waehleSchiff(i)`, `spiel.welt`, `spiel.bildzeit(n)`, `spiel.befehlErsatz = {hebel: 1, …}`.
- Verdecktes Fenster: Screenshots zweimal versuchen, Bild kann veraltet/gekachelt sein → lieber mit Zahlen prüfen.
- Doku mit Backticks **nur mit Write/Edit** schreiben (Shell-Heredoc/`node -e` verschluckt sie).
- Experten in Worktrees `../Schwarmfront-wt/<rolle>` (Branch `runde<N>/<rolle>`); Frühwarnung und Bauauftrag per
  SendMessage an denselben Agenten (Kontext bleibt).

## Verlauf
- **Runde 26** (2026-11-28, Schnellrunde): Menü-Rücksprung abgesichert, Tafeln auf den Pult-Schirmen, Navigationsmodus R.
- **Runde 25** (2026-11-28, mit Team + neuer Setbauer): Stationen nah am Tisch, großer Schirm, schlichte Pulte, Schilder,
  Ziel-Priorität, Schub am Tisch, A/D um den Tisch, Zoom, Wackeln, Funken/Rauch/Flackern bei Treffern.
- **Runde 24** (2026-11-28, mit Team): begehbare Brücke (Laufen, Alt-Umsehen, Posten mit E), Lagetisch mit Wegpunkten
  (Deadlock-Bedienung fortlaufend, Bahnvorhersage), Navigator fährt die Route oder Ruder von Hand.
- **Runde 23** (2026-11-28, mit Team): Silberlanze, Gatling, Hauptbatterie, Panzerboot, CIC.
- **Runde 22** (2026-11-28, mit Team, Pflege): Stirnkanten am Umriss, dichte Träger, Neustart = frisch, Maus-Prüfung R21.
- **Runde 21** (2026-11-28, mit Team): 6 Nutzerpunkte — Punkt in Ansichten klein, Neu anfangen, Form im Gefecht, Fase/Rundung
  an Kanten + Seitenpfeile in gerader Ansicht, Verschieben per Ziehen (Push/Pull am Pfeil), Hintergrund Weltall/Studio.
- **Runde 20** (2026-11-26, mit Team): Schiffsgenerator in der Form-Werkstatt (Seed, Würfeln, 6 Regler, 3 Klassen,
  Favoriten), v2 nach Spieltest mit Klassencharakter und Seed-Grundmustern; Kamera einpassen, Spiegelebenen mitwachsend.
- **Runde 19** (2026-11-26, mit Team): Geschütze + Antriebe in der Werkstatt, Flugtauglichkeit, Probeflug im Freiflug.
- **Runde 18** (2026-11-26, mit Team): Bedienung „Anfassen statt Einstellen“ (Push/Pull, Setzen auf Flächen, Leiste).
- **Runde 15–17** (2026-11-22): Werft-Baukasten, Form-Werkstatt (CSG), Skizze/Punkte/Spiegeln/Ansichtswürfel.
- **Runde 14** (2026-11-21, mit Team): Startmenü, Gefechtstest (Bollwerk + 14 Flak-Türme gegen Angreifer-KI, Flak am
  Schiff), Konfig T1 als Standard, kein Rauch bei Feuer halt. Protokoll `…/2026-11-21-runde14.md`.
- **Runde 13** (2026-11-21, Schnellrunde ohne Team auf Nutzerwunsch): mehr Glut, weniger Rauch, Taste T Leuchtspur dauerhaft.
- **Runde 12** (2026-11-19, mit Team): Konfig speichern unter Namen (konfig/flak/), Gesamtregler Streuung ×, große
  Standards, Sperr-Schutz, Zenit-Bremse, Balance.
- **Runde 11** (2026-11-16, mit Team): Reglerfeld mit 15 Schiebereglern (Streuung, Waffen-Grenzen, Optik inkl. Füll-Flak),
  Konfig kopieren/merken. — Runde 11–14 gepusht 2026-11-22.
- **Runde 10** (2026-11-16, mit Team): Sättigungsfeuer — Räume mit 3 Tiefenlagen, Streu-Ellipsoid, 4 Zusatz-Explosionen,
  Glut-Budget, Balance mit 3 Startwerten. Gepusht e22a475 (mit R8+R9).
- **Runde 9** (Nutzer-Rückmeldung zu R8, mit Team): Streukugel 60 m, Zusatz-Explosionen, Standard 1100 m/s, Sperrkästen
  auf den Drohnengruppen, Balance bei 1100. Lokal committet.
- **Runde 8** (Nutzer-Rückmeldung zu R7, mit Team): Streukugel + Flächenschaden statt Annäherungszünder, v0-Stufen
  620–1100 umschaltbar, Bedienfeld mit Tastenknöpfen, kleinere Leuchtspur, weniger Mündungsrauch. Lokal committet.
- **Runde 7** (Nutzer-Rückmeldung Flak-Labor, mit Team): große Wolken, Schirm folgt, Leuchtspur nur im Nahbereich,
  Vorstöße. Gepusht 75b6470.
- **Runde 6** (Flak-Labor, mit Team): Demo-Seite `flak.html` mit Sperr- und Zielfeuer, Zieldrohnen, Splitterwolke,
  Nachbar-Sperre. Protokoll `.claude/team/protokolle/2026-11-15-runde6.md`. Gepusht 75b6470.
- **Runde 5** (Fundament, mit Team): Sim-Welt, Schiffsdaten/Türme/Feld in der Sim, Kollision + HP, Drift/Tempo, Ambos wendiger,
  Türme gegliedert und bündig. Protokoll `.claude/team/protokolle/2026-11-15-runde5.md`. Gepusht.
- **Runde 4:** Team eingerichtet (9 Rollen, neu Waffentechniker + KI-Beauftragter), Bestandsaufnahme, Nutzer-Entscheidungen.
  Protokoll `…/2026-11-15-runde4.md`.
- **Runde 3:** Bollwerk ohne runde Hecktanks, Hangars direkt an der Hülle.
- **Runde 2:** Sterne schienen durchs Schiff (behoben), −60 % Staub, Tempo auf ~40 %; Ambos gesichert; Bollwerk nach
  Pegasus-Muster abgewandelt; V wechselt Schiff.
- **Runde 1:** Weltraum, Fregatte Ambos, Schubhebel-Flugmodell (ohne Team gebaut).
