// Vorführung des Arms (Würfel umsetzen, in den Geräte-Kapiteln drei Teile in ihre Ausschnitte setzen: schablone.js) und Handsteuerung: liefert die Geschwindigkeit, aus der Sticks, Hände und Tasten ihre Bewegung nehmen
import * as THREE from 'three';
import { klemm, nach } from './hilfe.js';
import { SITZ, START } from './schablone.js';
const V = THREE.Vector3, d = new V(), z = new V(), q = new V();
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
    this.quer = o.quer; // Die Eingabe kennt nur quer und hoch (Zug am Bildschirm): Die Tiefe ergänzt die Schablone
    this.start = { ...(o.start || START) }; // Startplätze im Kapitel mit Ausschnitten; ohne Eintrag sitzt das Teil schon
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
    this.nutzer = this.half = false;
    this.u.set(0, 0, 0);
  }
  /** Alle drei Teile am Start oder schon im Ausschnitt */
  get satz() { return { ...SITZ, ...this.start }; }
  /** So lange nach der letzten Eingabe übernimmt die Vorführung wieder (s): Wer mitten im Auftrag ist, bekommt Zeit */
  geduld() { return !this.half ? 3.2 : this.A.schablone.fehlt().length ? 14 : 24; }
  nah(m = 9) {
    if (this.A.schablone.offen) return this.A.schablone.naechstes(this.A.F.p, !this.A.schablone.fehlt().length || this.A.schablone.sitztUnter(this.A.F.p));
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
  /** Reisehöhe: über der Schablone reicht weniger */
  get reise() { return this.A.schablone.offen ? Math.min(this.hoch, 0.14) : this.hoch; }
  /** Teil holen (t) */
  async hole(t = this.nah(), tempo = this.tempo) {
    const F = this.A.F;
    if (!t || F.teil) return false;
    const p = this.auf(t), o = p.clone().setZ(Math.max(this.reise, p.z + 0.08));
    return F.fahre([...this.hinauf(tempo), { p: o, w: t.w, tempo }, {
      p,
      tempo: tempo * 0.6,
      tu: () => {
        F.greife(t);
        this.greift = 1;
      },
      warte: 0.18
    }, { p: o, tempo: tempo * 0.8 }]);
  }
  /** steht die Spitze tief, geht es zuerst gerade nach oben: nie quer durch andere Teile oder die Kante eines Ausschnitts */
  hinauf(tempo) {
    const p = this.A.F.p;
    return p.z < 0.1 ? [{ p: p.clone().setZ(0.12), tempo }] : [];
  }
  /** gehaltenes Teil ablegen bei [x,y,w,z] */
  async lege([x, y, w = 0, zz = 0], tempo = this.tempo) {
    const F = this.A.F, t = F.teil;
    if (!t) return false;
    const p = new V(x, y, zz + t.h + (zz < 0 ? 0 : 0.002)), o = p.clone().setZ(Math.max(this.reise, p.z + 0.08));
    return F.fahre([...this.hinauf(tempo), { p: o, w: w - (t.dw || 0), tempo }, {
      p,
      tempo: tempo * 0.6,
      tu: () => {
        t.p.set(x, y, zz);
        t.auf = Math.max(0, zz);
        F.loese();
        t.p.z = zz;
        this.greift = 1;
      },
      warte: 0.18
    }, { p: o, tempo: tempo * 0.8 }]);
  }
  /** Greifertaste: unter dem Greifer zupacken oder senkrecht ablegen, nahe am passenden Ausschnitt genau hinein */
  greifer() {
    const F = this.A.F, S = this.A.schablone;
    this.nutzer = this.half = true;
    S.vor = false;
    if (F.teil) {
      const p = F.p, o = S.ablage(F.teil, p.x, p.y, F.w + F.teil.dw);
      return o ? this.lege(o) : Promise.resolve(false);
    }
    return this.hole(this.nah());
  }
  heim() {
    this.nutzer = true;
    return this.A.F.fahre([{ p: new V(0.27, 0, 0.26), w: 0, tempo: this.tempo * 1.2 }]);
  }
  /** u = gewünschte Geschwindigkeit (m/s) der Eingabe oder null · vor: Die Eingabe kommt aus der Vorführung, nicht vom Besucher */
  schritt(dt, u, du = 0, vor = false) {
    const F = this.A.F;
    if (!dt) return;
    this.u.lerp(u || d.set(0, 0, 0), 1 - Math.exp(-dt * 16));
    const will = this.u.length() > 0.0015 || Math.abs(du) > 0.01;
    if (will && !F.stopp) {
      if (F.plan) F.abbruch();
      if (!vor) this.A.beruehrt();
      this.nutzer = true;
      z.copy(F.ziel).addScaledVector(this.u, dt);
      const w = this.A.regie.pose.w + Math.PI;
      this.folge(z, F.zw + du * dt, dt, this.u, this.quer && q.set(Math.sin(w), -Math.cos(w), 0), vor);
      this.warte = 1.2;
    } else if (this.A.selbst(this.geduld()) && !F.plan && !F.stopp && !this.frei) {
      this.nutzer = this.half = false;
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
  /** Der Besucher führt die Spitze zum Ziel p mit Drehung w, die Schablone hilft beim Fügen. u = Geschwindigkeit der Eingabe, ohne u ist p ein Ort */
  folge(p, w, dt, u = null, quer = null, vor = false) {
    const { F, regie, schablone: S } = this.A;
    if (!vor) {
      this.half = regie.eilt = true;
      S.vor = false;
    }
    F.folge(p, S.fuehre(p, w, { u, dt, quer }));
  }
  /** Vorführung im Kapitel mit Ausschnitten: ein Teil nach dem anderen einsetzen, danach von vorn */
  async setzeEin() {
    const { F, schablone: S, teile: T } = this.A, n = F.teil ? S.name.get(F.teil) : S.fehlt()[0];
    S.vor = true;
    if (!n) return S.zurueck(this.start);
    if (!F.teil && (T[n].wohin || T[n].da < 0.5)) return;
    if ((F.teil || await this.hole(T[n])) && S.vor && F.teil === T[n] && await this.lege(SITZ[n]) && !S.fehlt().length) this.warte = 2.8;
  }
  weiter() {
    const F = this.A.F;
    if (this.A.schablone.offen) return this.setzeEin();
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
