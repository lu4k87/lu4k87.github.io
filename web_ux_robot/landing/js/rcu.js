// Fenster mit UX | Control Interface: Nachbau aus aufgezeichneten Zuständen der echten Oberfläche (docs/landing/rcu/). Ihre 3D-Ansicht ist ein Loch, darin steht die Szene der Bühne.
// Das Fenster kennt seine Lage auf der Seite, holt Ausschnitte näher heran, zeigt den Mauszeiger und stellt die Kamera der Bühne so, dass die Szene genau ins Loch passt.
import * as THREE from 'three';
import { T, beiSprache, feder, istEn, klemm, misch, nochmal, rad } from './hilfe.js';
const B = 1920, H = 1080, LESBAR = 0.62; // Maße der Oberfläche · kleinster Maßstab, in dem ihre Schrift in einem engen Fenster noch lesbar ist
/** Kamera der 3D-Ansicht in der echten Oberfläche (m, Welt): Ort, Ziel, Bildwinkel senkrecht */
const KAMERA = { c: [-0.72, -1.02, 0.4635], t: [0, 0, 0.2435], f: 42 };
const PFEIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2v17.2l4.6-4.1 2.9 6.9 3.4-1.5-2.9-6.7 6.2-.5z"/></svg>';
const HAND = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.500V5.200a1.700 1.700 0 0 1 3.400 0V10m0 0V8.800a1.600 1.600 0 0 1 3.200 0V11m0-.6a1.600 1.600 0 0 1 3.200 0v3.900c0 3.700-2.300 6.200-5.800 6.200-2.600 0-4-1-5.300-3l-2.500-4a1.600 1.600 0 0 1 2.700-1.700L9 14"/></svg>';
const q1 = new THREE.Quaternion(), p1 = new THREE.Vector3(), m1 = new THREE.Matrix4(), OBEN = new THREE.Vector3(0, 0, 1);

