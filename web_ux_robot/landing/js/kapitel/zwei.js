// Texte in beiden Sprachen für Karten, die erst im Kapitel entstehen: Der Umschalter der Seite findet sie über data-en und data-en-aria
import { sprachlich } from '../hilfe.js';
const zu = (s) => s.replace(/"/g, '&quot;');
export const TT = (de, en) => `<z-t data-en="${zu(en)}">${de}</z-t>`;
export const ARIA = (de, en) => `aria-label="${zu(de)}" data-en-aria="${zu(en)}"`;
export const beide = (el) => el.querySelectorAll('[data-en], [data-en-aria]').forEach(sprachlich);
