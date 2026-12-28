// Technik, Teil 1: Wahl aus einer Liste und die fünf Oberflächen auf dem Drehtisch
import * as THREE from 'three';
import { farbe, MASS } from '../buehne.js';
import { ladeModell, LAPTOP } from '../modell.js';
import { Schirm } from '../schirm.js';
import { bauU, rund } from '../teile.js';
import { klemm, nach, rad, stufe } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V } from './helfer.js';
import { netz } from './sicher.js';

/** Wahl per Scrollen (n Abschnitte über u), Taste oder Klick im Bild; die Taste gilt, bis weitergescrollt wird */
export class Wahl {
  constructor(k, n) {
    this.k = k;
    this.n = n;
    this.hand = null;
    this.u = 0;
    this.i = -1;
  }
  nimm(i) {
    this.hand = i;
    this.u = this.k.u;
  }
  bild(u) {
    if (this.hand != null && Math.abs(u - this.u) > 0.10) this.hand = null;
    const i = this.hand ?? Math.min(this.n - 1, Math.floor(klemm(u) * this.n));
    if (i !== this.i) {
      this.i = i;
      for (const b of this.k.el.querySelectorAll('[data-n]'))
        b.setAttribute('aria-pressed', String(+b.dataset.n === i));
      return true;
    }
    return false;
  }
}

