// ZWECK: Treffer-Effekte in der begehbaren Brücke (R25, Nutzerwunsch 5): Funkenschauer (glühende Streifen mit Schwerkraft,
//        Abprall am Boden) und Rauchschwaden (weich, dunkelgrau, wenig deckend, steigen, wachsen, sammeln sich unter der Decke).
// LIEFERT: erstelleBrueckenEffekte({ szene, funken, rauch, grenze?, zufall? }) →
//          { treffer(staerke 0..1, { funken = true, rauch = true, anker } = {}), aktualisiere(dt, kamera), zaehler: { funken, rauch }, bildhoehe(px), entsorge(), netze }
//          · funken: [{ pos: Vector3, normal: Vector3 }] (normal = aus der Fläche heraus), rauch: [{ pos: Vector3, normal? }]
//          · grenze (optional): { minX, maxX, minZ, maxZ, decke } — Wände/Decke für Abprall und Rauchdecke
//            (z. B. raum.begehbar.grenze + decke); ohne grenze nur Boden y = 0 und Decke 3,7 m.
//          · zufall (optional): () → [0, 1), Standard Math.random — für reproduzierbare Tests.
//          · STAERKE (Export): wie die Stärke in Anker/Teilchen/Dauer übersetzt wird (zum Nachstellen).
// REGEL: Feste Vorräte (MAX_FUNKEN, MAX_RAUCH, je 8 Quellen); aktualisiere() legt KEINE Objekte an. Volle Vorräte →
//        ältester Platz wird ersetzt (Ring). 2 Draw-Calls (Funken additiv, Rauch vormultipliert normal gemischt), ohne
//        Treffer 0 (Netze unsichtbar). Keine Lichter — das Flackern macht der Raum (raum.stoerung); der Rauch LIEST die
//        Lichter der Szene (Farbe × Stärke / Abstand²) und flackert/färbt sich deshalb von selbst mit Alarm und Störung.
//        Zufall ist hier erlaubt: reine Grafik, nicht src/sim/.
// WARUM Funken ≤ 4 (linear HDR) und 6–10 mm breit: Bloom setzt bei 1,1 ein (Stärke 0,55) — dünne, kurze Streifen
//        bekommen einen feinen Schein; große helle Flächen würden das halbe Bild weiß blühen lassen.
// WARUM Rauch ≤ 0,75 (linear) und dunkle Albedo: er darf nie aufblühen; er soll das Licht schlucken, nicht leuchten.
import * as THREE from 'three';

export const MAX_FUNKEN = 600;
export const MAX_RAUCH = 48;
const MAX_QUELLEN = 8;

/** Übersetzung Stärke s (0..1) → Effekt. Lineare Formeln a + b·s, damit man sie leicht nachstellen kann. */
export const STAERKE = {
  ankerFunken: (s) => 1 + Math.floor(3 * s + 1e-6),         // 0,2 → 1 · 0,5 → 2 · 0,7 → 3 · 1 → 4
  funkenJeAnker: (s) => Math.round(20 + 100 * s),           // 0,2 → 40 · 0,5 → 70 · 1 → 120
  funkenDauer: (s) => 0.06 + 0.34 * s,                      // s, so lange sprüht ein Anker nach (Hälfte sofort)
  funkenTempo: (s) => 1.5 + 4.5 * s,                        // m/s Höchsttempo entlang der Normale
  rauchAb: 0.35,                                            // darunter kein Rauch
  ankerRauch: (s) => (s > 0.7 ? 2 : 1),
  rauchJeAnker: (s) => Math.round(4 + 8 * (s - 0.35) / 0.65), // 0,5 → 6 · 1 → 12 Kugeln je Anker
  rauchDauer: (s) => 0.3 + 0.7 * s,                         // s Ausstoß (≤ 1 s) — Kugeln leben 3–6 s, alles ≤ 6 s nach Treffer
};

const G = 9.81;
const VERSCHLUSS = 0.022;   // s „Belichtungszeit“ der Funken-Streifen (Länge = Tempo × Verschluss)
const STREIF_MAX = 0.25;    // m längster Streifen
const RAUCH_ALBEDO = 0.14;  // dunkelgrau
const RAUCH_LEBEN_MAX = 6.0;
const RAUCH_LICHT_MAX = 0.6; // linear; × Wrap ≤ 1,25 → ≤ 0,75 — bleibt unter der Bloom-Schwelle 1,1

