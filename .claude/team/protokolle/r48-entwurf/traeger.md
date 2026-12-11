# R48 Entwurf — TR-30 neu: flach, geschwungen, Kanzel in der Rumpfstufe (Schiffbauer, 2026-12-11)

Skizzen: `variante-a.svg` · `variante-b.svg` · `variante-c.svg` (je Draufsicht, Seite, Querschnitte, Blick aus der Kanzel) ·
`vergleich.svg` (alle drei + alter TR-30 „Warte“, gleicher Maßstab). Maße in Metern, Schiff lokal: +Z Bug, +X Backbord, +Y oben.

**Wie entstanden:** Jede Variante liegt als **grobe Formdatei** vor (`werkzeug/varianten.mjs`, nur Körper und Bauteile im
Format von `beispiele.js`), und alle Zahlen und Skizzen sind aus ihr **gemessen**: Masse/Schub/Schwerpunkt mit `flugwerte`,
Geschütz-Prüfung mit `pruefeSchiff`, Kugeln mit `formKugeln`, Sicht per Strahl gegen `punktInForm`. Die Umrisse in den
SVGs sind die echten Projektionen dieser Körper (`werkzeug/svg.mjs`, neu erzeugen: `node werkzeug/svg.mjs`). Es ist
also gezeigt, dass jede Variante mit dem vorhandenen Formsystem baubar ist. Für den Bau fehlen noch Feinheiten (Platten,
Nähte, Kanzelkörper, Glas, Steuerdüsen-Feinlage).

**Stil (E-005):** Übernommen ist nur die Richtung „flach, geschwungen, weiche Übergänge, breite Flanken“. Kein Schiff
aus Film oder Serie ist nachgebaut. Der Grundton bleibt industriell: Panzerplattenbänder entlang der Stufenkante,
Quernähte über das Deck, Warnrahmen an Graben, Schächten und Mäulern, Kühlrippen am Triebwerksheck, dunkle Kanzelwangen.
„Geschwungen“ heißt hier: runde Querschnitte (Eck-Radien bis zur halben Höhe oder eigene Linsenumrisse), Draufsicht aus
Bögen statt Geraden und eine Stufe, die im Grundriss als Bogen nach hinten zu den Flanken ausläuft.

## Was das Formsystem dafür kann (geprüft in `form.js`)

| Werkzeug | Kann | Grenze |
|---|---|---|
| `ecken: [{ r }]` je Spant (R21) | Eck-Radius in Metern je Ecke → oben flaches Deck mit runder Kante, unten runder Bauch | Radius ≤ halbe Höhe (Kappung `m − 0,03`) |
| eigener Umriss `p` (R17, 3–64 Punkte) | beliebiger Querschnitt: Linse, Kuppel mit Lippe | alle Spanten gleich viele Punkte; `ecken`/Fase gelten dann nicht; `LANG`/`LANG_E` kennen `p` nicht |
| b, x, y je Spant | Draufsicht und Seitenlinie aus Bögen (Spanten alle 5–40 m) | höchstens **24 Spanten je Körper** (`normalisiere` schneidet still ab) |
| Draw-Calls | Rundung kostet **keine** Draw-Calls (ein Netz je Material) | kostet Dreiecke (32 Punkte × Abschnitte × 2) und CSG-Zeit |

## Gemeinsam für alle drei

- **Länge 480 m** (Bug z +250 … Heck z −230), Rolle wie bisher: Träger mit Startbahn/Hangars, **34 Türme** (4 Hauptbatterie,
  10 Flak, 12 PDC, 4 Zerleger, 4 Schrot), **16 × L-Triebwerk** in 2 Reihen × 8 (x ±5,5 / 16,5 / 27,5 / 38,5), Reihen
  **symmetrisch um die gemessene Schwerpunkthöhe** (± 5,5 m), 8 Steuerdüsen-Blöcke vorn/hinten.
- **Kanzel** (Schnittstelle R48): Außenkasten 34 × 26 × 7 m (y Boden −1 … +6), Glasfront an der Vorderkante, Anker = Boden-Mitte,
  Glasmitte 11 m vor dem Anker. **Deck vor dem Glas liegt bei allen drei 7 m unter dem Kanzelboden** (gefordert ≥ 6).
  Das Dach der Kanzel ist bündig mit dem Achterdeck: kein Turm, keine Kanzel auf Stelzen. Die Kanzel ist die Stirn der Stufe.
