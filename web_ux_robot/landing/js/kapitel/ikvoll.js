// Geschlossene Lösung des xArm Lite 6 für Ort und volle Drehung des Flansches: Ellenbogen oben, Handgelenk stetig zur letzten Lage
import * as THREE from 'three';
import { fk } from '../arm.js';
import { klemm } from '../hilfe.js';
const SCHULTER = 0.2435, OBER = 0.2002, UNTER = Math.hypot(0.087, 0.22761), GESTRECKT = Math.atan2(0.087, -0.22761), J3_MIN = -0.061, HAND = 0.0625, J5_MAX = 2.16;
const nah = (w, b) => b + Math.atan2(Math.sin(w - b), Math.cos(w - b)), c = new THREE.Vector3(), y = new THREE.Vector3(), R = new THREE.Matrix4(), A = new THREE.Matrix4(), M = Array.from({ length: 6 }, () => new THREE.Matrix4());
/** f = Mitte des Flansches, z = Werkzeugachse, x = Richtung der Kameras (link_base); q0 = letzte Lage. ok = erreichbar und in den Gelenkgrenzen */
export function ikVoll(f, z, x, q0) {
  c.copy(f).addScaledVector(z, -HAND);
  const r = Math.hypot(c.x, c.y), h = c.z - SCHULTER, cb = (r * r + h * h - OBER * OBER - UNTER * UNTER) / (2 * OBER * UNTER);
  let ok = Math.abs(cb) < 1, be = Math.acos(klemm(cb, -1, 1));
  if (be > GESTRECKT - J3_MIN) {
    be = GESTRECKT - J3_MIN;
    ok = false;
  }
  const q1 = nah(Math.atan2(c.y, c.x), q0[0]), q2 = Math.atan2(r, h) - Math.atan2(UNTER * Math.sin(be), OBER + UNTER * Math.cos(be)), q3 = GESTRECKT - be;
  fk([q1, q2, q3, 0, 0, 0], M);
  // Rest der Drehung für das Handgelenk: Rz(q4) · Ry(-q5) · Rz(q6)
  R.makeBasis(x, y.crossVectors(z, x), z);
  const e = A.makeRotationX(-Math.PI / 2).multiply(M[2].setPosition(0, 0, 0).transpose()).multiply(R).elements, s = Math.hypot(e[8], e[9]);
  let best = null;
  for (const v of [1, -1]) {
    const t = Math.atan2(v * s, e[10]);
    let q4 = q0[3], q6 = Math.atan2(e[1], e[0]) - q4;
    if (s > 1e-9) {
      q4 = Math.atan2(v * e[9], v * e[8]);
      q6 = Math.atan2(v * e[6], -v * e[2]);
    }
    const q = [q1, q2, q3, nah(q4, q0[3]), -t, nah(q6, q0[5])], d = Math.abs(q[3] - q0[3]) + Math.abs(q[4] - q0[4]) + Math.abs(q[5] - q0[5]);
    if (!best || d < best.d) best = { q, d };
  }
  return { q: best.q, ok: ok && Math.abs(best.q[4]) < J5_MAX };
}
