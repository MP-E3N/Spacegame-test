# Lernbuch toningenieur

## Regeln
(noch keine — eingestellt Runde 28, 2026-11-28, Nutzerwunsch: „immersive Sounds, hauptsächlich für das CIC“)

## Einträge
- 2026-11-28 Runde 28 (erste Aufgabe: Klangwelt der Brücke) — Grundschicht muss aus aktualisiere() feuern (Flak, Knarzer), dort sind
  neue Knoten verboten → Trigger-Stimmen: feste Ketten mit Lautstärke 0, nur per AudioParam-Planung kurz aufgemacht; Ereignisse
  über einen Baukasten mit Stimmen-Deckel und Aufräumen. 0 neue Knoten in 8400 Bildern, ≤ 14 Knoten je Ereignis, 50 Treffer/s →
  ≤ 5 Stimmen. Im Browser (Projektleitung): läuft, Spitze −12,6 dB. Lehre: strenge Attrappe, die wie ein Browser Fehler wirft,
  + Gegenprobe findet Ton-Fehler ohne Hören; Hörprobe als Drehbuch an den Nutzer.

- 2026-11-29 Runde 30 (Nutzer: „klingt wie ein Glockenspiel“) — Ursache: Sinus-Partiale mit Nachklang, musikalische Intervalle,
  Sinus-Moden im Hall. Änderung: Metall = Rauschen durch Bandpässe mittlerer Güte, Elektronik = getasteter Rechteck-Summer, Alarm =
  verzerrtes, schnarrendes Horn; Offline-Prüfstand rechnet echte Samples. Messung: Tonanteil Treffer 0,72 → 0,00, Alarm-Obertöne
  4/10 → 24/14, Gefecht-Spitze −0,4 → −1,3 dBFS (Ausgangs-Decke); im Browser (Projektleitung) −4,1 dBFS. Lehre: „klingt wie X“
  ist messbar, wenn man Samples rechnet; kein Sinus > 250 Hz mit Nachklang; harte Decke ans Ende (Kompressor-Aufholverstärkung).
