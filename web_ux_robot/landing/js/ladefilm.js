// Filme im Ladebildschirm (tools/landing/ladefilm.py): Die Teile des Roboterarms docken so weit an, wie Kapitel geladen sind, danach wartet er mit ruhiger Kamera, nach dem Klick drückt er die Taste.
// Filme statt 3D: Sie laufen weiter, während die Kapitel den Rechner belegen; gesteuert wird nur das Tempo
import { RUHIG, klemm, misch } from './hilfe.js';
import { tastenweg, aufs } from './tastenweg.js';
import { AB, SCHRITT, HUB, LAGEN } from './schriftlage.js';
/** So lange (s) nimmt sich der Arm für den Weg zum nächsten Stand, höchstens so schnell (fach) holt er auf, um höchstens so viel zieht das Tempo je Schritt an: Die Kamerafahrt bleibt weich (User 2026-12-28) */
const TAKT = 0.8, SCHNELL = 1.6, ANZUG = 0.3;
export class Ladefilm {
  constructor(kasten) {
    this.kasten = kasten;
    [this.v, this.warte, this.druck] = kasten.querySelectorAll('video');
    this.zeiten = this.v.dataset.t.split(',').map(Number);
    this.takt = this.druck.dataset.takt.split(',').map(Number); // Plätze, Länge eines Stücks, dann die Werte für tastenweg()
    this.taste = kasten.querySelector('.laden-start');
    this.sekunde = [0, 0];
    addEventListener('resize', () => this.schrift(...this.sekunde));
    this.ziel = 0;
    this.v.addEventListener('timeupdate', () => {
      kasten.classList.remove('flach');
      this.lenke();
    });
    if (RUHIG) this.v.addEventListener('loadeddata', () => { this.v.currentTime = this.v.duration - 0.05; }, { once: true }); // nur das Schlussbild
    else this.v.addEventListener('ended', () => this.leerlauf(), { once: true });
  }
  /** n Kapitel geladen */
  stand(n) {
    if (!this.fertigbauen) this.ziel = this.zeiten[n - 1] || 0;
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
  /** Der Knopf darf kommen: Er ist die Taste im Film, also baut der Film jetzt zu Ende, auch wenn noch Kapitel fehlen (langsames Netz).
      Läuft er nicht (Stromsparmodus, Datei fehlt), erscheint statt ihrer ein flacher Knopf (.flach), nie beide zugleich (User 2026-12-30, Vorschau „Starttaste ohne doppelten Knopf“, Auftritt:A) */
  startklar() {
    this.fertigbauen = true;
    this.ziel = Infinity;
    this.schrift(...this.sekunde);
    this.lenke();
    const wache = (vorher) => setTimeout(() => {
      if (this.vorbei || this.kasten.classList.contains('zeigt')) return;
      const jetzt = this.v.currentTime;
      this.kasten.classList.toggle('flach', jetzt - vorher < 0.1);
      wache(jetzt);
    }, 2500);
    wache(this.v.currentTime);
  }
  lenke() {
    clearTimeout(this.wecker);
    if (this.drueckt) return;
    const v = this.v, rest = this.ziel - v.currentTime;
    if (v.currentTime >= +v.dataset.zeigt && !this.kasten.classList.contains('zeigt')) {
      this.kasten.classList.add('zeigt');
      this.mit();
    }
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
  /** Die Schrift geht Bild für Bild mit: Kamera und wartende Taste bewegen sich ein wenig */
  mit() {
    if (this.drueckt || this.vorbei) return;
    this.schrift(this.warte.currentTime || (this.v.ended ? 0 : this.v.currentTime - this.v.duration), 0);
    if (!RUHIG) requestAnimationFrame(() => this.mit());
  }
  /** Die Taste gehört zum Film, die Seite legt nur ihre Schrift auf die Vorderseite: s = Sekunde im Leerlauf (davor negativ), d = Sekunden seit Beginn des Drückens. true = der Greifer berührt sie */
  schrift(s, d) {
    this.sekunde = [s, d];
    const [spitze, lage] = tastenweg(Math.max(s, 0), d, this.takt.slice(2)), { taste, v } = this, b = taste.offsetWidth;
    if (b && innerWidth > 1100) {
      const runde = this.takt[2], x = klemm(((s > runde ? s - runde : s) + AB) / SCHRITT, 0, LAGEN.length - 1.001), i = Math.floor(x), links = v.offsetLeft;
      taste.style.transform = aufs(b, taste.offsetHeight, LAGEN[i].map((e, j) => (misch(e, LAGEN[i + 1][j], x - i) + HUB[j] * lage) * (j % 2 ? v.offsetHeight : v.offsetWidth) + (j % 2 ? 0 : links)));
    } else taste.style.transform = '';
    return spitze <= lage;
  }
  /** Klick auf „Starten“ (User 2026-12-28, 2026-12-30 „nicht realistisch“): Der Arm holt kurz aus, fährt in einem Zug auf die Taste und drückt sie ins Gehäuse. Der dritte Film hat dafür je Platz im Leerlauf ein Stück,
      das genau dort weitergeht; bis zum nächsten Platz läuft der Leerlauf doppelt so schnell. beruehrt() kommt mit der Berührung, das Versprechen, wenn der Arm sie wieder loslässt.
      null = gleich beginnen: Der Arm ist noch nicht fertig, die Taste steht nicht vor ihm (schmal), weniger Bewegung gewünscht oder zweiter Klick */
  druecke(taste, beruehrt) {
    const { v, warte, druck } = this;
    if (RUHIG || this.vorbei || this.drueckt || !druck.readyState || v.currentTime < +druck.dataset.ab || !matchMedia('(min-width: 1101px)').matches) return null;
    this.drueckt = true;
    clearTimeout(this.wecker);
    this.kasten.classList.add('drueckt');
    const [plaetze, stueck, runde, , , aus, senken, halt] = this.takt, schritt = runde / plaetze, wartet = v.ended, film = wartet ? warte : v,
      platz = wartet ? Math.ceil((warte.currentTime + 0.15) / schritt) : 0, anfang = (platz % plaetze) * stueck;
    warte.loop = false; // der letzte Platz ist das Ende des Leerlaufs
    film.playbackRate = wartet ? 2 : 3;
    this.platz = platz % plaetze;
    druck.currentTime = anfang;
    return new Promise((unten) => {
      const notfalls = setTimeout(unten, 5000); // Film bleibt hängen (Stromsparmodus, Fenster verdeckt): Die Seite beginnt trotzdem
      let laeuft = false;
      const bild = () => {
        if (this.leer) return; // aus dem Speicher genommen, Länge und Zeit gelten nicht mehr
        const t = druck.currentTime - anfang;
        if (!laeuft) {
          this.schrift(wartet ? warte.currentTime : v.currentTime - v.duration, 0);
          if (film.ended || (wartet && warte.currentTime >= platz * schritt - 0.01)) {
            film.pause();
            if (!druck.seeking && druck.readyState > 2) {
              laeuft = true;
              this.anfang = anfang;
              druck.classList.add('da');
              druck.play().catch(() => { /* „notfalls“ beginnt */ });
            }
          }
        } else {
          if (this.schrift(platz % plaetze * schritt + t, t) && !taste.classList.contains('getippt')) {
            taste.classList.add('getippt');
            beruehrt();
          }
          if (t >= aus + senken + halt) {
            clearTimeout(notfalls);
            unten();
          }
          if (t >= stueck - 0.05) return druck.pause();
        }
        if (!this.leer) requestAnimationFrame(bild);
      };
      bild();
    });
  }
  /** [Platz, Sekunden im Stück], sobald der Film „druck“ läuft (js/uebergang.js) */
  get imStueck() { return this.anfang == null ? null : [this.platz, this.druck.currentTime - this.anfang]; }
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
    }, 2600); // so lange ist er noch zu sehen (js/uebergang.js, css/laden.css)
  }
}
