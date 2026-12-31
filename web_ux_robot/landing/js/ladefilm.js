// Filme im Ladebildschirm (tools/landing/ladefilm.py): Die Teile des Roboterarms docken an, danach wartet er mit ruhiger Kamera, nach dem Klick drückt er die Taste.
// Filme statt 3D: Sie laufen weiter, während die Kapitel den Rechner belegen. Jeder liegt ganz im Speicher, bevor er beginnt, und läuft mit festem Tempo ohne Halt durch; nach ihm richten sich die Kapitel (js/ladeliste.js),
// nicht umgekehrt (User 2026-12-31: „die Animation immer sauber läuft und flüssig, ohne abgehakt zu sein“)
import { RUHIG, klemm, misch } from './hilfe.js';
import { tastenweg, aufs } from './tastenweg.js';
import { AB, SCHRITT, HUB, LAGEN } from './schriftlage.js';
/** Film als Ganzes holen: Danach wartet er nie auf das Netz. Klappt es nicht, holt ihn der Browser selbst nach und nach */
const ganz = (url, vorrang = 'auto') => fetch(url, { priority: vorrang }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status)))).then((b) => URL.createObjectURL(b));
export class Ladefilm {
  constructor(kasten) {
    this.kasten = kasten;
    [this.v, this.warte, this.druck] = kasten.querySelectorAll('video');
    this.zeiten = this.v.dataset.t.split(',').map(Number);
    this.takt = this.druck.dataset.takt.split(',').map(Number); // Plätze, Länge eines Stücks, dann die Werte für tastenweg()
    this.taste = kasten.querySelector('.laden-start');
    this.sekunde = [0, 0];
    addEventListener('resize', () => this.schrift(...this.sekunde));
    this.v.addEventListener('timeupdate', () => {
      kasten.classList.remove('flach');
      this.pruefe();
    });
    /* Der Anfang der Seite wählt den Film und holt ihn (tools/landing/seite.py: laden) */
    this.bereit = (window.LADEFILM || Promise.reject()).then((x) => { if (!this.vorbei) this.v.src = x; }, () => { if (!this.vorbei) this.v.src = this.v.dataset.src || ''; });
    if (RUHIG) this.v.addEventListener('loadeddata', () => { this.v.currentTime = this.v.duration - 0.05; }, { once: true }); // nur das Schlussbild
    else this.v.addEventListener('ended', () => this.leerlauf(), { once: true });
  }
  /** Der Arm baut sich auf: ein Zug bis zum Schluss */
  async los() {
    await this.bereit;
    if (RUHIG || this.vorbei) return;
    this.gestartet = true;
    this.v.play().catch(() => { this.steht = true; }); // Stromsparmodus: Der Arm bleibt stehen, die Kapitel zählen trotzdem
    this.v.addEventListener('error', () => { this.steht = true; }, { once: true });
    /* Den Leerlauf jetzt schon holen: Er schließt ohne Lücke an */
    ganz(this.warte.dataset.src).catch(() => this.warte.dataset.src).then((x) => {
      if (this.vorbei) return URL.revokeObjectURL(x);
      this.warte.preload = 'auto';
      this.warte.src = x;
    });
  }
  /** Sekunde, bis zu der Kapitel erscheinen dürfen: Mit dem letzten Kapitel einer Frage dockt ihr Gelenk an */
  get zeit() { return RUHIG || this.steht || this.v.error || this.v.ended ? Infinity : this.gestartet ? this.v.currentTime : 0; }
  /** alles geladen: den Film zum Drücken holen, vorher zählt jede Leitung für die Kapitel */
  zeige() {
    if (RUHIG || this.vorbei) return;
    ganz(this.druck.dataset.src).then((x) => {
      if (this.vorbei) URL.revokeObjectURL(x);
      else this.druck.src = x;
    }).catch(() => { /* ohne diesen Film beginnt die Seite gleich nach dem Klick */ });
  }
  /** Der Knopf darf kommen: Er ist die Taste im Film und leuchtet auf ihr auf, sobald sie aus den Säulen gestiegen ist.
      Läuft der Film nicht (Stromsparmodus, Datei fehlt), erscheint statt ihrer ein flacher Knopf (.flach), nie beide zugleich (User 2026-12-30, Vorschau „Starttaste ohne doppelten Knopf“, Auftritt:A) */
  startklar() {
    this.schrift(...this.sekunde);
    this.pruefe();
    const wache = (vorher) => setTimeout(() => {
      if (this.vorbei || this.kasten.classList.contains('zeigt')) return;
      const jetzt = this.v.currentTime;
      this.kasten.classList.toggle('flach', jetzt - vorher < 0.1);
      wache(jetzt);
    }, 2500);
    wache(this.v.currentTime);
  }
  pruefe() {
    if (this.drueckt || this.v.currentTime < +this.v.dataset.zeigt || this.kasten.classList.contains('zeigt')) return;
    this.kasten.classList.add('zeigt');
    this.mit();
  }
  /** Der zweite Film beginnt mit dem Bild, mit dem der erste endet: erst zeigen, wenn es gezeichnet ist */
  leerlauf() {
    if (this.vorbei || this.drueckt) return;
    const { warte } = this, da = () => warte.classList.add('da');
    if (warte.requestVideoFrameCallback) warte.requestVideoFrameCallback(da);
    else warte.addEventListener('timeupdate', da, { once: true });
    warte.play().catch(() => { /* Stromsparmodus: Das Schlussbild bleibt stehen */ });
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
    for (const v of [this.v, this.warte]) v.pause();
    setTimeout(() => {
      this.leer = true;
      for (const v of [this.v, this.warte, this.druck]) {
        URL.revokeObjectURL(v.src);
        v.removeAttribute('src');
        v.load();
      }
    }, 2600); // so lange ist er noch zu sehen (js/uebergang.js, css/laden.css)
  }
}
