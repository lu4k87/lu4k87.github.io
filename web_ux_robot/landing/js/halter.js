// Zwei Raspberry-Pi-Kameras am Vakuumgreifer (User 2026-12-28, Vorschau Halter:A, überall mit Sauggreifer): ein Klemmband mit zwei Wiegen gegenüber,
// Netze aus den Druckdateien (3d Prints (CAD)/pi_cam_nozzle_mount), dazu die Flachbandkabel über das Handgelenk bis zum Klettband am Unterarm. Achsen des Flansches, z = Werkzeugrichtung, m
import * as THREE from 'three';
import { ladeModell, roh } from './modell.js';
import { bauTiefe, machStoff } from './stoffe.js';
import { klemm, misch, rad, sanft } from './hilfe.js';
const V = THREE.Vector3, MM = 0.001;
/** Gelenk der Wiege im Flansch, Gelenkachse vor der Platine (picam_mount.py: HINGE, HN), Außenseite des Arms (mm) */
const GELENK = [-44, 40], HN = 1.5, AUSSEN = 21.4;
/** Kamera 1 sitzt hinten (zum Sockel) und blickt schräg auf die Nozzle, Kamera 2 vorn und gerade nach unten (User 2026-12-28). neig = Neigung aus der Werkzeugachse, teil = Wiege; die für 0° ist picam_mount.py mit Raster -20…25° statt 30…75° */
const KAMERAS = [{ seite: 1, neig: 60 * rad, teil: 'wiege' }, { seite: -1, neig: 0, teil: 'wiege_unten' }];
/** Bild der Kamera V2: waagerecht 62,2°, im Format des Fensters */
const WEIT = Math.tan(31.1 * rad);
/** Lage der Wiege: x = Bild oben, y quer, z = Blickrichtung */
const wiege = (neig) => {
  const c = Math.cos(neig), s = Math.sin(neig);
  return new THREE.Matrix4().makeBasis(new V(c, 0, -s), new V(0, 1, 0), new V(s, 0, c)).setPosition((GELENK[0] - HN * s) * MM, 0, (GELENK[1] - HN * c) * MM);
};
/** Flachbandkabel: weiß mit feinen Adern und blauem Aufdruck */
function bandStoff(bau) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = 64;
  c.height = 512;
  x.fillStyle = '#f4f5f3';
  x.fillRect(0, 0, 64, 512);
  x.fillStyle = 'rgba(120,150,190,.22)';
  for (let i = 5; i < 62; i += 4) x.fillRect(i, 0, 1, 512);
  x.fillStyle = 'rgba(70,110,175,.50)';
  for (let j = 60; j < 512; j += 64) for (const i of [14, 40]) {
    x.fillRect(i, j, 2, 26);
    x.fillRect(i + 4, j, 2, 18);
  }
  const t = new THREE.CanvasTexture(c), m = machStoff('weiss_glanz', { bau, r: 0.36, c: [0.95, 0.95, 0.94] });
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  m.map = t;
  m.side = THREE.DoubleSide;
  return m;
}
const N = 72, BREIT = 0.016, FREI = 0.003; // Stützstellen, Breite, Luft zwischen Kabel und Gehäuse (m)
const RING = 72, formen = new WeakMap();
/** Form eines Gehäuses als Tabelle: Abstand der Oberfläche von der Achse z (art 'rohr', Höhe von…bis) oder vom Mittelpunkt (art 'kugel'), um die halbe Kabelbreite verbreitert.
 *  stoss(p) schiebt einen Punkt in den Achsen des Teils nach außen auf die Oberfläche */
