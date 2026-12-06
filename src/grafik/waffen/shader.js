// ZWECK: Shader der Flak-Effekte (Leuchtspur, Glühen = Mündungsblitz + Detonationskern, Rauchwolke mit Fake-Licht).
// LIEFERT: spurMaterial({ breite?, farbeRand?, farbeKern?, bruecke? (R39: Gatling-Spur mit aAnteil), minPx? (R41) }), gluehMaterial({ minPx?, rand?, hof? }),
//          rauchMaterial({ blumenkohl? }), rauchBandMaterial() (R41) → THREE.ShaderMaterial (gemeinsame Uniform uPixel,
//          R37: gemeinsame Uniform uSonne aller Rauch-Materialien — die Flak-Grafik setzt beide je Bild)
// R40 (Nutzer: „Look der Flak-Sperre nach den Referenzbildern“): zwei OPTIONEN, ohne sie bleibt jeder Shader wie bisher
//          (Raketen, Angreifer, NB nutzen die alten Varianten):
//          · rauchMaterial({ blumenkohl: true }) — klumpiger Ballen (Mitte + 5 Wülste), Farbrampe Kern → Glut → Rand → brauner
//            Rauch über aGlut (= Temperatur 0..1), Uniform uKlumpen (0 = Kugel wie bisher, 1 = Blumenkohl).
//          · gluehMaterial({ hof: true, minPx }) — ferne Kerne bekommen einen weichen Lichthof (Uniform uHof) und eine
//            Mindestgröße in px (sonst flimmern ferne Treffer unter 1 px weg).
// R41 (Nutzer: „Geschosse von Artillerie und Zerleger größer und mit dünnem Rauchschweif“):
//          · spurMaterial({ minPx }) — Mindestbreite in px als Uniform (Standard 1 = bisherige Rechnung, gleicher Shader-Code
//            für Funken/Angreifer → kein zusätzliches Programm). Die Gatling-Brücke bleibt unverändert.
//          · rauchBandMaterial() — dünner Rauchschweif aus stehenden Band-Segmenten (neues Programm, einmal beim Start).
// REGEL: Alle Effekte sind Billboards auf InstancedBufferGeometry (ein Draw-Call je Art), Welt-Koordinaten in den
//        Attributen, Mesh im Ursprung. HDR gedeckelt (min 30), pow nur mit max(basis, 0). Kein Licht in der Szene nötig.
import * as THREE from 'three';

/** Weltmeter je Bildschirmpixel in 1 m Entfernung (vom Grafikmodul jedes Bild gesetzt). */
export const uPixel = { value: 0.001 };
/** R37: Sonnenrichtung im Kamera-Raum, geteilt von allen rauchMaterial() (Flak-Grafik setzt sie je Bild). WARUM geteilt:
 *  die Raketen-Grafik hat keine Kamera — ihr Rauch soll trotzdem gleich beleuchtet sein wie der Flak-Rauch. */
export const uSonne = { value: new THREE.Vector3(0, 0, 1) };

const additiv = { side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending };

// ---------- Leuchtspur: Band zwischen Schweif und Kopf, zur Kamera gedreht ----------
/** Leuchtspur. farbeRand/farbeKern (R14): Angreifer-Geschosse bekommen eine eigene Farbe; Standard = Flak (orange).
 *  bruecke (R39, > 0): Spur mit Instanz-Attribut aAnteil — nur die vorderen aAnteil der Spur tragen das bisherige
 *  Längsprofil (auf diesen Teil gestaucht), der Rest dahinter leuchtet konstant mit bruecke × Kopf-Helligkeit (Verbindung
 *  zum Kopf des vorigen Bildes, siehe flakgrafik GATLING_SPUR). aAnteil = 1 ergibt genau das alte Profil.
 *  Ohne bruecke (Angreifer, Raketen, NB-PDC) bleibt der Shader unverändert. */
