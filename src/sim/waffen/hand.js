// ZWECK: Handsteuerung eines Turms (R34, E-R34-1, Nutzer: „über einen neuen Bildschirm ein Geschütz auswählen und
//        manuell feuern“). Übersetzt den Hand-Zustand der Zentrale (Welt-Richtung, Abzug, Zünd-Entfernung) in einen
//        GEWÖHNLICHEN Turmbefehl für flak.js — die Waffe richtet dann mit ihren eigenen Grenzen, ihrem Richttempo, der
//        Nachbar- und Rumpf-Sperre und dem Schwenk-Schutz. Hier entsteht keine neue Waffenregel.
// LIEFERT: handBefehl(b, t, hand, rahmen, feuerFrei, hauptMunition) → b (schreibt in den KI-Befehl b des Turms t)
//          HAND (Zahlen) · handRichtungLokal(t, hand, rahmen, aus) → aus (Schiffs-Lokal-Einheitsvektor, für Tests)
//   b        = ki.befehle[i] (wird überschrieben: punkt, feuer, zielId, toleranz, zuender, streuKugel, streuTiefe,
//              leuchtspur, munition)
//   t        = flak.tuerme[i] (lafette, gier, nick, v0, reichweite, munition, nachladeRest, nachladeZiel)
//   hand     = zentrale.zustand.waffen.hand { turm, rx, ry, rz (WELT; 0,0,0 = noch nicht gerichtet), feuer, zuender (m) }
//   rahmen   = flak.rahmen ({ aktiv, rot }) — Welt → Schiffs-Lokal über die konjugierte Drehung
//   feuerFrei = Waffen-Freigabe UND Alarmstufe (fbZ.feuerFrei bzw. false als Wrack); hauptMunition 'auto'|'flak'|'panzer'
// FESTLEGUNGEN:
//   · punkt = Kranzachse auf Zapfenhöhe + Richtung · HAND.abstand · t.reichweite. WARUM von der Kranzachse: flak.js rechnet
//     die Sollwinkel vom Zapfen — so liegt das Rohr bis auf zapfen.z / Abstand (< 1 mrad) genau auf der Richtung.
//     WARUM innerhalb der Reichweite: sonst ist der Turm nicht „imBereich“ und feuert nicht.
//   · toleranz = π → die Gatling/Großgranate feuert, wohin das Rohr GERADE zeigt (der Turm hinkt der Maus mit seinem
//     Richttempo hinterher; die Leuchtspur zeigt die Wahrheit). Die Panzergranate feuert trotzdem nur ≤ 0,004 rad neben
//     der Richtung (Regel in flak.js) — ein Panzerschuss beim Schwenken wäre ohnehin verschenkt.
//   · zielId null → Gatling-Sperrgranate (Sorte 3, Zünder ±8 % — Tiefe der Wolke), Großgranate Sorte 4.
//     zuender = hand.zuender / t.v0 (s); die Waffe klemmt auf [60 m, Zündergrenze] und hält den Mindestabstand.
//   · Leuchtspur immer an (der Richtschütze muss sehen, wohin seine Garbe geht). Streukugel 0 (gezieltes Feuer).
//   · Munition: hauptMunition 'flak'/'panzer' wie gesetzt; 'auto' = was geladen ist bzw. gerade geladen wird
//     (WARUM: ohne Ziel gibt es nichts, wonach 'auto' wählen könnte — und kein ungewolltes Nachladen).
//   · Noch nicht gerichtet (0,0,0): der Turm hält seine Lage (Richtung = aktuelles Rohr).
// REGEL: Simulation — kein DOM, kein Zufall, keine neuen Objekte im Schritt. Aufruf NACH ki.schritt und VOR tuermeAus
//        (beschädigte/unbesetzte Türme feuern auch von Hand nicht).

export const HAND = {
  abstand: 0.98, // Anteil der Turm-Reichweite für den Richtpunkt (< 1: imBereich sicher, Rundung am Zapfen)
  toleranz: Math.PI,
};

/** Welt → Schiffs-Lokal: v um die KONJUGIERTE Quaternion q drehen (wie applyQuaternion(q.clone().invert())). */
function dreheZurueck(q, x, y, z, aus) {
  const qx = -q.x, qy = -q.y, qz = -q.z, qw = q.w;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  aus.x = x + qw * tx + qy * tz - qz * ty;
  aus.y = y + qw * ty + qz * tx - qx * tz;
  aus.z = z + qw * tz + qx * ty - qy * tx;
  return aus;
}

/** Richtung des Hand-Befehls im Schiffs-Lokalrahmen (Einheitsvektor). Ohne Richtung: aktuelles Rohr. */
export function handRichtungLokal(t, hand, rahmen, aus) {
  const l = Math.hypot(hand.rx, hand.ry, hand.rz);
  if (l < 1e-9) {
    // Rohr im Turm-Rahmen → Schiff (unten montiert: x und y gespiegelt, wie flak.js turmZuSchiff)
    const cn = Math.cos(t.nick), sg = t.lafette.oben === false ? -1 : 1;
    aus.x = sg * Math.sin(t.gier) * cn; aus.y = sg * Math.sin(t.nick); aus.z = Math.cos(t.gier) * cn;
    return aus;
  }
  if (rahmen && rahmen.aktiv) dreheZurueck(rahmen.rot, hand.rx / l, hand.ry / l, hand.rz / l, aus);
  else { aus.x = hand.rx / l; aus.y = hand.ry / l; aus.z = hand.rz / l; }
  return aus;
}

const r = { x: 0, y: 0, z: 0 };
/** Turmbefehl b für den Hand-Turm t schreiben (siehe Kopf). */
export function handBefehl(b, t, hand, rahmen, feuerFrei, hauptMunition) {
  const L = t.lafette;
  handRichtungLokal(t, hand, rahmen, r);
  const d = HAND.abstand * t.reichweite;
  const ay = L.oben === false ? L.y - L.zapfen.y : L.y + L.zapfen.y; // Zapfenhöhe (unten montiert nach unten)
  b.punkt.x = L.x + r.x * d; b.punkt.y = ay + r.y * d; b.punkt.z = L.z + r.z * d;
  b.zielId = null;
  b.feuer = !!(hand.feuer && feuerFrei);
  b.toleranz = HAND.toleranz;
  b.zuender = hand.zuender / t.v0;
  b.streuKugel = 0; b.streuTiefe = 0;
  b.leuchtspur = true;
  b.munition = hauptMunition === 'flak' || hauptMunition === 'panzer' ? hauptMunition
    : (t.nachladeRest > 0 ? t.nachladeZiel : t.munition);
  return b;
}
