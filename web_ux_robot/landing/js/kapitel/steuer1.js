// Steuerungskomponenten 1 und 2: UX | Control Interface mit Maus und Tastatur · Gamepad in zwei Händen
import * as THREE from 'three';
import { Auftritt } from '../auftritt.js';
import { Schirm, zahlenfeld } from '../schirm.js';
import { Ablauf } from '../ablauf.js';
import { anGeraet, ladePosen } from '../hand.js';
import { V, hand, sicht, halbiere, Achspfeil } from './helfer.js';
import { tasten } from './tasten.js';
import { klemm, nach, stufe, rad, RUHIG, T as Tx, beiSprache } from '../hilfe.js';

const mm = (v) => {
  const s = (v * 1000).toFixed(1);
  return s === '-0.0' ? '0.0' : s;
};
const RCU = {
  'x+': [1667.1, 402.8, 115.8, 52.6],
  'x-': [1667.1, 523.1, 115.8, 52.6],
  'y+': [1638.5, 431.4, 52.6, 115.8],
  'y-': [1758.9, 431.4, 52.6, 115.8],
  'z+': [1828, 398.3, 46, 44],
  'z-': [1828, 536.3, 46, 44]
};
const NAME = {
  'x+': ['Vor fahren, X+', 'Move forward, X+'],
  'x-': ['Zurück fahren, X−', 'Move back, X−'],
  'y+': ['Nach links fahren, Y+', 'Move left, Y+'],
  'y-': ['Nach rechts fahren, Y−', 'Move right, Y−'],
  'z+': ['Nach oben fahren, Z+', 'Move up, Z+'],
  'z-': ['Nach unten fahren, Z−', 'Move down, Z−']
};
export const achsTasten = (s, T, mitte, r) => {
  for (const n in T)
    s.taste(n, T[n], mitte && n[0] !== 'z' ? [mitte[0], mitte[1], r, { 'y-': 0, 'x+': 1, 'y+': 2, 'x-': 3 }[n]] : null);
};
/** Zustand gehaltener Fahrtasten → Geschwindigkeit */
export class Halten {
  constructor() {
    this.t = {};
    this.v = new V();
  }
  setze(n, an) {
    this.t[n] = an;
  }
  wert(tempo = 0.13) {
    const t = this.t, a = (p) => (t[p + '+'] ? 1 : 0) - (t[p + '-'] ? 1 : 0);
    this.v.set(a('x'), a('y'), a('z'));
    if (!this.v.lengthSq()) return null;
    return this.v.normalize().multiplyScalar(tempo);
  }
}
/** Mauszeiger auf der Oberfläche */
export function mauszeiger() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.beginPath();
  x.moveTo(10, 6);
  x.lineTo(10, 50);
  x.lineTo(21, 40);
  x.lineTo(28, 57);
  x.lineTo(36, 53);
  x.lineTo(29, 37);
  x.lineTo(44, 36);
  x.closePath();
  x.fillStyle = '#fff';
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = '#0a0f16';
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0.34, -0.4, 0);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.renderOrder = 3;
  m.userData.ohneBau = true;
  return m;
}

