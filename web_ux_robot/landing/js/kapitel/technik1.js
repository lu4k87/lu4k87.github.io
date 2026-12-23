// Technik, Teil 1: Schichten-Turm über dem Arm und die fünf Oberflächen auf dem Drehtisch
import * as THREE from 'three';
import { ik } from '../arm.js';
import { KLEIN } from '../auftritt.js';
import { farbe, sektor, uni } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { Schirm, textur } from '../schirm.js';
import { bauU, rund, walze } from '../teile.js';
import { klemm, misch, nach, rad, sanft, stufe } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V, schein, sichtfeld } from './helfer.js';
import { geist, strecke, anStrecke } from './grund.js';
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

// ── Architektur: sieben Schichten ──
const RT = 0.40, Z0 = 0.63, DZ = 0.134, aussen = (g, w, r, z = 0) => {
  g.position.set(Math.cos(w) * r, Math.sin(w) * r, z);
  g.rotation.z = w + Math.PI / 2;
  return g;
};
const inhalt = {
  async 0(A) {
    const g = new THREE.Group(), N = ['pad', 'quest', 'leap', 'mikro', 'tobii', 'ml2'];
    await Promise.all(N.map(async (n, i) => {
      const d = KLEIN.find((x) => x.n === n), m = await ladeModell(A.basis + 'geraete/' + n + '_k', {}), s = 0.74;
      m.scale.setScalar(d.mass * s);
      m.position.z = d.z * s;
      m.rotation.set(d.dreh[0] * rad, 0, 0);
      const h = aussen(new THREE.Group(), i * Math.PI / 3, 0.27);
      h.add(m);
      g.add(h);
    }));
    return g;
  },
  async 1(A) {
    const g = new THREE.Group(),
      N = ['rcu', 'nexus', 'monitoring', 'touch', 'tablet'],
      T = await Promise.all(N.map((n) => textur(A, A.basis + 'ui/' + n + '.webp')));
    T.forEach((t, i) => {
      const b = 0.215,
        h = 0.128,
        o = aussen(new THREE.Group(), i * Math.PI * 0.4 + 0.3, 0.235, 0),
        p = new THREE.Group(),
        f = t.image.width / t.image.height,
        x = new THREE.PlaneGeometry(b - 0.008, h - 0.008);
      x.rotateX(Math.PI / 2);
      const U = x.attributes.uv, k = (b / h) / f;
      for (let j = 0; j < U.count; j++) U.setY(j, 1 - (1 - U.getY(j)) / Math.max(1, k));
      const m = new THREE.Mesh(
        x,
        new THREE.MeshStandardMaterial({
          color: 0,
          roughness: 0.2,
          emissive: 0xffffff,
          emissiveMap: t,
          emissiveIntensity: 1.0
        })
      );
      const ru = netz(rund(b, 0.007, h, 0.0032), 'alu_dunkel', null);
      ru.position.z = -h / 2;
      m.position.y = -0.0037;
      p.add(ru, m);
      p.position.z = h / 2 + 0.006;
      p.rotation.x = -9 * rad;
      o.add(p);
      const fu = netz(rund(0.07, 0.05, 0.005, 0.002), 'alu_dunkel', null);
      fu.position.set(0, 0.012, 0);
      o.add(fu);
      g.add(o);
    });
    return g;
  },
  async 2() {
    const g = new THREE.Group(), ak = farbe('akzent'), nab = netz(walze(0.052, 0.030, 0.003, 6), 'alu_dunkel', null);
    g.add(nab);
    const lr = new Faden(72, { farbe: ak, breite: 2.6 });
    lr.setze(kreis(0.040, 0.0312, 72));
    g.add(lr);
    g.faeden = [];
    for (let i = 0; i < 6; i++) {
      const w = i * Math.PI / 3 + 0.35, o = aussen(new THREE.Group(), w, 0.275);
      const b = netz(rund(0.088, 0.060, 0.078, 0.004), 'mattschwarz', null);
      o.add(b);
      for (let j = 0; j < 3; j++) {
        const f = new Faden(2, { farbe: ak, breite: 1.8, grundk: 0.7 });
        f.setze([
          new V(-0.032, -0.0305, 0.020 + j * 0.019),
          new V(0.032 - (i + j) % 3 * 0.012, -0.0305, 0.020 + j * 0.019)
        ]);
        o.add(f);
      }
      g.add(o);
      const a = new V(Math.cos(w) * 0.235, Math.sin(w) * 0.235, 0.05),
        z = new V(Math.cos(w) * 0.05, Math.sin(w) * 0.05, 0.026),
        P = Array.from({ length: 26 }, (_, j) => {
          const x = j / 25, p = new V().lerpVectors(a, z, x);
          p.z += Math.sin(x * Math.PI) * 0.034;
          return p;
        }), f = new Faden(26, { farbe: ak, breite: 2, schweif: 0.06, grundk: 0.25 });
      f.setze(P);
      g.add(f);
      g.faeden.push(f);
    }
    return g;
  },
  async 3(A) {
    const g = new THREE.Group(), W7 = Math.PI * 2 / 7, not = await ladeModell(A.basis + 'geraete/notaus_k', {});
    not.scale.setScalar(0.92);
    g.add(not);
    g.tore = [];
    for (let i = 0; i < 7; i++) {
      const s = netz(sektor(0.205, 0.325, i * W7 + 0.03, (i + 1) * W7 - 0.03, 0.022, 0.018), 'alu_dunkel', null);
      g.add(s);
      const f = new Faden(20, { farbe: farbe('akzent'), breite: 3.2 });
      f.setze(kreis(0.265, 0.0226, 20, i * W7 + 0.12, (i + 1) * W7 - 0.12));
      g.add(f);
      g.tore.push(f);
    }
    return g;
  },
  async 4(A) {
    const g = new THREE.Group(),
      blau = farbe('twin'),
      D = [
        [0.10, -0.11, 0.05, '#164fc4', 0.4],
        [-0.07, -0.17, 0.05, '#c01a16', 1.0],
        [0.19, 0.06, 0.06, '#0a6b34', 0.1]
      ];
    D.forEach(([x, y, h, c, w]) => {
      const r = h / 2,
        m = netz(
          c === '#0a6b34' ? walze(0.024, h, 0.002, 48) : rund(0.048, c === '#c01a16' ? 0.090 : 0.048, h, 0.003),
          'weiss',
          null
        );
      m.material.color.set(c);
      const o = new THREE.Group();
      o.position.set(x, y, 0);
      o.rotation.z = w;
      o.add(m);
      const a = 0.030, b = c === '#c01a16' ? 0.051 : 0.030, H = h + 0.008;
      for (const z of [0.001, H]) {
        const f = new Faden(5, { farbe: blau, breite: 2 });
        f.setze([[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]].map(([p, q]) => new V(p, q, z)));
        o.add(f);
      }
      for (const [p, q] of [[-a, -b], [a, -b], [a, b], [-a, b]]) {
        const f = new Faden(2, { farbe: blau, breite: 2 });
        f.setze([new V(p, q, 0.001), new V(p, q, H)]);
        o.add(f);
      }
      g.add(o);
      void r;
    });
    const z = await ladeModell(A.basis + 'geraete/zedm_k', {});
    z.scale.setScalar(1.15);
    z.position.set(-0.17, 0.16, 0.098);
    z.rotation.set(24 * rad, 0, 2.35 - Math.PI / 2 - 0.75 + Math.PI, 'ZYX');
    g.add(z);
    const st = netz(walze(0.004, 0.092, 0.001, 24), 'alu', null);
    st.position.set(-0.17, 0.165, 0);
    g.add(st);
    return g;
  },
  async 5(A) {
    const g = new THREE.Group(), blau = farbe('twin'), G = await geist(A, blau), m = new THREE.Group();
    m.scale.setScalar(0.30);
    m.add(G);
    g.add(m);
    const P = strecke(new V(0.27, -0.27, 0.10), new V(0.20, 0.33, 0.14), [{ x: 0.36, y: 0, r: 0.06, h: 0.24 }]),
      f = new Faden(P.length, { farbe: blau, breite: 3, schweif: 0.05, grundk: 0.4 });
    f.setze(P.map((p) => p.clone().multiplyScalar(0.30)));
    g.add(f);
    for (const p of [P[0], P[P.length - 1]]) {
      const r = new Faden(40, { farbe: blau, breite: 2.2 });
      r.setze(kreis(0.014, 0, 40, 0, Math.PI * 2, p.clone().multiplyScalar(0.30)));
      g.add(r);
    }
    g.spiel = (t) => {
      const x = 0.5 - 0.5 * Math.cos(t * 0.9), p = anStrecke(P, sanft(x), new V());
      g.q = ik(p, g.q || [0, 0.4, 0.9, 0, 0.9, 0], 0);
      G.stelle(g.q);
      f.U.uKopf.value = sanft(x) * f.laenge;
      G.stoff.uniforms.uK.value = 1;
    };
    return g;
  },
};
export const schichten = {
  ohneKlein: true,
  ring: -0.6,
  kamera: [
    { c: [2.0, -2.0, 1.62], t: [0, 0, 0.71], f: 34, b: 0, hub: 0.05 },
    { c: [1.62, -2.32, 1.42], t: [0, 0, 0.70], f: 34, b: 0 }
  ],
  async bau(A, k) {
    const S = A.B.S, T = new THREE.Group(), ak = farbe('akzent'), W = new Wahl(k, 7), F = A.F;
    S.add(T);
    const L = [];
    for (let n = 0; n < 6; n++) {
      const g = new THREE.Group(),
        bau = bauU(-0.02, 0.2, ak),
        glas = netz(
          walze(RT, 0.009, 0.0025, 128),
          'glas_getoent',
          null,
          { o: 0.30, cc: 0.15, ccr: 0.35, r: 0.32, sp: 0.35 }
        ),
        f0 = new THREE.Color(),
        f1 = new THREE.Color();
      glas.castShadow = false;
      glas.position.z = -0.009;
      glas.renderOrder = 1;
      const muster = schein(
        new THREE.CircleGeometry(RT - 0.004, 128),
        'float r=length(p.xy),w=fwidth(r),a0=atan(p.y,p.x); float e=0.; for(int i=1;i<4;i++) e+=smoothstep(w*1.4,0.,abs(r-float(i)*.115)); float s=smoothstep(fwidth(a0)*1.2,0.,abs(fract(a0*6./6.2831853)-.5)/6.*6.2831853)*step(.115,r); a=.035+.10*uAn+(.10+.22*uAn)*(e+s*.6)+smoothstep(.10,0.,' +
        RT.toFixed(
          2
        ) + '-r)*(.10+.30*uAn);',
        { farbe: f0, kopf: 'uniform float uAn;', u: { uAn: { value: 0 } }, ordnung: 2 }
      );
      muster.position.z = 0.0006;
      const rand = new Faden(160, { farbe: f1, breite: 2.2, schweif: 0.35 });
      rand.setze(kreis(RT, 0, 160));
      g.add(glas, muster, rand);
      T.add(g);
      void bau;
      L.push({ g, muster, rand, f0, f1, in: null, k: 0, z: 0 });
    }
    await Promise.all(L.map(async (l, n) => {
      l.in = await inhalt[n](A);
      l.g.add(l.in);
      l.in.traverse((o) => {
        if (o.isMesh && o.material.isMeshPhysicalMaterial) o.castShadow = false;
      });
    }));
    const saeulen = [0.35, 1.92, 3.49, 5.06].map((w) => {
      const f = new Faden(40, { farbe: ak, breite: 1.8, schweif: 0.13, grundk: 0.16 });
      S.add(f);
      f.w = w;
      return f;
    }), r = new V(), p = new V();
    const grau = farbe('text'), NR = ['L-07', 'L-06', 'L-05', 'L-04', 'L-03', 'L-02', 'L-01'], ort = (n) => {
      r.set(-Math.sin(A.regie.pose.w), Math.cos(A.regie.pose.w), 0);
      return n < 6
        ? p.copy(r).multiplyScalar(RT + 0.015).setZ(L[n].g.position.z)
        : p.copy(r).multiplyScalar(0.62).setZ(0.02);
    };
    const sch = NR.map((t, n) => {
      const s = A.schilder.neu({
        kap: k,
        text: [t, t],
        still: true,
        seite: 'r',
        ort: () => ort(n),
        da: () => stufe(k.e, 0.75, 1)
      });
      A.griffe.neu({
        kap: k,
        name: ['Schicht ' + t, 'Layer ' + t],
        art: 'leer',
        mass: 48,
        ort: () => ort(n).clone().addScaledVector(r, 0.05),
        an: () => k.e > 0.9,
        klick: () => W.nimm(n)
      });
      return s;
    });
    const B = new Ablauf(A, { orte: [[0.30, -0.14, 0.2], [0.24, 0.20, 0.9]], tempo: 0.2 });
    let zug = -1, anZeit = 0;
    return {
      fuehrt: true,
      gruppe: T,
      teile: { blau: [0.30, -0.14, 0.2], rot: [0.36, 0.05, 0.5], gruen: [0.17, 0.25, 0] },
      tu: { schicht: (b) => W.nimm(+b.dataset.n) },
      an: () => {
        B.an();
        anZeit = A.zeit;
      },
      bild({ u, e, dt, t, aktiv }) {
        T.visible = e > 0.01;
        for (const f of saeulen) f.visible = T.visible;
        if (!T.visible) return;
        const d = dt || 0.016;
        if (W.bild(stufe(u, 0.06, 1))) zug = 0;
        const auf = sanft(klemm((e - 0.25) / 0.75));
        T.rotation.z = t * 0.05;
        if (zug >= 0) {
          zug += d / 0.9;
          if (zug > 1) zug = -1;
        }
        for (let n = 0; n < 6; n++) {
          const l = L[n];
          l.k = nach(l.k, W.i === n ? 1 : 0, 5, d);
          let hoch = 0;
          for (let j = n + 1; j < 6; j++) hoch += L[j].k * 0.055;
          const z = Z0 + (5 - n) * DZ * auf + hoch * auf;
          l.g.position.z = z;
          l.g.visible = e > 0.12 + n * 0.02;
          const s = stufe(e, 0.2 + (5 - n) * 0.07, 0.62 + (5 - n) * 0.07);
          l.g.scale.setScalar(Math.max(0.001, s));
          l.muster.userData.U ||= l.muster.material.uniforms;
          l.muster.userData.U.uAn.value = l.k;
          l.f0.copy(grau).lerp(ak, l.k);
          l.f1.copy(l.f0);
          l.rand.U.uK.value = 0.42 + 0.9 * l.k;
          l.rand.U.uGrundk.value = 0.8;
          l.rand.U.uKopf.value = l.k > 0.05 ? (t * 0.9 % 1) * l.rand.laenge : -1;
          l.in.position.z = 0.004 + 0.012 * l.k;
          if (l.in.spiel) l.in.spiel(t);
          if (l.in.faeden) l.in.faeden.forEach((f, i) => {
            f.U.uKopf.value = ((t * 0.55 + i * 0.37) % 1.3) * f.laenge;
            f.U.uK.value = 0.6 + 0.6 * l.k;
          });
          if (l.in.tore) l.in.tore.forEach((f, i) => {
            const x = (t * 0.8 - i / 7 + 10) % 1;
            f.U.uK.value = 0.35 + (0.5 + 0.7 * l.k) * Math.exp(-x * 4);
          });
        }
        const oben = L[0].g.position.z, lauf = (t * 0.42) % 1.25;
        for (const f of saeulen) {
          const c = Math.cos(f.w + T.rotation.z) * RT * 0.985, s = Math.sin(f.w + T.rotation.z) * RT * 0.985;
          f.setze(Array.from({ length: 40 }, (_, i) => new V(c, s, misch(oben, 0.004, i / 39))));
          f.U.uK.value = auf;
          f.U.uKopf.value = lauf * f.laenge;
        }
        sch.forEach((s, n) => s.el.classList.toggle('stark', W.i === n));
        if (aktiv) B.schritt(d, null);
        if (aktiv && A.zeit - anZeit > 0.4) A.fluss.fest.fill(W.i === 6 ? 0.5 : 0);
        void uni;
      },
      aus() { A.fluss.fest.fill(0); }
    };
  },
};

// ── Fünf Oberflächen ──
const ZEIGER = (i) => 2 + i * 1.12;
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
  ring: () => ringSoll,
  kamera: [
    { c: [1.50, -1.30, 0.50], t: [0.73, -0.47, 0.155], f: 31, b: 0.006, hub: 0.05 },
    { c: [1.46, -1.33, 0.46], t: [0.73, -0.47, 0.155], f: 30, b: 0.006 }
  ],
  async bau(A, k) {
    const ak = farbe('akzent'),
      W = new Wahl(k, 5),
      B = new Ablauf(A, { orte: [[0.27, 0.12, 0.2], [0.19, 0.27, 0.9]], tempo: 0.18 }),
      D = [];
    const stand = (i) => {
      const g = new THREE.Group(), w = ZEIGER(i) * Math.PI / 6;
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
        s = await Schirm.lade(A, { mass: [0.3044, 0.2012], px: [1456, 960], bilder: { a: 'nexus' } });
      s.m.position.set(0, -0.0030, 0.102);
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
        mon(2, { px: [1600, 900], bilder: { a: 'monitoring' } }),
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
