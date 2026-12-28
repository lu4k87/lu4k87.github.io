// Film im Ladebildschirm (tools/landing/ladefilm.py): Der Roboterarm fährt so weit, wie Kapitel geladen sind.
// Ein Film statt 3D: Er läuft weiter, während die Kapitel den Rechner belegen; gesteuert wird nur sein Tempo
import { RUHIG, klemm } from './hilfe.js';
/** So lange (s) nimmt sich der Arm für den Weg zur nächsten Marke, höchstens so schnell (fach) holt er auf */
const TAKT = 0.6, SCHNELL = 4;
export class Ladefilm {
  constructor(kasten) {
    this.v = kasten.querySelector('video');
    this.marken = [...kasten.querySelectorAll('[data-t]')];
    this.ziel = 0;
    this.v.addEventListener('timeupdate', () => this.lenke());
    if (RUHIG) this.v.addEventListener('loadeddata', () => { this.v.currentTime = this.v.duration - 0.05; }, { once: true }); // nur das Schlussbild
  }
  /** n Kapitel geladen */
  stand(n) {
    this.marken.forEach((m, i) => m.classList.toggle('da', i < n));
    this.ziel = +(this.marken[n - 1]?.dataset.t || 0);
    this.lenke();
  }
  /** alles geladen: zu Ende fahren und auf „Starten“ zeigen */
  zeige() {
    this.ziel = Infinity;
    this.lenke();
  }
  lenke() {
    clearTimeout(this.wecker);
    const v = this.v, rest = this.ziel - v.currentTime;
    if (RUHIG || this.vorbei || v.ended) return;
    if (rest < 0.03) return v.pause();
    const letzte = +this.marken.at(-1).dataset.t, bahn = Math.min(this.ziel, letzte) - v.currentTime; // das Zeigen am Schluss läuft im Tempo des Films
    v.playbackRate = bahn > 0 ? klemm(bahn / TAKT, this.ziel === Infinity ? 1 : 0.25, SCHNELL) : 1;
    if (v.paused) v.play().catch(() => { /* Stromsparmodus: Der Arm bleibt stehen, die Marken zählen trotzdem */ });
    if (rest < 9) this.wecker = setTimeout(() => this.lenke(), rest / v.playbackRate * 1000);
  }
  /** Die Seite beginnt: Film anhalten und nach dem Ausblenden aus dem Speicher nehmen */
  aus() {
    this.vorbei = true;
    clearTimeout(this.wecker);
    this.v.pause();
    setTimeout(() => {
      this.v.removeAttribute('src');
      this.v.load();
    }, 1200);
  }
}
