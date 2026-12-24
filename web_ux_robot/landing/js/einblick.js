// Was die Live-Fenster zeigen: Blick in die VR-Brille und die Oberfläche am PC bei der Gestensteuerung.
// Flächen (m/ui/vr_*, leap_*) sind Aufnahmen der echten Oberfläche; laufende Werte setzt die Seite an denselben Stellen ein.
import * as THREE from 'three';
import { fenster, ebene } from './fenster.js';
import { handStoff } from './hand.js';
import { ladeTouch } from './touch.js';
import { tiefe } from './stoffe.js';
import { feder, klemm, misch, nach, stufe, winkelnah, rad, RUHIG } from './hilfe.js';
const V = THREE.Vector3, HOCH = new V(0, 0, 1), GR = 180 / Math.PI, MONO = '"JetBrains Mono", ui-monospace, monospace', SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const lade = (A, n) => new THREE.TextureLoader().loadAsync(A.basis + (A.handy ? 'ui/klein/' : 'ui/') + n + '.webp').then((t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
});
const zahl = (v, n = 0) => (Math.abs(v) < 0.5 / 10 ** n ? 0 : v).toFixed(n);
/** Gelenkbereiche des Arms in Grad, wie sie die Oberfläche zeichnet */
const BEREICH = [[-360, 360], [-150, 150], [-3.5, 300], [-360, 360], [-124, 124], [-360, 360]];
const SCHULTER = 0.2435, REICH = 0.44;
/** So weit dreht sich der Kopf, bis er zum Arm schaut */
const KOPFWEG = 132 * rad;

/** Controller im Fenster: das echte Gerät, Strahl nach vorn; das Modell zeigt mit y nach vorn, die Gruppe wie in WebXR mit −z */
async function griff(A, links, farbe) {
  const g = new THREE.Group(), m = await ladeTouch(A.basis, { links, e: new THREE.Color(farbe).toArray(), grund: 0.16 });
  g.up.set(0, 0, 1);
  m.rotation.x = -Math.PI / 2;
  g.add(m);
  g.stelle = m.stelle;
  if (!links) {
    const s = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0011, 0.0011, 1, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.8 })
    );
    s.rotation.x = Math.PI / 2;
    g.add(s);
    g.strahl = s;
    g.punkt = new THREE.Mesh(new THREE.SphereGeometry(0.006, 16, 12), s.material);
    g.add(g.punkt);
  }
  return g;
}
/** Fläche auf der 1,2-m-Schale um den Kopf (twin/xr_hud.js): az, el in Grad, Maße in m */
function schale(tex, az, el, b, h, hoch = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })),
    a = -az * rad, e = el * rad, g = new THREE.Group();
  g.position.set(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)).multiplyScalar(1.2);
  g.up.set(0, 0, 1);
  g.lookAt(0, 0, 0);
  m.position.y = hoch;
  g.add(m);
  g.bild = m;
  return g;
}

