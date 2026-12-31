// Shader-Vorrat (User 2026-12-31: „die Animation immer sauber läuft … ohne abgehakt zu sein“): Ein großes Programm zu übersetzen hält unter Linux das ganze Bild 0,1 bis 0,3 s an, auch den Film im Ladebildschirm,
// und die Seite braucht rund 170. Sie werden deshalb übersetzt, bevor sich der Roboterarm bewegt. Die Liste schreibt tools/landing/shader.py; was darin fehlt oder veraltet ist, übersetzt die Seite wie bisher selbst
/** Höchstens so lange (ms) wartet die Seite darauf */
const LAENGSTENS = 40000;
export class Vorrat {
  /** satz: '3' = Rechner, '1' = Handy (weniger Licht, andere Programme) */
  constructor(url, satz) {
    this.n = 0;
    this.von = 1;
    this.fertig = new Promise((r) => { this.ende = r; });
    this.fertig.then(() => {
      this.vorbei = true;
      this.steht?.();
      this.w?.terminate();
    });
    try {
      if (!window.OffscreenCanvas || !window.DecompressionStream) throw 0;
      this.w = new Worker(new URL('./uebersetzer.js', import.meta.url), { type: 'module' });
      this.w.onerror = this.ende;
      this.w.onmessage = ({ data }) => {
        if (data === 'fertig') this.ende();
        else if (data === 'steht') this.steht?.();
        else {
          Object.assign(this, data);
          this.melde?.(data.n / data.von);
        }
      };
      this.w.postMessage({ url: new URL(url, document.baseURI).href, satz });
      setTimeout(this.ende, LAENGSTENS);
    } catch {
      this.ende();
    }
  }
  /** Übersetzer anhalten; kommt zurück, sobald das laufende Programm fertig ist */
  halt() {
    if (this.vorbei) return Promise.resolve();
    this.w.postMessage('halt');
    return new Promise((r) => { this.steht = r; });
  }
  weiter() {
    if (!this.vorbei) this.w.postMessage('weiter');
  }
}