- **Sicht (gerechnet):** Kapitänsauge 2,3 m über dem Boden, 5 m hinter der Glasmitte, Glas als Bogen (Sehne 26 m, Stich 4,5 m,
  0,1 … 4,5 m über dem Boden). Über die Glas-Unterkante geht der Blick **23,7° nach unten** (gefordert ≥ 16°). Auf der
  Mittellinie ist das Deck bei allen drei **ab 16 m vor dem Glas** sichtbar. Nichts steht in dieser Sichtlinie: vor dem
  Glas ist im Streifen ±20 m bis 60 m voraus kein Turm.
- **Flugprüfung (grob):** alle drei **0 Fehler, 0 Warnungen** (auch Geschütz-Prüfung: schräg, zu dicht, im Rumpf).
- **Draw-Calls:** ≈ **300–310** bei allen drei (alter TR-30 gemessen 305 in node). Es gibt gleich viele Türme, ein
  Triebwerk mehr, und die Kanzelgruppe ersetzt den Turmkopf. Die Rundungen ändern daran nichts. Unterschiede gibt es bei
  Dreiecken und Verschweiß-Zeit (siehe je Variante).

## Variante A — TR-30 „Woge“

**Idee:** Ein flacher Linsenrumpf, in der Draufsicht ein Tropfen mit runden Wulstflanken. Im hinteren Drittel schwillt
der Rücken als weiche Welle 13 m an. Die Kanzel sitzt im Wellenkamm, und die Stufe läuft im Bogen nach hinten zu den Flanken aus.

| Maß | Wert |
|---|---|
| Länge · Breite · Höhe | 480 · **128** · 39 m (y −16 … +23) |
| Vordeck · Achterdeck (Woge) | y +10 · y +23 |
| Querschnitt | Rumpf: oben Radius 10 m (Deckkante), unten Radius bis 13 m (runder Bauch); Woge: Radius 3–10 m |
| Masse · Beschleunigung | 121,3 kt · **1,68 m/s²** (Schwerpunkt y +0,3 → Triebwerksreihen y +5,8 / −5,2) |

- **Stufe + Kanzel:** Die Woge ist ein eigener Körper. Er beginnt an der Kanzel mit 40 m Breite und wird nach hinten breiter
  (−46: 58, −53: 72, −62: 88, −74: 104, −90: 116 m). In der Draufsicht ist das ein runder Bug, der nach hinten in die Flanken
  ausläuft. Die Stirnkante über dem Glas ist abgerundet (Spanten −40/−41/−42,5).
  **Anker `[0, 17, −51]`**, Glasmitte z −40, Kanzelkasten z −64 … −38, y 16 … 23.
- **Sicht:** **84 %** des Vordecks (250 von 296 Zellen à 10 m), 48 % der ganzen Oberseite. Zu sehen sind der Startgraben
  in voller Länge gerade voraus, beide Hauptbatterien, Flak und PDC des Vordecks, Schrot am Bug und die runden Flanken.
  Nicht zu sehen sind das Achterdeck, die Mäuler der Seitenhangars (sie liegen in der Flanke) und die Unterseite.
- **Türme:** Hauptbatterie Vordeck x ±30, z +150 · Kiel x ±26, z +100 — Flak Vordeck x ±48, z +70 · Woge x ±46, z −110 und
  x ±40, z −185 · unten x ±30, z +20/−120 — PDC oben x ±42 z +130, x ±52 z +10, x ±44 z −150 · unten x ±40 z +140, x ±46 z −20,
  x ±44 z −175 — Zerleger Woge x ±24, z −150 · unten x ±22, z −150 — Schrot **Woge hinter der Kanzel (0, −74)** als
  Kanzelschutz, Bug x ±20, z +212, unten (0, −60). Alle Türme stehen auf der flachen Zone (Rumpf |x| ≤ 54, Woge |x| ≤ 48),
  die Neigung ist ≤ 6°.
- **Hangars:** Startgraben 26 × 9 m im Vordeck (z −12 … +200) mit Bugtunnel, dazu je ein Seitenhangar in der Wulstflanke
  (x ±56, z −50 … +30, Maul seitlich).
