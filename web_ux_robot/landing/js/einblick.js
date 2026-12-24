// Was die Live-Fenster zeigen: Blick in die VR-Brille und die Oberfläche am PC bei der Gestensteuerung.
// Flächen (m/ui/vr_*, leap_*) sind Aufnahmen der echten Oberfläche; laufende Werte setzt die Seite an denselben Stellen ein.
import * as THREE from 'three';
import { fenster, ebene } from './fenster.js';
import { klemm, misch, nach, stufe, winkelnah, rad, RUHIG } from './hilfe.js';
const V = THREE.Vector3, GR = 180 / Math.PI, MONO = '"JetBrains Mono", ui-monospace, monospace', SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const lade = (A, n) => new THREE.TextureLoader().loadAsync(A.basis + (A.handy ? 'ui/klein/' : 'ui/') + n + '.webp').then((t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
});
const zahl = (v, n = 0) => (Math.abs(v) < 0.5 / 10 ** n ? 0 : v).toFixed(n);
/** Gelenkbereiche des Arms in Grad, wie sie die Oberfläche zeichnet */
const BEREICH = [[-360, 360], [-150, 150], [-3.5, 300], [-360, 360], [-124, 124], [-360, 360]];
const SCHULTER = 0.2435, REICH = 0.44;

/** Steuerung der Brille wie in der echten VR-Ansicht (twin/xr.js): Griff mit farbigem Ring, Strahl nach vorn */
function griff(farbe, strahl) {
  const g = new THREE.Group(),
    k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 24), new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.2, roughness: 0.6 })),
    r = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 12, 48), new THREE.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.6 }));
  k.rotation.x = Math.PI / 2;
  k.position.z = 0.03;
  r.position.z = -0.03;
  g.add(k, r);
  if (strahl) {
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

/** Blick in die Quest 3 · dreh() 0…1 = Brille schaut zum Arm · hand() Weg der Hand · griffAn() Grifftaste */
export async function vrFenster(A, kap, { dreh, hand, griffAn }) {
  const [lr, lf, rr, rf, li] = await Promise.all(['vr_leiste_r', 'vr_leiste_f', 'vr_rechts_r', 'vr_rechts_f', 'vr_links'].map((n) => lade(A, n)));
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
  ebene(hud, 4, true);
  // Steuerungen liegen im Labor, aber nur im Fenster
  const cl = griff(0x10b981), cr = griff(0x38bdf8, true);
  welt.add(cl, cr);
  ebene(welt, 3, true);
  welt.visible = false;
  A.B.S.add(welt);
  const auge = new V(-0.60, -0.10, 0.46), ziel = new V(0.24, 0, 0.27), p = new V(), q = new V(), F = A.F;
  const grundW = Math.atan2(ziel.y - auge.y, ziel.x - auge.x), grundN = Math.atan2(ziel.z - auge.z, Math.hypot(ziel.x - auge.x, ziel.y - auge.y));
  let hw = null, hn = 0, tz = 0, alt = null, fest = 0;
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
  document.fonts?.ready.then(() => wert(false));
  const f = fenster(A).neu({
    kap,
    titel: ['Blick in die Brille', 'View inside the headset'],
    name: ['Live-Bild aus der VR-Brille: der Arm im Labor mit den echten Anzeigen der Oberfläche', 'Live view inside the VR headset: the arm in the lab with the real interface panels'],
    form: 1.5,
    inhalt: 1.6,
    fov: 57,
    kamera: (K, dt, t) => {
      // Kopf: dreht mit der Brille auf der Bühne zum Arm, danach ruhiges Mitschauen
      const d = dreh(), ruhe = RUHIG ? 0 : 1, w = grundW + (1 - d) * 1.05 + (Math.sin(t * 0.47) * 0.035 + F.p.y * 0.12) * ruhe,
        n = grundN * 0.75 + (Math.sin(t * 0.61 + 1) * 0.012 + (F.p.z - 0.2) * 0.08) * ruhe;
      K.position.set(auge.x + Math.sin(t * 0.33) * 0.006 * ruhe, auge.y + Math.sin(t * 0.41) * 0.008 * ruhe, auge.z + Math.sin(t * 0.9) * 0.003 * ruhe);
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
      cl.position.set(auge.x + Math.cos(wq) * 0.42 - Math.sin(wq) * 0.19, auge.y + Math.sin(wq) * 0.42 + Math.cos(wq) * 0.19, auge.z - 0.27 + Math.sin(t * 0.8) * 0.004 * ruhe);
      p.copy(A.arm.spitze);
      cr.lookAt(p);
      cr.rotateY(Math.PI);
      const l = cr.position.distanceTo(p) - 0.03;
      cr.strahl.scale.y = l;
      cr.strahl.position.z = -l / 2 - 0.03;
      cr.punkt.position.z = -l - 0.03;
      cl.lookAt(p.set(cl.position.x - 1, cl.position.y + 0.25, cl.position.z + 0.35));
      const an = griffAn();
      if (an !== alt) {
        leiste.bild.material.map = an ? lf : lr;
        alt = an;
        tz = 0;
      }
      tz -= dt || 0.016;
      if (tz <= 0) {
        tz = 0.09;
        wert(an);
      }
    },
    vor: () => { welt.visible = true; },
    nach: () => { welt.visible = false; }
  });
  f.sz = S;
  f.flaechen = hud;
  void fest;
  void misch;
  void stufe;
  return f;
}

// ── Gesten: UX | Control Interface mit Fenster LEAP und Geisterhand am Greifer ──
const KNOCHEN = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
const finger = ([a, b]) => a > 0 && b === a + 1, KOERPER = [...KNOCHEN.filter(finger), ...KNOCHEN.filter((b) => !finger(b)), [0, 9], [0, 13], [1, 5]],
  DICK = [0.010, 0.009, 0.0092, 0.0086, 0.0074], dicke = ([a, b]) => (finger([a, b]) ? DICK[(a - 1) >> 2] * (1 - 0.08 * ((a - 1) % 4)) : 0.013),
  GELENK = Array.from({ length: 21 }, (_, j) => Math.max(...KOERPER.filter(([a, b]) => a === j || b === j).map(dicke)));
/** Geisterhand im Look „Glass“ der Oberfläche (twin/leap_ghost.js) */
class Geist {
  constructor() {
    this.g = new THREE.Group();
    this.J = Array.from({ length: 21 }, () => new V());
    const M = THREE.MeshPhysicalMaterial, vorn = this.vorn = new M({ color: 0x9ad8f5, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.42, depthWrite: false }),
      hint = new M({ color: 0x0284c7, roughness: 0.3, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.BackSide }),
      zyl = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), kug = new THREE.SphereGeometry(1, 20, 14),
      I = (geo, m, n, r) => {
        const x = new THREE.InstancedMesh(geo, m, n);
        x.frustumCulled = false;
        x.renderOrder = r;
        this.g.add(x);
        return x;
      };
    this.hz = I(zyl, hint, KOERPER.length, 9);
    this.hk = I(kug, hint, 22, 9);
    this.z = I(zyl, vorn, KOERPER.length, 10);
    this.k = I(kug, vorn, 22, 10);
    this.hz.instanceMatrix = this.z.instanceMatrix;
    this.hk.instanceMatrix = this.k.instanceMatrix;
    this.perle = I(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe0f6ff }), 20, 11);
    this.t = [new V(), new V(), new V(), new V(), new THREE.Matrix4()];
  }
  setze(m, i, p, x, y, z, a, b, c) {
    const M = this.t[4].makeBasis(x.clone().multiplyScalar(a), y.clone().multiplyScalar(b), z.clone().multiplyScalar(c)).setPosition(p);
    m.setMatrixAt(i, M);
  }
  stelle(kneif) {
    const { J } = this, [x, y, z, s] = this.t, m = new V();
    s.subVectors(J[17], J[5]).normalize();
    KOERPER.forEach((k, i) => {
      const a = J[k[0]], b = J[k[1]], r = dicke(k);
      y.subVectors(b, a).normalize();
      z.crossVectors(s, y);
      if (z.lengthSq() < 1e-8) z.set(0, 0, 1).cross(y);
      z.normalize();
      x.crossVectors(y, z);
      this.setze(this.z, i, m.addVectors(a, b).multiplyScalar(0.5), x, y, z, r, Math.max(1e-4, a.distanceTo(b)), r);
    });
    x.subVectors(J[9], J[0]).normalize();
    z.copy(s).addScaledVector(x, -s.dot(x)).normalize();
    y.crossVectors(z, x);
    m.copy(J[0]).add(J[5]).add(J[9]).add(J[13]).multiplyScalar(0.25);
    this.setze(this.k, 21, m, x, y, z, 0.046, 0.015, 0.034);
    x.set(1, 0, 0);
    y.set(0, 1, 0);
    z.set(0, 0, 1);
    GELENK.forEach((r, j) => this.setze(this.k, j, J[j], x, y, z, r, r, r));
    for (let j = 1; j < 21; j++) {
      const r = j % 4 === 0 ? 0.0034 : 0.0024;
      this.setze(this.perle, j - 1, J[j], x, y, z, r, r, r);
    }
    for (const i of [this.z, this.k, this.perle]) i.instanceMatrix.needsUpdate = true;
    this.vorn.opacity = 0.3 + 0.25 * kneif;
  }
}
/** 21 Gelenke wie im Leap-Datenstrom aus dem Handmodell der Bühne, bezogen auf den Kneifpunkt */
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
  for (const j of J) j.sub(mitte);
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
  const geist = new Geist(), welt = new THREE.Group(), mitte = new V(), anker = new V(), J2 = Array.from({ length: 21 }, () => new V());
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
      geist.J.forEach((j, i) => J2[i].copy(j));
      const E = F.p, k = kneif(), g2 = an();
      geist.g.position.copy(E);
      geist.stelle(k);
      if (g2 && !war) anker.copy(E);
      if (war !== g2) {
        war = g2;
        ui.classList.toggle('an', g2);
        tz = 0;
      }
      bogen.setAttribute('stroke-dasharray', `${Math.round(100 * (0.1 + 0.88 * k))} 100`);
      linie.setAttribute('d', KNOCHEN.map(([a, c]) => {
        const p = pt(J2[a].x * 1000, J2[a].y * 1000, 2.5), q = pt(J2[c].x * 1000, J2[c].y * 1000, 2.5);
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
