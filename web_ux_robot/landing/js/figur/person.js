// Person im Labor: die HCI-Figur aus UX Robot (Gesicht, Gang, Blick unverändert) mit einfachen Aufträgen: gehen, ansehen, sprechen, zeigen, Hand hinhalten, Teil nehmen
import * as THREE from 'three';
import { loadHciFigure } from './hci_figure.js';
import { createHciGaze } from './hci_gaze.js';
import { createStepper, planSteps, standFoot, travel, turnTo } from './hci_walk.js';
import { unterarme } from './unterarm.js';
import { GRIFFE, greife } from './griffe.js';
import { klemm, RUHIG } from '../hilfe.js';
const V = THREE.Vector3, sm = (x) => {
  const c = klemm(x);
  return c * c * (3 - 2 * c);
};
export const BODEN = -0.754, PLATZ = { x: 0.30, y: 0.66, yaw: 0 };
const TEMPO = 0.62, SCHRITT = 0.56, RAMPE = 0.6;
let lauf = null;
/** einmal laden, danach dieselbe Person */
export const person = (A) => (lauf ||= loadHciFigure(undefined, A.B.R).then((f) => (A.person = new Person(A, f))));
/** Buchstabe → Lippenform der Figur; was fehlt (h, Satzzeichen), lässt den Mund, wie er ist */
const LIPPE = Object.fromEntries(
  Object.entries({ aa: 'a', E: 'eä', I: 'ijy', O: 'oö', U: 'uü', PP: 'mbp', FF: 'fvw', DD: 'dt', nn: 'nl', SS: 'szßc', RR: 'r', kk: 'kgqx' })
    .flatMap(([n, z]) => [...z].map((c) => [c, n]))
);
const HAND = { palme: { f: [0, -1, 0.04], h: [0, 0, 1], c: 0.16 }, rein: { f: [0, -1, -0.3], h: [0, 0, -1], c: 0.2 } };
export class Person {
  constructor(A, fig) {
    this.A = A;
    this.fig = fig;
    this.g = new THREE.Group();
    this.g.name = 'person';
    this.g.add(fig.group);
    this.unterarme = unterarme(fig.group);
    A.B.S.add(this.g);
    this.g.visible = false;
    this.k = { ...PLATZ };
    this.weg = null;
    this.zeit = 0;
    this.blick = createHciGaze();
    this.zielBlick = null;
    this.beuge = 0;
    this.beugeSoll = 0;
    this.r = 0;
    this.i = 0;
    this.tritt = createStepper();
    this.zug = null;
    this.zv = new V();
    this.a = Object.fromEntries(
      ['Right', 'Left'].map(
        (s) => [
          s,
          {
            w: 0,
            soll: 0,
            art: 'palme',
            p: new V(),
            v: new V(),
            ziel: new V(),
            f: new V(0, -1, 0),
            h: new V(0, 0, 1),
            c: 0.2
          }
        ]
      )
    );
    this.teil = null;
    this.griff = null; // Griff der rechten Hand um ein Teil (griffe.js)
    this.zu = 0;
    this.auf = true; // Hand bleibt offen, solange der Greifer am Teil ist
    this.rel = new THREE.Matrix4();
    this.dreh = new THREE.Quaternion(); // offene Hand gegen ihre Grundhaltung gedreht: ein Teil vor dem Gesicht ansehen
    const sx = 1;
    this.pol = { Right: new V(-0.4 * sx, 0.3, -1), Left: new V(0.4 * sx, 0.3, -1) };
    this.t1 = new V();
    this.t2 = new V();
    this.t3 = new V();
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new V(1, 1, 1);
    fig.face.smile = 0.42;
    this.pose(0);
  }
  stelle(x, y, yaw = 0) {
    this.weg?.ok(false);
    this.weg = null;
    Object.assign(this.k, { x, y, yaw });
    this.tritt.reset();
  }
  /** zu Fuß an einen Ort; Zusage true, wenn sie angekommen ist */
  geh(x, y, yaw = 0, v = TEMPO) {
    if (this.weg) {
      this.weg.dann?.(false);
      return new Promise((ok) => {
        this.weg.dann = (gut) => (gut === false ? ok(false) : this.geh(x, y, yaw, v).then(ok));
      });
    }
    const a = { ...this.k }, L = Math.hypot(x - a.x, y - a.y), dy = Math.abs(turnTo(0, yaw - a.yaw, 1));
    if (L < 0.02 && dy < 0.05) return Promise.resolve(true);
    this.tritt.reset();
    this.zug = null;
    const richt = Math.atan2(x - a.x, -(y - a.y)),
      weit = klemm((L - 0.35) / 0.4),
      z = travel(Math.max(L, 0.001), v, RAMPE),
      dreh = Math.max(0.5, dy / 1.7),
      T = L < 0.02 ? dreh : Math.max(z.T, dreh),
      vor = weit > 0.5 && Math.abs(turnTo(0, richt - a.yaw, 1)) > 1.3 ? 0.6 : 0,
      TT = T + vor;
    const body = (t) => {
      const s = L < 0.02 ? 0 : z.at(klemm(t - vor, 0, T)) / L, h = turnTo(a.yaw, richt, weit * sm(t / 0.95));
      return { x: a.x + (x - a.x) * s, y: a.y + (y - a.y) * s, yaw: turnTo(h, yaw, sm((t - TT + 0.95) / 0.95)) };
    };
    const links = turnTo(0, richt - a.yaw, 1) > 0;
    const plan = planSteps(body, TT, this.fig.footOff, links ? 'Left' : 'Right', SCHRITT);
    return new Promise((ok) => {
      this.weg = { t: 0, T: TT, body, plan, ok };
    });
  }
  /** ansehen: Punkt, Funktion → Punkt oder null (geradeaus) */
  schau(z) { this.zielBlick = z; }
  /** Hand hinhalten; art 'palme' (offen nach oben), 'rein' (greift hinein), 'zeig' (Ziel = Gegenstand) */
  arm(seite, art, ziel) {
    const a = this.a[seite];
    if (!art) {
      a.soll = 0;
      return;
    }
    if (a.w < 0.02) {
      a.p.copy(this.fig.pos(seite + 'Hand', this.t1));
      a.v.set(0, 0, 0);
    }
    a.art = art;
    a.soll = 1;
    a.quelle = ziel;
  }
  /** Lippen zu einem Satz bewegen: dauer in s, nach = Pause davor, pegel() = Lautstärke der Stimme 0…1 (ohne Ton weglassen) */
  sprich(text, dauer, nach = 0, pegel = null) {
    const L = [...text.toLowerCase().replace(/s?ch/g, 'C')].map((c) => (c === 'C' ? 'CH' : c === ' ' ? 'sil' : LIPPE[c])).filter(Boolean);
    this.rede = { L, dauer, pegel, t: -nach };
  }
  lippen(dt) {
    const r = this.rede, f = this.fig.face;
    if (!r) return;
    r.t += dt;
    const n = r.t < 0 ? null : r.L[Math.floor(r.t / r.dauer * r.L.length)];
    f.viseme = n || null;
    f.visemeW = !n || n === 'sil' ? 0 : ('aaEIOU'.includes(n) ? 0.62 : 0.5) * (r.pegel ? 0.45 + 0.75 * r.pegel() : 1);
    if (r.t > r.dauer) this.rede = f.viseme = null;
  }
  ruhe() {
    this.rede = this.fig.face.viseme = null;
    this.arm('Right', null);
    this.arm('Left', null);
    this.beugeSoll = 0;
  }
  /** rechte Hand offen unter das Teil halten; ort() = Mitte seiner Unterseite */
  empfange(n, ort) {
    const g = GRIFFE[n], z = new V();
    this.griff = g;
    this.auf = true;
    this.arm('Right', 'palme', () => z.copy(ort()).sub(this.t3.set(...g.p).applyQuaternion(this.dreh)));
  }
  handDa(seite = 'Right') {
    const a = this.a[seite];
    return a.w > 0.985 && a.p.distanceTo(a.ziel) < 0.012;
  }
  /** Teil so übernehmen, wie es gerade auf der Hand liegt */
  nimm(t, seite = 'Right') {
    t.los = false;
    this.teil = t;
    this.seite = seite;
    const H = this.fig.bones[seite + 'Hand'];
    H.updateWorldMatrix(true, false);
    t.m.updateMatrix();
    this.rel.copy(H.matrixWorld).invert().multiply(t.m.matrix);
  }
  gib() {
    const t = this.teil;
    this.teil = null;
    if (t) {
      t.p.copy(t.m.position);
      t.w = Math.atan2(
        2 * (t.m.quaternion.w * t.m.quaternion.z + t.m.quaternion.x * t.m.quaternion.y),
        1 - 2 * (t.m.quaternion.y ** 2 + t.m.quaternion.z ** 2)
      );
      t.m.rotation.set(0, 0, t.w);
    }
    return t;
  }
  /** kleinster waagerechter Abstand von Händen, Hüfte und Füßen zur Roboterachse */
  abstand(aus) {
    let d = 9;
    for (const n of ['RightHand', 'LeftHand', 'Hips', 'RightFoot', 'LeftFoot']) {
      const p = this.fig.pos(n, this.t1), l = Math.hypot(p.x, p.y);
      if (l < d) {
        d = l;
        aus?.copy(p);
      }
    }
    return d;
  }
  sichtbar() {
    const d = Math.hypot(this.k.x, this.k.y), R = this.A.regie;
    return !R.kap[R.akt]?.ohnePerson && this.r > d + 0.3 && !(this.i > Math.max(0.05, d - 0.25));
  }
  pose(dt) {
    const f = this.fig, k = this.k;
    let feet, w = 0;
    if (this.weg) {
      const W = this.weg;
      W.t += dt;
      Object.assign(k, W.body(W.t));
      feet = W.plan.feet(W.t);
      w = W.plan.weight(W.t);
      if (W.t >= Math.max(W.T, W.plan.end)) {
        this.weg = null;
        Object.assign(k, W.body(W.T));
        W.ok(true);
        W.dann?.(true);
      }
    }
    else if (this.zug || this.tritt.feet) {
      if (this.zug && dt) {
        const dx = this.zug.x - k.x,
          dy = this.zug.y - k.y,
          l = Math.hypot(dx, dy),
          v = Math.min(1.1, l * 5),
          nx = l > 1e-4 ? dx / l * v : 0,
          ny = l > 1e-4 ? dy / l * v : 0,
          g = 1 - Math.exp(-dt * 9);
        this.zv.x += (nx - this.zv.x) * g;
        this.zv.y += (ny - this.zv.y) * g;
        k.x += this.zv.x * dt;
        k.y += this.zv.y * dt;
        k.yaw = turnTo(k.yaw, this.zug.yaw ?? 0, 1 - Math.exp(-dt * 5));
      } else this.zv.set(0, 0, 0);
      this.tritt.tick(dt, k, this.zv, f.footOff);
      feet = this.tritt.feet;
      w = this.tritt.weight;
    }
    else feet = Object.fromEntries(['Left', 'Right'].map((s) => [s, standFoot(f.footOff, s, k)]));
    f.reset();
    f.place(k.x, k.y, BODEN, k.yaw);
    f.idle(RUHIG ? 0 : this.zeit);
    f.stride(feet, w);
    this.beuge += (this.beugeSoll - this.beuge) * (1 - Math.exp(-dt * 3.2));
    if (this.beuge > 0.002) f.lean(this.beuge);
    f.legs(feet, w);
    const z = typeof this.zielBlick === 'function' ? this.zielBlick() : this.zielBlick,
      zu = z && z === this.A.regie?.auge ? 1 : 0,
      ge = 1 - Math.exp(-dt * 2.6);
    f.face.smile += ((zu ? 0.78 : 0.5) - f.face.smile) * ge;
    f.face.brow += ((zu ? 0.22 : 0.04) - f.face.brow) * ge;
    this.blick.aim(z || null);
    this.blick.step(dt);
    const { eyes, head, body } = this.blick.parts;
    f.look(head.pos, head.w, body.pos, body.w);
    this.zu = klemm(this.zu + (this.teil && !this.auf ? dt : -dt) / 0.55);
    const c = Math.cos(k.yaw), s = Math.sin(k.yaw), dreh = (v) => v.set(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
    for (const seite of ['Right', 'Left']) {
      const a = this.a[seite];
      a.w = klemm(a.w + Math.sign(a.soll - a.w) * dt / (a.soll ? 1.05 : 1.2));
      if (Math.abs(a.soll - a.w) < 0.004) a.w = a.soll;
      if (a.w <= 0) continue;
      const q = typeof a.quelle === 'function' ? a.quelle() : a.quelle,
        pol = dreh(this.t3.copy(this.pol[seite])).clone();
      if (q && a.soll) {
        if (a.art === 'zeig') {
          const S = f.pos(seite + 'Arm', this.t1), d = this.t2.copy(q).sub(S), l = d.length();
          d.divideScalar(l);
          a.ziel.copy(S).addScaledVector(d, Math.min(l - 0.24, 0.47));
          a.f.copy(d);
          a.h.set(0, 0, -1);
          a.c = 0.82;
        } else {
          a.ziel.copy(q);
          const H = HAND[a.art];
          a.f.set(...H.f);
          a.h.set(...H.h);
          if (a.art === 'palme') for (const x of [a.f, a.h]) x.applyQuaternion(this.dreh);
          dreh(a.f);
          dreh(a.h);
          a.c = H.c;
        }
      }
      const x = Math.exp(-dt / 0.13),
        D = this.t2.copy(a.p).sub(a.ziel),
        B = this.t1.copy(a.v).addScaledVector(D, 1 / 0.13).multiplyScalar(dt);
      a.p.copy(a.ziel).addScaledVector(D, x).addScaledVector(B, x);
      a.v.addScaledVector(B, -1 / 0.13).multiplyScalar(x);
      const g = sm(a.w);
      f.arm(seite, a.p, g, pol);
      f.hand(seite, a.f, a.h, g);
      f.curl(seite, 0.28 + (a.c + (this.teil && this.seite === seite ? 0.2 : 0) - 0.28) * g, a.art === 'zeig');
      if (seite === 'Right' && a.art === 'palme' && this.griff) greife(f.bones, this.griff, sm(this.zu), g);
    }
    f.gaze(eyes.w > 0.01 ? eyes.pos : null, eyes.w);
    this.lippen(dt);
    f.animate(dt);
    f.update();
    this.unterarme();
    if (this.teil) {
      const H = f.bones[this.seite + 'Hand'];
      H.updateWorldMatrix(true, false);
      this.m4.multiplyMatrices(H.matrixWorld, this.rel);
      this.m4.decompose(this.teil.m.position, this.teil.m.quaternion, this.t1);
      this.teil.p.copy(this.teil.m.position);
    }
  }
  bild(dt) {
    const an = this.sichtbar();
    this.g.visible = an;
    if (!an) return;
    if (dt > 0.2) dt = 0.05;
    this.zeit += dt;
    this.pose(dt);
  }
}
