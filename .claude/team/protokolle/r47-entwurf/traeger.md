# R47 Entwurf — Träger mit Brückenturm (Schiffbauer, 2026-12-10)

Skizzen: `traeger-seite.svg` (Seitenansicht + Sichtlinien) · `traeger-oben.svg` (Draufsicht + Blickkegel) ·
`traeger-vergleich.svg` (neben der TR-20 Hochburg, gleicher Maßstab). Maße in Metern, Schiff lokal: +Z Bug, +X Backbord, +Y oben.
Abgestimmt mit `bruecke.md` (Setbauer): Turmkopf passend für Brücke V1 (20 × 15 × 6,5 m) und V2 (17 × 13 × 5 m).

## 1. Name, Rolle, Grundform

**TR-30 „Warte“** (eine Warte ist ein Wachturm) — Begleitträger und Führungsschiff: Er startet Jäger, führt die Flotte von
der Brücke aus und verteidigt sich selbst.

| Maß | Wert |
|---|---|
| Länge | **480 m** (Bug z +250 … Düsen z −230) |
| Breite | **96 m** über das Deck (Rumpf 70 m, seitliche Decksränder) |
| Höhe | **89 m** vom Kiel (y −24) bis Turmdach (y +64,5), Mast bis y +76; Hauptdeck bei **y +14** |

**Grundform:** Ein einziger, kantiger Pfeilrumpf mit flachem, durchgehendem Oberdeck — wie ein gepanzerter Keil. In das Deck ist
ein **Startgraben** eingelassen (24 m breit, 8 m tief, oben offen, endet vorn in einem Bugmaul); darunter in den Flanken je ein
**Seitenhangar** mit Warnrahmen. Im hinteren Drittel steht der **Brückenturm** — schmaler Schaft, breiter, nach vorn
auskragender Kopf mit der Glasfront —, unten trägt der Kiel eine flache Sensorfinne, am Heck sitzt ein kompakter Triebwerksblock.

**Abgrenzung zur TR-20 Hochburg** (siehe `traeger-vergleich.svg`):

| | TR-20 Hochburg | TR-30 Warte |
|---|---|---|
| Aufbau | Mittelrumpf + 2 Flugdeck-Ausleger an Stegen (Katamaran) | **ein** Pfeilrumpf, keine Ausleger |
| Oben/unten | gespiegelt, gleich | **Deck oben, Kiel unten** — klar „Oben“ |
| Turm | keiner (Kommandobuckel flach) | **hoher Brückenturm**, Kopf 50 m über Deck |
| Bug | breiter flacher Bugkopf mit Zinnen | schmaler Pfeilbug mit Bugmaul |
| Hangars | 2 Tunnel in den Auslegern | Startgraben oben + 2 Seitenhangars |
| Größe | 600 × 178 m | 480 × 96 m (kleiner → Deck vom Turm aus überschaubar) |

## 2. Brückenturm

| Teil | Lage (x, y, z) |
|---|---|
| Sockel (Trapez, abgeschrägt) | x ±13, y 14 … 22, z −130 … −95 |
| Schaft (Aufzug, gepanzert) | x ±7, y 22 … 55,5, z −121 … −108 |
| **Turmkopf** (Brücke) | x ±12, y 55,5 … 64,5, z −120 … −101,5 → **24 × 9 × 18,5 m**, kragt **6,5 m** vor den Schaft (Setbauer-Wunsch ≥ 5 m) |
| Mast + Antennen | x 0, z −117, bis y 76 — **hinter** dem Kopf, nichts vor oder über der Scheibe |

**Brückenanker** (Boden-Mitte der Brücke, Blick zum Bug):

```
brueckeAnker = { pos: [0, 58.0, -110], blick: [0, 0, 1] }
```

- Brückenboden y 58 = **44 m über dem Hauptdeck**, Auge (1,7 m) 45,7 m, Kapitän auf Podest V1 (+0,4) y 60,1 → **46 m** (Startwert ≥ 40 m erfüllt).
- **Glasfront:** Maße liefert der Setbauer (V1: 17 m abgewickelt, 4,5 m hoch von −0,6 bis +3,9, 12° nach außen, Kinnfenster;
  V2: 14,5 m, 3,4 m, 15°). Der Turmkopf hält dafür eine Öffnung frei: **bis 20 m breit (Sehne), von −1,0 bis +4,5 m über dem
  Boden, Neigung 10–15°**, Glas-Mitte bei z +6,5 (V1) bzw. +5,5 (V2) vor dem Anker. Damit weichen wir vom Startwert 20 × 4 m
  nur in der Höhe ab (Kinnfenster braucht die Unterkante tief).
