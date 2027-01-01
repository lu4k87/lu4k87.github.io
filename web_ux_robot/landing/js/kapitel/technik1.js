// Technik, Teil 1: Wahl aus einer Liste und die fünf Oberflächen auf dem Tisch
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { ladeModell, LAPTOP } from '../modell.js';
import { Schirm } from '../schirm.js';
import { bauU, rund, walze } from '../teile.js';
import { klemm, nach, rad, stufe } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V } from './helfer.js';
import { netz } from './sicher.js';
import { Faden, kreis } from '../faden.js';
import { platte } from './platte3d.js';
const S2 = Math.SQRT1_2;
/** Ort vor dem Roboter: d = zur Kamera hin, q = quer (rechts positiv), in m */
const vorn = (d, q, z = 0) => new V(S2 * (d + q), S2 * (q - d), z);
/** Plätze [d, q, z, Drehung°]: Nexus vorn in der Mitte, die vier Oberflächen im Halbkreis dahinter; der Laptop bedient Nexus aus der Ferne */
const PLATZ = [[0.78, 0.17, 0.03, 0], [0.70, -0.60, 0, -20], [0.46, -0.31, 0, -8], [0.46, 0.65, 0, 8], [0.70, 0.92, 0, 20]], FERN = [0.96, -0.24, 0, -14];

