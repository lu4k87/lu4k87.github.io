// Einschenken: Der Strahl löst sich von der tiefsten Stelle der Shakerlippe und fällt als Wurfparabel; daraus folgt, wo der Shaker stehen muss, damit alles im Glas landet
import * as THREE from 'three';
import { klemm, stufe } from '../hilfe.js';
import { V } from './helfer.js';
/** Shaker: halbe Länge und Radius an der Lippe (m); Tempo an der Lippe (m/s), Fallbeschleunigung, Halbmesser des Strahls */
const L = 0.08, R = 0.0425, V0 = 0.24, G = 9.81, DICK = 0.0040;
/** Fallzeit bis zur Höhe tief unter der Lippe, wenn der Shaker um k gekippt ist */
const fallzeit = (k, tief) => (V0 * Math.cos(k) + Math.sqrt((V0 * Math.cos(k)) ** 2 + 2 * G * Math.max(0, tief))) / G;
/** Shakermitte (Höhe hoch), bei der der Strahl auf dem Spiegel in der Mitte von ziel = [x, y] landet; k < 0 kippt zur anderen Seite */
export function platz(ziel, k, hoch, spiegel) {
  const q = Math.abs(k), lippe = hoch + L * Math.cos(q) - R * Math.sin(q), d = Math.sign(k) * (L * Math.sin(q) + R * Math.cos(q) + V0 * Math.sin(q) * fallzeit(q, lippe - spiegel)),
    r = Math.sqrt(ziel[0] ** 2 + ziel[1] ** 2 - d * d), w = Math.atan2(ziel[1], ziel[0]) + Math.atan2(d, r);
  return [r * Math.cos(w), r * Math.sin(w), hoch];
}
const RINGE = 26, ECKEN = 12;
export class Guss {
  constructor(gruppe) {
    const g = new THREE.BufferGeometry(), I = [], n = (RINGE + 1) * (ECKEN + 1);
    for (let i = 0; i < RINGE; i++) for (let j = 0; j < ECKEN; j++) {
      const a = i * (ECKEN + 1) + j, b = a + ECKEN + 1;
      I.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(I);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.stoff = new THREE.MeshPhysicalMaterial({ roughness: 0.05, transparent: true, opacity: 0.9, clearcoat: 1, side: THREE.DoubleSide });
    this.netz = new THREE.Mesh(g, this.stoff);
    this.netz.frustumCulled = false;
    this.netz.renderOrder = 3;
    this.wellen = [0, 0.5].map((ab) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.ab = ab;
      m.renderOrder = 3;
      return m;
    });
    this.g = new THREE.Group();
    this.g.visible = false;
    this.g.add(this.netz, ...this.wellen);
    gruppe.add(this.g);
    Object.assign(this, { u: new V(), v: new V(), n: new V(), o: new V(), p: new V(), s: new V(), f: new V() });
    this.treffer = null; // Landepunkt, erst beim Einschenken bekannt
  }
  farbe(f, trueb) {
    this.stoff.color.copy(f);
    this.stoff.emissive.copy(f).multiplyScalar(0.42 - 0.2 * trueb);
    for (const w of this.wellen) w.material.color.copy(f).lerp(WEISS, 0.45);
  }
  /** wie stark es zur Zeit e aus dem Shaker läuft (0…1) */
  menge(e) {
    return stufe(e, 0, 0.14) * (1 - stufe(e, this.ende - 0.45, this.ende));
  }
  /** Strahl zur Zeit t (s) seit dem Öffnen: Shaker = Matrix des Bechers (Achse x zeigt zur Öffnung), spiegel = Höhe im Glas; liefert, wie viel in dt angekommen ist (Summe 1) */
  bild(shaker, t, dauer, spiegel, dt) {
    const { u, v, n, o, p, s, f } = this, e = shaker.elements;
    this.g.visible = true;
    u.set(e[0], e[1], e[2]).normalize();
    v.set(0, 0, -1).addScaledVector(u, u.z).normalize();
    n.crossVectors(u, v);
    o.set(e[12], e[13], e[14]).addScaledVector(u, L).addScaledVector(v, R);
    const k = Math.acos(klemm(u.z, -1, 1)), unten = fallzeit(k, o.z - spiegel);
    this.ende = dauer - unten - 0.05;
    const P = this.netz.geometry.attributes.position, N = this.netz.geometry.attributes.normal, von = klemm(t - this.ende, 0, unten), bis = klemm(t, 0, unten);
    for (let i = 0, q = 0; i <= RINGE; i++) {
      const z = von + (bis - von) * i / RINGE, ab = t - z, vz = V0 * u.z - G * z, tempo = Math.hypot(V0 * Math.hypot(u.x, u.y), vz), breit = Math.exp(-z / 0.016),
        r = DICK * Math.sqrt(this.menge(ab) * V0 / tempo * 1.5) * (1 + 0.10 * Math.sin(ab * 61) * (1 - breit)); // schneller = dünner; kleine Wellen fallen mit
      p.copy(o).addScaledVector(u, V0 * z);
      p.z -= G * z * z / 2;
      s.set(u.x * V0, u.y * V0, vz).normalize();
      f.crossVectors(n, s);
      for (let j = 0; j <= ECKEN; j++, q++) {
        const w = j / ECKEN * 2 * Math.PI, a = Math.cos(w), b = Math.sin(w), ra = r * (1 + 1.5 * breit), rb = r * (1 - 0.45 * breit); // an der Lippe ein flaches Band
        P.setXYZ(q, p.x + n.x * a * ra + f.x * b * rb, p.y + n.y * a * ra + f.y * b * rb, p.z + n.z * a * ra + f.z * b * rb);
        N.setXYZ(q, n.x * a + f.x * b, n.y * a + f.y * b, n.z * a + f.z * b);
      }
    }
    P.needsUpdate = N.needsUpdate = true;
    this.treffer = [o.x + u.x * V0 * unten, o.y + u.y * V0 * unten];
    const an = t > unten ? this.menge(t - unten) : 0;
    for (const w of this.wellen) {
      const x = (t * 1.9 + w.ab) % 1;
      w.visible = an > 0.02;
      w.position.set(this.treffer[0], this.treffer[1], spiegel + 0.0006);
      w.scale.setScalar(0.005 + 0.020 * x);
      w.material.opacity = 0.42 * an * (1 - x) ** 1.5;
    }
    return an * dt / (this.ende - 0.295); // Fläche unter menge()
  }
  aus() { this.g.visible = false; }
}
const WEISS = new THREE.Color('#ffffff');
