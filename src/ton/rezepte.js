// ZWECK: Klang-Rezepte für einzelne Ereignisse (R28, Toningenieur; R30 neu: „hört sich wie ein Glockenspiel an — ich
//        brauche echten Sound, vor allem für den Alarm und die Einschläge auf der Panzerung“): Bedienung (knopf,
//        schalter, posten, aufstehen, schritt, wegpunkt, prio, meldung), Treffer und die drei Alarm-Wechsel. Jedes
//        Rezept baut einen kleinen, kurzlebigen Knotengraph über den Baukasten `st` (von ton.js) und liefert seine Endzeit.
// LIEFERT: REZEPTE = { name: { bus, baue(st, staerke) → endeZeit } } · MAX_KNOTEN (Obergrenze je Ereignis, Test)
// REGEL: Parameter nur aus KLANG (st.K). Zufall nur aus st.rnd (fester Generator). Keine Rampe mit
//        exponentialRamp auf ≤ 0. Quellen startet das Rezept selbst (st.osc/st.rausch mit Startzeit), gestoppt
//        werden sie vom Baukasten an der Endzeit. Keine Rampe direkt nach setTargetAtTime (Browser rechnen das
//        verschieden) — vorher mit setValueAtTime verankern.
// WARUM kein Sinus mit Nachklang mehr (R30): Sinus + abklingende Hüllkurve + musikalisches Intervall = Glocke. Gemessen
//        (Prüfstand, tests/ton.mjs): alte Treffer hatten 71 % Energie in reinen Teiltönen (drei „singende Spanten“).
//        Jetzt: Mechanik = gefiltertes Rauschen, Elektronik = kurz getasteter Rechteck-Summer, Metall = Rauschen durch
//        Bandpässe mittlerer Güte (dröhnt, singt nicht), Alarm = verzerrtes Horn.
// WARUM Bedienklänge so leise und kurz (≤ 0,3 s): sie kommen dutzendfach je Minute; laut oder lang würden sie die
//        Grundschicht zudecken und nerven. Nur Treffer und Alarm dürfen Raum füllen.
import { huelle, zwischen, mische, verzerrKurve } from './werkzeug.js';

export const MAX_KNOTEN = 20;

const v = (st, streu) => 1 + streu * (st.rnd() * 2 - 1);  // leichte Abweichung je Auslösung

/** Rechteck-Tor: harte Flanken (2–3 ms), kein Nachklang. */
function tor(p, z, d, h) {
  p.setValueAtTime(0, z);
  p.linearRampToValueAtTime(h, z + 0.002);
  p.setValueAtTime(h, z + Math.max(0.003, d - 0.003));
  p.linearRampToValueAtTime(0, z + d);
}

/** Pult-Summer: Rechteck durch Bandpass (kleiner Lautsprecher), an den Zeiten `zeiten` je einmal getastet. 3 Knoten. */
function summer(st, S, zeiten, pegelF = 1) {
  const o = st.osc('square', S.f * v(st, 0.01), zeiten[0]), g = st.gain(0);
  o.connect(st.filter('bandpass', S.band, S.q)).connect(g).connect(st.aus);
  g.gain.setValueAtTime(0, zeiten[0]);
  for (const z of zeiten) tor(g.gain, z, S.dauer, S.pegel * pegelF);
  return zeiten[zeiten.length - 1] + S.dauer;
}

/** Relais: Anker schlägt an, Kontakt prellt nach (weißes Rauschen, Hochpass). 3 Knoten. */
function relais(st, z, pegel) {
  const g = st.gain(0);
  st.rausch('weiss', z).connect(st.filter('highpass', 2400)).connect(g).connect(st.aus);
  g.gain.setValueAtTime(0, z);
  g.gain.setValueAtTime(pegel, z); g.gain.setTargetAtTime(0, z + 0.001, 0.003);
  const z2 = z + 0.018 + st.rnd() * 0.02;
  g.gain.setValueAtTime(pegel * 0.55, z2); g.gain.setTargetAtTime(0, z2 + 0.001, 0.002);
  return z2 + 0.03;
}