// ── Fünf Oberflächen ──
const ZEIGER = (i) => 2 + i * 1.03;
let ringSoll = ZEIGER(0);
const NAMEN = [
  'UX | Control Interface',
  'UX | Nexus Launcher',
  'UX | Monitoring',
  'UX | Compact Interface',
  'UX | Cocktail Tablet'
];
export const apps = {
  ohneKlein: true,
  quer: 1.4,
  ring: () => ringSoll,
  kamera: [
    { c: [1.40, -1.16, 0.40], t: [0.68, -0.43, 0.215], f: 35, b: 0.006, hub: 0.05 },
    { c: [1.35, -1.21, 0.38], t: [0.68, -0.43, 0.215], f: 34, b: 0.006 }
  ],
  async bau(A, k) {
    const ak = farbe('akzent'),
      W = new Wahl(k, 5),
      B = new Ablauf(A, { orte: [[0.27, 0.12, 0.2], [0.19, 0.27, 0.9]], tempo: 0.18 }),
      D = [];
    const stand = (i) => {
      const g = new THREE.Group(), w = ZEIGER(i) * Math.PI * 2 / MASS.plaetze;
      g.position.set(Math.cos(w) * 0.80, Math.sin(w) * 0.80, 0.004);
      g.rotation.z = w + Math.PI / 2 - 0.16;
      A.B.ring.add(g);
      return g;
    };
    const nimm = async (i, name, mass, o = {}) => {
      const g = stand(i), b = bauU(0, 0.4, ak), m = await ladeModell(A.basis + 'geraete/' + name, { bau: b });
      m.scale.setScalar(mass);
      (o.in || g).add(m);
      if (o.in) g.add(o.in);
      return { g, b, m, i, k: 0 };
    };
    const mon = async (i, sch) => {
      const x = await nimm(i, 'monitor', 0.58), s = await Schirm.lade(A, { mass: [0.597, 0.336], ...sch });
      s.m.position.set(0, -0.0034, 0.3315);
      x.m.add(s.m);
      x.s = s;
      return x;
    };
    const lap = async (i) => {
      const x = await nimm(i, 'laptop', 1.02),
        s = await Schirm.lade(A, { mass: LAPTOP.mass, px: [1456, 960], bilder: { a: 'nexus' } });
      s.m.position.set(...LAPTOP.ort);
      x.m.teile.glas.add(s.m);
      x.m.teile.deckel.rotation.x = x.m.teile.glas.rotation.x = -17 * rad;
      x.m.position.y = -0.02;
      x.s = s;
      return x;
    };
    const pan = async (i) => {
      const O = new THREE.Group(), x = await nimm(i, 'panel', 1.32, { in: O });
      O.position.z = 0.142;
      O.rotation.x = -18 * rad;
      const s = await Schirm.lade(A, { mass: [0.217, 0.136], px: [1280, 800], bilder: { a: 'touch' } });
      s.m.position.set(0, -0.0022, 0);
      s.m.scale.setScalar(1.32);
      O.add(s.m);
      x.s = s;
      return x;
    };
    const tab = async (i) => {
      const g = stand(i),
        b = bauU(0, 0.4, ak),
        O = new THREE.Group(),
        h = 0.205,
        w = 0.273,
        ko = netz(rund(w, 0.0072, h, 0.0034), 'alu_dunkel', b),
        st = netz(rund(0.11, 0.09, 0.006, 0.003), 'alu', b),
        hl = netz(rund(0.05, 0.006, 0.12, 0.0028), 'alu', b);
      ko.position.z = -h / 2;
      O.add(ko);
      O.position.z = h / 2 + 0.028;
      O.rotation.x = -15 * rad;
      hl.position.set(0, 0.034, 0.004);
      hl.rotation.x = 10 * rad;
      st.position.y = 0.02;
      g.add(O, st, hl);
      const s = await Schirm.lade(A, { mass: [w - 0.012, h - 0.012], px: [1366, 1024], bilder: { a: 'tablet' } });
      s.m.position.y = -0.0038;
      O.add(s.m);
      return { g, b, m: O, s, i, k: 0 };
    };
    D.push(
      ...await Promise.all([
        mon(0, { px: [1920, 1080], bilder: { a: 'rcu' }, blick: [91, 99, 1484, 896], kamera: 'ui' }),
        lap(1),
        mon(2, { px: [1600, 900], bilder: { a: 'monitoring_de' } }),
        pan(3),
        tab(4)
      ])
    );
    const box = new THREE.Box3(), z2 = new V();
    for (const x of D) {
      x.g.updateWorldMatrix(true, true);
      box.makeEmpty();
      x.g.traverse((o) => {
        if (o.isMesh && !o.userData.ohneBau) box.expandByObject(o);
      });
      x.b.uVon.value = box.min.z - 0.01;
      x.b.uBis.value = box.max.z + 0.01;
      x.h = box.max.z;
      A.griffe.neu({
        kap: k,
        name: [NAMEN[x.i] + ' nach vorn holen', 'Bring ' + NAMEN[x.i] + ' to the front'],
        art: 'leer',
        mass: 150,
        ort: () => x.g.getWorldPosition(z2).setZ(x.h * 0.55),
        an: () => x.k > 0.9 && W.i !== x.i,
        klick: () => W.nimm(x.i)
      });
    }
    return {
      fuehrt: true,
      teile: { blau: [0.27, 0.12, 0.2], rot: [0.33, 0.02, 0.5], gruen: [0.12, 0.30, 0] },
      tu: { app: (b) => W.nimm(+b.dataset.n) },
      an: () => B.an(),
      bild({ u, e, dt, aktiv }) {
        const d = dt || 0.016;
        W.bild(u);
        ringSoll = nach(ringSoll, ZEIGER(Math.max(0, W.i)), 4.2, d);
        for (const x of D) {
          x.da = nach(x.da ?? 1, x.i < W.i ? 0 : 1, 4.5, d);
          const z = stufe(e, 0.10 + x.i * 0.05, 0.66 + x.i * 0.05) * (x.da > 0.985 ? 1 : x.da);
          x.k = z;
          x.b.uBau.value = z;
          x.g.visible = z > 0.004;
          x.an = nach(x.an ?? 0, W.i === x.i ? 1 : 0.42, 5, d);
          x.s.bild(d, stufe(z, 0.7, 1));
          x.s.U.uKraft.value = 0.25 + 0.77 * x.an;
        }
        if (aktiv) B.schritt(d, null);
      }
    };
  },
};
