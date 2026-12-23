/* xArm Lite 6 mit Lite-Greifer: Originalnetze und Gelenkmaße von UFACTORY (xarm_ros2, BSD-3-Clause, siehe set/LICENSE-xarm).
   Einheit Meter, Roboterrahmen wie im URDF (z oben, x vorn). */
import * as THREE from '../three/three.module.min.js';
const P = Math.PI,
  JOINTS = [
    [0, 0, 0.2435, 0, 0, 0],
    [0, 0, 0, P / 2, -P / 2, P],
    [0.2002, 0, 0, -P, 0, P / 2],
    [0.087, -0.22761, 0, P / 2, 0, 0],
    [0, 0, 0, P / 2, 0, 0],
    [0, 0.0625, 0, -P / 2, 0, 0],
  ];
const A2 = 0.2002,
  A3 = Math.hypot(0.087, 0.22761),
  DEL = Math.atan2(-0.22761, 0.087),
  SHZ = 0.2435,
  TCP = 0.0836,
  WR = 0.0625 + TCP;
export const REACH = A2 + A3;
/* Inverse Kinematik: Greifer zeigt nach unten, phi = Richtung der Griffbacken-Breitseite, tilt = Neigung in der Armebene */
export function ik(th, r, z, phi, tilt = 0, q = []) {
  const st = Math.sin(tilt),
    ct = Math.cos(tilt);
  let R = r - WR * st,
    H = z + WR * ct - SHZ;
  const D0 = Math.hypot(R, H),
    D = Math.min(D0, REACH * 0.9985);
  R *= D / D0;
  H *= D / D0;
  const up = Math.atan2(H, R) + Math.acos(Math.max(-1, Math.min(1, (A2 * A2 + D * D - A3 * A3) / (2 * A2 * D)))),
    q2 = P / 2 - up,
    psi = Math.atan2(H - A2 * Math.sin(up), R - A2 * Math.cos(up)),
    b = psi - DEL;
  q[0] = th;
  q[1] = q2;
  q[2] = b + q2;
  q[3] = 0;
  q[4] = b - tilt;
  q[5] = th - phi;
  return q;
}
export class Rig {
  constructor(parts, mats) {
    this.root = new THREE.Group();
    this.j = [];
    let p = this.root;
    const at = {link_base: p};
    JOINTS.forEach((o, i) => {
      const f = new THREE.Group(),
        m = new THREE.Group();
      f.position.set(o[0], o[1], o[2]);
      f.rotation.set(o[3], o[4], o[5], 'ZYX');
      p.add(f);
      f.add(m);
      this.j.push(m);
      at['link' + (i + 1)] = p = m;
    });
    const s = new THREE.Group();
    p.add(s);
    at.shell = s;
    this.f1 = new THREE.Group();
    this.f2 = new THREE.Group();
    this.f1.position.z = this.f2.position.z = 0.0543;
    s.add(this.f1, this.f2);
    at.finger1 = this.f1;
    at.finger2 = this.f2;
    this.tcp = new THREE.Group();
    this.tcp.position.z = TCP;
    s.add(this.tcp);
    for (const a of parts) {
      const o = new THREE.Mesh(a.geo, mats[a.mat]);
      o.castShadow = o.receiveShadow = true;
      at[a.link].add(o);
    }
  }
  set(q, g) {
    for (let i = 0; i < 6; i++) this.j[i].rotation.z = q[i];
    this.f1.position.y = g;
    this.f2.position.y = -g;
  }
}
export function decode(buf) {
  const n = new DataView(buf).getUint32(0, true),
    meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))),
    b = 4 + n;
  return meta.map(m => {
    const q = new Uint16Array(buf, b + m.p, m.v * 3),
      o = new Int16Array(buf, b + m.n, m.v * 3),
      p = new Float32Array(m.v * 3),
      k = new Float32Array(m.v * 3);
    for (let i = 0; i < p.length; i++) {
      p[i] = q[i] * m.s + m.lo[i % 3];
      k[i] = o[i] / 32767;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(k, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, b + m.x, m.i), 1));
    return {link: m.link, mat: m.mat, geo: g};
  });
}
