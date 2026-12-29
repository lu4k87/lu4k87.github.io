// Filme im Ladebildschirm (tools/landing/ladefilm.py): Die Teile des Roboterarms docken so weit an, wie Kapitel geladen sind, danach wartet er mit ruhiger Kamera, nach dem Klick drückt er die Taste.
// Filme statt 3D: Sie laufen weiter, während die Kapitel den Rechner belegen; gesteuert wird nur das Tempo
import { RUHIG, klemm, sanft } from './hilfe.js';
/** So lange (s) nimmt sich der Arm für den Weg zum nächsten Stand, höchstens so schnell (fach) holt er auf, um höchstens so viel zieht das Tempo je Schritt an: Die Kamerafahrt bleibt weich (User 2026-12-28) */
const TAKT = 0.8, SCHNELL = 1.6, ANZUG = 0.3;
export class Ladefilm {
  constructor(kasten) {
    this.kasten = kasten;
    [this.v, this.warte, this.druck] = kasten.querySelectorAll('video');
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
      /* als Ganzes holen: Der Sprung zum passenden Stück wartet dann nie auf das Netz */
      fetch(this.druck.dataset.src).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status)))).then((b) => {
        if (!this.vorbei) this.druck.src = URL.createObjectURL(b);
      }).catch(() => { /* ohne diesen Film beginnt die Seite gleich nach dem Klick */ });
    }
    this.lenke();
  }
  lenke() {
    clearTimeout(this.wecker);
    if (this.drueckt) return;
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
    if (this.vorbei || this.drueckt) return;
    this.warte.addEventListener('timeupdate', () => this.warte.classList.add('da'), { once: true });
    this.warte.play().catch(() => { /* Stromsparmodus: Das Schlussbild bleibt stehen */ });
  }
  /** Klick auf „Starten“ (User 2026-12-28): Der Arm fährt hin und drückt die Taste ein, sie gibt im selben Takt nach. Der dritte Film hat dafür je Platz im Leerlauf ein Stück,
      das genau dort weitergeht; bis zum nächsten Platz läuft der Leerlauf doppelt so schnell. beruehrt() kommt mit der Berührung, das Versprechen, wenn die Taste unten ist.
      null = gleich beginnen: Der Arm ist noch nicht fertig, die Taste steht nicht vor ihm (schmal), weniger Bewegung gewünscht oder zweiter Klick */
  druecke(taste, beruehrt) {
    const { v, warte, druck } = this;
    if (RUHIG || this.vorbei || this.drueckt || !druck.readyState || v.currentTime < +druck.dataset.ab || !matchMedia('(min-width: 1101px)').matches) return null;
    this.drueckt = true;
    /* Die Taste kommt aus ihrer kleinen Bewegung weich zur Ruhe, bevor der Greifer sie berührt */
    const lage = getComputedStyle(taste).transform;
    taste.classList.add('ruht');
    taste.animate([{ transform: lage }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    clearTimeout(this.wecker);
    const [schritt, plaetze, hin, tipp, halt, zurueck, tiefe] = druck.dataset.takt.split(',').map(Number), wartet = v.ended, film = wartet ? warte : v,
      platz = wartet ? Math.ceil((warte.currentTime + 0.3) / schritt) : 0, anfang = (platz % plaetze) * (hin + tipp + halt + zurueck);
    warte.loop = false; // der letzte Platz ist das Ende des Leerlaufs
    film.playbackRate = wartet ? 2 : 3;
    druck.currentTime = anfang;
    return new Promise((unten) => {
      const notfalls = setTimeout(unten, 5000); // Film bleibt hängen (Stromsparmodus, Fenster verdeckt): Die Seite beginnt trotzdem
      let laeuft = false, dran = false; // --druck schiebt die Taste nach unten (css/laden.css)
      const bild = () => {
        const t = druck.currentTime - anfang;
        if (!laeuft) {
          if (film.ended || (wartet && warte.currentTime >= platz * schritt - 0.01)) {
            film.pause();
            if (!druck.seeking && druck.readyState > 2) {
              laeuft = true;
              druck.classList.add('da');
              druck.play().catch(() => { /* „notfalls“ beginnt */ });
            }
          }
        } else {
          const an = t - hin - tipp - halt, tief = sanft(klemm((t - hin) / tipp)) * (1 - sanft(klemm(an / zurueck)));
          taste.style.setProperty('--druck', `${tief * tiefe * druck.clientWidth}px`);
          if (t >= hin && !dran) {
            dran = true;
            taste.classList.add('getippt');
            beruehrt();
          }
          if (an >= 0) {
            clearTimeout(notfalls);
            unten();
          }
          if (an >= zurueck - 0.05) return druck.pause();
        }
        if (!this.leer) requestAnimationFrame(bild);
      };
      bild();
    });
  }
  /** Die Seite beginnt: Filme anhalten und nach dem Ausblenden aus dem Speicher nehmen */
  aus() {
    this.vorbei = true;
    clearTimeout(this.wecker);
    for (const v of [this.v, this.warte]) v.pause();
    setTimeout(() => {
      this.leer = true;
      URL.revokeObjectURL(this.druck.src);
      for (const v of [this.v, this.warte, this.druck]) {
        v.removeAttribute('src');
        v.load();
      }
    }, 2600); // so lange blendet er zum Deckblatt über (css/laden.css)
  }
}
