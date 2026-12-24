/* Projekt-Doku: baut Navigation, sechs Bereiche und Fuß auf; Sprache, Hell/Dunkel und Sprungziele.
   Sprache und Thema teilen sich alle Projektseiten (localStorage project_docs_lang, project_docs_theme). */
import {$, ico} from './teile.js';
import {D, t, sprache, setzeSprache} from './sprache.js';
import {ruhig} from './buehne.js';
import nav from './nav.js';
import start from './start.js';
import steuer from './steuer.js';
import befehl from './befehl.js';
import atlas from './atlas.js';
import aufbau from './aufbau.js';
import doku from './doku.js';
const STAND = '2026-12-24'; // bei jeder inhaltlichen Änderung nachziehen
const root = document.documentElement;
const merke = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ohne Speicher gilt die Wahl nur bis zum Neuladen */
  }
};

/* ---------- Aufbau: nav zuletzt, sie misst die Bereiche ---------- */
const TEILE = [
  ['#start>.inhalt', start],
  ['#steuer>.inhalt', steuer],
  ['#befehl>.inhalt', befehl],
  ['#atlas>.inhalt', atlas],
  ['#aufbau>.inhalt', aufbau],
  ['#doku>.inhalt', doku],
  ['#kontakt', fuss],
  ['#nav', nav],
];
let abbau = [];
function montiere() {
  abbau.forEach(f => f?.());
  document.title = t('Projekt-Doku · UX Robot', 'Project docs · UX Robot');
  $('.sprung').textContent = t('Zum Inhalt', 'Skip to content');
  abbau = TEILE.map(([s, bau]) => bau($(s), {D}));
}
function fuss(z) {
  const stand = new Date(STAND + 'T12:00').toLocaleDateString(sprache === 'de' ? 'de-DE' : 'en-GB', {
    day: '2-digit',
    month: sprache === 'de' ? '2-digit' : 'long',
    year: 'numeric',
  });
  z.innerHTML = `<div class="wrap fuss"><div><h2>${t('Live erleben: im UX-Labor oder im Browser', 'See it live: in the UX Lab or in the browser')}</h2><p class="lead">${t('Vorführung, Fragen oder Nachbau im eigenen Labor: Schreib eine E-Mail.', 'A demo, questions or a replica in your own lab: write an email.')}</p><div class="knoepfe"><a class="knopf" href="mailto:marius.kaul@hochschule-rhein-waal.de">${ico('mail')}${t('E-Mail schreiben', 'Write an email')}</a><a class="knopf leise" href="https://lu4k87.github.io/" target="_blank" rel="noopener">${t('Weitere Projekte', 'More projects')}</a></div></div><dl><div><dt>${t('Kontakt', 'Contact')}</dt><dd>Marius Kaul, ${t('UX-Labor', 'UX Lab')}<br>${t('Hochschule Rhein-Waal', 'Rhine-Waal University of Applied Sciences')}</dd></div><div><dt>Code</dt><dd>${t('Derzeit privat, Veröffentlichung unter Apache 2.0 geplant', 'Currently private, release under Apache 2.0 planned')}</dd></div><div><dt>${t('Stand', 'Last updated')}</dt><dd>${stand}</dd></div></dl></div>`;
}

/* ---------- Sprungziele: Bereiche, Einträge und die Anker der alten Seite ---------- */
// prettier-ignore
const ALT = {
  hero: 'start', features: 'start', ueberblick: 'start', teilhabe: 'steuer', tm: 'steuer', nui: 'steuer',
  webapps: 'aufbau', hardware: 'aufbau', architektur: 'aufbau', technik: 'aufbau', panel: 'befehl', loop: 'befehl',
  'atlas-sec': 'atlas', 'atlas-list': 'atlas', showcase: 'doku', unterlagen: 'doku', vorstellen: 'doku',
  verstehen: 'doku', einrichten: 'doku', bedienen: 'doku', faq: 'doku',
};
export function ziel(hash) {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  if (!id) return null;
  if (ALT[id]) return {bereich: ALT[id]};
  if (D.FAQ.some(f => 'faq-' + f.i === id)) return {bereich: 'doku', auf: id};
  if (D.FN.some(f => f.i === id)) return {bereich: 'atlas', auf: id};
  const [b, ...rest] = id.split('-'); // #steuer-pad, #befehl-ki, #atlas-safe, #aufbau-zed
  return document.getElementById(b)?.matches('.bereich,#kontakt') ? {bereich: b, auf: rest.join('-')} : null;
}
function springe(z, sanft = true) {
  document.getElementById(z.bereich).scrollIntoView({behavior: sanft && !ruhig.matches ? 'smooth' : 'instant'});
  if (z.auf) dispatchEvent(new CustomEvent('waehle', {detail: z.auf}));
}

/* ---------- Bedienung ---------- */
function thema() {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  merke('project_docs_theme', root.dataset.theme);
  farbleiste();
}
const farbleiste = () => ($('meta[name=theme-color]').content = root.dataset.theme === 'dark' ? '#0d0f11' : '#edf3f4');
function andereSprache() {
  const da = [...document.querySelectorAll('.bereich')].findLast(e => e.getBoundingClientRect().top <= innerHeight * 0.42),
    oben = da?.getBoundingClientRect().top || 0;
  setzeSprache(sprache === 'de' ? 'en' : 'de');
  merke('project_docs_lang', sprache);
  montiere();
  if (da) scrollBy({top: da.getBoundingClientRect().top - oben, behavior: 'instant'});
  $('[data-sprache]').focus({preventScroll: true});
}
addEventListener('click', e => {
  if (e.target.closest('[data-thema]')) return thema();
  if (e.target.closest('[data-sprache]')) return andereSprache();
  const a = e.target.closest('a[href^="#"]'),
    z = a && ziel(a.hash);
  if (!z) return;
  e.preventDefault();
  springe({...z, auf: a.dataset.auf || z.auf});
  history.replaceState(null, '', a.hash);
});
addEventListener('hashchange', () => {
  const z = ziel(location.hash);
  if (z) springe(z);
});

setzeSprache(root.lang);
farbleiste();
montiere();
/* Schrift und Höhe der Bereiche stehen erst nach dem ersten Bild fest */
const erst = ziel(location.hash);
if (erst) document.fonts.ready.then(() => requestAnimationFrame(() => springe(erst, false)));
