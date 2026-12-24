/* Versionsleiste: oberste Zeile im Header jeder Seite, verlinkt V2 und alle früheren Fassungen als Knöpfe.
   Eingebunden per <script src="…/versionen/versionsleiste.js" defer>; Links relativ zu dieser Datei. */
(() => {
  const here = document.currentScript.src;
  const versions = [
    ['../index.html', 'V2 Rundflug'],
    ['6-klinkerhaus.html', 'V1 Klinkerhaus'],
    ['4-modell.html', 'Modell'],
    ['1-atelier.html', 'Atelier'],
    ['2-uebersicht.html', 'Übersicht'],
    ['3-kartografie.html', 'Kartografie'],
    ['5-expose.html', 'Exposé'],
    ['0-drei-looks.html', 'Drei Looks'],
    ['index.html', 'Alle Entwürfe'],
  ];
  const header = document.querySelector('header');
  if (!header) return;

  const css = document.createElement('style');
  css.textContent = `
    .vbar-host { flex-direction: column; row-gap: 6px; }
    .vbar-row { display: flex; align-self: stretch; align-items: inherit; justify-content: inherit; column-gap: inherit; pointer-events: none; }
    .vbar-row > * { pointer-events: auto; }
    .vbar { align-self: stretch; width: 0; min-width: 100%; display: flex; align-items: center; gap: 6px; margin: 0;
      font: 500 .9rem/1.2 Jost, "Helvetica Neue", Arial, sans-serif; letter-spacing: 0; text-transform: none;
      overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; white-space: nowrap; pointer-events: auto; }
    .vbar::-webkit-scrollbar { display: none; }
    .vbar b { font-weight: 500; padding-right: 6px; }
    header nav.vbar a:not(.btn) { flex: none; display: inline-flex; align-items: center; min-height: 34px; color: inherit; text-decoration: none; padding: 0 12px; margin: 0;
      border: 1px solid color-mix(in srgb, currentColor 38%, transparent); border-radius: 0; background: none; font: inherit; }
    header nav.vbar a:not(.btn):hover { border-color: currentColor; text-decoration: none; }
    header nav.vbar a:not(.btn):focus-visible { outline: 2px solid currentColor; outline-offset: -4px; }
    header nav.vbar a[aria-current]:not(.btn) { background: #2c5a1c; border-color: #2c5a1c; color: #fff; }
    @media (max-width: 760px) { .vbar.more { mask-image: linear-gradient(90deg, #000 86%, transparent); -webkit-mask-image: linear-gradient(90deg, #000 86%, transparent); }
      header nav.vbar a:not(.btn) { min-height: 40px; } }
  `;
  document.head.append(css);

  const nav = document.createElement('nav');
  nav.className = 'vbar';
  nav.setAttribute('aria-label', 'Versionen der Seite');
  nav.innerHTML = '<b>Versionen</b>';
  const page = new URL(location.pathname, location.href).href.replace(/\/$/, '/index.html');
  for (const [file, label] of versions) {
    const a = document.createElement('a');
    a.href = new URL(file, here).href;
    a.textContent = label;
    if (a.href === page) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  // Flex-Header (Logo | Menü in einer Zeile): bisherige Zeile bleibt unverändert, Leiste kommt als eigene Zeile darüber
  const isFlex = el => el && getComputedStyle(el).display.includes('flex');
  const host = isFlex(header) || !isFlex(header.firstElementChild) ? header : header.firstElementChild;
  if (isFlex(host)) {
    const row = document.createElement('div');
    row.className = 'vbar-row';
    row.append(...host.childNodes);
    host.classList.add('vbar-host');
    host.append(row);
  }
  host.prepend(nav);
  // schmale Fenster: aktuelle Version in Sicht holen, rechts ausblenden solange noch Knöpfe folgen
  const cur = nav.querySelector('[aria-current]');
  if (cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 90;
  const more = () => nav.classList.toggle('more', nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 8);
  nav.addEventListener('scroll', more, { passive: true }); addEventListener('resize', more); more();
  // für Seiten, die Platz unter einem festen Header reservieren (calc(… + var(--vbar-h)))
  document.documentElement.style.setProperty('--vbar-h', nav.offsetHeight + 'px');
})();
