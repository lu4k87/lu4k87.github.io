// Kleine Rechenhilfen + Sprache (DE/EN)
export const RUHIG = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const anteil = (x, a, b) => klemm((x - a) / (b - a));
export const weich = (k) => k * k * (3 - 2 * k);
export const sanft = (k) => k * k * k * (k * (6 * k - 15) + 10);
export const stufe = (x, a, b) => weich(anteil(x, a, b));
export const misch = (a, b, k) => a + (b - a) * k;
/** weiches Nachführen, unabhängig von der Bildrate */
export const nach = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
/** Feder ohne Überschwingen: fährt weich an und weich aus, unabhängig von der Bildrate. o[n] = Wert, o[n + 'V'] = Tempo; zeit (s) = Nachlauf hinter einem bewegten Ziel */
export const feder = (o, n, ziel, zeit, dt) => {
  const v = n + 'V', w = 2 / zeit, d = o[n] - ziel, s = ((o[v] || 0) + w * d) * dt, e = Math.exp(-w * dt);
  o[v] = ((o[v] || 0) - w * s) * e;
  return o[n] = ziel + (d + s) * e;
};
/** Zwei Federn hintereinander: fährt aus dem Stand ohne jeden Ruck an und rollt lang aus. Ein Sprung des Ziels wird höchstens 0,9 / zeit seiner Größe je Sekunde schnell */
export const kette = (o, n, ziel, zeit, dt) => {
  o[n + '_'] ??= o[n];
  return feder(o, n, feder(o, n + '_', ziel, zeit / 2, dt), zeit / 2, dt);
};
/** Zeichen „vergrößern“ (.auf) und „verkleinern“ (.zu): Live-Fenster und Bildschirme */
export const KNOPF = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="auf" d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/><path class="zu" d="M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7"/></svg>`;
export const pausiere = (ms) => new Promise((r) => setTimeout(r, ms));
/** Netzaussetzer überbrücken: holen() bis zu dreimal versuchen, mit wachsender Pause */
export const nochmal = async (holen) => {
  for (const ms of [400, 1500]) try { return await holen(); } catch { await pausiere(ms); }
  return holen();
};
/** JSON-Datei holen, Netzaussetzer eingerechnet */
export const holeJson = (url) => nochmal(async () => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
});
export const rad = Math.PI / 180;
export const winkelnah = (w, bei) => bei + Math.atan2(Math.sin(w - bei), Math.cos(w - bei));

let en = false;
const urtext = new WeakMap(), hoerer = [];
export const T = (de, e) => (en ? e : de);
export const istEn = () => en;
export const beiSprache = (f) => {
  hoerer.push(f);
  f(en);
};
const FELDER = [
  ['data-en', null],
  ['data-en-aria', 'aria-label'],
  ['data-en-alt', 'alt'],
  ['data-en-content', 'content']
];
const setze = (el, attr, ziel) => {
  if (!urtext.has(el)) urtext.set(el, {});
  const o = urtext.get(el);
  if (!(attr in o)) o[attr] = ziel ? el.getAttribute(ziel) : el.dataset.de ?? el.innerHTML; // data-de: Der Ladebildschirm steht schon vor app.js englisch da
  const w = en ? el.getAttribute(attr) : o[attr];
  if (ziel) el.setAttribute(ziel, w);
  else el.innerHTML = w;
};
/** später erzeugte Teile (Schilder, Griffe) gleich in der gewählten Sprache zeigen */
export const sprachlich = (el) => {
  if (en) for (const [attr, ziel] of FELDER) if (el.hasAttribute(attr)) setze(el, attr, ziel);
};
export function setzeSprache(neu) {
  en = neu;
  const W = document.documentElement;
  W.lang = en ? 'en' : 'de';
  for (const [attr, ziel] of FELDER) for (const el of document.querySelectorAll(`[${attr}]`)) setze(el, attr, ziel);
  document.title = en ? W.dataset.titelEn : W.dataset.titelDe;
  hoerer.forEach((f) => f(en));
}
