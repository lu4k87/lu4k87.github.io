// Geräte-Auftritte: kleines Gerät auf dem Ring löst sich, großes baut sich mit leuchtender Kante auf
import * as THREE from 'three';
import { ladeModell } from './modell.js';
import { MASS, farbe } from './buehne.js';
import { bauU } from './teile.js';
import { baueTastatur } from './tastatur.js';
import { rad, klemm } from './hilfe.js';
export const RUHE = -35 * rad, V = THREE.Vector3;
export const PLATZ = new V(Math.cos(RUHE) * MASS.platz, Math.sin(RUHE) * MASS.platz, 0);
const box = new THREE.Box3(), M4 = THREE.Matrix4;
/** 26 Richtungen, in denen der äußerste Punkt eines Geräts gesucht wird */
const RICHT = [];
for (const x of [-1, 0, 1])
  for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) RICHT.push(new V(x, y, z).normalize());
/** Gruppe auf Platz i; bei ruhendem Ring liegen ihre Achsen wie die der Welt */
export function podest(A, i) {
  const g = new THREE.Group();
  g.rotation.z = -RUHE;
  A.B.plaetze[i].add(g);
  return g;
}
export const winkelFuer = (i) => RUHE - i * Math.PI * 2 / MASS.plaetze;
export class Auftritt {
  constructor(A, platz) {
    this.A = A;
    this.g = podest(A, platz);
    this.innen = new THREE.Group();
    this.g.add(this.innen);
    this.bau = bauU(0, 0.5, farbe('akzent'));
    this.k = -1;
    this.platz = platz;
    this.klein = A.klein[platz];
    if (A.imBau) A.imBau.vorn ||= this;
  }
  async lade(name, o = {}) {
    const m = await ladeModell(this.A.basis + 'geraete/' + name, { stoffe: o.stoffe, bau: this.bau });
    if (o.ort) m.position.set(...o.ort);
    if (o.dreh) m.rotation.set(...o.dreh, o.reihe || 'XYZ');
    if (o.mass) m.scale.setScalar(o.mass);
    (o.in || this.innen).add(m);
    return m;
  }
  /** Höhenbereich für die Aufbau-Welle aus der Lage bestimmen */
  spanne() {
    this.g.updateWorldMatrix(true, true);
    box.makeEmpty();
    this.innen.traverse((o) => {
      if (o.isMesh && !o.userData.ohneBau) {
        const b = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
        box.union(b.clone().applyMatrix4(o.matrixWorld));
      }
    });
    this.bau.uVon.value = box.min.z - 0.01;
    this.bau.uBis.value = box.max.z + 0.01;
    this.punkte = this.huelle();
    return this;
  }
  /** Äußerste Punkte je Teil in dessen eigenen Koordinaten (Teile dürfen sich bewegen): Die Kamera hält damit Abstand zwischen Gerät und Text */
  huelle() {
    const inv = new M4(), m = new M4(), p = new V();
    return this.innen.children.map((kind) => {
      const w = RICHT.map(() => -Infinity), E = RICHT.map(() => new V());
      inv.copy(kind.matrixWorld).invert();
      kind.traverse((o) => {
        if (!o.isMesh || o.userData.ohneBau) return;
        const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000));
        m.multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < a.count; i += st) {
          p.fromBufferAttribute(a, i).applyMatrix4(m);
          for (let j = 0; j < w.length; j++) {
            const d = p.dot(RICHT[j]);
            if (d > w[j]) {
              w[j] = d;
              E[j].copy(p);
            }
          }
        }
      });
      return { kind, E, gut: w[0] > -Infinity };
    }).filter((x) => x.gut);
  }
  zeige(k) {
    k = klemm(k);
    if (this.klein) this.klein.soll = k > 0.02 ? 0 : 1;
    if (k === this.k) return;
    this.k = k;
    this.bau.uBau.value = k;
    this.g.visible = k > 0.002;
  }
}
/** Kleine Geräte auf den zwölf Plätzen (ab der Übersicht sichtbar) */
export const KLEIN = [
  { n: 'monitor', mass: 0.27, z: 0.004, dreh: [0, 0, 90] }, { n: 'pad', mass: 0.95, z: 0.052, dreh: [62, 0, 90] }, {
    n: 'quest',
    mass: 0.78,
    z: 0.075,
    dreh: [8, 0, 90]
  }, { n: 'ml2', mass: 0.78, z: 0.07, dreh: [0, 0, 90] }, { n: 'leap', mass: 1.5, z: 0.02, dreh: [0, 0, 90] }, {
    n: 'mikro',
    mass: 0.62,
    z: 0.004,
    dreh: [0, 0, 90]
  },
  { n: 'tobii', mass: 0.86, z: 0.07, dreh: [0, 0, 90] }, {
    n: 'monitor',
    mass: 0.27,
    z: 0.004,
    dreh: [0, 0, 90]
  }, { n: 'laptop', mass: 0.46, z: 0.005, dreh: [0, 0, 90] }, { n: 'panel', mass: 0.62, z: 0.004, dreh: [0, 0, 90] }, {
    mass: 0.42,
    z: 0.004,
    dreh: [0, 0, 90],
    baue: async (A, bau) => baueTastatur(bau, true)
  }, { n: 'laptop', mass: 0.40, z: 0.005, dreh: [0, 0, 90] },
];
export async function ladeKlein(A) {
  await Promise.all(KLEIN.map(async (d, i) => {
    if (!d.n && !d.baue) return;
    const bau = bauU(0, 0.18, farbe('akzent')),
      g = d.baue ? await d.baue(A, bau) : await ladeModell(A.basis + 'geraete/' + d.n + '_k', { bau });
    g.scale.setScalar(d.mass);
    g.position.z = d.z;
    g.rotation.set(...d.dreh.map((x) => x * rad), 'ZYX');
    THREE.Object3D.prototype.add.call(A.B.plaetze[i], g);
    const o = A.klein[i];
    o.g = g;
    o.bau = bau;
    o.k = 0;
    bau.uBau.value = 0;
    g.visible = false;
    g.updateWorldMatrix(true, true);
    box.setFromObject(g);
    bau.uVon.value = box.min.z - 0.004;
    bau.uBis.value = box.max.z + 0.004;
  }));
}
