// xArm Lite 6: Netz aus den CAD-Daten, Gelenkrechnung (z oben, Meter), weiche Führung der Greiferspitze
import * as THREE from 'three';
import { roh } from './modell.js';
import { patch } from './stoffe.js';
import { klemm } from './hilfe.js';
import { greiferTeile } from './greifer.js';
const JO = [
  [0, 0, 0.2435, 0, 0, 0],
  [0, 0, 0, 1.5708, -1.5708, 3.1416],
  [0.2002, 0, 0, -3.1416, 0, 1.5708],
  [0.087, -0.22761, 0, 1.5708, 0, 0],
  [0, 0, 0, 1.5708, 0, 0],
  [0, 0.0625, 0, -1.5708, 0, 0]
];
export const TCP = 0.061, REICH = 0.44;
const FEST = JO.map(
  ([x, y, z, r, p, w]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r, p, w, 'ZYX')).setPosition(
    x,
    y,
    z
  )
),
  rz = new THREE.Matrix4(),
  T = FEST.map(() => new THREE.Matrix4());
export function fk(q, aus = FEST.map(() => new THREE.Matrix4())) {
  for (let i = 0; i < 6; i++) {
    if (i) aus[i].copy(aus[i - 1]).multiply(FEST[i]);
    else aus[i].copy(FEST[0]);
    aus[i].multiply(rz.makeRotationZ(q[i]));
  }
  return aus;
}
/** Schulterhöhe, Oberarm, Unterarm (mit seinem Versatz) und J3 bei gestrecktem Arm; J3_MIN: Gelenkgrenze */
const SCHULTER = JO[0][2], OBER = JO[2][0], UNTER = Math.hypot(JO[3][0], JO[3][1]),
  GESTRECKT = Math.atan2(JO[3][0], JO[3][1]), J3_MIN = -0.061;
/** Drehung des Greifers von oben: 0 = Buchse am J6 zeigt zur Seite wie im UX | Control Interface (J6 auf 0°) */
const richtung = (q) => {
  const e = fk(q, T)[5].elements;
  return Math.atan2(e[1], e[0]);
};
/** Gelenke zur Greiferspitze p, Sauger zeigt nach unten, Drehung bleibt w. Der Ellenbogen steht immer oben, egal woher der Arm kommt;
    außer Reichweite streckt er sich in Richtung p. q liefert nur die nächste Umdrehung von J1 und J6 */
