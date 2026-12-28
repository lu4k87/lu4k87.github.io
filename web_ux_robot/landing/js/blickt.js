// Übersicht (User 2026-12-28, Vorschau Zeigen:A): Der Arm dreht sich zum Gerät, auf das der Besucher zeigt, und sieht es an. Zeigt er auf nichts, gilt das Gerät, das der Ring links gerade nennt.
import * as THREE from 'three';
import { feder, klemm } from './hilfe.js';
const V = THREE.Vector3, v = new V(), GRENZE = 2.6; // rad: Weiter dreht sich Gelenk 1 nicht, zu Geräten dahinter sieht er über die Schulter
export class Blickt {
  constructor(F) {
    Object.assign(this, { F, a: 0, nah: 0 });
  }
  an() {
    this.a = Math.atan2(this.F.p.y, this.F.p.x);
    this.aV = 0;
  }
  /** ort = Gerät (Welt) · gezeigt = der Besucher zeigt darauf, dann beugt er sich vor */
  bild(ort, gezeigt, dt) {
    const { F } = this;
    feder(this, 'a', klemm(Math.atan2(ort.y, ort.x), -GRENZE, GRENZE), 0.42, dt);
    feder(this, 'nah', gezeigt ? 1 : 0, 0.35, dt);
    const r = 0.21 + 0.1 * this.nah;
    F.folge(v.set(Math.cos(this.a) * r, Math.sin(this.a) * r, 0.34 - 0.08 * this.nah), 0);
    v.copy(ort).setZ(0.1).sub(F.p).normalize();
    F.achse ||= new V(0, 0, -1);
    F.achse.lerp(v, 1 - Math.exp(-dt * 7)).normalize();
  }
}