const RUHT = { x: 0, y: 0, z: 0, w: 0 };
export const ui = {
  schmal: 1.14,
  kamera: [
    { c: [1.54, -0.43, 0.44], t: [0.77, -0.515, 0.15], f: 24, b: 0.006, fo: 0.92 },
    { c: [1.62, -0.41, 0.50], t: [0.52, -0.31, 0.205], f: 37.5, b: 0.003, fo: 1.10 },
    { c: [1.66, -0.34, 0.52], t: [0.50, -0.30, 0.205], f: 36, b: 0.003, fo: 1.10 }
  ],
  ring: 0,
  schablone: true,
  async bau(A, k) {
    const P = new Auftritt(A, 0),
      F = A.F,
      B = new Ablauf(A, { tempo: 0.17 }),
      { mo, tb, ms } = await P.arbeitsplatz(0.58),
      T = await tasten(A, k, P, tb);
    P.innen.rotation.z = 97 * rad;
    const s = await Schirm.lade(
      A,
      {
        mass: [0.597, 0.336],
        px: [1920, 1080],
        bilder: { a: 'rcu' },
        an: { datei: 'rcu_an', feld: [1604, 323, 300, 260] },
        blick: [91, 99, 1484, 896],
        kamera: 'ui'
      }
    );
    s.m.position.set(0, -0.0034, 0.3315);
    mo.add(s.m);
    achsTasten(s, RCU, [1725, 489.3], 92);
    s.zahl([1657, 366.3, 44, 19], zahlenfeld(() => mm(F.p.x), { gross: 13.2 }));
    s.zahl([1747, 366.3, 44, 19], zahlenfeld(() => mm(F.p.y), { gross: 13.2 }));
    s.zahl([1821, 366.3, 44, 19], zahlenfeld(() => mm(F.p.z), { gross: 13.2 }));
    const z = mauszeiger();
    z.scale.setScalar(0.0125);
    mo.add(z);
    P.spanne();
    const H = new Halten(), pf = new Achspfeil(A), zp = new V(), hm = new V();
    /* die Maus auf dem Teller fährt mit, was der Zeiger auf dem Bildschirm macht; Ruhelage = Mitte des Fahrkreuzes */
    const ruhe = ms.position.clone(), mitte = [(1725 / 1920 - 0.5) * 0.597, 0.3315 + (0.5 - 489 / 1080) * 0.336];
    let druck = null, zi = 'x+', bis = 9;
    const G = s.knoepfe(
      k,
      Object.keys(RCU).map((n) => ({ n, name: NAME[n], rect: RCU[n], halt: (an) => H.setze(n, an) })),
      true
    );
    void G;
    const leer = k.el.querySelector('[data-tu="t_leer"]').firstElementChild;
    let stand = null;
    leer.removeAttribute('data-en');
    const sagLeer = () => { leer.innerHTML = F.stopp ? Tx('Leertaste:<br><span class=nb>E-STOP lösen</span>', 'Space:<br><span class=nb>release E-STOP</span>') : Tx('Leertaste:<br><span class=nb>E-STOP</span>', 'Space:<br><span class=nb>E-STOP</span>'); }; // immer zwei Zeilen: Beim Umschalten bleibt die Taste gleich hoch
    beiSprache(sagLeer);
    return {
      ...s.lupe(k, [0.614, 0.356]),
      gruppe: P.g,
      fuehrt: true,
      teile: B.satz,
      an: () => B.an(),
      halt: (id, an) => H.setze(id, an),
      tu: T.tu,
      aus: () => {
        H.t = {};
        T.ende();
      },
      bild({ e, aktiv, dt, t }) {
        if (stand !== F.stopp) {
          stand = F.stopp;
          sagLeer();
        }
        P.zeige(stufe(e, 0.1, 0.8));
        if (!P.g.visible && e < 0.01) {
          pf.bild(dt, B.v, false);
          T.bild({ e: 0, aktiv: false, dt, t });
          return;
        }
        if (aktiv) {
          const w = H.wert();
          if (w && !F.stopp) T.ende();
          /* ohne Besucher wechseln sich Maus und Tastatur ab */
          else if (!w && !T.dran && !F.teil && A.selbst(B.geduld()) && !F.plan && !F.stopp) {
            bis -= dt;
            if (bis < 0) {
              bis = 9;
              T.zeige();
            }
          }
          B.frei = T.dran;
          B.schritt(dt, w);
        }
        T.bild({ e, aktiv, dt, t });
        const a = T.dran ? RUHT : B.achse(0.10);
        s.bild(dt, stufe(e, 0.62, 1));
        for (const n in RCU) {
          const w = a[n[0]] * (n[1] === '+' ? 1 : -1);
          s.druck(n, H.t[n] ? 1 : aktiv && !B.nutzer && w > 0.22 ? 1 : 0);
        }
        pf.bild(dt, a, aktiv && e > 0.6 && !T.dran);
        // Mauszeiger geht zur stärksten Taste
        let b = 0.25, w = null;
        for (const n in RCU) {
          const q = H.t[n] ? 9 : a[n[0]] * (n[1] === '+' ? 1 : -1);
          if (q > b) {
            b = q;
            w = n;
          }
        }
        if (w) zi = w;
        druck = nach(druck ?? 0, w ? 1 : 0, 12, dt);
        const r = RCU[zi];
        hm.set(
          ((r[0] + r[2] * 0.52) / 1920 - 0.5) * 0.597,
          -0.0042 - 0.0012 * (1 - druck),
          0.3315 + (0.5 - (r[1] + r[3] * 0.55) / 1080) * 0.336
        );
        zp.lerp(hm, 1 - Math.exp(-(dt || 1) * 9));
        z.position.copy(zp);
        z.visible = s.m.visible && s.U.uAn.value > 0.9;
        z.scale.setScalar(0.0125 * (1 - 0.14 * druck));
        ms.position.set(ruhe.x + klemm((zp.x - mitte[0]) * 0.3, -0.014, 0.014), ruhe.y + klemm((zp.z - mitte[1]) * 0.3, -0.014, 0.014), 0);
        ms.druck(druck);
      }
    };
  },
};