function form(glied, art, zeilen, von, bis, breit) {
  const G = glied.children[0].geometry;
  if (formen.has(G)) return formen.get(G);
  const rohr = art === 'rohr', a = new V(), b = new V(), c = new V(), q = new V();
  let R = new Float32Array(zeilen * RING);
  const ort = (p) => {
    const flach = Math.hypot(p.x, p.y);
    return [((rohr ? p.z : Math.atan2(p.z, flach)) - von) / (bis - von) * zeilen - 0.5, (Math.atan2(p.y, p.x) / Math.PI / 2 + 1) * RING, rohr ? flach : p.length()];
  };
  for (const m of glied.children) {
    if (!m.isMesh) continue;
    const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count, nr = (i) => (I ? I.getX(i) : i);
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(P, nr(i));
      b.fromBufferAttribute(P, nr(i + 1)).sub(a);
      c.fromBufferAttribute(P, nr(i + 2)).sub(a);
      const T = Math.ceil(Math.max(b.length(), c.length()) / 0.002) || 1;
      for (let u = 0; u <= T; u++) for (let v = 0; v <= T - u; v++) {
        const [z, w, r] = ort(q.copy(a).addScaledVector(b, u / T).addScaledVector(c, v / T)), y = Math.round(z);
        if (y < 0 || y >= zeilen) continue;
        const j = y * RING + Math.round(w) % RING;
        R[j] = Math.max(R[j], r);
      }
    }
  }
  const fenster = (W, h, mische) => W.map((_, j) => {
    const y = Math.floor(j / RING), x = j % RING, L = [];
    for (let i = -h; i <= h; i++) for (let k = -breit; k <= breit; k++) L.push(W[klemm(y + i, 0, zeilen - 1) * RING + (x + k + RING) % RING]);
    return mische(L);
  });
  R = fenster(R, 1, (L) => Math.max(...L));
  R = fenster(R, 1, (L) => L.reduce((x, y) => x + y) / L.length);
  const f = {
    stoss(p) {
      const [z, w, r] = ort(p);
      if (z < -0.5 || z > zeilen - 0.5) return;
      const y = klemm(z, 0, zeilen - 1), y0 = Math.min(zeilen - 2, Math.floor(y)), x0 = Math.floor(w), fy = y - y0, fx = w - x0, t = (i, k) => R[(y0 + i) * RING + (x0 + k) % RING],
        soll = misch(misch(t(0, 0), t(0, 1), fx), misch(t(1, 0), t(1, 1), fx), fy) + FREI;
      if (r >= soll || r < 1e-4) return;
      p.multiply(q.set(soll / r, soll / r, rohr ? 1 : soll / r));
    }
  };
  formen.set(G, f);
  return f;
}
class Band {
  constructor(stoff) {
    const g = new THREE.BufferGeometry(), n = (N + 1) * 2, uv = new Float32Array(n * 2), I = [];
    for (const a of ['position', 'normal']) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(n).fill(0.95), 1));
    for (let i = 0; i <= N; i++) {
      uv.set([0, i / N * 3.2, 1, i / N * 3.2], i * 4);
      if (i < N) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(I);
    this.m = new THREE.Mesh(g, stoff);
    this.m.name = 'flachband';
    this.m.castShadow = this.m.receiveShadow = true;
    this.m.frustumCulled = false;
  }
  /** K = Stützstellen { p Ort, r Richtung (Länge = Schwung), q Querrichtung } in Achsen des Arms · teile = [{ f Form, m Lage, i ihre Umkehrung }], auf denen das Kabel aufliegt statt einzutauchen */
  setze(K, teile) {
    const P = this.m.geometry.attributes.position, O = this.m.geometry.attributes.normal, L = this.L ||= Array.from({ length: N + 1 }, () => new V()), d = new V(), q = new V(), n = new V(), ort = (i) => { const x = i / N * (K.length - 1), j = Math.min(K.length - 2, Math.floor(x)); return [x - j, K[j], K[j + 1]]; };
    for (let i = 0; i <= N; i++) {
      const [t, a, b] = ort(i), t2 = t * t, t3 = t2 * t;
      L[i].set(0, 0, 0).addScaledVector(a.p, 2 * t3 - 3 * t2 + 1).addScaledVector(a.r, t3 - 2 * t2 + t).addScaledVector(b.p, 3 * t2 - 2 * t3).addScaledVector(b.r, t3 - t2);
    }
    for (let lauf = 0; lauf < 8; lauf++) {
      for (let i = 1; i < N; i++) L[i].lerp(q.addVectors(L[i - 1], L[i + 1]).multiplyScalar(0.5), 0.5);
      for (const { f, m, i: um } of teile) for (let i = 4; i < N; i++) {
        L[i].applyMatrix4(um);
        f.stoss(L[i]);
        L[i].applyMatrix4(m);
      }
    }
    for (let i = 0; i <= N; i++) {
      const [t, a, b] = ort(i), p = L[i];
      d.subVectors(L[Math.min(N, i + 1)], L[Math.max(0, i - 1)]).normalize();
      q.lerpVectors(a.q, b.q, sanft(t));
      q.addScaledVector(d, -q.dot(d)).normalize();
      n.crossVectors(d, q);
      for (const s of [0, 1]) {
        P.setXYZ(i * 2 + s, p.x + q.x * BREIT * (s - 0.5), p.y + q.y * BREIT * (s - 0.5), p.z + q.z * BREIT * (s - 0.5));
        O.setXYZ(i * 2 + s, n.x, n.y, n.z);
      }
    }
    P.needsUpdate = O.needsUpdate = true;
  }
}
/** Halter an einen Arm bauen. Er hängt am Greifer: Wo ein anderes Werkzeug sitzt oder der Arm fehlt, fehlt auch er. bau = Aufbau des Arms */
export async function ladeHalter(basis, arm, bau) {
  const K = await roh(basis + 'geraete/halter'), teil = Object.fromEntries(K.teile.map((t) => [t.name, t])), stoff = {}, tiefe = bau && bauTiefe(bau), sauger = arm.glied.sauger, g = new THREE.Group(), kams = [];
  const netz = (n) => {
    const m = new THREE.Mesh(teil[n].geo, stoff[teil[n].stoff] ||= machStoff(teil[n].stoff, { bau }));
    m.name = n;
    m.castShadow = m.receiveShadow = true;
    if (tiefe) m.customDepthMaterial = tiefe;
    return m;
  };
  g.add(netz('band_a'));
  const kabel = bandStoff(bau);
  for (const { seite, neig, teil: schale } of KAMERAS) {
    const s = new THREE.Group(), w = new THREE.Group(), knopf = netz('knopf'), c = await ladeModell(basis + 'geraete/picam', { bau }), b = new Band(kabel);
    s.rotation.z = seite > 0 ? 0 : Math.PI;
    w.matrixAutoUpdate = false;
    w.matrix.copy(wiege(neig));
    knopf.position.set(GELENK[0] * MM, AUSSEN * MM, GELENK[1] * MM);
    // Modell: Linse nach −y, oben z; die Linse der V2 sitzt 2,4 mm unter der Platinenmitte
    c.matrixAutoUpdate = false;
    c.matrix.makeBasis(new V(0, -1, 0), new V(0, 0, -1), new V(1, 0, 0)).setPosition(2.4 * MM, 0, -0.5 * MM);
    for (const n of ['modul', 'linse']) c.teile[n].position.z -= 2.4 * MM;
    c.teile.band.visible = false;
    if (tiefe) b.m.customDepthMaterial = tiefe;
    w.add(netz(schale), c);
    s.add(w, knopf);
    g.add(s);
    arm.add(b.m);
    kams.push({ w, b, seite });
  }
  sauger.add(g);
  const ring = [[0.0412, -0.0105], [0.0440, -0.0105], [0.0446, -0.0098], [0.0446, 0.0098], [0.0440, 0.0105], [0.0412, 0.0105]].map(([x, y]) => new THREE.Vector2(x, y)),
    kg = new THREE.LatheGeometry(ring, 72).rotateX(Math.PI / 2).translate(0, 0, -0.1555), klett = new THREE.Mesh(kg, machStoff('stoff', { bau, c: [0.02, 0.021, 0.023] }));
  kg.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(kg.attributes.position.count).fill(1), 1));
  klett.castShadow = klett.receiveShadow = true;
  if (tiefe) klett.customDepthMaterial = tiefe;
  // Unterarm (Achse z) und Handgelenk (rundum), bevor das Klettband dazukommt
  const teile = [{ n: 'l4', f: form(arm.glied.l4, 'rohr', 48, -0.195, 0.045, 1) }, { n: 'l5', f: form(arm.glied.l5, 'kugel', 36, -Math.PI / 2, Math.PI / 2, 2) }].map((t) => ({ ...t, i: new THREE.Matrix4() }));
  arm.glied.l4.add(klett);
  let stand = [];
  const achse = (m, i) => new V().setFromMatrixColumn(m, i), W = new THREE.Matrix4(), inv = new THREE.Matrix4(), ziel = new V(),
    richt = (m, ...a) => new V(...a).transformDirection(m).multiplyScalar(Math.hypot(...a));
  return {
    g,
    kams,
    klett,
    /** Kabel folgen dem Arm: Kamera → Schlaufe → über das Handgelenk → Klettband, je nach Drehung von J6 oben, seitlich oder unten herum. Vor jedem Bild aufrufen */
    folge() {
      const da = arm.visible && sauger.visible;
      klett.visible = da;
      for (const q of kams) q.b.m.visible = da;
      if (!da) return;
      const M5 = sauger.matrix, M4 = arm.glied.l4.matrix, lage = [...M5.elements, ...M4.elements, ...arm.glied.l5.matrix.elements];
      if (lage.every((x, i) => x === stand[i])) return; // der Arm steht: Das Kabel liegt schon richtig
      stand = lage;
      const a = achse(M5, 2), x4 = achse(M4, 0), y4 = achse(M4, 1), z4 = achse(M4, 2), vor = y4.clone().cross(a); // Oberseite des Unterarms, mit dem Handgelenk mitgedreht: gilt für beide Knickrichtungen
      g.updateWorldMatrix(true, true);
      inv.copy(arm.matrixWorld).invert();
      for (const t of teile) t.i.copy(t.m = arm.glied[t.n].matrix).invert();
      for (const { w, b, seite } of kams) {
        W.multiplyMatrices(inv, w.matrixWorld);
        const c = achse(M5, 0).multiplyScalar(-seite), kq = achse(M5, 1), phi = Math.atan2(c.dot(y4), c.dot(vor)), co = Math.cos(phi), si = Math.sin(phi),
          q5 = new V().addScaledVector(vor, -si).addScaledVector(y4, co), q4 = new V().addScaledVector(x4, -si).addScaledVector(y4, co).normalize(),
          an = (r, z, ry = r) => new V(co * r, si * ry, z).applyMatrix4(M4);
        kq.multiplyScalar(Math.sign(kq.dot(q5)) || 1);
        b.setze([
          { p: new V(-0.0085, 0, -0.0028).applyMatrix4(W), r: richt(W, -0.075, 0, 0), q: kq },
          { p: new V(-seite * 0.102, 0, -0.020).applyMatrix4(M5), r: a.clone().multiplyScalar(-0.115), q: kq },
          { p: an(0.0475, -0.082, si > 0 ? 0.050 : 0.092), r: z4.clone().multiplyScalar(-0.105), q: q4 },
          { p: an(0.0418, -0.160), r: z4.clone().multiplyScalar(-0.06), q: q4 }
        ], teile);
      }
    },
    /** Kamera K auf das Bild von Kamera i (0 | 1) stellen */
    blick(i, K) {
      const m = kams[i].w.matrixWorld;
      kams[i].w.updateWorldMatrix(true, false);
      K.fov = 2 * Math.atan(WEIT / K.aspect) / rad;
      K.near = 0.006;
      K.position.set(0, 0, 0.006).applyMatrix4(m);
      K.up.set(1, 0, 0).transformDirection(m);
      K.lookAt(ziel.set(0, 0, 1).applyMatrix4(m));
    }
  };
}