export const REZEPTE = {
  // -------------------------------------------------------------- Bedienung
  knopf: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.knopf, t = st.t;
    const g1 = st.gain(0); st.rausch('weiss', t).connect(st.filter('highpass', B.klickHoch * v(st, 0.1))).connect(g1).connect(st.aus);
    let e = huelle(g1.gain, t, 0.0005, 0.002, 0.014, B.klick * s);
    const o = st.osc('sine', B.koerper[0], t), g2 = st.gain(0);      // Taster schlägt auf (Tonhöhe stürzt: ein „Tock“)
    o.frequency.exponentialRampToValueAtTime(B.koerper[1], t + 0.03);
    o.connect(g2).connect(st.aus);
    e = Math.max(e, huelle(g2.gain, t, 0.001, 0, 0.04, B.koerperPegel * s));
    return Math.max(e, summer(st, B.summ, [t + B.tonVerzug]));        // Quittung: kurzer Summer, kein Piep
  } },

  schalter: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.schalter, t = st.t, t2 = t + B.abstand * v(st, 0.3);
    const w = st.rausch('weiss', t), g = st.gain(0);
    w.connect(st.filter('highpass', B.hoch)).connect(g).connect(st.aus);
    g.gain.setValueAtTime(0, t);
    g.gain.setValueAtTime(B.klick * s * 0.55, t); g.gain.setTargetAtTime(0, t + 0.001, 0.0025);   // Hebel löst
    g.gain.setValueAtTime(B.klick * s, t2); g.gain.setTargetAtTime(0, t2 + 0.001, 0.004);          // rastet ein
    // Feder: Rauschen durch Bandpass (scheppert kurz) statt Sinus-„Ting“
    const gf = st.gain(0);
    w.connect(st.filter('bandpass', B.feder * v(st, 0.08), B.federQ)).connect(gf).connect(st.aus);
    return Math.max(t2 + 0.03, huelle(gf.gain, t2, 0.001, 0, 0.05, B.federPegel * s));
  } },

  posten: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.posten, t = st.t;
    const gk = st.gain(0); st.rausch('rosa', t).connect(st.filter('bandpass', B.knarzF * v(st, 0.12), 5)).connect(gk).connect(st.aus);
    gk.gain.setValueAtTime(0, t); let z = t; while (z < t + 0.26) { gk.gain.linearRampToValueAtTime(B.knarz * s * (0.3 + 0.7 * st.rnd()), z + 0.01); z += 0.025 + st.rnd() * 0.035; }
    gk.gain.setTargetAtTime(0, z, 0.03);
    const gd = st.gain(0); st.rausch('braun', t).connect(st.filter('lowpass', 220)).connect(gd).connect(st.aus);
    huelle(gd.gain, t + 0.02, 0.01, 0.02, 0.15, B.knarz * s * 1.4);              // Sitz fängt das Gewicht
    const e = relais(st, t + B.tonVerzug - 0.05, B.relais);                       // Pult-Schütz zieht an …
    return Math.max(z + 0.12, e, summer(st, B.summ, [t + B.tonVerzug]));         // … und meldet „bereit“ (ein Summer)
  } },

  aufstehen: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.aufstehen, t = st.t;
    const r = st.rausch('rosa', t), bp = st.filter('bandpass', B.knarzF[0], 4), gk = st.gain(0);
    bp.frequency.exponentialRampToValueAtTime(B.knarzF[1], t + 0.3);
    r.connect(bp).connect(gk).connect(st.aus);
    gk.gain.setValueAtTime(0, t); let z = t; while (z < t + 0.3) { gk.gain.linearRampToValueAtTime(B.knarz * s * (0.25 + 0.75 * st.rnd()), z + 0.01); z += 0.02 + st.rnd() * 0.04; }
    gk.gain.setTargetAtTime(0, z, 0.03);
    const gr = st.gain(0); r.connect(st.filter('highpass', 1600)).connect(gr).connect(st.aus);
    huelle(gr.gain, t + 0.05, 0.08, 0.1, 0.2, B.rascheln * s);
    const e = relais(st, t + 0.08, B.relais);                                     // Pult fällt ab (Relais statt Ton)
    return Math.max(z + 0.12, t + 0.5, e);
  } },

  schritt: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.schritt, t = st.t, k = s * v(st, B.streu);
    const o = st.osc('sine', B.stossF[0] * v(st, 0.08), t), go = st.gain(0);
    o.frequency.exponentialRampToValueAtTime(B.stossF[1], t + 0.05);
    o.connect(go).connect(st.aus);
    let e = huelle(go.gain, t, 0.002, 0.005, 0.06, B.stoss * k);
    const gn = st.gain(0); st.rausch('braun', t).connect(st.filter('lowpass', 420)).connect(gn).connect(st.aus);
    e = Math.max(e, huelle(gn.gain, t, 0.002, 0.01, 0.07, B.stoss * k * 0.8));
    // Gitterboden: Stäbe klappern 2–3× kurz nach (Ferse, Sohle, Nachschwingen)
    const w = st.rausch('weiss', t), gr = st.gain(0);
    w.connect(st.filter('bandpass', zwischen(st.rnd, B.rasselF), 6)).connect(gr).connect(st.aus);
    gr.gain.setValueAtTime(0, t);
    let z = t + 0.004; const n = 2 + Math.floor(st.rnd() * 2);
    for (let i = 0; i < n; i++) { gr.gain.setValueAtTime(B.rassel * k * (1 - i * 0.3), z); gr.gain.setTargetAtTime(0, z + 0.001, 0.008); z += 0.018 + st.rnd() * 0.03; }
    // Metall des Gitters: Rauschen durch schmalen Bandpass, kurz (scheppert, klingelt nicht)
    const gk = st.gain(0);
    w.connect(st.filter('bandpass', zwischen(st.rnd, B.klingF), B.klingQ)).connect(gk).connect(st.aus);
    return Math.max(e, z + 0.04, huelle(gk.gain, t + 0.003, 0.001, 0, 0.06, B.kling * k));
  } },

  wegpunkt: { bus: 'bedienung', baue(st) {
    const B = st.K.bedienung.wegpunkt, t = st.t, z = [];
    for (let i = 0; i < B.anzahl; i++) z.push(t + i * (B.summ.dauer + B.luecke));
    return summer(st, B.summ, z) + 0.02;                                          // „dit-dit“ auf EINER Tonhöhe
  } },

  prio: { bus: 'bedienung', baue(st) {
    const B = st.K.bedienung.prio, t = st.t;
    const o = st.osc('square', B.f, t), g = st.gain(0);
    o.connect(st.filter('bandpass', B.band, 1.5)).connect(g).connect(st.aus);
    g.gain.setValueAtTime(0, t);
    let z = t;
    for (let i = 0; i < B.anzahl; i++) { tor(g.gain, z, B.dauer, B.pegel); z += B.dauer + B.luecke; }
    return z;
  } },

  meldung: { bus: 'bedienung', baue(st) {
    const B = st.K.bedienung.meldung, t = st.t;
    const gk = st.gain(0);                                                       // Lautsprecher schaltet auf (Knack)
    st.rausch('weiss', t).connect(st.filter('highpass', 900)).connect(gk).connect(st.aus);
    gk.gain.setValueAtTime(0, t); gk.gain.setValueAtTime(B.knack, t); gk.gain.setTargetAtTime(0, t + 0.001, 0.004);
    const z = [];
    for (let i = 0; i < B.anzahl; i++) z.push(t + 0.03 + i * (B.summ.dauer + B.luecke));
    return summer(st, B.summ, z) + 0.02;
  } },

  // -------------------------------------------------------------- Treffer
  treffer: { bus: 'ereignis', baue(st, s) {
    const B = st.K.ereignis.treffer, t = st.t, p = B.pegel * (0.25 + 0.75 * s), m = (b) => mische(b, s);
    let e = t;
    // 1) Druckstoß: Sinus, Tonhöhe stürzt ab — läuft mit dem Krachen durch die Sättigung
    const zerrEin = st.gain(1), zerrAus = st.gain(p);
    zerrEin.connect(st.former(verzerrKurve(B.zerr, 0.08))).connect(zerrAus).connect(st.aus);
    const D = B.druck, o = st.osc('sine', m(D.f) * v(st, 0.08), t), gd = st.gain(0);
    o.frequency.exponentialRampToValueAtTime(D.ende, t + m(D.fallS));
    o.connect(gd).connect(zerrEin);
    e = Math.max(e, huelle(gd.gain, t, 0.002, m(D.halten), m(D.abkling), m(D.pegel)));
    // 2) Krachen: weißes Rauschen, Anschlag < 1 ms, Tiefpass schließt schnell
    const C = B.krach, w = st.rausch('weiss', t), lk = st.filter('lowpass', m(C.hell), 0), gk = st.gain(0);
    lk.frequency.setValueAtTime(m(C.hell) * v(st, 0.1), t);
    lk.frequency.exponentialRampToValueAtTime(m(C.dumpf), t + m(C.fallS));
    w.connect(lk).connect(gk).connect(zerrEin);
    e = Math.max(e, huelle(gk.gain, t, 0.0006, 0.004, m(C.abkling), m(C.pegel)));
    // 3) Körper: braunes Rauschen, tief
    const W = B.wumm, gw = st.gain(0);
    st.rausch('braun', t).connect(st.filter('lowpass', m(W.tief), 0)).connect(gw).connect(st.aus);
    e = Math.max(e, huelle(gw.gain, t, 0.003, 0.03, m(W.abkling), W.pegel * p));
    // 4) Panzerplatten: rosa Rauschen durch 3 Bandpässe (Güte 5–8), Frequenz sinkt → Ächzen/Dröhnen, kein Ton
    const PL = B.platten, gp = st.gain(0), r = st.rausch('rosa', t), dp = m(PL.abkling), q = m(PL.q);
    const wahl = PL.f.map((f) => [f, st.rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    for (const [f0] of wahl) {
      const f = f0 * v(st, 0.07), bp = st.filter('bandpass', f, q);
      bp.frequency.setValueAtTime(f, t);
      bp.frequency.exponentialRampToValueAtTime(f * (1 - PL.aechz * (0.5 + st.rnd())), t + dp);
      r.connect(bp).connect(gp);
    }
    gp.connect(st.aus);
    e = Math.max(e, huelle(gp.gain, t + 0.004, 0.006, 0.02, dp, m(PL.pegel) * p));
    // 5) Trümmer-Rieseln: kurze Rauschkörner, Abstände wachsen, Pegel fällt
    const R = B.riesel, n = Math.round(m(R.anzahl)), dauer = m(R.dauer), br = st.filter('bandpass', R.f[0], R.q), gr = st.gain(0);
    w.connect(br).connect(gr).connect(st.aus);
    gr.gain.setValueAtTime(0, t);
    let z = t + R.ab;
    for (let i = 0; i < n; i++) {
      const x = (z - t) / (dauer + R.ab), h = m(R.pegel) * p * (0.3 + 0.7 * st.rnd()) * Math.pow(Math.max(0, 1 - x), 1.5);
      br.frequency.setValueAtTime(zwischen(st.rnd, R.f), z);
      gr.gain.setValueAtTime(h, z); gr.gain.setTargetAtTime(0, z + 0.0015, 0.003 + st.rnd() * 0.01);
      z += (dauer / Math.max(1, n)) * (0.3 + 1.4 * st.rnd()) * (0.5 + x * 1.5);
      if (z > t + R.ab + dauer) break;
    }
    return Math.max(e, z + 0.06);
  } },

  // -------------------------------------------------------------- Alarm-Wechsel (Horn)
  alarmRot: { bus: 'alarm', baue(st) { return horn(st, st.K.alarm.rot); } },
  alarmGelb: { bus: 'alarm', baue(st) { return horn(st, st.K.alarm.gelb); } },
  alarmGruen: { bus: 'alarm', baue(st) { return horn(st, st.K.alarm.gruen); } },
};

/** Gefechts-Horn (12 Knoten): Sägezahn + Rechteck, gegeneinander verstimmt (Schwebung, rau) → Schnarren (Membran,
 *  Amplitudenmodulation mit Sägezahn) → Sättigung (schief: gerade Obertöne) → Trichter-Bandpass + etwas Höhen-Rasseln
 *  → Stoß-Hüllkurve. Jeder Stoß: Tonhöhe zieht am Anfang hoch und fällt am Ende ab. */
function horn(st, H) {
  const t = st.t;
  const a = st.osc('sawtooth', H.f, t), b = st.osc('square', H.f, t);
  a.detune.value = -H.verstimm; b.detune.value = H.verstimm;
  const rauh = st.gain(1 - H.schnarr / 2), lfo = st.osc('sawtooth', H.schnarrHz * v(st, 0.03), t), lt = st.gain(H.schnarr / 2);
  lfo.connect(lt).connect(rauh.gain);
  const form = st.former(verzerrKurve(H.verzerr, H.asym)), g = st.gain(0), hoch = st.gain(0.22);
  a.connect(rauh); b.connect(rauh);
  rauh.connect(st.gain(H.treib)).connect(form);
  form.connect(st.filter('bandpass', H.trichter, H.q)).connect(g);
  form.connect(st.filter('highpass', H.trichter * 2, 0)).connect(hoch).connect(g);
  g.connect(st.aus);
  g.gain.setValueAtTime(0, t);
  let z = t;
  for (let k = 0; k < H.gruppen; k++) {
    for (let j = 0; j < H.gruppe; j++) {
      const f = H.f * (j % 2 === 1 ? H.tiefer : 1), d = H.stoss;
      for (const o of [a, b]) {
        o.frequency.setValueAtTime(f * H.anlauf, z);
        o.frequency.exponentialRampToValueAtTime(f, z + H.anlaufS);
        o.frequency.setValueAtTime(f, z + d - H.abfallS);
        o.frequency.exponentialRampToValueAtTime(f * H.abfall, z + d);
      }
      g.gain.setValueAtTime(0, z);
      g.gain.linearRampToValueAtTime(H.pegel, z + H.an);
      g.gain.setValueAtTime(H.pegel, z + d - H.aus);
      g.gain.linearRampToValueAtTime(0, z + d);
      z += d + (j < H.gruppe - 1 ? H.luecke : 0);
    }
    if (k < H.gruppen - 1) z += H.pause + H.luecke;
  }
  return z + 0.02;
}
