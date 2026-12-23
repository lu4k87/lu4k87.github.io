// Scroll-Regie: Abschnitte → Stand je Kapitel, weiche Kamerafahrt, Drehung des Rings
import * as THREE from 'three';
import { klemm, anteil, sanft, stufe, misch, nach, rad, winkelnah, RUHIG } from './hilfe.js';
const V = THREE.Vector3;
/** Kameralage: c Ort · t Ziel · f Bildwinkel° · b Unschärfe · fo Schärfeabstand (sonst bis Ziel) · v Versatz im Bild (Anteil der freien Fläche) · vs zusätzlicher Versatz quer, nur wenn der Text unter der Bühne läuft · s weiter aufziehen, wenn der Text unter der Bühne läuft (Kapitel: schmal) */
const lage = (o) => {
  const [x, y, z] = o.c, [a, b, c] = o.t;
  return {
    r: Math.hypot(x - a, y - b),
    w: Math.atan2(y - b, x - a),
    z: z - c,
    t: [a, b, c],
    f: o.f || 28,
    b: o.b || 0,
    fo: o.fo || Math.hypot(x - a, y - b, z - c),
    v: o.v || [0, 0],
    vs: o.vs || 0,
    s: o.s || 1,
    hub: o.hub,
    ring: o.ring
  };
};
const mischLage = (A, B, k) => {
  const wb = winkelnah(B.w, A.w), m = (a, b) => misch(a, b, k);
  return {
    r: m(A.r, B.r),
    w: m(A.w, wb),
    z: m(A.z, B.z),
    t: A.t.map((x, i) => m(x, B.t[i])),
    f: m(A.f, B.f),
    b: m(A.b, B.b),
    fo: m(A.fo, B.fo),
    v: [m(A.v[0], B.v[0]), m(A.v[1], B.v[1])],
    vs: m(A.vs, B.vs),
    s: m(A.s, B.s)
  };
};
export class Regie {
  constructor(A, kap) {
    this.A = A;
    this.kap = kap;
    this.g = 0;
    this.aktiv = -1;
    this.mx = this.my = 0;
    this.dreh = this.neig = this.dSoll = this.nSoll = 0;
    this.lage = null;
    for (const k of kap) k.poses = (k.kamera || []).map((o) => lage({ s: k.schmal, ...o }));
    this.messen();
    this.g = this.soll();
  }
  /** Maße in Bildschirmhöhen; breit = haftender Text neben der Bühne, schmal = Text läuft unter der festen Bühne durch */
  messen() {
    const E = this.kap.map((k) => k.el),
      quer = this.quer = getComputedStyle(E[0]).getPropertyValue('--lage').trim() !== 'hoch',
      n = E.length,
      bu = document.querySelector('.buehne'),
      kopf = document.querySelector('.kopf').offsetHeight,
      b = innerWidth;
    this.Hv = bu.offsetHeight;
    this.H = quer ? this.Hv : innerHeight;
    const H = this.H, vor = quer ? 0 : this.Hv + H * 0.2;
    this.anfang = E[0].offsetTop - (quer ? 0 : this.Hv);
    this.kap.forEach((k, i) => {
      k.s = i ? (E[i].offsetTop - vor - this.anfang) / H : 0;
    });
    this.ende = quer
      ? this.kap[n - 1].s + E[n - 1].offsetHeight / H - 1
      : Math.max(this.kap[n - 1].s + 0.3, (document.documentElement.scrollHeight - innerHeight - this.anfang) / H);
    this.kap.forEach((k, i) => {
      k.L = (i < n - 1 ? this.kap[i + 1].s : this.ende) - k.s;
      k.xa = i ? 0.17 : 0;
      k.xb = i < n - 1 ? Math.max(k.xa + 0.05, k.L - (quer ? 0.25 : 0.16)) : Math.max(k.L, 0.3);
    });
    this.weg = quer ? [0.34, 0.17] : [0.26, 0.1];
    this.her = quer ? 0.26 : 0.17;
    this.ringVor = quer ? 0.3 : 0.18; /* schmal: Gerät bleibt, solange seine Tasten im Bild sind */
    const hd = document.querySelector('.werte'), hr = quer && hd ? hd.getBoundingClientRect() : null;
    this.hud = hr?.width ? { x: hr.left, y: hr.top, w: hr.width } : null;
    const r = E[1].querySelector('.text').getBoundingClientRect(),
      leiste = document.querySelector('.leiste'),
      lb = leiste && leiste.offsetWidth ? 52 : 0;
    const luft = Math.max(20, b * 0.022), li = r.right + luft; // Abstand Text – Gerät
    this.kopf = kopf;
    this.frei = quer
      ? { x: li, y: kopf * 0.4, w: b - li - lb, h: H - kopf * 0.4 }
      : { x: 0, y: kopf * 0.8, w: b, h: this.Hv - kopf * 0.8 };
    this.spalten();
  }
  /** Breit: Wie weit ragt ein Text über das Fenster hinaus? */
  spalten() {
    for (const k of this.kap) {
      const t = k.text ||= k.el.querySelector('.text'), h = t.parentElement;
      k.ueber = 0;
      if (this.quer) {
        const c = getComputedStyle(h);
        k.oben = parseFloat(c.paddingTop);
        k.unten = this.Hv - parseFloat(c.paddingBottom);
        const u = Math.ceil(t.offsetHeight - k.unten + k.oben);
        k.ueber = u > 2 ? u : 0;
      }
      h.classList.toggle('lang', k.ueber > 0);
    }
  }
  /** Ein zu hoher Text fährt mit dem Scrollen nach oben; k.hol = Element, das im Bild bleibt (Tastaturfokus, eigene Rückfrage) */
  pan(k, dt) {
    if (!k.ueber) return 0;
    const w = k.xb - k.xa, p = k.ueber * anteil(k.x, k.xa + w * 0.14, k.xa + w * 0.84), h = k.hol;
    let z = 0;
    if (h?.isConnected && h.offsetParent) {
      const r = h.getBoundingClientRect(), y = k.oben + r.top - k.text.getBoundingClientRect().top;
      z = klemm(Math.min(Math.max(p, y + r.height + 12 - k.unten), y - 12 - k.oben), 0, k.ueber) - p;
    }
    k.zug = RUHIG || this.A.pause || (h && h !== k.frage) ? z : nach(k.zug || 0, z, 10, dt);
    return klemm(p + k.zug, 0, k.ueber);
  }
  /** Kameralagen eines Kapitels ersetzen (Prüfwerkzeug) */
  stell(id, L) { this.kap.find((k) => k.id === id).poses = L.map(lage); }
  soll() { return klemm((scrollY - this.anfang) / this.H, 0, this.ende); }
  /** Scrollhöhe, an der Kapitel i ruhig steht */
  ruhe(i, u = 0.12) {
    const k = this.kap[i];
    return this.anfang + (k.s + (i ? misch(Math.max(k.xa, 0.22), k.xb - 0.08, u) : 0)) * this.H;
  }
  poseVon(k, u) {
    const P = typeof k.o?.kamera === 'function' ? null : k.poses;
    if (!P.length) return null;
    if (P.length === 1) return P[0];
    const x = klemm(u) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x));
    return mischLage(P[i], P[i + 1], P.length > 2 ? stufe(x - i, 0, 1) : x - i);
  }
  schritt(dt) {
    const alt = this.g, z = this.soll();
    this.g = RUHIG ? z : Math.abs(z - this.g) > 3 ? z : nach(this.g, z, 9, dt);
    if (Math.abs(z - this.g) < 0.0004) this.g = z;
    const g = this.g;
    let akt = 0;
    if (!this.zieht) {
      const f = Math.exp(-Math.min(1, Math.abs(g - alt)) * 5);
      this.dSoll *= f;
      this.nSoll *= f;
    }
    const D = this.kap[this.akt]?.dreh ?? 0.9;
    this.dSoll = klemm(this.dSoll, -D, D);
    this.nSoll = klemm(this.nSoll, -D * 0.4, D * 0.4);
    this.kap.forEach((k, i) => {
      const x = g - k.s, letzt = i === this.kap.length - 1;
      k.x = x;
      k.u = anteil(x, k.xa, k.xb);
      if (x >= -0.03) akt = i;
      k.te = (i ? stufe(x, 0.03, 0.2) : 1) * (letzt ? 1 : 1 - stufe(x, k.L - this.weg[0], k.L - this.weg[1]));
      k.e = (i ? stufe(x, -this.her, 0.16) : 1) * (letzt ? 1 : 1 - stufe(x, k.L - this.her, k.L + 0.16));
      if (RUHIG) {
        k.u = k.ruhe ?? 0.5;
        k.te = i === akt && x >= -0.03 && (letzt || x < k.L - 0.03) ? 1 : 0;
        k.e = k.te;
      }
    });
    this.akt = akt;
  }
  /** Um wie viele Pixel das Bild nach rechts muss, damit kein Gerät in die Textspalte ragt (Kapitel-Feld rand = Zusatz als Anteil der freien Breite) */
  abstand(cam, W) {
    const F = this.frei, p = this.hp ||= new V();
    let s = 0;
    for (const k of this.kap) {
      const a = k.vorn;
      if (!a?.punkte || k.te < 0.01) continue;
      let l = Infinity;
      for (const { kind, E } of a.punkte)
        if (kind.visible)
          for (const q of E) l = Math.min(l, (p.copy(q).applyMatrix4(kind.matrixWorld).project(cam).x * 0.5 + 0.5) * W);
      s = Math.max(s, k.te * klemm(F.x + (k.rand || 0) * F.w - l, 0, W * 0.12));
    }
    return s;
  }
  /** Standort der Kamera: Pose P, vom Nutzer um d gedreht und um n geneigt */
  ort(P, d, n, p) {
    const w = P.w - this.mx * 0.045 + d,
      zz = P.z + this.my * 0.045 * P.r,
      L = Math.hypot(P.r, zz),
      h = Math.atan2(zz, P.r),
      hh = n ? klemm(h + n, Math.min(h, 0.06), Math.max(h, 1.35)) : h,
      rr = L * Math.cos(hh);
    return p.set(P.t[0] + Math.cos(w) * rr, P.t[1] + Math.sin(w) * rr, P.t[2] + L * Math.sin(hh));
  }
  /** Drehung an den Wänden der Szene begrenzen; k.raum = [x0, x1, y0, y1, z1] in den Koordinaten von k.raumIn (bewegte Halle) oder der Welt */
  imRaum(P) {
    const k = this.kap[this.akt], b = k?.raum;
    if (!b || !k.o || (Math.abs(this.dreh) < 1e-3 && Math.abs(this.neig) < 1e-3)) return;
    const q = this.rq ||= new V(), ort = (d, n) => {
      this.ort(P, d, n, q);
      return k.raumIn ? k.raumIn.worldToLocal(q) : q;
    };
    ort(0, 0);
    const x0 = Math.min(b[0], q.x - 0.01),
      x1 = Math.max(b[1], q.x + 0.01),
      y0 = Math.min(b[2], q.y - 0.01),
      y1 = Math.max(b[3], q.y + 0.01),
      z1 = Math.max(b[4], q.z + 0.01),
      frei = (d, n) => {
        ort(d, n);
        return q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1 && q.z < z1;
      };
    const anteilFrei = (f) => {
      if (f(1)) return 1;
      let a = 0, z = 1;
      for (let i = 0; i < 9; i++) {
        const m = (a + z) / 2;
        if (f(m)) a = m;
        else z = m;
      }
      return a;
    };
    const n = anteilFrei((x) => frei(0, this.neig * x));
    if (n < 1) this.neig = this.nSoll = this.neig * n;
    const d = anteilFrei((x) => frei(this.dreh * x, this.neig));
    if (d < 1) this.dreh = this.dSoll = this.dreh * d;
  }
  kamera(dt) {
    const K = this.kap, g = this.g, B = this.A.B, cam = B.K;
    let P = null;
    for (let i = 0; i < K.length; i++) {
      const k = K[i], a = k.s + k.xa, b = k.s + k.xb;
      if (g <= b || i === K.length - 1) {
        if (g >= a || i === 0 || RUHIG) P = this.poseVon(k, RUHIG ? k.ruhe ?? 0.5 : (g - a) / Math.max(0.01, b - a));
        else {
          const v = K[i - 1], vb = v.s + v.xb, t = (g - vb) / (a - vb), h = k.poses[0]?.hub ?? 0.1;
          P = mischLage(this.poseVon(v, 1), this.poseVon(k, 0), sanft(t));
          const s = Math.sin(Math.PI * t) ** 2;
          P.r *= 1 + s * h;
          P.z += s * h * 0.5;
        }
        break;
      }
    }
    if (!P) return;
    const m = this.A.maus, ruhig = RUHIG ? 0 : 1;
    this.mx = nach(this.mx, m.x * ruhig, 2.6, dt);
    this.my = nach(this.my, m.y * ruhig, 2.6, dt);
    this.dreh = nach(this.dreh, this.dSoll, 7, dt);
    this.neig = nach(this.neig, this.nSoll, 7, dt);
    this.imRaum(P);
    this.ort(P, this.dreh, this.neig, cam.position);
    this.auge = cam.position;
    this.blick ||= new V();
    this.blick.set(...P.t);
    cam.lookAt(this.blick);
    const F = this.frei,
      W = innerWidth,
      H = this.Hv,
      hr = F.h,
      form = F.w / F.h,
      eng = Math.max(1, (this.quer ? 1.02 : 0.98) / form) * (this.quer ? 1 : P.s),
      tf = Math.tan(P.f * rad / 2) * (H / hr) * eng;
    cam.fov = klemm(2 * Math.atan(tf) / rad, 5, 100);
    const mx = F.x + F.w * (0.5 + P.v[0] + (this.quer ? 0 : P.vs)), my = F.y + F.h * (0.5 + P.v[1]);
    cam.setViewOffset(W, H, W / 2 - mx, H / 2 - my, W, H);
    cam.updateMatrixWorld();
    const sch = this.quer ? this.abstand(cam, W) : 0;
    if (sch > 0.5) cam.setViewOffset(W, H, W / 2 - mx - sch, H / 2 - my, W, H);
    B.nach.blende = P.b;
    B.nach.fokus = P.fo;
    this.pose = P;
  }
}
