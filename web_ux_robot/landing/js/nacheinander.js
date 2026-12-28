// Inhalte erscheinen nacheinander (User 2026-12-28: „nach und nach einblenden, nicht zu langsam, nicht zu schnell“; Tempo:ruhiger): Kopf, Kernsatz, Ring mit seinen Namen, Zahlen, der Satz unten.
// Der alte Text geht gleich nach dem Klick, der neue baut sich auf, während die Kamera noch fliegt; Tasten und Auftrag kommen, sobald der Arm im Kapitel bereit ist.
// Nur in breiten Fenstern mit 3D, schmal bringt das Scrollen die Inhalte selbst nacheinander. Ein Klick oder die Tab-Taste zeigt den Rest auf der Stelle.
import { RUHIG, weich } from './hilfe.js';

const DAUER = 770, // ms je Element
  LAENGSTENS = 2240, // ms bis zum Beginn des letzten Elements; bei vielen Elementen rücken alle enger zusammen
  WIEDER = 0.55, // so lang dauert es, wenn der Besucher das Kapitel schon kennt
  KURVE = 'cubic-bezier(.2, .7, .2, 1)', // wie --aus (tokens.css)
  PAUSE = { blatt: 270, kopf: 160, block: 210, teil: 90 }, // ms zum Element davor
  GANZ = 'h1, h2, h3, p, li, button, a, img, svg, address, dl > div, .paarwahl, .striche, .mass, .stand, .wechsel, .kreuz', // erscheint als Ganzes
  WARTET = ':is(.taste, input, .auftrag, .dialog, .staffel):not(.technik)', // gehört zum Arm: erst, wenn das Kapitel läuft
  SCHILDER = [0.48, 0.13], // s bis zum ersten Schild am Arm, s je weiteres
  GEHT = 0.24, // s, bis der alte Text weg ist
  KOMMT = 0.3; // s, bis die Fläche des neuen Textes steht

const da = (x) => !x.matches('.vh') && ((x.checkVisibility?.() ?? true) || getComputedStyle(x).display === 'contents'); // ohne eigenen Kasten gilt ein Element sonst als unsichtbar
const kinder = (x) => [...x.children].filter(da);
/** Behälter mit eigener Fläche oder Linie: 1 = kommt vor seinem Inhalt, 2 = schließt ihn unten ab, 0 = unsichtbar */
const flaeche = (x) => {
  const c = getComputedStyle(x), dick = (s) => parseFloat(c[`border${s}Width`]) > 0;
  return c.backgroundColor !== 'rgba(0, 0, 0, 0)' || dick('Top') || dick('Left') ? 1 : dick('Bottom') ? 2 : 0;
};

/** Bleibt an seinem Platz und wird nur sichtbar */
const fest = (E) => Object.assign(E, { fest: true });
/** Ring: Grund, dann Stück für Stück mit seinem Namen, dann die Mitte und die Tasten daneben. Die Namen dürfen nicht steigen: Die der Übersicht sind zum Ring platziert (css/anordnung.css: .scheibe),
 *  eine Verschiebung machte ihren Listenpunkt zum Bezug, und sie flögen quer über die Überschrift */
function* ring(inst) {
  const svg = inst.querySelector('.i-r > svg'), mitte = inst.querySelector('.i-m'), namen = [...inst.querySelectorAll(':scope > :is(ol, ul):not(.i-z) > li')].filter(da);
  const stuecke = svg.querySelector('.seg') ? [...svg.children].filter((x) => x.matches('.seg, .kn')) : [];
  yield stuecke.length ? [...svg.children].filter((x) => !stuecke.includes(x)) : [svg];
  for (let i = 0, E; (E = [namen[i], ...stuecke.filter((x) => x.classList.contains(`s${i}`))].filter(Boolean)).length; i++) yield fest(E);
  if (mitte) yield [mitte];
  const pult = [...inst.querySelectorAll(':scope > .rp')].map((x) => [...x.children]);
  for (let z = 0; pult.some((p) => p[z]); z++) yield pult.map((p) => p[z]).filter(Boolean);
  for (const x of inst.querySelectorAll(':scope > .i-z > li')) if (da(x)) yield [x];
}
function* zerlegt(x) {
  if (x.matches('.inst')) yield* ring(x);
  else if (x.matches(GANZ) || !x.children.length) yield [x];
  else {
    const f = flaeche(x), selbst = fest([x]);
    if (f === 1) yield selbst;
    for (const y of kinder(x)) yield* zerlegt(y);
    if (f === 2) yield selbst;
  }
}
/** [Elemente, Pause davor in ms] in Lesereihenfolge */
function folge(k) {
  const bau = k.text.querySelector(':scope > .bau'), L = [];
  if (!bau) for (const x of kinder(k.text)) for (const e of zerlegt(x)) L.push([e, PAUSE.blatt]);
  else for (const x of kinder(bau)) {
    let art = 'block';
    for (const e of zerlegt(x)) {
      L.push([e, PAUSE[x.matches('.kk') ? 'kopf' : art]]);
      art = 'teil';
    }
  }
  const leiste = k.el.querySelector('.wegband');
  if (leiste) {
    let art = 'block';
    for (const x of leiste.querySelectorAll('.untertitel > p:not(.spur), .spur > *, .staffel > li, .wegkette > li')) if (da(x)) {
      L.push([[x], PAUSE[art]]);
      art = 'teil';
    }
  }
  return L;
}

