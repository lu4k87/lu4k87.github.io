// Bedient den Nachbau von UX | Control Interface: aufgezeichnete Zustände setzen, Maus zeigen, Werte schreiben
import { holeJson, nochmal } from '../js/hilfe.js';
const melde = (nachbau) => parent !== window && parent.postMessage({ nachbau }, '*');
if ([...document.querySelectorAll('link[rel=stylesheet]')].some((l) => !l.sheet)) throw new Error('Gestaltung fehlt');
window.gestartet = true; // js/rcu.js: fehlt das nach dem Laden, kam eine Datei nicht an, und das Fenster lädt neu
const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'de', H = document.documentElement;
const D = await holeJson(`zustaende_${lang}.json`).catch((e) => { melde('weg'); throw e; });
const el = new Map(), fest = new Map(), $ = (s) => document.querySelector(s);
const geladen = new Map();
/** Bild url auf die Leinwand c, ein schon geladenes sofort */
const male = async (c, url) => {
  if (!url) return;
  let i = geladen.get(url);
  if (!i?.complete || !i.naturalWidth) i = await nochmal(async () => {
    const neu = new Image();
    neu.src = url;
    await neu.decode();
    geladen.set(url, neu);
    return neu;
  });
  if (c.soll === url) c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0, c.width, c.height);
};
const bild = (c, url) => { if (c.soll !== url) male(c, c.soll = url).catch(() => { if (c.soll === url) c.soll = ''; }); };
const wert = (e) => { const a = {}; for (const { name, value } of e.attributes) if (name !== 'data-k' && name !== 'data-roll') a[name] = value; return a; };
for (const e of document.querySelectorAll('[data-k]')) {
  const k = +e.dataset.k, a = wert(e);
  if (e.localName === 'input') /checkbox|radio/.test(e.type) ? a[':c'] = +e.checked : a[':v'] = e.value;
  if (e.localName === 'textarea') a[':v'] = e.value;
  if (e.localName === 'select') a[':i'] = e.selectedIndex;
  if (D.bilder[k]) bild(e, a[':b'] = D.bilder[k]);
  el.set(k, e);
  fest.set(k, { a, c: [...e.childNodes].map((x) => (x.nodeType === 3 ? x.data : x)) });
}
for (const e of document.querySelectorAll('[data-roll]')) { const [t, l] = e.dataset.roll.split(','); e.scrollTop = +t; e.scrollLeft = +l; }
const setzeA = (e, a) => {
  const { width: w, height: h } = e;
  for (const { name } of [...e.attributes]) if (!(name in a) && name !== 'data-k' && name !== 'data-roll') e.removeAttribute(name);
  for (const n in a) if (n[0] !== ':') { if (e.getAttribute(n) !== a[n]) e.setAttribute(n, a[n]); }
  if (':v' in a && e.value !== a[':v']) e.value = a[':v'];
  if (':c' in a) e.checked = !!a[':c'];
  if (':i' in a) e.selectedIndex = a[':i'];
  if (e.localName === 'canvas' && (e.width !== w || e.height !== h)) e.soll = ''; // neue Maße leeren die Leinwand
  if (a[':b']) bild(e, a[':b']);
};
const setzeC = (e, c) => {
  const n = e.childNodes;
  if (n.length === c.length && c.every((x, i) => (typeof x === 'string' ? n[i].nodeType === 3 : n[i] === x))) {
    c.forEach((x, i) => { if (typeof x === 'string' && n[i].data !== x) n[i].data = x; });
    return;
  }
  e.replaceChildren(...c);
};
const kinder = (c) => c.map((x) => (typeof x === 'number' ? el.get(x) || document.createTextNode('') : x));
/* Hintergrund in einem eigenen Element: Nur er bekommt das Loch, alles davor bleibt ganz */
const grund = document.createElement('div');
grund.className = 'grund';
grund.append(...[...document.querySelectorAll('.bg-shape')].map((e) => { const k = e.cloneNode(true); k.removeAttribute('data-k'); return k; }));
H.append(grund); // neben body: Zustände tauschen dessen Kinder aus
const glas = $('#panel-3d-centerpiece'), eckig = (x, y, w, h, r = 4) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
let jetzt = {}, schweb = null, tippt = null;
export const N = window.N = {
  namen: ['basis', ...Object.keys(D.zustand)], stand: 'basis',
  setze(name) {
    const neu = D.zustand[name] || {}, ks = new Set([...Object.keys(jetzt), ...Object.keys(neu)]);
    const s = schweb, t = tippt; N.schwebe(null); N.druecke(null);
    for (const k in neu) if (neu[k].length === 3 && !el.has(+k)) {
      const T = neu[k][0], e = T.startsWith('s:') ? document.createElementNS('http://www.w3.org/2000/svg', T.slice(2)) : document.createElement(T);
      e.dataset.k = k; el.set(+k, e);
    }
    for (const k of ks) {
      const e = el.get(+k), f = fest.get(+k), P = neu[k]; if (!e) continue;
      const a = P ? P.at(-2) || f?.a : f?.a, c = P ? (P.at(-1) ? kinder(P.at(-1)) : f?.c) : f?.c;
      if (a) setzeA(e, a);
      if (c) setzeC(e, c);
    }
    for (const k in neu) { const a = neu[k].at(-2); if (a && (':t' in a || ':l' in a)) { el.get(+k).scrollTop = a[':t'] || 0; el.get(+k).scrollLeft = a[':l'] || 0; } }
    const h = D.koepfe[name] || D.kopf; for (const n of ['class', 'style']) h[n] != null ? H.setAttribute(n, h[n]) : H.removeAttribute(n);
    jetzt = neu; N.stand = name; N.schwebe(s); N.druecke(t); N.leiste(N.auf); N.loch();
  },
  /** Fenster der 3D-Ansicht in Bildpunkten der Oberfläche */
  loch() {
    const r = $('#digital-twin-viewport').getBoundingClientRect();
    N.l = [r.x, r.y, r.width, r.height];
    const p = glas.getBoundingClientRect();
    grund.style.clipPath = `path(evenodd,"M0 0H1920V1080H0z${eckig(...N.l)}")`;
    H.style.setProperty('--loch-tafel', `path(evenodd,"M0 0H${p.width}V${p.height}H0z${eckig(r.x - p.x, r.y - p.y, r.width, r.height)}")`);
    return N.l;
  },
  /** sichtbares Element zu 'selektor' oder 'selektor|Beschriftung' (Anfang, Groß/klein egal) */
  finde(s) {
    if (typeof s !== 'string') return s;
    const i = s.lastIndexOf('|'), [sel, wort] = i > 0 && !s.includes('"', i) ? [s.slice(0, i), new RegExp('^\\s*(?:' + s.slice(i + 1).replaceAll('/', '|') + ')', 'i')] : [s];
    return [...document.querySelectorAll(sel)].find((e) => e.checkVisibility() && e.getBoundingClientRect().width > 0 && (!wort || wort.test(e.textContent)));
  },
  ort(s) {
    const r = N.finde(s)?.getBoundingClientRect();
    return r && [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height];
  },
  thema(t) { H.dataset.theme = t; },
  /** Deckung von allem, was über der 3D-Ansicht liegt (Werkzeugleiste, Kameras, Zielfeld) */
  ueber(a) { H.style.setProperty('--ueber', a); },
  /** Bereichsleiste mit Namen aufklappen wie beim Überfahren */
  leiste(an) {
    N.auf = an;
    $('#area-rail').classList.toggle('is-peek', !!an);
  },
  /** Ein Ziel in einer Liste ins Sichtfeld rollen (nur innerhalb der Liste, nie die Seite außen herum) */
  hole(s) {
    const e = s[0] !== '@' && N.finde(s);
    for (let x = e?.parentElement; x && x !== document.body; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)) {
      const a = e.getBoundingClientRect(), b = x.getBoundingClientRect(), d = Math.max(0, a.bottom + 26 - b.bottom) || Math.min(0, a.top - 10 - b.top);
      if (d) x.scrollTop += d * 0.25;
      return;
    }
  },
  schreibe(t) { const e = $('#vla-input'); if (e.value !== t) e.value = t; },
  /** Tasten, die im Nachbau etwas tun */
  aktiv(liste) { N.kann = liste; },
  zeigAktive() {
    const L = N.kann.flatMap((s) => { const i = s.lastIndexOf('|'); return i > 0 ? [N.finde(s)] : [...document.querySelectorAll(s)]; }).filter((e) => e?.checkVisibility());
    for (const e of L) e.animate([{ boxShadow: '0 0 0 0 rgb(46 230 200 / 0)' }, { boxShadow: '0 0 0 3px rgb(46 230 200 / .9), 0 0 18px 4px rgb(46 230 200 / .55)' }, { boxShadow: '0 0 0 0 rgb(46 230 200 / 0)' }], { duration: 1500, easing: 'ease-in-out' });
  },
  /** Messwerte des Arms: TCP in mm, Gelenke in Grad */
  werte(x, y, z, q) {
    const T = (s, t) => { const e = $(s); if (e && e.textContent !== t) e.textContent = t; };
    T('#jog-pose-x', x.toFixed(1)); T('#jog-pose-y', y.toFixed(1)); T('#jog-pose-z', z.toFixed(1)); T('#hud-floor-val', z.toFixed(0) + ' mm');
    document.querySelectorAll('#jog-joints-sum b').forEach((b, i) => { const t = q[i].toFixed(0).replace('-0', '0') + '°'; if (b.textContent !== t) b.textContent = t; });
  },
  /** Tabelle in Vision und Karte des Assistenten zeigen die Teile dort, wo sie in der Szene stehen: P = [x, y, z] von Würfel, Quader, Zylinder, s = Spitze des Arms (mm) */
  teile(P, s) {
    const T = (e, t) => { if (e && e.textContent !== t) e.textContent = t; }, weit = (p) => Math.hypot(...p.map((v, i) => v - s[i])).toFixed(0) + ' mm';
    if (N.stand === 'vision') {
      const Z = document.querySelectorAll('.vis-row');
      P.forEach((p, i) => { p.forEach((v, j) => T(Z[i].cells[j + 1], String(Math.round(v)).replace('-', '−'))); T(Z[i].cells[4], weit(p)); });
      T(Z[3].cells[4], weit([300, 0, 50])); T($('#vis-mark-away b'), weit(P[0]));
    } else if (N.stand.startsWith('assist')) {
      const [[x, y], [qx, qy]] = P, A = (q, a) => { for (const n in a) $(q).setAttribute(n, a[n].toFixed(0)); };
      A('.vla-map-obj circle', { cx: x, cy: y }); A('.vla-map-name', { x: -y, y: Math.hypot(x - qx, y - qy) < 60 ? -x - 41 : 61 - x }); // über dem Quader steht der Name oben, sonst lägen beide aufeinander
    }
  },
  /** Die Oberfläche baut sich um die 3D-Ansicht auf: k = 0 nur die Szene, 1 = alles da */
  aufbau(k) {
    const st = (a, b) => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return 1 - (1 - x) ** 3; };
    const T = (s, a, b, x, y) => { for (const e of document.querySelectorAll(s)) { const v = st(a, b); e.style.translate = v === 1 ? '' : `${x * (1 - v)}px ${y * (1 - v)}px`; e.style.opacity = v === 1 ? '' : Math.min(1, v * 1.6); } };
    if (k === N.kAuf) return;
    N.kAuf = k;
    H.classList.toggle('baut', k < 1);
    grund.style.opacity = st(0, 0.35);
    T('header', 0.08, 0.5, 0, -90); T('#area-rail', 0.18, 0.6, -90, 0); T('.grid-layout > :not(#col-middle)', 0.26, 0.7, 340, 0); T('#bottom-dock', 0.34, 0.76, 0, 80);
    T('#col-middle', 0, 0.3, 0, 0); T('#digital-twin-container > :not(#digital-twin-viewport)', 0.55, 1, 0, 0);
  },
  kette(e, an, k) { for (; e && e !== document.body; e = e.parentElement) e.classList.toggle(k, an); },
  schwebe(s) { if (schweb) N.kette(schweb, false, 'sim-hover'); schweb = s && N.finde(s); if (schweb) N.kette(schweb, true, 'sim-hover'); },
  druecke(s) { if (tippt) N.kette(tippt, false, 'sim-active'); tippt = s && N.finde(s); if (tippt) N.kette(tippt, true, 'sim-active'); }
};
/* Der Besucher bedient selbst: Die Seite entscheidet, was eine Taste tut (N.bei); Mausrad und Esc gehören der Seite */
addEventListener('mousedown', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
addEventListener('pointerdown', (e) => { if (!e.button) N.bei?.runter(e.target, e); });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => N.bei?.hoch());
addEventListener('click', (e) => { e.preventDefault(); N.bei?.klick(e.target); });
addEventListener('pointermove', (e) => N.bei?.ueber(e.target), { passive: true });
document.documentElement.addEventListener('pointerleave', () => N.bei?.ueber(null));
addEventListener('wheel', (e) => {
  for (let x = e.target; x && x !== document.body; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return;
  parent.dispatchEvent(new WheelEvent('wheel', { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, shiftKey: e.shiftKey, bubbles: true, cancelable: true }));
}, { passive: true });
await document.fonts.ready;
N.loch();
const q = new URLSearchParams(location.search).get('z');
if (q) N.setze(q);
N.da = true;
melde('da');