const klemme = (w, a, b) => (w < a ? a : w > b ? b : w);
const glatt = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------- Shader ----------------
const uPixel = { value: 2 * Math.tan((70 * Math.PI) / 360) / 1080 }; // Weltmeter je Pixel in 1 m (fov 70, 1080 px)

/** Funken: kameragewandtes Band zwischen Schweif und Kopf, Kapselprofil (auch als runder Blitz, wenn Kopf = Schweif). */
function funkenMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    uniforms: { uPixel },
    vertexShader: /* glsl */`
      attribute vec3 aKopf; attribute vec3 aSchweif; attribute vec3 aFarbe; attribute float aBreite;
      uniform float uPixel;
      varying vec2 vUv; varying vec3 vFarbe; varying float vL;
      void main() {
        vec4 k = viewMatrix * vec4(aKopf, 1.0), s = viewMatrix * vec4(aSchweif, 1.0);
        float dist = max(-0.5 * (k.z + s.z), 0.01);
        // WARUM Mindestbreite 1 px + Helligkeit × Flächenverhältnis: dünnere Streifen blinken unter Bloom/MSAA
        float b = max(aBreite, uPixel * dist);
        vFarbe = aFarbe * (aBreite / b);
        // WARUM im Kamera-Raum: die Bildrichtung des Streifens ist dort einfach xy; Blick längs des Streifens → runder Fleck
        vec2 d = k.xy - s.xy; float l = length(d);
        vec2 r = l > 1e-5 ? d / l : vec2(1.0, 0.0);
        vec2 q = vec2(-r.y, r.x);
        float h = 0.5 * b;
        vec4 p = mix(s, k, position.y);
        p.xy += r * h * (2.0 * position.y - 1.0) + q * h * position.x;
        vL = l / b;            // Streifenlänge in Breiten
        vUv = position.xy;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vFarbe; varying float vL;
      void main() {
        // Abstand zur Mittellinie (Kapsel): Länge in halben Breiten, Kappen je 1 halbe Breite
        float lang = 2.0 * vL + 2.0;
        float u = vUv.y * lang;
        float dy = max(max(1.0 - u, u - (lang - 1.0)), 0.0);
        float d = length(vec2(vUv.x, dy));
        float f = max(1.0 - d, 0.0);
        f *= f;
        float schweif = mix(0.3, 1.0, vUv.y);  // Kopf heller als Schweif (heißes Ende vorn)
        gl_FragColor = vec4(min(vFarbe * f * schweif, vec3(30.0)), 1.0);
      }`,
  });
}

