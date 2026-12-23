/* Sprache der Projekt-Doku: t(deutsch, englisch) für feste Texte, D für die Inhalte aus daten.js (englisch: daten_en.js darübergelegt).
   Nach setzeSprache() baut app.js alle Bereiche neu auf, die Texte lesen deshalb nur beim Aufbau. */
import * as DE from './daten.js';
import EN from './daten_en.js';
export let sprache = 'de';
export const D = {};
/* Namen, Bindestrich-Wörter und Zahl + Einheit bleiben in einer Zeile */
export const schutz = s =>
  s
    .replace(/\b(UX|Robot) \| (Digital Twin)?/g, (_, a, b) => `${a}\u00a0|\u2060\u00a0${b ? 'Digital\u00a0Twin' : ''}`)
    .replace(/\bUX Lab\b/g, 'UX\u00a0Lab')
    .replace(/\b(E|KI|AI|UX|Z|5|9241|Server)-(?=\w)/g, '$1\u2060-\u2060')
    .replace(/(\d) (?=(?:mm|cm|ms|s|Hz|fps|px|GB|V)\b|%)/g, '$1\u00a0')
    .replace(/\b(Quest|Lite|Glasses|Series|Motion|Leap|Precision|ISO|Apache|ROS) (?=\d)/g, '$1\u00a0')
    .replace(/(\d) : (?=\d)/g, '$1\u202f:\u202f');
export const t = (de, en) => schutz(sprache === 'de' ? de : en);
export const zitat = s => (sprache === 'de' ? `„${s}“` : `“${s}”`);
/* Kennungen und Zeichnungen bleiben, wie sie sind; Bilder und Links gelten ab diesem Ordner */
const lies = (o, k) => {
  if (typeof o === 'string') {
    if (k === 'img' || k === 'u') return o.startsWith('.') ? new URL(o, import.meta.url).href : o;
    return k === 'i' || k === 'svg' ? o : schutz(o);
  }
  if (Array.isArray(o)) return o.map(x => lies(x, k));
  return o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([n, v]) => [n, lies(v, n)])) : o;
};
export function setzeSprache(s) {
  sprache = s === 'en' ? 'en' : 'de';
  document.documentElement.lang = sprache;
  for (const [n, de] of Object.entries(DE)) {
    const en = sprache === 'en' && EN[n];
    D[n] = lies(!en ? de : Array.isArray(en) ? en : de.map(x => ({...x, ...en[x.i]})));
  }
}
