// Tobii Pro Glasses 3 auf dem Kopf der Person: dasselbe Gerätemodell wie auf der Bühne, sitzt am Kopfgelenk und macht jede Kopfbewegung mit
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { ladeModell } from '../modell.js';
import { bauU } from '../teile.js';
import { nach, stufe } from '../hilfe.js';
const V = THREE.Vector3;
/** Mitte zwischen den Augen im Gerätemodell (m) · Größe passend zum Kopf der Figur · Sitz: vor, hoch (m) */
const AUGEN = new V(0, 0.027, 0.001), MASS = 0.98, SITZ = new V(0, -0.004, 0.004);
const WEG = new V(0, -0.075, 0.018); // von hier gleitet sie beim Aufsetzen vor die Augen
export class Brille {
  static async lade(A, fig) {
    const bau = bauU(0, 0.05, farbe('akzent'));
    return new Brille(fig, bau, await ladeModell(A.basis + 'geraete/tobii', { bau }));
  }
  constructor(fig, bau, m) {
    this.bau = bau;
    this.m = m;
    this.k = 0;
    this.soll = 0;
    const kopf = fig.bones.Head, auge = ['LEye', 'REye'].map((n) => {
      let b = null;
      fig.group.traverse((o) => {
        if (o.isBone && o.name.replace(/^Bip01[ _]?/, '') === n) b = o;
      });
      return kopf.worldToLocal(b.getWorldPosition(new V()));
    });
    this.ort = auge[0].add(auge[1]).multiplyScalar(0.5).addScaledVector(AUGEN, -MASS).add(SITZ);
    m.scale.setScalar(MASS);
    m.visible = false;
    kopf.add(m);
    this.p = new V();
  }
  /** Mitte des Glases vor dem linken (-1) oder rechten (1) Auge in Weltkoordinaten */
  glas(s, aus) { return this.m.localToWorld(aus.set(s * 0.0315, -0.002, 0.007)); }
  bild(dt) {
    this.k = nach(this.k, this.soll, 3.2, dt);
    if (Math.abs(this.soll - this.k) < 0.002) this.k = this.soll;
    this.m.visible = this.k > 0.01;
    if (!this.m.visible) return;
    this.m.position.copy(this.ort).addScaledVector(WEG, 1 - stufe(this.k, 0.15, 1));
    this.m.getWorldPosition(this.p);
    this.bau.uVon.value = this.p.z - 0.05;
    this.bau.uBis.value = this.p.z + 0.05;
    this.bau.uBau.value = stufe(this.k, 0, 0.7);
  }
}