- **Kosten:** Dreiecke: 2 Rumpfkörper mit je 12 Spanten (+ Zwischenspanten) ≈ wie der alte TR-30. Kugeln heute 22
  (r ≤ 48 m, **Überstand bis 42 m** über dem Deck), siehe Frühwarnung 5.
- **Risiken:** Die Stirn der Woge muss im Grundriss dem Glasbogen folgen (sonst stehen die Glasenden hinter Wangen). Der
  Startgraben beginnt nur 28 m vor dem Glas, seine Wände dürfen nicht in den Nahblick ragen.
- **Aufwand:** Schiff **M** (nur bekannte Körper mit `ecken`), Test **S** (Vorlage `warte.mjs`), Kugeln-Flachmodus **S–M**.

## Variante B — TR-30 „Schwinge“

**Idee:** Ein einziger flacher Linsenkörper mit dicker Mitte und dünnen, runden Rändern; die Spitzen sind nach hinten
gezogen. Ab der Kanzel läuft ein breiter Rückengrat zum Heck. Zwei flache Startschächte öffnen sich in der Vorderkante.
Das ist die Variante, die am wenigsten nach „Schiff“ aussieht.

| Maß | Wert |
|---|---|
| Länge · Breite · Höhe | 480 · **196** · 40 m (Linse ±11, Kielwulst bis −16, Grat bis +24) |
| Vordeck (Linsenmitte) · Grat | y +11 · y +24 |
| Querschnitt | eigener Umriss `p`: Superellipse quer 1,6 / hoch 2,2 (32 Punkte) → Mitte dick, Rand ≈ 1–2 m rund |
| Masse · Beschleunigung | 120,3 kt · **1,69 m/s²** (Schwerpunkt y +1,2 → Reihen y +6,7 / −4,3) |

- **Stufe + Kanzel:** Der Grat beginnt 40 m breit an der Kanzel und ist bei z −95 schon 84 m breit. **Anker `[0, 18, −71]`**,
  Glasmitte z −60.
- **Sicht:** **74 %** des Vordecks (294 von 398 Zellen), 42 % der ganzen Oberseite. Zu sehen ist die vordere Schwinge bis zu
  den dünnen Rändern, beide Startschächte, die Hauptbatterien und die Flügel-Flak. Nicht zu sehen sind die Flügelspitzen
  (sie liegen hinter der Kanzel), der Grat und die Unterseite.
- **Türme:** nur im inneren Bereich (|x| ≤ 64, Neigung ≤ 7°), weil die Linse nach außen abfällt. Hauptbatterie x ±30
  z +110 / unten z +90 — Flak x ±50 z +20, x ±56 z −100, Grat x ±26 z −190 · unten x ±50 z 0, x ±56 z −110 — PDC x ±30
  z +160, x ±58 z −150, x ±54 z −40 (unten gleich, nur der letzte bei z −50) — Zerleger Grat x ±24 z −140 · unten x ±40 z −180 — Schrot Grat
  (0, −94), Bug x ±12 z +222, unten (0, +60).
- **Hangars:** zwei Schächte 22 × 8 m bei x ±44, z +40 … +225. Sie brechen in der dünnen Vorderkante oben durch, sodass
  offene Mäuler entstehen.
- **Kosten:** Ein großer `p`-Körper mit 14 Spanten, wenige Körper, also wenige Dreiecke. **Kugeln: heute nur 10–16 Kugeln mit
  r bis 72 m, Überstand bis 67 m über der Linse.** Schüsse und Felsen prallen dann weit über dem Flügel ab. Das ist das
  größte Bau-Risiko.
- **Risiken:** `LANG`/`LANG_E` interpolieren keine Umrisse `p` (neue Hilfe nötig). An den dünnen Rändern mit Schächten
  drohen CSG-Splitter. Mit 196 m Breite ist B ein großes Ziel und braucht einen größeren Schattenradius. Wenig flache
  Fläche für Türme.
- **Aufwand:** Schiff **L** (Umriss-Körper, Ränder dicht verschweißen), Kugeln **M** (Flachmodus reicht hier nicht ganz:
  Deckung 97,9 %), Test **S**.

## Variante C — TR-30 „Harnisch“

