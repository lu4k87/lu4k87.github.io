// Vorführung des Arms (Würfel umsetzen) und Handsteuerung: liefert die Geschwindigkeit, aus der Sticks, Hände und Tasten ihre Bewegung nehmen
import * as THREE from 'three';
import { klemm, nach } from './hilfe.js';
const V = THREE.Vector3, d = new V(), z = new V();
export const ORTE = [[0.30, -0.14, 0.2], [0.24, 0.20, 0.9]];
export class Ablauf {
  constructor(A, o = {}) {
    this.A = A;
    this.orte = o.orte || ORTE;
    this.tempo = o.tempo || 0.24;
    this.hoch = o.hoch || 0.2;
    this.pause = o.pause ?? 0.9;
    this.v = new V();
    this.alt = new V();
    this.dw = 0;
    this.altw = 0;
    this.greift = 0;
    this.warte = 0.5;
    this.nutzer = false;
    this.frei = o.frei;
    this.u = new V();
  }
  get teile() {
    const [x, y, w] = this.orte[0];
    return { blau: [x, y, w] };
  }
  an() {
    this.warte = 0.7;
    this.v.set(0, 0, 0);
    this.alt.copy(this.A.F.ziel);
    this.altw = this.A.F.zw;
    this.lauf = null;
    this.nutzer = false;
    this.u.set(0, 0, 0);
  }
  nah(m = 9) {
    let b = null, e = m;
    for (const t of Object.values(this.A.teile)) if (t.da > 0.5 && t !== this.A.F.teil) {
      const l = Math.hypot(t.p.x - this.A.F.p.x, t.p.y - this.A.F.p.y);
      if (l < e) {
        e = l;
        b = t;
      }
    }
    return b;
  }
  auf(t) { return new V(t.p.x, t.p.y, t.p.z + t.h + 0.001); }
  /** Teil holen (t) */
  async hole(t = this.nah(), tempo = this.tempo) {
    const F = this.A.F;
    if (!t || F.teil) return false;
    const p = this.auf(t), o = p.clone().setZ(Math.max(this.hoch, p.z + 0.08));
    return F.fahre([{ p: o, w: t.w, tempo }, {
      p,
      tempo: tempo * 0.6,
      tu: () => {
        F.greife(t);
        this.greift = 1;
      },
      warte: 0.18
    }, { p: o, tempo: tempo * 0.8 }]);
  }
  /** gehaltenes Teil ablegen bei [x,y,w,z] */
  async lege([x, y, w = 0, zz = 0], tempo = this.tempo) {
    const F = this.A.F, t = F.teil;
    if (!t) return false;
    const p = new V(x, y, zz + t.h + 0.002), o = p.clone().setZ(Math.max(this.hoch, p.z + 0.08));
    return F.fahre([{ p: o, w: w - (t.dw || 0), tempo }, {
      p,
      tempo: tempo * 0.6,
      tu: () => {
        t.p.set(x, y, zz);
        F.loese();
        t.p.z = zz;
        this.greift = 1;
      },
      warte: 0.18
    }, { p: o, tempo: tempo * 0.8 }]);
  }
  /** Greifertaste: unter dem Greifer zupacken oder senkrecht ablegen */
  greifer() {
    const F = this.A.F;
    this.nutzer = true;
    if (F.teil) {
      const p = F.p;
      return this.lege([p.x, p.y, F.w + F.teil.dw, 0]);
    }
    return this.hole(this.nah());
  }
  heim() {
    this.nutzer = true;
    return this.A.F.fahre([{ p: new V(0.27, 0, 0.26), w: 0, tempo: this.tempo * 1.2 }]);
  }
  /** u = gewünschte Geschwindigkeit (m/s) der Eingabe oder null */
  schritt(dt, u, du = 0) {
    const F = this.A.F;
    if (!dt) return;
    this.u.lerp(u || d.set(0, 0, 0), 1 - Math.exp(-dt * 16));
    const will = this.u.length() > 0.0015 || Math.abs(du) > 0.01;
    if (will && !F.stopp) {
      if (F.plan) F.abbruch();
      this.A.beruehrt();
      this.nutzer = true;
      z.copy(F.ziel).addScaledVector(this.u, dt);
      F.folge(z, F.zw + du * dt);
      this.warte = 1.2;
    } else if (this.A.selbst(3.2) && !F.plan && !F.stopp && !this.frei) {
      this.nutzer = false;
      this.warte -= dt;
      if (this.warte <= 0) {
        this.warte = this.pause;
        this.weiter();
      }
    }
    d.copy(F.ziel).sub(this.alt).divideScalar(Math.max(dt, 1e-3));
    if (d.length() > 1.5) d.set(0, 0, 0);
    this.v.lerp(d, 1 - Math.exp(-dt * 14));
    this.alt.copy(F.ziel);
    this.dw = nach(this.dw, (F.zw - this.altw) / Math.max(dt, 1e-3), 14, dt);
    this.altw = F.zw;
    this.greift = Math.max(0, this.greift - dt * 2.6);
    const s = this.v.length();
    this.A.fluss.strom(s > 0.012 ? 1 : 0);
  }
  weiter() {
    const F = this.A.F;
    if (F.teil) {
      const o = this.orte, a = this.zuletzt || 0;
      this.zuletzt = 1 - a;
      return this.lege(o[1 - a]);
    }
    const t = this.A.teile[this.wer || 'blau'];
    if (t.da < 0.5) return;
    let n = 0, m = 9;
    this.orte.forEach((o, i) => {
      const l = Math.hypot(o[0] - t.p.x, o[1] - t.p.y);
      if (l < m) {
        m = l;
        n = i;
      }
    });
    this.zuletzt = n;
    return this.hole(t).then((ok) => {
      if (ok && !this.nutzer) {
        this.zuletzt = 1 - n;
        this.lege(this.orte[1 - n]);
      }
    });
  }
  /** Stärke der Eingabe je Achse −1…1 */
  achse(max = 0.24) {
    return {
      x: klemm(this.v.x / max, -1, 1),
      y: klemm(this.v.y / max, -1, 1),
      z: klemm(this.v.z / max, -1, 1),
      w: klemm(this.dw / 1.6, -1, 1)
    };
  }
}
