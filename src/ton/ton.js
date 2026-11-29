// ZWECK: Ton der Gefechtszentrale (R28, Toningenieur; Nutzer: „immersive Sounds … hauptsächlich für das CIC“).
//        Alles synthetisch mit Web Audio — keine Tondateien, keine Bibliothek. Grundschicht (grundschicht.js),
//        Einzelklänge (rezepte.js), Mischung, Raumhall und räumliche Quellen hier.
// LIEFERT: erstelleTon({ AudioKontext?, saat?, dokument?, K? }) → { start(), setzeLautstaerke(0..1), stumm(bool),
//          get an, inBruecke(bool), ereignis(name, staerke = 1, ort = null) → bool, aktualisiere(dt, lage),
//          setzeHoerer(pos, vor, oben?), setzeSichtbar(bool), messe(), neuAufbauen(), hoerprobe(melde?), lageVorgabe (Objekt|null),
//          entsorge(), get istStumm, get lautstaerke, KLANG, test }
//   R30: Alarm = verzerrtes Horn, Treffer = Metall-Einschlag in fünf Schichten (rezepte.js); Messung ohne Browser mit
//   dem Prüfstand (pruefstand.js, nur Tests).
//   Ereignisse: knopf, schalter, posten, aufstehen, schritt, wegpunkt, prio, meldung, treffer (staerke 0..1),
//   flackern (staerke 0..1), stromausfall (staerke = Dauer s), stromAn, alarm (staerke 0 grün, 1 gelb, 2 rot).
//   lage = { flakRate 0..1, alarm 'gruen'|'gelb'|'rot', schaden 0..1, stromAus bool }. ort = { x, y, z } Raum-Meter.
// REGEL: AudioContext erst in start() (aus einer Nutzergeste aufrufen: Klick/Taste) — davor ist alles still und kostet
//        nichts. aktualisiere() legt KEINE Knoten an (nur Planung an Kanten + Aufräumen). Ereignis-Knoten leben nur
//        bis zum Ende ihres Klangs; je Bus höchstens KLANG.mix.deckel Stimmen (die älteste wird abgeblendet).
//        Verdeckter Tab → Kontext pausiert, Ereignisse werden verworfen (nicht gesammelt und später abgespielt).
//        Stumm → Ereignisse bauen nichts. Kein DOM außer dem Sichtbarkeits-Lauscher (abschaltbar mit dokument: null).
// WARUM Strom-Lage UND Strom-Ereignis: raum.stromAus (Getter) ist die Wahrheit — lage.stromAus gewinnt, das Ereignis
//        „stromausfall“ hält den Ausfall zusätzlich mindestens `staerke` s (falls die Lage ein Bild zu spät kommt).
import { KLANG } from './klang.js';
import { REZEPTE } from './rezepte.js';
import { erstelleGrundschicht } from './grundschicht.js';
import { starteHoerprobe } from './hoerprobe.js';
import { zufall, erzeugeRauschen, erzeugeHall, halte, richtePanner, mische } from './werkzeug.js';

const BUSSE = ['grund', 'bedienung', 'ereignis', 'alarm'];
const ALARM_REZEPT = ['alarmGruen', 'alarmGelb', 'alarmRot'];
const LEER = { flakRate: 0, alarm: 'gruen', schaden: 0, stromAus: false };
const misch = { ...LEER };
const klemme = (x, a, b) => (Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : a);
/** Kennlinie der Ausgangs-Sicherung: |x| ≤ knie linear, darüber tanh-Knie Richtung decke (wird nie erreicht). */
function sicherungsKurve({ knie, decke }) {
  const n = 2049, c = new Float32Array(n), w = decke - knie;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= knie ? a : knie + w * Math.tanh((a - knie) / w));
  }
  return c;
}

export { KLANG };