**Idee:** Unten liegt eine flache, runde Unterschale; ihr Vorderteil ist ein offenes Startdeck mit zwei Bahnen. Darüber liegt
hinten eine gewölbte Panzerschale, die seitlich 21 m übersteht. Die Kanzel sitzt in der Stirn der Schale, links und rechts
davon die Hangarmäuler. Der Kapitän blickt über das ganze Startdeck.

| Maß | Wert |
|---|---|
| Länge · Breite · Höhe | 480 · **152** (Schale; Unterschale 110) · 40 m (y −16 … +24) |
| Startdeck · Schalenscheitel | y +6 · y +24 |
| Querschnitt | Unterschale: oben Radius 4 m, unten Radius bis 11 m · Schale: eigener Umriss `p` „Kuppel“ (oben Superellipse 3–4, unten flach, Lippe ≈ 1,5 m) |
| Masse · Beschleunigung | 117,3 kt · **1,73 m/s²** (Schwerpunkt y +1,8 → Reihen y +7,3 / −3,7) |

- **Stufe + Kanzel:** Die Schale beginnt an der Kanzel 46 m breit und kastiger (Exponent 4, damit die Kanzelecken
  hineinpassen). Nach hinten wird sie runder und breiter (−18: 110, −55: 146 m). **Anker `[0, 13, −1]`**, Glasmitte z +10.
- **Sicht:** **88 %** des Startdecks (176 von 199 Zellen), aber nur 33 % der ganzen Oberseite (die Kanzel steht weiter vorn,
  das Vordeck ist 240 m lang). Zu sehen sind das ganze Startdeck mit beiden Bahnen und die Jäger beim Ausrollen. Nicht zu
  sehen sind die Hangarmäuler selbst (neben der Kanzel), die Schale und die Unterseite.
- **Türme:** Hauptbatterie Startdeck x ±30 z +170 · unten x ±26 z +110 — Flak x ±40 z +110, Schale x ±32 z −95 und x ±30
  z −190 · unten x ±30 z +30/−110 — PDC x ±44 z +60, Schale x ±44 z −130 und x ±36 z −45 · unten x ±30 z +150 und **unter
  der überstehenden Schalenlippe** x ±66 z −60/−150 — Zerleger Schale x ±22 z −150 · unten x ±20 z −160 — Schrot Schale
  hinter der Kanzel (0, −30), Bug x ±14 z +222, unten (0, +60). Auf der Kuppel stehen Türme nur bei |x| ≤ 45.
- **Hangars:** zwei Tunnel 22 × 7 m bei x ±40 unter der Schale, Mäuler in der geschwungenen Stirn; zwei Bahnen (0,6 m Rinne,
  Warnfarbe) laufen von den Mäulern zum Bug zusammen.
- **Kosten:** Die Schale überdeckt 240 m × 150 m Unterschale und gibt damit die meisten Schnittkanten der drei Varianten
  (Verschweißen voraussichtlich +20–30 % Zeit). Kugeln heute 20 (r ≤ 55 m, Überstand bis 46 m).
- **Risiken:** **In der Seitenansicht liest sich C am ehesten wieder als „Flugdeck + Aufbau“**, also als klassischer Träger.
  Der Tunnelboden liegt genau auf der Deckebene (deckungsgleiche Flächen, CSG) → 0,5 m tiefer legen. Die dünne Schalenlippe
  braucht eine Mindestdicke.
- **Aufwand:** Schiff **M–L** (Kuppel-Umriss, Überhang), Test **S**.

## Empfehlung

**Variante A „Woge“.** Sie setzt die Nutzerwahl „Stufe im Rumpf, geschwungen“ am direktesten um: Der Rumpf hebt sich in
einer einzigen weichen Welle, und die Kanzel liegt als Stirn darin. Sie braucht nur bekannte Körper mit Eck-Radien und
keine eigenen Umrisse. Die Sicht ist mit 84 % des Vordecks gut, der Startgraben liegt mitten im Blick, die Flugwerte
passen, und das Bau-Risiko ist das kleinste.
**B „Schwinge“** ist der mutigste Bruch mit „Seeschiff“ und am stärksten flach und geschwungen. Sie kostet aber deutlich
mehr: Kugeln, Umriss-Körper, dünne Ränder und wenig Platz für Türme. Sie lohnt sich, wenn dem Nutzer A noch zu sehr nach
„Schiff“ aussieht. **C** hat den besten Blick aufs Startdeck, ist in der Seite aber am nächsten an einem klassischen Träger.