export class Fenster {
  constructor(A) {
    this.A = A;
    const e = this.el = document.createElement('div'), s = this.schatten = document.createElement('div');
    e.className = 'rcu';
    s.className = 'rcu-schatten';
    e.hidden = s.hidden = true;
    e.innerHTML = `<div class="rcu-fenster"><div class="rcu-kopf"><span translate="no">UX | Control Interface</span><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 4H4v5.500M14.500 4H20v5.500M9.500 20H4v-5.500M14.500 20H20v-5.500"/></svg><span></span></button></div>
      <div class="rcu-bild"><canvas aria-hidden="true"></canvas><iframe tabindex="-1" title="UX | Control Interface"></iframe><div class="rcu-zeiger" aria-hidden="true"><i></i>${PFEIL}</div></div>
      <div class="rcu-leiste"><div class="rcu-weg"></div><button type="button" class="taste klein" data-r="spiel"><i aria-hidden="true"></i><span></span></button><p aria-live="polite"></p><button type="button" class="taste klein" data-r="selbst">${HAND}<span></span></button></div></div>`;
    document.querySelector('.textgrund').before(s);
    document.querySelector('main').after(e);
    [this.f, this.bild, this.still, this.rahmen, this.maus] = ['.rcu-fenster', '.rcu-bild', 'canvas', 'iframe', '.rcu-zeiger'].map((s) => e.querySelector(s));
    this.still.addEventListener('contextrestored', () => { this.still.hidden = true; }); // leer nach Verlust des Grafikspeichers: dann lieber gleich die Szene
    this.leiste = { spiel: e.querySelector('[data-r=spiel]'), selbst: e.querySelector('[data-r=selbst]'), text: e.querySelector('p'), weg: e.querySelector('.rcu-weg') };
    Object.assign(this, { z: 1, fx: B / 2, fy: H / 2, zSoll: 1, fxSoll: B / 2, fySoll: H / 2, mx: 960, my: 900, hx: 960, hy: 900, tx: 0, ty: 0, S: 1, unten: 70, r: { x: 0, y: 0, w: B, h: H } });
    /* Höhe der Leiste unter dem Bild: Sie wächst mit der Schrift der Seite und bricht in schmalen Fenstern um */
    const l = e.querySelector('.rcu-leiste');
    new ResizeObserver(() => { this.unten = l.offsetHeight || this.unten; }).observe(l);
    /* Groß: klappt den Text daneben ein, das Fenster bekommt die ganze Bühne (js/klappe.js) */
    this.gross = e.querySelector('.rcu-kopf button');
    this.gross.addEventListener('click', () => document.querySelector('.klappe').click());
    beiSprache(() => { this.lade(); this.zu = null; });
  }
  /** Nachbau in der Sprache der Seite laden; fertig, sobald er steht */
  lade() {
    const l = istEn() ? 'en' : 'de';
    if (this.l === l) return this.bereit;
    this.l = l;
    this.N = null;
    return (this.bereit = nochmal(() => new Promise((ok, nein) => {
      const R = this.rahmen, ab = () => { removeEventListener('message', da); R.removeEventListener('load', steht); };
      const weg = () => { ab(); nein(new Error('rcu/tour_' + l)); };
      const steht = () => R.contentWindow.gestartet || weg();
      const da = (e) => {
        if (e.source !== R.contentWindow || !e.data?.nachbau) return;
        if (e.data.nachbau === 'weg') return weg();
        ab();
        this.N = R.contentWindow.N;
        this.thema = null;
        this.neu?.(this.N);
        ok(this.N);
      };
      addEventListener('message', da);
      R.addEventListener('load', steht);
      R.src = `${this.A.basis}../rcu/tour_${istEn() ? 'en' : 'de'}.html`;
    })));
  }
  /** 0 = Fenster weg, 1 = Fenster steht */
  zeig(auf) {
    if (this.auf === auf) return;
    const war = this.auf > 0;
    this.auf = auf;
    this.el.hidden = this.schatten.hidden = auf <= 0;
    if (!war && auf > 0) this.N?.loch(); // verborgen misst der Nachbau null
    for (const e of [this.el, this.schatten]) e.style.setProperty('--auf', auf.toFixed(3));
  }
  /** Beim Eintauchen: aussen = alles außerhalb des Fensters verdeckt (0 … 1), still = Deckung des Standbilds hinter dem Loch. Das Bild des Monitors zeigt Werkzeugleiste und Kameras selbst; die des Fensters kommen, wenn es geht */
  verdeckt(aussen, still) {
    this.schatten.style.setProperty('--zu', aussen.toFixed(3));
    this.still.style.opacity = still;
    this.still.hidden = still <= 0;
    this.N?.ueber(1 - still);
  }
  /** Was die Bühne c gerade im Fenster zeigt, als Standbild behalten */
  halte(c) {
    const { x, y, w, h } = this.r, f = c.width / innerWidth, s = this.still;
    s.width = Math.round(w * f);
    s.height = Math.round(h * f);
    s.getContext('2d').drawImage(c, x * f, y * f, w * f, h * f, 0, 0, s.width, s.height);
  }
  /** Lage des Bildes (ohne Titelleiste) auf der Seite · eng = zu klein für die ganze Oberfläche: Das Bild folgt der Maus */
  lage(r) {
    const m = [r.x, r.y, r.w, r.h].join();
    this.r = r;
    if (m === this.wo) return;
    this.wo = m;
    this.el.classList.toggle('eng', this.eng = !!r.eng);
    for (const e of [this.f, this.schatten]) Object.assign(e.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px' });
    this.bild.style.height = this.schatten.style.height = r.h + 'px';
  }
  /** Ausschnitt [x, y, b, h] der Oberfläche heranholen; null = alles. Im engen Fenster bleibt die Schrift lesbar, das Bild folgt darin der Maus; ganz = auch dort alles auf einmal */
  hol(a, ganz) {
    const { w, h } = this.r, s = w / B, [x, y, b, c] = a || [0, 0, B, H], min = Math.max(1, h / H / s), z = klemm(Math.min(w / b, h / c) / s, min, Math.max(min, klemm(1.3 / s, 1, 3.4)));
    this.folgt = this.eng && !ganz && z * s < LESBAR ? [x, y, b, c] : null;
    this.zSoll = this.folgt ? LESBAR / s : z;
    if (this.folgt) return;
    /* Passt nicht alles hinein, bleibt die Ecke oben rechts: Dort liegen E-STOP und Fahrtasten */
    this.fxSoll = x + b - Math.min(b, B / z) / 2;
    this.fySoll = y + Math.min(c, h / s / z) / 2;
  }
  /** Zeiger (Punkt in der Oberfläche) */
  zeige(x, y) {
    this.mx = x;
    this.my = y;
  }
  /** Wohin der Zeiger unterwegs ist: Dorthin schaut das enge Fenster */
  hin(x, y) {
    this.hx = x;
    this.hy = y;
  }
  tipp() {
    const i = this.maus.firstElementChild;
    i.getAnimations().forEach((a) => a.cancel());
    i.animate([{ transform: 'scale(.2)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  schritt(dt, sofort) {
    const zu = this.A.regie.zu;
    if (this.zu !== zu) {
      this.zu = zu;
      this.gross.querySelector('span').textContent = zu ? T('Mit Text', 'With text') : T('Groß', 'Large');
      this.gross.setAttribute('aria-pressed', String(zu));
    }
    if (this.thema !== document.documentElement.dataset.theme && this.N) this.N.thema(this.thema = document.documentElement.dataset.theme);
    if (this.folgt) {
      const [x, y, b, c] = this.folgt, sb = B / this.zSoll, sh = this.r.h / LESBAR,
        folge = (f, m, von, lang, sicht) => (lang <= sicht ? von + lang / 2 : klemm(klemm(f, m - sicht * 0.12, m + sicht * 0.12), von + sicht / 2, von + lang - sicht / 2));
      this.fxSoll = folge(this.fxSoll, this.hx, x, b, sb);
      this.fySoll = folge(this.fySoll, this.hy, y, c, sh);
    }
    if (sofort) Object.assign(this, { z: this.zSoll, fx: this.fxSoll, fy: this.fySoll, zV: 0, fxV: 0, fyV: 0 });
    else for (const n of ['z', 'fx', 'fy']) feder(this, n, this[n + 'Soll'], 0.42, dt);
    const { w, h } = this.r, S = this.S = w / B * this.z, breit = B * S, hoch = H * S,
      grenze = (soll, innen, aussen) => (innen <= aussen ? (aussen - innen) / 2 : klemm(soll, aussen - innen, 0));
    this.tx = grenze(w / 2 - this.fx * S, breit, w);
    this.ty = grenze(h / 2 - this.fy * S, hoch, h);
    this.rahmen.style.transform = `translate(${this.tx}px,${this.ty}px) scale(${S})`;
    this.maus.style.transform = `translate(${this.tx + this.mx * S}px,${this.ty + this.my * S}px)`;
  }
  /** Punkt der Oberfläche → Seite */
  seite(x, y) { return [this.r.x + this.tx + x * this.S, this.r.y + this.ty + y * this.S]; }
  /** Punkt der Seite → Oberfläche */
  innen(x, y) { return [(x - this.r.x - this.tx) / this.S, (y - this.r.y - this.ty) / this.S]; }
  /** Bühnenkamera K: k = 1 genau die Kamera der Oberfläche, Bildmitte in der Mitte des Lochs; darunter gemischt mit der Lage, die die Regie gesetzt hat */
  kamera(K, k) {
    if (!this.N || k <= 0) return;
    const [x, y, w, h] = this.N.l, W = innerWidth, V = K.view, Hv = this.A.regie.Hv, S = this.S, [cx, cy] = this.seite(x + w / 2, y + h / 2),
      f = 2 * Math.atan(Math.tan(KAMERA.f * rad / 2) * Hv / (h * S)) / rad, ox = V?.enabled ? V.offsetX : 0, oy = V?.enabled ? V.offsetY : 0;
    p1.set(...KAMERA.c);
    q1.setFromRotationMatrix(m1.lookAt(p1, new THREE.Vector3(...KAMERA.t), OBEN));
    K.position.lerp(p1, k);
    K.quaternion.slerp(q1, k);
    K.fov = 2 * Math.atan(misch(Math.tan(K.fov * rad / 2), Math.tan(f * rad / 2), k)) / rad;
    K.setViewOffset(W, Hv, misch(ox, W / 2 - cx, k), misch(oy, Hv / 2 - cy, k), W, Hv);
    K.updateMatrixWorld();
  }
  /** Punkt der Szene (m) → Oberfläche */
  punkt(x, y, z) {
    const [lx, ly, lw, lh] = this.N.l, K = (this.pk ||= new THREE.PerspectiveCamera(KAMERA.f, 1, 0.05, 20));
    K.aspect = lw / lh;
    K.updateProjectionMatrix();
    K.up.copy(OBEN);
    K.position.set(...KAMERA.c);
    K.lookAt(...KAMERA.t);
    K.updateMatrixWorld();
    p1.set(x, y, z).project(K);
    return [lx + (p1.x + 1) / 2 * lw, ly + (1 - p1.y) / 2 * lh];
  }
}
