// Ablauf eines Szenen-Kapitels in seinem Fenster der Gesamtübersicht: derselbe Code wie im Kapitel, mit eigenem Arm, eigenen Werkstücken und eigener Uhr.
// Alles hängt an schritt(dt): ohne Zeit steht die Szene still, mitten in der Bewegung, und läuft später genau dort weiter.
import * as THREE from 'three';
import { Fuehrung } from '../fuehrung.js';
import { klemm } from '../hilfe.js';

/** Schilder des Kapitels schreiben hier ins Leere: In den Fenstern steht nur der Name der Szene */
const stumm = () => {
  const el = document.createElement('div');
  el.append(document.createElement('span'));
  return { el };
};

export class Auffuehrung {
  /** kap = Kapitel aus szenen.js · welten = Hallen dieses Fensters in der Reihenfolge, in der das Kapitel sie holt · u = Stelle im Kapitel oder [Start, Ziel, Tempo (1/s)]: pendelt, sobald an einem Ende alles getan ist */
  constructor(A, kap, welten, arm, u) {
    const g = this.g = new THREE.Group();
    g.add(arm);
    this.kap = kap;
    this.pendel = Array.isArray(u) ? { ziel: u[0], enden: u.slice(0, 2), tempo: u[2] } : null;
    this.k = { i: 0, u: this.pendel ? u[0] : u, e: 1, te: 1, poses: kap.kamera };
    this.F = new Fuehrung(arm);
    this.A = Object.create(A, Object.getOwnPropertyDescriptors({
      zeit: 0, akt: 0, person: null, arm, F: this.F,
      B: Object.create(A.B, { S: { value: g } }),
      welten: { bereit: async () => welten },
      schilder: { neu: stumm }
    }));
  }
  /** vor = so viele Sekunden ist die Arbeit schon im Gang, wenn das Fenster zum ersten Mal zu sehen ist */
  async baue(vor) {
    this.o = await this.kap.bau(this.A, this.k);
    this.o.an?.();
    for (let t = 0; t < vor; t += 1 / 30) this.schritt(1 / 30);
    return this;
  }
  schritt(dt) {
    const { A, k, o, F, pendel: P } = this;
    if (P) {
      if (Math.abs(P.ziel - k.u) < 1e-6 && o.fertig()) P.ziel = P.enden[+(P.ziel === P.enden[0])];
      k.u += klemm(P.ziel - k.u, -P.tempo * dt, P.tempo * dt);
    }
    A.zeit += dt;
    o.bild({ x: 0, u: k.u, e: 1, te: 1, aktiv: true, dt, t: A.zeit });
    F.schritt(dt);
  }
}