export function spurMaterial({ breite = 0.35, farbeRand = [1.0, 0.42, 0.10], farbeKern = [1.0, 0.85, 0.55], bruecke = 0, minPx = 1 } = {}) {
  if (bruecke > 0) return spurMaterialBruecke(breite, farbeRand, farbeKern, bruecke);
  return new THREE.ShaderMaterial({
    ...additiv,
    uniforms: { uPixel, uBreite: { value: breite }, uRand: { value: new THREE.Vector3(...farbeRand) }, uKern: { value: new THREE.Vector3(...farbeKern) }, // m (R8: 0,7 -> 0,35, Nutzer: "kleiner")
      uMinPx: { value: minPx } }, // R41: Mindestbreite in px (Standard 1 = genau wie bis R40)
    vertexShader: /* glsl */`
      attribute vec3 aKopf; attribute vec3 aSchweif; attribute float aHell;
      uniform float uPixel; uniform float uBreite; uniform float uMinPx;
      varying vec2 vUv; varying float vHell;
      void main() {
        vec3 p = mix(aSchweif, aKopf, position.y);
        vec3 achse = aKopf - aSchweif + vec3(0.0, 1e-4, 0.0);
        vec3 zurKam = cameraPosition - p;
        vec3 seite = normalize(cross(achse, zurKam) + vec3(1e-6));
        // WARUM Mindestbreite + Helligkeit x Flaechenverhaeltnis: ferne Spuren duenner als 1 px blinken sonst unter Bloom
        // R41: Mindestbreite uMinPx (schwere Granaten 2 px) — WARUM: ab ~650 m wären 0,35 m und 0,7 m beide 1 px breit,
        // „doppelt so groß“ würde dort nur doppelt so hell statt doppelt so breit
        float b = max(uBreite, uMinPx * uPixel * length(zurKam)); // mind. uMinPx px
        vHell = aHell * uBreite / b;
        p += seite * position.x * b * 0.5;
        vUv = position.xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uRand; uniform vec3 uKern;
      varying vec2 vUv; varying float vHell;
      void main() {
        float quer = max(1.0 - abs(vUv.x), 0.0);
        float laengs = pow(max(vUv.y, 0.0), 1.6);
        vec3 farbe = mix(uRand, uKern, laengs * quer) * vHell * quer * quer * laengs;
        gl_FragColor = vec4(min(farbe, vec3(30.0)), 1.0);
      }`,
  });
}

/** R39: Leuchtspur mit Brücke (siehe spurMaterial). Vertex wie spurMaterial + aAnteil; WARUM eigene Variante statt
 *  Umbau: Angreifer-/Raketen-Spuren haben kein aAnteil-Attribut und sollen ihren Shader unverändert behalten. */
function spurMaterialBruecke(breite, farbeRand, farbeKern, bruecke) {
  return new THREE.ShaderMaterial({
    ...additiv,
    uniforms: { uPixel, uBreite: { value: breite }, uRand: { value: new THREE.Vector3(...farbeRand) }, uKern: { value: new THREE.Vector3(...farbeKern) },
      uBruecke: { value: bruecke } },
    vertexShader: /* glsl */`
      attribute vec3 aKopf; attribute vec3 aSchweif; attribute float aHell; attribute float aAnteil;
      uniform float uPixel; uniform float uBreite;
      varying vec2 vUv; varying float vHell; varying float vAnteil;
      void main() {
        vec3 p = mix(aSchweif, aKopf, position.y);
        vec3 achse = aKopf - aSchweif + vec3(0.0, 1e-4, 0.0);
        vec3 zurKam = cameraPosition - p;
        vec3 seite = normalize(cross(achse, zurKam) + vec3(1e-6));
        float b = max(uBreite, 1.0 * uPixel * length(zurKam)); // mind. 1 px
        vHell = aHell * uBreite / b;
        vAnteil = aAnteil;
        p += seite * position.x * b * 0.5;
        vUv = position.xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uRand; uniform vec3 uKern; uniform float uBruecke;
      varying vec2 vUv; varying float vHell; varying float vAnteil;
      void main() {
        float quer = max(1.0 - abs(vUv.x), 0.0);
        // heller Teil = vordere vAnteil der Spur, altes Profil darauf gestaucht (vAnteil = 1: genau wie spurMaterial)
        float a = max(vAnteil, 1e-4);
        float laengs = pow(max((vUv.y - (1.0 - a)) / a, 0.0), 1.6);
        // Bruecke nur, wenn es einen Rest gibt (vAnteil < 1): schwach und konstant bis zum Schweif
        laengs = max(laengs, uBruecke * step(1e-4, 1.0 - vAnteil));
        vec3 farbe = mix(uRand, uKern, laengs * quer) * vHell * quer * quer * laengs;
        gl_FragColor = vec4(min(farbe, vec3(30.0)), 1.0);
      }`,
  });
}