/** Das Labor ist zur Lichtseite (y = -3,4 m) offen. Beim Umsehen in der Brille steht dort die Wand von gegenüber (y = 2,5 m), gespiegelt: nur Putz, Sockel und Leiste, keine Schilder, Tafel oder Regal */
const PUTZ = 1; /* Bild raum_t1.webp */
function vierteWand(raum) {
  const g = new THREE.Group();
  raum.g.updateWorldMatrix(true, true);
  raum.g.traverse((o) => {
    const k = o.userData.kopf;
    if (!o.isMesh || k?.art !== 'fest' || (k.map ?? PUTZ) !== PUTZ) return;
    const P = o.geometry.attributes.position, I = o.geometry.index.array, neu = [],
      gut = (i) => P.getY(i) > 2.42 && (k.map === PUTZ || P.getZ(i) < -0.67 || (P.getZ(i) > 0.1 && P.getZ(i) < 0.33));
    for (let i = 0; i < I.length; i += 3) if (gut(I[i]) && gut(I[i + 1]) && gut(I[i + 2])) neu.push(I[i], I[i + 1], I[i + 2]);
    if (!neu.length) return;
    const w = new THREE.BufferGeometry();
    for (const n in o.geometry.attributes) w.setAttribute(n, o.geometry.attributes[n]);
    w.setIndex(neu);
    /* gebackenes Licht vom freien Wandstreifen (x = 2,65…3,1 m) in gleicher Höhe, sonst bleiben die Schatten von Tafel und Regal stehen */
    const frei = [...new Set(neu)].filter((i) => P.getX(i) > 2.65 && P.getX(i) < 3.1).sort((a, b) => P.getZ(a) - P.getZ(b));
    for (const n of k.map === PUTZ ? ['wa', 'wb'] : []) {
      const alt = o.geometry.attributes[n], a = alt.clone(), z = alt.itemSize;
      for (const i of new Set(neu)) {
        let l = 0, h = frei.length - 1;
        while (l < h) {
          const c = (l + h) >> 1;
          P.getZ(frei[c]) < P.getZ(i) ? l = c + 1 : h = c;
        }
        for (let j = 0; j < z; j++) a.array[i * z + j] = alt.array[frei[l] * z + j];
      }
      w.setAttribute(n, a);
    }
    const m = new THREE.Mesh(w, o.material);
    m.frustumCulled = false;
    m.applyMatrix4(o.matrixWorld);
    g.add(m);
  });
  g.scale.y = -1;
  g.position.y = -0.9;
  return g;
}

/** Blick in die Quest 3 · dreh() 0…1 = Brille schaut zum Arm · hand() Weg der Hand · Z = Zustand beider Controller (kapitel/steuer2.js):
 *  l, r = Tasten je Hand · geh = Schritte nach vorn (m) · flug = Winkel um den Roboter · hud, tafel = 0…1 eingeblendet */