- Vordere Unterkante des Kopfes höchstens y 55,5 bei z −101,5 — sonst schneidet sie die 33°-Linie des Kinnfensters (Abstand 0,4 m).

### Sichtlinien (gerechnet auf Hauptdeck y 14; Turmkopf-Front z −101,5; Deck davor bis zum Bug = 350 m)

| Wer (Variante) | Blick nach unten | Deck sichtbar ab | Anteil Vordeck |
|---|---|---|---|
| Kapitän V1 (über Tisch, Setbauer: ~10°) | 10° | z **+147** | 29 % |
| Kapitän V2 (Anlehnsitz, ~16°) | 16° | z **+49** | 57 % |
| Navigator V2 (Mittelfacette, ~22°) | 22° | z **+6** | 70 % |
| Navigator V1 (Kinnfenster, 33°) | 33° | z **−37** | 82 % |

- **Nach oben:** ca. 10° über den Horizont (Oberkante Glas) — Gegner hoch über dem Schiff sieht man nur am Glas stehend.
- **Seitlich:** ±70° (V1) / ±75° (V2) — das ganze Deck (±48 m) liegt ab z −60 im Kegel.
- **Sichtbar:** Startgraben in voller Länge (Blick längs hinein → startende Jäger), beide vorderen Hauptbatterien (z +150),
  Schrot am Bug (z +205), Flak z +90 und z +10 an den Decksrändern, der Pfeilbug, alles vor dem Schiff.
- **Nicht sichtbar:** die ersten 60–250 m Deck vor dem Turm (je nach Platz), Flak z −60, alles hinter dem Turm (Zerleger,
  Triebwerke), die Unterseite. Wichtig zu wissen: **Ein höherer Turm hilft hier nicht** — bei gleichem Winkel trifft die
  Linie weiter vorn aufs Deck. Mehr Deck sieht der Kapitän nur mit steilerem Blick (Podest, Tisch tiefer, näher ans Glas).

### Was der Turm verdeckt

- **Schussfelder:** Zerleger oben (x ±30, z −170) feuern nach vorn frei; Sperrsektor 15°–40° zur Mitte hin, bis 44° Erhöhung.
  Flak z −60 (x ±42) nach hinten: Sperre 23°–47° neben der Heckrichtung. **Kein Turm auf der Mittellinie hinter dem Turm**
  (würde ±15° geradeaus sperren). Die Sperren rechnet `turmSperren`/`rumpfSperre` aus der echten Geometrie.
- **Kollisionskugeln:** Turm braucht eigene Kugeln (Schaft r ≈ 8, Kopf r ≈ 10–12). Achtung Lernbuch R39: `kugeln.js` deckt an
  der Zellgrenze x = 0 nur 77 % der Mittellinie — der Turm steht genau dort → im Test eigens prüfen.
- **Eigenes Außenmodell:** Kamera steht im Turmkopf → Kopf (Glas, Rahmen, Wände) als eigener Körper mit eigenem Material/Layer,
  damit die Grafik ihn in der Brückenansicht ausblendet (Setbauer-Wunsch 5).

## 3. Bewaffnung, Hangars, Antrieb

| Art | oben | unten | Lage |
|---|---|---|---|
| Hauptbatterie (schwer) | 2 | 2 | Vordeck x ±25, z +150 · Kiel x ±20, z +120 |
| Flak | 6 | 4 | Decksränder x ±42, z +90 / +10 / −60 · Kiel z +50 / −80 |
| Gatling (pdc) | 6 | 6 | Decksränder z +180 / +40 / −150 |
| Zerleger | 2 | 2 | Achterdeck x ±30, z −170 · Kiel z −150 |
| Schrot | 3 | 1 | **Turmdach** (schützt die Brücke vor Raketen), Bug x ±18, z +205 · Kiel |
| **Summe** | | **34 Türme** | (Hochburg: 46) |

Neue Türme ans Ende der Bauteilliste (Lernbuch R40). Plätze vorher gegen die Schadens-Zuordnung der Zentrale prüfen (R41).

