// ── Szene "Demining": duerre Straeucher als Netz aus Zweigen und Blaettchen ──
//
// Statt grosser Blatt-Bilder echte kleine Blaetter: wirkt auch aus einem Meter
// Abstand scharf, braucht keine Textur und wiegt nichts beim Laden.
import * as THREE from 'three';
import { rng } from './field.js';

const TWIG = [[0.150, 0.108, 0.075], [0.235, 0.180, 0.125]];

export const SHRUBS = {
  bush_1: { seed: 4, h: 0.42, spread: 0.95, stems: 11, depth: 3, leaves: 620, leaf: 0.026, tint: [[0.105, 0.118, 0.052], [0.250, 0.235, 0.105]] },
  bush_2: { seed: 17, h: 0.34, spread: 1.25, stems: 13, depth: 3, leaves: 560, leaf: 0.022, tint: [[0.130, 0.128, 0.070], [0.310, 0.265, 0.140]] },
  bush_3: { seed: 31, h: 0.50, spread: 0.80, stems: 9, depth: 3, leaves: 150, leaf: 0.024, tint: [[0.200, 0.140, 0.070], [0.360, 0.265, 0.130]] },
  bush_4: { seed: 52, h: 0.30, spread: 1.10, stems: 12, depth: 2, leaves: 480, leaf: 0.020, tint: [[0.090, 0.108, 0.055], [0.205, 0.210, 0.105]] },
  shrub_1: { seed: 77, h: 1.05, spread: 0.62, stems: 7, depth: 4, leaves: 900, leaf: 0.034, tint: [[0.095, 0.112, 0.045], [0.240, 0.225, 0.090]] },
  shrub_2: { seed: 93, h: 1.25, spread: 0.55, stems: 6, depth: 4, leaves: 210, leaf: 0.030, tint: [[0.190, 0.130, 0.062], [0.350, 0.245, 0.115]] },
};

export function shrubGeometry({ seed, h, spread, stems, depth, leaves, leaf, tint }) {
  const r = rng(seed), pos = [], nor = [], col = [], idx = [], tips = [];
  const up = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  const mix = (c, t, v) => [c[0][0] + (c[1][0] - c[0][0]) * t, c[0][1] + (c[1][1] - c[0][1]) * t, c[0][2] + (c[1][2] - c[0][2]) * t].map((x) => x * v);
  const push = (p, q, c) => { pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); col.push(...c); return pos.length / 3 - 1; };
  function branch(start, dir, len, rad, level) {
    const segs = level >= depth - 1 ? 2 : 3, sides = level === 0 ? 4 : 3, p = start.clone(), v = dir.clone();
    let ring = null;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, w = rad * (1 - 0.72 * t), c = mix(TWIG, 0.25 * level + 0.35 * t, 0.8 + 0.3 * r());
      a.crossVectors(v, Math.abs(v.z) > 0.9 ? d.set(1, 0, 0) : up).normalize(); b.crossVectors(v, a);
      const now = [];
      for (let k = 0; k < sides; k++) { const g = (k / sides) * 6.283; n.copy(a).multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)); now.push(push(d.copy(p).addScaledVector(n, w), n, c)); }
      if (ring) for (let k = 0; k < sides; k++) { const k2 = (k + 1) % sides; idx.push(ring[k], ring[k2], now[k], ring[k2], now[k2], now[k]); }
      ring = now;
      if (s === segs) break;
      if (level < depth && s > 0) {                 // Abzweige
        for (let i = 0; i < (level === 0 ? 2 : 1 + (r() < 0.6)); i++) {
          const g = r() * 6.283, q = v.clone().multiplyScalar(0.75).addScaledVector(a, Math.cos(g) * 0.62).addScaledVector(b, Math.sin(g) * 0.62).addScaledVector(up, 0.18).normalize();
          branch(p.clone(), q, len * (0.42 + 0.26 * r()), w * 0.62, level + 1);
        }
      }
      p.addScaledVector(v, len / segs);
      v.x += (r() - 0.5) * 0.42; v.y += (r() - 0.5) * 0.42; v.z += 0.10 + (r() - 0.5) * 0.2; v.normalize();
      if (level >= depth - 2) tips.push([p.clone(), v.clone()]);
    }
  }
  for (let i = 0; i < stems; i++) {
    const g = (i / stems) * 6.283 + r() * 0.5, lean = spread * (0.35 + 0.75 * r());
    branch(new THREE.Vector3(Math.cos(g) * 0.025, Math.sin(g) * 0.025, -0.03), new THREE.Vector3(Math.cos(g) * lean, Math.sin(g) * lean, 1).normalize(), h * (0.72 + 0.4 * r()), 0.006 + 0.007 * h, 0);
  }
  const mid = new THREE.Vector3(0, 0, h * 0.35), out = new THREE.Vector3(), side = new THREE.Vector3(), c0 = new THREE.Vector3();
  for (let i = 0; i < leaves && tips.length; i++) {
    const [p, v] = tips[Math.floor(r() * tips.length)];
    c0.copy(p).addScaledVector(v, (r() - 0.7) * 0.06); c0.x += (r() - 0.5) * 0.035; c0.y += (r() - 0.5) * 0.035; c0.z += (r() - 0.5) * 0.03;
    d.set(r() - 0.5, r() - 0.5, r() - 0.25).addScaledVector(v, 0.6).normalize();
    side.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize();
    const L = leaf * (0.6 + 0.8 * r()), W = L * 0.24;
    out.copy(c0).sub(mid).normalize(); n.crossVectors(d, side); if (n.dot(out) < 0) n.negate();
    n.lerp(out, 0.62).addScaledVector(up, 0.25).normalize();
    const c = mix(tint, r(), 0.72 + 0.45 * Math.min(1, c0.z / h));
    const i0 = push(out.copy(c0), n, c.map((x) => x * 0.8)), i1 = push(out.copy(c0).addScaledVector(d, L * 0.55).addScaledVector(side, W), n, c), i2 = push(out.copy(c0).addScaledVector(d, L * 0.55).addScaledVector(side, -W), n, c), i3 = push(out.copy(c0).addScaledVector(d, L), n, c);
    idx.push(i0, i1, i2, i1, i3, i2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingBox();
  return g;
}
