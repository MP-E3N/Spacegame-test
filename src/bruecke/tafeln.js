// ZWECK: Bedientafeln AUF den Pult-Schirmen der Brücke (R26, Nutzer: „die anwählbaren HUD-Bildschirme an den Stationen
//        sollen auf den Stationen projiziert und klickbar sein, nicht nochmal gesondert aufs HUD — aktuell sind die
//        Stationen nur Schmuck“). Die vorhandenen Tafeln der CIC (cic.pulte) werden in je einen Rahmen in Schirmgröße
//        umgehängt und per 4-Punkt-Projektion (Homographie als CSS matrix3d) genau auf die Schirmfläche des Pults gelegt —
//        echte DOM-Knöpfe in der Perspektive des Raums (auch beim Umsehen mit Alt und beim Treffer-Stoß).
//        R27 (Nutzer: „die Bildschirme zeigen erst das richtige Bild, wenn ich an der Station sitze — sie sollen schon
//        das richtige Bild zeigen“): ALLE Tafeln sind immer zu sehen, sobald man ihren Schirm sieht; bedienbar ist nur
//        die des übernommenen Postens. Sichtprüfung grob gegen raum.verdecker (kein Tiefentest in der DOM-Ebene),
//        Helligkeit folgt raum.schirmHell (Stromausfall/Flackern).
// LIEFERT: erstelleTafeln({ raum, cic }) → { zeige(id | null) (bedienbare Tafel), aktualisiere(kamera, an), rahmen(id, kamera)
//          → { stand, blick }, markiere(id | null), wurzel, get sichtbar }
//   rahmen(): Augpunkt vor dem Schirm, so dass er (bei Waffen/Technik mitsamt Lage-Schirm daneben) das Bild füllt.
// WARUM Homographie statt CSS3DRenderer: Chrome traf bei schräg stehenden Pulten (Waffen/Technik) im verschachtelten
//        preserve-3d die Knöpfe nicht (elementsFromPoint lieferte nur die Leinwand); ein flaches Element mit EINER
//        projektiven matrix3d wird zuverlässig getroffen.
// REGEL: Keine neuen Objekte je Bild (feste Vektoren). Sichtprüfung ≤ 10 Hz.
import * as THREE from 'three';

const BREITE = 640;                   // CSS-Pixel je Tafel (Breite); Höhe nach Seitenverhältnis des Schirms
const BREITE_JE_M = 800;              // R35: Navigator — CSS-Pixel je Meter Schirmbreite (0,45 m → 360 px), gedeckelt auf BREITE
const FUELLEN = { breite: 0.88, hoehe: 0.86 };
const MIN_PX = 36;                    // kleiner im Bild → nicht als DOM zeigen (die Schirm-Textur genügt)
// R33b: zoom-Stufe · R33e (Nutzer: Schrift „wieder nicht richtig angezeigt — hängt ggf. mit dem Zoom zusammen“): 3 px feste
// Toleranz fiel bei Kopfschwanken/Neigung/Ruck und großem Zoom ständig auf die unscharfe matrix3d zurück → Toleranz relativ
// zur Tafelbreite im Bild (6 %, mind. 3 px). Die eckgenaue Lage ist dann bis zu wenigen Pixeln genähert — lesbar geht vor.
const SCHARF = { anteil: 0.06, min: 3, stufe: 0.02 };