/** Rauch: weiche Kugel-Billboards, vormultipliertes Alpha, Licht vorab je Teilchen in JS geschätzt (aLicht). */
function rauchMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute float aRadius; attribute float aAlpha; attribute float aGlut; attribute float aSaat; attribute vec3 aLicht;
      varying vec2 vUv; varying float vAlpha; varying float vGlut; varying float vSaat; varying vec3 vLicht; varying vec3 vOben;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        float dist = max(-mv.z, 0.0);
        // WARUM ausblenden nahe der Kamera: eine Kugel um den Kopf füllt das Bild (Füllrate) und wirkt wie eine Wand
        vAlpha = aAlpha * smoothstep(0.15, 0.15 + aRadius * 1.3, dist);
        mv.xy += position.xy * aRadius;
        vUv = position.xy; vGlut = aGlut; vSaat = aSaat; vLicht = aLicht;
        vOben = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); // Deckenlicht kommt von oben
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vAlpha; varying float vGlut; varying float vSaat; varying vec3 vLicht; varying vec3 vOben;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rausch(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float r2 = dot(vUv, vUv);
        if (r2 >= 1.0 || vAlpha <= 0.002) discard;
        float n1 = rausch(vUv * 2.4 + vSaat * 17.0), n2 = rausch(vUv * 5.7 - vSaat * 9.0);
        float rs = n1 * 0.65 + n2 * 0.35 - 0.5;
        vec3 n = normalize(vec3(vUv + rs * 0.5, sqrt(1.0 - r2)));
        // WARUM edge0 < edge1: smoothstep mit vertauschten Kanten ist in GLSL undefiniert
        float dichte = 1.0 - smoothstep(0.15, 1.0, sqrt(r2) + rs * 0.6);
        float wrap = clamp((dot(n, vOben) + 0.6) / 1.6, 0.0, 1.0);
        vec3 farbe = vLicht * (0.35 + 0.9 * wrap);
        farbe += vec3(1.1, 0.42, 0.12) * vGlut * pow(max(n.z, 0.0), 2.0) * (0.5 + n1); // Glut der Trefferstelle, ≤ ~1
        float a = dichte * vAlpha;
        gl_FragColor = vec4(min(farbe, vec3(30.0)) * a, a);
      }`,
  });
}

/** Billboard-Quad (x ∈ −1..1, y ∈ 0..1 bzw. −1..1) als InstancedBufferGeometry mit Instanz-Attributen. */
function quadGeometrie(attribute, max, band) {
  const g = new THREE.InstancedBufferGeometry();
  const p = band ? [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0] : [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const puffer = {};
  for (const [name, n] of Object.entries(attribute)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a); puffer[name] = a;
  }
  g.instanceCount = 0;
  return { g, puffer };
}

/** Funkenfarbe über das Leben t (0..1): gelb-weiß → orange → dunkelrot → aus. Linear, Spitze ≤ 4. */
const FARB_T = [0, 0.18, 0.5, 0.8, 1];
const FARB_W = [[4.0, 3.3, 2.0], [3.4, 2.0, 0.6], [2.0, 0.6, 0.1], [0.8, 0.12, 0.02], [0, 0, 0]];
function funkenFarbe(t, aus, o) {
  let i = 0;
  while (i < FARB_T.length - 2 && t > FARB_T[i + 1]) i++;
  const f = klemme((t - FARB_T[i]) / (FARB_T[i + 1] - FARB_T[i]), 0, 1), a = FARB_W[i], b = FARB_W[i + 1];
  aus[o] = a[0] + (b[0] - a[0]) * f; aus[o + 1] = a[1] + (b[1] - a[1]) * f; aus[o + 2] = a[2] + (b[2] - a[2]) * f;
}

export function erstelleBrueckenEffekte({ szene, funken = [], rauch = [], grenze = null, zufall = Math.random }) {
  if (!szene?.isScene && !szene?.isObject3D) throw new Error('erstelleBrueckenEffekte: szene fehlt');
  const rnd = zufall;
  const DECKE = grenze?.decke ?? 3.7;
  const wand = grenze && Number.isFinite(grenze.minX) ? grenze : null;

  // ---------- Netze ----------
  const F = quadGeometrie({ aKopf: 3, aSchweif: 3, aFarbe: 3, aBreite: 1 }, MAX_FUNKEN, true);
  const R = quadGeometrie({ aPos: 3, aRadius: 1, aAlpha: 1, aGlut: 1, aSaat: 1, aLicht: 3 }, MAX_RAUCH, false);
  const fMat = funkenMaterial(), rMat = rauchMaterial();
  const fNetz = new THREE.Mesh(F.g, fMat), rNetz = new THREE.Mesh(R.g, rMat);
  // WARUM Rauch vor den Funken (renderOrder 1 vor 2): Funken hinter dem Rauch werden gedimmt, Funken davor bleiben hell —
  // umgekehrt würde der Rauch auch Funken vor ihm überdecken. Beide ohne Tiefenschreiben, mit Tiefentest.
  rNetz.renderOrder = 1; fNetz.renderOrder = 2;
  for (const m of [fNetz, rNetz]) { m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; szene.add(m); }
  fNetz.name = 'brueckeFunken'; rNetz.name = 'brueckeRauch';

  // ---------- Funken-Vorrat ----------
  const fPos = new Float32Array(MAX_FUNKEN * 3), fVel = new Float32Array(MAX_FUNKEN * 3);
  const fAlter = new Float32Array(MAX_FUNKEN), fLeben = new Float32Array(MAX_FUNKEN);
  const fHell = new Float32Array(MAX_FUNKEN), fBreite = new Float32Array(MAX_FUNKEN);
  const fArt = new Uint8Array(MAX_FUNKEN); // 0 frei · 1 Funke · 2 Blitz (kurzer runder Fleck an der Trefferstelle)
  let fRing = 0;

  // ---------- Rauch-Vorrat ----------
  const rPos = new Float32Array(MAX_RAUCH * 3), rVel = new Float32Array(MAX_RAUCH * 3);
  const rAlter = new Float32Array(MAX_RAUCH), rLeben = new Float32Array(MAX_RAUCH);
  const rR0 = new Float32Array(MAX_RAUCH), rR1 = new Float32Array(MAX_RAUCH), rA = new Float32Array(MAX_RAUCH);
  const rSaat = new Float32Array(MAX_RAUCH), rAn = new Uint8Array(MAX_RAUCH);
  let rRing = 0;

  // ---------- Quellen (Nachsprühen / Nachqualmen) ----------
  const qfAnker = new Int16Array(MAX_QUELLEN), qfRest = new Float32Array(MAX_QUELLEN), qfRate = new Float32Array(MAX_QUELLEN);
  const qfTopf = new Float32Array(MAX_QUELLEN), qfS = new Float32Array(MAX_QUELLEN); let qfRing = 0;
  const qrAnker = new Int16Array(MAX_QUELLEN), qrRest = new Float32Array(MAX_QUELLEN), qrRate = new Float32Array(MAX_QUELLEN);
  const qrTopf = new Float32Array(MAX_QUELLEN), qrS = new Float32Array(MAX_QUELLEN), qrZeit = new Float32Array(MAX_QUELLEN); let qrRing = 0;
  qfAnker.fill(-1); qrAnker.fill(-1);

  // Anker-Auswahl ohne Wiederholung (vorab angelegte Indexlisten, Fisher-Yates teilweise)
  const fIdx = Int16Array.from(funken.map((_, i) => i)), rIdx = Int16Array.from(rauch.map((_, i) => i));
  function waehle(idx, n) {
    n = Math.min(n, idx.length);
    for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (idx.length - i)); const t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    return n;
  }

  // ---------- Lichter der Szene (nur lesen) für die Rauchfarbe ----------
  const lichter = [];
  const sammle = (o) => { if (o.isLight) lichter.push(o); };
  function sammleLichter() { lichter.length = 0; szene.traverse(sammle); for (const l of lichter) l.updateWorldMatrix(true, false); }
  sammleLichter();
  let lichterGesucht = lichter.length > 0;

  /** Bestrahlungsstärke (linear RGB) am Punkt → Leuchtdichte des Rauchs = Albedo/π · E (wie Lambert in three). */
  function rauchLicht(x, y, z, aus, o) {
    let r = 0.004, g = 0.004, b = 0.004; // Hauch Umgebung (RoomEnvironment des Raums), damit Rauch nie reines Schwarz ist
    for (let i = 0; i < lichter.length; i++) {
      const l = lichter[i]; if (!l.visible) continue;
      let e = l.intensity;
      if (l.isPointLight || l.isSpotLight) {
        const m = l.matrixWorld.elements, dx = m[12] - x, dy = m[13] - y, dz = m[14] - z, d2 = dx * dx + dy * dy + dz * dz;
        // WARUM mind. 0,6 m: eine Schwade ist ein Volumen — eine Lampe darin soll sie nicht punktförmig ausbrennen
        e /= Math.max(l.decay === 2 ? d2 : Math.pow(d2, l.decay / 2), 0.36);
        if (l.distance > 0) { const q = d2 * d2 / (l.distance ** 4); e *= q >= 1 ? 0 : (1 - q) * (1 - q); }
        r += l.color.r * e; g += l.color.g * e; b += l.color.b * e;
      } else if (l.isHemisphereLight) {
        r += (l.color.r + l.groundColor.r) * 0.5 * e; g += (l.color.g + l.groundColor.g) * 0.5 * e; b += (l.color.b + l.groundColor.b) * 0.5 * e;
      } else if (l.isDirectionalLight) {
        r += l.color.r * e * 0.5; g += l.color.g * e * 0.5; b += l.color.b * e * 0.5;
      }
    }
    const k = RAUCH_ALBEDO / Math.PI;
    aus[o] = Math.min(r * k, RAUCH_LICHT_MAX); aus[o + 1] = Math.min(g * k, RAUCH_LICHT_MAX); aus[o + 2] = Math.min(b * k, RAUCH_LICHT_MAX);
  }

  // ---------- Erzeugen ----------
  function neuerFunke(a, s) {
    const anker = funken[a], n = anker.normal, p = anker.pos;
    const i = fRing; fRing = (fRing + 1) % MAX_FUNKEN;
    // Richtung = Normale + Streuung (Kugel, ~ 45°-Kegel), Tempo mit Stärke
    let ux = rnd() * 2 - 1, uy = rnd() * 2 - 1, uz = rnd() * 2 - 1;
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    let dx = n.x + ux * 0.85, dy = n.y + uy * 0.85, dz = n.z + uz * 0.85;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const v = STAERKE.funkenTempo(s) * (0.35 + 0.65 * rnd()) / dl;
    fPos[i * 3] = p.x + n.x * 0.02 + ux * 0.03; fPos[i * 3 + 1] = Math.max(p.y + n.y * 0.02 + uy * 0.03, 0); fPos[i * 3 + 2] = p.z + n.z * 0.02 + uz * 0.03;
    fVel[i * 3] = dx * v; fVel[i * 3 + 1] = dy * v; fVel[i * 3 + 2] = dz * v;
    fAlter[i] = 0; fLeben[i] = 0.4 + 0.8 * rnd();
    fHell[i] = 0.55 + 0.45 * rnd(); fBreite[i] = 0.006 + 0.004 * rnd(); fArt[i] = 1;
  }
  function neuerBlitz(a, s) {
    const anker = funken[a], n = anker.normal, p = anker.pos;
    const i = fRing; fRing = (fRing + 1) % MAX_FUNKEN;
    fPos[i * 3] = p.x + n.x * 0.03; fPos[i * 3 + 1] = Math.max(p.y + n.y * 0.03, 0); fPos[i * 3 + 2] = p.z + n.z * 0.03;
    fVel[i * 3] = fVel[i * 3 + 1] = fVel[i * 3 + 2] = 0;
    fAlter[i] = 0; fLeben[i] = 0.08; fHell[i] = 0.6 + 0.4 * s; fBreite[i] = 0.12 + 0.14 * s; fArt[i] = 2;
  }
  function neuerRauch(a, s, zeitSeitTreffer) {
    const anker = rauch[a], p = anker.pos, n = anker.normal;
    const i = rRing; rRing = (rRing + 1) % MAX_RAUCH;
    const ox = (rnd() - 0.5) * 0.15, oy = (rnd() - 0.5) * 0.1, oz = (rnd() - 0.5) * 0.15;
    rPos[i * 3] = p.x + ox + (n ? n.x * 0.15 : 0); rPos[i * 3 + 1] = p.y + oy + (n ? n.y * 0.15 : 0); rPos[i * 3 + 2] = p.z + oz + (n ? n.z * 0.15 : 0);
    // Austritt: etwas aus der Fläche heraus, dann Auftrieb (in aktualisiere)
    const aus = 0.25 + 0.35 * s;
    rVel[i * 3] = (n ? n.x * aus : 0) + (rnd() - 0.5) * 0.25; rVel[i * 3 + 1] = (n ? n.y * aus : 0) + 0.1 + 0.15 * rnd(); rVel[i * 3 + 2] = (n ? n.z * aus : 0) + (rnd() - 0.5) * 0.25;
    rAlter[i] = 0;
    // WARUM gekappt: alles ist spätestens RAUCH_LEBEN_MAX nach dem Treffer weg (Ausstoß ≤ 1 s, Leben ≥ 3 s bleibt)
    rLeben[i] = Math.min(3 + 3 * rnd(), Math.max(RAUCH_LEBEN_MAX - zeitSeitTreffer, 3));
    rR0[i] = 0.12 + 0.08 * rnd(); rR1[i] = 0.6 + 0.5 * rnd() + 0.3 * s;
    rA[i] = 0.22 + 0.2 * s; rSaat[i] = rnd(); rAn[i] = 1;
  }

  /** Nächster Rauch-Anker zum Punkt p (für anker-begrenzte Treffer: Rauch an derselben Stelle wie die Funken). */
  function naechsterRauch(p) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < rauch.length; i++) { const d = rauch[i].pos.distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  /**
   * Treffer-Stoß: Stärke 0..1 (Projektleitung: min(1, schaden / 45)). Mehrere Stöße überlagern sich.
   * Optionen (R27, Ambiente-Regisseur): funken/rauch = false schaltet die Art ab; anker = Höchstzahl Orte je Art
   * (1 = eine Stelle: der Rauch steigt dann am Rauch-Anker, der dem Funken-Ort am nächsten liegt). Ohne Optionen wie R25.
   */
  function treffer(staerke, { funken: mitFunken = true, rauch: mitRauch = true, anker } = {}) {
    const s = klemme(Number(staerke) || 0, 0, 1);
    if (s <= 0) return;
    const hoechst = Number.isFinite(anker) ? Math.max(0, Math.floor(anker)) : Infinity;
    if (hoechst === 0) return;
    let ersterFunke = -1;
    if (funken.length && mitFunken) {
      const n = waehle(fIdx, Math.min(STAERKE.ankerFunken(s), hoechst));
      ersterFunke = fIdx[0];
      const jeAnker = STAERKE.funkenJeAnker(s), dauer = STAERKE.funkenDauer(s);
      for (let k = 0; k < n; k++) {
        const a = fIdx[k];
        neuerBlitz(a, s);
        const sofort = Math.ceil(jeAnker * 0.5);
        for (let j = 0; j < sofort; j++) neuerFunke(a, s);
        const q = qfRing; qfRing = (qfRing + 1) % MAX_QUELLEN;
        qfAnker[q] = a; qfRest[q] = dauer; qfRate[q] = (jeAnker - sofort) / dauer; qfTopf[q] = 0; qfS[q] = s;
      }
    }
    const rauchAn = rauch.length && mitRauch && s > STAERKE.rauchAb;
    if (rauchAn) {
      const eineStelle = hoechst === 1 && ersterFunke >= 0;
      const n = eineStelle ? 1 : waehle(rIdx, Math.min(STAERKE.ankerRauch(s), hoechst));
      const jeAnker = STAERKE.rauchJeAnker(s), dauer = STAERKE.rauchDauer(s);
      for (let k = 0; k < n; k++) {
        const a = eineStelle ? naechsterRauch(funken[ersterFunke].pos) : rIdx[k];
        neuerRauch(a, s, 0);
        const q = qrRing; qrRing = (qrRing + 1) % MAX_QUELLEN;
        qrAnker[q] = a; qrRest[q] = dauer; qrRate[q] = (jeAnker - 1) / dauer; qrTopf[q] = 0; qrS[q] = s; qrZeit[q] = 0;
      }
    }
    if (mitFunken) fNetz.visible = true; // wie R25 (aktualisiere korrigiert auf die echte Zahl)
    rNetz.visible = rNetz.visible || !!rauchAn;
  }

  const zaehler = { funken: 0, rauch: 0 };
  let bildHoehe = 1080;
  // WARUM feste Listen: ein Array-Literal in der Bildschleife wäre ein neues Objekt je Bild
  const fPuffer = Object.values(F.puffer), rPuffer = Object.values(R.puffer);
  /** Nur die vorderen n Instanzen hochladen (gepackt). */
  function melde(a, n) { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }

  /** Ein Bild: Quellen sprühen nach, Teilchen bewegen sich, Puffer werden gepackt (nur lebende, vorne). */
  function aktualisiere(dt, kamera) {
    dt = klemme(Number(dt) || 0, 0, 0.1); // WARUM ≤ 0,1 s: nach Tab-Wechsel sonst Funken durch den Boden
    if (kamera?.isPerspectiveCamera) uPixel.value = 2 * Math.tan((kamera.fov * Math.PI) / 360) / bildHoehe / (kamera.zoom || 1);
    if (!lichterGesucht) { sammleLichter(); lichterGesucht = lichter.length > 0; }

    // Quellen
    for (let q = 0; q < MAX_QUELLEN; q++) {
      if (qfAnker[q] >= 0) {
        const t = Math.min(dt, qfRest[q]); qfTopf[q] += qfRate[q] * t; qfRest[q] -= dt;
        while (qfTopf[q] >= 1) { neuerFunke(qfAnker[q], qfS[q]); qfTopf[q] -= 1; }
        if (qfRest[q] <= 0) qfAnker[q] = -1;
      }
      if (qrAnker[q] >= 0) {
        const t = Math.min(dt, qrRest[q]); qrTopf[q] += qrRate[q] * t; qrRest[q] -= dt; qrZeit[q] += dt;
        while (qrTopf[q] >= 1) { neuerRauch(qrAnker[q], qrS[q], qrZeit[q]); qrTopf[q] -= 1; }
        if (qrRest[q] <= 0) qrAnker[q] = -1;
      }
    }

    // Funken
    const K = F.puffer.aKopf.array, S = F.puffer.aSchweif.array, C = F.puffer.aFarbe.array, B = F.puffer.aBreite.array;
    let nf = 0;
    for (let i = 0; i < MAX_FUNKEN; i++) {
      if (!fArt[i]) continue;
      fAlter[i] += dt;
      if (fAlter[i] >= fLeben[i]) { fArt[i] = 0; continue; }
      const o = i * 3;
      if (fArt[i] === 1) {
        fVel[o + 1] -= G * dt;
        const luft = 1 - 0.6 * dt; // leichter Luftwiderstand
        fVel[o] *= luft; fVel[o + 1] *= luft; fVel[o + 2] *= luft;
        fPos[o] += fVel[o] * dt; fPos[o + 1] += fVel[o + 1] * dt; fPos[o + 2] += fVel[o + 2] * dt;
        if (fPos[o + 1] <= 0) { // Boden: abprallen (verliert Hitze), zu langsam → erlischt
          fPos[o + 1] = 0;
          if (fVel[o + 1] < -0.8) { fVel[o + 1] *= -0.3; fVel[o] *= 0.55; fVel[o + 2] *= 0.55; fLeben[i] = fAlter[i] + (fLeben[i] - fAlter[i]) * 0.6; }
          else { fArt[i] = 0; continue; }
        }
        if (fPos[o + 1] > DECKE) { fPos[o + 1] = DECKE; fVel[o + 1] = -Math.abs(fVel[o + 1]) * 0.2; }
        if (wand) {
          if (fPos[o] < wand.minX) { fPos[o] = wand.minX; fVel[o] = Math.abs(fVel[o]) * 0.3; }
          else if (fPos[o] > wand.maxX) { fPos[o] = wand.maxX; fVel[o] = -Math.abs(fVel[o]) * 0.3; }
          if (fPos[o + 2] < wand.minZ) { fPos[o + 2] = wand.minZ; fVel[o + 2] = Math.abs(fVel[o + 2]) * 0.3; }
          else if (fPos[o + 2] > wand.maxZ) { fPos[o + 2] = wand.maxZ; fVel[o + 2] = -Math.abs(fVel[o + 2]) * 0.3; }
        }
      }
      const w = nf * 3, t = fAlter[i] / fLeben[i];
      K[w] = fPos[o]; K[w + 1] = fPos[o + 1]; K[w + 2] = fPos[o + 2];
      // Schweif = Weg während der „Belichtung“, gekappt; nie unter den Boden
      let sx = fVel[o] * VERSCHLUSS, sy = fVel[o + 1] * VERSCHLUSS, sz = fVel[o + 2] * VERSCHLUSS;
      const sl = Math.hypot(sx, sy, sz);
      if (sl > STREIF_MAX) { const k = STREIF_MAX / sl; sx *= k; sy *= k; sz *= k; }
      S[w] = fPos[o] - sx; S[w + 1] = Math.max(fPos[o + 1] - sy, 0); S[w + 2] = fPos[o + 2] - sz;
      if (fArt[i] === 2) {
        const h = fHell[i] * (1 - t) * (1 - t); // Blitz: kurz und schnell abfallend, Spitze ≤ 3,4
        C[w] = 3.4 * h; C[w + 1] = 2.5 * h; C[w + 2] = 1.4 * h;
      } else {
        funkenFarbe(t, C, w); C[w] *= fHell[i]; C[w + 1] *= fHell[i]; C[w + 2] *= fHell[i];
      }
      B[nf] = fBreite[i];
      nf++;
    }
    F.g.instanceCount = nf;
    for (let j = 0; j < fPuffer.length; j++) melde(fPuffer[j], nf);
    fNetz.visible = nf > 0;
    zaehler.funken = nf;

    // Rauch
    const P = R.puffer.aPos.array, RA = R.puffer.aRadius.array, AL = R.puffer.aAlpha.array, GL = R.puffer.aGlut.array;
    const SA = R.puffer.aSaat.array, LI = R.puffer.aLicht.array;
    let nr = 0;
    for (let i = 0; i < MAX_RAUCH; i++) {
      if (!rAn[i]) continue;
      rAlter[i] += dt;
      if (rAlter[i] >= rLeben[i]) { rAn[i] = 0; continue; }
      const o = i * 3, t = rAlter[i] / rLeben[i];
      const rad = rR0[i] + (rR1[i] - rR0[i]) * (1 - (1 - t) * (1 - t)); // wächst schnell, dann langsam
      // Auftrieb strebt 0,3 m/s an, waagrecht bremst die Luft; sanftes Wabern ohne Zufall je Bild
      const z = dt * 1.5;
      rVel[o] += (-rVel[o]) * z * 0.6 + Math.sin(rAlter[i] * 1.3 + rSaat[i] * 40) * 0.05 * dt;
      rVel[o + 1] += (0.3 - rVel[o + 1]) * z;
      rVel[o + 2] += (-rVel[o + 2]) * z * 0.6 + Math.cos(rAlter[i] * 1.1 + rSaat[i] * 23) * 0.05 * dt;
      rPos[o] += rVel[o] * dt; rPos[o + 1] += rVel[o + 1] * dt; rPos[o + 2] += rVel[o + 2] * dt;
      // Decke: Rauch staut sich darunter und breitet sich aus (WARUM 0,45·r: weicher Rand schneidet die Decke kaum sichtbar)
      const oben = DECKE - 0.45 * rad;
      if (rPos[o + 1] > oben) {
        rPos[o + 1] = oben; rVel[o + 1] = 0;
        const sp = 0.12 * dt * (rSaat[i] < 0.5 ? 1 : -1);
        rPos[o] += Math.cos(rSaat[i] * 6.283) * sp * 2; rPos[o + 2] += Math.sin(rSaat[i] * 6.283) * sp * 2;
      }
      if (rPos[o + 1] < 0.3 * rad) rPos[o + 1] = 0.3 * rad;
      if (wand) { rPos[o] = klemme(rPos[o], wand.minX, wand.maxX); rPos[o + 2] = klemme(rPos[o + 2], wand.minZ, wand.maxZ); }
      P[nr * 3] = rPos[o]; P[nr * 3 + 1] = rPos[o + 1]; P[nr * 3 + 2] = rPos[o + 2];
      RA[nr] = rad;
      AL[nr] = rA[i] * glatt(0, 0.08, t) * (1 - glatt(0.4, 1, t));
      GL[nr] = Math.max(1 - rAlter[i] / 0.4, 0) ** 2 * 0.8;
      SA[nr] = rSaat[i];
      rauchLicht(rPos[o], rPos[o + 1], rPos[o + 2], LI, nr * 3);
      nr++;
    }
    R.g.instanceCount = nr;
    for (let j = 0; j < rPuffer.length; j++) melde(rPuffer[j], nr);
    rNetz.visible = nr > 0;
    zaehler.rauch = nr;
  }

  /** Bildhöhe in Gerätepixeln (für die 1-px-Mindestbreite der Funken). Standard 1080. */
  function bildhoehe(px) { if (px > 0) bildHoehe = px; }

  function entsorge() {
    szene.remove(fNetz, rNetz);
    F.g.dispose(); R.g.dispose(); fMat.dispose(); rMat.dispose();
  }

  return { treffer, aktualisiere, zaehler, bildhoehe, entsorge, netze: { funken: fNetz, rauch: rNetz } };
}
