// Mixed Reality (User 2026-12-28, Vorschau Brille:A): Der Besucher führt die Brille mit der Maus über den Arm, Hinweise gibt es nur im Glas
import * as THREE from 'three';
import { RUHIG, feder, klemm } from './hilfe.js';
const V = THREE.Vector3, v = new V(), PAUSE = 5; // s ohne Besucher, dann wandert sie wieder von selbst
export class Brille {
  constructor(A, k) {
    Object.assign(this, { A, x: 0, y: 0, mitte: new V(), mitgemacht: false, zuletzt: -PAUSE, seit: 0 });
    /* Finger und Tastatur greifen die Mitte der Brille; mit der Maus reicht Zeigen */
    A.griffe.neu({
      kap: k,
      name: ['Brille bewegen', 'Move the glasses'],
      art: 'leer stumm',
      mass: 150,
      ort: () => this.mitte,
      beginn: () => { this.ab = [this.x, this.y]; },
      zieh: (dx, dy) => this.nach(this.ab[0] + dx, this.ab[1] + dy),
      taste: (x, y) => { this.taste = x || y ? [x, -y] : null; }
    });
  }
  /** Kapitel beginnt: Ein Zeiger, der noch vom Blättern dort liegt, führt nichts */
  an() { this.seit = this.A.zeit; }
  /** Der Besucher führt sie zum Bildpunkt x, y */
  nach(x, y) {
    const { frei: f } = this.A.regie;
    this.x = klemm(x, f.x + 60, f.x + f.w - 60);
    this.y = klemm(y, 90, f.y + f.h - 40);
    this.mitgemacht = true;
    this.zuletzt = this.A.zeit;
  }
  /** Richtung vom Auge durch die Mitte der Brille. Ohne Besucher wandert sie vom Sockel zum Greifer und zurück */
  strahl(aus, dt) {
    const { A } = this, m = A.maus, R = A.regie, g = this.taste;
    if (m.da && !m.auf && m.ex > R.frei.x && m.ey < R.Hv - 150 && m.t > Math.max(this.zuletzt, this.seit)) this.nach(m.ex, m.ey);
    if (g) this.nach(this.x + g[0] * dt * 420, this.y + g[1] * dt * 420);
    if (this.wx == null || A.zeit - this.zuletzt > PAUSE) {
      const { x, y } = A.griffe.px(v.set(0.02, 0, 0.16)), b = A.griffe.px(v.copy(A.F.p).setZ(A.F.p.z * 0.5 + 0.05)), s = RUHIG ? 0.8 : 0.5 - 0.5 * Math.cos(A.zeit * 0.55);
      this.x = x + (b.x - x) * s;
      this.y = y + (b.y - y) * s;
    }
    this.wx ??= this.x;
    this.wy ??= this.y;
    feder(this, 'wx', this.x, 0.16, dt);
    feder(this, 'wy', this.y, 0.16, dt);
    return aus.set(this.wx / innerWidth * 2 - 1, 1 - this.wy / R.Hv * 2, 0.5).unproject(A.B.K).sub(A.B.K.position).normalize();
  }
}
