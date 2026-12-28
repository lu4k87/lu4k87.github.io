// Führung der Greiferspitze: folgen (Handsteuerung), fahren (geplante Strecke), greifen, halten
import * as THREE from 'three';
import { ik, ikFrei, ikLage } from './arm.js';
import { klemm, sanft, winkelnah } from './hilfe.js';
const V = THREE.Vector3;
export const HEIM = new V(0.27, 0, 0.26);
const UNTEN = new V(0, 0, -1);
export class Fuehrung {
  constructor(arm) {
    this.arm = arm;
    this.p = HEIM.clone();
    this.ziel = HEIM.clone();
    this.w = 0;
    this.zw = 0;
    this.q = ik(this.p, [0, 0.2, 0.9, 0, 0.7, 0], 0);
    for (let i = 0; i < 6; i++) this.q = ik(this.p, this.q, 0);
    this.tempo = 0.3;
    this.faktor = 1;
    this.plan = null;
    this.stopp = false;
    this.teil = null;
    this.v = 0;
    this.achse = null;
    this.a = new V(0, 0, -1);
    this.traege = 0.05;
    this.alt = this.p.clone();
    arm.stelle(this.q);
  }
  /** in den erreichbaren Bereich ziehen; Bodenschutz berücksichtigt das getragene Teil */
  klemme(p) {
    const r = Math.hypot(p.x, p.y) || 1e-6, n = klemm(r, 0.15, 0.415);
    p.x *= n / r;
    p.y *= n / r;
    const a = Math.atan2(p.y, p.x), g = 2.7;
    if (Math.abs(a) > g) {
      const b = Math.sign(a) * g;
      p.x = Math.cos(b) * n;
      p.y = Math.sin(b) * n;
    }
    p.z = klemm(
      p.z,
      this.unten ?? (this.teil ? this.teil.h + 0.002 : 0.006),
      Math.min(0.5, 0.12 + Math.sqrt(Math.max(0, 0.189 - n * n)))
    );
    return p;
  }
  folge(p, w) {
    this.abbruch();
    this.ziel.copy(this.klemme(p));
    if (w != null) this.zw = w;
  }
  /** liste: {p, w, tempo, bogen, warte, tu, eben = gleichmäßig statt an- und auslaufen} nacheinander; Zusage = true, wenn alles gefahren wurde */
  fahre(liste, tempo) {
    this.abbruch();
    return new Promise((ok) => {
      this.plan = { liste: liste.map((s) => ({ ...s, p: s.p && s.p.clone() })), i: 0, ok, tempo };
    });
  }
  abbruch() {
    const p = this.plan;
    if (p) {
      this.plan = null;
      this.ziel.copy(this.p);
      p.ok(false);
    }
  }
  /** Kapitel, die Winkel zeigen: volle Umdrehungen vergessen, sonst zählt J1 über die ganze Seite weiter (gesehen: 756°). Gibt je Gelenk den Versatz zurück; der Arm steht danach genauso da */
  entwirre() {
    const um = this.q.map((w, i) => (i % 5 && i !== 3 ? 0 : winkelnah(w, 0) - w)), w = winkelnah(this.w, 0) - this.w;
    this.q = this.q.map((x, i) => x + um[i]);
    this.w += w;
    this.zw += w;
    if (this.teil) this.teil.dw -= w;
    return um;
  }
  greife(t) {
    if (this.teil || !t) return;
    this.teil = t;
    t.los = false;
    t.dw = t.w - this.w;
  }
  loese() {
    const t = this.teil;
    if (!t) return;
    this.teil = null;
    t.los = true;
    t.w = this.w + t.dw;
  }
  schritt(dt) {
    if (this.eigen && dt) {
      const q = this.eigen(dt, this.q);
      if (q) {
        this.q = q;
        this.arm.stelle(q);
        this.v += (this.arm.spitze.distanceTo(this.alt) / Math.max(dt, 1e-3) - this.v) * Math.min(1, dt * 12);
        this.alt.copy(this.arm.spitze);
        this.p.copy(this.arm.spitze);
        this.ziel.copy(this.p);
        this.w = this.zw;
        return;
      }
    }
    if (this.stopp) {
      this.v = 0;
      return;
    }
    const P = this.plan;
    if (P) {
      const s = P.liste[P.i];
      if (s.a === undefined) {
        s.a = this.ziel.clone();
        s.wa = this.zw;
        s.p ||= s.a.clone();
        s.w = s.w == null ? s.wa : winkelnah(s.w, s.wa);
        const l = Math.max(s.a.distanceTo(s.p), Math.abs(s.w - s.wa) * 0.12);
        s.T ||= l < 1e-4 ? 0.001 : Math.max(0.3, 1.75 * l / (s.tempo || P.tempo || this.tempo));
        s.t = 0;
        s.z = 0;
      }
      s.t += dt * this.faktor;
      const x = klemm(s.t / s.T), k = s.eben ? x : sanft(x);
      if (s.bahn) s.bahn(k, this.ziel);
      else this.ziel.lerpVectors(s.a, s.p, k);
      if (s.bogen) this.ziel.z += Math.sin(Math.PI * k) * s.bogen;
      this.zw = s.wa + (s.w - s.wa) * k;
      if (s.achse) {
        this.achse ||= new V(0, 0, -1);
        s.aa ||= this.achse.clone();
        this.achse.lerpVectors(s.aa, s.achse, k).normalize();
      }
      if (s.t >= s.T && this.p.distanceTo(this.ziel) < 0.006) {
        if (!s.fertig) {
          s.fertig = true;
          s.tu?.();
        }
        s.z += dt * this.faktor;
        if (s.z >= (s.warte || 0) && this.plan === P) {
          P.i++;
          if (P.i >= P.liste.length) {
            this.plan = null;
            P.ok(true);
          }
        }
      }
    }
    const k = 1 - Math.exp(-dt / this.traege);
    this.p.lerp(this.ziel, k);
    this.w += (this.zw - this.w) * k;
    /* Kommt der Greifer schräg aus einem Kapitel, richtet er sich weich auf statt in einem Bild */
    const schraeg = !this.achse && this.arm.achse.z > -0.999996;
    if (schraeg) this.q = ikLage(this.p, this.a.copy(this.arm.achse).lerp(UNTEN, 1 - Math.exp(-dt * 6)).normalize(), this.q, this.w);
    else this.q = this.achse ? ikFrei(this.p, this.achse, this.q, 12) : ik(this.p, this.q, this.w);
    /* Gelenk 1, 4 und 6 drehen weiter statt zurück; ganze Umdrehungen zählen nicht, sonst stünden dort über 1000 Grad */
    for (const i of [0, 3, 5]) if (Math.abs(this.q[i]) > 3.6) this.q[i] -= Math.sign(this.q[i]) * Math.PI * 2;
    this.arm.stelle(this.q);
    this.v += (this.p.distanceTo(this.alt) / Math.max(dt, 1e-3) - this.v) * Math.min(1, dt * 12);
    this.alt.copy(this.p);
    const t = this.teil;
    if (t) {
      t.m.position.copy(this.arm.spitze);
      t.m.position.z -= t.h;
      t.w = this.w + t.dw;
      t.m.rotation.z = t.w;
      t.p.copy(t.m.position);
    }
  }
}
