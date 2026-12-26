// Geräte-Auftritte: kleines Gerät auf dem Ring löst sich, großes baut sich mit leuchtender Kante auf
import * as THREE from 'three';
import { ladeModell, LAPTOP } from './modell.js';
import { MASS, farbe } from './buehne.js';
import { bauU } from './teile.js';
import { textur } from './schirm.js';
import { baueTastatur } from './tastatur.js';
import { baueMaus } from './maus.js';
import { rad, klemm, sanft } from './hilfe.js';
/** Oberkante der Drehteller auf dem Ring */
export const TELLER = 0.004;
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
/** Arbeitsplatz auf einem Teller, in m ab dem Fuß des Monitors: Tastatur davor, Maus rechts daneben · tief = Mitte der Gruppe · kreis = Halbmesser, in den alles passt */
export const TISCH = { tastatur: [-0.045, -0.166], maus: [0.18, -0.166], tief: -0.0535, kreis: 0.28 };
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
  /** UX | Control Interface: Monitor, Tastatur und Maus stehen zusammen auf dem Teller, der beim Aufbau so weit wächst, dass alles auf ihm liegt */
  async arbeitsplatz(mass) {
    const tisch = new THREE.Group(), mo = await this.lade('monitor', { in: tisch }), tb = baueTastatur(this.bau), ms = baueMaus(this.bau);
    tb.position.set(...TISCH.tastatur, 0);
    ms.position.set(...TISCH.maus, 0);
    tisch.add(tb, ms);
    tisch.scale.setScalar(mass);
    tisch.position.set(0, -TISCH.tief * mass, 0);
    this.innen.add(tisch);
    this.innen.position.z = TELLER;
    this.teller = TISCH.kreis * mass / 0.079;
    return { tisch, mo, tb, ms };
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
    if (this.teller) {
      const w = 1 + (this.teller - 1) * sanft(k);
      this.A.B.plaetze[this.platz].userData.teller.scale.set(w, w, 1);
    }
  }
}
/** Kleine Geräte auf den elf Plätzen (ab der Übersicht sichtbar). Sie stehen mit ihrem tiefsten Punkt auf dem Teller, nur Brillen schweben: frei = Abstand */
const MONITOR = { mass: [0.597, 0.336], ort: [0, -0.0034, 0.3315] };
export const KLEIN = [
  {
    n: 'monitor',
    mass: 0.27,
    dreh: [0, 0, 90],
    mittig: true,
    schirm: { ...MONITOR, bild: 'rcu' },
    dazu: [{ baue: baueTastatur, ort: [...TISCH.tastatur, 0] }, { baue: baueMaus, ort: [...TISCH.maus, 0] }]
  },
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
  { n: 'laptop', mass: 0.43, dreh: [0, 0, 90], schirm: { ...LAPTOP, an: 'glas', bild: 'vla' } },
  {
    n: 'panel',
    mass: 0.62,
    dreh: [-18, 0, 90],
    schirm: { mass: [0.217, 0.136], ort: [0, -0.0022, 0], bild: 'touch' }
  },
  { n: 'laptop', mass: 0.43, dreh: [0, 0, 90], schirm: { ...LAPTOP, an: 'glas', bild: 'remote' } }
];
/** Eingeschalteter Bildschirm eines kleinen Geräts: Er ist nur 100 bis 200 Bildpunkte breit, die echte Aufnahme würde darin zu Pixelbrei.
 *  m/fern zeigt deshalb denselben Aufbau mit wenigen, großen Flächen (User 2026-12-26: scharf, nicht verschwommen) */
async function kleinerSchirm(A, g, { mass, ort, bild, an }) {
  const m = new THREE.MeshBasicMaterial({ map: await textur(A, A.basis + 'fern/' + bild + '.webp') });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=texture2D(map,vMapUv,-.5).rgb;');
  };
  const f = new THREE.Mesh(new THREE.PlaneGeometry(...mass).rotateX(Math.PI / 2), m);
  f.position.set(...ort);
  f.userData.ohneBau = true;
  (an ? g.teile[an] : g).add(f);
  return f;
}
export async function ladeKlein(A) {
  await Promise.all(KLEIN.map(async (d, i) => {
    const bau = bauU(0, 0.18, farbe('akzent')), g = await ladeModell(A.basis + 'geraete/' + d.n + '_k', { bau });
    for (const { n, baue, ort, dreh = [0, 0, 0], mass = 1, spiegel } of d.dazu || []) {
      const h = baue ? baue(bau, true) : await ladeModell(A.basis + 'geraete/' + n + '_k', { bau });
      h.position.set(...ort);
      h.rotation.set(...dreh.map((x) => x * rad), 'ZYX');
      h.scale.set(spiegel ? -mass : mass, mass, mass);
      g.add(h);
    }
    g.scale.setScalar(d.mass);
    g.rotation.set(...d.dreh.map((x) => x * rad), 'ZYX');
    THREE.Object3D.prototype.add.call(A.B.plaetze[i], g);
    const o = A.klein[i];
    if (d.n === 'laptop') g.teile.deckel.rotation.x = g.teile.glas.rotation.x = -17 * rad; // aufgeklappt wie im Kapitel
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