export function erstelleTafeln({ raum, cic }) {
  const wurzel = document.createElement('div');
  wurzel.id = 'tafel-ebene';
  document.body.append(wurzel);
  const tafeln = {};
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();

  /** Welt-Mitte, Achsen und Maße eines Schirm-Meshes (PlaneGeometry). */
  function flaeche(schirm) {
    schirm.updateWorldMatrix(true, false);
    schirm.matrixWorld.decompose(p, q, s);
    schirm.geometry.computeBoundingBox();
    const bb = schirm.geometry.boundingBox;
    return { mitte: p.clone(), q: q.clone(), w: (bb.max.x - bb.min.x) * s.x, h: (bb.max.y - bb.min.y) * s.y };
  }

  for (const id of Object.keys(raum.posten)) {
    const schirm = raum.posten[id].schirm, pulte = cic.pulte?.[id];
    if (!schirm || !pulte?.length) continue;
    const f = flaeche(schirm), { w, h } = f;
    // R35 (Setbauer: Navigator-Schirm halb so breit, 0,45 m): schmale Schirme bekommen weniger CSS-Pixel (je Meter wie ein
    // 0,8-m-Schirm), sonst würde die Schrift auf dem kleinen Schirm halb so groß. Nur Navigator: die Kapitänstafel (0,52 × 0,22)
    // ist auf 640 px Breite gestaltet (Schnellbefehle in Reihen) und bleibt so.
    const W = id === 'navigator' ? Math.round(Math.min(BREITE, BREITE_JE_M * w)) : BREITE, H = Math.round(W * h / w);
    const el = document.createElement('div');
    el.className = 'cic-schirmtafel tafel-' + id;
    el.style.width = W + 'px'; el.style.height = H + 'px';
    for (const e of pulte) el.append(e); // umhängen: Lauscher bleiben erhalten
    wurzel.append(el);
    const rechts = new THREE.Vector3(1, 0, 0).applyQuaternion(f.q), oben = new THREE.Vector3(0, 1, 0).applyQuaternion(f.q);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(f.q);
    const mitte = f.mitte.addScaledVector(normal, 0.004); // 4 mm vor dem Glas
    // Ecken in der Reihenfolge der Homographie: oben-links, oben-rechts, unten-rechts, unten-links (Bild-Oberseite = +Y)
    const ecken = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => mitte.clone().addScaledVector(rechts, a * w / 2).addScaledVector(oben, b * h / 2));
    // Rahmen zum Bedienen: Hauptschirm + (falls vorhanden) Lage-Schirm daneben zusammen (R27)
    let rM = mitte.clone(), rW = w, rH = h;
    const lage = raum.posten[id].lage, feld = raum.posten[id].schirmfeld;
    if (feld) { rM = feld.mitte.clone(); rW = feld.breite; rH = feld.hoehe; } // Setbauer R27: Haupt- + Lage-Schirm samt Rahmen
    else if (lage) {
      const g = flaeche(lage), d = g.mitte.clone().sub(mitte);
      const lx = d.dot(rechts), ly = d.dot(oben);
      const minX = Math.min(-w / 2, lx - g.w / 2), maxX = Math.max(w / 2, lx + g.w / 2);
      const minY = Math.min(-h / 2, ly - g.h / 2), maxY = Math.max(h / 2, ly + g.h / 2);
      rM = mitte.clone().addScaledVector(rechts, (minX + maxX) / 2).addScaledVector(oben, (minY + maxY) / 2);
      rW = maxX - minX; rH = maxY - minY;
    }
    // R33e: Piloten-Monitore auf der Navigator-Haube mit in den Rahmen nehmen (sonst oben angeschnitten) — ihre Ecken in die
    // Ebene des Schirmfelds gelegt (rechts/oben-Anteile) und das Rechteck erweitert
    // R34: Setbauer liefert ein Schirmfeld samt Aufsatz/Schwenkarm-Monitor — dann NICHT erweitern (der schräge Arm-Monitor
    // blähte den Rahmen per Projektion auf, Waffen-Tafel nur noch ~20 % der Bildbreite)
    const monitore = feld ? null : raum.posten[id].oben;
    if (monitore) {
      let minX = -rW / 2, maxX = rW / 2, minY = -rH / 2, maxY = rH / 2;
      for (const m of Object.values(monitore)) {
        m.updateWorldMatrix(true, false); m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox;
        for (const [x, y] of [[bb.min.x, bb.min.y], [bb.max.x, bb.min.y], [bb.min.x, bb.max.y], [bb.max.x, bb.max.y]]) {
          const d = m.localToWorld(new THREE.Vector3(x, y, 0)).sub(rM);
          const lx = d.dot(rechts), ly = d.dot(oben);
          minX = Math.min(minX, lx); maxX = Math.max(maxX, lx); minY = Math.min(minY, ly); maxY = Math.max(maxY, ly + 0.03);
        }
      }
      rM = rM.clone().addScaledVector(rechts, (minX + maxX) / 2).addScaledVector(oben, (minY + maxY) / 2);
      rW = maxX - minX; rH = maxY - minY;
    }
    // Proben für die Sichtprüfung: Mitte + 4 Ecken (leicht nach innen)
    const proben = [mitte.clone(), ...ecken.map((e) => e.clone().lerp(mitte, 0.15))];
    tafeln[id] = { el, W, H, w, h, mitte, normal, ecken, proben, rahmen: { mitte: rM, w: rW, h: rH }, an: false, m: '', zoom: 1, frei: true, uhr: Math.random() * 0.1, hell: -1, bedien: false };
    el.style.display = 'none';
  }

  let sichtbar = null;
  /** Bedienbare Tafel (übernommener Posten) — die anderen bleiben sichtbar, aber ohne Maus. */
  function zeige(id) {
    sichtbar = tafeln[id] ? id : null;
    for (const t of Object.keys(tafeln)) {
      const T = tafeln[t], b = t === sichtbar;
      if (T.bedien !== b) { T.el.classList.toggle('bedienbar', b); T.bedien = b; }
    }
  }
  let markiert = null;
  function markiere(id) {
    if (id === markiert) return;
    if (markiert && tafeln[markiert]) tafeln[markiert].el.classList.remove('sprung');
    markiert = id; if (id && tafeln[id]) tafeln[id].el.classList.add('sprung');
  }

  const ziel = { stand: new THREE.Vector3(), blick: new THREE.Vector3() };
  /** Augpunkt + Blickziel, damit der Schirm (mit Lage-Schirm) des Postens das Bild füllt. */
  function rahmen(id, kamera, nurTafel = false) {
    const t = tafeln[id];
    if (!t) return null;
    let R = nurTafel ? { mitte: t.mitte, w: t.w, h: t.h } : t.rahmen, normal = t.normal;
    // R34: nurTafel === 'kamera' → Nahansicht auf die Geschützkamera am Schwenkarm (Waffen-Pult)
    const km = nurTafel === 'kamera' ? raum.posten[id]?.oben?.kamera : null;
    if (km) {
      km.updateWorldMatrix(true, false);
      const p = km.geometry.parameters, mitte = km.getWorldPosition(new THREE.Vector3());
      normal = new THREE.Vector3(0, 0, 1).transformDirection(km.matrixWorld);
      R = { mitte, w: p.width * 1.12, h: p.height * 1.12 };
    }
    const tv = Math.tan(THREE.MathUtils.degToRad(kamera.fov) / 2), th = tv * kamera.aspect;
    const d = Math.max((R.w / 2 / FUELLEN.breite) / th, (R.h / 2 / FUELLEN.hoehe) / tv);
    ziel.stand.copy(R.mitte).addScaledVector(normal, d);
    ziel.blick.copy(R.mitte);
    return ziel;
  }

  // ---------- Sichtprüfung gegen grobe Kästen ----------
  const strahl = new THREE.Ray(), hit = new THREE.Vector3(), dir = new THREE.Vector3();
  const verdecker = raum.verdecker ?? [];
  // Kästen, die den eigenen Schirm enthalten (das eigene Pult), zählen für diese Tafel nicht
  const eigene = {};
  for (const id of Object.keys(tafeln)) {
    const T = tafeln[id], prob = new THREE.Box3().setFromCenterAndSize(T.mitte, new THREE.Vector3(0.12, 0.12, 0.12));
    eigene[id] = verdecker.map((b) => b.intersectsBox(prob));
  }
  function frei(id, kamera) {
    if (!verdecker.length) return true;
    const T = tafeln[id], ohne = eigene[id];
    let zu = 0;
    for (const pr of T.proben) {
      dir.copy(pr).sub(kamera.position); const l = dir.length() - 0.05; dir.normalize();
      strahl.set(kamera.position, dir);
      for (let i = 0; i < verdecker.length; i++) {
        if (ohne[i] || verdecker[i].containsPoint(kamera.position)) continue;
        if (strahl.intersectBox(verdecker[i], hit) && hit.distanceTo(kamera.position) < l) { zu++; break; }
      }
      if (zu >= 3) return false;
    }
    return true;
  }

  const v = new THREE.Vector3(), zu = new THREE.Vector3();
  const X = [0, 0, 0, 0], Y = [0, 0, 0, 0];
  function setzeAn(T, ok) { if (ok !== T.an) { T.el.style.display = ok ? '' : 'none'; T.an = ok; } }
  /** Je Bild. an = Brücke wird gezeigt. ruhig = Kopf steht am Posten (kein Umsehen/Zurückdrehen) → SCHARF erlaubt. */
  function aktualisiere(kamera, an = true, dt = 1 / 60, ruhig = true) {
    const hell = raum.schirmHell ?? 1;
    const bw = innerWidth, bh = innerHeight;
    for (const id in tafeln) {
      const t = tafeln[id];
      if (!an) { setzeAn(t, false); continue; }
      // Bildseite zur Kamera?
      zu.copy(kamera.position).sub(t.mitte);
      let ok = zu.dot(t.normal) > 0.05;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; ok && i < 4; i++) {
        v.copy(t.ecken[i]).applyMatrix4(kamera.matrixWorldInverse);
        if (v.z > -kamera.near) { ok = false; break; }
        v.applyMatrix4(kamera.projectionMatrix);
        X[i] = (v.x + 1) / 2 * bw; Y[i] = (1 - v.y) / 2 * bh;
        minX = Math.min(minX, X[i]); maxX = Math.max(maxX, X[i]); minY = Math.min(minY, Y[i]); maxY = Math.max(maxY, Y[i]);
      }
      if (ok) ok = maxX > 0 && minX < bw && maxY > 0 && minY < bh && (maxX - minX) > MIN_PX;
      // Verdeckung nur für fremde Tafeln und ≤ 10 Hz (die eigene sieht man am Posten immer frei)
      if (ok && id !== sichtbar) { if ((t.uhr += dt) >= 0.1) { t.uhr = 0; t.frei = frei(id, kamera); } ok = t.frei; }
      setzeAn(t, ok);
      if (!ok) continue;
      // Einheitsquadrat → Viereck (Heckbert), dann auf W × H Pixel des Elements skaliert
      const dx1 = X[1] - X[2], dx2 = X[3] - X[2], dx3 = X[0] - X[1] + X[2] - X[3];
      const dy1 = Y[1] - Y[2], dy2 = Y[3] - Y[2], dy3 = Y[0] - Y[1] + Y[2] - Y[3];
      const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
      const g = (dx3 * dy2 - dx2 * dy3) / det, hh = (dx1 * dy3 - dx3 * dy1) / det;
      const a = X[1] - X[0] + g * X[1], b = X[3] - X[0] + hh * X[3], c = X[0];
      const d = Y[1] - Y[0] + g * Y[1], e = Y[3] - Y[0] + hh * Y[3], f = Y[0];
      const W = t.W, H = t.H;
      // R33b (Nutzer: „auf dem Bildschirm wird die Schrift nicht immer erkennbar angezeigt“): Chrome rastert eine Ebene mit
      // perspektivischer matrix3d oft in der Auflösung, die sie beim Herangehen (klein, weit weg) hatte, und bleibt dabei,
      // solange sich die Kamera bewegt (Wackeln, Neigung) → Schrift als Striche. Die EIGENE Tafel liegt am Posten fast genau
      // als Rechteck im Bild (gemessen: 0,0 px Abweichung) — dann SCHARF: CSS-zoom = Bildmaßstab (Text wird in echter
      // Bildschirmgröße gesetzt), Transform nur noch eben (Maßstab ≈ 1, Drehung, Verschiebung). Sonst wie bisher matrix3d.
      let zoom = 1, m = null;
      // R35: nur bei ruhigem Kopf (sonst Scherung + zoom-Springen beim Zurückdrehen nach Alt, Nutzerbefund)
      if (id === sichtbar && ruhig) {
        const exX = (X[1] - X[0] + X[2] - X[3]) / 2, exY = (Y[1] - Y[0] + Y[2] - Y[3]) / 2;
        const eyX = (X[3] - X[0] + X[2] - X[1]) / 2, eyY = (Y[3] - Y[0] + Y[2] - Y[1]) / 2;
        const mx = (X[0] + X[1] + X[2] + X[3]) / 4, my = (Y[0] + Y[1] + Y[2] + Y[3]) / 4;
        let fehler = 0;
        for (let i = 0; i < 4; i++) {
          const s = i === 1 || i === 2 ? 0.5 : -0.5, u = i >= 2 ? 0.5 : -0.5;
          fehler = Math.max(fehler, Math.abs(mx + exX * s + eyX * u - X[i]) + Math.abs(my + exY * s + eyY * u - Y[i]));
        }
        if (fehler < Math.max(SCHARF.min, SCHARF.anteil * Math.hypot(exX, exY))) {
          // Maßstab in Stufen (WARUM: jede zoom-Änderung setzt die Tafel neu — beim Treffer-Wackeln nicht jedes Bild)
          zoom = Math.max(0.3, Math.round(Math.hypot(exX, exY) / W / SCHARF.stufe) * SCHARF.stufe);
          // R35: Hysterese — am Stufenrand (Atmen, Neigung) nicht zwischen zwei Stufen hin- und herspringen
          // (Prüfer R35, Kann 2: eigenes Feld t.scharf statt „zoom ≠ 1“ — Stufe 1,0 ist ein gültiger Wert)
          if (t.scharf && Math.abs(Math.hypot(exX, exY) / W - t.zoom) < SCHARF.stufe * 0.8) zoom = t.zoom;
          const tx = mx - exX / 2 - eyX / 2, ty = my - exY / 2 - eyY / 2;
          // mit zoom z gilt Bild = z · M(u) (u in ungezoomten CSS-px) — gemessen im Browser: Linear- UND Verschiebungsteil / z
          m = 'matrix(' + (exX / W / zoom) + ',' + (exY / W / zoom) + ',' + (eyX / H / zoom) + ',' + (eyY / H / zoom) + ',' + (tx / zoom) + ',' + (ty / zoom) + ')';
        }
      }
      t.scharf = m !== null;
      if (m === null) m = 'matrix3d(' + (a / W) + ',' + (d / W) + ',0,' + (g / W) + ',' + (b / H) + ',' + (e / H) + ',0,' + (hh / H) + ',0,0,1,0,' + c + ',' + f + ',0,1)';
      if (zoom !== t.zoom) { t.el.style.zoom = zoom === 1 ? '' : String(zoom); t.zoom = zoom; }
      if (m !== t.m) { t.el.style.transform = m; t.m = m; }
      // Helligkeit wie die Schirme (Stromausfall/Flackern) — Stufen, damit nicht jedes Bild Stil geschrieben wird
      const hs = Math.round(Math.max(0.08, Math.min(1, hell)) * 20) / 20;
      if (hs !== t.hell) { t.el.style.opacity = String(hs); t.hell = hs; }
    }
  }

  return { zeige, aktualisiere, rahmen, markiere, wurzel, get sichtbar() { return sichtbar; }, tafeln };
}
