// Inhalte erscheinen nacheinander (User 2026-12-28: „nach und nach einblenden“; 2026-12-29: „langsam … mit dezenten fade effekten“, Aufbau:A): Kopf, Kernsatz, Ring mit seinen Namen, Zahlen, der Satz unten.
// Der alte Text geht gleich nach dem Klick. Während die Kamera fliegt, kommt nur der Kopf; der Rest baut sich auf, sobald sie im Kapitel ist. Vorher stand bei der Ankunft schon alles da, und niemand sah den Aufbau.
// Nur in breiten Fenstern mit 3D, schmal bringt das Scrollen die Inhalte selbst nacheinander. Ein Klick oder die Tab-Taste zeigt den Rest auf der Stelle, Ziehen an der Szene nicht.
import { RUHIG, weich } from './hilfe.js';

const DAUER = 1300, // ms je Element
  LAENGSTENS = 3800, // ms bis zum Beginn des letzten Elements; bei vielen Elementen rücken alle enger zusammen
  WIEDER = 0.7, // so lang dauert es, wenn der Besucher das Kapitel schon kennt
  KURVE = 'cubic-bezier(.33, .1, .3, 1)', // weicher Beginn: --aus (tokens.css) wäre nach einem Drittel der Zeit fast fertig
  PAUSE = { blatt: 520, kopf: 380, block: 420, teil: 190 }, // ms zum Element davor
  DICHT = 160, // ms zwischen Tasten, die nach dem Arm noch nachkommen
  KOPF = '.kk, .kk *, .teil, h1, h2', // kommt schon während der Fahrt
  GANZ = 'h1, h2, h3, p, li, button, a, img, svg, address, dl > div, .paarwahl, .striche, .mass, .stand, .wechsel, .kreuz', // erscheint als Ganzes
  WARTET = ':is(.taste, input, .auftrag, .dialog, .staffel):not(.technik)', // gehört zum Arm: erst, wenn das Kapitel läuft
  SCHILDER = [0.7, 0.3], // s bis zum ersten Schild am Arm, s je weiteres
  GEHT = 0.4, // s, bis der alte Text weg ist
  KOMMT = 0.5; // s, bis die Fläche des neuen Textes steht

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
  const satz = inst.querySelector(':scope > .fertig'); // „Sätze und VLA“: Satz an die KI über den Tasten (js/radpult.js)
  if (satz) yield [satz];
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
  const neben = k.el.querySelector('.halt > .bib'); // Bibliothek neben der Szene (kapitel/ueben.js)
  if (neben) for (const e of zerlegt(neben)) L.push([e, PAUSE.teil]);
  const leiste = k.el.querySelector('.wegband');
  if (leiste) {
    let art = 'block';
    for (const x of leiste.querySelectorAll('.untertitel > p:not(.spur), .spur > *, .wegkette > li')) if (da(x)) {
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
    this.warten = []; // davon: was auf die Kamera wartet; arm = Tasten und Auftrag, die auch ein Klick nicht vorzieht
    this.halt = 0; // ms, um die sie zurückgestellt sind; 0 = das Kapitel läuft
    let ab = null; // hier ging der Finger oder die Maustaste herunter
    addEventListener('pointerdown', (e) => {
      ab = [e.clientX, e.clientY];
      if (e.target.closest?.('.text, .bib')) this.eile();
    }, { capture: true, passive: true });
    addEventListener('pointerup', (e) => { if (ab && Math.hypot(e.clientX - ab[0], e.clientY - ab[1]) < 6) this.eile(); }, { capture: true, passive: true });
    addEventListener('focusin', (e) => { if (e.target.closest?.('.text, .bib') && e.target.matches('a, button, input')) this.weg(); }); // nie ein Fokus, den man nicht sieht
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
  /** Start der Seite: beginnt, während der Ladebildschirm weicht (js/uebergang.js, css/laden.css) */
  anfang(k, spaeter = 350) {
    this.gezeigt = k;
    k.tw = 1;
    this.los(k, spaeter);
  }
  /** nur = Auswahl innerhalb des Kapitels (Technik dahinter) */
  los(k, spaeter = 0, nur = null) {
    this.weg();
    this.kap = k;
    const L = nur ? [...k.el.querySelectorAll(nur)].filter(da).map((x) => [[x], PAUSE.teil]) : folge(k);
    const halt = nur || k.te > 0.02 ? 0 : (this.A.regie.weiter?.dauer || 0) * 1000 + 600, // spätestens dann steht alles da
      rest = halt ? L.findIndex(([E]) => !E.every((e) => e.matches(KOPF))) : -1; // ab hier wartet die Reihe auf die Kamera und zählt von vorn
    let t = 0;
    const ab = L.map(([, pause], i) => (t = i === rest ? 0 : t + (i ? pause : 0))), enger = Math.min(1, LAENGSTENS / (Math.max(...ab) || 1)) * (k.bekannt && !nur ? WIEDER : 1), dauer = nur ? 700 : DAUER * (k.bekannt ? 0.8 : 1);
    this.kopfEnde = rest > 0 ? spaeter + (ab[rest - 1] + PAUSE.block) * enger : 0;
    /* wer schon eine eigene Verschiebung hat (Namen rund um den Ring), blendet nur ein */
    const steigt = L.map(([E]) => E.map((e) => !E.fest && !e.ownerSVGElement && getComputedStyle(e).translate === 'none'));
    L.forEach(([E], i) => {
      const bereit = spaeter + ab[i] * enger, arm = !!halt && E.some((e) => e.closest(WARTET) || e.querySelector(WARTET)), wartet = arm || (rest >= 0 && i >= rest);
      E.forEach((e, j) => {
        const a = e.animate(
          { opacity: 0, ...(steigt[i][j] && { translate: '0 .5rem' }), offset: 0 },
          { duration: dauer, delay: bereit + (wartet ? halt : 0), easing: KURVE, fill: 'backwards' }
        );
        this.lauf.push(a);
        if (wartet) this.warten.push({ a, i, bereit, arm });
      });
    });
    this.halt = halt;
    if (!nur) k.schilderAb = halt ? Infinity : this.A.zeit + spaeter / 1000 + SCHILDER[0];
    k.bekannt = true;
  }
  /** Die Kamera ist im Kapitel: Jetzt läuft der Rest der Reihe, frühestens nach dem Kopf. Hat schon jemand geklickt, kommen die Tasten dicht hintereinander */
  ankunft(k) {
    let n = -1, vor = null;
    for (const { a, i, bereit } of this.warten.splice(0)) {
      if (a.playState === 'finished') continue;
      if (i !== vor) n++;
      vor = i;
      const jetzt = a.currentTime ?? 0, noch = this.eilig ? n * DICHT : bereit + Math.max(0, this.kopfEnde - jetzt);
      a.currentTime = this.halt + bereit - noch;
    }
    this.halt = 0;
    k.schilderAb = this.A.zeit + SCHILDER[0];
  }
  /** Wer schon klickt, wartet nicht auf den Rest: Alles steht da, nur die Tasten kommen weiter erst mit dem Arm */
  eile() {
    const tasten = this.warten.filter((x) => x.arm).map((x) => x.a);
    for (const a of this.lauf) if (!tasten.includes(a)) a.finish();
    this.eilig = true;
  }
  /** Ende der Reihe: Alles steht sofort da */
  weg() {
    for (const a of this.lauf) a.cancel();
    this.lauf = [];
    this.warten = [];
    this.halt = 0;
    this.eilig = false;
    if (this.kap) this.kap.schilderAb = null;
    this.kap = null;
  }
}
/** Darf das n-te Schild dieses Kapitels schon erscheinen? */
export const schildDa = (A, k, n) => k.schilderAb == null || A.zeit > k.schilderAb + Math.min(n, 10) * SCHILDER[1];