export async function vrFenster(A, kap, { dreh, hand, Z }) {
  const [lr, lf, ls, rr, rf, li, pr, ps] = await Promise.all(
    ['vr_leiste_r', 'vr_leiste_f', 'vr_leiste_s', 'vr_rechts_r', 'vr_rechts_f', 'vr_links', 'vr_panel', 'vr_panel_s'].map((n) => lade(A, n))
  );
  const S = new THREE.Scene(), hud = new THREE.Group(), welt = new THREE.Group();
  S.add(hud);
  const leiste = schale(lr, 0, 19.5, 1.12, 0.104), links = schale(li, -27.5, -7.1, 0.34, 0.649, 0.0555);
  const L = document.createElement('canvas');
  L.width = 680;
  L.height = 944;
  const c = L.getContext('2d', { willReadFrequently: true }), lt = new THREE.CanvasTexture(L);
  lt.colorSpace = THREE.SRGBColorSpace;
  lt.anisotropy = 8;
  const rechts = schale(lt, 27.5, -7.1, 0.34, 0.472, 0.144);
  hud.add(leiste, links, rechts);
  // Handpanel über der linken Hand (Taste X), Maße und Neigung wie in twin/xr.js
  const P = document.createElement('canvas'), tafel = new THREE.Group();
  P.width = 1024;
  P.height = 1152;
  const pc = P.getContext('2d', { willReadFrequently: true }), pt = new THREE.CanvasTexture(P);
  pt.colorSpace = THREE.SRGBColorSpace;
  pt.anisotropy = 8;
  const blatt = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.27 * 1152 / 1024), new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  blatt.position.set(0, 0.2, -0.11);
  blatt.rotation.x = -0.75;
  blatt.renderOrder = 2;
  tafel.add(blatt);
  S.add(tafel);
  ebene(hud, 4, true);
  ebene(tafel, 4, true);
  // Steuerungen liegen im Labor, aber nur im Fenster
  const [cl, cr] = await Promise.all([griff(A, true, 0x10b981), griff(A, false, 0x38bdf8)]);
  welt.add(cl, cr);
  ebene(welt, 3, true);
  welt.visible = false;
  A.B.S.add(welt);
  const auge = new V(-0.60, -0.10, 0.46), ziel = new V(0.24, 0, 0.27), p = new V(), q = new V(), F = A.F;
  const start = auge.clone(), blickW = Math.atan2(ziel.y - auge.y, ziel.x - auge.x), grundN = Math.atan2(ziel.z - auge.z, Math.hypot(ziel.x - auge.x, ziel.y - auge.y));
  let hw = null, hn = 0, tz = 0, alt = null;
  const KO = { w: 0, n: grundN * 0.75, weg: new V(), y: 0, z: 0.12 }, ruhe = RUHIG ? 0 : 1;
  /** Kopfhaltung für Fensterbild und Brille auf der Bühne: dreht zum Arm, danach schaut sie dem Greifer nach · w Drehung neben dem Blick zum Arm, n Neigung (rad), weg (m) */
  const kopf = (t, dt) => {
    /* dem Greifer weich nach: Anfahren und Halten des Arms rucken nicht im Blick */
    feder(KO, 'y', F.p.y, 0.7, dt);
    feder(KO, 'z', F.p.z, 0.7, dt);
    KO.w = (dreh() - 1) * KOPFWEG + (Math.sin(t * 0.47) * 0.06 + KO.y * 0.5) * ruhe;
    KO.n = grundN * 0.75 + (Math.sin(t * 0.61 + 1) * 0.02 + (KO.z - 0.12) * 0.35) * ruhe;
    KO.weg.set(Math.sin(t * 0.33) * 0.006, Math.sin(t * 0.41) * 0.008, Math.sin(t * 0.9) * 0.003).multiplyScalar(ruhe);
    return KO;
  };
  const wert = (an) => {
    const E = F.p, x = E.x * 1000, y = E.y * 1000, z = E.z * 1000, pr = klemm(Math.hypot(E.x, E.y, E.z - SCHULTER) / REICH), Q = A.arm.q;
    c.clearRect(0, 0, 680, 944);
    c.drawImage((an ? rf : rr).image, 0, 0, 680, 944);
    c.textBaseline = 'middle';
    c.fillStyle = '#cbd5e1';
    c.beginPath();
    c.roundRect(164, 121, Math.max(16, 380 * pr), 16, 8);
    c.fill();
    c.fillStyle = '#f8fafc';
    c.font = `600 24px ${MONO}`;
    c.textAlign = 'right';
    c.fillText(Math.round(pr * 100) + '%', 650, 129);
    c.font = `600 26px ${MONO}`;
    c.textAlign = 'left';
    c.fillText(`X ${zahl(x)} · Y ${zahl(y)} · Z ${zahl(z)} mm`, 164, 175);
    c.fillText(`${zahl(z)} mm`, 164, 221);
    for (let i = 0; i < 6; i++) {
      const w = Q[i] * GR, [a, b] = BEREICH[i], x0 = 22 + i * 108;
      c.fillStyle = '#38bdf8';
      c.beginPath();
      c.roundRect(x0 + 6 + 84 * klemm((w - a) / (b - a)) - 4, 360, 8, 40, 4);
      c.fill();
      c.fillStyle = '#dbe4ef';
      c.font = `800 20px ${MONO}`;
      c.textAlign = 'center';
      c.fillText(`J${i + 1} ${zahl(w, 1)}°`, x0 + 48, 428);
    }
    c.fillStyle = '#f8fafc';
    c.font = `700 28px ${SANS}`;
    c.textAlign = 'left';
    [[`X ${zahl(x)}`, 86, 659], [`Y ${zahl(y)}`, 302.7, 659], [`Z ${zahl(z)}`, 519.3, 659], ['R 180.0', 86, 765], ['P 0.0', 302.7, 765],
      [`Yw ${zahl(((F.w || 0) * GR + 540) % 360 - 180, 1)}`, 519.3, 765]].forEach(([t, a, b]) => c.fillText(t, a, b));
    lt.needsUpdate = true;
  };
  const wertTafel = (stopp) => {
    const E = F.p;
    pc.clearRect(0, 0, 1024, 1152);
    pc.drawImage((stopp ? ps : pr).image, 0, 0, 1024, 1152);
    pc.textBaseline = 'middle';
    pc.fillStyle = '#f8fafc';
    pc.font = `700 26px ${SANS}`;
    [`X ${zahl(E.x * 1000)}`, `Y ${zahl(E.y * 1000)}`, `Z ${zahl(E.z * 1000)}`, 'R 180.0', 'P 0.0', `Yw ${zahl(((F.w || 0) * GR + 540) % 360 - 180, 1)}`]
      .forEach((t, i) => pc.fillText(t, [81, 413, 744][i % 3], i < 3 ? 751 : 839));
    pt.needsUpdate = true;
  };
  document.fonts?.ready.then(() => wert(false));
  const f = fenster(A).neu({
    kap,
    titel: ['Blick in die Brille', 'View inside the headset'],
    name: ['Live-Bild aus der VR-Brille: der Arm im Labor mit den echten Anzeigen der Oberfläche', 'Live view inside the VR headset: the arm in the lab with the real interface panels'],
    form: 1.5,
    inhalt: 1.6,
    fov: 57,
    kamera: (K, dt, t) => {
      // Standort: linker Stick geht nach vorn, rechter Stick kreist um die Achse des Roboters
      const grundW = blickW + Z.flug;
      auge.copy(start);
      auge.x += Math.cos(blickW) * Z.geh;
      auge.y += Math.sin(blickW) * Z.geh;
      auge.applyAxisAngle(HOCH, Z.flug);
      const { w: dw, n, weg } = KO, w = grundW + dw;
      K.position.copy(auge).add(weg);
      K.lookAt(p.set(K.position.x + Math.cos(w) * Math.cos(n), K.position.y + Math.sin(w) * Math.cos(n), K.position.z + Math.sin(n)));
      // Anzeigen folgen dem Kopf weich
      if (hw == null) {
        hw = w;
        hn = n;
      }
      hw = nach(hw, winkelnah(w, hw), 5, dt);
      hn = nach(hn, n * 0.7, 5, dt);
      hud.position.copy(K.position);
      hud.rotation.set(0, -hn, hw, 'ZYX');
      // rechte Hand: derselbe Weg wie die Steuerung auf der Bühne
      const wq = grundW;
      q.copy(hand());
      cr.position.set(auge.x + Math.cos(wq) * 0.44 + Math.sin(wq) * 0.17, auge.y + Math.sin(wq) * 0.44 - Math.cos(wq) * 0.17, auge.z - 0.24).addScaledVector(q, 0.6);
      // linke Hand: mit offenem Handpanel weiter außen, damit der Arm frei bleibt
      const seite = misch(0.135, 0.25, Z.tafel);
      cl.position.set(auge.x + Math.cos(wq) * 0.47 - Math.sin(wq) * seite, auge.y + Math.sin(wq) * 0.47 + Math.cos(wq) * seite, auge.z - misch(0.235, 0.275, Z.tafel) + Math.sin(t * 0.8) * 0.004 * ruhe);
      p.copy(A.arm.spitze);
      cr.lookAt(p);
      cr.rotateY(Math.PI);
      const l = cr.position.distanceTo(p) - 0.03;
      cr.strahl.scale.y = l;
      cr.strahl.position.z = -l / 2 - 0.03;
      cr.punkt.position.z = -l - 0.03;
      p.set(cl.position.x + Math.cos(wq + 0.1), cl.position.y + Math.sin(wq + 0.1), cl.position.z + 0.1);
      cl.lookAt(p);
      cl.rotateY(Math.PI);
      cl.stelle(Z.l);
      cr.stelle(Z.r);
      tafel.position.copy(cl.position);
      tafel.quaternion.copy(cl.quaternion);
      blatt.material.opacity = Z.tafel;
      tafel.visible = Z.tafel > 0.01;
      // Y blendet nur die Karten aus, die Sicherheitsleiste bleibt; hinter dem Handpanel wird die linke Karte blass
      rechts.bild.material.opacity = Z.hud;
      links.bild.material.opacity = Z.hud * (1 - 0.85 * Z.tafel);
      const an = F.stopp ? 2 : +(Z.r.griff > 0.5);
      if (an !== alt) {
        leiste.bild.material.map = [lr, lf, ls][an];
        alt = an;
        tz = 0;
      }
      tz -= dt || 0.016;
      if (tz <= 0) {
        tz = 0.09;
        wert(an === 1);
        if (Z.tafel > 0.01) wertTafel(an === 2);
      }
    },
    vor: () => { welt.visible = true; },
    nach: () => { welt.visible = false; }
  });
  f.sz = S;
  f.flaechen = hud;
  f.kopf = kopf;
  fenster(A).raum.then(() => welt.add(ebene(vierteWand(fenster(A).w), 3, true)));
  void stufe;
  return f;
}