export class Nacheinander {
  constructor(A) {
    this.A = A;
    this.z = 0; // Kapitel, dessen Text steht oder gerade kommt: Danach richten sich Schleier, Pfeil und Zeitband
    this.lauf = [];
    this.warten = []; // davon: was auf den Arm wartet
    this.halt = 0; // ms, um die sie zurückgestellt sind; 0 = das Kapitel läuft
    addEventListener('pointerdown', () => this.eile(), { capture: true, passive: true });
    addEventListener('focusin', (e) => { if (e.target.closest?.('.text') && e.target.matches('a, button, input')) this.weg(); }); // nie ein Fokus, den man nicht sieht
    document.addEventListener('click', (e) => {
      const k = A.regie?.kap[this.z];
      if (e.target.closest('[data-technik-taste]') && this.darf()) this.los(k, 0, '.fach, .ff > div, .i-z > li, .wegkette > li');
    });
  }
  darf() { return !RUHIG && !this.A.pause && !this.A.direkt && this.A.laeuft && this.A.regie.quer; }
  /** je Bild vor den Texten: Wie weit ist welcher Text da (k.tt)? Unabhängig davon, wie weit die Kamera noch fliegen muss */
  takt(dt) {
    const { A } = this, R = A.regie, frei = this.darf(), z = frei ? A.sprung ?? R.weiter?.i ?? R.akt : R.akt;
    let alt = 0;
    for (const k of R.kap) {
      if (!frei) k.tw = k.te;
      else if (k.i !== z) alt = Math.max(alt, k.tw = Math.max(0, (k.tw || 0) - dt / GEHT));
    }
    const n = R.kap[z];
    if (frei && !alt) n.tw = Math.min(1, (n.tw || 0) + dt / KOMMT);
    for (const k of R.kap) {
      k.tt = frei ? weich(k.tw) : k.te;
      k.greifbar = k.tt > 0.5 && (!frei || k.te > 0.02); // vorher gehörten die Tasten noch zum Kapitel davor
    }
    this.z = z;
    if (!frei) {
      this.gezeigt = n;
      this.weg();
      return;
    }
    if (this.kap && this.kap !== n && !this.kap.tt) this.weg();
    if (n !== this.gezeigt && n.tt) {
      this.gezeigt = n;
      if (!R.zu) this.los(n);
    }
    if (this.halt && this.kap === n && n.te > 0.02) this.ankunft(n);
  }
  /** Start der Seite: beginnt, während der Ladebildschirm weicht (css/laden.css) */
  anfang(k) {
    this.gezeigt = k;
    k.tw = 1;
    this.los(k, 350);
  }
  /** nur = Auswahl innerhalb des Kapitels (Technik dahinter) */
  los(k, spaeter = 0, nur = null) {
    this.weg();
    this.kap = k;
    const L = nur ? [...k.el.querySelectorAll(nur)].filter(da).map((x) => [[x], PAUSE.teil]) : folge(k);
    let t = 0;
    const ab = L.map(([, pause], i) => (t += i ? pause : 0)), enger = Math.min(1, LAENGSTENS / (t || 1)) * (k.bekannt && !nur ? WIEDER : 1), dauer = DAUER * (k.bekannt ? 0.8 : 1),
      halt = nur || k.te > 0.02 ? 0 : (this.A.regie.weiter?.dauer || 0) * 1000 + 600; // spätestens dann stehen auch die Tasten da
    /* wer schon eine eigene Verschiebung hat (Namen rund um den Ring), blendet nur ein */
    const steigt = L.map(([E]) => E.map((e) => !E.fest && !e.ownerSVGElement && getComputedStyle(e).translate === 'none'));
    L.forEach(([E], i) => {
      const bereit = spaeter + ab[i] * enger, wartet = halt && E.some((e) => e.closest(WARTET) || e.querySelector(WARTET));
      E.forEach((e, j) => {
        const a = e.animate(
          { opacity: 0, ...(steigt[i][j] && { translate: '0 .6rem' }), offset: 0 },
          { duration: dauer, delay: bereit + (wartet ? halt : 0), easing: KURVE, fill: 'backwards' }
        );
        this.lauf.push(a);
        if (wartet) this.warten.push([a, i, bereit]);
      });
    });
    this.halt = halt;
    if (!nur) k.schilderAb = halt ? Infinity : this.A.zeit + spaeter / 1000 + SCHILDER[0];
    k.bekannt = true;
  }
  /** Das Kapitel läuft: Jetzt kommen Tasten, Auftrag und Schilder, jedes nicht früher als an seiner Stelle in der Reihe */
  ankunft(k) {
    let n = -1, vor = null;
    for (const [a, i, bereit] of this.warten.splice(0)) {
      if (i !== vor) n++;
      vor = i;
      const jetzt = a.currentTime ?? 0;
      a.currentTime = jetzt + this.halt + bereit - Math.max(bereit, jetzt + n * PAUSE.teil);
    }
    this.halt = 0;
    k.schilderAb = this.A.zeit + SCHILDER[0];
  }
  /** Wer schon klickt, wartet nicht auf den Rest: Alles steht da, nur die Tasten kommen weiter erst mit dem Arm */
  eile() {
    const wartet = this.warten.map(([a]) => a);
    for (const a of this.lauf) if (!wartet.includes(a)) a.finish();
  }
  /** Ende der Reihe: Alles steht sofort da */
  weg() {
    for (const a of this.lauf) a.cancel();
    this.lauf = [];
    this.warten = [];
    this.halt = 0;
    if (this.kap) this.kap.schilderAb = null;
    this.kap = null;
  }
}
/** Darf das n-te Schild dieses Kapitels schon erscheinen? */
export const schildDa = (A, k, n) => k.schilderAb == null || A.zeit > k.schilderAb + Math.min(n, 10) * SCHILDER[1];
