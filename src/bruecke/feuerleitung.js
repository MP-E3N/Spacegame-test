// ZWECK: Feuerleit-Schirm am Waffen-Pult der Brücke (R32, Nutzer: „Die manuelle Turmkontrolle am Waffentechnikerplatz ist
//        nicht intuitiv, bitte Turmkontrolle ändern.“). Bedienung wie in einem Echtzeit-Strategiespiel: erst Einheiten
//        (Türme) wählen, dann das Ziel anklicken. Eigener Entwurf (E-005), Röhrenschirm-Optik wie Schadenstafel/Lageschirm.
//        Links: Draufsicht des AKTUELLEN Schiffs mit Bug OBEN (Backbord links) — alle Türme als große, nummerierte
//        Symbole (Flak = Kreis, Hauptbatterie = Achteck; oben montiert gefüllt, unten montiert Ring; feuert = Blitz,
//        aus = rotes ×), darunter die Gruppenknöpfe OBEN · UNTEN · HAUPTBATT. · ALLE.
//        Rechts: Radar KURS OBEN (gleiche Ausrichtung wie die Draufsicht — WARUM: „vorn links am Schiff“ und „vorn links
//        auf dem Radar“ sind dieselbe Richtung, man muss nichts im Kopf drehen), Ringe in km, Kontakte mit Kennnummer.
//        Jedes zugewiesene Ziel trägt eine feste Farbe: Turm = Farbring + Zielnummer, Radar = Ring + „×n“ + Linie.
// LIEFERT: erstelleFeuerleitung({ canvas, gefecht, zentrale, wahl, weiseZu, meldung }) (Schnittstelle E-R32-1) →
//          { zeichne(zeit), klick(u, v, taste, mods) → bool, zeiger(u, v),
//            turmAm(u, v) → Index | −1, kontaktAm(u, v) → zielId | null, uvVonTurm(i) → { u, v } | null,
//            uvVonKontakt(id) → { u, v } | null, farbeVon(zielId) → Index | −1, massstab (get/set), get ansicht }
//          u, v ∈ 0..1, v = 1 OBEN (Textur-UV); taste 0 links · 2 rechts; mods { strg, umschalt }.
//          wahl = Set der Turm-Indizes (gemeinsam mit der CIC-Tafel) — nur über add/delete/clear geändert, nie ersetzt.
//          weiseZu(zielId | null, tuerme[]) — die Projektleitung macht daraus den Befehl waffen.zuweisung.
//          Turm-Index i = Index in gefecht.flak.tuerme. Zuweisung gelesen aus zentrale.zustand.waffen.zuweisung.
// R49 (Nutzer): keine Einzeltürme mehr — Türme sind zu GESCHÜTZGRUPPEN zusammengefasst (geschuetzgruppen.js). Klick auf
//          einen Turm oder Gruppenknopf wählt immer die ganze Gruppe; Rechtsklick = ganze Gruppe Automatik.
// BEDIENUNG (vor R49): Turm-Klick = nur diesen wählen · Strg/Umschalt-Klick = dazu/ab · Klick ins Leere der Draufsicht = Auswahl
//          leeren · Rechtsklick Turm = dieser Turm Automatik · Gruppenknopf = Gruppe wählen (Strg = dazu) ·
//          Klick auf Kontakt = gewählte Türme → Ziel (Auswahl bleibt) · Rechtsklick Kontakt = alle Türme dieses Ziels
//          Automatik · Rechtsklick ins Leere = gewählte Türme Automatik · Knopf oben rechts = Radar 3 km / 1,5 km.
// REGEL: liest nur (Sim-Zustand und Auswahl-Set; Änderungen nur über weiseZu / wahl.add/delete/clear). Umriss, Symbol-Lagen
//        und Beschriftung EINMAL beim Aufbau in Offscreen-Leinwände; je Bild nur Zustandsfarben und Marken. Keine neuen
//        Objekte in den Schleifen von zeichne() (Texte aus festen Tabellen bzw. nur bei Änderung neu). Schrift ≥ 18 px,
//        Farben ≤ 1. Baut sich neu, wenn sich Leinwandgröße, gefecht.daten oder gefecht.flak ändern.
import { neueLeinwand, quelleVon, grenzenVon, rastereSicht, maskeAus } from './umriss.js';
import { zuSchiff } from '../sim/ki/schiffsrahmen.js';
import { geschuetzgruppen, gruppeVon } from './geschuetzgruppen.js';

// Röhrenschirm-Farben wie schadensbild.js / schirme.js
const GRUEN = '#8affa8', MATT = '#4f9a66', DUNKEL = '#1d3826', RAHMEN = '#2c4a34', BERN = '#e0a040', ROT = '#ff5a3a';
const GRUND = '#030805', FELD = '#06100a', HELL = '#e8fff0', AUS = '#36523f', BLITZ = '#fff3c0';
const FEIND = '#ff9a4a', PANZER = '#ffc04a', VORGABE = '#ff2418', SENSOR = 'rgba(255, 90, 60, 0.55)', SCHRIFT = 'px Consolas, monospace';

/** Zielfarben (fest, Reihenfolge = Vergabe). WARUM diese: kein Rot (Schaden/Panzerboot), kein Grün (frei/Phosphor), kein
 *  Bernstein (Auswahl) und kein Orange (Feind-Kontakt) — Cyan, Magenta, Violett, Weiß, Zitronengelb, Blau (Rosa verworfen: zu nah an Rot). */
export const ZIEL_FARBEN = ['#4fe0ff', '#ff4fe6', '#b08cff', '#f4f4f4', '#fff066', '#3d6bff'];

export const FL = {
  basisH: 576,             // Bezugshöhe der Maße (px); andere Leinwände skalieren mit H / basisH
  kopf: 44, fuss: 34, knopfH: 40, rand: 8,
  links: 0.41,             // Anteil der Draufsicht an der Breite
  schrift: 18,             // px Mindestgröße — WARUM: Pult-Schirm wird aus ~1 m in der Ich-Sicht gelesen
  titel: 22,
  rFlak: 13, rSchwer: 16,  // px Symbol-Radius (gezeichnet)
  rTreffer: 19,            // px Trefferradius je Turm (Auftrag ≥ 18)
  abstand: 42,             // px Mindestabstand der Symbol-Mitten (2 × Trefferradius + Luft — Fangkreise überlappen nie)
  breite: 0.55,            // Rumpfbreite der Draufsicht als Anteil der Feldbreite (schematisch quer gestreckt, s. baue)
  massstaebe: [3000, 1500], // m Radius des Radars (Knopf oben rechts)
  pickKontakt: 24,         // px Fangradius eines Kontakts (Fadenkreuz auf schrägem Pult — wie lageschirm.js R31)
  blitz: 0.25,             // s Aufblitzen nach einem Schuss
  hinweis: 2.2,            // s „ERST TÜRME WÄHLEN“
  blinkHz: 1.5,
};
const RINGE = { 3000: [1000, 2000, 3000], 1500: [500, 1000, 1500] };
const RING_TEXT = { 500: '500 M', 1000: '1 KM', 1500: '1,5 KM', 2000: '2 KM', 3000: '3 KM' };
const MASS_TEXT = { 3000: 'BEREICH 3 KM', 1500: 'BEREICH 1,5 KM' };
const GRUPPEN = [['oben', 'OBEN'], ['unten', 'UNTEN'], ['schwer', 'HAUPTBATT.'], ['alle', 'ALLE']];
const NR = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0'));
const MAL = Array.from({ length: 65 }, (_, i) => '×' + i);
const OHNE_STRICH = [], STRICH = [5, 5];
const ACHTECK = new Float32Array(16);
for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; ACHTECK[2 * k] = Math.cos(a); ACHTECK[2 * k + 1] = Math.sin(a); }
// R38: Raketen (id ≥ 1 000 000, raketen.js ID0) heißen „R“ + zweistellige laufende Nummer
const RK = NR.map((s) => 'R' + s);
const kennung = (id) => (id >= 1000000 ? RK[id % 100] : id >= 0 && id < 100 ? NR[id] : String(id)); // ids ≥ 100: selten, kurze Zeichenkette
// R38: Raketen-Symbol (gefüllter Pfeil, blinkt) und Flak-Reichweitenring (Nutzer: „unterschiedlich auf dem Radar darstellen“,
// „Reichweite … auf allen Bildschirmen in Echtzeit“). Prioritäts-Knöpfe oben links im Radar.
const RAKETE_F = '#ff3d6a', FLAKRING = 'rgba(255, 170, 70, 0.75)', FLAK_STRICH = [10, 6];
const PRIOS = [['auto', 'AUTO'], ['jaeger', 'JÄGER'], ['rakete', 'RAKETE']];
const istSchwer = (t) => (t.typ ?? t.lafette?.typ) === 'schwer';

