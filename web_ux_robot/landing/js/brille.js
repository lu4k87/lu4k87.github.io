// Mixed Reality (User 2026-12-28, Vorschau Blick:A): Der Besucher sieht durch die Brille. Vom Rahmen bleiben die Ränder und der Steg über der Nase, die Maus dreht den Kopf ein wenig
import { RUHIG, feder, klemm } from './hilfe.js';
/** Öffnungen der zwei Gläser, gezeichnet für 3440 × 1310 und auf das Fenster gestreckt */
const GLAESER = 'M560 52H1330C1620 52 1716 200 1712 450C1708 620 1640 700 1600 880C1530 1150 1340 1262 980 1264C470 1268 74 1140 68 650C64 240 220 52 560 52Z M2880 52H2110C1820 52 1724 200 1728 450C1732 620 1800 700 1840 880C1910 1150 2100 1262 2460 1264C2970 1268 3366 1140 3372 650C3376 240 3220 52 2880 52Z';
/** Platz für Karten je Glas [links, oben, rechts, unten] in denselben Maßen: über dem Steg und über der Überschrift */
const PLATZ = [[260, 170, 1560, 860], [1880, 170, 3200, 860]];
const PAUSE = 5, // s ohne Besucher, dann schaut er sich wieder von selbst um
  WEG = 44; // px, so weit folgt der Rahmen dem Zeiger
export class Brille {
  constructor(A, k) {
    Object.assign(this, { A, x: null, y: 0, dx: 0, dy: 0, mitte: null, mitgemacht: false, zuletzt: -PAUSE, seit: 0 });
    const el = this.el = document.createElement('div');
    el.className = 'mr-blick';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;inset:0;will-change:transform;display:none';
    el.innerHTML = `<svg viewBox="0 0 3440 1310" preserveAspectRatio="none" width="100%" height="100%" style="display:block;overflow:visible"><filter id="mr-weich" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9"/></filter><path filter="url(#mr-weich)" fill="#11161b" fill-rule="evenodd" d="M-300 -300H3740V1610H-300Z ${GLAESER}"/><path fill="none" stroke="#4b5a63" stroke-opacity=".55" stroke-width="5" d="${GLAESER}"/></svg>`;
    /* Der Rahmen gehört zum 3D-Bild: Im Hochformat füllt es nur den oberen Teil des Fensters, darunter stehen die Texte */
    const rand = document.createElement('div');
    rand.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    rand.append(el);
    A.B.R.domElement.after(rand);
    this.mitte = A.F.p.clone();
    /* Finger und Tastatur greifen am Arm; mit der Maus reicht Zeigen */
    A.griffe.neu({
      kap: k,
      name: ['Umschauen', 'Look around'],
      art: 'leer stumm',
      mass: 150,
      ort: () => this.mitte.copy(A.F.p),
      beginn: () => { this.ab = [this.x, this.y]; },
      zieh: (dx, dy) => this.nach(this.ab[0] + dx, this.ab[1] + dy),
      taste: (x, y) => { this.taste = x || y ? [x, -y] : null; }
    });
  }
  /** Kapitel beginnt: Ein Zeiger, der noch vom Blättern dort liegt, führt nichts */
  an() { this.seit = this.A.zeit; }
  /** Der Besucher schaut zum Bildpunkt x, y */
  nach(x, y) {
    const { frei: f } = this.A.regie;
    this.x = klemm(x, f.x, f.x + f.w);
    this.y = klemm(y, f.y, f.y + f.h);
    this.mitgemacht = true;
    this.zuletzt = this.A.zeit;
  }
  /** Je Bild: Deckung da (0…1) und Kopfbewegung */
  bild(da, dt) {
    const { A, el } = this, m = A.maus, R = A.regie, g = this.taste;
    el.style.display = da > 0.003 ? '' : 'none';
    if (da <= 0.003) return;
    if (m.da && !m.auf && m.ex > R.frei.x && m.ey < R.Hv - 150 && m.t > Math.max(this.zuletzt, this.seit)) this.nach(m.ex, m.ey);
    if (g) this.nach((this.x ?? innerWidth / 2) + g[0] * dt * 420, this.y + g[1] * dt * 420);
    const selbst = this.x == null || A.zeit - this.zuletzt > PAUSE;
    feder(this, 'dx', RUHIG ? 0 : selbst ? Math.sin(A.zeit * 0.45) * WEG * 0.6 : klemm(this.x / innerWidth * 2 - 1, -1, 1) * WEG, 0.3, dt);
    feder(this, 'dy', RUHIG || selbst ? 0 : klemm(this.y / R.Hv * 2 - 1, -1, 1) * WEG * 0.5, 0.3, dt);
    el.style.opacity = da;
    el.style.transform = `translate3d(${this.dx.toFixed(2)}px,${this.dy.toFixed(2)}px,0)`;
  }
  /** Platz für Karten im Glas i als [x0, y0, x1, y1] im Bild (-1…1), links nie unter der Textspalte */
  glas(i) {
    const R = this.A.regie, sx = innerWidth / 3440, sy = R.Hv / 1310, [l, o, r, u] = PLATZ[i],
      links = Math.max(l * sx + this.dx, i || !R.quer ? 0 : R.frei.x);
    return [links / innerWidth * 2 - 1, 1 - (u * sy + this.dy) / R.Hv * 2, (r * sx + this.dx) / innerWidth * 2 - 1, 1 - (o * sy + this.dy) / R.Hv * 2];
  }
}
