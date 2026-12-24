/* Unterlagen und Fragen: eine Suche über alles, darunter die acht Unterlagen, 60 Fragen nach Thema und weitere Seiten */
import {$, $$, ico, horcher, esc, auf} from './teile.js';
import {ruhig} from './buehne.js';
import {D, t} from './sprache.js';
import {finde, mark, artName} from './suche.js';
const WICHTIG = '*';
const frage = (f, q = '', offen = false) =>
  `<details class="fq" id="faq-${f.i}" name="faq"${offen ? ' open' : ''}><summary><span>${mark(f.q, q)}</span></summary><p>${mark(f.a, q)}</p></details>`;
/* Fragen nach Thema; die Rückgabe öffnet eine bestimmte Frage */
function fragen(host, H) {
  const themen = [WICHTIG, ...new Set(D.FAQ.map(f => f.k))],
    von = k => D.FAQ.filter(f => (k === WICHTIG ? f.top : f.k === k));
  let thema = WICHTIG;
  host.innerHTML = `<div class="fr"><div class="fr-t" role="group" aria-label="${t('Themen', 'Topics')}">${themen.map(k => `<button type="button" data-k="${esc(k)}">${k === WICHTIG ? t('Die wichtigsten', 'Most important') : esc(k)}<span class="zahl">${von(k).length}</span></button>`).join('')}</div><div class="fr-l"></div></div>`;
  const zeig = offen => {
    $$('.fr-t button', host).forEach(x => x.setAttribute('aria-pressed', x.dataset.k === thema));
    $('.fr-l', host).innerHTML = von(thema)
      .map(f => frage(f, '', f === offen))
      .join('');
  };
  H.an($('.fr-t', host), 'click', e => {
    const x = e.target.closest('button');
    if (!x) return;
    thema = x.dataset.k;
    zeig();
  });
  zeig();
  return f => {
    thema = f.k;
    zeig(f);
    H.spaeter(
      () => $('#faq-' + f.i, host)?.scrollIntoView({block: 'center', behavior: ruhig.matches ? 'instant' : 'smooth'}),
      120,
    );
  };
}
const weitere = () => {
  const liste = (k, l) =>
    `<ul class="${k}">${l.map(m => `<li>${auf(m.u, m.t)}${m.x ? `<p class="klein">${m.x}</p>` : ''}</li>`).join('')}</ul>`;
  return `${liste(
    'mehr',
    D.MEHR.filter(m => m.x),
  )}<h3 class="zw">${t('Direkt ins Handbuch', 'Straight to the manual')}</h3>${liste(
    'direkt',
    D.MEHR.filter(m => !m.x),
  )}`;
};
/* Acht Unterlagen in vier Gruppen, je mit Bild, Aussage und Umfang; sie öffnen im selben Tab wie im Menü der Unterseiten */
const gruppen = () =>
  D.GRP.map(
    g => `<section><h3>${g.n}</h3><p>${g.x}</p><ul>${D.DOK.filter(d => d.a === g.i)
      .map(
        d => `<li><a href="${d.u}"><img src="${d.img}" alt="" loading="lazy" width="960" height="600"><b>${esc(d.t)}</b><span>${d.x}</span><span class="klein">${d.f}</span></a></li>`,
      )
      .join('')}</ul></section>`,
  ).join('');
export default function unterlagen(z) {
  const H = horcher(),
    alles = t('Alles durchsuchen', 'Search everything'),
    platzhalter =
      innerWidth < 700
        ? alles
        : t(
            `Unterlagen, ${D.FAQ.length} Fragen und ${D.FN.length} Funktionen durchsuchen`,
            `Search documents, ${D.FAQ.length} questions and ${D.FN.length} functions`,
          );
  z.innerHTML = `<div class="wrap abschnitt da"><div class="kopfzeile eins"><h2>${t('Unterlagen und Antworten', 'Documents and answers')}</h2></div><label class="feld gross">${ico('suche')}<span class="sr">${alles}</span><input type="search" placeholder="${platzhalter}" autocomplete="off" spellcheck="false"></label><p class="sr" aria-live="polite"></p><div class="da-e" hidden></div>
  <div class="da-s"><div class="da-g">${gruppen()}</div><h3 class="zw">${t('Fragen und Antworten', 'Questions and answers')}</h3><div class="da-f"></div><h3 class="zw">${t('Weitere Seiten', 'More pages')}</h3>${weitere()}</div></div>`;
  const inp = $('input', z),
    erg = $('.da-e', z),
    st = $('.da-s', z),
    sr = $('p.sr', z),
    oeffne = fragen($('.da-f', z), H);
  const treffer = (o, q) =>
    `<a class="treffer" ${o.u ? `href="${o.u}" target="_blank" rel="noopener"` : `href="${o.h}" data-auf="${o.auf}"`}><b>${mark(o.t, q)}</b><span class="klein">${o.art === 'unterlage' ? mark(o.x, q) : artName(o.art) + (o.k ? `, ${esc(o.k)}` : '')}</span></a>`;
  const gruppe = (titel, l, max, zeile, k = '') =>
    l.length
      ? `<section${k}><h3>${titel}<span class="zahl">${l.length}</span></h3>${l.slice(0, max).map(zeile).join('')}</section>`
      : '';
  const suche = () => {
    const q = inp.value.trim(),
      T = finde(q, 80),
      von = a => T.filter(o => o.art === a);
    erg.hidden = !q;
    st.hidden = !!q;
    sr.textContent = q ? `${T.length} ${t('Treffer', 'results')}` : '';
    if (!q) return;
    erg.innerHTML = T.length
      ? `${gruppe(t('Fragen', 'Questions'), von('frage'), 8, (o, i) => frage(o.f, q, i === 0), ' class="breit"')}<div>${gruppe(t('Unterlagen', 'Documents'), von('unterlage'), 6, o => treffer(o, q))}${gruppe(
          t('Auf dieser Seite', 'On this page'),
          T.filter(o => o.art !== 'unterlage' && o.art !== 'frage'),
          8,
          o => treffer(o, q),
        )}</div>`
      : `<p class="lead">${t(`Nichts gefunden für „${esc(q)}“. Versuch es mit „Installation“, „E-STOP“ oder „Kamera“.`, `Nothing found for “${esc(q)}”. Try “installation”, “E-STOP” or “camera”.`)}</p>`;
  };
  H.an(inp, 'input', suche);
  H.an(window, 'waehle', e => {
    const f = D.FAQ.find(x => 'faq-' + x.i === e.detail);
    if (!f) return;
    inp.value = '';
    suche();
    oeffne(f);
  });
  return () => H.weg();
}