export function erstelleFeuerleitung({ canvas, gefecht, zentrale, wahl, weiseZu = () => {}, meldung = () => {} }) {
  const ctx = canvas.getContext('2d');
  const W_ = zentrale.zustand.waffen;
  let A = null;                       // Aufbau — baue()
  let massstab = FL.massstaebe[0];
  // Zeiger (Leinwand-Pixel) und was darunter liegt
  let zeigerAn = false, zx = 0, zy = 0;
  // Hinweis „erst Türme wählen“: Klick setzt angefordert, zeichne() startet die Uhr (klick kennt die Zeit nicht)
  let hinweisAngefordert = false, hinweisBis = -1, letzteZeit = -1;
  const rel = { x: 0, y: 0, z: 0 }, d3 = { x: 0, y: 0, z: 0 }, uvAus = { u: 0, v: 0 };
  // Farbvergabe: Platz k → zielId (−1 frei). WARUM Plätze: ein Ziel behält seine Farbe, solange ihm ein Turm folgt —
  // auch wenn andere Ziele dazukommen oder wegfallen (sortieren nach id würde Farben springen lassen)
  const platzZiel = new Int32Array(ZIEL_FARBEN.length).fill(-1);

  // ======================================================================================================
  // Aufbau (einmal; erneut bei neuer Größe / neuem Schiff)
  // ======================================================================================================
  function baue() {
    const W = canvas.width, H = canvas.height, f = H / FL.basisH;
    const fs = Math.max(FL.schrift, Math.round(FL.schrift * f)), ft = Math.max(FL.titel, Math.round(FL.titel * f));
    const tuerme = gefecht.flak?.tuerme ?? [];
    const n = tuerme.length, laf = tuerme.map((t) => t.lafette ?? t);
    const q = quelleVon(gefecht), g = grenzenVon(q, laf);

    // ---------- Layout ----------
    const rand = Math.round(FL.rand * f), kopfH = Math.round(FL.kopf * f), fussH = Math.round(FL.fuss * f), knopfH = Math.round(FL.knopfH * f);
    const L = { x: rand, y: kopfH + 4 * f, w: Math.round(W * FL.links) - rand };
    // R49: Gruppen vorab — bei zu langen Knopfreihen zwei Reihen (Draufsicht wird entsprechend kürzer)
    const grp = geschuetzgruppen(tuerme);
    const gListe = [...grp.map((g) => [g.id, g.kurz]), ['alle', 'ALLE']];
    ctx.font = 'bold ' + fs + SCHRIFT;
    const tb = gListe.map(([, t]) => ctx.measureText(t).width), luecke = 6 * f;
    const reihen = tb.reduce((a, b) => a + b, 0) + (luecke + 8 * f) * gListe.length > L.w ? 2 : 1;
    const kh = reihen === 2 ? Math.round(knopfH * 0.9) : knopfH;
    const knopfY = H - fussH - kh * reihen - 4 * f * (reihen - 1) - 6 * f;
    L.h = knopfY - 6 * f - L.y;
    const P = { x: L.x + L.w + rand, y: L.y };
    P.w = W - rand - P.x; P.h = H - fussH - 4 * f - P.y;
    const cx = P.x + P.w / 2, cy = P.y + P.h / 2;
    const Rr = Math.max(40, Math.min(P.w / 2 - 14 * f, P.h / 2 - 34 * f));
    const mk = { w: Math.round(150 * f), h: Math.round(30 * f) };
    mk.x = P.x + P.w - mk.w - 6 * f; mk.y = P.y + 6 * f;
    // R38: Prioritäts-Knöpfe oben links im Radar (gleiche Höhe wie der Maßstabsknopf)
    const pkW = Math.round(Math.min(96 * f, (P.w - mk.w - 70 * f) / 3));
    const pk = PRIOS.map(([id, text], j) => ({ id, text, x: P.x + 6 * f + 52 * f + j * (pkW + 4 * f), y: P.y + 6 * f, w: pkW, h: mk.h }));

    // ---------- Draufsicht: Maßstab ----------
    // Längs maßstäblich (s px/m), quer schematisch gestreckt (xs px/m): Rumpf ≈ FL.breite der Feldbreite. WARUM: ein
    // Schiff ist 5–9× so lang wie breit — maßstäblich lägen Backbord- und Steuerbord-Türme nur 15–25 px auseinander.
    const Lz = g.z1 - g.z0, Bx = Math.max(1, g.x1 - g.x0), mz = 26 * f, mx = 34 * f;
    const sx0 = Math.max(0.05, (L.w - 2 * mx) / Bx);
    const s = Math.max(0.05, Math.min((L.h - 2 * mz) / Lz, sx0));
    const xs = Math.min(sx0, Math.max(s, FL.breite * L.w / Bx)), k = xs / s;
    const R = rastereSicht(q, g, 'oben', s);
    const rumpf = neueLeinwand(canvas, R.b, R.h), rc = rumpf.getContext('2d');
    const bild = rc.createImageData(R.b, R.h);
    maskeAus(R, bild.data, R.b, 0, [138, 255, 168], 0.9);
    rc.putImageData(bild, 0, 0);
    const hw = R.b * k, hx = L.x + L.w / 2 - hw / 2, hy = L.y + L.h / 2 - R.h / 2;
    const pxX = (x) => hx + ((g.x1 - x) * s + 2) * k; // +2 = Rand von rastereSicht (Pixelmitte)
    const pyZ = (z) => hy + (g.z1 - z) * s + 2;
    const mitteX = pxX((g.x0 + g.x1) / 2);

    // ---------- Turm-Symbole: Anker (echte Lage) → entzerrte Lage ----------
    const aX = new Float32Array(n), aY = new Float32Array(n), tX = new Float32Array(n), tY = new Float32Array(n);
    const tOben = new Uint8Array(n), tSchwer = new Uint8Array(n), tR = new Float32Array(n), tNr = new Array(n);
    for (let i = 0; i < n; i++) {
      const l = laf[i];
      aX[i] = tX[i] = pxX(l.x); aY[i] = tY[i] = pyZ(l.z);
      tOben[i] = l.oben === false ? 0 : 1; tSchwer[i] = istSchwer(tuerme[i]) ? 1 : 0;
      tR[i] = (tSchwer[i] ? FL.rSchwer : FL.rFlak) * f;
      tNr[i] = kennung(tuerme[i].id ?? i);
    }
    const D = FL.abstand * f, rT = FL.rTreffer * f;
    entzerre(n, aX, aY, tX, tY, tOben, D, mitteX, { x0: L.x + rT, x1: L.x + L.w - rT, y0: L.y + rT, y1: L.y + L.h - rT });
    let minAbstand = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) minAbstand = Math.min(minAbstand, Math.hypot(tX[i] - tX[j], tY[i] - tY[j]));
    // Zielnummer-Schild je Turm: Lage EINMAL wählen (gierig nach Index) — unter 7 Kandidaten die mit der geringsten
    // Überdeckung von Symbolen (samt Auswahl-Winkeln, r + 9 px), schon gesetzten Schildern und Feldrand.
    // WARUM nicht fest „außen oben“: im dichten Heck (Bollwerk T09–T12 + Hauptbatterie) lagen Schilder auf Nachbarn.
    const bw = 26 * f, bh = 20 * f, bX = new Float32Array(n), bY = new Float32Array(n);
    const ueber = (ax, ay, aw, ah, cx2, cy2, cw, ch) => Math.max(0, Math.min(ax + aw, cx2 + cw) - Math.max(ax - aw, cx2 - cw)) * Math.max(0, Math.min(ay + ah, cy2 + ch) - Math.max(ay - ah, cy2 - ch));
    for (let i = 0; i < n; i++) {
      const sx = tX[i] >= mitteX ? 1 : -1, r = tR[i], ox = r + 7 * f, oy = r + 3 * f;
      const kand = [[sx * ox, -oy], [sx * ox, oy], [-sx * ox, -oy], [-sx * ox, oy], [sx * (r + 17 * f), 0], [0, -(r + 14 * f)], [0, r + 14 * f]];
      let best = Infinity;
      for (const [dx, dy] of kand) {
        const x = tX[i] + dx, y = tY[i] + dy;
        let k = 0;
        for (let j = 0; j < n; j++) if (j !== i) k += ueber(x, y, bw / 2, bh / 2, tX[j], tY[j], tR[j] + 9 * f, tR[j] + 9 * f);
        for (let j = 0; j < i; j++) k += 2 * ueber(x, y, bw / 2, bh / 2, bX[j], bY[j], bw / 2, bh / 2);
        k += 4 * (bw * bh - ueber(x, y, bw / 2, bh / 2, L.x + L.w / 2, L.y + L.h / 2, L.w / 2, L.h / 2));
        if (k < best - 1e-6) { best = k; bX[i] = x; bY[i] = y; }
      }
    }

    // Gruppen (wie cic.js R31): OBEN/UNTEN = Flak oben/unten, HAUPTBATT. = alle schweren, ALLE
    // R49: Geschützgruppen (Sektoren) + ALLE
    const gruppe = gListe.map(([id], j) => {
      const m = new Uint8Array(n);
      if (id === 'alle') m.fill(1); else for (const i of grp[j].tuerme) m[i] = 1;
      return m;
    });
    const turmGruppe = new Int8Array(n);
    for (let i = 0; i < n; i++) turmGruppe[i] = gruppeVon(grp, i);

    // ---------- Grund (Hintergrund, Kopf, Felder, Rumpf, Führungslinien, Beschriftung) ----------
    const grund = neueLeinwand(canvas, W, H), gc = grund.getContext('2d');
    gc.fillStyle = GRUND; gc.fillRect(0, 0, W, H);
    gc.fillStyle = 'rgba(40, 90, 55, 0.25)'; gc.fillRect(0, 0, W, kopfH - 4 * f);
    gc.textBaseline = 'middle'; gc.textAlign = 'left';
    gc.font = 'bold ' + ft + SCHRIFT; gc.fillStyle = GRUEN; gc.fillText('FEUERLEITUNG', 12 * f, kopfH / 2 - 2 * f);
    const titelB = gc.measureText('FEUERLEITUNG').width;
    gc.fillStyle = FELD; gc.fillRect(L.x, L.y, L.w, L.h); gc.fillRect(P.x, P.y, P.w, P.h);
    gc.strokeStyle = RAHMEN; gc.lineWidth = 2; gc.strokeRect(L.x + 1, L.y + 1, L.w - 2, L.h - 2); gc.strokeRect(P.x + 1, P.y + 1, P.w - 2, P.h - 2);
    // Kiellinie + Rumpf (gestreckt) + Führungslinien Symbol → Turmplatz
    gc.strokeStyle = DUNKEL; gc.lineWidth = 1; gc.setLineDash([3 * f, 5 * f]); gc.beginPath();
    gc.moveTo(Math.round(mitteX) + 0.5, L.y + 4); gc.lineTo(Math.round(mitteX) + 0.5, L.y + L.h - 4); gc.stroke(); gc.setLineDash([]);
    gc.globalAlpha = 0.75; gc.drawImage(rumpf, hx, hy, hw, R.h); gc.globalAlpha = 1;
    gc.strokeStyle = MATT; gc.fillStyle = MATT; gc.lineWidth = Math.max(1.5, 1.5 * f);
    for (let i = 0; i < n; i++) {
      const dx = aX[i] - tX[i], dy = aY[i] - tY[i], d = Math.hypot(dx, dy);
      if (d < tR[i] + 2) continue;
      gc.beginPath(); gc.moveTo(tX[i] + dx / d * tR[i], tY[i] + dy / d * tR[i]); gc.lineTo(aX[i], aY[i]); gc.stroke();
      gc.fillRect(aX[i] - 2 * f, aY[i] - 2 * f, 4 * f, 4 * f);
    }
    gc.font = fs + SCHRIFT; gc.fillStyle = MATT; gc.textBaseline = 'top';
    gc.textAlign = 'left'; gc.fillText('▲ BUG', L.x + 8 * f, L.y + 6 * f);
    gc.textBaseline = 'bottom'; gc.fillText('BB', L.x + 8 * f, L.y + L.h - 6 * f);
    gc.textAlign = 'right'; gc.fillText('STB', L.x + L.w - 8 * f, L.y + L.h - 6 * f);
    // Radar: Richtungsbeschriftung (fest — Kurs oben)
    gc.textBaseline = 'middle'; gc.textAlign = 'center'; gc.fillStyle = MATT;
    gc.fillText('BUG ▲', cx, cy - Rr - 14 * f); gc.fillText('HECK', cx, cy + Rr + 14 * f);
    gc.textAlign = 'left'; gc.fillText('BB', cx - Rr + 8 * f, cy - 14 * f);
    gc.textAlign = 'right'; gc.fillText('STB', cx + Rr - 8 * f, cy - 14 * f);


    // ---------- R49c: Gruppenfarbe als Scheibe hinter jedem Turm-Symbol (Nutzer: „Turmgruppen farbig hinterlegt“) ----------
    for (let i = 0; i < n; i++) {
      const gj = turmGruppe[i]; if (gj < 0) continue;
      gc.fillStyle = grp[gj].farbe + 'b0'; gc.beginPath(); gc.arc(tX[i], tY[i], tR[i] + 7 * f, 0, Math.PI * 2); gc.fill();
    }

    // ---------- Gruppenknöpfe (Lage aus der Textbreite; zu breit → zwei Reihen) ----------
    gc.font = 'bold ' + fs + SCHRIFT;
    const jeReihe = Math.ceil(gListe.length / reihen), knoepfe = [];
    for (let r = 0; r < reihen; r++) {
      const teil = gListe.slice(r * jeReihe, (r + 1) * jeReihe), tw = tb.slice(r * jeReihe, (r + 1) * jeReihe);
      const pad = Math.max(4 * f, (L.w - tw.reduce((a, b) => a + b, 0) - luecke * (teil.length - 1)) / teil.length);
      let bx = L.x;
      const y = knopfY + r * (kh + 4 * f);
      teil.forEach(([id, text], j) => { knoepfe.push({ id, text, farbe: grp.find((g) => g.id === id)?.farbe ?? null, x: bx, y, w: tw[j] + pad, h: kh }); bx += tw[j] + pad + luecke; });
    }

    // ---------- Zeilenraster des Röhrenschirms (fest, sehr schwach) ----------
    const ober = neueLeinwand(canvas, W, H), oc = ober.getContext('2d');
    oc.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < H; y += 3) oc.fillRect(0, y, W, 1);

    // Kopfzeile: Schrittführung (Lagen fest, Farbe je Bild)
    gc.font = 'bold ' + fs + SCHRIFT;
    const s1 = '① GRUPPE WÄHLEN', pfeil = '→', s2 = '② ZIEL ANKLICKEN';
    const k1 = 12 * f + titelB + 28 * f, kp = k1 + gc.measureText(s1).width + 14 * f, k2 = kp + gc.measureText(pfeil).width + 14 * f;

    // Kontakt-Vorrat (fest, ein Platz je angreifer.ziele-Platz)
    const nk = (gefecht.zieleAlle ?? gefecht.angreifer?.ziele)?.length ?? 0; // R38: + Raketen-Plätze
    A = {
      W, H, f, fs, ft, L, P, cx, cy, Rr, mk, pk, knopfY, kopfH, fussH, s, xs, k, hx, hy, hw, rumpf, rumpfB: R.b, rumpfH: R.h, Lz,
      grund, ober, knoepfe, gruppe, turmGruppe, grp, n, tuerme, tX, tY, aX, aY, tOben, tSchwer, tR, tNr, bX, bY, rT, minAbstand,
      tAus: new Uint8Array(n), tSlot: new Int8Array(n), schuss: new Int32Array(n).fill(-1), blitz: new Float32Array(n),
      kX: new Float32Array(nk), kY: new Float32Array(nk), kDy: new Float32Array(nk), kD: new Float32Array(nk),
      kId: new Int32Array(nk), kPanzer: new Uint8Array(nk), kRak: new Uint8Array(nk), kRand: new Uint8Array(nk), kAnzahl: 0,
      s1, pfeil, s2, k1, kp, k2, fettS: 'bold ' + fs + SCHRIFT, normS: fs + SCHRIFT, quelle: q.art, daten: gefecht.daten, flak: gefecht.flak,
      fussText: '', fussSchluessel: -1, tagText: '', tagSchluessel: -1,
    };
    // Auswahl des alten Schiffs aufräumen (nur delete — das Set gehört allen)
    for (const i of wahl) if (!(i >= 0 && i < n)) wahl.delete(i);
  }
  const sichere = () => { if (!A || A.W !== canvas.width || A.H !== canvas.height || A.daten !== gefecht.daten || A.flak !== gefecht.flak) baue(); };

  // ======================================================================================================
  // Lage: Kontakte (Kurs oben) und Farbplätze — je Bild und vor jedem Klick
  // ======================================================================================================
  function rechneKontakte() {
    const z = gefecht.schiff?.z, ziele = gefecht.zieleAlle ?? gefecht.angreifer?.ziele ?? [];
    const rs = zentrale.wirkung?.sensorReichweite ?? Infinity, kk = A.Rr / massstab;
    let m = 0;
    if (z) for (let i = 0; i < ziele.length && m < A.kId.length; i++) {
      const g = ziele[i];
      if (!g.aktiv) continue;
      d3.x = g.pos.x - z.pos.x; d3.y = g.pos.y - z.pos.y; d3.z = g.pos.z - z.pos.z;
      const d = Math.hypot(d3.x, d3.y, d3.z);
      if (d > rs) continue;
      zuSchiff(z, d3, rel);
      // Kurs oben: Schiff +Z (Bug) → oben, +X (Backbord) → links
      let sx = A.cx - rel.x * kk, sy = A.cy - rel.z * kk;
      const rr = Math.hypot(sx - A.cx, sy - A.cy), draussen = rr > A.Rr;
      if (draussen) { sx = A.cx + (sx - A.cx) * A.Rr / rr; sy = A.cy + (sy - A.cy) * A.Rr / rr; }
      A.kX[m] = sx; A.kY[m] = sy; A.kDy[m] = rel.y; A.kD[m] = d; A.kId[m] = g.id; A.kRand[m] = draussen ? 1 : 0;
      A.kPanzer[m] = g.art === 'panzer' || (g.panzer ?? 0) >= 0.5 ? 1 : 0;
      A.kRak[m] = g.art === 'rakete' ? 1 : 0;
      m++;
    }
    A.kAnzahl = m;
  }
  function rechneFarben() {
    const Z = W_.zuweisung, n = Math.min(A.n, Z ? Z.length : 0), P = platzZiel.length;
    // 1) Plätze freigeben, deren Ziel kein Turm mehr hat
    for (let p = 0; p < P; p++) {
      if (platzZiel[p] < 0) continue;
      let da = false;
      for (let i = 0; i < n; i++) if (Z[i] === platzZiel[p]) { da = true; break; }
      if (!da) platzZiel[p] = -1;
    }
    // 2) Türme ihren Plätzen zuordnen (neues Ziel → erster freier Platz; alle belegt → id mod Plätze, geteilt)
    A.tSlot.fill(-1);
    for (let i = 0; i < n; i++) {
      const id = Z[i]; if (id < 0) continue;
      let p = -1;
      for (let j = 0; j < P; j++) if (platzZiel[j] === id) { p = j; break; }
      if (p < 0) { for (let j = 0; j < P; j++) if (platzZiel[j] < 0) { p = j; platzZiel[j] = id; break; } }
      if (p < 0) p = id % P;
      A.tSlot[i] = p;
    }
  }
  const platzVon = (id) => { for (let p = 0; p < platzZiel.length; p++) if (platzZiel[p] === id) return p; return -1; };
  /** Farbplatz wie beim Zeichnen: eigener Platz, sonst (mehr Ziele als Farben) id mod Plätze, ohne Turm −1. */
  function farbeFuer(id) {
    const p = platzVon(id); if (p >= 0 || id < 0) return p;
    const Z = W_.zuweisung;
    for (let i = 0; i < A.n && Z && i < Z.length; i++) if (Z[i] === id) return id % platzZiel.length;
    return -1;
  }
  /** Anzahl Türme auf Ziel id. */
  function turmZahl(id) { const Z = W_.zuweisung; let k = 0; for (let i = 0; i < A.n && Z && i < Z.length; i++) if (Z[i] === id) k++; return k; }

  // ======================================================================================================
  // Treffer (Leinwand-Pixel)
  // ======================================================================================================
  function turmBei(x, y) {
    let best = -1, bd = A.rT * A.rT;
    for (let i = 0; i < A.n; i++) { const d = (x - A.tX[i]) ** 2 + (y - A.tY[i]) ** 2; if (d <= bd) { bd = d; best = i; } }
    return best;
  }
  function kontaktBei(x, y) {
    let best = -1, bd = (FL.pickKontakt * A.f) ** 2;
    for (let m = 0; m < A.kAnzahl; m++) { const d = (x - A.kX[m]) ** 2 + (y - A.kY[m]) ** 2; if (d <= bd) { bd = d; best = m; } }
    return best;
  }
  const drin = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function prioBei(x, y) { for (let j = 0; j < A.pk.length; j++) if (drin(x, y, A.pk[j])) return j; return -1; }
  function knopfBei(x, y) { for (let j = 0; j < A.knoepfe.length; j++) if (drin(x, y, A.knoepfe[j])) return j; return -1; }

  // ======================================================================================================
  // Zeichnen (je Bild)
  // ======================================================================================================
  function zeichne(zeit = 0) {
    sichere();
    const { f, n, cx, cy, Rr } = A;
    const dt = letzteZeit < 0 ? 0 : Math.min(0.5, Math.max(0, zeit - letzteZeit)); letzteZeit = zeit;
    if (hinweisAngefordert) { hinweisAngefordert = false; hinweisBis = zeit + FL.hinweis; }
    const an = Math.floor(zeit * 2 * FL.blinkHz) % 2 === 0;
    rechneKontakte(); rechneFarben();
    const Z = W_.zuweisung;
    // Zeiger: was liegt darunter
    const zTurm = zeigerAn ? turmBei(zx, zy) : -1, zKon = zeigerAn && zTurm < 0 ? kontaktBei(zx, zy) : -1;
    const zKnopf = zeigerAn && zTurm < 0 && zKon < 0 ? knopfBei(zx, zy) : -1;
    const zMass = zeigerAn && drin(zx, zy, A.mk);
    const zPrio = zeigerAn ? prioBei(zx, zy) : -1;
    // Hervorgehobenes Ziel: Kontakt unter dem Zeiger oder Ziel des Turms unter dem Zeiger
    const hZiel = zKon >= 0 ? A.kId[zKon] : zTurm >= 0 && Z && zTurm < Z.length ? Z[zTurm] : -1;

    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash?.(OHNE_STRICH);
    ctx.drawImage(A.grund, 0, 0);

    // 1) Kopf: Schrittführung — der aktuelle Schritt leuchtet (Hinweis: Schritt 1 blinkt)
    const schritt = wahl.size ? 2 : 1, hinweis = zeit < hinweisBis;
    ctx.font = A.fettS; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const ky = A.kopfH / 2 - 2 * f;
    ctx.fillStyle = schritt === 1 ? (hinweis && !an ? ROT : BERN) : MATT; ctx.fillText(A.s1, A.k1, ky);
    ctx.fillStyle = MATT; ctx.fillText(A.pfeil, A.kp, ky);
    ctx.fillStyle = schritt === 2 ? BERN : MATT; ctx.fillText(A.s2, A.k2, ky);

    // 2) Türme
    A.tAus.fill(0);
    const aus = zentrale.wirkung?.tuermeAus, grund = zentrale.wirkung?.turmGrund;
    if (aus) for (let j = 0; j < aus.length; j++) if (aus[j] < n) A.tAus[aus[j]] = 1;
    if (grund) for (let i = 0; i < n && i < grund.length; i++) if (grund[i]) A.tAus[i] = 1;
    for (let i = 0; i < n; i++) {
      const t = A.tuerme[i], sch = t.schuesse ?? 0;
      if (A.schuss[i] >= 0 && sch !== A.schuss[i]) A.blitz[i] = FL.blitz;
      else if (A.blitz[i] > 0) A.blitz[i] = Math.max(0, A.blitz[i] - dt);
      A.schuss[i] = sch;
    }
    const lw = Math.max(2, 2.5 * f);
    for (let i = 0; i < n; i++) {
      const x = A.tX[i], y = A.tY[i], r = A.tR[i], istAus = A.tAus[i] === 1, slot = A.tSlot[i];
      // Aufblitzen (feuert)
      if (A.blitz[i] > 0 && !istAus) {
        ctx.globalAlpha = Math.min(1, A.blitz[i] / FL.blitz); ctx.fillStyle = BLITZ;
        ctx.beginPath(); ctx.arc(x, y, r + 6 * f, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      }
      // Symbol: Flak = Kreis, Hauptbatterie = Achteck; oben = gefüllt, unten = Ring
      const farbe = istAus ? AUS : GRUEN;
      ctx.beginPath();
      if (A.tSchwer[i]) { ctx.moveTo(x + ACHTECK[0] * r, y + ACHTECK[1] * r); for (let e = 1; e < 8; e++) ctx.lineTo(x + ACHTECK[2 * e] * r, y + ACHTECK[2 * e + 1] * r); ctx.closePath(); }
      else ctx.arc(x, y, r, 0, Math.PI * 2);
      if (A.tOben[i]) { ctx.fillStyle = farbe; ctx.fill(); }
      else { ctx.fillStyle = GRUND; ctx.fill(); ctx.strokeStyle = farbe; ctx.lineWidth = lw; ctx.stroke(); }
      ctx.font = A.fettS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = A.tOben[i] ? GRUND : farbe; ctx.fillText(A.tNr[i], x, y + 1);
      // Zielfarbe: Ring + Schild mit Zielnummer (zur Außenseite)
      if (slot >= 0) {
        const fz = ZIEL_FARBEN[slot];
        ctx.strokeStyle = fz; ctx.lineWidth = 4 * f; ctx.beginPath(); ctx.arc(x, y, r + 4 * f, 0, Math.PI * 2); ctx.stroke();
      }
      if (istAus) { // rotes × (aus / Batterie beschädigt / ohne Energie)
        const e = r * 0.85;
        ctx.strokeStyle = an ? ROT : '#a83a26'; ctx.lineWidth = Math.max(3, 3.5 * f); ctx.beginPath();
        ctx.moveTo(x - e, y - e); ctx.lineTo(x + e, y + e); ctx.moveTo(x - e, y + e); ctx.lineTo(x + e, y - e); ctx.stroke();
      }
      // Auswahl: bernsteinfarbene Eckwinkel (Form ≠ Zielring)
      if (wahl.has(i)) {
        const e = r + 8 * f, l = 8 * f;
        ctx.strokeStyle = BERN; ctx.lineWidth = 3.5 * f; ctx.beginPath();
        ctx.moveTo(x - e, y - e + l); ctx.lineTo(x - e, y - e); ctx.lineTo(x - e + l, y - e);
        ctx.moveTo(x + e - l, y - e); ctx.lineTo(x + e, y - e); ctx.lineTo(x + e, y - e + l);
        ctx.moveTo(x + e, y + e - l); ctx.lineTo(x + e, y + e); ctx.lineTo(x + e - l, y + e);
        ctx.moveTo(x - e + l, y + e); ctx.lineTo(x - e, y + e); ctx.lineTo(x - e, y + e - l); ctx.stroke();
      }
      // Zeiger / gleiches Ziel wie der Zeiger: gestrichelter heller Ring
      if (i === zTurm || (hZiel >= 0 && Z && Z[i] === hZiel)) {
        ctx.strokeStyle = HELL; ctx.lineWidth = 2 * f; ctx.setLineDash(STRICH);
        ctx.beginPath(); ctx.arc(x, y, r + 10 * f, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash(OHNE_STRICH);
      }
    }
    // Zielschilder zuletzt (über den Nachbarn)
    ctx.font = A.fettS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const slot = A.tSlot[i]; if (slot < 0) continue;
      const bw = 26 * f, bh = 20 * f, x = A.bX[i], y = A.bY[i];
      ctx.fillStyle = ZIEL_FARBEN[slot]; ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
      ctx.fillStyle = GRUND; ctx.fillText(kennung(Z[i]), x, y + 1);
    }

    // 3) Gruppenknöpfe (aktiv = Auswahl ist genau diese Gruppe)
    for (let j = 0; j < A.knoepfe.length; j++) {
      const kn = A.knoepfe[j], m = A.gruppe[j];
      let gleich = wahl.size > 0, leer = true;
      for (let i = 0; i < n; i++) { if (m[i]) leer = false; if ((m[i] === 1) !== wahl.has(i)) { gleich = false; } }
      ctx.fillStyle = gleich ? BERN : kn.farbe ? kn.farbe + (j === zKnopf ? '99' : '66') : j === zKnopf ? '#12301c' : FELD; ctx.fillRect(kn.x, kn.y, kn.w, kn.h);
      ctx.strokeStyle = gleich ? BERN : j === zKnopf ? GRUEN : kn.farbe ?? RAHMEN; ctx.lineWidth = 2; ctx.strokeRect(kn.x + 1, kn.y + 1, kn.w - 2, kn.h - 2);
      ctx.fillStyle = gleich ? GRUND : leer ? DUNKEL : kn.farbe ? HELL : GRUEN; ctx.fillText(kn.text, kn.x + kn.w / 2, kn.y + kn.h / 2 + 1);
    }

    // 4) Radar: Ringe, Kiellinie, Sensorgrenze
    const kk = Rr / massstab, ringe = RINGE[massstab] ?? RINGE[3000];
    ctx.strokeStyle = 'rgba(110, 220, 140, 0.3)'; ctx.lineWidth = Math.max(1, f);
    ctx.font = A.normS; ctx.textAlign = 'left'; ctx.fillStyle = MATT;
    for (let j = 0; j < ringe.length; j++) {
      const r = ringe[j] * kk;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillText(RING_TEXT[ringe[j]], cx + r * 0.71 + 4 * f, cy - r * 0.71 - 8 * f);
    }
    ctx.beginPath(); ctx.moveTo(cx - Rr, cy); ctx.lineTo(cx + Rr, cy); ctx.moveTo(cx, cy + Rr); ctx.lineTo(cx, cy); ctx.stroke();
    ctx.strokeStyle = 'rgba(110, 220, 140, 0.6)'; ctx.lineWidth = Math.max(1.5, 1.5 * f); // Bugrichtung kräftiger
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - Rr); ctx.stroke();
    const rs = zentrale.wirkung?.sensorReichweite ?? Infinity;
    if (rs < massstab) {
      ctx.strokeStyle = SENSOR; ctx.setLineDash(STRICH); ctx.lineWidth = 2 * f;
      ctx.beginPath(); ctx.arc(cx, cy, rs * kk, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash(OHNE_STRICH);
    }
    // Maßstabsknopf
    const mk = A.mk;
    ctx.fillStyle = zMass ? '#12301c' : FELD; ctx.fillRect(mk.x, mk.y, mk.w, mk.h);
    ctx.strokeStyle = zMass ? GRUEN : RAHMEN; ctx.lineWidth = 2; ctx.strokeRect(mk.x + 1, mk.y + 1, mk.w - 2, mk.h - 2);
    ctx.font = A.normS; ctx.textAlign = 'center'; ctx.fillStyle = GRUEN; ctx.fillText(MASS_TEXT[massstab] ?? '', mk.x + mk.w / 2, mk.y + mk.h / 2 + 1);
    // R38: Flak-Reichweite (folgt dem Schieber am Waffen-Pult live) und Prioritäts-Knöpfe
    const rwF = W_.reichweite ?? 2500;
    if (rwF * kk <= Rr * 1.02) {
      ctx.strokeStyle = FLAKRING; ctx.setLineDash(FLAK_STRICH); ctx.lineWidth = 2 * f;
      ctx.beginPath(); ctx.arc(cx, cy, rwF * kk, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash(OHNE_STRICH);
      ctx.fillStyle = FLAKRING; ctx.textAlign = 'right'; ctx.fillText('FLAK ' + (rwF / 1000).toFixed(1).replace('.', ',') + ' KM', cx - rwF * kk * 0.71 - 4 * f, cy + rwF * kk * 0.71 + 12 * f);
    } else { ctx.fillStyle = FLAKRING; ctx.textAlign = 'right'; ctx.fillText('FLAK ' + (rwF / 1000).toFixed(1).replace('.', ',') + ' KM ▸', A.P.x + A.P.w - 8 * f, A.P.y + A.P.h - 14 * f); }
    ctx.textAlign = 'left'; ctx.fillStyle = MATT; ctx.fillText('PRIO', A.P.x + 8 * f, A.pk[0].y + A.pk[0].h / 2 + 1);
    ctx.textAlign = 'center';
    for (let j = 0; j < A.pk.length; j++) {
      const kn = A.pk[j], an = (W_.prioritaet ?? 'auto') === kn.id;
      ctx.fillStyle = an ? (kn.id === 'rakete' ? RAKETE_F : BERN) : j === zPrio ? '#12301c' : FELD; ctx.fillRect(kn.x, kn.y, kn.w, kn.h);
      ctx.strokeStyle = an ? BERN : j === zPrio ? GRUEN : RAHMEN; ctx.lineWidth = 2; ctx.strokeRect(kn.x + 1, kn.y + 1, kn.w - 2, kn.h - 2);
      ctx.fillStyle = an ? GRUND : GRUEN; ctx.fillText(kn.text, kn.x + kn.w / 2, kn.y + kn.h / 2 + 1);
    }

    // 5) Zuweisungs-Linien Schiffsmitte → Ziel (unter den Kontakten)
    ctx.lineWidth = 2 * f;
    for (let m = 0; m < A.kAnzahl; m++) {
      const p = farbeFuer(A.kId[m]); if (p < 0) continue;
      ctx.strokeStyle = ZIEL_FARBEN[p]; ctx.globalAlpha = A.kId[m] === hZiel ? 1 : 0.6; ctx.lineWidth = (A.kId[m] === hZiel ? 3.5 : 2) * f;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(A.kX[m], A.kY[m]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 6) Eigenes Schiff: Rumpfzeichen mit Bug oben (wie lageschirm.js), mind. 40 px lang — WARUM kein verkleinerter Riss:
    //    der Umriss wurde bei 3 km nur 5 px breit und blass (Standbild R32)
    const sl = Math.max(40 * f, A.Lz * kk), sb = Math.max(8 * f, sl * 0.2);
    ctx.fillStyle = 'rgba(120, 255, 160, 0.25)'; ctx.strokeStyle = GRUEN; ctx.lineWidth = 2 * f;
    ctx.beginPath(); ctx.moveTo(cx, cy - sl / 2); ctx.lineTo(cx + sb, cy - sl * 0.15); ctx.lineTo(cx + sb, cy + sl / 2);
    ctx.lineTo(cx - sb, cy + sl / 2); ctx.lineTo(cx - sb, cy - sl * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 7) Kontakte: Boot = Raute, Panzerboot = Vollquadrat + Rahmen (wie lageschirm.js), Kennnummer
    ctx.font = A.fettS; ctx.textBaseline = 'middle';
    for (let m = 0; m < A.kAnzahl; m++) {
      const x = A.kX[m], y = A.kY[m], id = A.kId[m], p = farbeFuer(id);
      ctx.globalAlpha = A.kRand[m] ? 0.6 : 1;
      const prio = id === W_.zielVorgabe; // R33d: priorisiertes Ziel rot (wie Lagetisch und Lage-Schirme)
      ctx.strokeStyle = ctx.fillStyle = prio ? VORGABE : A.kRak[m] ? RAKETE_F : A.kPanzer[m] ? PANZER : FEIND; ctx.lineWidth = (prio ? 3.5 : 2.5) * f;
      if (A.kRak[m]) {
        // R38 Rakete: gefüllter Pfeil zum Schiff hin + blinkender Warnring (gefährlich, schnell)
        const ax = cx - x, ay = cy - y, al = Math.hypot(ax, ay) || 1, ux = ax / al, uy = ay / al, s = 10 * f;
        ctx.beginPath(); ctx.moveTo(x + ux * s, y + uy * s); ctx.lineTo(x - ux * s * 0.7 - uy * s * 0.75, y - uy * s * 0.7 + ux * s * 0.75);
        ctx.lineTo(x - ux * s * 0.3, y - uy * s * 0.3); ctx.lineTo(x - ux * s * 0.7 + uy * s * 0.75, y - uy * s * 0.7 - ux * s * 0.75); ctx.closePath(); ctx.fill();
        if (an) { ctx.lineWidth = 1.5 * f; ctx.beginPath(); ctx.arc(x, y, 14 * f, 0, Math.PI * 2); ctx.stroke(); }
      } else if (A.kPanzer[m]) { ctx.fillRect(x - 6 * f, y - 6 * f, 12 * f, 12 * f); ctx.strokeRect(x - 10 * f, y - 10 * f, 20 * f, 20 * f); }
      else { ctx.beginPath(); ctx.moveTo(x, y - 9 * f); ctx.lineTo(x + 9 * f, y); ctx.lineTo(x, y + 9 * f); ctx.lineTo(x - 9 * f, y); ctx.closePath(); ctx.stroke(); }
      ctx.textAlign = 'left'; ctx.fillText(kennung(id), x + 14 * f, y - 11 * f);
      if (p >= 0) {
        ctx.strokeStyle = ctx.fillStyle = ZIEL_FARBEN[p]; ctx.lineWidth = 3 * f;
        ctx.beginPath(); ctx.arc(x, y, 16 * f, 0, Math.PI * 2); ctx.stroke();
        ctx.fillText(MAL[Math.min(64, turmZahl(id))], x + 14 * f, y + 13 * f);
      }
      if (prio) { ctx.strokeStyle = VORGABE; ctx.lineWidth = 2 * f; ctx.beginPath(); ctx.arc(x, y, 26 * f, 0, Math.PI * 2); ctx.stroke(); ctx.fillText('PRIO', x + 14 * f, y + 26 * f); }
      if (m === zKon) {
        ctx.strokeStyle = HELL; ctx.lineWidth = 2 * f; ctx.setLineDash(STRICH);
        ctx.beginPath(); ctx.arc(x, y, 22 * f, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash(OHNE_STRICH);
      }
    }
    ctx.globalAlpha = 1;
    // Schild am Kontakt unter dem Zeiger: Kennung · Abstand · Höhe (+ was ein Klick tut)
    if (zKon >= 0) {
      const id = A.kId[zKon], dkm = Math.min(99, Math.round(A.kD[zKon] / 100)), dh = Math.round(A.kDy[zKon] / 10);
      const schl = (id * 128 + dkm) * 2048 + (dh + 1024) * 2 + (wahl.size ? 1 : 0);
      if (schl !== A.tagSchluessel) {
        A.tagSchluessel = schl;
        A.tagText = 'ZIEL ' + kennung(id) + ' · ' + (dkm / 10).toFixed(1).replace('.', ',') + ' KM · ' + (dh >= 0 ? '▲' : '▼') + Math.abs(dh * 10) + ' M';
      }
      const x0 = A.kX[zKon], y0 = A.kY[zKon];
      ctx.font = A.normS; ctx.textAlign = 'left';
      const tw = ctx.measureText(A.tagText).width + 12 * f, th = (wahl.size ? 48 : 26) * f;
      const bx = Math.min(A.P.x + A.P.w - tw - 4, Math.max(A.P.x + 4, x0 - tw / 2)), by = Math.min(A.P.y + A.P.h - th - 4, Math.max(A.P.y + 4, y0 < cy ? y0 - 28 * f - th : y0 + 28 * f)); // vom Schiff weg
      ctx.fillStyle = GRUND; ctx.fillRect(bx, by, tw, th); ctx.strokeStyle = HELL; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, th - 1);
      ctx.fillStyle = HELL; ctx.fillText(A.tagText, bx + 6 * f, by + 13 * f);
      if (wahl.size) { ctx.fillStyle = BERN; ctx.fillText('KLICK = ZUWEISEN', bx + 6 * f, by + 36 * f); }
    }
    // Hinweis „erst Türme wählen“
    if (hinweis) {
      ctx.font = A.fettS; ctx.textAlign = 'center';
      const tw = 300 * f, th = 30 * f, y = A.P.y + A.P.h - 50 * f;
      ctx.fillStyle = GRUND; ctx.fillRect(cx - tw / 2, y - th / 2, tw, th);
      ctx.strokeStyle = BERN; ctx.lineWidth = 2; ctx.strokeRect(cx - tw / 2 + 1, y - th / 2 + 1, tw - 2, th - 2);
      ctx.fillStyle = an ? BERN : MATT; ctx.fillText('ERST GRUPPE WÄHLEN ◄', cx, y + 1);
    }

    // 8) Fußzeile: gewählt / zugewiesen, Bedienhinweis
    let zugew = 0;
    for (let i = 0; i < n; i++) if (A.tSlot[i] >= 0) zugew++;
    const fs2 = wahl.size * 1000 + zugew;
    if (fs2 !== A.fussSchluessel) { A.fussSchluessel = fs2; A.fussText = 'GEWÄHLT ' + wahl.size + ' · ZUGEWIESEN ' + zugew; }
    const fy = A.H - A.fussH / 2;
    ctx.font = A.normS; ctx.textAlign = 'left'; ctx.fillStyle = wahl.size ? BERN : MATT; ctx.fillText(A.fussText, A.L.x + 4 * f, fy);
    ctx.textAlign = 'right'; ctx.fillStyle = MATT; ctx.fillText('RECHTSKLICK = AUTOMATIK · STRG = DAZU', A.W - 12 * f, fy);

    ctx.drawImage(A.ober, 0, 0);
  }

  // ======================================================================================================
  // Bedienung
  // ======================================================================================================
  const zahlTuerme = (k) => (k === 1 ? '1 Turm' : k + ' Türme');
  function zurAutomatik(liste, text) {
    if (!liste.length) return;
    const r = weiseZu(null, liste);
    if (r && r.ok === false) return;
    meldung(text ?? zahlTuerme(liste.length) + ' → AUTOMATIK');
  }
  function klick(u, v, taste = 0, mods = {}) {
    if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return false;
    sichere();
    const x = u * A.W, y = (1 - v) * A.H, dazu = !!(mods?.strg || mods?.umschalt), rechts = taste === 2;
    if (taste !== 0 && taste !== 2) return false;
    // R38: Priorität
    const pj = prioBei(x, y);
    if (pj >= 0) {
      if (rechts) return true;
      const r = zentrale.befehl({ station: 'waffen', art: 'prioritaet', wert: A.pk[pj].id });
      meldung(r && r.ok === false ? 'Priorität abgewiesen: ' + (r.grund ?? '?') : 'Türme: Priorität ' + A.pk[pj].text);
      return true;
    }
    // Maßstab
    if (drin(x, y, A.mk)) { if (!rechts) massstab = massstab === FL.massstaebe[0] ? FL.massstaebe[1] : FL.massstaebe[0]; return true; }
    // Gruppenknöpfe
    const kn = knopfBei(x, y);
    if (kn >= 0) {
      if (rechts) { const m = A.gruppe[kn], liste = []; for (let i = 0; i < A.n; i++) if (m[i]) liste.push(i); zurAutomatik(liste, 'Gruppe ' + A.knoepfe[kn].text + ' → AUTOMATIK'); return true; }
      if (!dazu) wahl.clear();
      const m = A.gruppe[kn]; let k = 0;
      for (let i = 0; i < A.n; i++) if (m[i]) { wahl.add(i); k++; }
      if (!k) meldung('Keine Türme in der Gruppe ' + A.knoepfe[kn].text);
      return true;
    }
    // Turm
    const t = turmBei(x, y);
    if (t >= 0) {
      // R49: immer die ganze Gruppe des Turms
      const gj = A.turmGruppe[t], liste = gj >= 0 ? A.grp[gj].tuerme : [t], name = gj >= 0 ? A.grp[gj].name : 'Turm ' + A.tNr[t];
      if (rechts) { zurAutomatik(liste, 'Gruppe ' + name + ' → AUTOMATIK'); return true; }
      const schonDrin = liste.every((i) => wahl.has(i));
      if (dazu) { for (const i of liste) { if (schonDrin) wahl.delete(i); else wahl.add(i); } }
      else { wahl.clear(); for (const i of liste) wahl.add(i); }
      return true;
    }
    // Draufsicht ins Leere
    if (drin(x, y, A.L)) {
      if (rechts) zurAutomatik([...wahl]);
      else if (!dazu) wahl.clear();
      return true;
    }
    // Radar
    if (drin(x, y, A.P)) {
      rechneKontakte();
      const m = kontaktBei(x, y);
      if (m >= 0) {
        const id = A.kId[m];
        if (rechts) {
          const liste = [], Z = W_.zuweisung;
          for (let i = 0; i < A.n && Z && i < Z.length; i++) if (Z[i] === id) liste.push(i);
          if (liste.length) zurAutomatik(liste, 'Ziel ' + kennung(id) + ': ' + zahlTuerme(liste.length) + ' → AUTOMATIK');
          else meldung('Kein Turm auf Ziel ' + kennung(id));
          return true;
        }
        if (!wahl.size) { hinweisAngefordert = true; meldung('Erst eine Geschützgruppe wählen (Gruppenknopf oder Turm anklicken)'); return true; }
        const liste = [...wahl];
        const r = weiseZu(id, liste);
        if (!(r && r.ok === false)) meldung(zahlTuerme(liste.length) + ' → Ziel ' + kennung(id));
        return true;
      }
      if (rechts) zurAutomatik([...wahl]);
      return true;
    }
    return false;
  }
  function zeiger(u, v) {
    if (u === null || v === null || u === undefined || !(u >= 0 && u <= 1 && v >= 0 && v <= 1)) { zeigerAn = false; return; }
    sichere();
    zeigerAn = true; zx = u * A.W; zy = (1 - v) * A.H;
  }

  baue();
  return {
    zeichne, klick, zeiger,
    /** Turm unter UV (−1 = keiner) — für Tests/Hover-Schilder. */
    turmAm(u, v) { sichere(); return turmBei(u * A.W, (1 - v) * A.H); },
    /** Kontakt unter UV (zielId | null) — rechnet die Lage neu. */
    kontaktAm(u, v) { sichere(); rechneKontakte(); const m = kontaktBei(u * A.W, (1 - v) * A.H); return m >= 0 ? A.kId[m] : null; },
    uvVonTurm(i) { sichere(); if (!(i >= 0 && i < A.n)) return null; uvAus.u = A.tX[i] / A.W; uvAus.v = 1 - A.tY[i] / A.H; return uvAus; },
    uvVonKontakt(id) {
      sichere(); rechneKontakte();
      for (let m = 0; m < A.kAnzahl; m++) if (A.kId[m] === id) { uvAus.u = A.kX[m] / A.W; uvAus.v = 1 - A.kY[m] / A.H; return uvAus; }
      return null;
    },
    /** Farbplatz eines Ziels (Index in ZIEL_FARBEN, −1 = keine Zuweisung) — Stand des letzten zeichne(). */
    farbeVon: (id) => (A ? farbeFuer(id) : -1),
    get massstab() { return massstab; }, set massstab(m) { if (FL.massstaebe.includes(m)) massstab = m; },
    /** Aufbau-Kennzahlen (nur lesen, für Tests). */
    get ansicht() {
      sichere();
      return {
        quelle: A.quelle, massstab: A.s, quer: A.xs, minAbstand: A.minAbstand, trefferRadius: A.rT, draufsicht: A.L, radar: { x: A.P.x, y: A.P.y, w: A.P.w, h: A.P.h, cx: A.cx, cy: A.cy, r: A.Rr },
        knoepfe: A.knoepfe.map((k) => ({ id: k.id, text: k.text, x: k.x, y: k.y, w: k.w, h: k.h })), massKnopf: A.mk, prioKnoepfe: A.pk,
        tuerme: Array.from({ length: A.n }, (_, i) => ({ x: A.tX[i], y: A.tY[i], r: A.tR[i], ankerX: A.aX[i], ankerY: A.aY[i] })),
      };
    },
  };
}

/**
 * Symbole entzerren (beim Aufbau): Mitten mindestens D auseinander, nahe an ihrem Turmplatz, im Feld. Deterministisch.
 * Erst: deckungsgleiche Paare oben/unten montiert (Silberlanze: Zwillinge an derselben Stelle) — außerhalb der Mitte
 * geht der untere nach außen, auf der Kiellinie der obere nach oben / der untere nach unten. Dann Abstoßen + Feder zum
 * Anker; die Feder zieht längs stärker als quer (WARUM: die Bug-Heck-Reihenfolge ist die wichtigste Orientierung, zur
 * Seite ist neben dem Rumpf Platz). Zum Schluss nur Abstoßen (Abstand garantieren).
 */
function entzerre(n, aX, aY, x, y, oben, D, mitte, box) {
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (oben[i] === oben[j] || Math.hypot(aX[i] - aX[j], aY[i] - aY[j]) > D * 0.5) continue;
    const u = oben[i] ? j : i, o = oben[i] ? i : j, seite = aX[u] - mitte;
    if (Math.abs(seite) > D * 0.5) x[u] += Math.sign(seite) * D;
    else { y[o] -= D / 2; y[u] += D / 2; }
  }
  const klemm = (i) => { x[i] = Math.min(box.x1, Math.max(box.x0, x[i])); y[i] = Math.min(box.y1, Math.max(box.y0, y[i])); };
  for (let it = 0; it < 600; it++) {
    const feder = it < 420;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      let dx = x[j] - x[i], dy = y[j] - y[i];
      const d2 = dx * dx + dy * dy;
      if (d2 >= D * D) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-3) { dx = oben[i] !== oben[j] ? 0 : 1; dy = oben[i] && !oben[j] ? 1 : !oben[i] && oben[j] ? -1 : 0; d = 1; }
      const p = (D - d) / d * 0.5 * 0.6;
      x[i] -= dx * p; y[i] -= dy * p; x[j] += dx * p; y[j] += dy * p;
    }
    for (let i = 0; i < n; i++) {
      if (feder) { x[i] += (aX[i] - x[i]) * 0.012; y[i] += (aY[i] - y[i]) * 0.05; }
      klemm(i);
    }
  }
}