export function ik(p, q, w) {
  const r = Math.max(0.09, Math.hypot(p.x, p.y)), z = p.z + JO[5][1] + TCP - SCHULTER,
    beuge = Math.min(Math.acos(klemm((r * r + z * z - OBER * OBER - UNTER * UNTER) / (2 * OBER * UNTER), -1, 1)), GESTRECKT - J3_MIN),
    q2 = Math.atan2(r, z) - Math.atan2(UNTER * Math.sin(beuge), OBER + UNTER * Math.cos(beuge)),
    q3 = GESTRECKT - beuge;
  const q1 = Math.atan2(p.y, p.x),
    n = [q[0] + Math.atan2(Math.sin(q1 - q[0]), Math.cos(q1 - q[0])), q2, q3, 0, q3 - q2, q[5]],
    ist = richtung(n),
    s = Math.sign(Math.sin(richtung([...n.slice(0, 5), n[5] + 0.01]) - ist)) || 1;
  n[5] += Math.atan2(Math.sin(w - ist), Math.cos(w - ist)) * s;
  return n;
}
/** Freie Lage: Greiferspitze p, Werkzeugachse a (Einheitsvektor vom Flansch weg), gedämpfte kleinste Quadrate; Drehung um a bleibt frei */
export function ikFrei(p, a, q0, n = 40) {
  const q = q0.slice(),
    e = new THREE.Vector3(),
    z = new THREE.Vector3(),
    o = new THREE.Vector3(),
    g = new THREE.Vector3(),
    d = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (let it = 0; it < n; it++) {
    const M = fk(q, T), E = M[5].elements;
    z.set(E[8], E[9], E[10]);
    e.set(E[12], E[13], E[14]).addScaledVector(z, TCP);
    d.subVectors(p, e);
    c.crossVectors(z, a);
    if (z.dot(a) < -0.98) c.set(0, 1, 0);
    if (d.length() < 2e-4 && c.length() < 2e-3) break;
    const J = [], f = [d.x, d.y, d.z, c.x * 0.25, c.y * 0.25, c.z * 0.25];
    for (let i = 0; i < 6; i++) {
      const m = M[i].elements;
      g.set(m[8], m[9], m[10]);
      o.set(e.x - m[12], e.y - m[13], e.z - m[14]).cross(g).negate();
      J.push([o.x, o.y, o.z, g.x * 0.25, g.y * 0.25, g.z * 0.25]);
    }
    const A = Array.from(
      { length: 6 },
      (_, i) => Array.from(
        { length: 7 },
        (_, k) => (k < 6
          ? J[i].reduce((s, x, r) => s + x * J[k][r], 0) + (i === k ? 4e-5 : 0)
          : J[i].reduce((s, x, r) => s + x * f[r], 0))
      )
    );
    for (let i = 0; i < 6; i++) {
      let b = i;
      for (let k = i + 1; k < 6; k++) if (Math.abs(A[k][i]) > Math.abs(A[b][i])) b = k;
      [A[i], A[b]] = [A[b], A[i]];
      for (let k = i + 1; k < 6; k++) {
        const h = A[k][i] / A[i][i];
        for (let l = i; l < 7; l++) A[k][l] -= h * A[i][l];
      }
    }
    const x = Array(6).fill(0);
    for (let i = 5; i >= 0; i--) {
      x[i] = A[i][6];
      for (let k = i + 1; k < 6; k++) x[i] -= A[i][k] * x[k];
      x[i] /= A[i][i];
    }
    const m = Math.max(...x.map(Math.abs)), s = m > 0.3 ? 0.3 / m : 1;
    for (let i = 0; i < 6; i++) q[i] += x[i] * s;
  }
  return q;
}
/** Volle Lage: Greiferspitze p, Werkzeugachse a und Drehung w des Greifers (Richtung seiner x-Achse von oben, quer zur Buchse); J6 gleicht aus, was die übrigen Gelenke verdrehen */
export function ikLage(p, a, q0, w, n = 12) {
  const q = ikFrei(p, a, q0, n), e = fk(q, T)[5].elements, c = Math.cos(w), s = Math.sin(w),
    x = c * e[0] + s * e[1], y = c * e[4] + s * e[5]; // gewünschte Richtung in den Achsen des Flansches
  q[5] += Math.atan2(y, x);
  return q;
}
/** Werkzeuge der Szenen (A.arm.flansch) sind quer zur Buchse gebaut */
const QUER = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
const mat = (c, r, x = {}) => new THREE.MeshPhysicalMaterial({
  color: new THREE.Color().setRGB(...c),
  roughness: r,
  ...x
});
export const armStoffe = (o = {}) => ({
  weiss: patch(mat([0.86, 0.86, 0.85], 0.26, { clearcoat: 0.55, clearcoatRoughness: 0.14 }), { ao: true, ...o }),
  ring: patch(mat([0.13, 0.135, 0.14], 0.3, { clearcoat: 0.4 }), { ao: true, ...o }),
  alu: patch(mat([0.62, 0.63, 0.64], 0.32, { metalness: 1 }), { ao: true, ...o }),
  glanz: patch(mat([0.88, 0.88, 0.87], 0.16, { clearcoat: 1 }), { ao: true, ...o }),
  silikon: patch(mat([0.80, 0.82, 0.82], 0.38), { ao: true, ...o }),
  gummi: patch(mat([0.017, 0.0175, 0.019], 0.42), { ao: true, ...o }),
  nickel: patch(mat([0.70, 0.69, 0.66], 0.24, { metalness: 1 }), { ao: true, ...o })
});
export async function ladeArm(basis, stoffe = armStoffe()) {
  const K = await roh(basis + 'geraete/arm'), g = new THREE.Group(), M = FEST.map(() => new THREE.Matrix4());
  g.glied = {};
  g.stoffe = stoffe;
  for (const t of K.teile) {
    const [n, s] = t.name.split('_');
    if (!g.glied[n]) {
      const o = new THREE.Group();
      o.matrixAutoUpdate = false;
      g.glied[n] = o;
      g.add(o);
    }
    const m = new THREE.Mesh(t.geo, stoffe[s] || stoffe.weiss);
    m.castShadow = m.receiveShadow = true;
    m.userData.stoff = s;
    g.glied[n].add(m);
  }
  const G = greiferTeile();
  g.glied.sauger.children.find((m) => m.userData.stoff === 'silikon').geometry = G.napf;
  for (const [geo, s] of [[G.gummi, 'gummi'], [G.nickel, 'nickel'], [G.schrauben, 'nickel']]) {
    const m = new THREE.Mesh(geo, stoffe[s] || stoffe.weiss);
    m.castShadow = m.receiveShadow = true;
    m.userData.stoff = s;
    g.glied.sauger.add(m);
  }
  g.flansch = new THREE.Group();
  g.flansch.matrixAutoUpdate = false;
  g.add(g.flansch);
  g.q = [0, 0, 0, 0, 0, 0];
  g.spitze = new THREE.Vector3();
  g.achse = new THREE.Vector3();
  g.stelle = (q) => {
    for (let i = 0; i < 6; i++) g.q[i] = q[i];
    fk(q, M);
    for (let i = 0; i < 6; i++) {
      g.glied['l' + (i + 1)].matrix.copy(M[i]);
      g.glied['l' + (i + 1)].matrixWorldNeedsUpdate = true;
    }
    g.glied.sauger.matrix.copy(M[5]);
    g.glied.sauger.matrixWorldNeedsUpdate = true;
    g.flansch.matrix.multiplyMatrices(M[5], QUER);
    g.flansch.matrixWorldNeedsUpdate = true;
    const e = M[5].elements;
    g.achse.set(e[8], e[9], e[10]);
    g.spitze.set(e[12], e[13], e[14]).addScaledVector(g.achse, TCP);
  };
  g.M = M;
  return g;
}
export { richtung };