## Frühwarnung für den Bau (Stolperfallen)

1. **Kanzelausschnitt:** Ein Minus-Kasten für die Kanzel (34 × 26 × 7 m) muss vorn 0,5–1 m über die Stufenstirn
   hinausgehen (keine deckungsgleichen Flächen). Dach, Wangen und Glasrahmen sind eigene Körper mit `teil: 'kopf'`. Die
   Stirn der Stufe muss im **Grundriss dem Glasbogen folgen** (Stich ≈ 4,5 m), sonst stehen die Glasenden hinter Rumpf.
2. **`modell.turmkopf`** = Kanzeldach + Glasrahmen + Wangen (Glasblick blendet sie aus). Die Woge (Schale, Grat) selbst
   ist **nicht** `kopf`, sonst verschwindet beim Blick nach hinten das halbe Schiff. Prüfen: aus dem Glasblick-Auge keine
   Rumpffläche näher als die Kamera-near-Ebene (Setbauer nennt den Wert).
3. **Spanten ≤ 24 je Körper nach `LANG`:** Zwischenspanten alle 20–30 m (Lernbuch R39) plus 12 Stützstellen ergeben mehr
   als 24, und `normalisiere` schneidet dann still ab. Lange Rümpfe in Vor- und Achterschiff teilen (1 m überlappend) und
   die Spantzahl im Test zählen. Für `p`-Körper (B, C) braucht es ein `LANG_P` (Umriss linear mitmischen).
4. **Masse:** Überlappende Plus-Körper zählen **doppelt** (Masse je Körper). Gemessen bei A: Woge-Unterkante y 5 → 9
   ergab 6 kt weniger, Beschleunigung 1,59 → 1,68. Überlappungen ≤ 1 m halten, sonst droht `zu_schwach` (Grenze 1,5).
   Triebwerke erst nach allem anderen setzen, Reihen symmetrisch um die gemessene Schwerpunkthöhe (R20).
5. **Kugeln (`kugeln.js`, meine Datei):** Bei flachen, breiten Rümpfen startet die Zellgröße bei der halben Breite
   (`t = max(Höhe, Breite/2)`), deshalb werden die Kugeln riesig. Gemessen mit Kanzel als `kopf`, heute → Versuch „t ab
   Höhe, max. 64 Kugeln“:
   | | heute | Versuch flach |
   |---|---|---|
   | A | 22 Kugeln, r ≤ 48, Überstand 42 m | 56 Kugeln, r ≤ 31, Überstand 25 m, Deckung 100 % |
   | B | 16 Kugeln, r ≤ 72, Überstand 67 m | 62 Kugeln, r ≤ 34, Überstand 31 m, Deckung **97,9 %** |
   | C | 20 Kugeln, r ≤ 55, Überstand 46 m | 54 Kugeln, r ≤ 33, Überstand 22 m, Deckung 100 % |

   Vorschlag: Der Flachmodus gilt nur für Formen mit `bruecke` (alte Formen bleiben bitgleich), dazu `MAX_KUGELN` 64.
   Mehr Kugeln kosten Kollisionsrechnung (Prüfer misst den Gefecht-Schritt ≤ 1 ms). Selbst dann bleiben 20–30 m Überstand.
   Bei B sollte das Flugsystem prüfen, ob ein Höhenfeld-Treffertest nötig ist.
6. **Türme auf Rundungen:** Turmplätze nur auf der flachen Zone (A Rumpf |x| ≤ 54, Woge ≤ 48; B ≤ 64; C ≤ 45). Zuerst
   die Plätze festlegen, dann die Radien (Lernbuch R23). Danach `zentrale.mjs` laufen lassen (Schadenszonen, R41) und
   Gefecht 40 s ohne stumme Türme.
7. **Sichttest** wie `warte.mjs`: Strahlen aus dem Kapitäns- und dem Navigatorauge durch die **echte** Glasfront treffen vor
   dem Glas nur Deck und Türme ab 16 m. Die Brüstung begrenzt den Blick (R47: 14° statt 16°), deshalb die echten Augpunkte
   des Setbauers nehmen.
