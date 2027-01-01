// Freie Höhe der Textspalte (User 2026-12-25, Vorschau „Mensch und Roboter zuerst“, Luft:C): Erst wächst der Inhalt unter der Überschrift, dann die
// Abstände, beides mit Obergrenze. Die Übersicht wird zur Wählscheibe (anordnung.css: .scheibe). Volle Kapitel (.eng) behalten ihre Größen, nur ihre Abstände
// wachsen (User 2026-12-31: Die Blöcke klebten aneinander, obwohl darunter Platz war). Szenen bleiben, wie sie sind.
const zurueck = [];
let stand = '';
const setz = (e, name, wert) => {
  e.style.setProperty(name, wert);
  zurueck.push(() => e.style.removeProperty(name));
};
/** Fenster und Texthöhen: Sind sie wie beim letzten Mal (nur andere Bildfeinheit), bleibt alles stehen, das Verteilen kostet sonst ein Bild */
const lage = (R) => [innerWidth, innerHeight, ...R.kap.map((k) => k.el.querySelector('.text').offsetHeight)].join();
/** Alles wieder auf die Maße aus dem CSS stellen; true = danach neu verteilen */
export const luftWeg = (R) => {
  if (stand === lage(R)) return false;
  for (const f of zurueck.splice(0)) f();
  return true;
};
/** Freie Höhe unter dem Text (px); 14 px bleiben: Live-Werte in den Geräten können eine Zeile umbrechen */
const frei = (k) => k.unten - k.oben - k.text.offsetHeight - 14;
const abstand = (e) => parseFloat(getComputedStyle(e).rowGap) || 0;
const teile = (b) => [...b.children].filter((x) => x.offsetHeight > 1 && getComputedStyle(x).position !== 'absolute');
/** So viele Elemente sind breiter als ihr Platz (zu langes Wort in einer Kachel) */
const zuBreit = (x) => [...x.querySelectorAll('*')].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1).length;

/** So viele Pixel ragt neben dem Ring insgesamt heraus. Der Ring selbst zählt nicht: Klein blendet er seine Wörter aus, die sonst als Überstand gelten */
const ragt = (I, ring) => [...I.querySelectorAll('*')].reduce((n, e) => n + (!ring.contains(e) && e.clientWidth && e.scrollWidth > e.clientWidth + 1 ? e.scrollWidth - e.clientWidth : 0), 0);

/** Übersicht: Ring so groß wie möglich, jeder Name steht an seinem Zeichen. Bringt das nichts (schmale oder flache Fenster), bleibt die Liste neben dem Ring */
function scheibe(k, rad, rem) {
  const alt = rad.querySelector('.i-r').offsetWidth;
  rad.classList.add('scheibe');
  rad.style.setProperty('--d', '0px');
  const halb = rad.offsetWidth / 2,
    breit = [...rad.querySelectorAll('.wahl a')].map((a) => {
      a.style.width = 'min-content'; // lange Namen brechen notfalls um
      const w = a.offsetWidth;
      a.style.width = '';
      return (halb - w) / (Math.abs(a.style.getPropertyValue('--x')) * 0.425);
    }),
    d = Math.floor(Math.min(frei(k) - 4.2 * rem, rad.offsetWidth * 0.88, ...breit)), weg = () => {
      rad.classList.remove('scheibe');
      rad.style.removeProperty('--d');
    };
  if (d * 0.8 < alt * 1.05) return weg();
  rad.style.setProperty('--d', d + 'px');
  zurueck.push(weg);
}
/** Schrift, Kacheln und Zeilen unter dem Kopf: höchstens ein Fünftel größer; passt ein Wort dann nicht mehr in seine Kachel, bleibt der Block, wie er war */
function groesser(k, b, f) {
  const T = teile(b).filter((x) => !x.matches('.kk, .tipp') && !x.querySelector('.i-r')), h = T.reduce((s, x) => s + x.offsetHeight, 0);
  if (!h) return;
  const z = (1 + Math.min(0.2, f * 0.5 / h)).toFixed(3), eng = T.map(zuBreit);
  T.forEach((x, i) => {
    setz(x, 'zoom', z);
    if (zuBreit(x) > eng[i]) x.style.removeProperty('zoom');
  });
  if (frei(k) < 0) for (const x of T) x.style.removeProperty('zoom');
}
/** R = Regie (regie.js): Kapitel mit gemessenem Text */
export function entzerren(R) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  for (const k of R.kap) {
    const b = k.el.querySelector('.bau');
    const voll = k.el.matches('.eng');
    if (!b || k.el.dataset.form === 'szene' || frei(k) < (voll ? 0 : 1.5 * rem)) continue;
    const wahl = !voll && b.querySelector('.rad-w'), ring = !voll && !wahl && b.querySelector('.inst > .i-r');
    if (wahl) scheibe(k, wahl, rem);
    else if (!voll && frei(k) > 6 * rem && !b.querySelector('.satzbau')) groesser(k, b, frei(k));
    if (ring) {
      const I = ring.parentElement, w = ring.offsetWidth, stell = (z) => { for (const n of ['--ring', '--ring-t']) setz(I, n, z.toFixed(0) + 'px'); };
      stell(w * 0.8);
      const eng = ragt(I, ring);
      let z = Math.min(w * 1.55, w + frei(k) * 0.5, I.offsetWidth * 0.62);
      /* Tasten und Kennzahlen links und rechts behalten ihre Breite: Notfalls wächst der Ring weniger oder gibt etwas ab */
      for (; stell(z), z > w * 0.8 && ragt(I, ring) > eng; z -= 12);
      if (Math.abs(z - w) <= 4) for (const n of ['--ring', '--ring-t']) I.style.removeProperty(n);
    }
    for (const e of b.querySelectorAll('.tafeln, .ff, .psys, .zonenliste, .plaetze')) {
      const f = frei(k), g = abstand(e);
      if (f <= 2 * rem) continue;
      const neu = Math.min(g + f * 0.06, g + 1.4 * rem).toFixed(0) + 'px';
      setz(e, 'row-gap', neu);
      if (voll && e.matches('.ff')) setz(e, 'column-gap', neu); // Kacheln: waagerecht so viel wie senkrecht
    }
    const n = teile(b).length - 1;
    for (let i = b.querySelector('.satzbau, :scope > :is(h4, .s-k)') ? 3 : 1; i > 0; i--) { // Satz an die KI: Karten nebeneinander, Technik auf einer Fläche. Es gibt weniger Lücken als Blöcke, unter Gruppenüberschriften sind sie kleiner: Der Rest wird nachverteilt
      const g = abstand(b), f = frei(k);
      if (n > 0 && f > 0) for (const x of ['row-gap', '--luecke']) setz(b, x, Math.max(g, Math.min(g + f * 0.92 / n, 3.2 * rem)).toFixed(0) + 'px');
    }
    const kopf = b.querySelector('.kk'), kg = abstand(kopf);
    if (kopf.firstElementChild.matches('h2')) setz(kopf, 'row-gap', Math.max(kg, Math.min(kg + Math.max(0, frei(k)) * 0.2, 1.1 * rem)).toFixed(0) + 'px');
  }
  stand = lage(R);
}