// ---------- Glühen: runder additiver Fleck (Blitz, Kern) ----------
/** R37 Optionen (ohne = Shader wie bis R36): minPx = Mindest-Bildschirmradius in px (WARUM: ein Raketen-Antrieb muss auch in
 *  5 km als Punkt sichtbar bleiben — ohne Mindestgröße fiele er unter 1 px und flimmerte weg). rand = [r, g, b] Randfarbe:
 *  Kern aFarbe (weiß), Saum in rand (grün = Feind). */
export function gluehMaterial({ minPx = 0, rand = null, hof = false } = {}) {
  if (hof) return gluehMaterialHof(minPx);
  const mit = minPx > 0 || rand;
  if (mit) return new THREE.ShaderMaterial({
    ...additiv,
    uniforms: { uPixel, uMinPx: { value: minPx }, uRand: { value: new THREE.Vector3(...(rand ?? [0, 0, 0])) } },
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute float aGroesse; attribute vec3 aFarbe;
      uniform float uPixel; uniform float uMinPx;
      varying vec2 vUv; varying vec3 vFarbe;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        float d = max(-mv.z, 0.0);
        float r = max(min(aGroesse, 300.0 * uPixel * d), uMinPx * uPixel * d); // Mindest- und Höchstgröße in px
        mv.xy += position.xy * r;
        vUv = position.xy; vFarbe = aFarbe;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uRand;
      varying vec2 vUv; varying vec3 vFarbe;
      void main() {
        float f = max(1.0 - length(vUv), 0.0);
        vec3 c = vFarbe * f * f * f * 1.6 + uRand * f * (1.0 - f) * 2.5; // weißer Kern, farbiger Saum
        gl_FragColor = vec4(min(c, vec3(30.0)), 1.0);
      }`,
  });
  return new THREE.ShaderMaterial({
    ...additiv,
    uniforms: { uPixel },
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute float aGroesse; attribute vec3 aFarbe;
      uniform float uPixel;
      varying vec2 vUv; varying vec3 vFarbe;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        float r = min(aGroesse, 300.0 * uPixel * max(-mv.z, 0.0)); // <= 300 px Bildschirmradius (Ueberzeichnen)
        mv.xy += position.xy * r;
        vUv = position.xy; vFarbe = aFarbe;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vFarbe;
      void main() {
        float d = length(vUv);
        float f = max(1.0 - d, 0.0);
        f = f * f * (0.35 + 0.65 * f * f); // heller Kern, weicher Saum
        gl_FragColor = vec4(min(vFarbe * f, vec3(30.0)), 1.0);
      }`,
  });
}

/** R40: Glühen mit Lichthof für ferne Kerne (Referenz: ferne Treffer = kleine helle Punkte mit weichem, leicht grauem Hof).
 *  uHof (0..2, Regler lichthof) wird von der Flak-Grafik je Bild gesetzt. WARUM der Hof erst ab ~400 m und das Quad nur
 *  dann größer: nahe Kerne sind schon groß (bis 300 px) — ein 3-facher Hof dort kostete viel Füllrate und wäre ein
 *  Bloom-Doppel. Ferne Kerne sind wenige px groß, ihr Hof kostet kaum etwas.
 *  Mindestgröße minPx: kleiner gezeichnete Kerne werden auf minPx vergrößert und um r/rMin gedämpft (halb Energie-treu:
 *  der Punkt bleibt hell genug für Bloom, wird aber nicht zur Scheibe). Kern-Profil innerhalb r wie gluehMaterial(). */
