# Lernbuch lichtsetzer

## Regeln
(noch keine — werden jede 3. Runde verdichtet)

## Einträge
- 2026-11-15 Runde 2 — Beobachtung: Sterne/Sonne sichtbar durch das Schiff. Ursache: `transparent: true` → Transparent-
  Liste wird NACH dem Opaken gezeichnet, `depthTest: false` → übermalt den Rumpf. Änderung: `transparent: false` (additive
  Mischung bleibt). Lehre: Hintergrund nie in die Transparent-Liste; renderOrder wirkt nur innerhalb einer Liste.
- 2026-11-15 Runde 4 (Bestandsaufnahme) — Schatten-Einrasten rundet Welt-x/y/z; Texelraster liegt aber im Licht-Raum.
  Lehre: Einrasten im Licht-Raum (über shadow.camera.matrixWorldInverse). Lichtanzahl bei V bleibt 1 — von der
  Projektleitung gemessen (info.programs 33 → 33). Waffen-Effekte: Vorrat + Instanzen, depthTest an, keine Lichter pro Treffer.
- 2026-11-15 Runde 6 (Frühwarnung Flak) — Dunkler Rauch vor dunklem All braucht Fake-Beleuchtung (Kugelnormale, Sonnenrichtung,
  Silberrand bei Gegenlicht); Kern additiv, Orange übertreiben (AgX). Labor: near 3 bei 2 km Kampfentfernung. Bildprüfer bestätigt:
  Wolken heben sich gut ab, 0 % Pixel über 245.
- 2026-11-28 Runde 21 — Stimmung Weltall ↔ Studio. RoomEnvironment backen = neue Programme → Ruckler beim Umschalten. Studio als
  Uniform-Zweig der schon übersetzten Himmelskugel, Umgebung mit gleicher PMREM-Größe (Cache-Treffer). Browser: 27 → 27
  Programme, 9 ms erstes Bild. „Weiß“ braucht unter AgX linear ~3; Bloom-Schwelle über den Hintergrund. Helle Gründe
  brauchen dunkle Unterleger für Schrift/Hilfslinien der Seiten.
- 2026-11-28 Runde 25 (Brücken-Effekte) — Rauch in einem kleinen, von Punktlichtern erhellten Raum braucht echtes Raumlicht;
  ein fester Fake-Ton (Flak im All) passt nicht zu Alarm und Flackern. Ursache: ShaderMaterial bekommt kein Szenenlicht.
  Änderung: Rauch liest die Lichter in JS je Teilchen (E = I / max(d², 0,36) + Halbkugel-Mittel), gedeckelt 0,6, Attribut
  aLicht. Messung: Funken-Spitze 3,92, 2 Draw-Calls, 6 → 6 Szene-Objekte nach 600 Schritten. Lehre: Innenraum-Partikel lesen
  das Licht der Szene statt eigener Lichter; Mindestabstand im Abstandsquadrat; auch Array-Literale in der Bildschleife sind Objekte.
- 2026-12-06 Runde 40 — BSG-artige Sperre: Blumenkohl-Ballen als Shader-Option, Farbrampe Kern→Glut→Rand→Rauch, Funken als Striche in eigenem Vorrat, Rumpf warm über vorhandenes HemisphereLight. Erste Fassung: Lichthof überstrahlte alles, Funken zu klein → Lichthof 0,028, Ballen 1,9×, Funken 3–12 m. Lehre: Lichthof ist der stärkste Hebel, zuerst klein halten. Testdatei des Prüfers nicht selbst umbauen.
- 2026-12-06 Runde 41 — Mindestbreite in px frisst „doppelt so groß“ in der Ferne → uMinPx 2. Dünner Rauchschweif als Band aus stehenden Segmenten statt Puff-Kette. Neue Waffen: eigene Vorräte, eigener Zufall, Füll-Flak nicht wecken.

- 2026-12-10 Runde 46 (Zerleger-Streuung, Explosionsgröße) — Beobachtung: Zerleger-Muster immer derselbe Sechseck-Ring.
  Ursache: Sim zündet fest (12°/25°, 60°-Teilung, 15/18/21 Schritte), Grafik zeichnete genau dort.
  Änderung: Versatz/Verzögerung (negatives Alter)/Größe je Teil aus Grafik-Zufall, Nachflug-Spur zum versetzten Ballen (Knick ≤ 45°);
  Größe als `W.skala` beim Zeichnen statt r0/rMax ändern.
  Messung: Versatz Mittel 42 / max 81 m (< 110 m Splitter), Raster-Abweichung 0° → 14°, `groesse` 1 bitgleich in 25 Puffern.
  Lehre: „× 1“ hält alte Werte bitgleich, Vergleich gegen die alte Datei beweist es; vor einer Warteschlange prüfen, ob der Vorrat
  schon ein negatives Alter kennt; eigene Testdatei vor dem Start laufen lassen.

- 2026-12-10 Runde 47 (Glasblick Teil 1+2) — Zwei Durchgänge (außen, innen) ins selbe HDR-Ziel. Fallen in three: Farb-Hintergrund
  erzwingt immer Farb-Löschen; RenderPass.clearDepth löscht VOR setRenderTarget. Änderung: eigener GlasInnenPass (abgeschaltet im
  Komponisten → zeichnen() textgleich), bild.camera + Staub folgen der Glasblick-Kamera, near je Bild aus Tiefe der Glasecken entlang
  des Blicks (nahVon, 9,1 statt 16,9 m). Messung: 343–350 Draw-Calls (außen ~285 + innen ~60), Glas-Bild 2,6 ms, Programme 83 → 83;
  weiße Scheibe 0,1 hob Schwarz 30 → 62 sRGB → Glasfarbe 0x5a646e. Lehre: „gleiche Matrix für Raum und Außen“ gegen Zittern;
  Scheiben vor dem All dunkel färben, sonst Nebel.
