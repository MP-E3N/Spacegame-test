// ZWECK: Klang-Rezepte für einzelne Ereignisse (R28, Toningenieur): Bedienung (knopf, schalter, posten, aufstehen,
//        schritt, wegpunkt, prio, meldung), Treffer und die drei Alarm-Wechsel. Jedes Rezept baut einen kleinen,
//        kurzlebigen Knotengraph über den Baukasten `st` (von ton.js) und liefert seine Endzeit.
// LIEFERT: REZEPTE = { name: { bus, baue(st, staerke) → endeZeit } } · MAX_KNOTEN (Obergrenze je Ereignis, Test)
// REGEL: Parameter nur aus KLANG (st.K). Zufall nur aus st.rnd (fester Generator). Keine Rampe mit
//        exponentialRamp auf ≤ 0. Quellen startet das Rezept selbst (st.osc/st.rausch mit Startzeit), gestoppt
//        werden sie vom Baukasten an der Endzeit.
// WARUM Bedienklänge so leise und kurz (≤ 0,3 s): sie kommen dutzendfach je Minute; laut oder lang würden sie die
//        Grundschicht zudecken und nerven. Nur Treffer und Alarm dürfen Raum füllen.
import { huelle, zwischen } from './werkzeug.js';

export const MAX_KNOTEN = 16;

const v = (st, streu) => 1 + streu * (st.rnd() * 2 - 1);  // leichte Abweichung je Auslösung

