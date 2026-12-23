/* Eine Suche über Unterlagen, Fragen, Funktionen, Steuerwege und Geräte */
import {D, sprache, t} from './sprache.js';
import {esc} from './teile.js';
const platt = s =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u2060]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[\u00a0\u202f]/g, ' ');
export const artName = a =>
  ({
    unterlage: t('Unterlage', 'Document'),
    weg: t('Steuerweg', 'Control mode'),
    frage: t('Frage', 'Question'),
    funktion: t('Funktion', 'Function'),
    geraet: t('Gerät', 'Device'),
  })[a];
/* g = Gewicht der Art, auf = Kennung für das Ereignis „waehle“ */
const baue = () => {
  const bereich = Object.fromEntries(D.BER.map(b => [b.i, b.n]));
  return [
    ...D.DOK.map(d => ({art: 'unterlage', t: d.t, x: d.x, u: d.u, g: 3})),
    ...D.MEHR.map(d => ({
      art: 'unterlage',
      t: d.t,
      x: d.x || t('Abschnitt im Handbuch', 'Section in the manual'),
      u: d.u,
      g: 2.2,
    })),
    ...D.WEGE.map(w => ({art: 'weg', t: w.n, x: w.s, h: '#steuer', auf: w.i, g: 2.6})),
    ...D.FAQ.map(f => ({art: 'frage', t: f.q, x: f.a, f, k: f.k, h: '#doku', auf: 'faq-' + f.i, g: f.top ? 2.2 : 1.8})),
    ...D.FN.map(f => ({art: 'funktion', t: f.t, x: f.d, k: bereich[f.a], h: '#atlas', auf: f.i, g: 1.6})),
    ...D.GER.map(g => ({art: 'geraet', t: g.n, x: g.d, h: '#aufbau', auf: g.i, g: 1.8})),
  ].map(o => ({...o, pt: platt(o.t), px: platt(o.x), pk: platt(o.k || '')}));
};
const verzeichnis = {};
/* Treffer im Titel zählen mehr als im Thema, im Thema mehr als im Text; jedes Wort muss vorkommen */
const punkte = (o, wort) => {
  const i = o.pt.indexOf(wort);
  if (i === 0) return 9;
  if (i > 0) return /[\s|(/·-]/.test(o.pt[i - 1]) ? 7 : 4;
  return o.pk.includes(wort) ? 2 : o.px.includes(wort) ? 1.2 : 0;
};
export function finde(q, max = 40, art) {
  const worte = platt(q).split(/\s+/).filter(Boolean);
  if (!worte.length) return [];
  const l = [];
  for (const o of (verzeichnis[sprache] ??= baue())) {
    if (art && o.art !== art) continue;
    const p = worte.map(w => punkte(o, w));
    if (p.every(Boolean)) l.push([p.reduce((a, b) => a + b) * o.g, o]);
  }
  return l
    .sort((a, b) => b[0] - a[0])
    .slice(0, max)
    .map(x => x[1]);
}
export const mark = (text, q) => {
  const w = q
    .trim()
    .split(/\s+/)
    .filter(x => x.length > 1)
    .map(x => esc(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return w.length ? esc(text).replace(new RegExp(`(${w.join('|')})`, 'gi'), '<mark>$1</mark>') : esc(text);
};
