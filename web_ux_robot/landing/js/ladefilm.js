// Filme im Ladebildschirm (tools/landing/ladefilm.py): Die Teile des Roboterarms docken so weit an, wie Kapitel geladen sind, danach wartet er mit ruhiger Kamera.
// Filme statt 3D: Sie laufen weiter, während die Kapitel den Rechner belegen; gesteuert wird nur das Tempo
import { RUHIG, klemm } from './hilfe.js';
/** So lange (s) nimmt sich der Arm für den Weg zum nächsten Stand, höchstens so schnell (fach) holt er auf, um höchstens so viel zieht das Tempo je Schritt an: Die Kamerafahrt bleibt weich (User 2026-12-28) */
const TAKT = 0.8, SCHNELL = 1.6, ANZUG = 0.3;
export class Ladefilm {
  constructor(kasten) {
    this.kasten = kasten;
    [this.v, this.warte] = kasten.querySelectorAll('video');
    this.zeiten = this.v.dataset.t.split(',').map(Number);
    this.ziel = 0;
    this.v.addEventListener('timeupdate', () => this.lenke());
    if (RUHIG) this.v.addEventListener('loadeddata', () => { this.v.currentTime = this.v.duration - 0.05; }, { once: true }); // nur das Schlussbild
    else this.v.addEventListener('ended', () => this.leerlauf(), { once: true });
  }
  /** n Kapitel geladen */
  stand(n) {
    this.ziel = this.zeiten[n - 1] || 0;
    this.lenke();
  }
  /** alles geladen: zu Ende bauen, auf „Starten“ zeigen; den Leerlauf erst jetzt holen, vorher zählt jede Leitung für die Kapitel */
  zeige() {
    this.ziel = Infinity;
    if (!RUHIG && !this.vorbei) {
      this.warte.preload = 'auto';
      this.warte.src = this.warte.dataset.src;
    }
    this.lenke();
  }
  lenke() {
    clearTimeout(this.wecker);
    const v = this.v, rest = this.ziel - v.currentTime;
    if (v.currentTime >= +v.dataset.zeigt) this.kasten.classList.add('zeigt');
    if (RUHIG || this.vorbei || v.ended) return;
    if (rest < 0.03) return v.pause();
    const bau = Math.min(this.ziel, this.zeiten.at(-1)) - v.currentTime; // das Zeigen am Schluss läuft im Tempo des Films
    v.playbackRate = Math.min(bau > 0 ? klemm(bau / TAKT, this.ziel === Infinity ? 1 : 0.25, SCHNELL) : 1, (v.paused ? 0.1 : v.playbackRate) + ANZUG);
    if (v.paused) v.play().catch(() => { /* Stromsparmodus: Der Arm bleibt stehen, die Zahl der Kapitel zählt trotzdem */ });
    if (rest < 9) this.wecker = setTimeout(() => this.lenke(), rest / v.playbackRate * 1000);
  }
  /** Der zweite Film beginnt mit dem Bild, mit dem der erste endet: erst zeigen, wenn es gezeichnet ist */
  leerlauf() {
    if (this.vorbei) return;
    this.warte.addEventListener('timeupdate', () => this.warte.classList.add('da'), { once: true });
    this.warte.play().catch(() => { /* Stromsparmodus: Das Schlussbild bleibt stehen */ });
  }
  /** Die Seite beginnt: Filme anhalten und nach dem Ausblenden aus dem Speicher nehmen */
  aus() {
    this.vorbei = true;
    clearTimeout(this.wecker);
    for (const v of [this.v, this.warte]) v.pause();
    setTimeout(() => {
      for (const v of [this.v, this.warte]) {
        v.removeAttribute('src');
        v.load();
      }
    }, 1200);
  }
}
