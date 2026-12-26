// Technik, Teil 2: Messkurven des Arms, Geräteschau, Schlussbild
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { Schirm } from '../schirm.js';
import { bauU, walze } from '../teile.js';
import { RUHIG, klemm, istEn, misch, nach, rad, stufe } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V, schein } from './helfer.js';
import { messwerte } from './messwerte.js';
import { netz } from './sicher.js';
import { Wahl } from './technik1.js';
import { tafel } from '../tafel.js';
import { zeile } from '../schrift.js';
const ak = () => farbe('akzent');

// ── Messen: sechs Gelenke als laufende Kurven ──
const NX = 0.49, NY = 0.17, NP = 240, DAUER = 12, XA = 0.15, XL = 0.86, YV = -0.15, YD = -0.094, HOCH = 0.115,
  /* Greifen links hinten, Ablegen rechts vorn: Der Arm fährt quer durchs Bild, Bögen und Winkelskalen sind von vorn zu sehen */
  STRECKE = [[-0.10, 0.315, 0.9], [0.355, 0.10, 0.2]];
export const messen = {
  ohneKlein: true,
  ring: -0.6,
  kamera: [
    { c: [1.42, -1.72, 0.92], t: [0.40, -0.19, 0.13], f: 34, b: 0.003, hub: 0.05 },
    { c: [1.60, -1.42, 0.80], t: [0.42, -0.18, 0.12], f: 32.5, b: 0.003 }
  ],
  async bau(A, k) {
    const g = new THREE.Group(),
      F = A.F,
      B = new Ablauf(A, { orte: STRECKE, tempo: 0.34, pause: 0.35 });
    A.B.S.add(g);
    const D = new Float32Array(NP * 6), tx = new THREE.DataTexture(D, NP, 6, THREE.RedFormat, THREE.FloatType);
    tx.minFilter = tx.magFilter = THREE.NearestFilter;
    tx.needsUpdate = true;
    const U = {
      tD: { value: tx },
      uKopf: { value: 0 },
      uRest: { value: 0 },
      uAuf: { value: 0 },
      uRot: { value: 0 },
      uR: { value: farbe('rot') }
    },
      geo = new THREE.BufferGeometry(),
      P = [],
      I = [];
    for (let i = 0; i < NP - 2; i++) P.push(i, 0, 0, i, 1, 0);
    for (let i = 0; i < NP - 3; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    geo.setIndex(I);
    const band = (j) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { ...U, uJ: { value: j }, uF: { value: new THREE.Color() }, uK: { value: 0.5 }, uHell: uni.uHell },
        vertexShader: `uniform sampler2D tD; uniform float uKopf,uRest,uAuf,uJ; varying float vS,vA,vH; float hol(float a){ float n=mod(uKopf-a+${NP * 4}.,${NP}.); return texture2D(tD,vec2((n+.5)/${NP}.,(uJ+.5)/6.)).r; }
        void main(){ float a=position.x; float h=mix(hol(a),hol(a+1.),1.-uRest); if(a<.5) h=hol(0.); float z=(.018+${HOCH}*h)*uAuf; vS=position.y; vA=a/${NP - 3}.; vH=z; gl_Position=projectionMatrix*modelViewMatrix*vec4(${XA}+vA*${XL},${YV}+uJ*${YD},.002+position.y*z,1.); }`,
        fragmentShader: `uniform vec3 uF,uR; uniform float uK,uHell,uRot; varying float vS,vA,vH; void main(){ float d=(1.-vS)/fwidth(vS); float l=1.-smoothstep(1.3+uK*1.1,2.3+uK*1.3,d); float weg=1.-smoothstep(.62,1.,vA); float a=(l*.95+(.10+.26*uK)*pow(max(vS,0.),1.5)+.07*(1.-vS))*weg; vec3 c=mix(uF,uR,uRot*smoothstep(.02,0.,vA)); gl_FragColor=vec4(c*mix(.75+.9*l*uK,1.,uHell),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
      }));
      m.frustumCulled = false;
      m.renderOrder = 7 + j;
      g.add(m);
      return m;
    }, M = Array.from({ length: 6 }, (_, j) => band(j));
    const grau = farbe('text'), aka = ak(), boden = Array.from({ length: 6 }, (_, j) => {
      const f = new Faden(2, { farbe: grau, breite: 1 });
      f.setze([new V(XA, YV + j * YD, 0.002), new V(XA + XL, YV + j * YD, 0.002)]);
      f.U.uK.value = 0.2;
      g.add(f);
      return f;
    }), zeit = [0, 1, 2, 3].map((i) => {
      const x = XA + XL * i * 3 / DAUER, f = new Faden(2, { farbe: grau, breite: 1, strich: 0.012 });
      f.setze([new V(x, YV + 0.11, 0.0016), new V(x, YV + 5 * YD - 0.05, 0.0016)]);
      f.U.uK.value = 0.35;
      g.add(f);
      return x;
    });
    const rot = farbe('rot'), wand = new Faden(5, { farbe: rot, breite: 2.6 }), wy = [YV + 0.11, YV + 5 * YD - 0.03];
    wand.setze([
      new V(XA, wy[0], 0.002),
      new V(XA, wy[0], 0.13),
      new V(XA, wy[1], 0.13),
      new V(XA, wy[1], 0.002),
      new V(XA, wy[0], 0.002)
    ]);
    g.add(wand);
    // Not-Aus: hält Arm und Aufzeichnung an
    const nb = bauU(-0.005, 0.13, aka), N = await ladeModell(A.basis + 'geraete/notaus', { bau: nb });
    N.scale.setScalar(1.05);
    N.position.set(NX, NY, 0);
    N.rotation.z = -40 * rad;
    A.S.add(N);
    const pilz = N.teile.pilz, pz = pilz.position.z, pf = N.teile.pfeile;
    let dr = 0, halt = false, wahl = -1;
    const v = new V(), v2 = new V();
    const um = () => {
      halt = !halt;
      A.stopp(halt);
      if (!halt) B.an();
    };
    A.griffe.neu({
      kap: k,
      name: ['E-STOP drücken oder lösen', 'Press or release the E-STOP'],
      art: 'leer',
      mass: 92,
      ort: () => v.set(NX, NY, 0.075),
      klick: um,
      an: () => nb.uBau.value > 0.9
    });
    A.griffe.neu({
      kap: k,
      name: ['Arm bewegen', 'Move the arm'],
      mass: 58,
      ort: () => v2.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.02),
      an: () => !halt && !F.teil,
      beginn: () => {
        F.abbruch();
        zieht = A.arm.spitze.z;
      },
      zieh: (dx, dy, e) => {
        A.beruehrt();
        const p = A.griffe.aufEbene(e, zieht, v);
        if (p) F.folge(p, 0);
      },
      taste: (x, y) => {
        tast = [x, y];
      }
    });
    let zieht = 0.2, tast = [0, 0];
    A.schilder.neu({
      kap: k,
      text: ['E-STOP:<br> letzte Sekunden gesichert', 'E-STOP:<br> last seconds saved'],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => v.set(XA, wy[1], 0.135),
      da: () => (halt ? 1 : 0)
    }).el.dataset.zone = '0';
    let eng = 0;
    const GR = [[-360, 360], [-150, 150], [-3.5, 300], [-360, 360], [-124, 124], [-360, 360]],
      q0 = new Float32Array(6).fill(0.5),
      yKopf = (j) => A.griffe.px(v.set(XA - 0.008, YV + j * YD, 0.012)).y,
      zahl = Array.from({ length: 6 }, (_, j) => {
        const s = A.schilder.neu({
          kap: k,
          text: [''],
          still: true,
          seite: 'l',
          fach: () => (j - 2.5) * eng,
          art: j % 5 ? 'weit' : '',
          ort: () => v.set(XA - 0.008, YV + j * YD, 0.012),
          da: () => stufe(k.e, 0.8, 1)
        }),
          e = s.el.lastElementChild;
        e.removeAttribute('data-en');
        return { e, alt: '', s };
      });
    zeit.forEach((x, i) => {
      if (i)
        A.schilder.neu({
          kap: k,
          text: [`−${i * 3} s`, `−${i * 3} s`],
          still: true,
          seite: 'u',
          ort: () => v.set(x, YV + 5 * YD - 0.055, 0.002),
          da: () => stufe(k.e, 0.85, 1)
        });
    });
    void GR;
    const X = messwerte(A, k, { g, geo, NP, DAUER, XA, XL, reif: () => stufe(k.e, 0.8, 1), fach: (j) => (j - 2.5) * eng });
    let rest = 0, kopf = 0, spann = Array.from({ length: 6 }, () => [1e9, -1e9]);
    const nimm = () => {
      for (let j = 0; j < 6; j++) {
        const w = F.q[j], s = spann[j];
        s[0] = Math.min(s[0], w - 0.12);
        s[1] = Math.max(s[1], w + 0.12);
        const n = klemm((w - s[0]) / (s[1] - s[0]));
        q0[j] += (n - q0[j]) * 0.45;
        D[j * NP + kopf] = q0[j];
      }
      X.nimm(kopf, k.e > 0.5);
    };
    for (let j = 0; j < 6; j++) spann[j] = [F.q[j] - 0.25, F.q[j] + 0.25];
    for (let i = 0; i < NP; i++) {
      kopf = i;
      nimm();
    }
    // läuft immer mit: beim Ankommen sind die letzten Sekunden schon aufgezeichnet
    (A.immer ||= []).push((dt) => {
      if (halt || !dt || dt > 1) return;
      rest += dt * NP / DAUER;
      while (rest >= 1) {
        rest -= 1;
        kopf = (kopf + 1) % NP;
        nimm();
        neu = true;
      }
    });
    let neu = true;
    return {
      fuehrt: true,
      gruppe: g,
      teile: { blau: STRECKE[0], rot: [0.17, 0.08, 0.5], gruen: [0.31, 0.31, 0] },
      an: () => {
        B.an();
        halt = false;
      },
      aus: () => {
        halt = false;
      },
      bild({ e, dt, aktiv }) {
        eng = A.regie.quer
          ? Math.max(0, (zahl[0].s.h || 26) + 5 - (yKopf(5) - yKopf(0)) / 5)
          : 0; /* Köpfe der Kurven liegen enger als ihre Schilder: auffächern */
        const d = dt || 0.016;
        g.visible = e > 0.01;
        nb.uBau.value = stufe(e, 0.1, 0.7);
        N.visible = e > 0.05;
        if (!g.visible) return;
        U.uAuf.value = stufe(e, 0.35, 1);
        if (aktiv && !halt) {
          if (tast[0] || tast[1]) {
            A.beruehrt();
            F.folge(v.copy(F.ziel).add(v2.set(tast[0], tast[1], 0).multiplyScalar(d * 0.14)), 0);
          }
          B.schritt(d, null);
        }
        U.uKopf.value = kopf;
        U.uRest.value = rest;
        if (neu) {
          neu = false;
          tx.needsUpdate = true;
        }
        dr = nach(dr, halt ? 1 : 0, 16, d);
        pilz.position.z = pz - dr * 0.0045;
        if (pf) pf.position.z = pf.userData.ort.z - dr * 0.0045;
        U.uRot.value = dr;
        wand.visible = dr > 0.02;
        wand.U.uK.value = dr;
        let bew = -1, m = 0.06;
        for (let j = 0; j < 6; j++) {
          const x = Math.abs(F.q[j] - (M[j].alt ?? F.q[j])) / d;
          M[j].alt = F.q[j];
          M[j].v = nach(M[j].v || 0, x, 3, d);
          if (M[j].v > m) {
            m = M[j].v;
            bew = j;
          }
        }
        if (bew >= 0) wahl = bew;
        M.forEach((x, j) => {
          const u = x.material.uniforms;
          x.k = nach(x.k ?? 0, j === wahl && !halt ? 1 : 0, 4, d);
          u.uK.value = 0.25 + 0.75 * x.k;
          u.uF.value.copy(grau).lerp(aka, 0.25 + 0.75 * x.k);
          const w = (F.q[j] / rad).toFixed(0).replace('-', '−'), t = `J${j + 1} ${w}°`;
          if (t !== zahl[j].alt) {
            zahl[j].alt = t;
            zahl[j].e.textContent = t;
          }
        });
        for (const f of boden) f.U.uBis.value = XL * stufe(e, 0.2, 0.8);
        X.bild(d, e, rest, dr);
        void istEn;
      }
    };
  },
};

// ── Hardware: zwölf Geräte ──
const RX = [Math.cos(43 * rad), Math.sin(43 * rad)],
  CX = [Math.cos(-47 * rad), Math.sin(-47 * rad)],
  lage = (x, y) => [RX[0] * x + CX[0] * y, RX[1] * x + CX[1] * y];
/** n Datei · X quer, Y nach vorn · r, h Sockel · m Maßstab · z Höhe des Ursprungs · d Neigung/Drehung in Grad */
const GERAETE = {
  2: { n: 'zedm', x: -0.36, y: 0.52, r: 0.092, h: 0.05, m: 1.15, d: [0, 0, 14] },
  3: {
    n: 'picam',
    x: -0.14,
    y: 0.64,
    r: 0.076,
    h: 0.035,
    m: 2.1,
    d: [-20, 0, 6],
    zwei: 0.036,
    ohne: /kabel|flach|band/
  },
  4: { n: 'pi', x: 0.08, y: 0.60, r: 0.086, h: 0.035, m: 1.25, d: [28, 0, -14] },
  7: { n: 'leap', x: 0.31, y: 0.60, r: 0.074, h: 0.035, m: 1.35, d: [22, 0, -10] },
  6: { n: 'tobii', x: 0.52, y: 0.46, r: 0.105, h: 0.05, m: 1.0, d: [0, 0, -18] },
  8: { n: 'pad', x: 0.68, y: 0.22, r: 0.105, h: 0.09, m: 1.0, d: [38, 0, -24] },
  10: { n: 'mikro', x: -0.56, y: 0.26, r: 0.075, h: 0.07, m: 0.8, d: [0, 0, 24] },
  5: { n: 'quest', x: -0.62, y: -0.10, r: 0.13, h: 0.15, m: 1.05, d: [0, 0, 26] },
  9: { n: 'panel', bild: 'touch', x: 0.60, y: -0.20, r: 0.15, h: 0.13, m: 1.05, d: [-18, 0, -20] },
  11: { n: 'pc', x: -0.30, y: -0.50, r: 0.24, h: 0.05, m: 0.95, d: [0, 0, 22] },
};
const ROLLE = [
  ['xArm Lite 6 · sechs Gelenke', 'xArm Lite 6 · six joints'],
  ['Vakuumgreifer · hält und löst Teile', 'Vacuum gripper · holds and releases parts'],
  ['ZED Mini · Farbbild und Tiefe', 'ZED Mini · colour image and depth'],
  ['2 × Pi Camera V2 · Zusatzbilder', '2 × Pi Camera V2 · extra views'],
  ['Raspberry Pi · Host der Pi-Kameras', 'Raspberry Pi · host of the Pi cameras'],
  ['Meta Quest 3 · VR und AR', 'Meta Quest 3 · VR and AR'],
  ['Tobii Pro Glasses 3 · Blickrichtung', 'Tobii Pro Glasses 3 · gaze direction'],
  ['Leap Motion 2 · Handgesten', 'Leap Motion 2 · hand gestures'],
  ['Xbox Wireless Controller · Sticks und Tasten', 'Xbox Wireless Controller · sticks and buttons'],
  ['Touch-Display · UX\u00a0|\u2060\u00a0Compact Interface', 'Touch display · UX\u00a0|\u2060\u00a0Compact Interface'],
  ['Mikrofon · Sprachbefehle', 'Microphone · voice commands'],
  ['Dell Precision 3660 · ROS 2, KI, Oberflächen', 'Dell Precision 3660 · ROS 2, AI, interfaces']
];
export const hardware = {
  ohneKlein: true,
  ring: -0.6,
  kamera: [
    { c: [1.42, -1.55, 0.98], t: [0.04, 0.0, 0.14], f: 40, b: 0.003, hub: 0.05 },
    { c: [1.62, -1.28, 0.86], t: [0.06, 0.0, 0.14], f: 39, b: 0.003 }
  ],
  async bau(A, k) {
    const T = tafel(k.el), S = A.S, W = new Wahl(k, 12), v = new V(), box = new THREE.Box3(), bx = new THREE.Box3(), huelle = (n) => {
      box.makeEmpty();
      n.traverse((q) => {
        if (q.isMesh && q.visible && !q.userData.ohneBau) box.union(bx.setFromObject(q, true));
      });
      return box;
    }, L = [], a = ak(), grau = farbe('text'), R = Object.entries(GERAETE);
    // Liste links und Geräte im Bild sind dieselbe Wahl
    const waehle = (i) => {
      const n = T.marken.findIndex((b) => +b.dataset.n === i);
      if (n !== T.i) T.nimm(n);
    }, zeige = () => T.marken.forEach((b, j) => {
      b.setAttribute('aria-pressed', String(j === T.i));
      b.classList.toggle('lauf', T.i < 0 && +b.dataset.n === W.i);
    });
    T.bei = (i, b) => {
      if (b) W.nimm(+b.dataset.n);
      else W.hand = null;
      zeige();
      A.schmutz = true;
    };
    await Promise.all(R.map(async ([i, o], j) => {
      const g = new THREE.Group(), b = bauU(0, 0.4, a), [x, y] = lage(o.x, o.y);
      g.position.set(x, y, 0);
      S.add(g);
      const s = netz(walze(o.r, o.h, 0.003, 96), 'grau', b), t = new THREE.Group(), n = new THREE.Group();
      g.add(s, t);
      t.add(n);
      t.position.z = o.h;
      const m = await ladeModell(A.basis + 'geraete/' + o.n, { bau: b });
      m.scale.setScalar(o.m);
      n.add(m);
      if (o.ohne) for (const q in m.teile) if (o.ohne.test(q)) m.teile[q].visible = false;
      if (o.zwei) {
        const m2 = m.clone();
        m.position.x = -o.zwei;
        m2.position.x = o.zwei;
        n.add(m2);
      }
      if (o.bild) {
        const sch = await Schirm.lade(A, { mass: [0.217, 0.136], px: [1280, 800], bilder: { a: o.bild } });
        sch.m.position.set(0, -0.0022, 0);
        m.add(sch.m);
        L.sch = sch;
      }
      n.rotation.set(o.d[0] * rad, 0, 0);
      t.rotation.z = (43 + o.d[2]) * rad;
      g.updateWorldMatrix(true, true);
      huelle(n);
      n.position.z -= box.min.z - o.h - 0.001;
      g.updateWorldMatrix(true, true);
      huelle(n);
      const oben = box.max.z;
      b.uVon.value = -0.005;
      b.uBis.value = oben + 0.01;
      const f = new THREE.Color(), ri = new Faden(80, { farbe: f, breite: 2.2 });
      ri.setze(kreis(o.r - 0.006, o.h + 0.0008, 80));
      g.add(ri);
      L.push({ i: +i, j, g, t, b, ri, f, oben, o, k: 0, w0: t.rotation.z, w: 0 });
      A.griffe.neu({
        kap: k,
        name: ROLLE[i],
        art: 'leer',
        mass: 96,
        ort: () => v.set(x, y, (o.h + oben) / 2),
        an: () => b.uBau.value > 0.9,
        klick: () => waehle(+i)
      });
    }));
    const rr = [new Faden(96, { farbe: a, breite: 3 }), new Faden(64, { farbe: a, breite: 3 })];
    rr[0].setze(kreis(0.115, 0.003, 96));
    for (const f of rr) {
      A.B.S.add(f);
      f.k = 0;
      f.visible = false;
    }
    A.griffe.neu({
      kap: k,
      name: ROLLE[0],
      art: 'leer',
      mass: 110,
      ort: () => v.set(0, 0, 0.12),
      an: () => k.e > 0.9,
      klick: () => waehle(0)
    });
    A.griffe.neu({
      kap: k,
      name: ROLLE[1],
      art: 'leer',
      mass: 70,
      ort: () => v.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.03),
      an: () => k.e > 0.9,
      klick: () => waehle(1)
    });
    const x = L.reduce((o, l) => ((o[l.i] = l), o), {});
    ROLLE.forEach(
      (t, i) => A.schilder.neu({
        kap: k,
        text: t.map((q) => q.replace(' · ', '<span class="mitte"> ·</span><br> ')),
        still: true,
        art: 'stark',
        seite: 'o',
        ort: () => (i === 0
          ? v.set(0, 0, 0.02).addScaledVector(v.clone().set(...lage(0, 0.14), 0), 1).setZ(0.03)
          : i === 1
            ? v.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.12)
            : v.set(x[i].g.position.x, x[i].g.position.y, x[i].oben + 0.035 + x[i].k * 0.03)),
        da: () => (W.i === i ? stufe(k.e, 0.8, 1) : 0)
      })
    );
    return {
      fuehrt: true,
      teile: {},
      aus() { if (T.i >= 0) T.nimm(-1); },
      bild({ u, e, t, dt, aktiv }) {
        const d = dt || 0.016;
        if (T.i >= 0) W.nimm(+T.marken[T.i].dataset.n); /* gewählt bleibt gewählt, auch wenn die Vorführung weiterläuft */
        if (W.bild(u)) zeige();
        L.sch?.bild(d, stufe(e, 0.75, 1));
        for (const l of L) {
          const z = stufe(e, 0.08 + l.j * 0.028, 0.66 + l.j * 0.028);
          l.b.uBau.value = z;
          l.g.visible = z > 0.003;
          if (!l.g.visible) continue;
          l.k = nach(l.k, W.i === l.i ? 1 : 0, 5, d);
          l.f.copy(grau).lerp(a, l.k);
          l.ri.U.uK.value = stufe(z, 0.8, 1) * (0.28 + 0.95 * l.k);
          l.t.position.z = l.o.h + l.k * 0.03;
          if (W.i === l.i) l.w += d * 0.7;
          else l.w = nach(l.w, Math.round(l.w / (Math.PI * 2)) * Math.PI * 2, 3, d);
          l.t.rotation.z = l.w0 + (RUHIG ? 0 : l.w);
        }
        rr.forEach((f, i) => {
          f.k = nach(f.k, W.i === i ? 1 : 0, 6, d);
          f.visible = f.k * e > 0.02;
          f.U.uK.value = f.k * e;
        });
        if (rr[1].visible) {
          const s = A.arm.spitze;
          rr[1].setze(kreis(0.034, 0, 64, 0, Math.PI * 2, v.set(s.x, s.y, s.z + 0.012)));
        }
        if (!aktiv) return;
        const w = t * 0.45;
        A.F.folge(
          v.set(0.22 + 0.02 * Math.sin(w), 0.20 + 0.04 * Math.sin(w * 0.8), 0.25 + 0.03 * Math.sin(w * 1.3)),
          0
        );
      }
    };
  },
};

// ── Schluss: Der Arm schreibt Name und E-Mail in die Tischplatte ──
/** Zwei gerade Zeilen vor dem Arm, von der Kamera aus waagerecht (User 2026-12-26), dünn geschrieben: groß der Name, darunter die Adresse (dieselben wie im Kontakt links), so breit wie der Arm reicht · r = halbe Strichstärke, tempo = m/s der Spitze */
const ZEILEN = [
  { text: 'Marius Kaul', hoehe: 0.054, streck: 1.3, y: 0.210, r: 0.0025, tempo: 0.52 },
  { text: 'marius.kaul@hochschule-rhein-waal.de', hoehe: 0.0263, streck: 1.35, y: 0.269, luft: 0.23, r: 0.0016, tempo: 0.56 }
];
const NUT = 0.0006, FELD = { b: 0.68, h: 0.17, y: 0.208 }; /* Nut ragt je Seite so weit über das Licht (m) · Bild mit den Nuten: Breite, Höhe, Mitte (m) */
const HUB = 0.012, ECKE = 0.009; /* Spitze zwischen zwei Zügen anheben (m) · Zeit je rad Richtungswechsel (s) */
/** Züge mit Anteil am ganzen Strich (0…1); Punkte (i, .) sind etwas kräftiger */
const ZUEGE = (() => {
  const Z = ZEILEN.flatMap((z, nr) => zeile(z.text, z).map((P) => ({ nr, r: z.r * (P.length < 3 ? 1.3 : 1), P: P.map(([x, y]) => new V(x, y, 0)) })));
  let l = 0;
  for (const z of Z) z.s = z.P.map((p, i) => (l += i ? p.distanceTo(z.P[i - 1]) : 0.002));
  for (const z of Z) z.s = z.s.map((s) => s / l);
  return Z;
})();
const NAME = ZUEGE.findLast((z) => !z.nr).s.at(-1);
const aufTisch = (p, z) => new V(...lage(p.x, p.y), z);
/** Alle Züge als ein Körper: Streifen, breiter als der Strich, uv = [Anteil am ganzen Strich, quer −1…1]; die Form schneidet das Bild der Nuten aus */
const schriftflaeche = (z) => {
  const P = [], uv = [], I = [], K = 6, t = new V();
  for (const { P: Q, r: duenn, s } of ZUEGE) {
    const r = duenn * 2, n = Q.length - 1, quer = (i, laengs, q) => {
      t.copy(Q[Math.min(n, i + 1)]).sub(Q[Math.max(0, i - 1)]).normalize();
      for (const k of [-1, 1]) {
        P.push(aufTisch(new V(Q[i].x + (t.x * laengs - t.y * q * k) * r, Q[i].y + (t.y * laengs + t.x * q * k) * r, 0), z));
        uv.push(s[i], k * q);
      }
    }, von = P.length;
    for (let i = 0; i < K; i++) quer(0, -Math.cos(i / K * Math.PI / 2), Math.sin(i / K * Math.PI / 2));
    for (let i = 0; i <= n; i++) quer(i, 0, 1);
    for (let i = 1; i <= K; i++) quer(n, Math.sin(i / K * Math.PI / 2), Math.cos(i / K * Math.PI / 2));
    for (let i = von; i < P.length - 2; i += 2) I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  const g = new THREE.BufferGeometry().setFromPoints(P);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(I);
  return g;
};
/** Nuten als ein Bild (rot = mit Kante, grün = Vertiefung, blau = Licht darin): Züge, die sich treffen, verschmelzen ohne Naht, und Linien schmaler als ein Bildpunkt reißen nicht auf */
const nutbild = () => {
  const c = document.createElement('canvas'), n = c.width = 4096, h = c.height = 1024, x = c.getContext('2d', { willReadFrequently: true }), m = n / FELD.b;
  x.fillRect(0, 0, n, h);
  x.lineCap = x.lineJoin = 'round';
  x.globalCompositeOperation = 'lighter';
  for (const [f, rand] of [['#f00', NUT * 2], ['#0f0', NUT], ['#00f', 0]]) {
    x.strokeStyle = f;
    ZEILEN.forEach((_, nr) => {
      x.beginPath();
      const Z = ZUEGE.filter((z) => z.nr === nr);
      for (const { P } of Z) P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](n / 2 + p.x * m, h / 2 + (p.y - FELD.y) * m));
      x.lineWidth = (ZEILEN[nr].r + rand) * 2 * m;
      x.stroke();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
};
/** Weg der Spitze samt Uhrzeit: Züge auf dem Tisch, dazwischen kurz angehoben, an Ecken langsamer */
const WEG = (() => {
  const W = [], a = new V(), b = new V();
  let t = 0;
  const dazu = (p, s, nr, z = 0) => {
    const q = aufTisch(p, 0.004 + z), l = W.at(-1), v = W.at(-2);
    if (l) {
      a.subVectors(q, l.p);
      t += a.length() / ZEILEN[nr].tempo;
      if (v && a.lengthSq() && b.subVectors(l.p, v.p).lengthSq()) t += a.angleTo(b) * ECKE;
    }
    W.push({ p: q, s, t });
  };
  ZUEGE.forEach((z, i) => {
    const l = ZUEGE[i - 1];
    if (l) for (const k of [0.15, 0.35, 0.5, 0.65, 0.85]) dazu(l.P.at(-1).clone().lerp(z.P[0], k), l.s.at(-1), z.nr, Math.sin(Math.PI * k) * HUB * (l.nr === z.nr ? 1 : 4));
    z.P.forEach((p, k) => dazu(p, z.s[k], z.nr));
  });
  return W;
})();
/** Licht in der Nut: Form aus dem Bild, heiss = frisch geschrieben */
const LICHT = (() => {
  const [a, b] = [lage(1, 0), lage(0, 1)].map((q) => `vec2(${q.map((x) => x.toFixed(6))})`);
  return `if(u.x>uBis) discard; float heiss=uHeiss*exp(-(uBis-u.x)*70.);
  a=texture2D(tNut,vec2(dot(p.xy,${a})/${FELD.b}+.5,.5-(dot(p.xy,${b})-${FELD.y})/${FELD.h})).b;
  c=mix(uF*1.05+vec3(1.)*(.26+heiss*.9),uF*.95+vec3(1.)*heiss*.5,uHell);`;
})();
/** Schein auf dem Metall: addiert sich im Dunkeln, färbt im Hellen */
const lichtschein = (r, ort) => {
  const m = schein(new THREE.CircleGeometry(r, 64), `float g=max(0.,1.-length(p.xy)/${r.toFixed(3)}); a=g*g*g*.34;`, { k: 0, ordnung: 2 });
  m.onBeforeRender = () => {
    m.material.blending = uni.uHell.value > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
  };
  m.position.copy(ort);
  return m;
};
export const ende = {
  ohneKlein: true,
  ring: -0.6,
  kamera: [
    { c: [0.98, -1.02, 0.98], t: [0.10, -0.075, 0.105], f: 33, b: 0.003, hub: 0.04 },
    { c: [1.00, -1.08, 1.10], t: [0.10, -0.075, 0.085], f: 33, b: 0.003 } /* hier bleibt die Kamera stehen: die Schrift muss groß bleiben */
  ],
  async bau(A) {
    await A.ladeKleinLauf;
    const g = new THREE.Group(),
      F = A.F,
      traege = F.traege,
      hoch = (p) => p.clone().setZ(0.054),
      // dunkle Nut mit feiner Kante: steht von Anfang an da
      tNut = { value: nutbild() },
      nut = schein(
        new THREE.PlaneGeometry(FELD.b, FELD.h),
        `vec2 m=texture2D(tNut,u).rg; float kante=max(0.,m.r-m.g),tief=mix(.86,.42,uHell);
        a=m.g*tief+kante*.62; c=mix(vec3(.0012,.0033,.0039),uKante,kante*.62/max(a,1e-3));`,
        { k: 0, u: { tNut, uKante: { value: farbe('gravur') } }, kopf: 'uniform sampler2D tNut; uniform vec3 uKante;' }
      ),
      // Licht darin
      U = { uBis: { value: 0 }, uHeiss: { value: 0 }, tNut },
      licht = schein(
        schriftflaeche(0.0022),
        LICHT,
        { k: 0, u: U, kopf: 'uniform float uBis,uHeiss; uniform sampler2D tNut;', ordnung: 4 }
      ),
      hof = [lichtschein(0.32, aufTisch(new V(0, 0.18, 0), 0.0014)), lichtschein(0.42, aufTisch(new V(0, 0.27, 0), 0.0013))],
      tip = schein(
        new THREE.SphereGeometry(0.0085, 28, 20),
        'float f=dot(n,v); a=uK*smoothstep(0.,.7,f); c=mix(uF,vec3(1.),.75*(1.-uHell));',
        { k: 0, ordnung: 7 }
      ),
      staerke = (m) => m.material.uniforms.uK;
    nut.name = 'nut';
    licht.name = 'schrift';
    nut.position.copy(aufTisch(new V(0, FELD.y, 0), 0.0018));
    nut.rotation.z = Math.atan2(lage(1, 0)[1], lage(1, 0)[0]);
    g.add(nut, licht, ...hof, tip);
    A.B.S.add(g);
    let da = 0, lebt = 0, st = 0, warte = 0, l = 0, puls = 1, i = 0;
    const schreibe = async () => {
      const nr = ++lebt, T = WEG.at(-1).t;
      st = 1;
      if (!await F.fahre([{ p: hoch(WEG[0].p), w: 0, tempo: 0.34 }, { p: WEG[0].p, tempo: 0.12, warte: 0.2 }])) return;
      l = i = 0;
      da = 1;
      F.traege = 0.006; /* kleine Buchstaben: die Spitze darf ihrem Weg nicht nachhinken */
      if (!await F.fahre([{
        eben: true,
        bahn: (x, aus) => {
          while (i < WEG.length - 2 && WEG[i + 1].t < x * T) i++;
          const a = WEG[i], b = WEG[i + 1], k = klemm((x * T - a.t) / (b.t - a.t));
          l = misch(a.s, b.s, k);
          return aus.lerpVectors(a.p, b.p, k);
        },
        T,
        warte: 0.2
      }])) return;
      F.traege = traege;
      if (!await F.fahre([
        { p: hoch(WEG.at(-1).p), tempo: 0.2 },
        { p: new V(...lage(0.30, 0.10), 0.13), tempo: 0.3 },
        { p: new V(...lage(0.24, -0.10), 0.10), tempo: 0.3 }
      ]) || nr !== lebt) return;
      st = 2;
      warte = 10;
    };
    return {
      fuehrt: true,
      gruppe: g,
      teile: {},
      /** für Prüfwerkzeuge: Anteil des ganzen Strichs, Name steht, Arm wieder in Ruhe */
      stand: () => ({ strich: l, name: l >= NAME, fertig: st === 2 || RUHIG }),
      an: () => {
        st = 0;
        warte = 0.5;
        da = 0;
        l = 0;
      },
      aus: () => {
        lebt++;
        F.traege = traege;
        F.abbruch();
      },
      bild({ e, dt, aktiv }) {
        const d = dt || 0.016;
        g.visible = e > 0.02;
        if (RUHIG) {
          l = 1;
          da = 1;
        } else if (aktiv) {
          warte -= d;
          if (st === 0 && warte < 0) schreibe();
          if (st === 2 && warte < 0) {
            st = 0;
            warte = 1.2;
            da = 0;
          }
          puls -= d;
          if (puls < 0) {
            puls = 1.9;
            A.fluss.puls();
          }
        }
        const schreibt = st === 1 && l > 0 && l < 0.999,
          k = staerke(licht).value = nach(staerke(licht).value, da * e, da ? 12 : 2.2, d);
        staerke(nut).value = e;
        U.uBis.value = l;
        U.uHeiss.value = nach(U.uHeiss.value, +schreibt, schreibt ? 10 : 2, d);
        staerke(hof[0]).value = k * klemm(l / NAME) * 0.7;
        staerke(hof[1]).value = k * klemm((l - NAME) / (1 - NAME)) * 0.6;
        staerke(tip).value = nach(staerke(tip).value, +schreibt, 12, d);
        tip.position.copy(A.arm.spitze);
        tip.visible = staerke(tip).value > 0.02;
      }
    };
  },
};
