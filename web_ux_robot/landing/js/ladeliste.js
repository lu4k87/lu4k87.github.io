// Fragen im Ladebildschirm (css/laden.css, User 2026-12-29, Ansicht:C): Eine Frage ist aktiv, nur ihre Kapitel sind zu sehen. Solange geladen wird, ist es die Frage des letzten Kapitels (es erscheint im Takt des Films, nie schneller als er),
// danach wandert sie weiter; zeigt die Maus auf eine Frage, bleibt sie dort. Die Szene dahinter gibt der Maus ein wenig nach.
import { RUHIG, pausiere } from './hilfe.js';
/** So lange (ms) steht jede Frage, wenn alles geladen ist */
const WECHSEL = 4000,
  DICHT = 260, // ms zwischen zwei Kapiteln, wenn der Film schon weiter ist
  AUFTRITT = 1050, // ms: so lange blenden Zeilen ein (css/laden.css), in dieser Zeit ruht der Übersetzer (js/vorrat.js)
  ARBEIT = 1100; // ms dazwischen, in denen er arbeitet und nichts sich bewegt
export class Ladeliste {
  constructor(laden, film) {
    this.laden = laden;
    this.film = film;
    this.zeiten = laden.querySelector('video').dataset.t.split(',').map(Number);
    this.wartet = []; // geladen, aber noch nicht gezeigt
    this.n = 0;
    this.gezeigt = new Promise((r) => { this.alle = r; });
    this.gruppen = [...laden.querySelectorAll('.laden-gruppe')];
    this.ende = new AbortController();
    const { signal } = this.ende;
    this.gruppen.forEach((g, i) => {
      g.style.setProperty('--nr', i);
      g.addEventListener('pointerenter', () => this.zeige(this.maus = g), { signal });
      g.addEventListener('pointerleave', () => { this.maus = null; }, { signal });
    });
    this.zeige(this.gruppen[0]);
    if (RUHIG) return;
    /* capture: Der Ladebildschirm hält die Maus von der Seite darunter fern (sperre() in app.js) */
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      laden.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(3));
      laden.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(3));
    }, { capture: true, passive: true, signal });
  }
  zeige(gruppe) {
    this.aktiv = gruppe;
    for (const g of this.gruppen) g.classList.toggle('aktiv', g === gruppe);
  }
  /** Ruhiger Auftakt (User 2026-12-31: „baue die Seite inhaltlich ganz langsam auf, sodass du im Hintergrund schon mal die Animation … laden kannst“): Satz und Fragen blenden nacheinander ein, dahinter kommen Film und Shader-Vorrat.
      Übersetzt wird nur, während nichts sich bewegt. eilig() = Prüfwerkzeuge: ohne Pausen */
  async auftakt(vorrat, eilig) {
    const { laden, gruppen } = this, zahl = laden.querySelector('.laden-vorab b'), zeig = (E) => E.forEach((e, i) => {
      e.style.setProperty('--spaet', `${i * 160}ms`);
      e.classList.add('auf');
    });
    vorrat.melde = (x) => { zahl.textContent = Math.round(x * 100); };
    const schritte = [[...laden.querySelectorAll('.laden-kopf > :not(.laden-name)')], gruppen.slice(0, 2), gruppen.slice(2, 4), gruppen.slice(4)];
    for (const E of schritte) {
      const ruht = !RUHIG && !eilig();
      if (ruht) await vorrat.halt();
      zeig(E);
      if (!ruht) continue;
      await pausiere(eilig() ? 0 : AUFTRITT);
      vorrat.weiter();
      await Promise.race([pausiere(eilig() ? 0 : ARBEIT), vorrat.fertig]);
    }
    await vorrat.fertig;
  }
  /** Der Film läuft: Statt der Vorbereitung zählen jetzt die Kapitel */
  zaehle() {
    this.laden.classList.add('zaehlt');
  }
  /** Ein Kapitel ist geladen; es erscheint, sobald der Film so weit ist */
  geladen(k) {
    this.wartet.push(k);
    this.takt();
  }
  takt() {
    if (this.weiter || !this.wartet.length) return;
    if (this.film.zeit >= (this.zeiten[this.n] ?? 0)) this.zeigeKapitel();
    this.weiter = setTimeout(() => {
      this.weiter = 0;
      this.takt();
    }, this.film.zeit === Infinity || this.film.zeit > (this.zeiten[this.n] ?? 0) + 1 ? DICHT : 60);
  }
  /** Die Linie an seiner Frage wächst, die Zahl zählt mit */
  zeigeKapitel() {
    const { laden } = this, li = laden.querySelector(`li[data-k="${this.wartet.shift().id}"]`), g = li?.closest('.laden-gruppe');
    if (!li) return;
    li.classList.add('da');
    this.n++;
    g.style.setProperty('--da', g.querySelectorAll('.da').length / g.querySelectorAll('[data-k]').length);
    laden.querySelector('.laden-stand b').textContent = this.n;
    laden.querySelector('.laden-stand').setAttribute('aria-valuenow', this.n);
    laden.style.setProperty('--p', this.n / this.zeiten.length); // css/ladelogo.css: Kontakte im Logo
    if (!this.maus) this.zeige(g);
    if (this.n >= this.zeiten.length) this.alle();
  }
  /** Alles geladen: von vorn, eine Frage nach der anderen */
  voll() {
    if (this.ende.signal.aborted) return;
    if (!this.maus) this.zeige(this.gruppen[0]);
    if (!RUHIG) this.uhr = setInterval(() => { if (!this.maus) this.zeige(this.gruppen[(this.gruppen.indexOf(this.aktiv) + 1) % this.gruppen.length]); }, WECHSEL);
  }
  /** Die Seite beginnt */
  aus() {
    clearTimeout(this.weiter);
    this.weiter = -1; // was noch kommt, zählt ohne Takt
    this.takt = () => { while (this.wartet.length) this.zeigeKapitel(); };
    this.takt();
    this.alle();
    this.ende.abort();
    clearInterval(this.uhr);
  }
}