// ── Gesten: UX | Control Interface mit Fenster LEAP und Geisterhand am Greifer ──
const KNOCHEN = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
/** Drehung um den Kneifpunkt: Die Fenster-Kamera sieht Daumen und Zeigefinger von der Seite statt am Unterarm entlang */
const SEITLICH = 70 * rad;
/** Geisterhand im Look „Glass“ der Oberfläche: dieselbe Hand wie auf der Bühne (gleiches Skelett), hellblaues Glas mit hellen Gelenk-Perlen darin */
class Geist {
  constructor(H) {
    this.g = new THREE.Group();
    this.J = Array.from({ length: 21 }, () => new V());
    this.g.rotation.z = SEITLICH;
    this.stoff = handStoff({ farbe: '#9ad8f5', rand: '#0c74b0' });
    /* erst nur Tiefe: Finger und Handfläche scheinen nicht durcheinander */
    [tiefe(), this.stoff].forEach((m, i) => {
      const x = new THREE.SkinnedMesh(H.haut.geometry, m);
      x.bindMode = THREE.DetachedBindMode; /* Skelett steht auf der Bühne, diese Haut am Greifer */
      x.bind(H.haut.skeleton, new THREE.Matrix4());
      x.frustumCulled = false;
      x.renderOrder = 9 + i;
      this.g.add(x);
    });
    this.perle = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe0f6ff }), 20);
    this.perle.frustumCulled = false;
    this.g.add(this.perle);
  }
  /** Kneifpunkt der Hand (mitte, auf der Bühne) an den Ort setzen */
  stelle(ort, mitte, kneif) {
    const m = new THREE.Matrix4();
    this.g.position.copy(mitte).applyQuaternion(this.g.quaternion).negate().add(ort);
    for (let j = 1; j < 21; j++) {
      const r = j % 4 === 0 ? 0.0034 : 0.0024;
      this.perle.setMatrixAt(j - 1, m.makeScale(r, r, r).setPosition(this.J[j]));
    }
    this.perle.instanceMatrix.needsUpdate = true;
    this.stoff.uniforms.uGrund.value = 0.42 + 0.2 * kneif;
  }
}
/** 21 Gelenke wie im Leap-Datenstrom aus dem Handmodell der Bühne; mitte = Kneifpunkt */
function gelenke(H, J, mitte) {
  const w = (o, z) => z.setFromMatrixPosition(o.matrixWorld), K = H.knochen, S = H.spitze, sp = Object.values(S);
  w(K[1], J[0]);
  w(K[2], J[2]);
  w(K[3], J[3]);
  J[1].lerpVectors(J[0], J[2], 0.5);
  w(sp[0], J[4]);
  for (let f = 0; f < 4; f++) {
    for (let i = 0; i < 3; i++) w(K[4 + 3 * f + i], J[5 + 4 * f + i]);
    w(sp[f + 1], J[8 + 4 * f]);
  }
  mitte.addVectors(J[4], J[8]).multiplyScalar(0.5);
}
const SVG = (n, o) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', n);
  for (const k in o) e.setAttribute(k, o[k]);
  return e;
};
/** Achsenkreuz oben links wie in der Oberfläche (drawNavGizmo in twin/digital_twin.js), dreht mit der Fenster-Kamera; ersetzt das feste im Bild */
const KREUZ = { x: 81.6, y: 81.4, r: 70, achse: 47.8, kugel: 14.8 };
function achsenkreuz(L, bilder) {
  const { x, y, r, achse, kugel } = KREUZ, g = SVG('g', { transform: `translate(${x} ${y})`, 'stroke-linecap': 'round' }), v = new V(), q = new THREE.Quaternion(), alt = new THREE.Quaternion(0, 0, 0, 0),
    loch = `radial-gradient(${r / L.b * 100}% ${r / L.h * 100}% at ${x / L.b * 100}% ${y / L.h * 100}%, transparent 99%, #000 100%)`;
  for (const i of bilder) i.style.maskImage = loch;
  g.append(SVG('circle', { r, fill: 'rgb(9 15 22 / .62)' }));
  const A6 = [['X', '#ef4444', 1, 0, 0], ['Y', '#10b981', 0, 1, 0], ['Z', '#38bdf8', 0, 0, 1]].flatMap(([n, f, ...d]) => [1, -1].map((s) => {
    const e = SVG('g', {}), k = SVG('circle', { r: kugel, fill: s > 0 ? f : '#0e1018', 'fill-opacity': 0.92, stroke: s > 0 ? 'none' : f, 'stroke-width': 1.6 }), l = s > 0 && SVG('line', { stroke: f, 'stroke-width': 2 }),
      t = s > 0 && SVG('text', { 'text-anchor': 'middle', fill: '#0a0e17', 'font-family': 'JetBrains Mono, monospace', 'font-size': 19, 'font-weight': 700 });
    if (l) e.append(l);
    e.append(k);
    if (t) {
      t.textContent = n;
      e.append(t);
    }
    g.append(e);
    return { e, k, l, t, d: new V(...d).multiplyScalar(s) };
  }));
  return {
    g,
    stelle(K) {
      if (alt.equals(K.quaternion)) return;
      q.copy(alt.copy(K.quaternion)).invert();
      for (const a of A6) {
        v.copy(a.d).applyQuaternion(q);
        const px = (v.x * achse).toFixed(1), py = (-v.y * achse).toFixed(1);
        a.z = v.z;
        a.k.setAttribute('cx', px);
        a.k.setAttribute('cy', py);
        a.e.setAttribute('opacity', (0.72 + 0.28 * (v.z + 1) / 2).toFixed(2));
        a.l && (a.l.setAttribute('x2', px), a.l.setAttribute('y2', py));
        a.t && (a.t.setAttribute('x', px), a.t.setAttribute('y', (+py + 6.8).toFixed(1)));
      }
      g.append(...[...A6].sort((a, b) => a.z - b.z).map((a) => a.e)); /* Vorderes liegt oben */
    }
  };
}
/** Oberfläche am PC während der Gestensteuerung · H Handmodell · kneif() 0…1 · an() gekuppelt */
export async function gestenFenster(A, kap, { H, kneif, an, da }) {
  const F = A.F, L = await fetch(A.basis + 'ui/leap.json').then((r) => r.json()), ui = document.createElement('div'), b = A.basis + (A.handy ? 'ui/klein/' : 'ui/');
  ui.className = 'fenster-ui';
  ui.dataset.auditIgnore = ''; /* verkleinertes Bild einer Oberfläche: Schriftgrößen zählen nicht als Seitentext, lesbar per „Fenster vergrößern“ */
  const milch = (n) => `<div class="milch" style="left:${L[n][0] * 100}%;top:${L[n][1] * 100}%;width:${L[n][2] * 100}%;height:${L[n][3] * 100}%"></div>`;
  ui.innerHTML = `${milch('tab')}${milch('pose')}<img class="ruhig" src="${b}leap_r.webp" alt="" decoding="async"><img class="gekuppelt" src="${b}leap_f.webp" alt="" decoding="async">`;
  const s = SVG('svg', { viewBox: `0 0 ${L.b} ${L.h}`, 'aria-hidden': 'true', preserveAspectRatio: 'none' }), [sx, sy, sw, sh] = [L.svg[0] * L.b, L.svg[1] * L.h, L.svg[2] * L.b, L.svg[3] * L.h],
    g = SVG('g', { transform: `translate(${sx + sw / 2} ${sy + sh / 2}) scale(${sw / 200})`, fill: 'none', 'stroke-linecap': 'round' }),
    bogen = SVG('circle', { r: 88, stroke: '#38bdf8', 'stroke-width': 6, pathLength: 100, transform: 'rotate(-90)', 'stroke-dasharray': '0 100' }),
    linie = SVG('path', { stroke: '#fff', 'stroke-width': 2.5, opacity: 0.85 }),
    ziel = SVG('circle', { r: 5, fill: '#38bdf8' }), T = {};
  g.append(bogen, linie, ziel);
  s.append(g);
  for (const n of ['ix', 'iy', 'iz', 'ir', 'ip', 'iw']) {
    const [x, y, w, h] = L[n], t = T[n] = SVG('text', { x: (x + w / 2) * L.b, y: (y + h / 2) * L.h + 4.3, 'text-anchor': 'middle', fill: '#f8fafc', 'font-family': 'JetBrains Mono, monospace', 'font-size': 12, 'font-weight': 600 });
    s.append(t);
  }
  T.ir.textContent = '180.0';
  T.ip.textContent = '0.0';
  const dz = SVG('text', { x: L.zeile[0] * L.b, y: L.zeile[1] * L.h + 11.5, fill: '#dbe4ef', 'font-family': 'JetBrains Mono, monospace', 'font-size': 11 });
  const kreuz = achsenkreuz(L, ui.querySelectorAll('img'));
  s.append(dz, kreuz.g);
  ui.append(s);
  const geist = new Geist(H), welt = new THREE.Group(), mitte = new V(), anker = new V();
  welt.add(geist.g);
  ebene(welt, 3, true);
  welt.visible = false;
  A.B.S.add(welt);
  let war = false, tz = 0;
  const pt = (x, y, k) => [klemm(-y / k, -70, 70), klemm(-x / k, -70, 70)], setze = (e, w) => { if (e.textContent !== w) e.textContent = w; };
  return fenster(A).neu({
    kap,
    ui,
    da,
    titel: ['UX | Control Interface', 'UX | Control Interface'],
    name: ['Live-Bild der Oberfläche UX | Control Interface: Hand, Kneifstärke und Greiferposition laufen mit', 'Live view of the UX | Control Interface: hand, pinch strength and gripper position update as you move'],
    form: L.b / L.h,
    inhalt: 1.6,
    fov: 42,
    kamera: (K, dt) => {
      K.position.set(0.88, -0.78, 0.50); /* schräg von vorn: Greifer und Hand zeigen zur Kamera */
      K.lookAt(0.15, 0.02, 0.20);
      kreuz.stelle(K);
      gelenke(H, geist.J, mitte);
      const E = F.p, k = kneif(), g2 = an();
      geist.stelle(E, mitte, k);
      if (g2 && !war) anker.copy(E);
      if (war !== g2) {
        war = g2;
        ui.classList.toggle('an', g2);
        tz = 0;
      }
      bogen.setAttribute('stroke-dasharray', `${Math.round(100 * (0.1 + 0.88 * k))} 100`);
      linie.setAttribute('d', KNOCHEN.map(([a, c]) => {
        const [p, q] = [a, c].map((i) => pt((geist.J[i].x - mitte.x) * 1000, (geist.J[i].y - mitte.y) * 1000, 2.5));
        return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
      }).join(''));
      const z = pt((E.x - A.arm.spitze.x) * 1000, (E.y - A.arm.spitze.y) * 1000, 1);
      ziel.style.display = g2 ? '' : 'none';
      ziel.setAttribute('cx', z[0].toFixed(1));
      ziel.setAttribute('cy', z[1].toFixed(1));
      tz -= dt || 0.016;
      if (tz <= 0) {
        tz = 0.08;
        setze(T.ix, zahl(E.x * 1000));
        setze(T.iy, zahl(E.y * 1000));
        setze(T.iz, zahl(E.z * 1000));
        setze(T.iw, zahl(((F.w || 0) * GR + 540) % 360 - 180, 1));
        setze(dz, g2 ? `Δ ${zahl((E.x - anker.x) * 1000)} ${zahl((E.y - anker.y) * 1000)} ${zahl((E.z - anker.z) * 1000)} mm` : '');
      }
    },
    vor: () => { welt.visible = true; },
    nach: () => { welt.visible = false; }
  });
}
