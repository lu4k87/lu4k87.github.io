// Zeitband unten: Kapitel mit Fortschritt, Vorschaubild beim Zeigen, Rundgang; klappt nach 5 s ohne Benutzung bis auf die Striche ein. Flache Fenster zeigen davon nur die Tasten vor und zurück
import { T, beiSprache, klemm } from './hilfe.js';
import { BREIT } from './klappe.js';
const HALT = 1.1; // so lange steht ein fertiges Kapitel, bevor der Rundgang weitergeht (s)
const OFFEN = 5000; // so lange bleibt das Band nach der letzten Benutzung stehen (ms)
export class Zeitband {
  /** blaettern(d): d Kapitel vor oder zurück */
  constructor(A, kap, blaettern) {
    const nav = document.querySelector('.leiste'), $ = (s) => nav.querySelector(s), $$ = (s) => [...nav.querySelectorAll(s)];
    Object.assign(this, { A, kap, blaettern, i: 0, stand: '', spielt: false, ruhe: 0 });
    this.marken = kap.map((k) => $(`a[href="#${k.id}"]`));
    this.gruppen = $$('[data-gruppe]');
    this.tasten = $$('.blatt').map((b) => ({ b, d: +b.dataset.blatt }));
    for (const { b, d } of this.tasten) b.addEventListener('click', () => blaettern(d));
    beiSprache(() => this.benenne());

    /* Vorschaubild über der Marke; auf den Tasten zeigt es das nächste Ziel */
    const bild = document.createElement('figure'), img = new Image(1200, 800), wort = document.createElement('figcaption');
    bild.className = 'blick';
    bild.setAttribute('aria-hidden', 'true');
    img.alt = '';
    img.onload = () => img.classList.add('da');
    bild.append(img, wort);
    nav.append(bild);
    this.blick = (ziel) => {
      this.ziel = ziel;
      const i = !ziel || ziel.disabled ? -1 : ziel.matches('a') ? this.marken.indexOf(ziel) : this.i + +ziel.dataset.blatt;
      bild.classList.toggle('da', i >= 0);
      if (i < 0) return;
      const r = ziel.getBoundingClientRect(), halb = bild.offsetWidth / 2 + 12, x = klemm(r.x + r.width / 2, halb, innerWidth - halb), adresse = `${A.basis}img/k_${kap[i].id}.webp`;
      bild.style.left = `${x.toFixed(0)}px`;
      bild.classList.toggle('rechts', x + halb > (A.regie?.hud?.x ?? Infinity)); // läge auf der Werteanzeige: Sie tritt so lange zurück
      wort.textContent = this.name(i);
      if (img.src === adresse) return;
      img.classList.remove('da');
      img.src = adresse;
    };
    nav.addEventListener('pointerover', (e) => this.blick(e.target.closest('a, .blatt')));
    nav.addEventListener('focusin', (e) => { if (e.target.matches('a:focus-visible, .blatt:focus-visible')) this.blick(e.target); });
    for (const n of ['pointerleave', 'focusout']) nav.addEventListener(n, () => this.blick(null));

    /* Einklappen (breite Fenster, User 2026-12-26): Zeigen, Antippen oder Tab holt das Band zurück; solange Zeiger oder Tastatur darin sind, bleibt es stehen */
    let drin = false, uhr = 0, tipp = false;
    const teile = $$('.rundgang, .blatt, a');
    const spaeter = () => {
      clearTimeout(uhr);
      uhr = setTimeout(() => {
        if (drin || nav.querySelector(':focus-visible')) spaeter();
        else if (BREIT.matches) {
          nav.classList.remove('auf');
          nav.classList.add('zu');
        }
      }, OFFEN);
    };
    /** x: Ort des Zeigers, von dort läuft das Licht nach außen */
    const auf = (x = innerWidth / 2) => {
      spaeter();
      if (!nav.classList.contains('zu')) return;
      const orte = teile.map((e) => e.getBoundingClientRect());
      orte.forEach((r, i) => teile[i].style.setProperty('--ab', `${(Math.abs(r.x + r.width / 2 - x) / innerWidth * 0.45).toFixed(3)}s`));
      nav.classList.replace('zu', 'auf');
    };
    for (const n of ['pointerenter', 'pointermove', 'pointerdown']) nav.addEventListener(n, (e) => {
      if (n === 'pointerdown') tipp = nav.classList.contains('zu');
      else if (e.buttons) return; // jemand zieht gerade am 3D-Bild
      if (!drin) auf(e.clientX);
      drin = true;
    });
    nav.addEventListener('pointerleave', () => {
      drin = false;
      spaeter();
    });
    nav.addEventListener('focusin', () => auf());
    nav.addEventListener('focusout', spaeter);
    /* Finger: Das erste Antippen klappt nur aus, die Tasten waren noch nicht zu sehen */
    nav.addEventListener('click', (e) => {
      if (!tipp || !e.detail) return;
      tipp = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    BREIT.addEventListener('change', () => auf());
    this.auf = auf;

    /* Rundgang: Kapitel laufen von selbst weiter; wer selbst eingreift, übernimmt. Der Pfeil am Inhalt (klappe.js) hält ihn nicht an */
    this.rund = $('.rundgang');
    this.rund.addEventListener('click', () => this.spiele(!this.spielt));
    for (const n of ['wheel', 'pointerdown', 'keydown']) addEventListener(n, (e) => {
      if (this.spielt && !((this.rund.contains(e.target) || e.target.closest?.('.klappe')) && (n !== 'keydown' || e.key === 'Enter' || e.key === ' '))) this.spiele(false);
    }, { passive: true, capture: true });
  }
  name(i) { return this.marken[i].firstElementChild.textContent; }
  spiele(an) {
    this.spielt = an;
    this.ruhe = 0;
    this.rund.setAttribute('aria-pressed', String(an));
    if (!an) return;
    if (this.A.pause) document.querySelector('[data-ruhe]').click();
    if (this.i === this.kap.length - 1) this.blaettern(-this.i);
  }
  zeige(i) {
    this.i = i;
    this.stand = '';
    this.marken.forEach((a, j) => {
      if (j === i) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
      a.classList.toggle('war', j < i);
    });
    for (const g of this.gruppen) g.classList.toggle('offen', g.dataset.gruppe === this.kap[i].el.dataset.gruppe);
    this.benenne();
    if (this.ziel) this.blick(this.ziel);
  }
  benenne() {
    for (const { b, d } of this.tasten) {
      const n = this.i + d, da = n >= 0 && n < this.kap.length, name = da ? this.name(n) : '';
      b.disabled = !da;
      b.querySelector('.ziel > b').textContent = d < 0 ? T('Zurück', 'Back') : T('Weiter', 'Next');
      b.querySelector('.ziel > span').textContent = name;
      b.setAttribute('aria-label', da ? T(d < 0 ? 'Zurück: ' : 'Weiter: ', d < 0 ? 'Back: ' : 'Next: ') + name : T('Kein weiteres Kapitel', 'No further chapter'));
    }
  }
  bild(dt) {
    if (!this.da) {
      this.da = true;
      this.auf(); // ab dem ersten Bild zählen, nicht schon beim Laden
    }
    const R = this.A.regie, k = this.kap[this.i], stand = klemm((k.u || 0) / (R.quer && k.bis || 1)).toFixed(3);
    if (stand !== this.stand) this.marken[this.i].lastElementChild.style.setProperty('--k', this.stand = stand);
    if (!this.spielt) return;
    if (!R.quer) this.spiele(false);
    else if (!R.weiter?.fertig || k.o?.bleibt?.()) this.ruhe = 0; // bleibt: Das Kapitel ist erzählt, seine Szene aber noch nicht
    else if ((this.ruhe += dt) > HALT) {
      if (this.i === this.kap.length - 1) this.spiele(false);
      else this.blaettern(1);
      this.ruhe = 0;
    }
  }
}
