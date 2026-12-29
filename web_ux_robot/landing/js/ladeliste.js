// Fragen im Ladebildschirm (css/laden.css, User 2026-12-29, Ansicht:C): Eine Frage ist aktiv, nur ihre Kapitel sind zu sehen. Solange geladen wird, ist es die Frage des letzten Kapitels,
// danach wandert sie weiter; zeigt die Maus auf eine Frage, bleibt sie dort. Die Szene dahinter gibt der Maus ein wenig nach.
import { RUHIG } from './hilfe.js';
/** So lange (ms) steht jede Frage, wenn alles geladen ist */
const WECHSEL = 4000;
export class Ladeliste {
  constructor(laden) {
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
  /** Ein Kapitel dieser Frage ist geladen */
  geladen(gruppe) {
    if (gruppe && !this.maus) this.zeige(gruppe);
  }
  /** Alles geladen: von vorn, eine Frage nach der anderen */
  voll() {
    if (this.ende.signal.aborted) return;
    if (!this.maus) this.zeige(this.gruppen[0]);
    if (!RUHIG) this.uhr = setInterval(() => { if (!this.maus) this.zeige(this.gruppen[(this.gruppen.indexOf(this.aktiv) + 1) % this.gruppen.length]); }, WECHSEL);
  }
  /** Die Seite beginnt */
  aus() {
    this.ende.abort();
    clearInterval(this.uhr);
  }
}