- **Hangars:** Startgraben z −60 … Bug (Warnrahmen am Bugmaul, Mittellinie im Grabenboden), Seitenhangars Bb/Stb z −40 … +20.
- **Antrieb:** 2 × 3 L-Triebwerke im Heckblock (x −25 / 0 / +25), **Höhe = Schwerpunkt** (Lernbuch R20: erst alles bauen,
  Schwerpunkt rechnen, Triebwerke genau darauf). WARUM: Das Schiff ist oben/unten nicht mehr gespiegelt (Deck, Turm, Kiel) —
  sonst Warnung `schub_versatz` (> 0,25 m). Die Kielfinne gleicht den Turm teilweise aus. Steuerdüsen an Bug und Heck.
- **Erkennungsmerkmale:** hoher Turm mit leuchtendem Glasband, schwarzer Startgraben mit Warnstreifen, Pfeilbug, Kielfinne.

## 4. Technik

- **Bau:** `BEISPIEL_SCHIFFE[2]` in `src/sim/form/beispiele.js` (ans Ende; Silberlanze, Hochburg, BEISPIEL_FORMEN bitgleich).
  Nur vorhandene Körper (`rumpf`, `trapez`, `platte`, `quader`, Minus für Graben/Hangars, `LANG()` für lange Körper) und
  Bauteile (`schwer`, `flak`, `pdc`, `zerleger`, `schrot`, `triebwerk_l`, `steuer`); Zusammenbau über `formZuSchiff`.
- **Neu im Datensatz:** Feld `bruecke: { pos, blick, glas: { breite, unten, oben, neigung } }`. Achtung: `formZuSchiff`
  verschiebt alles um −Schwerpunkt → der Anker muss **mitverschoben** werden (sonst sitzt die Kamera einige Meter daneben).
- **Neues Material** für den Turmkopf/das Glas außen (dunkles, leicht spiegelndes Glasband, wirft keinen Schatten).
- **Draw-Calls (geschätzt):** ~**250–270** gegen Hochburg 332 (weniger Türme: 34 statt 46; Turm/Glas +4). Dazu kommt beim
  Blick aus der Brücke der Außendurchgang des Setbauers (Messung PL/Prüfer).
- **Test `tests/warte.mjs`** (Vorbild `tests/traeger.mjs`): Nachbarn bitgleich (FNV) · Länge 450–520 m · flugtauglich ohne
  Fehler/Warnungen · Geschütz-Prüfung ohne Meldungen · Gefecht 40 s ohne stumme Türme · verschweißt dicht im **ersten** Versuch ·
  Startgraben offen (Mitte leer) · **Anker liegt im Turmkopf** (nach dem Verschieben) · **Sichtlinien:** Strahlen vom Kapitänsauge
  durch die Glasöffnung treffen vor dem Kopf nichts vom eigenen Schiff außer Deck/Türmen ab z +49 (keine Antenne, kein Turm im
  Kegel) · Kugeln decken ≥ 95 % der Turmoberfläche · Draw-Calls ≤ 300.
- **Aufwand:** Schiff **M** (bekannte Bauteile, aber Turm + Graben müssen dicht verschweißen), Test **S**. Brücke/Außenansicht = Setbauer.

## 5. Wünsche an andere

- **Setbauer:** Kapitän braucht ≥ 16° Blick nach unten (V2 erreicht das; V1 mit 10° sieht nur das letzte Drittel des Decks) —
  bei V1 Tisch tiefer oder Podest höher? Raum bitte nicht breiter als 20 m außen (Kopf 24 m mit Panzerwänden).
- **Waffentechniker:** Sperrsektoren der Zerleger/Flak hinter dem Turm prüfen; Schrot auf dem Turmdach als Brückenschutz ok?

## 6. Offene Fragen an den Nutzer

1. **Turm mittig** (wie skizziert, symmetrischer Blick) oder **seitlich am Deckrand** (Steuerbord, Blick schräg übers ganze Deck,
   Startgraben bleibt frei; kostet Arbeit am Schwerpunkt)?
2. **Größe:** 480 m (kleiner als die Hochburg, Deck gut überblickbar) — passt das, oder soll er gleich groß (600 m) sein?
3. Soll der **Turm im Gefecht eine eigene Trefferzone** sein (Glas splittert, Brücke beschädigt), oder bleibt er erst einmal Kulisse?