8. **Anker-Verschiebung:** `formZuSchiff` verschiebt um −Schwerpunkt. Der Anker wird mitverschoben (schon so gebaut), der
   Test prüft „Anker liegt im Kanzelkasten“.
9. **Punkt 5 (Brücke als Bauteil, frei auf der Hülle):** Bei allen drei Varianten ist die Kanzel **Teil der Stufe**. Sie frei
   zu verschieben passt nicht dazu, weil die Stufe mitwandern müsste. PL bitte vorab klären (z. B. „frei verschiebbar nur bei
   Formen ohne Stufe“ oder „Stufe als Teil des Bauteils“).

## Wünsche an andere Rollen

- **Setbauer:** echte Glasgeometrie (Sehne, Stich, Neigung) und Augpunkte (Kapitän, Navigator). Ich habe Stich 4,5 m,
  Auge 5 m hinter der Glasmitte und 2,3 m hoch angenommen. Kanzelboden 1 m über der Kastenunterkante (Kasten y −1 … +6) bestätigen.
- **Waffentechniker:** Ist Schrot auf der Woge/Schale direkt hinter der Kanzel als Kanzelschutz recht? Sperrsektoren der
  Türme hinter der 13-m-Stufe prüfen (Flak/PDC des Vordecks nach hinten).
- **Prüfer:** Kugeln-Deckung für flache Rümpfe in den Test (Oberseite 4-m-Raster, Überstand), Gefecht-Schritt mit 56–64 Kugeln.
- **Lichtsetzer:** bei B Schattenradius für 196 m Breite; spiegelndes Glas in der Stufenstirn im Gegenlicht.
- **PL:** Entscheidung zu Punkt 9 der Frühwarnung und zum Kugeln-Flachmodus (Änderung in `kugeln.js`, alte Formen bitgleich).

## Offene Fragen an den Nutzer

1. **Welche Variante** (A „Woge“, B „Schwinge“, C „Harnisch“)? Mischungen gehen, z. B. A mit der überstehenden Schalenkante
   von C oder A mit den dünnen Linsenrändern von B.
2. **Lage der Kanzel:** A sitzt bei z −40 (60 % des Schiffs liegen davor). Soll sie weiter nach hinten (mehr Deck im Blick,
   aber weiter weg) oder nach vorn?
3. **Breite:** A 128 m, C 152 m, B 196 m (der alte TR-30 hatte 96 m). Ist ein so breites, flaches Schiff gewünscht?

---

# Nachtrag R48 — A „Woge“ aus Teilkörpern: A1 und A2 (Schiffbauer, 2026-12-11)

Nutzer zu A: „sieht immer noch zu sehr wie ein normales Schiff aus … nicht nur 2 große Körper, sondern auch Teilkörper,
die zusammengefügt werden“. Deshalb zwei Kompositionen aus abgesetzten Teilkörpern. Beide haben keine durchgehende Bordwand,
kein Kielprofil und keinen Bug. Die Formsprache bleibt rund, flach und gepfeilt. Ähnlichkeiten mit bekannten Schiffen sind nicht
gewollt (E-005).

Dateien: `variante-a1.svg`, `variante-a2.svg`, `vergleich2.svg` (A alt | A1 | A2). Werkzeug: `werkzeug/varianten2.mjs`,
`analyse2.mjs`, `svg2.mjs`, `ueberlapp.mjs`, `kugeln_flach.mjs`; Aufruf `node werkzeug/svg2.mjs` aus diesem Ordner.

## Kanzelmodul (E-R48-3, gilt für A1 und A2)

- **Eigenes, geschlossenes Bauteil** mit `teil: 'kopf'`, nach den Setbauer-Maßen (Anker = Boden-Mitte, +Z Bug):
  - Außen x ±15,7 · z −11,7 … +10,0 (Front folgt den Glas-Knickpunkten +0,6 m Außenhaut) · y −0,4 … +5,1.
  - Innenraum als Minus: x ±15, z −11 … +5, y 0 … 4,6.
  - Fensterband als Minus: y 0,1 … 4,0.
- **Das Stufenkinn ist ein eigener Körper** darunter: vom Deck bis unter den Kanzelboden, Stirn nach vorn geneigt. Das Modul
  sitzt nur darauf. Es kann also auch ohne Stufe auf einer ebenen Fläche stehen (Werkstatt-Ziehen später).
