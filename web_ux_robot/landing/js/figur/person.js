// Person im Labor: die HCI-Figur aus UX Robot (Gesicht, Blick unverändert), Gang und Stehen aus echten Bewegungsaufnahmen (bewegung.js, gang.js), mit einfachen Aufträgen: gehen, ansehen, sprechen, zeigen, Hand hinhalten, Teil nehmen
import * as THREE from 'three';
import { loadHciFigure } from './hci_figure.js';
import { createHciGaze } from './hci_gaze.js';
import { bewegung } from './bewegung.js';
import { Gang, umweg, winkel } from './gang.js';
import { unterarme } from './unterarm.js';
import { GRIFFE, greife } from './griffe.js';
import { klemm, RUHIG } from '../hilfe.js';
const V = THREE.Vector3, sm = (x) => {
  const c = klemm(x);
  return c * c * (3 - 2 * c);
};
export const BODEN = -0.754, PLATZ = { x: 0.30, y: 0.66, yaw: 0 };
const TEMPO = 0.9, HEBT = 0.065, TISCH = { x: 0, y: 0, r: 0.54 }; // HEBT = FOOT_LIFT in hci_human.js, TISCH = runder Tisch um den Roboter
let lauf = null;
/** einmal laden, danach dieselbe Person */
export const person = (A) => (lauf ||= loadHciFigure(undefined, A.B.R).then(async (f) => (A.person = new Person(A, f, await bewegung(f)))));
/** Buchstabe → Lippenform der Figur; was fehlt (h, Satzzeichen), lässt den Mund, wie er ist */
const LIPPE = Object.fromEntries(
  Object.entries({ aa: 'a', E: 'eä', I: 'ijy', O: 'oö', U: 'uü', PP: 'mbp', FF: 'fvw', DD: 'dt', nn: 'nl', SS: 'szßc', RR: 'r', kk: 'kgqx' })
    .flatMap(([n, z]) => [...z].map((c) => [c, n]))
);
/** gezogen kommt sie dem runden Tisch nicht näher als mit dem Bauch an die Kante */
const vorTisch = (z) => {
  const r = Math.hypot(z.x, z.y), R = TISCH.r + 0.14;
  if (r < R && r > 0.01) {
    z.x *= R / r;
    z.y *= R / r;
  }
};
const HAND = { palme: { f: [0, -1, 0.04], h: [0, 0, 1], c: 0.16 }, rein: { f: [0, -1, -0.3], h: [0, 0, -1], c: 0.2 } };
export class Person {
  constructor(A, fig, beweg) {
    this.A = A;
    this.beweg = beweg;
    this.fig = fig;
    this.g = new THREE.Group();
    this.g.name = 'person';
    this.g.add(fig.group);
    this.unterarme = unterarme(fig.group);
    A.B.S.add(this.g);
    this.g.visible = false;
    const u = (n) => fig.bones.RightFoot.worldToLocal(fig.bones[n].getWorldPosition(new V())); // Ballen gegen Knöchel, Ruhelage
    fig.reset();
    fig.group.updateMatrixWorld(true);
    const b = u('RightToeBase');
    this.gang = new Gang(fig.footOff, [-b.y, -b.z], beweg.kurve);
    this.gang.setze(PLATZ);
    this.hindernis = { tisch: TISCH }; // was ihr im Weg steht: Kreis oder Rechteck, siehe umweg()
    this.weg = null;
    this.zeit = 0;
    this.blick = createHciGaze();
    this.zielBlick = null;
    this.beuge = 0;
    this.beugeSoll = 0;
    this.r = 0;
    this.i = 0;
    this.zug = null;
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
            pol: new V(0, 0, -1),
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
    this.e = new V();
    this.armlang = [fig.bones.RightForeArm.position.length(), fig.bones.RightHand.position.length()];
    fig.face.smile = 0.42;
    this.pose(0);
  }
  /** Ort und Blickrichtung des Körpers */
  get k() { return this.gang.z; }
  get geht() { return this.gang.g > 0.25; }
  stelle(x, y, yaw = 0) {
    this.halt();
    this.gang.setze({ x, y, yaw });
  }
  /** Auftrag „gehen“ abbrechen; sie bleibt, wo sie ist, und setzt den Schritt zu Ende */
  halt() {
    const w = this.weg;
    this.weg = null;
    w?.ok(false);
  }
  /** zu Fuß an einen Ort, um Tisch und andere Hindernisse herum; Zusage true, wenn sie angekommen ist. Sieht sie niemand, steht sie gleich dort */
  geh(x, y, yaw = 0, v = TEMPO) {
    this.halt();
    this.zug = null;
    const { k } = this;
    if (!this.g.visible) this.stelle(x, y, yaw);
    if (Math.hypot(x - k.x, y - k.y) < 0.02 && Math.abs(winkel(k.yaw, yaw)) < 0.05 && !this.gang.aktiv) return Promise.resolve(true);
    this.gang.los({ weg: umweg([k.x, k.y], [x, y], Object.values(this.hindernis).filter(Boolean)), yaw, tempo: v });
    return new Promise((ok) => { this.weg = { ok }; });
  }
  /** Auftrag „gehen“ erfüllt */
  ankunft() {
    const w = this.weg, { weg, yaw } = this.gang.ziel, [x, y] = weg.at(-1);
    this.weg = null;
    if (!this.g.visible) this.gang.setze({ x, y, yaw });
    w.ok(true);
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
    if (this.zug) {
      const { x, y, yaw = 0 } = this.zug, Z = this.gang.ziel;
      if (Z?.zug) {
        Z.weg[0] = [x, y];
        Z.yaw = yaw;
      } else this.gang.los({ weg: [[x, y]], yaw, tempo: 1.1, zug: true, grenze: vorTisch });
    }
    const vorher = { x: k.x, y: k.y, yaw: k.yaw }, da = this.gang.tick(dt), g = this.gang.g, feet = this.gang.fuesse;
    for (const s in feet) feet[s].lift = feet[s].dz / HEBT;
    f.reset();
    f.place(k.x, k.y, BODEN, k.yaw);
    this.beweg.setze(RUHIG ? 0 : this.zeit, this.gang.phase, g * this.gang.schwung);
    for (const s of ['Right', 'Left']) f.curl(s, 0.28 + 0.1 * g);
    this.beuge += (this.beugeSoll - this.beuge) * (1 - Math.exp(-dt * 3.2));
    if (this.beuge > 0.002) f.lean(this.beuge);
    f.legs(feet, g * 0.2); // Knie fast gestreckt wie in der Aufnahme
    for (const s in feet) f.bones[s + 'ToeBase'].rotation.x = -feet[s].zeh; // Zehen bleiben beim Abrollen auf dem Boden
    const z = typeof this.zielBlick === 'function' ? this.zielBlick() : this.zielBlick,
      zu = z && z === this.A.regie?.auge ? 1 : 0,
      ge = 1 - Math.exp(-dt * 2.6);
    f.face.smile += ((zu ? 0.78 : 0.5) - f.face.smile) * ge;
    f.face.brow += ((zu ? 0.22 : 0.04) - f.face.brow) * ge;
    this.blick.aim(z && !(g > 0.4 && Math.abs(winkel(k.yaw, Math.atan2(z.x - k.x, k.y - z.y))) > 0.9) ? z : null); // im Gehen schaut sie nach vorn, nicht über die Schulter
    this.blick.step(dt);
    const { eyes, head, body } = this.blick.parts;
    f.look(head.pos, head.w, body.pos, body.w);
    this.zu = klemm(this.zu + (this.teil && !this.auf ? dt : -dt) / 0.55);
    const c = Math.cos(k.yaw), s = Math.sin(k.yaw), dreh = (v) => v.set(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
    for (const seite of ['Right', 'Left']) {
      const a = this.a[seite];
      const soll = a.soll && !this.weg && !this.geht ? 1 : 0; // erst ankommen, dann zeigen oder greifen
      a.w = klemm(a.w + Math.sign(soll - a.w) * dt / (soll ? 1.05 : this.geht ? 0.6 : 1.2));
      if (Math.abs(soll - a.w) < 0.004) a.w = soll;
      if (soll && !a.war) { // die Hand beginnt dort, wo sie gerade hängt
        f.pos(seite + 'Hand', a.p);
        a.v.set(0, 0, 0);
      }
      a.neu = soll && !a.war;
      a.war = a.w > 0;
      if (a.w <= 0) continue;
      const q = typeof a.quelle === 'function' ? a.quelle() : a.quelle,
        pol = dreh(this.t3.copy(this.pol[seite])).clone();
      if (!soll) { // Hand geht mit dem Körper mit, statt an der alten Stelle in der Luft zu bleiben
        const w = winkel(vorher.yaw, k.yaw), cw = Math.cos(w), sw = Math.sin(w);
        for (const p of [a.p, a.ziel]) {
          const x = p.x - vorher.x, y = p.y - vorher.y;
          p.set(k.x + x * cw - y * sw, k.y + x * sw + y * cw, p.z);
        }
      }
      if (q && soll) {
        if (a.art === 'zeig') {
          /* Der Ellbogen führt: fernes Ziel → fast gestreckter Arm, nahes → Oberarm hängt; Unterarm, Hand und Finger liegen in einer Linie zum Ziel */
          const [ober, unter] = this.armlang, S = f.pos(seite + 'Arm', this.t1), d = this.t2.copy(q).sub(S), t = klemm((d.length() - 0.4) / 0.65, 0.12, 0.92);
          d.normalize().multiplyScalar(t).addScaledVector(dreh(this.e.set(seite === 'Right' ? -0.25 : 0.25, 0.1, -1)), 1 - t).normalize();
          a.pol.lerp(d, a.neu ? 1 : 1 - Math.exp(-dt * 7));
          S.addScaledVector(d, ober);
          a.f.copy(q).sub(S).normalize();
          a.ziel.copy(S).addScaledVector(a.f, unter);
          pol.normalize().lerp(a.pol, sm(a.w) ** 2); // beim Heben bleibt der Ellbogen unten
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
    if (da && this.weg) this.ankunft();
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
    if (!an) {
      if (this.weg) this.ankunft(); // gerade nicht zu sehen: Sie steht schon dort
      return;
    }
    if (dt > 0.2) dt = 0.05;
    this.zeit += dt;
    this.pose(dt);
  }
}
