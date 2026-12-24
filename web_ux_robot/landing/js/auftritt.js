// Geräte-Auftritte: kleines Gerät auf dem Ring löst sich, großes baut sich mit leuchtender Kante auf
import * as THREE from 'three';
import { ladeModell } from './modell.js';
import { MASS, farbe } from './buehne.js';
import { bauU } from './teile.js';
import { textur } from './schirm.js';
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
/** Oberkante der Drehteller auf dem Ring */
const TELLER = 0.004;
/** Kleine Geräte auf den zwölf Plätzen (ab der Übersicht sichtbar). Sie stehen mit ihrem tiefsten Punkt auf dem Teller, nur Brillen schweben: frei = Abstand */
const LAPTOP = { an: 'glas', mass: [0.3044, 0.2012], ort: [0, -0.0030, 0.102] },
  MONITOR = { mass: [0.597, 0.336], ort: [0, -0.0034, 0.3315] };
export const KLEIN = [
  { n: 'monitor', mass: 0.27, dreh: [0, 0, 90], schirm: { ...MONITOR, bild: 'rcu' } },
  { n: 'pad', mass: 0.95, dreh: [62, 0, 90] },
  {
    n: 'quest',
    mass: 0.78,
    dreh: [8, 0, 90],
    dazu: [1, -1].map(
      (s) => ({ n: 'touch', spiegel: s < 0, ort: [0.148 * s, -0.045, 0.004], dreh: [38, 0, -10 * s], mass: 0.94 })
    )
  },
  { n: 'ml2', mass: 0.74, frei: 0.042, mittig: true, dreh: [0, 0, 90] },
  { n: 'leap', mass: 1.5, dreh: [0, 0, 90] },
  { n: 'mikro', mass: 0.62, dreh: [0, 0, 90] },
  { n: 'tobii', mass: 0.86, frei: 0.047, dreh: [0, 0, 90] },
  { n: 'monitor', mass: 0.27, dreh: [0, 0, 90], schirm: { ...MONITOR, bild: 'gaze' } },
  { n: 'laptop', mass: 0.46, dreh: [0, 0, 90], schirm: { ...LAPTOP, bild: 'vla_1a' } },
  {
    n: 'panel',
    mass: 0.62,
    dreh: [-18, 0, 90],
    schirm: { mass: [0.217, 0.136], ort: [0, -0.0022, 0], bild: 'touch' }
  },
  { mass: 0.42, dreh: [0, 0, 90], baue: async (A, bau) => baueTastatur(bau, true) },
  { n: 'laptop', mass: 0.40, dreh: [0, 0, 90], schirm: { ...LAPTOP, bild: 'remote_a' } }
];
/** Eingeschalteter Bildschirm eines kleinen Geräts: die echte Oberfläche als ruhiges Bild (freigestelltes 3D-Fenster dunkel hinterlegt) */
async function kleinerSchirm(A, g, { mass, ort, bild, an }) {
  const m = new THREE.MeshBasicMaterial({ map: await textur(A, A.basis + 'ui/' + bild + '.webp') });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      'vec4 b=texture2D(map,vMapUv); diffuseColor.rgb*=mix(vec3(.012,.028,.055),b.rgb,b.a);'
    );
  };
  const f = new THREE.Mesh(new THREE.PlaneGeometry(...mass).rotateX(Math.PI / 2), m);
  f.position.set(...ort);
  f.userData.ohneBau = true;
  (an ? g.teile[an] : g).add(f);
  return f;
}
export async function ladeKlein(A) {
  await Promise.all(KLEIN.map(async (d, i) => {
    if (!d.n && !d.baue) return;
    const bau = bauU(0, 0.18, farbe('akzent')),
      g = d.baue ? await d.baue(A, bau) : await ladeModell(A.basis + 'geraete/' + d.n + '_k', { bau });
    for (const z of d.dazu || []) {
      const h = await ladeModell(A.basis + 'geraete/' + z.n + '_k', { bau });
      h.position.set(...z.ort);
      h.rotation.set(...z.dreh.map((x) => x * rad), 'ZYX');
      h.scale.set(z.spiegel ? -z.mass : z.mass, z.mass, z.mass);
      g.add(h);
    }
    g.scale.setScalar(d.mass);
    g.rotation.set(...d.dreh.map((x) => x * rad), 'ZYX');
    THREE.Object3D.prototype.add.call(A.B.plaetze[i], g);
    const o = A.klein[i];
    if (d.schirm) o.schirm = await kleinerSchirm(A, g, d.schirm);
    o.g = g;
    o.bau = bau;
    o.k = 0;
    bau.uBau.value = 0;
    g.visible = false;
    g.updateWorldMatrix(true, true);
    g.position.z = TELLER + (d.frei || 0) - box.setFromObject(g, true).min.z;
    /* Nullpunkt an der Front statt in der Gerätemitte: über den Teller rücken */
    if (d.mittig) g.position.sub(A.B.plaetze[i].worldToLocal(box.getCenter(new V())).setZ(0));
    g.updateWorldMatrix(true, true);
    box.setFromObject(g);
    bau.uVon.value = box.min.z - 0.004;
    bau.uBis.value = box.max.z + 0.004;
  }));
}