- **Sichtprüfung mit den echten Werten:**
  - Glaspolygon: Unterkante y 0,1 durch die sieben Facetten-Knickpunkte, Oberkante y 4,0.
  - Kapitänsauge: Anker + (0 | 2,3 | 1,9), also 7,5 m hinter der Glas-Unterkante.
  - Die Glaskante begrenzt den Blick auf 16,3° nach unten (passt zu „16° bindet ≤ 7,7 m“).

## A1 — Kern + Kapselgondeln an Bogenstegen

- **Teilkörper:** 13 Plus und 3 Minus, mit Spiegelkopien 22.
  - Kern: flache Linse, 70 × 22 m, rundum Stadion-Querschnitt, vorn und hinten rund.
  - Hals mit Muffe, daran der Sensorkopf (Scheibe 52 m).
  - Heckmodul an einem eigenen Hals mit Muffe.
  - Woge als Rückenschale, Kinn, Kanzelmodul.
  - Je Seite zwei Kapseln (bei x ±66): vorn die Hangarkapsel, hinten die Triebwerkskapsel. Eine Stange (9 m) verbindet sie.
  - Je Seite zwei gewölbte Bogenstege (Scheitel 8,5 m über der Mitte).
- **Maße:** 480 × 164 m, Höhe 39 m. Kanzelanker [0, 18, −40], Stufe 7 m.
- **Türme:** 34 (4 HB · 10 Flak · 12 PDC · 4 Zerleger · 4 Schrot). Hauptbatterien auf dem Kern-Vorderteil, Flak auf den Kapseln.
- **Hangars:** 2 Mäuler vorn in den Hangarkapseln (18 × 12 m, 60 m tief).
- **Triebwerke:** 16 L, davon 12 im Heckmodul und 4 in den Triebwerkskapseln, in zwei Reihen um SP-y ± 5,5.
- **Gemessen:**

| Wert | A1 |
|---|---|
| Masse | 81,5 kt |
| Beschleunigung | 2,49 m/s² |
| HP nach Masse | ≈ 18,1k |
| pruefeSchiff | 0 Fehler, 0 Warnungen |
| Vordeck sichtbar | 65 % (144 von 221 Zellen) |
| Mittellinie sichtbar ab | 24 m vor dem Glas |
| Kugeln heute | 18, r ≤ 60, Überstand 47 m |
| Kugeln flach | 42, r 36, Überstand 27 m |
| Überlappung | 8 500 m³ = 680 t, überall ≤ 1 m tief (1-m-Raster) |

- **Wirkung:** Von oben ein Kern mit vier Kapseln und Lücken dazwischen. Von der Seite liest sich aber der Kern noch als
  „Rumpf“, und die Kapseln wirken wie Ausleger. Das Prinzip „Mittelrumpf + Ausleger“ hat der TR-20 Hochburg schon.

## A2 — Segmentkette

- **Teilkörper:** 11 Plus und 3 Minus, mit Spiegelkopien 16. Ein flaches, rundes Rückgrat aus vier Gliedern (24 × 14 m, an den
  Modulen 32 × 18 m breite Muffen) verbindet fünf verschieden geformte Module:
  - **Kopf:** Sensorscheibe, 56 m.
  - **S1 „Schwinge“:** zwei gespiegelte, gepfeilte Sichelhälften, 150 m breit, 17 m dick, mit den Hauptbatterien.
  - **S2 „Hangarsegment“:** runde Platte 132 × 22 m mit zwei durchgehenden Startröhren (24 × 11 m) bei x ±38.
  - **Woge:** Kommandomodul 104 m breit, y −6 … +24, mit Kinn und Kanzelmodul davor.
  - **Heckmodul:** flache Scheibe 116 m mit 2 × 8 Triebwerken.
- **Maße:** 480 × 150 m, Höhe 39 m. Kanzelanker [0, 18, −57], Stufe 11 m.
- **Türme:** 34 (4-10-12-4-4).
- **Gemessen:**

