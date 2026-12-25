// Zoomleiste am rechten Rand (breite Fenster): Skala mit gedrückter linker Maustaste ziehen, hoch = näher, runter = weiter weg; Doppelklick = Ansicht des Kapitels
import { T, beiSprache } from './hilfe.js';
const JE_PX = 0.01, STRICH = 0.1; // Zoom (logarithmisch) je px Weg · Abstand der Teilstriche
export class Zoomleiste {
  /** zoome(d, eng): wie Mausrad und zwei Finger, d > 0 = weiter weg */
  constructor(A, zoome) {
    const e = this.el = document.createElement('div'), striche = Array.from({ length: 81 }, (_, i) => i - 40);
    this.A = A;
    this.stand = '';
    e.className = 'zoomleiste';
    e.tabIndex = 0;
    for (const [n, w] of [['role', 'slider'], ['aria-orientation', 'vertical'], ['aria-valuemin', 0], ['aria-valuemax', 100]]) e.setAttribute(n, w);
    e.innerHTML = `<div class="fenster"><div class="skala">${striche.map((i) => `<i${i ? i % 5 ? '' : ' class="lang"' : ' class="mitte"'} style="top:${i * STRICH / JE_PX}px"></i>`).join('')}</div></div><i class="marke-z"></i><output>100\u00a0%</output>`;
    this.skala = e.querySelector('.skala');
    this.wert = e.querySelector('output');
    beiSprache(() => e.setAttribute('aria-label', T('Zoom: hochziehen = näher, runterziehen = weiter weg', 'Zoom: drag up = closer, drag down = farther away')));
    document.querySelector('.werte').before(e);
    let y = null;
    e.addEventListener('pointerdown', (x) => {
      if (x.button || !x.isPrimary || !A.regie) return;
      e.setPointerCapture(x.pointerId);
      e.classList.add('zieht');
      y = x.clientY;
    });
    e.addEventListener('pointermove', (x) => {
      if (y === null) return;
      zoome((x.clientY - y) * JE_PX, true);
      y = x.clientY;
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, () => {
      y = null;
      e.classList.remove('zieht');
    });
    e.addEventListener('dblclick', () => zoome(-A.regie.zSoll));
  }
  /** je Bild: Skala und Wert auf den Zoom der Kamera stellen */
  bild() {
    const R = this.A.regie, k = R.kap[R.akt], z = R.zSoll, stand = `${R.akt} ${z.toFixed(3)}`;
    if (stand === this.stand || !k.poses?.length) return;
    if (this.akt === R.akt) { /* Kapitel mit Live-Fenster zeigen den Wert nur beim Zoomen (breit.css) */
      this.el.classList.add('zoomt');
      clearTimeout(this.aus);
      this.aus = setTimeout(() => this.el.classList.remove('zoomt'), 1200);
    }
    this.akt = R.akt;
    this.stand = stand;
    const [nah, fern] = R.grenzen(k), wert = `${Math.round(Math.exp(-z) * 100)}\u00a0%`;
    this.skala.style.transform = `translateY(${(z / JE_PX).toFixed(1)}px)`;
    this.wert.textContent = wert;
    this.el.setAttribute('aria-valuenow', Math.round((fern - z) / (fern - nah || 1) * 100));
    this.el.setAttribute('aria-valuetext', wert);
  }
}
