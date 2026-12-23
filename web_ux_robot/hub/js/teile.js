/* Kleine Helfer: Icons (eine Strichstärke, 24er-Raster), Elemente, Text */
const P = {
  sonne:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
  mond: '<path d="M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2z"/>',
  suche: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  pfeil: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  raus: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  auf: '<path d="m6 9 6 6 6-6"/>',
  haken: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  start: '<path d="M8 5.5v13l10.5-6.5z"/>',
  stopp: '<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/>',
  pad: '<path d="M7.5 7h9a5 5 0 0 1 4.8 3.8l1 4.4a2.6 2.6 0 0 1-4.6 2.1L16 15H8l-1.7 2.3a2.6 2.6 0 0 1-4.6-2.1l1-4.4A5 5 0 0 1 7.5 7z"/><path d="M8 9.7v3M6.5 11.2h3M15.5 10h.01M17.5 12h.01"/>',
  vr: '<path d="M4 8h16a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 20 17h-3.7a2 2 0 0 1-1.6-.8l-1.1-1.5a2 2 0 0 0-3.2 0l-1.1 1.5a2 2 0 0 1-1.6.8H4a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 4 8z"/><circle cx="7.5" cy="12" r="1.3"/><circle cx="16.5" cy="12" r="1.3"/>',
  blick: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  sprache: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  tasten:
    '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M8 14.2h8"/>',
  touch:
    '<path d="M9.5 11.5V5.2a1.7 1.7 0 0 1 3.4 0v5.3l4.6.9a2.2 2.2 0 0 1 1.8 2.5l-.7 4.3A3.3 3.3 0 0 1 15.3 21h-2.5a3.3 3.3 0 0 1-2.6-1.3l-4-5.3a1.6 1.6 0 0 1 2.4-2.1z"/>',
  ui: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M9 21h6M12 17v4M14.5 4v13M17 8h2M17 11h2"/>',
  gizmo:
    '<path d="M12 12V3.5M12 12l7.5 4.3M12 12l-7.5 4.3M9.8 5.7 12 3.5l2.2 2.2M16.5 17l3 -.7-.8-3M7.5 17l-3-.7.8-3"/><circle cx="12" cy="12" r="1.6"/>',
  chat: '<path d="M20.5 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.8a7.5 7.5 0 1 1 15.1-3.2z"/><path d="M9 10.5h7M9 13.5h4.5"/>',
  remote: '<rect x="4.5" y="5" width="15" height="10" rx="1.5"/><path d="M2.5 19h19M9.5 10a3.6 3.6 0 0 1 5 0M12 12h.01"/>',
  schild: '<path d="M12 3 5 5.7v5.2c0 4.5 3 8 7 9.6 4-1.6 7-5.1 7-9.6V5.7z"/>',
  raster: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  schichten: '<path d="m12 3.5 9 4.5-9 4.5L3 8z"/><path d="m3 12.3 9 4.5 9-4.5M3 16.3l9 4.5 9-4.5"/>',
  buch: '<path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5zM5 17.5A2.5 2.5 0 0 1 7.5 15H19"/>',
  arm: '<path d="M5 21h7M8.5 21v-4.5M8.5 16.5 6 9.5l7.5-4.3 4 4.3v3M15.5 14.5v-2h4v2"/><circle cx="8.5" cy="16.5" r="1"/><circle cx="6" cy="9.5" r="1"/><circle cx="13.5" cy="5.2" r="1"/>',
  menue: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  git: '<circle cx="7" cy="5.5" r="2"/><circle cx="7" cy="18.5" r="2"/><circle cx="17" cy="8.5" r="2"/><path d="M7 7.5v9M17 10.5c0 3.5-4 3.5-8 5"/>',
  hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-6V4.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v7.5c0 4-2.3 7-6 7-3 0-4.3-1.6-5.7-4L4 13.5c-.8-1.5 1-2.6 2.1-1.5z"/>',
};
export const ico = (n, k = '') => `<svg class="i ${k}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
export const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const el = html => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
export const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
export const auf = (u, t, k = '') => `<a class="${k}" href="${u}" target="_blank" rel="noopener">${t}</a>`;
export const knopf = (k, text, f) => {
  const x = el(`<button type="button" class="knopf ${k}">${text}</button>`);
  x.onclick = f || null;
  return x;
};
/* Ereignisse eines Bereichs; weg() räumt alle auf (Sprachwechsel baut neu) */
export const horcher = () => {
  const l = [];
  return {
    an(e, t, f, o) {
      e.addEventListener(t, f, o);
      l.push(() => e.removeEventListener(t, f, o));
    },
    spaeter(f, ms) {
      const i = setTimeout(f, ms);
      l.push(() => clearTimeout(i));
      return i;
    },
    takt(f, ms) {
      const i = setInterval(f, ms);
      l.push(() => clearInterval(i));
      return i;
    },
    auch(f) {
      l.push(f);
    },
    weg() {
      l.splice(0).forEach(f => f());
    },
  };
};
/* Taste, die nur wirkt, solange sie gehalten wird (Zeiger, Leertaste, Enter) */
export const halten = (H, k, an, aus) => {
  let d = false;
  const los = () => {
    if (!d) return;
    d = false;
    k.classList.remove('an');
    aus();
  };
  const druck = () => {
    d = true;
    k.classList.add('an');
    an();
  };
  H.an(k, 'pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    k.setPointerCapture(e.pointerId);
    druck();
  });
  H.an(k, 'keydown', e => {
    if ((e.key === ' ' || e.key === 'Enter') && !d) {
      e.preventDefault();
      druck();
    }
  });
  for (const e of ['pointerup', 'pointercancel', 'keyup', 'blur']) H.an(k, e, los);
  return los;
};