function gluehMaterialHof(minPx) {
  return new THREE.ShaderMaterial({
    ...additiv,
    uniforms: { uPixel, uMinPx: { value: minPx }, uHof: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute float aGroesse; attribute vec3 aFarbe;
      uniform float uPixel; uniform float uMinPx; uniform float uHof;
      varying vec2 vUv; varying vec3 vFarbe; varying float vHof; varying float vQ;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        float d = max(-mv.z, 0.0);
        float r = min(aGroesse, 300.0 * uPixel * d);
        float rMin = uMinPx * uPixel * d, hell = 1.0;
        if (r < rMin) { hell = r / max(rMin, 1e-6); r = rMin; }
        float hof = uHof * smoothstep(400.0, 2000.0, d);
        float q = 1.0 + 1.1 * min(hof, 1.0); // Quad bis 2,1 × Kernradius (R40 Nachbesserung: Hof beherrschte das Bild)
        mv.xy += position.xy * r * q;
        vUv = position.xy * q; vFarbe = aFarbe * hell; vHof = hof; vQ = q;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vFarbe; varying float vHof; varying float vQ;
      void main() {
        float d = length(vUv);
        float f = max(1.0 - d, 0.0);
        f = f * f * (0.35 + 0.65 * f * f); // heller Kern, weicher Saum (wie gluehMaterial)
        // Hof: weiche Glocke, zum Quad-Rand auf 0; Farbe halb entsättigt (grau-warm wie unscharfe ferne Lichter)
        float hof = vHof * 0.028 * exp(-d * d * 1.1) * max(1.0 - d / vQ, 0.0);
        vec3 grau = vec3(dot(vFarbe, vec3(0.3333)));
        vec3 c = vFarbe * f + mix(vFarbe, grau, 0.5) * hof;
        gl_FragColor = vec4(min(c, vec3(30.0)), 1.0);
      }`,
  });
}

// ---------- R41: Rauchschweif als Band aus stehenden Segmenten ----------
/** Dünner Rauchschweif der schweren Granaten (Sorten 4/5/7). Ein Segment = Band von aA nach aB (WELT, Quad wie die
 *  Leuchtspur: x quer −1..1, y längs 0..1), zur Kamera gedreht, Breite aBreite (m), Deckkraft aAlpha. Fake-Licht wie
 *  rauchMaterial(): das Band wird als dünner Zylinder beleuchtet (Normale aus Querlage + Blick), Wrap-Sonne + Silberrand
 *  im Gegenlicht. Vormultipliertes Alpha wie rauchMaterial().
 *  Mindestbreite uMinPx px; schmaler gezeichnete Segmente werden verbreitert und um √(Breite/b) dünner — WARUM Wurzel
 *  statt Flächenverhältnis (Leuchtspur): ein 1-m-Schweif in 2 km wäre sonst fast unsichtbar, der Nutzer will ihn „hinter
 *  jedem Geschoss sehen“; dunkler Rauch flimmert unter Bloom nicht wie eine helle Spur.
 *  Nahe der Kamera (< 6 m) ausgeblendet: ein Segment quer durchs Bild wäre eine graue Wand. */
export function rauchBandMaterial({ minPx = 1.5 } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    uniforms: { uPixel, uSonne, uMinPx: { value: minPx } },
    vertexShader: /* glsl */`
      attribute vec3 aA; attribute vec3 aB; attribute float aBreite; attribute float aAlpha;
      uniform float uPixel; uniform float uMinPx;
      varying vec2 vUv; varying float vAlpha; varying vec3 vSeite;
      void main() {
        vec3 p = mix(aA, aB, position.y);
        vec3 achse = aB - aA + vec3(0.0, 1e-4, 0.0);
        vec3 zurKam = cameraPosition - p;
        float dist = length(zurKam);
        vec3 seite = normalize(cross(achse, zurKam) + vec3(1e-6));
        float b = max(aBreite, uMinPx * uPixel * dist);
        vAlpha = aAlpha * sqrt(aBreite / b) * smoothstep(6.0, 30.0, dist);
        p += seite * position.x * b * 0.5;
        vUv = position.xy;
        vSeite = normalize((viewMatrix * vec4(seite, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSonne; // Sonnenrichtung im Kamera-Raum
      varying vec2 vUv; varying float vAlpha; varying vec3 vSeite;
      void main() {
        float x = clamp(vUv.x, -1.0, 1.0);
        float quer = max(1.0 - abs(x), 0.0);
        if (vAlpha <= 0.002) discard;
        vec3 n = normalize(vSeite * x + vec3(0.0, 0.0, 1.0) * sqrt(max(1.0 - x * x, 0.0)));
        float wrap = clamp((dot(n, uSonne) + 0.5) / 1.5, 0.0, 1.0);
        vec3 farbe = vec3(0.2, 0.19, 0.18) * (wrap * 3.2 + 0.06);
        farbe += vec3(1.0, 0.93, 0.82) * 0.6 * pow(max(abs(x), 0.0), 2.0) * max(-uSonne.z, 0.0); // Silberrand Gegenlicht
        float a = quer * quer * (3.0 - 2.0 * quer) * vAlpha;
        gl_FragColor = vec4(min(farbe, vec3(30.0)) * a, a);
      }`,
  });
}

// ---------- Rauch: dunkle Kugel mit Fake-Beleuchtung (Lichtsetzer, Frühwarnung R6) ----------
/** blumenkohl (R40): siehe rauchBlumenkohl(); ohne Option bleibt der Shader wie bis R39 (Raketen-Rauch). */
export function rauchMaterial({ blumenkohl = false } = {}) {
  if (blumenkohl) return rauchBlumenkohl();
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true,
    // vormultipliertes Alpha: Farbe·a + Ziel·(1 − a)
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    uniforms: { uPixel, uSonne },
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute float aRadius; attribute float aAlpha; attribute float aGlut; attribute float aSaat;
      uniform float uPixel;
      varying vec2 vUv; varying float vAlpha; varying float vGlut; varying float vSaat;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        float dist = max(-mv.z, 0.0);
        float r = min(aRadius, 300.0 * uPixel * dist);
        // WARUM ausblenden nahe der Kamera: eine Wolke, die das Bild fuellt, kostet viel Fuellrate und verdeckt alles
        vAlpha = aAlpha * smoothstep(aRadius * 0.6 + 3.0, aRadius * 1.6 + 30.0, dist);
        mv.xy += position.xy * r;
        vUv = position.xy; vGlut = aGlut; vSaat = aSaat;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSonne; // Sonnenrichtung im Kamera-Raum
      varying vec2 vUv; varying float vAlpha; varying float vGlut; varying float vSaat;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rausch(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float r2 = dot(vUv, vUv);
        if (r2 >= 1.0 || vAlpha <= 0.002) discard;
        // zwei Rauschzugriffe (Lichtsetzer: <= 2) -> Klumpen am Rand und in der Normale
        float n1 = rausch(vUv * 2.6 + vSaat * 17.0), n2 = rausch(vUv * 6.3 - vSaat * 9.0);
        float rs = n1 * 0.65 + n2 * 0.35 - 0.5;
        vec3 n = normalize(vec3(vUv + rs * 0.5, sqrt(1.0 - r2)));
        float dichte = 1.0 - smoothstep(0.25, 1.0, sqrt(r2) + rs * 0.55); // WARUM so: smoothstep mit edge0 > edge1 ist in GLSL undefiniert
        float wrap = clamp((dot(n, uSonne) + 0.5) / 1.5, 0.0, 1.0);
        vec3 farbe = vec3(0.2, 0.19, 0.18) * (wrap * 4.0 * 0.8 + 0.05);             // Albedo 0,2 x Wrap x 4
        farbe += vec3(1.0, 0.93, 0.82) * 0.8 * pow(max(1.0 - n.z, 0.0), 2.0) * max(-uSonne.z, 0.0); // Silberrand Gegenlicht
        farbe += vec3(4.5, 1.7, 0.45) * vGlut * pow(max(n.z, 0.0), 3.0) * (0.6 + n1);              // Innenglut 0,4 s
        float a = dichte * vAlpha;
        gl_FragColor = vec4(min(farbe, vec3(30.0)) * a, a);
      }`,
  });
}

// ---------- R40: Glutballen „Blumenkohl“ (Referenz-Look der Flak-Sperre) ----------
/**
 * Ballen aus einer Mitte und 5 Wülsten auf einem Ring (Lage/Größe je Wolke aus aSaat, kein Rauschzugriff dafür) →
 * unregelmäßiger Umriss und eigene Licht-/Schattenseite je Wulst; dazu die bisherigen 2 Rauschzugriffe für den Rand.
 * aGlut ist hier die TEMPERATUR (0..1, die Flak-Grafik lässt sie in ~0,45 s abkühlen): heiß = Eigenleuchten mit der
 * Rampe Kern #fff2c0 → Glut #ffb040 → Rand #c8641e (Orange übertrieben, AgX entsättigt), kalt = brauner Rauch (#3c2a20
 * aufgehellt, Fake-Sonnenlicht wie bisher). Die Mitte jedes Wulstes ist heißer als sein Rand → der Rand kühlt zuerst.
 * WARUM Leuchten im Körper statt zusätzlichem Kern-Fleck: in der Referenz glüht der Ballen selbst; ein additiver
 * Fleck auf einer grauen Kugel wirkt wie „Watte mit Lampe“.
 * uKlumpen 0 = runde Kugel (Form wie bisher), 1 = Blumenkohl; uGlutKraft = Helligkeit des Eigenleuchtens.
 * Vormultipliertes Alpha wie rauchMaterial(); das Eigenleuchten wird mit a multipliert (leuchtet nur, wo Ballen ist).
 */
function rauchBlumenkohl() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    uniforms: { uPixel, uSonne, uKlumpen: { value: 1 }, uGlutKraft: { value: 6 } },
    vertexShader: /* glsl */`
      attribute vec3 aPos; attribute float aRadius; attribute float aAlpha; attribute float aGlut; attribute float aSaat;
      uniform float uPixel;
      varying vec2 vUv; varying float vAlpha; varying float vGlut; varying float vSaat;
      // Wülste je Wolke (nur von aSaat abhängig) EINMAL je Ecke statt je Pixel: Mitte xy, 1/Radius in z
      varying vec3 vW0; varying vec3 vW1; varying vec3 vW2; varying vec3 vW3; varying vec3 vW4;
      vec3 wulst(float k) {
        float w = aSaat * 6.2832 + k * 1.2566 + 0.7 * sin(aSaat * 40.0 + k * 2.1);
        float ab = 0.24 + 0.18 * fract(aSaat * 13.7 + k * 0.37);   // Abstand zur Mitte
        float rk = 0.32 + 0.24 * fract(aSaat * 7.3 + k * 0.61);    // Wulstradius (ab + rk <= 0,98 < 1; R40 gröber)
        // WARUM so breit gestreut: gleich große Wülste ergeben ein „Kleeblatt“, das sich bei vielen Ballen wiederholt
        return vec3(ab * cos(w), ab * sin(w), 1.0 / rk);
      }
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        float dist = max(-mv.z, 0.0);
        float r = min(aRadius, 300.0 * uPixel * dist);
        vAlpha = aAlpha * smoothstep(aRadius * 0.6 + 3.0, aRadius * 1.6 + 30.0, dist);
        mv.xy += position.xy * r;
        vUv = position.xy; vGlut = aGlut; vSaat = aSaat;
        vW0 = wulst(0.0); vW1 = wulst(1.0); vW2 = wulst(2.0); vW3 = wulst(3.0); vW4 = wulst(4.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSonne; uniform float uKlumpen; uniform float uGlutKraft;
      varying vec2 vUv; varying float vAlpha; varying float vGlut; varying float vSaat;
      varying vec3 vW0; varying vec3 vW1; varying vec3 vW2; varying vec3 vW3; varying vec3 vW4;
      // tiefster Wulst gewinnt (Vereinigung) → Falten dazwischen
      void nimm(vec3 W, inout float best, inout vec2 bq) {
        vec2 q = (vUv - W.xy) * W.z;
        float s = 1.0 - dot(q, q);
        if (s > best) { best = s; bq = q; }
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rausch(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float r2 = dot(vUv, vUv);
        if (r2 >= 1.0 || vAlpha <= 0.002) discard;
        float n1 = rausch(vUv * 2.0 + vSaat * 17.0), n2 = rausch(vUv * 4.8 - vSaat * 9.0);
        float rs = n1 * 0.65 + n2 * 0.35 - 0.5;
        // Klumpen: Mitte (Radius 0,62) + 5 Wülste (Lage aus dem Vertex-Shader)
        vec2 q0 = (vUv - 0.12 * vec2(sin(vSaat * 51.0), cos(vSaat * 37.0))) / 0.55, bq = q0; // Mitte leicht versetzt
        float best = 1.0 - dot(q0, q0);
        nimm(vW0, best, bq); nimm(vW1, best, bq); nimm(vW2, best, bq); nimm(vW3, best, bq); nimm(vW4, best, bq);
        // Dichte und Normale: Kugel (wie bisher) ↔ Wülste
        float dichteK = 1.0 - smoothstep(0.25, 1.0, sqrt(r2) + rs * 0.55);
        float dichteW = smoothstep(-0.05, 0.6, best + rs * 0.6); // weicher Rand — WARUM: hart umrissen wirkt der kalte Ballen wie ein Felsbrocken
        float dichte = mix(dichteK, dichteW, uKlumpen);
        vec3 nK = normalize(vec3(vUv + rs * 0.5, sqrt(1.0 - r2)));
        vec3 nW = normalize(vec3(bq * 0.8 + vUv * 0.5 + rs * 0.4, sqrt(max(1.0 - dot(bq, bq), 0.0)) + 0.3));
        vec3 n = normalize(mix(nK, nW, uKlumpen));
        float falte = mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.6, best), uKlumpen); // Schatten in den Falten
        // kalter Rauch: braun, Fake-Sonne mit Wrap + schwacher warmer Rand bei Gegenlicht
        float wrap = clamp((dot(n, uSonne) + 0.5) / 1.5, 0.0, 1.0);
        // dunkles Rotbraun (Referenz #3c2a20, etwas angehoben, sonst verschwindet es vor dem All), weicher beleuchtet als ein Körper
        vec3 farbe = vec3(0.10, 0.062, 0.042) * (wrap * 2.2 + 0.25) * falte;
        farbe += vec3(1.0, 0.85, 0.7) * 0.5 * pow(max(1.0 - n.z, 0.0), 2.0) * max(-uSonne.z, 0.0);
        // Temperatur: Wulst-Mitte heißer als Rand, etwas Rauschen → fleckiges Abkühlen
        float kern = mix(sqrt(max(1.0 - r2, 0.0)), clamp(best * 1.4 + 0.1, 0.0, 1.0) * (1.0 - 0.5 * sqrt(r2)), uKlumpen);
        float T = clamp(vGlut * (0.25 + kern) + (n1 - 0.5) * 0.25 * vGlut, 0.0, 1.25);
        vec3 e = vec3(0.55, 0.11, 0.012);                                  // Rand  #c8641e (übertrieben)
        e = mix(e, vec3(1.0, 0.30, 0.025), smoothstep(0.3, 0.65, T));    // Glut  #ffb040 (satter: AgX entsättigt helle Werte)
        e = mix(e, vec3(1.0, 0.72, 0.32), smoothstep(0.7, 1.05, T));     // Kern  #fff2c0
        float leucht = uGlutKraft * T * T * smoothstep(0.05, 0.3, T);
        farbe = farbe * (1.0 - smoothstep(0.2, 0.6, T)) + e * leucht;
        float a = dichte * vAlpha;
        gl_FragColor = vec4(min(farbe, vec3(30.0)) * a, a);
      }`,
  });
}