export const pad = {
  schmal: 1.56,
  rand: 0.07,
  kamera: [
    { c: [1.24, -0.44, 0.50], t: [0.752, -0.522, 0.262], f: 25, b: 0.012, fo: 0.54 },
    { c: [1.50, -0.36, 0.46], t: [0.48, -0.30, 0.245], f: 35, b: 0.004, fo: 0.90 },
    { c: [1.54, -0.28, 0.48], t: [0.46, -0.285, 0.245], f: 33, b: 0.004, fo: 0.90 }
  ],
  ring: 1,
  schablone: true,
  async bau(A, k) {
    const P = new Auftritt(A, 1),
      F = A.F,
      B = new Ablauf(A),
      O = await ladePosen(A.basis),
      [m, R, L] = await Promise.all([P.lade('pad'), hand(A), hand(A, { links: true })]),
      T = m.teile;
    m.add(R, L);
    P.innen.rotation.set(48 * rad, 0, 106 * rad, 'ZYX');
    P.innen.position.z = 0.262;
    const [lt, rt] = halbiere(T.abzug), [lb, rb] = halbiere(T.schulter);
    P.spanne();
    const druck = { a: 0, b: 0, y: 0 }, tasten = {};
    for (const n in druck) tasten[n] = [T['taste_' + n], T['zeichen_' + n]].map((o) => ({ o, z: o.position.z }));
    const st = { x: 0, y: 0 }, re = { x: 0, y: 0 }, trig = { l: 0, r: 0, lb: 0, rb: 0 };
    let zug = null, tast = null, rumpel = 0, gp = null, alt = [], rt0 = -9;
    const u = new V(), wp = new V();
    anGeraet(R, O, 'pad', false);
    anGeraet(L, O, 'pad', true);
    const wR = Array.from(R.winkel), wL = Array.from(L.winkel), w = new Float32Array(21);
    A.griffe.neu({
      kap: k,
      name: ['Linken Stick bewegen', 'Move the left stick'],
      mass: 74,
      ort: () => T.stickl.localToWorld(wp.set(0, 0, 0.022)),
      an: () => P.k > 0.8,
      beginn: () => {
        zug = [0, 0];
      },
      zieh: (dx, dy) => {
        const l = Math.max(1, Math.hypot(dx, dy) / 52);
        zug = [dx / 52 / l, -dy / 52 / l];
      },
      ende: () => {
        zug = null;
      },
      taste: (x, y) => {
        tast = x || y ? [x, y] : null;
      }
    });
    const da = (a, b) => () => stufe(k.u ?? 0, a - 0.08, a) * (1 - stufe(k.u ?? 0, b, b + 0.1)) * stufe(P.k, 0.8, 1),
      o1 = new V(),
      o2 = new V(),
      o3 = new V();
    A.schilder.neu({
      kap: k,
      text: ['X, Y'],
      ort: () => T.stickl.localToWorld(o1.set(-0.012, 0.004, 0.02)),
      seite: 'l',
      still: true,
      da: da(-1, 0.45)
    });
    A.schilder.neu({
      kap: k,
      text: ['LT hebt, RT senkt', 'LT lifts, RT lowers'],
      ort: () => m.localToWorld(o2.set(0.052, 0.043, -0.004)),
      seite: 'r',
      still: true,
      da: da(-1, 0.45)
    });
    A.schilder.neu({
      kap: k,
      text: ['A greift', 'A grips'],
      ort: () => m.localToWorld(o3.set(0.0444, 0.0038, 0.015)),
      seite: 'r',
      still: true,
      art: 'weit',
      da: da(-1, 0.45)
    });
    let faehrt = null; /* Fahrtasten im Kapiteltext: Weltachsen wie beschriftet, der Stick zeigt die Fahrt aus Sicht der Kamera */
    /** eigenes Gamepad lesen (falls angeschlossen) */
    const lies = () => {
      const g = [...(navigator.getGamepads?.() || [])].find((x) => x && x.connected && x.axes.length >= 2);
      gp = g || null;
      if (!g) return null;
      const t = (x) => (Math.abs(x) < 0.14 ? 0 : x),
        b = g.buttons.map((x) => x.value),
        neu = (i) => b[i] > 0.5 && !(alt[i] > 0.5);
      if (neu(0)) {
        druck.a = 1;
        if (!F.teil) B.greifer();
      }
      if (neu(1)) {
        druck.b = 1;
        if (F.teil) B.greifer();
      }
      if (neu(3)) {
        druck.y = 1;
        B.heim();
      }
      alt = b;
      const r = { x: t(g.axes[0]), y: -t(g.axes[1]), z: (b[6] || 0) - (b[7] || 0), w: (b[4] || 0) - (b[5] || 0) };
      return Math.abs(r.x) + Math.abs(r.y) + Math.abs(r.z) + Math.abs(r.w) > 0.02 ? r : null;
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.satz,
      an: () => B.an(),
      halt: (id, an) => {
        faehrt = an ? new V().setComponent('xyz'.indexOf(id[0]), id[1] === '+' ? 1 : -1) : null;
      },
      aus: () => {
        zug = tast = faehrt = null;
      },
      tu: {
        greifen() {
          druck[F.teil ? 'b' : 'a'] = 1;
          B.greifer();
        },
        start() {
          druck.y = 1;
          B.heim();
        }
      },
      bild({ e, aktiv, dt, t, u: q }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const hk = stufe(e, 0.66, 1);
        R.zeige(hk);
        L.zeige(hk);
        if (!P.g.visible) return;
        const S = sicht(A);
        let ein = null, dw = 0;
        if (aktiv) {
          const g = lies(), z = zug || tast;
          let x = 0, y = 0, h = 0;
          if (g) {
            x = g.x;
            y = g.y;
            h = g.z;
            dw = g.w * 1.4;
          } else if (z) {
            x = z[0];
            y = z[1];
          }
          if (faehrt) {
            h = faehrt.z;
            ein = u.copy(faehrt).multiplyScalar(0.19);
          } else if (x || y || h) ein = u.set(S.rx * x + S.vx * y, S.ry * x + S.vy * y, h).multiplyScalar(0.19);
          B.schritt(dt, ein, dw);
          if (h < -0.05 && F.ziel.z < (F.teil ? F.teil.h : 0) + 0.012) {
            if (t - rt0 > 0.4) {
              rt0 = t;
              rumpel = 1;
              gp?.vibrationActuator?.playEffect?.(
                'dual-rumble',
                { duration: 180, strongMagnitude: 0.6, weakMagnitude: 0.5 }
              ).catch(
                () => { }
              );
            }
          }
          if (F.teil !== this.vt) {
            druck[F.teil ? 'a' : 'b'] = 1;
            this.vt = F.teil;
          }
        }
        const v = B.v,
          f = 1 / 0.2,
          sx = klemm((v.x * S.rx + v.y * S.ry) * f, -1, 1),
          sy = klemm((v.x * S.vx + v.y * S.vy) * f, -1, 1),
          l = Math.max(1, Math.hypot(sx, sy)),
          an = aktiv ? 1 : 0;
        st.x = nach(st.x, (zug || tast ? (zug || tast)[0] : sx / l) * an, 18, dt);
        st.y = nach(st.y, (zug || tast ? (zug || tast)[1] : sy / l) * an, 18, dt);
        trig.l = nach(trig.l, klemm(v.z * 6) * an, 14, dt);
        trig.r = nach(trig.r, klemm(-v.z * 6) * an, 14, dt);
        trig.lb = nach(trig.lb, klemm(B.dw * 0.9) * an, 14, dt);
        trig.rb = nach(trig.rb, klemm(-B.dw * 0.9) * an, 14, dt);
        T.stickl.rotation.set(-st.y * 0.34, st.x * 0.34, 0);
        lt.rotation.x = trig.l * 0.24;
        rt.rotation.x = trig.r * 0.24;
        lt.position.z = -trig.l * 0.002;
        rt.position.z = -trig.r * 0.002;
        lb.position.y = -trig.lb * 0.0012;
        rb.position.y = -trig.rb * 0.0012;
        lb.position.z = -trig.lb * 0.0006;
        rb.position.z = -trig.rb * 0.0006;
        for (const n in druck) {
          druck[n] = Math.max(0, druck[n] - dt * 2.4);
          const tief = Math.sin(Math.min(1, druck[n] * 1.4) * Math.PI) * 0.0016;
          for (const { o, z } of tasten[n]) o.position.z = z - tief;
        }
        // Daumen folgen den Sticks, Zeigefinger den Triggern
        w.set(wL);
        w[0] += st.y * 9;
        w[1] -= st.x * 9;
        w[2] += st.x * 5;
        w[3] -= st.y * 7;
        w[6] += trig.l * 9;
        w[7] += trig.l * 12;
        L.stelle(w);
        w.set(wR);
        /* rechter Daumen: vom Stick auf A, B oder Y und zurück */
        for (const n in druck) {
          const dA = stufe(Math.sin(Math.min(1, druck[n] * 1.4) * Math.PI), 0, 0.7), z = O['pad' + n].w;
          if (dA > 0) for (let i = 0; i < 5; i++) w[i] += (z[i] - w[i]) * dA;
        }
        w[6] += trig.r * 9;
        w[7] += trig.r * 12;
        R.stelle(w);
        rumpel = Math.max(0, rumpel - dt * 3);
        const s = RUHIG ? 0 : rumpel;
        P.innen.position.set(
          Math.sin(t * 260) * 0.0012 * s,
          Math.sin(t * 311) * 0.0010 * s,
          0.262 + (RUHIG ? 0 : Math.sin(t * 0.9) * 0.0022) + Math.sin(t * 287) * 0.0009 * s
        );
        P.innen.rotation.set(
          (48 - 2.5 * st.y + 2 * Math.sin(t * 0.7)) * rad,
          2.5 * st.x * rad,
          (106 + 1.5 * Math.sin(t * 0.53)) * rad,
          'ZYX'
        );
        void q;
        void re;
      }
    };
  },
};