| Wert | A2 |
|---|---|
| Masse | 54,7 kt |
| Beschleunigung | 3,72 m/s² |
| HP nach Masse | ≈ 14,7k |
| pruefeSchiff | 0 Fehler, 0 Warnungen |
| Vordeck sichtbar | 70 % (136 von 193 Zellen) |
| Mittellinie sichtbar ab | 33 m vor dem Glas |
| Kugeln heute | 20, r ≤ 53, Überstand 38 m |
| Kugeln flach | 48, r 31, Überstand 22 m |
| Überlappung | 3 635 m³ = 291 t, überall ≤ 1 m tief |

- **Wirkung:** Kein Teil ist länger als 80 m. Von oben eine Kette aus fünf verschiedenen Formen mit sichtbarem Rückgrat
  dazwischen. Von der Seite eine dünne Linie mit Linsen darauf, ohne Rumpfwand.

## Gemeinsam

- **Draw Calls (geschätzt):** wie A, also ≈ 300–310. Mehr Körper erzeugen keine neuen Draw Calls (ein Mesh pro Material),
  sie kosten aber CSG-Zeit: A1 mit 22 Körpern liegt über A2 mit 16. Beide bleiben weit unter dem Limit von 64 Körpern und haben
  höchstens 7 Spanten je Körper.
- **Vergleich mit A alt:** Die 84 % von A alt sind mit dem angenommenen Auge (5 m hinter dem Glas) gemessen. A1 und A2 sind mit
  dem Setbauer-Auge (7,5 m dahinter) gemessen, das ist strenger. Die Zahlen sind deshalb nicht direkt vergleichbar.
- **Aufwand:** M für beide. Es braucht nur Stadion-Spanten mit `ecken` und keine eigenen Umrisse `p`. Bei A2 entsteht die
  Schwinge allein über einen x-Versatz je Spant.

## Empfehlung: A2 „Segmentkette“

- **A2 löst sich am weitesten vom Seeschiff.** Es gibt keinen Körper, der als Rumpf gelesen werden kann, keine Bordwand und
  keinen Kiel, und jedes Modul hat eine eigene Form.
- **A1 bleibt im Kern „Rumpf mit Auslegern“.** Das ist das Prinzip, das der TR-20 schon hat.
- **A2 hat außerdem die bessere Kanzelsicht:** 70 % und 11 m Stufe.

## Frühwarnung zu A1/A2 (zusätzlich zu oben)

1. **Kugeln überbrücken die Lücken.** `kugeln.js` legt Kugeln über das Gesamtvolumen. Bei Teilkörpern mit Lücken treffen dann
   Schüsse den leeren Raum zwischen den Modulen. Das gilt besonders bei A2 zwischen S1 und S2 und bei A1 zwischen Kern und
   Kapseln. **Wunsch:** Kugeln je Plus-Teilkörper bilden, wie bei `teil`. Das ist eine Entscheidung für PL und Programmierer.
2. **Masse/HP:**
   - Weniger Volumen heißt weniger Masse: A2 hat −55 % Masse und −34 % HP gegenüber A alt.
   - Soll der Träger zäh bleiben, die Module dicker machen. +4 m bei Woge, S2 und Heck ergibt ≈ 70 kt bei a ≈ 2,9.
   - Weniger als 15 L Triebwerke sind nach PL-Vorgabe nicht erlaubt, deshalb ist der Träger schnell.
3. **Überlappungen:**
   - Nur über Muffen an den Gliedenden lösen (1 m in das Modul hinein).
   - Keine Klammerringe, die einen Körper umschließen: Die werden voll doppelt gezählt (gemessen 7,5 k m³ in der ersten
     Fassung).
   - Die Glieder dürfen nicht durch die Module laufen. Das kostete in der ersten Fassung ≈ 6 kt doppelte Masse.
4. **Rohre kreuzen:** Bei 150 m Breite und 17 m Dicke stehen Türme auf S1 und S2 schnell zu dicht. Mindestabstand ≈ 23 m für
   Flak/Zerleger (gemessen).
5. **Gepfeilte Schwinge:** Zwei Hälften überlappen 1 m auf der Mittellinie. Beim Bau nicht koplanar setzen (Lernbuch R39).

## Offene Fragen an den Nutzer (A1/A2)

1. A2 oder A1? Oder A2 mit Kapselgondeln von A1 an der Schwinge?
2. Soll das Rückgrat so dünn bleiben (zerbrechlich gewirkt), oder kräftiger mit sichtbaren Leitungen und Trägern?