export const REZEPTE = {
  // -------------------------------------------------------------- Bedienung
  knopf: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.knopf, t = st.t;
    const g1 = st.gain(0); st.rausch('weiss', t).connect(st.filter('highpass', B.klickHoch * v(st, 0.1))).connect(g1).connect(st.aus);
    let e = huelle(g1.gain, t, 0.0005, 0.002, 0.014, B.klick * s);
    const o = st.osc('sine', B.koerper[0], t), g2 = st.gain(0);
    o.frequency.exponentialRampToValueAtTime(B.koerper[1], t + 0.03);
    o.connect(g2).connect(st.aus);
    e = Math.max(e, huelle(g2.gain, t, 0.001, 0, 0.05, B.koerperPegel * s));
    const tq = t + B.tonVerzug, q = st.osc('sine', B.ton, tq), g3 = st.gain(0);
    q.connect(g3).connect(st.aus);
    return Math.max(e, huelle(g3.gain, tq, 0.004, B.tonDauer * 0.6, B.tonDauer * 0.8, B.tonPegel));
  } },

  schalter: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.schalter, t = st.t, t2 = t + B.abstand * v(st, 0.3);
    const g = st.gain(0); st.rausch('weiss', t).connect(st.filter('highpass', B.hoch)).connect(g).connect(st.aus);
    g.gain.setValueAtTime(0, t);
    g.gain.setValueAtTime(B.klick * s * 0.55, t); g.gain.setTargetAtTime(0, t + 0.001, 0.0025);   // Hebel löst
    g.gain.setValueAtTime(B.klick * s, t2); g.gain.setTargetAtTime(0, t2 + 0.001, 0.004);          // rastet ein
    const f = st.osc('sine', B.feder * v(st, 0.08), t2), gf = st.gain(0);
    f.connect(gf).connect(st.aus);
    return Math.max(t2 + 0.03, huelle(gf.gain, t2, 0.001, 0, 0.09, B.federPegel * s));
  } },

  posten: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.posten, t = st.t;
    const gk = st.gain(0); st.rausch('rosa', t).connect(st.filter('bandpass', B.knarzF * v(st, 0.12), 5)).connect(gk).connect(st.aus);
    gk.gain.setValueAtTime(0, t); let z = t; while (z < t + 0.26) { gk.gain.linearRampToValueAtTime(B.knarz * s * (0.3 + 0.7 * st.rnd()), z + 0.01); z += 0.025 + st.rnd() * 0.035; }
    gk.gain.setTargetAtTime(0, z, 0.03);
    const gd = st.gain(0); st.rausch('braun', t).connect(st.filter('lowpass', 220)).connect(gd).connect(st.aus);
    huelle(gd.gain, t + 0.02, 0.01, 0.02, 0.15, B.knarz * s * 1.4);              // Sitz fängt das Gewicht
    const tq = t + B.tonVerzug, o = st.osc('sine', B.ton[0], tq), gt = st.gain(0);
    o.frequency.setValueAtTime(B.ton[1], tq + 0.07);                              // Pult meldet „bereit“
    o.connect(gt).connect(st.aus);
    return Math.max(z + 0.12, huelle(gt.gain, tq, 0.005, 0.12, 0.08, B.tonPegel));
  } },

  aufstehen: { bus: 'bedienung', baue(st, s) {
    const B = st.K.bedienung.aufstehen, t = st.t;
    const bp = st.filter('bandpass', B.knarzF[0], 4), gk = st.gain(0);
    bp.frequency.exponentialRampToValueAtTime(B.knarzF[1], t + 0.3);
    st.rausch('rosa', t).connect(bp).connect(gk).connect(st.aus);
    gk.gain.setValueAtTime(0, t); let z = t; while (z < t + 0.3) { gk.gain.linearRampToValueAtTime(B.knarz * s * (0.25 + 0.75 * st.rnd()), z + 0.01); z += 0.02 + st.rnd() * 0.04; }
    gk.gain.setTargetAtTime(0, z, 0.03);
    const gr = st.gain(0); st.rausch('rosa', t + 0.05).connect(st.filter('highpass', 1600)).connect(gr).connect(st.aus);
    huelle(gr.gain, t + 0.05, 0.08, 0.1, 0.2, B.rascheln * s);
    const tq = t + 0.06, o = st.osc('sine', B.ton[0], tq), gt = st.gain(0);
    o.frequency.setValueAtTime(B.ton[1], tq + 0.07);                              // Pult geht in Ruhe
    o.connect(gt).connect(st.aus);
    return Math.max(z + 0.12, t + 0.5, huelle(gt.gain, tq, 0.005, 0.1, 0.08, B.tonPegel));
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
    const gr = st.gain(0);
    st.rausch('weiss', t).connect(st.filter('bandpass', zwischen(st.rnd, B.rasselF), 6)).connect(gr).connect(st.aus);
    gr.gain.setValueAtTime(0, t);
    let z = t + 0.004; const n = 2 + Math.floor(st.rnd() * 2);
    for (let i = 0; i < n; i++) { gr.gain.setValueAtTime(B.rassel * k * (1 - i * 0.3), z); gr.gain.setTargetAtTime(0, z + 0.001, 0.008); z += 0.018 + st.rnd() * 0.03; }
    const kl = st.osc('sine', zwischen(st.rnd, B.klingF), t), gk = st.gain(0);
    kl.connect(gk).connect(st.aus);
    return Math.max(e, z + 0.04, huelle(gk.gain, t + 0.003, 0.001, 0, 0.15, B.kling * k));
  } },

  wegpunkt: { bus: 'bedienung', baue(st) {
    const B = st.K.bedienung.wegpunkt, t = st.t;
    const o = st.osc('sine', B.toene[0], t), o2 = st.osc('triangle', B.toene[0] * 2, t), g = st.gain(0), lp = st.filter('lowpass', B.tief);
    o.connect(g); o2.connect(lp).connect(g); g.connect(st.aus);
    g.gain.setValueAtTime(0, t);
    let z = t;
    for (const f of B.toene) {
      o.frequency.setValueAtTime(f, z); o2.frequency.setValueAtTime(f * 2, z);
      g.gain.linearRampToValueAtTime(B.pegel, z + 0.004);
      g.gain.setValueAtTime(B.pegel, z + B.dauer * 0.6);
      g.gain.linearRampToValueAtTime(0, z + B.dauer);
      z += B.dauer + B.luecke;
    }
    return z + 0.02;
  } },

  prio: { bus: 'bedienung', baue(st) {
    const B = st.K.bedienung.prio, t = st.t;
    const o = st.osc('square', B.f, t), g = st.gain(0);
    o.connect(st.filter('bandpass', B.band, 1.5)).connect(g).connect(st.aus);
    g.gain.setValueAtTime(0, t);
    let z = t;
    for (let i = 0; i < B.anzahl; i++) {
      g.gain.linearRampToValueAtTime(B.pegel, z + 0.002);
      g.gain.setValueAtTime(B.pegel, z + B.dauer - 0.005);
      g.gain.linearRampToValueAtTime(0, z + B.dauer);
      z += B.dauer + B.luecke;
    }
    return z;
  } },

  meldung: { bus: 'bedienung', baue(st) {
    const B = st.K.bedienung.meldung, t = st.t;
    const o = st.osc('triangle', B.toene[0], t), g = st.gain(0);
    o.connect(g).connect(st.aus);
    g.gain.setValueAtTime(0, t);
    let z = t;
    for (const f of B.toene) {
      o.frequency.setValueAtTime(f, z);
      g.gain.setTargetAtTime(B.pegel, z, 0.003);    // WARUM setTarget statt Rampe: Rampe nach setTarget ist je Browser verschieden
      g.gain.setTargetAtTime(0, z + 0.02, B.dauer / 3);
      z += B.dauer;
    }
    return z + B.dauer;
  } },

  // -------------------------------------------------------------- Treffer
  treffer: { bus: 'ereignis', baue(st, s) {
    const B = st.K.ereignis.treffer, t = st.t, p = B.pegel * (0.25 + 0.75 * s);
    // Einschlag: Sinus fällt (Rumpf gibt nach) + braunes Rauschen durch Tiefpass
    const o = st.osc('sine', B.fall[0] * v(st, 0.1), t), go = st.gain(0);
    o.frequency.exponentialRampToValueAtTime(B.fall[1], t + B.fallS);
    o.connect(go).connect(st.aus);
    let e = huelle(go.gain, t, 0.004, 0.04, B.fallS * (0.8 + s * 0.6), p);
    const gw = st.gain(0);
    st.rausch('braun', t).connect(st.filter('lowpass', B.wummTief * (0.7 + 0.6 * s), 0.8)).connect(gw).connect(st.aus);
    e = Math.max(e, huelle(gw.gain, t, 0.003, 0.03, 0.35 + 0.5 * s, B.wumm * p));
    // Metallklang: drei unharmonische Teiltöne, klingen lange und leise nach (die Spanten singen)
    const gk = st.gain(0), dk = zwischen(st.rnd, B.klangS) * (0.6 + 0.4 * s), stimm = v(st, 0.1);
    for (let i = 0; i < 3; i++) st.osc('sine', B.klang[(i + Math.floor(st.rnd() * 2)) % B.klang.length] * stimm, t).connect(gk);
    gk.connect(st.aus);
    e = Math.max(e, huelle(gk.gain, t + 0.008, 0.004, 0.02, dk, B.klangPegel * p));
    if (s >= B.stark) {
      // schwer: Trümmer/Verkleidung rasseln nach
      const gr = st.gain(0);
      st.rausch('weiss', t + 0.05).connect(st.filter('bandpass', 1200, 2)).connect(gr).connect(st.aus);
      gr.gain.setValueAtTime(0, t);
      let z = t + 0.06;
      while (z < t + 0.7) { gr.gain.setValueAtTime(B.rassel * p * (0.2 + 0.8 * st.rnd()) * (1 - (z - t) / 0.8), z); gr.gain.setTargetAtTime(0, z + 0.002, 0.01); z += 0.02 + st.rnd() * 0.06; }
      e = Math.max(e, z + 0.05);
    }
    return e;
  } },

  // -------------------------------------------------------------- Alarm-Wechsel
  alarmRot: { bus: 'alarm', baue(st) {
    const B = st.K.alarm.rot, t = st.t;
    const o1 = st.osc('sawtooth', B.toene[0], t), o2 = st.osc('sawtooth', B.toene[0], t), lp = st.filter('lowpass', B.tief, 1.2), g = st.gain(0);
    o2.detune.value = B.verstimm;
    o1.connect(lp); o2.connect(lp); lp.connect(g).connect(st.aus);
    g.gain.setValueAtTime(0, t);
    let z = t;
    for (let w = 0; w < B.wiederholung; w++) {
      for (const f of B.toene) {
        o1.frequency.setValueAtTime(f, z); o2.frequency.setValueAtTime(f, z);
        g.gain.linearRampToValueAtTime(B.pegel, z + B.anstieg);
        g.gain.setValueAtTime(B.pegel, z + B.dauer - 0.05);
        g.gain.linearRampToValueAtTime(0, z + B.dauer);
        z += B.dauer + B.luecke;
      }
      z += B.pause;
    }
    return z;
  } },

  alarmGelb: { bus: 'alarm', baue(st) { return glocke(st, st.K.alarm.gelb); } },
  alarmGruen: { bus: 'alarm', baue(st) { return glocke(st, st.K.alarm.gruen); } },
};

/** Zwei weiche Glockentöne (Grundton + ein Teilton), z. B. Bereitschaft / Entwarnung. */
function glocke(st, B) {
  const t = st.t;
  const o1 = st.osc('sine', B.toene[0], t), o2 = st.osc('sine', B.toene[0] * B.teil, t), gt = st.gain(0.25), g = st.gain(0);
  o1.connect(g); o2.connect(gt).connect(g); g.connect(st.aus);
  g.gain.setValueAtTime(0, t);
  let z = t;
  for (const f of B.toene) {
    o1.frequency.setValueAtTime(f, z); o2.frequency.setValueAtTime(f * B.teil, z);
    g.gain.setTargetAtTime(B.pegel, z, 0.002);     // weich aus dem Nachklang des ersten Tons (kein Knacks)
    g.gain.setTargetAtTime(0, z + 0.01, B.abkling / 4);
    z += B.luecke;
  }
  return z + B.abkling;
}
