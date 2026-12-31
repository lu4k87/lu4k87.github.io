/* Navigation: Linearachse am unteren Rand, der Schlitten fährt beim Scrollen mit; oben Marke, neue und alte Version, Sprache, Hell/Dunkel */
import {$, $$, ico, horcher} from './teile.js';
import {D, sprache, t} from './sprache.js';
const NEU = new URL('../../project_docs.html', import.meta.url).href;
const LOGO = new URL('../../brand/logo/tab-icon.svg', import.meta.url).href;
const ALT = new URL('../../project_docs_alt.html', import.meta.url).href;
const version = (href, lang, kurz) =>
  `<a class="n-alt" href="${href}"><span class="n-lang">${lang}</span><span class="n-kurz" aria-hidden="true">${kurz}</span></a>`;
const werk = () =>
  `<span class="n-w">${version(NEU, t('Neue Version', 'New version'), t('Neu', 'New'))}${version(ALT, t('Alte Version', 'Old version'), t('Alt', 'Old'))}<button type="button" class="n-t" data-sprache lang="${sprache === 'de' ? 'en' : 'de'}" aria-label="${sprache === 'de' ? 'Switch to English' : 'Auf Deutsch umstellen'}">${sprache === 'de' ? 'EN' : 'DE'}</button><button type="button" class="n-t" data-thema aria-label="${t('Hell oder dunkel', 'Light or dark')}">${ico('sonne', 'hs')}${ico('mond', 'hm')}</button></span>`;

export default function leiste(z) {
  const H = horcher(),
    T = [['start', 'Start'], ...D.KAP.map(k => [k.i, k.n])];
  z.innerHTML = `<header class="nc-k"><div class="wrap"><a class="n-m" href="#start"><img class="i" src="${LOGO}" alt="" width="32" height="32">UX Robot</a>${werk()}</div></header><nav class="nc" aria-label="${t('Kapitel', 'Chapters')}"><div class="nc-s"><i class="nc-g"></i><i class="nc-w" aria-hidden="true"><svg viewBox="0 0 44 40"><path class="s" d="M4 31h36v7H4z"/><path d="M22 31v-7M22 24l-6-11 9-7 7 6v6"/><path d="M28.5 18.5h7M29.5 18.5v4M34.5 18.5v4"/><circle cx="22" cy="24" r="2.3"/><circle cx="16" cy="13" r="2.3"/><circle cx="25" cy="6" r="2.3"/></svg></i>${T.map(([i, n], k) => `<a href="#${i}" style="--k:${k}">${n}</a>`).join('')}</div></nav><i class="nc-f" aria-hidden="true"></i>`;
  const w = $('.nc-w', z),
    a = $$('.nc a', z),
    achse = $('.nc', z),
    g = $('.nc-g', z),
    saum = $('.nc-f', z);
  let x = 0,
    zi = 0,
    an = false,
    l = 0;
  /* unter Text läuft die Seite vor der Leiste aus, über einer 3D-Bühne bleibt das Bild frei */
  const soll = () => {
    achse.classList.toggle('unten', innerWidth <= 900 && scrollY < innerHeight * 0.3);
    saum.classList.toggle(
      'an',
      !$$('.b3d.voll').some(e => {
        const r = e.getBoundingClientRect();
        return r.top < innerHeight - 40 && r.bottom > innerHeight - 70;
      }),
    );
    const m = scrollY + innerHeight * 0.42,
      y = T.map(([i]) => document.getElementById(i).getBoundingClientRect().top + scrollY),
      n = y.length;
    let k = 0;
    while (k < n - 1 && m > y[k + 1]) k++;
    const e = k < n - 1 ? y[k + 1] : document.documentElement.scrollHeight,
      f = Math.min(1, Math.max(0, (m - y[k]) / (e - y[k])));
    zi = k < n - 1 ? k + Math.max(0, (f - 0.62) / 0.38) ** 1.6 : k;
    a.forEach((q, i) => q.toggleAttribute('aria-current', i === k));
    if (!an) {
      an = true;
      l = performance.now();
      requestAnimationFrame(tick);
    }
  };
  const ort = v => {
    const i = Math.max(0, Math.min(a.length - 1, Math.floor(v))),
      j = Math.min(a.length - 1, i + 1),
      m = q => q.offsetLeft + q.offsetWidth / 2;
    return m(a[i]) + (m(a[j]) - m(a[i])) * (v - i);
  };
  const tick = t => {
    const d = Math.max(0, Math.min(0.05, (t - l) / 1000));
    l = t;
    x += (zi - x) * (1 - Math.exp(-d * 9));
    if (Math.abs(zi - x) < 0.001) {
      x = zi;
      an = false;
    } else requestAnimationFrame(tick);
    const p = ort(x);
    w.style.transform = `translateX(${p}px)`;
  };
  const mass = () => {
    const o = ort(0),
      e = ort(a.length - 1);
    g.style.left = o - 26 + 'px';
    g.style.width = e - o + 52 + 'px';
    x = zi;
    soll();
    w.style.transform = `translateX(${ort(x)}px)`;
  };
  H.an(window, 'scroll', soll, {passive: true});
  H.an(window, 'resize', mass);
  H.an(window, 'seite', soll);
  document.fonts.ready.then(mass);
  requestAnimationFrame(() => {
    soll();
    x = zi;
    mass();
  });
  return () => H.weg();
}
