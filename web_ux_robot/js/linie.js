/* Gemeinsames Verhalten aller Unterseiten der Projekt-Doku (Entwurf User 2026-12-24, Skill docs-layout), gehört zu css/linie.css.
   Im <head> laden, damit Hell/Dunkel vor dem ersten Bild steht; am script-Element data-seite = i aus SEITEN,
   data-schluessel = Anfang alter localStorage-Schlüssel der Seite (optional). Muster: docs/operate_setup_guide.html.
   Am Seitenende Linie.start(neu) aufrufen: baut Kopf mit Menü, Abschnittsleiste, „Passt dazu“, Auswahl-Elemente, Suche und
   Seitenende; neu(en) läuft nach jedem Sprachwechsel. Deutsche Texte stehen im Element, englische in data-en
   (Attribute: data-en-title, data-en-aria, data-en-alt). */
(() => {
  const skript = document.currentScript, root = document.documentElement;
  const HIER = skript.dataset.seite, SCHLUESSEL = skript.dataset.schluessel;
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];

  /* Alle Unterlagen in Lesereihenfolge. Adressen relativ zu dieser Datei → stimmen auch unter /manuals/ (UX | Nexus Launcher
     liefert Skripte aus /ws/docs/js/) und online (bin/publish_pages.py schreibt sie um). n Name, a Aussage, je [de, en] */
  const GRUPPEN = [['Kennenlernen', 'Get to know'], ['Verstehen', 'Understand'], ['Einrichten', 'Set up'], ['Bedienen', 'Operate']];
  const SEITEN = [
    { i: 'vorstellung', g: 0, u: ['../present_presentation.html'], n: ['Projektvorstellung', 'Project presentation'],
      a: ['Was UX\u00a0Robot kann und wie Mensch und KI sich die Steuerung teilen', 'What UX\u00a0Robot can do and how human and AI share control'] },
    { i: 'poster', g: 0, u: ['../poster/poster.html'], n: ['Poster A2', 'Poster A2'],
      a: ['Das ganze Projekt auf einem Blatt, zum Drucken und Aushängen', 'The whole project on one sheet, to print and put up'] },
    { i: 'steuerwege', g: 1, u: ['../present_control_modes.html'], n: ['Steuerwege & Sicherheitskette', 'Control modes & safety chain'],
      a: ['Zehn Wege, den Arm zu steuern, und welche Schutzstufen dabei greifen', 'Ten ways to control the arm and the safeguards that apply'] },
    { i: 'paper', g: 1, u: ['../present_research.html'], n: ['Paper & Studie', 'Paper & study'],
      a: ['Der Human-Factors-Ansatz und die geplante Palettier-Studie', 'The human factors approach and the planned palletizing study'] },
    { i: 'setup', g: 2, u: ['../operate_setup_guide.html'], n: ['Setup-Guide', 'Setup guide'],
      a: ['Den Arbeitsplatz vom Karton bis zur Abnahme aufbauen', 'Set up the workstation, from the box to acceptance'] },
    { i: 'installation', g: 2, u: ['../de/installation.html', '../en/installation.html'], n: ['Installation', 'Installation'],
      a: ['Welche Geräte und Programme nötig sind und wie sie eingerichtet werden', 'Which devices and programs you need and how to set them up'] },
    { i: 'schnellstart', g: 3, u: ['../de/running.html', '../en/running.html'], n: ['Schnellstart', 'Quick start'],
      a: ['Das System starten, zuerst als Roboter-Simulation ohne Hardware', 'Start the system, first as a robot simulation without hardware'] },
    { i: 'handbuch', g: 3, u: ['../operate_manual.html'], n: ['Handbuch', 'Manual'],
      a: ['Nachschlagen im Betrieb: Architektur, Sicherheitskette, Ports, Fehlerbilder', 'Reference for operation: architecture, safety chain, ports, error patterns'] },
  ];
  const START = '../project_docs.html', LISTE = '../project_docs_hub.html#unterlagen', LOGO = '../brand/logo/tab-icon.svg';

  const url = u => new URL(u, skript.src).href;
  const en = () => root.lang === 'en', T = (de, eng) => (en() ? eng : de), je = p => p[en() && p.length > 1 ? 1 : 0];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lies = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const merke = (k, v) => { try { localStorage.setItem(k, v); } catch { /* Speicher gesperrt */ } };
  const ICO = { ab: '<path d="M4 9l8 7 8-7"/>', haken: '<path d="M4 12.5l5 5L20 6.5"/>',
    kopie: '<rect x="8.5" y="8.5" width="12" height="12" rx="1.5"/><path d="M15.5 8.5V5A1.5 1.5 0 0 0 14 3.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>' };
  const ico = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
  const link = (s, innen) => `<a href="${esc(url(je(s.u)))}"${s.i === HIER ? ' aria-current="page"' : ''}>${innen}</a>`;
  /* Textseiten (docs/de + docs/en, gebaut von bin/text_pages.py im globalen Repo): je Sprache eine Datei, die andere nennt
     <link rel="alternate" hreflang> vor diesem Skript; Seiten ohne Eintrag in SEITEN bringen data-name, data-aussage, data-gruppe mit */
  const ANDERE = $('link[rel="alternate"][hreflang]');
  const ich = SEITEN.find(s => s.i === HIER)
    || { g: +skript.dataset.gruppe, u: [location.pathname], n: [skript.dataset.name], a: [skript.dataset.aussage] };

  /* ── Hell/Dunkel + Sprache: für alle Seiten gemeinsam gespeichert, der alte Schlüssel der Seite zählt als Rückfall ── */
  const frage = new URLSearchParams(location.search);
  const gespeichert = (art, erlaubt) => [frage.get(art), art === 'theme' && root.dataset.theme, lies(`project_docs_${art}`), SCHLUESSEL && lies(`${SCHLUESSEL}_${art}`)]
    .find(v => erlaubt.includes(v));
  const speichere = (art, v) => { merke(`project_docs_${art}`, v); if (SCHLUESSEL) merke(`${SCHLUESSEL}_${art}`, v); };
  root.dataset.theme = gespeichert('theme', ['light', 'dark']) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  /* Logo im Browser-Tab auch für Seiten ohne eigene Zeile im <head> (Textseiten aus bin/text_pages.py, Poster) */
  if (!$('link[rel="icon"]')) document.head.insertAdjacentHTML('beforeend', `<link rel="icon" type="image/svg+xml" href="${url(LOGO)}">`);

  /* ── Kopf, Abschnittsleiste, „Passt dazu“, Seitenende ── */
  /* data-audit-ignore: das offene Menü liegt absichtlich über der Seite */
  function kopf() {
    $('#kopf').innerHTML = `<div class="wrap"><div class="kz"><a class="marke" href="${url(START)}"><img src="${url(LOGO)}" alt="" width="34" height="34">UX&nbsp;Robot</a>
      <button type="button" class="menu-k" aria-expanded="false" aria-controls="menue"><b>${esc(je(ich.n))}</b>${ico('ab')}</button>
      <div class="wz"><button type="button" data-tu="suche">${T('Suche', 'Search')}</button><button type="button" data-tu="sprache" lang="${T('en', 'de')}" aria-label="${T('English', 'Deutsch')}">${T('EN', 'DE')}</button><button type="button" data-tu="thema"></button></div></div></div>
      <nav class="menue" id="menue" aria-label="${T('Unterlagen', 'Documents')}" data-audit-ignore hidden><div class="wrap">${GRUPPEN.map((g, n) =>
        `<section><p class="gl">${je(g)}</p>${SEITEN.filter(s => s.g === n).map(s => link(s, `${esc(je(s.n))}<span>${esc(je(s.a))}</span>`)).join('')}</section>`).join('')}</div></nav>`;
    thema(root.dataset.theme);
  }
  const thema = t => { root.dataset.theme = t; $('[data-tu="thema"]').textContent = t === 'dark' ? T('Hell', 'Light') : T('Dunkel', 'Dark'); };
  const menue = auf => { const k = $('.menu-k'); if (k.getAttribute('aria-expanded') === String(auf)) return; k.setAttribute('aria-expanded', auf); $('#menue').hidden = !auf; };

  let beobachter;
  function bahn() {
    const teile = $$('.mitte > .ab[id]'), z = $('.bahn-s');
    z.innerHTML = `<nav class="bahn" aria-label="${T('Auf dieser Seite', 'On this page')}"><ol>${teile.map(a => `<li><a href="#${a.id}">${$('h2', a).innerHTML}</a></li>`).join('')}</ol></nav>`;
    const an = id => $$('a', z).forEach(a => (a.hash === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    an(teile[0].id);
    beobachter?.disconnect();
    beobachter = new IntersectionObserver(l => l.forEach(e => e.isIntersecting && an(e.target.id)), { rootMargin: '-25% 0px -60%' });
    teile.forEach(a => beobachter.observe(a));
  }
  function rand() {   // Nachbar im selben Bereich, dann die nächsten Seiten der Reihe
    const n = SEITEN.indexOf(ich), naechste = [SEITEN.find(s => s.g === ich.g && s !== ich), SEITEN[(n + 1) % SEITEN.length], SEITEN[(n + 2) % SEITEN.length]];
    const passt = [...new Set(naechste)].filter(s => s && s !== ich).slice(0, 2);
    $('.neben').innerHTML = `<div><h3>${T('Passt dazu', 'Related')}</h3><ul>${passt.map(s => `<li>${link(s, `<b>${esc(je(s.n))}</b>${esc(je(s.a))}`)}</li>`).join('')}</ul></div>`;
    $('#fuss').innerHTML = `<div class="wrap"><span>${T('UX&nbsp;Robot, UX-Labor der Hochschule Rhein&#8209;Waal', 'UX&nbsp;Robot, UX lab at Rhine&#8209;Waal University of Applied Sciences')}</span><a href="${url(LISTE)}">${T('Alle Unterlagen', 'All documents')}</a></div>`;
  }

  /* ── Auswahl links, Erklärung rechts: <div class="teile" id="…"> mit .tafel (id, h3) je Teil; data-weiter = Knopf zum nächsten Teil ── */
  const AUSWAHL = new Map();
  const VERSTECKT = 'onbeforematch' in root ? 'until-found' : '';   // Strg+F öffnet den passenden Teil, sonst schlicht versteckt
  function auswahl(teile) {
    const tafeln = $$('.tafel', teile), leiste = document.createElement('div');
    leiste.className = 'leiste';
    leiste.innerHTML = `<ol role="tablist" aria-orientation="vertical">${tafeln.map((t, i) => `<li role="presentation"><button type="button" role="tab" id="${t.id}-wahl" aria-controls="${t.id}"><span>${i + 1}</span><span></span><span class="stand"></span></button></li>`).join('')}</ol>`;
    teile.prepend(leiste);
    const knoepfe = $$('button', leiste);
    let akt = -1;
    const zeige = (i, { merken = true, fokus = false } = {}) => {
      if (i < 0 || i >= tafeln.length) return;
      akt = i;
      knoepfe.forEach((k, n) => { k.setAttribute('aria-selected', n === i); k.tabIndex = n === i ? 0 : -1; });
      tafeln.forEach((t, n) => (n === i ? t.removeAttribute('hidden') : t.setAttribute('hidden', VERSTECKT)));
      if (fokus) knoepfe[i].focus({ preventScroll: true });
      if (merken) history.replaceState(null, '', `#${tafeln[i].id}`);
    };
    // Schmal steht die Erklärung unter der Liste: nur nachrücken, wenn ihr Anfang nicht im Bild ist
    const insBild = t => { const y = t.getBoundingClientRect().top; if (y < 0 || y > innerHeight * .7) t.scrollIntoView(); };
    knoepfe.forEach((k, i) => k.addEventListener('click', () => { zeige(i); insBild(tafeln[i]); }));
    leiste.addEventListener('keydown', e => {
      const ziel = { ArrowDown: akt + 1, ArrowUp: akt - 1, Home: 0, End: tafeln.length - 1 }[e.key];
      if (ziel !== undefined) { e.preventDefault(); zeige(ziel, { fokus: true }); }
    });
    tafeln.forEach((t, i) => {
      t.setAttribute('role', 'tabpanel'); t.setAttribute('aria-labelledby', `${t.id}-wahl`);
      t.addEventListener('beforematch', () => zeige(i, { merken: false }));
      if ('weiter' in teile.dataset && i < tafeln.length - 1) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'knopf still weiter';
        b.addEventListener('click', () => { zeige(i + 1); knoepfe[i + 1].focus({ preventScroll: true }); tafeln[i + 1].scrollIntoView(); });
        t.append(b);
      }
    });
    const texte = () => {
      leiste.firstElementChild.setAttribute('aria-label', $('h2', teile.closest('.ab')).textContent);
      tafeln.forEach((t, i) => { knoepfe[i].children[1].innerHTML = $('h3', t).innerHTML; const w = $('.weiter', t); if (w) w.innerHTML = `<span>${T('Weiter', 'Next')}: ${$('h3', tafeln[i + 1]).innerHTML}</span>`; });
    };
    /** Kurzer Stand rechts in der Liste, z. B. „3/7“; fertig = Haken davor */
    const stand = (i, text, fertig) => { knoepfe[i].children[2].innerHTML = (fertig ? ico('haken') + ' ' : '') + esc(text); };
    AUSWAHL.set(teile.id, { teile, tafeln, zeige, texte, stand });
    zeige(0, { merken: false });
    requestAnimationFrame(() => requestAnimationFrame(() => { teile.dataset.bereit = ''; }));   // Einblenden erst nach dem ersten Bild
  }
  /** Sprungziel in einem nicht gewählten Teil: Teil öffnen, danach springt der Browser wie gewohnt */
  const oeffne = hash => {
    const ziel = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))), tafel = ziel && ziel.closest('.tafel');
    if (!tafel) return ziel;
    const a = AUSWAHL.get(tafel.closest('.teile').id);
    a.zeige(a.tafeln.indexOf(tafel), { merken: false });
    return ziel;
  };

  /* ── Befehle: Kopier-Knopf ── */
  function befehle() {
    $$('.cmd').forEach(box => {
      const pre = $('pre', box), b = document.createElement('button');
      pre.tabIndex = 0; b.type = 'button'; b.innerHTML = ico('kopie');
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(pre.textContent); } catch {   // file:// oder alter Browser: markieren, Strg+C bleibt
          getSelection().selectAllChildren(pre); return;
        }
        b.classList.add('ok'); b.innerHTML = ico('haken'); b.setAttribute('aria-label', T('Kopiert', 'Copied'));
        setTimeout(() => { b.classList.remove('ok'); b.innerHTML = ico('kopie'); kopierText(b); }, 1500);
      });
      box.append(b);
    });
  }
  const kopierText = b => { b.title = T('Befehl kopieren', 'Copy command'); b.setAttribute('aria-label', b.title); };

  /* ── Suche: liest beim ersten Öffnen alle Seiten und sucht in Überschriften und Texten ── */
  let index;
  const glatt = s => s.replace(/[\u00ad\u200b\u2060]/g, '').replace(/\s+/g, ' ').trim();   // ohne Trennstellen und Wortverbinder
  const klein = s => s.toLowerCase().replace(/[\u2010\u2011]/g, '-');   // geschützter Bindestrich wie „-“, gleiche Länge
  function ausHtml(text, s, adresse) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    if (en()) $$('[data-en]', doc).forEach(e => { e.innerHTML = e.dataset.en; });
    $$('script, style, svg, nav, aside', doc).forEach(e => e.remove());
    return $$('h2, h3', doc).flatMap(h => {
      const id = h.id || h.closest('[id]')?.id;
      if (!id) return [];
      let k = h, x = '';
      while (!k.nextElementSibling && k.parentElement && k.parentElement !== doc.body) k = k.parentElement;
      for (k = k.nextElementSibling; k && !k.matches('h1, h2, h3') && !$('h2, h3', k); k = k.nextElementSibling) x += ` ${k.textContent}`;
      return [{ s, t: glatt(h.textContent), x: glatt(x), u: s === ich ? `#${id}` : `${adresse}#${id}` }];
    });
  }
  const ausMd = (text, s, adresse) => text.split(/^(?=#{2,3} )/m).slice(1).map(a => {   // nur lokal, online liegt .html
    const [kopfzeile, ...rest] = a.split('\n');
    return { s, t: glatt(kopfzeile.replace(/^#+|[*`]/g, '')), x: glatt(rest.join(' ').replace(/[*`>|]/g, ' ')), u: adresse };
  });
  const lade = () => (index ??= Promise.all([...new Set([ich, ...SEITEN])].map(async s => {
    const adresse = url(je(s.u)), selbst = { s, t: je(s.n), x: je(s.a), u: s === ich ? '#inhalt' : adresse, seite: true };
    if (!/\.(html|md)$/.test(adresse)) return [selbst];
    try {
      const r = await fetch(adresse);
      if (!r.ok) return [selbst];
      return [selbst, ...(adresse.endsWith('.md') ? ausMd : ausHtml)(await r.text(), s, adresse)];
    } catch { return [selbst]; }   // als Datei geöffnet: nur die Seiten selbst
  })).then(l => l.flat()));
  async function suche() {
    let d = $('.suche');
    if (!d) {
      d = document.createElement('dialog'); d.className = 'suche';
      d.innerHTML = '<form method="dialog"><label for="suchfeld"></label><input id="suchfeld" type="search" autocomplete="off" spellcheck="false"><button class="knopf still" value="zu"></button></form><p role="status"></p><ul></ul>';
      document.body.append(d);
      const feld = $('input', d);
      feld.addEventListener('input', finde);
      feld.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('ul a', d)?.click(); } });
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('a')) d.close(); });
    }
    d.setAttribute('aria-label', T('Suche', 'Search'));
    $('label', d).textContent = T('In allen Unterlagen suchen', 'Search all documents');
    $('button', d).textContent = T('Schließen', 'Close');
    d.showModal(); $('input', d).select(); finde();
  }
  async function finde() {
    const d = $('.suche'), roh = $('input', d).value, worte = klein(glatt(roh)).split(' ').filter(Boolean);
    const alle = await lade();
    if (roh !== $('input', d).value) return;   // inzwischen weitergetippt
    const treffer = !worte.length ? alle.filter(e => e.seite) : alle
      .map(e => { const t = klein(e.t), x = klein(e.x); return worte.every(w => t.includes(w) || x.includes(w)) && { e, p: worte.filter(w => t.includes(w)).length * 2 + (e.seite ? 1 : 0) }; })
      .filter(Boolean).sort((a, b) => b.p - a.p).map(r => r.e);
    $('[role="status"]', d).textContent = !worte.length ? T('Alle Unterlagen', 'All documents') : treffer.length ? `${treffer.length} ${T('Treffer', treffer.length === 1 ? 'result' : 'results')}` : T('Kein Treffer. Ein kürzeres Wort hilft oft weiter.', 'No results. A shorter word often helps.');
    $('ul', d).innerHTML = treffer.slice(0, 30).map(e => {
      const n = worte.length ? klein(e.x).indexOf(worte.find(w => klein(e.x).includes(w)) ?? '') : 0, ab = n > 50 ? e.x.indexOf(' ', n - 45) + 1 : 0;
      const bis = e.x.length > ab + 130 ? e.x.lastIndexOf(' ', ab + 130) : e.x.length;   // ganze Wörter, Zahl + Einheit zusammen
      const stelle = ((ab ? '… ' : '') + e.x.slice(ab, bis > ab ? bis : ab + 130) + (bis < e.x.length ? ' …' : '')).replace(/(\d) (?=[a-zA-Z%°µ]{1,3}\b)/g, '$1\u00a0');
      return `<li><a href="${esc(e.u)}"><b>${esc(e.t)}</b><span>${e.seite ? '' : `${esc(je(e.s.n))}: `}${esc(stelle)}</span></a></li>`;
    }).join('');
    $('ul', d).scrollTop = 0;
  }

  /* ── Sprache ── */
  let neuGemalt = () => {};
  const behalte = (e, k, v) => (e.dataset[k] ??= v);
  function sprache(l) {
    root.lang = l; index = null;
    const e2 = en();
    $$('[data-en]').forEach(e => { const de = behalte(e, 'de', e.innerHTML); e.innerHTML = e2 ? e.dataset.en : de; });
    $$('[data-en-title]').forEach(e => { const de = behalte(e, 'deTitle', e.title); e.title = e2 ? e.dataset.enTitle : de; });
    $$('[data-en-aria]').forEach(e => { const de = behalte(e, 'deAria', e.getAttribute('aria-label')); e.setAttribute('aria-label', e2 ? e.dataset.enAria : de); });
    $$('[data-en-alt]').forEach(e => { const de = behalte(e, 'deAlt', e.alt); e.alt = e2 ? e.dataset.enAlt : de; });
    // Dateien ab Workspace-Wurzel (publish_pages.py kennt data-ws-href): unter /manuals/ über /ws/, sonst relativ
    const ws = location.pathname.startsWith('/manuals/') ? '/ws/' : '../';
    $$('[data-ws-href]').forEach(a => { a.href = ws + ((e2 && a.dataset.wsHrefEn) || a.dataset.wsHref); });
    document.title = `${je(ich.n)} · UX Robot`;
    $$('.cmd button').forEach(kopierText);
    kopf(); rand(); bahn(); AUSWAHL.forEach(a => a.texte()); neuGemalt(e2);
  }

  function start(neu) {
    if (neu) neuGemalt = neu;
    $$('.teile').forEach(auswahl); befehle();
    sprache(ANDERE ? root.lang : gespeichert('lang', ['de', 'en']) || 'de');
    document.addEventListener('click', e => {
      const b = e.target.closest('button, a');
      if (!e.target.closest('#kopf')) menue(false);
      if (!b) return;
      if (b.matches('.menu-k')) menue($('#menue').hidden);
      else if (b.dataset.tu === 'suche') { menue(false); suche(); }
      else if (b.dataset.tu === 'thema') { thema(root.dataset.theme === 'dark' ? 'light' : 'dark'); speichere('theme', root.dataset.theme); }
      else if (b.dataset.tu === 'sprache' && ANDERE) { speichere('lang', ANDERE.hreflang); location.href = ANDERE.href; }
      else if (b.dataset.tu === 'sprache') { sprache(T('en', 'de')); speichere('lang', root.lang); $('[data-tu="sprache"]').focus(); }
      else if (b.hash && b.getAttribute('href').startsWith('#')) oeffne(b.hash);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#menue').hidden) { menue(false); $('.menu-k').focus(); } });
    $('#kopf').addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('#kopf')) menue(false); });
    addEventListener('hashchange', () => oeffne(location.hash)?.scrollIntoView());
    addEventListener('storage', e => { if (e.key === 'project_docs_theme' && /^(light|dark)$/.test(e.newValue)) thema(e.newValue); });
    if (location.hash) requestAnimationFrame(() => oeffne(location.hash)?.scrollIntoView({ behavior: 'instant' }));
  }

  window.Linie = { start, T, lies, merke, auswahl: id => AUSWAHL.get(id) };
})();