/** Wahl per Scrollen (n Abschnitte über u), Taste oder Klick im Bild; die Taste gilt, bis weitergescrollt wird, mindestens aber halt Sekunden (das Kapitel läuft sonst von selbst darüber hinweg) */
export class Wahl {
  constructor(k, n, halt = 0) {
    this.k = k;
    this.n = n;
    this.halt = halt;
    this.rest = 0;
    this.hand = null;
    this.u = 0;
    this.i = -1;
  }
  nimm(i) {
    this.hand = i;
    this.u = this.k.u;
    this.rest = this.halt;
  }
  bild(u, dt = 0) {
    if (this.rest > 0) {
      this.rest -= dt;
      this.u = u;
    }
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
const NAMEN = [
  'UX | Nexus Launcher',
  'UX | Control Interface',
  'UX | Monitoring',
  'UX | Compact Interface',
  'UX | Cocktail Tablet'
];
export const apps = {
  ohneKlein: true,
  quer: 1.5,
  schmal: 1.32,
  kamera: [0, 0.06].map((x) => ({ c: vorn(2.05, 0.17 + x, 0.84).toArray(), t: vorn(0.62, 0.17, 0.10).toArray(), f: 45, b: 0.003, hub: 0.03 })),
  async bau(A, k) {
    const ak = farbe('akzent'),
      W = new Wahl(k, 5),
      B = new Ablauf(A, { orte: [[0.27, 0.12, 0.2], [0.19, 0.27, 0.9]], tempo: 0.18 }),
      D = [];
    const stand = (i) => {
      const g = new THREE.Group(), [d, q, z, w] = PLATZ[i] || FERN;
      g.position.copy(vorn(d, q, z + 0.002));
      g.rotation.z = (45 + w) * rad;
      A.B.S.add(g);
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
      const x = await nimm(i, 'monitor', i ? 0.58 : 0.66), s = await Schirm.lade(A, { mass: [0.597, 0.336], ...sch });
      s.m.position.set(0, -0.0034, 0.3315);
      x.m.add(s.m);
      x.s = s;
      return x;
    };
    const lap = async (i) => {
      const x = await nimm(i, 'laptop', 0.86),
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
        mon(0, { mass: [0.510, 0.336], px: [1820, 1200], bilder: { a: 'nexus' } }),
        mon(1, { px: [1920, 1080], bilder: { a: 'rcu' }, blick: [91, 99, 1484, 896], kamera: 'ui' }),
        mon(2, { px: [1600, 900], bilder: { a: 'monitoring_de' } }),
        pan(3),
        tab(4),
        lap(5)
      ])
    );
    const box = new THREE.Box3(), z2 = new V();
    /* Nexus startet ROS 2, ROS 2 trägt die Oberflächen: Sockel mit Namen, Leitungen zu jedem Gerät */
    const N = new THREE.Group(), leit = [], [nd, nq] = PLATZ[0];
    const leitung = (a, b, i) => {
      const f = new Faden(2, { farbe: ak, breite: 4, schweif: 0.10, grundk: 0.35 }).setze([a, b]);
      N.add(f);
      leit.push({ f, i });
    };
    await document.fonts.load('500 40px "Geist"').catch(() => {});
    A.B.S.add(N);
    const sockel = netz(walze(0.235, 0.028, 0.004, 96), 'alu_dunkel', null), kante = new Faden(120, { farbe: ak, breite: 3.4 }).setze(kreis(0.228, 0.029, 120)),
      ros = platte(0.32, 0.076, { z: 'ros', name: 'ROS 2 Jazzy', dazu: 'Robot Operating System', quer: true, grund: '#0a6b5c', farbe: '#fff', tief: 0.018, px: 1024 });
    sockel.position.copy(vorn(nd, nq, 0.002));
    kante.position.copy(sockel.position);
    ros.position.copy(vorn(nd + 0.245, nq, 0.004));
    ros.rotation.set(-12 * rad, 0, Math.PI / 4, 'ZYX');
    N.add(sockel, kante, ros);
    for (let i = 1; i < 6; i++) {
      const [d, q] = PLATZ[i] || FERN, z = vorn(d + (i < 5 ? 0.07 : 0), q - Math.sign(q - nq) * (i < 5 ? 0.05 : 0.17), 0.006), m = vorn(nd, nq, 0.006);
      leitung(m.clone().add(z.clone().sub(m).setLength(0.245)), z, i);
    }
    const fern = vorn(FERN[0] + 0.16, FERN[1], 0.02);
    A.schilder.neu({ kap: k, text: ['Laptop: Nexus aus der Ferne', 'Laptop: Nexus remotely'], still: true, seite: 'u', ort: () => fern, da: () => stufe(k.e, 0.7, 1) });
    for (const x of D) {
      x.g.updateWorldMatrix(true, true);
      box.makeEmpty();
      x.g.traverse((o) => {
        if (o.isMesh && !o.userData.ohneBau) box.expandByObject(o);
      });
      x.b.uVon.value = box.min.z - 0.01;
      x.b.uBis.value = box.max.z + 0.01;
      x.h = box.max.z;
      const wahl = x.i % 5; // der Laptop zeigt ebenfalls Nexus
      A.griffe.neu({
        kap: k,
        name: [NAMEN[wahl] + ' auswählen', 'Select ' + NAMEN[wahl]],
        art: 'leer',
        mass: 150,
        ort: () => x.g.getWorldPosition(z2).setZ(x.h * 0.55),
        an: () => x.k > 0.9 && W.i !== wahl,
        klick: () => W.nimm(wahl)
      });
    }
    let uhr = 0;
    return {
      fuehrt: true,
      teile: { blau: [0.27, 0.12, 0.2], rot: [0.33, 0.02, 0.5], gruen: [0.12, 0.30, 0] },
      tu: { app: (b) => W.nimm(+b.dataset.n) },
      an: () => B.an(),
      bild({ u, e, dt, aktiv }) {
        const d = dt || 0.016;
        W.bild(u);
        /* Nexus gewählt: ein Umlauf zeigt den Start, die Oberflächen gehen der Reihe nach an */
        N.visible = e > 0.3;
        uhr = (uhr + d) % 9;
        for (const { f, i } of leit) {
          const an = i === W.i || i === 5 ? 1 : W.i === 0 ? stufe(uhr, 0.6 + i * 0.7, 1.4 + i * 0.7) : 0.5;
          f.U.uK.value = stufe(e, 0.5, 1) * (0.35 + 0.65 * an);
          f.U.uKopf.value = ((uhr * 0.55 + i * 0.13) % 1.3) * f.laenge;
        }
        for (const x of D) {
          const z = stufe(e, 0.10 + x.i * 0.05, 0.66 + x.i * 0.05), wahl = x.i % 5;
          x.k = z;
          x.b.uBau.value = z;
          x.g.visible = z > 0.004;
          x.an = nach(x.an ?? 0, W.i === wahl ? 1 : W.i === 0 ? 0.12 + 0.88 * stufe(uhr, 1.2 + x.i * 0.7, 1.7 + x.i * 0.7) : 0.62, 5, d);
          x.s.bild(d, stufe(z, 0.7, 1));
          x.s.U.uKraft.value = 0.25 + 0.77 * x.an;
        }
        if (aktiv) B.schritt(d, null);
      }
    };
  },
};