export function erstelleTon({ AudioKontext = globalThis.AudioContext ?? globalThis.webkitAudioContext, saat = 28,
                              dokument = globalThis.document, K = KLANG } = {}) {
  const rnd = zufall(saat);
  let ctx = null, grund = null, mittel = null;
  let master, begrenzer, trim, sicherung, analyser, hall, hallPegel, grundEin, duck, puffer;
  const bus = {}, send = {};
  const stimmen = { bedienung: [], ereignis: [], alarm: [] };
  let gewollt = false, stummF = false, lautst = 1, inBr = false, sichtbar = true;
  let stromAusBis = 0, lageStromAus = false;
  const letzte = { alarmStufe: -1, alarmZeit: -99, trefferZeit: -99, trefferS: 0 };
  const zaehler = { gebaut: 0, verworfen: 0, abgeblendet: 0, knotenGesamt: 0, je: {} };

  // ------------------------------------------------------------ Aufbau (einmal, in start())
  function aufbauen() {
    const M = K.mix;
    master = ctx.createGain(); master.gain.value = stummF ? 0 : lautst * M.gesamt;
    begrenzer = ctx.createDynamicsCompressor();
    const L = M.begrenzer;
    begrenzer.threshold.value = L.schwelle; begrenzer.knee.value = L.knie; begrenzer.ratio.value = L.verhaeltnis;
    begrenzer.attack.value = L.angriff; begrenzer.release.value = L.freigabe;
    trim = ctx.createGain(); trim.gain.value = M.ausgang;
    analyser = ctx.createAnalyser(); analyser.fftSize = 2048; puffer = new Float32Array(analyser.fftSize);
    // R30 Sicherung: weiche Decke NACH dem Begrenzer. WARUM: der Browser-Kompressor hebt mit seiner automatischen
    // Aufholverstärkung (~+4,5 dB) auch Spitzen an, die er bei sehr steilen Einschlägen zu spät erwischt (Prüfstand:
    // Gefecht ≈ −0,4 dBFS). Die Kennlinie ist bis M.sicherung.knie linear und erreicht die Decke nie → < −1 dBFS sicher.
    sicherung = ctx.createWaveShaper(); sicherung.curve = sicherungsKurve(M.sicherung); sicherung.oversample = '2x';
    master.connect(begrenzer).connect(trim).connect(sicherung).connect(ctx.destination);
    sicherung.connect(analyser);
    hall = ctx.createConvolver(); hall.buffer = erzeugeHall(ctx, K.hall, rnd);
    hallPegel = ctx.createGain(); hallPegel.gain.value = M.hallPegel;
    hall.connect(hallPegel).connect(master);
    for (const b of BUSSE) {
      bus[b] = ctx.createGain(); bus[b].gain.value = M.busse[b];
      send[b] = ctx.createGain(); send[b].gain.value = M.hall[b];
      bus[b].connect(master); bus[b].connect(send[b]).connect(hall);
    }
    grundEin = ctx.createGain(); grundEin.gain.value = inBr ? 1 : 0;
    duck = ctx.createGain(); duck.gain.value = 1;
    grundEin.connect(duck).connect(bus.grund);
    mittel = erzeugeRauschen(ctx, 3, rnd);
    grund = erstelleGrundschicht({ ctx, ziel: grundEin, rauschen: mittel, rnd, K });
  }

  // ------------------------------------------------------------ Stimmen
  function raeume(s) {
    if (s.frei) return;
    s.frei = true;
    for (const q of s.quellen) q.onended = null;
    for (const n of s.knoten) n.disconnect();
    const liste = stimmen[s.bus], i = liste.indexOf(s);
    if (i >= 0) liste.splice(i, 1);
  }
  function blende(s, jetzt) {
    if (!s.aktiv) return;
    s.aktiv = false; zaehler.abgeblendet++;
    halte(s.aus.gain, jetzt); s.aus.gain.setTargetAtTime(0, jetzt, 0.006);
    for (const q of s.quellen) q.stop(jetzt + 0.04);
    s.ende = jetzt + 0.05;
  }
  /** Platz im Bus schaffen: älteste aktive Stimme abblenden; abklingende über dem Doppelten sofort weg. */
  function platz(b, jetzt, alle = false) {
    const liste = stimmen[b], max = K.mix.deckel[b];
    let aktiv = 0;
    for (const s of liste) if (s.aktiv) aktiv++;
    for (let i = 0; i < liste.length && (alle ? aktiv > 0 : aktiv >= max); i++) if (liste[i].aktiv) { blende(liste[i], jetzt); aktiv--; }
    while (liste.length >= max * 2) raeume(liste[0]);
  }
  function fege(jetzt) {
    for (const b in stimmen) {
      const liste = stimmen[b];
      for (let i = liste.length - 1; i >= 0; i--) if (liste[i].ende <= jetzt) raeume(liste[i]);
    }
  }

  /** Baukasten für ein Rezept: merkt jeden Knoten, startet Quellen zur gewünschten Zeit. */
  function baue(name, staerke, ort) {
    const R = REZEPTE[name], b = R.bus, jetzt = ctx.currentTime, t = jetzt + K.mix.vorlauf;
    fege(jetzt);
    platz(b, jetzt, b === 'alarm');
    const knoten = [], quellen = [];
    const merk = (n) => { knoten.push(n); return n; };
    const aus = merk(ctx.createGain());
    if (ort) aus.connect(merk(richtePanner(ctx.createPanner(), K.raum, ort))).connect(bus[b]);
    else aus.connect(bus[b]);
    const st = {
      ctx, K, rnd, t, aus,
      gain(v) { const g = merk(ctx.createGain()); g.gain.value = v; return g; },
      filter(typ, f, q = 0.707) { const n = merk(ctx.createBiquadFilter()); n.type = typ; n.frequency.value = f; n.Q.value = q; return n; },
      former(kurve) { const n = merk(ctx.createWaveShaper()); n.curve = kurve; n.oversample = '2x'; return n; }, // R30: Sättigung (Horn, Einschlag)
      osc(typ, f, ab = t) { const o = merk(ctx.createOscillator()); o.type = typ; o.frequency.value = f; o.start(ab); quellen.push(o); return o; },
      rausch(farbe, ab = t) {
        const q = merk(ctx.createBufferSource()); q.buffer = mittel[farbe]; q.loop = true;
        q.start(ab, rnd() * (mittel.sekunden - 0.5)); quellen.push(q); return q;
      },
    };
    const ende = R.baue(st, staerke);
    for (const q of quellen) q.stop(ende + 0.03);
    const s = { name, bus: b, knoten, quellen, aus, ende: ende + 0.06, aktiv: true, frei: false };
    if (quellen.length) quellen[quellen.length - 1].onended = () => raeume(s);
    stimmen[b].push(s);
    zaehler.gebaut++; zaehler.knotenGesamt += knoten.length; zaehler.je[name] = (zaehler.je[name] || 0) + 1;
    return s;
  }

  // ------------------------------------------------------------ Schnittstelle J
  function start() {
    gewollt = true;
    if (!AudioKontext) return Promise.resolve(false);
    if (!ctx) {
      try { ctx = new AudioKontext({ latencyHint: 'interactive' }); } catch { return Promise.resolve(false); }
      aufbauen();
    }
    if (!sichtbar) return Promise.resolve(false);
    return Promise.resolve(ctx.resume?.()).then(() => ctx.state === 'running', () => false);
  }

  function anwendenMaster() {
    if (!ctx) return;
    const jetzt = ctx.currentTime, z = stummF ? 0 : lautst * K.mix.gesamt;
    halte(master.gain, jetzt); master.gain.linearRampToValueAtTime(z, jetzt + 0.05);
  }
  function setzeLautstaerke(v) { lautst = klemme(v, 0, 1); anwendenMaster(); }
  function stumm(b) { stummF = !!b; anwendenMaster(); }

  function inBruecke(b) {
    b = !!b;
    if (b === inBr) return;
    inBr = b;
    if (!ctx) return;
    const jetzt = ctx.currentTime;
    halte(grundEin.gain, jetzt); grundEin.gain.setTargetAtTime(b ? 1 : 0, jetzt, K.mix.blende / 3);
  }

  function setzeSichtbar(b) {
    sichtbar = !!b;
    if (!ctx) return;
    if (!sichtbar) ctx.suspend?.();
    else if (gewollt) ctx.resume?.();
  }
  const sichtLauscher = () => setzeSichtbar(!dokument.hidden);
  if (dokument?.addEventListener) { dokument.addEventListener('visibilitychange', sichtLauscher); sichtbar = !dokument.hidden; }

  const bereit = () => !!ctx && ctx.state === 'running' && sichtbar;

  function ereignis(name, staerke = 1, ort = null) {
    if (!ctx || !grund) return false;
    const jetzt = ctx.currentTime, t = jetzt + K.mix.vorlauf;
    // Zustands-Ereignisse der Grundschicht: nur Planung, keine Knoten — gelten auch stumm/verdeckt
    if (name === 'stromausfall') { stromAusBis = jetzt + klemme(staerke, 0.2, 30); grund.stromAus(t); return true; }
    if (name === 'stromAn') { stromAusBis = 0; if (!lageStromAus) grund.stromAn(t); return true; }
    if (name === 'flackern') { if (bereit() && !stummF && inBr) grund.flackern(klemme(staerke, 0, 1), t); return true; }
    if (name === 'alarm') {
      const stufe = Math.round(klemme(staerke, 0, 2));
      // WARUM nur beim Wechsel: der Alarmton soll ankündigen, nicht dauern — gleiche Stufe nochmal bleibt still
      if (stufe === letzte.alarmStufe) return false;
      const erster = letzte.alarmStufe < 0;
      letzte.alarmStufe = stufe; letzte.alarmZeit = jetzt;
      grund.setzeAlarm(['gruen', 'gelb', 'rot'][stufe], t);
      if (erster && stufe === 0) return false;     // Spielbeginn auf Grün: keine „Entwarnung“
      if (!bereit() || stummF) { zaehler.verworfen++; return false; }
      baue(ALARM_REZEPT[stufe], 1, null);
      return true;
    }
    const R = REZEPTE[name];
    if (!R || name.startsWith('alarm')) return false;
    if (!bereit() || stummF) { zaehler.verworfen++; return false; }
    let s = klemme(staerke, 0, 1);
    if (name === 'treffer') {
      const T = K.ereignis.treffer;
      if (jetzt - letzte.trefferZeit < T.abstand && s <= letzte.trefferS) { zaehler.verworfen++; return false; }
      letzte.trefferZeit = jetzt; letzte.trefferS = s;
      const D = K.mix.duck;
      if (s >= D.ab) { // R30: Ducking wächst mit der Stärke (leichter Treffer drückt kaum, schwerer fast weg)
        const x = (s - D.ab) / (1 - D.ab), tief = mische([D.leicht, D.tief], x), halt = mische(D.halten, x);
        if (tief < duck.gain.value) { halte(duck.gain, t); duck.gain.setTargetAtTime(tief, t, 0.015); duck.gain.setTargetAtTime(1, t + halt, D.zurueck / 3); }
      }
    }
    if (s <= 0) s = 0.05;
    baue(name, s, ort);
    return true;
  }

  function aktualisiere(dt, lage) {
    if (!ctx || !grund) return;
    const jetzt = ctx.currentTime;
    fege(jetzt);
    if (ctx.state !== 'running' || !sichtbar) return;
    let L = lage || LEER;
    const t = jetzt + K.mix.vorlauf;
    if (api.lageVorgabe) { // Hörprobe: Vorgabe gewinnt (festes Objekt, keine Allokation je Bild)
      const v = api.lageVorgabe;
      misch.flakRate = v.flakRate ?? L.flakRate; misch.alarm = v.alarm ?? L.alarm; misch.schaden = v.schaden ?? L.schaden; misch.stromAus = v.stromAus ?? L.stromAus;
      L = misch;
    }
    dt = klemme(dt, 0, 0.1);           // nach langer Pause (Tab, Haltepunkt) keine Salve nachholen
    if (L.alarm !== undefined) grund.setzeAlarm(L.alarm, t); // nur an Kanten wirksam
    lageStromAus = L.stromAus === true;
    const aus = lageStromAus || jetzt < stromAusBis;
    if (aus && grund.strom) grund.stromAus(t);
    else if (!aus && !grund.strom) grund.stromAn(t);
    if (inBr && !stummF) grund.takt(dt, t, L);
  }

  /** Hörer = Kopf der Brücken-Kamera (Raum-Meter). vor/oben: Richtungen (normiert oder nicht). Je Bild erlaubt. */
  function setzeHoerer(pos, vor, oben = { x: 0, y: 1, z: 0 }) {
    if (!ctx) return;
    const h = ctx.listener;
    if (h.positionX) {
      h.positionX.value = pos.x; h.positionY.value = pos.y; h.positionZ.value = pos.z;
      h.forwardX.value = vor.x; h.forwardY.value = vor.y; h.forwardZ.value = vor.z;
      h.upX.value = oben.x; h.upY.value = oben.y; h.upZ.value = oben.z;
    } else {
      h.setPosition?.(pos.x, pos.y, pos.z);
      h.setOrientation?.(vor.x, vor.y, vor.z, oben.x, oben.y, oben.z);
    }
  }

  /** Messwerte: lebende Ereignis-Knoten, Stimmen je Bus, feste Grundschicht-Knoten, Spitzenpegel (dBFS) am Ausgang. */
  function messe() {
    let knoten = 0;
    const st = {};
    for (const b in stimmen) { st[b] = stimmen[b].length; for (const s of stimmen[b]) knoten += s.knoten.length; }
    let spitze = 0;
    if (analyser) { analyser.getFloatTimeDomainData(puffer); for (let i = 0; i < puffer.length; i++) { const a = Math.abs(puffer[i]); if (a > spitze) spitze = a; } }
    return { knoten, stimmen: st, grundKnoten: grund?.knoten ?? 0, spitzeDb: spitze > 0 ? 20 * Math.log10(spitze) : -Infinity,
             zaehler, grundZaehler: grund?.zaehler, zustand: ctx?.state ?? 'aus' };
  }

  /** Nach Änderungen an KLANG (Konsole): Buspegel neu setzen und die Grundschicht neu aufbauen. */
  function neuAufbauen() {
    if (!ctx) return;
    for (const b of BUSSE) { bus[b].gain.value = K.mix.busse[b]; send[b].gain.value = K.mix.hall[b]; }
    hallPegel.gain.value = K.mix.hallPegel; trim.gain.value = K.mix.ausgang;
    const war = grund;
    grund = erstelleGrundschicht({ ctx, ziel: grundEin, rauschen: mittel, rnd, K });
    if (war.rot) grund.setzeAlarm('rot', ctx.currentTime);
    if (!war.strom) grund.stromAus(ctx.currentTime);
    war.entsorge();
    anwendenMaster();
  }

  function entsorge() {
    dokument?.removeEventListener?.('visibilitychange', sichtLauscher);
    if (!ctx) return;
    for (const b in stimmen) while (stimmen[b].length) raeume(stimmen[b][0]);
    grund?.entsorge();
    for (const n of [master, begrenzer, trim, sicherung, analyser, hall, hallPegel, grundEin, duck, ...Object.values(bus), ...Object.values(send)]) n.disconnect();
    ctx.close?.();
    ctx = null; grund = null;
  }

  const api = {
    lageVorgabe: null,
    hoerprobe: (melde = (x) => console.log(x)) => starteHoerprobe(api, { melde }),
    start, setzeLautstaerke, stumm, inBruecke, ereignis, aktualisiere, setzeHoerer, setzeSichtbar, messe, neuAufbauen, entsorge,
    get an() { return bereit() && !stummF; },
    get lautstaerke() { return lautst; }, get istStumm() { return stummF; },
    KLANG: K,
    test: { get sicherung() { return sicherung; }, get trim() { return trim; }, stimmen, get ctx() { return ctx; }, get grund() { return grund; }, get master() { return master; }, get duck() { return duck; } },
  };
  return api;
}
