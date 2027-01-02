// Bedienoberfläche über der 3D-Szene (Umbau Vorschau 01.01.2027): oben die Stationsleiste (band.js) und die Suche, links groß in der
// Szene der Titelblock der Station ohne Kasten (Zeile mit Bereich und Nummer, Name, ein Satz, vier Zahlen, alle Themen in Gruppen,
// Knöpfe), in der Mitte unten eine kompakte Leiste (Zurück, Zeitraffer, Einstellungen, Ebenen, Weiter). Ein Klick auf ein Thema
// startet den Rundgang: Die Karte steht fest rechts und blättert durch alle Themen, die Kamera fliegt mit (main.js onTopic).
// Dazu die Markierungen in der Szene (Nummer wie in der Liste, gewinkelte Leitlinie), der Auftakt-Titel und die Rand-Zug-Anzeige.

import { STATIONS, SOURCES, MOONS, routeStep, entry, seat, shortName, findStations } from './content.js';
import { fmtLength, fmtTime, C } from './astro.js';
import { settings, setSetting, mountSettings, onSettings } from './settings.js';
import { getLayer, setLayer, fmtVal, paintRange, setControls } from './layers.js';
import { cardHtml, mountCard, unmountCard, figMotion } from './cards.js';
import { prose, nbsp } from './figs.js';
import { renderScaleCompare } from './scale_compare.js';
import { mountQuick } from './quick.js';
import { createBand } from './band.js';

const $ = (s) => document.querySelector(s);
const PANEL_REST = 5;   // s bis der Titelblock in Ruhe ausblendet (User 08.11.2026: „nach ca. 5 s“)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (d, cls = '') => `<svg${cls && ` class="${cls}"`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: icon('<path d="M15 5l-7 7 7 7"/>'), next: icon('<path d="M9 5l7 7-7 7"/>'), play: icon('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'),
  dive: icon('<path d="M7 17L17 7M9 7h8v8"/>'), scale: icon('<circle cx="8.5" cy="13" r="5.5"/><circle cx="18.5" cy="16" r="2.5"/>'),
  widget: icon('<path d="M4 6h16M4 12h16M4 18h16M10 6v12"/>'), more: icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>'),
};
// Name des Knopfs zur Tabelle einer Station (lv.widget)
const WIDGET = { jupiter: 'Resonanz-Uhr', pulsar: 'Lichtkurve', earth: 'Objekte um die Erde', solar: 'Abstände heute', asteroid: 'Die drei im Vergleich', iss: 'Bahn im Moment', tiangong: 'Bahn im Moment', hubble: 'Bahn im Moment', jwst: 'Bahn im Moment', euclid: 'Bahn im Moment', roman: 'Bahn im Moment' };
// ?dbg: Lage der Abzeichen für tests/overlap.py freigeben (window.__ovl, je Bild neu)
const DBG = new URLSearchParams(location.search).has('dbg');
// Trennstellen für lange Namen in den schmalen Handy-Knöpfen – ohne Wörterbuch bricht der Browser sonst mitten in der Silbe („Sonnensy|stem“)
const soft = (s) => s.replace(/(?<=\p{L}{3})(?=system|nebel|(?:ter)?lings|achtbares|bares|roiden|tarius|fung|straße|misch|versum|ladus|meda)/gu, '\u00ad');

export function createHud(h) {
  const body = document.body, area = $('#stage-area');
  const panelBox = $('#panel'), panel = $('#panel-body'), foot = $('#panel-foot'), layer = $('#hotspots'), svg = layer.querySelector('svg');
  const leads = svg.querySelector('.leads'), card = $('#hs-card'), caption = $('#caption');
  const pull = $('#pull'), btnOut = $('#btn-out'), btnNext = $('#btn-next'), btnPrev = $('#btn-prev');
  let lv = null, meta = null, markers = [], liveEl = null, widgetEl = null, liveT = 0, scaleTabIdx = 0;
  // Themen der Station in der Reihenfolge der Gruppen: { id, x, t, g, n } (n = Nummer, Ziele zum Hineinfliegen ohne)
  let topics = [], selected = null, mode = '';
  const seen = new Set();   // im Rundgang gesehene Themen dieser Sitzung (`station.thema`)
  // Karte höher als ihr Platz: unten weich ausblenden statt mitten in der Zeile abschneiden, weiterlesen per Scrollen
  const cardBody = card.querySelector('.hc-body');
  const moreCard = () => card.classList.toggle('is-more', cardBody.scrollTop + cardBody.clientHeight < cardBody.scrollHeight - 2);
  cardBody.addEventListener('scroll', moreCard, { passive: true });
  new ResizeObserver(moreCard).observe(cardBody);
  const cardEnv = { getLayer, setLayer, fmt: fmtVal, motion: () => settings.S.motion, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
  // Zahnrad „Bewegung der Info-Grafiken“ bzw. „Bewegung“ geändert: offene Karte sofort nachziehen (sonst erst beim nächsten Öffnen)
  const syncFm = () => { if (card.dataset.fm) card.dataset.fm = figMotion(cardEnv) ? 'on' : 'off'; };
  addEventListener('kosmos:figs', syncFm);

  const side = mountSettings($('#cfg'), $('#btn-cfg'));
  onSettings((keys) => {
    if (keys.includes('panel')) { body.classList.toggle('panel-off', !settings.S.panel); h.onRelayout(); }
    if (keys.includes('motion')) { card.dataset.motion = settings.S.motion; syncFm(); }
    if (keys.includes('scaleCompare') && lv) renderPanel();
  });
  body.classList.toggle('panel-off', !settings.S.panel);
  // Knopf „Infotafel“ in der Schnell-Leiste: Titelblock links ein/aus
  $('#btn-panel').addEventListener('click', () => setSetting('panel', !settings.S.panel));
  const syncPanelBtn = () => $('#btn-panel').setAttribute('aria-expanded', String(!!settings.S.panel));
  onSettings(syncPanelBtn);
  syncPanelBtn();
  addEventListener('kosmos:info', () => { if (!settings.S.panel) setSetting('panel', true); });
  // Einstellungen und Ebenen öffnen rechts, wo auch die Karte steht: immer nur eins von beiden
  addEventListener('kosmos:side', () => { if (body.matches('.st-open, .cfg-open')) closeCard(); boxesOld = true; h.onRelayout(); });
  // Ruhe des Titelblocks (User 08.11.2026): je Station erst zeigen, nach PANEL_REST s ganz langsam ausblenden; Maus oder Tippen
  // in seinem Bereich (16 px Rand), Fokus darin, Ankunft oder Ende des Auftakts holen ihn dezent zurück. Über dem Block, im Flug
  // und im Auftakt zählt die Wartezeit neu (Ankunft und Auftakt-Ende wecken ohnehin)
  let panelRest = 0;
  function wakePanel() {
    body.classList.remove('panel-rest');
    clearTimeout(panelRest);
    panelRest = setTimeout(() => {
      if (body.matches('.is-flying, .is-intro, .card-open') || panelBox.matches(':hover, :focus-within')) return wakePanel();
      body.classList.add('panel-rest');
    }, PANEL_REST * 1000);
  }
  const inPanelZone = (e) => {
    const r = panelBox.getBoundingClientRect();
    return r.width > 0 && e.clientX >= r.left - 16 && e.clientX <= r.right + 16 && e.clientY >= r.top - 16 && e.clientY <= r.bottom + 16;
  };
  addEventListener('pointermove', (e) => { if (inPanelZone(e)) wakePanel(); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (inPanelZone(e)) wakePanel(); }, { passive: true });
  panelBox.addEventListener('focusin', wakePanel);

  // ---------- Stationsleiste ----------
  const fly = (id) => { clearSearch(); h.onInput(); h.onGo(entry(id)); };
  const band = createBand({ nav: $('#rail'), onGo: fly, restAfter: () => settings.S.cineDelay });

  // ---------- Suche in der Kopfzeile ----------
  // Alle Stationen nach Titel, Art, Zweitnamen; Taste /, Pfeiltasten + Enter fliegt hin, Esc leert; Treffer als Liste unter dem Feld,
  // in der Reihenfolge der Stationsleiste. Monde als Kugel (Oberflächenkarte), alle übrigen mit Standbild
  const find = $('#find');
  const MOON_IDS = Object.entries(MOONS).filter(([k]) => k !== 'crab').flatMap(([, m]) => m);
  const orb = (id) => `<i class="zb-orb" style="background-image:url(img/thumbs/${id}${MOON_IDS.includes(id) ? '-tex' : ''}.jpg)"></i>`;
  // Weg bis zur Station: „Sonnensystem › Jupiter“
  const crumbs = (id) => { const s = seat(id); return esc([s.area.t, s.host && shortName(s.host)].filter(Boolean).join(' › ')); };
  const rank = (id) => { const s = seat(id); return s.area.of.indexOf(s.host || id) * 10 + (s.host ? s.n : 0) + ['near', 'solar', 'galaxy', 'deep'].indexOf(s.area.id) * 1000; };
  let zbInput = null, zbFound = null, zbRes = null, zbHint = null, zbHits = [], zbSel = 0;
  // Treffer hervorheben, ohne die Eingabe als Suchmuster zu lesen
  const mark = (s, q) => { const i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + q.length))}</mark>${esc(s.slice(i + q.length))}`; };
  function buildSearch() {
    find.innerHTML = `<label class="zb-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/></svg>
        <input type="search" role="combobox" placeholder="Station suchen" aria-label="Station suchen" aria-autocomplete="list" aria-controls="zb-res" aria-expanded="false" autocomplete="off" spellcheck="false"><kbd aria-hidden="true">/</kbd></label>
      <div class="zb-found" hidden><div class="zb-res" id="zb-res" role="listbox" aria-label="Treffer"></div><p class="zb-hint" aria-live="polite"></p></div>`;
    zbInput = find.querySelector('input');
    [zbFound, zbRes, zbHint] = ['.zb-found', '.zb-res', '.zb-hint'].map((s) => find.querySelector(s));
    // Klick in die Liste behält den Fokus im Feld, sonst schließt sie vor dem Klick
    zbFound.addEventListener('pointerdown', (e) => e.preventDefault());
    zbFound.addEventListener('click', (e) => { const go = e.target.closest('[data-go]'); if (go) { fly(go.dataset.go); zbInput.blur(); } });
    zbInput.addEventListener('input', () => { zbSel = 0; renderHits(); });
    zbInput.addEventListener('focus', () => { if (zbInput.value) renderHits(); });
    zbInput.addEventListener('blur', () => { zbFound.hidden = true; zbInput.setAttribute('aria-expanded', 'false'); });
    zbInput.addEventListener('keydown', (e) => {
      const n = zbHits.length;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (zbInput.value) clearSearch(); else zbInput.blur(); } else if (!zbFound.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        if (n) { zbSel = (zbSel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; markHit(); }
      } else if (e.key === 'Enter' && n && !zbFound.hidden) { e.preventDefault(); fly(zbHits[zbSel]); zbInput.blur(); }
    });
    // Taste / sucht, solange das Feld zu sehen ist (unter 760 px ausgeblendet)
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, [contenteditable]')) return;
      if (!zbInput.offsetParent) return;
      e.preventDefault();
      zbInput.focus();
    });
  }
  function renderHits() {
    const q = zbInput.value.trim().toLowerCase();
    zbFound.hidden = !q;
    zbInput.setAttribute('aria-expanded', String(!!q));
    const found = findStations(q), aka = Object.fromEntries(found.map((f) => [f.id, f.aka]));
    zbHits = found.map((f) => f.id).sort((a, b) => rank(a) - rank(b));
    zbRes.innerHTML = zbHits.map((k) => `<div role="option" class="zb-hit" id="zb-hit-${k}" data-go="${k}" aria-selected="false">${orb(k)}<span class="zb-hit-t"><span>${mark(STATIONS[k].title, q)}</span><small>${crumbs(k)} · ${mark(STATIONS[k].kicker, q)}${aka[k] ? ` · ${mark(aka[k], q)}` : ''}</small></span><span class="w">${esc(fmtLength(STATIONS[k].size.v))}</span></div>`).join('');
    const all = Object.keys(STATIONS).length;
    zbHint.textContent = zbHits.length ? `${zbHits.length} Treffer aus ${all} Stationen · Pfeiltasten wählen · Enter fliegt hin` : `Keine Station gefunden · Esc leert die Suche`;
    markHit();
  }
  function markHit() {
    const on = zbHits.length ? zbRes.children[zbSel] : null;
    for (const el of zbRes.children) el.setAttribute('aria-selected', String(el === on));
    if (on) { zbInput.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' }); } else zbInput.removeAttribute('aria-activedescendant');
  }
  function clearSearch() {
    if (!zbInput.value) return;
    zbInput.value = '';
    renderHits();
  }

  btnOut.addEventListener('click', () => { h.onInput(); h.onOut(); });
  pull.addEventListener('click', () => { h.onInput(); h.onOffer(); });
  btnNext.addEventListener('click', () => { h.onInput(); h.onNext(1); });
  btnPrev.addEventListener('click', () => { h.onInput(); h.onNext(-1); });
  $('#btn-close-card').addEventListener('click', () => closeCard());

  // ---------- Station ----------
  const quick = mountQuick($('.top-actions'), () => h.onInput());
  function setStation(level) {
    lv = level;
    quick.station(level);
    meta = level.meta;
    const id = level.id;
    closeCard(false);
    band.setStation(id);
    wakePanel();
    // Weiter/Zurück = Reiseroute ohne Rundlauf; Hinaus nur, wenn die Elternstation kein Routen-Nachbar ist (Abstecher)
    const next = routeStep(id, 1), prev = routeStep(id, -1);
    btnOut.hidden = !meta.parent || meta.parent === next || meta.parent === prev;
    if (meta.parent) $('#nav-out-to').textContent = soft(STATIONS[meta.parent].title);
    btnNext.disabled = !next;
    btnPrev.disabled = !prev;
    $('#nav-next-to').textContent = next ? soft(STATIONS[next].title) : 'Ende der Reise';
    $('#nav-prev-to').textContent = prev ? soft(STATIONS[prev].title) : 'Anfang der Reise';
    scaleTabIdx = 0;
    setControls(id, level.controls);   // Schalter der Station stehen im Fenster „Ebenen“ (layers.js)
    readTopics();
    renderPanel();
    buildMarkers();
  }
  // Schalter der Station geändert: Themen mit listIf (z. B. je Körper) hängen daran → Liste und Markierungen neu
  addEventListener('kosmos:ctl', () => {
    if (lv && lv.hotspots.some((x) => x.listIf)) { readTopics(); renderPanel(); buildMarkers(); if (mode === 'tour') fillTour(); }
    h.onInput();
  });

  // ---------- Themen: Gruppen und Nummern (content.js groups) ----------
  const infoOf = (x) => meta.hotspots[x.id] || x.info;
  function readTopics() {
    const there = new Map(lv.hotspots.filter((x) => infoOf(x) && x.kind !== 'label' && (!x.listIf || x.listIf())).map((x) => [x.id, x]));
    const groups = (meta.groups || []).map(([g, ids]) => [g, ids.filter((id) => there.has(id))]);
    const rest = [...there.keys()].filter((id) => !groups.some(([, ids]) => ids.includes(id)));
    if (rest.length) groups.push(['Weitere', rest]);
    let n = 0;
    topics = groups.flatMap(([g, ids]) => ids.map((id) => { const x = there.get(id), dive = x.kind === 'dive'; return { id, x, t: infoOf(x), g, n: dive ? 0 : ++n }; }));
  }
  const stops = () => topics.filter((t) => t.n);   // Halte des Rundgangs (Ziele zum Hineinfliegen gehören nicht dazu)
  const groupsOf = (list) => list.reduce((m, t) => m.set(t.g, [...(m.get(t.g) || []), t]), new Map());
  const badge = (t) => (t.n ? `<span class="tn">${t.n}</span>` : `<span class="tn tn--go">${I.dive}</span>`);

  // Zusatz-Inhalte der Station: Knöpfe im Titelblock, Reiter in der Karte
  const extras = () => [
    settings.S.scaleCompare !== false && renderScaleCompare(lv.id, 0) && ['scale', 'Größenvergleich'],
    lv.widget && ['widget', WIDGET[lv.id] || 'Werte im Moment'],
    ['more', 'Mehr und Quellen'],
  ].filter(Boolean);

  // ---------- Titelblock ----------
  // Zeile über dem Namen: Bereich und Nummer wie in der Stationsleiste, dann die Art
  function seatLine() {
    const s = seat(lv.id), dot = ' <i aria-hidden="true">·</i> ';
    if (s.host === 'crab') return [s.area.t, 'im Krebsnebel', esc(meta.kicker)].join(dot);
    if (s.host) return [s.area.t, esc(meta.kicker), ...(s.of > 1 ? [`<b>${s.n}</b> von ${s.of}`] : [])].join(dot);
    return [s.area.t, `Station <b>${s.n}</b> von ${s.of}`, esc(meta.kicker)].join(dot);
  }
  function renderPanel() {
    const n = stops().length, acts = [
      n ? `<button type="button" class="t-act t-act--go" data-act="tour">${I.play}<span>Rundgang <i aria-hidden="true">·</i> ${n} ${n === 1 ? 'Thema' : 'Themen'}</span></button>` : '',
      ...extras().map(([k, t]) => `<button type="button" class="t-act" data-act="${k}">${I[k]}<span>${t}</span></button>`),
    ];
    panel.innerHTML = `
      <p class="t-seat">${seatLine()}</p>
      <h1 class="t-title">${esc(meta.title)}</h1>
      <p class="t-intro">${prose(meta.intro || meta.lead)}</p>
      <dl class="t-facts" aria-label="Kennzahlen">${(meta.facts || []).map((f) => `<div><dd><span${(f.v + (f.u || '')).length > 13 ? ' class="is-long"' : ''}>${esc(f.v)}${f.u ? ` <small>${esc(f.u)}</small>` : ''}</span></dd><dt>${prose(f.c || f.l)}</dt></div>`).join('')}</dl>
      <div class="t-groups">${[...groupsOf(topics)].map(([g, list], i) => `<h2 class="t-g" id="t-g${i}">${esc(g)}</h2>
        <ul class="t-chips" aria-labelledby="t-g${i}">${list.map((t) => `<li><button type="button" class="chip${t.n ? '' : ' chip--go'}${seen.has(`${lv.id}.${t.id}`) ? ' is-seen' : ''}" data-hs="${t.id}"${t.n ? '' : ` aria-label="${esc(t.t.t)}: hineinfliegen"`}>${badge(t)}${esc(t.t.t)}</button></li>`).join('')}</ul>`).join('')}</div>
      <div class="t-acts">${acts.join('')}</div>`;
    foot.innerHTML = lv.live ? '<p class="live" id="live" aria-live="off"></p>' : '';
    foot.hidden = !lv.live;
    liveEl = foot.querySelector('#live');
    fitTitle();
    boxesOld = true;
  }
  panel.addEventListener('click', (e) => {
    const c = e.target.closest('[data-hs]'), a = e.target.closest('[data-act]');
    if (c) pick(c.dataset.hs);
    else if (a && a.dataset.act === 'tour') { const s = stops(), fresh = s.find((t) => !seen.has(`${lv.id}.${t.id}`)); pick((fresh || s[0]).id); }
    else if (a) openInfo(a.dataset.act);
  });
  // Zeigen auf ein Thema hebt seine Markierung in der Szene hervor
  const point = (id) => markers.forEach((m) => m.el.classList.toggle('is-hot', m.x.id === id));
  panel.addEventListener('pointerover', (e) => point(e.target.closest('[data-hs]')?.dataset.hs));
  panel.addEventListener('pointerleave', () => point(null));
  // Name so groß wie möglich: eine Zeile, lange Namen mit mehreren Wörtern in zwei Zeilen (dann kleiner); kein Wort bricht
  const ruler = document.createElement('canvas').getContext('2d');
  function fitTitle() {
    const el = panel.querySelector('.t-title');
    if (!el || !panelBox.clientWidth) return;
    el.style.fontSize = '';
    const cs = getComputedStyle(el), base = parseFloat(cs.fontSize), W = parseFloat(getComputedStyle(panel).getPropertyValue('--t-in')) || panelBox.clientWidth;
    ruler.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const w = (s) => ruler.measureText(s).width / 100, words = meta.title.split(' ');
    let fs = Math.min(base, W / w(meta.title));
    for (let i = 1; i < words.length; i++) fs = Math.max(fs, Math.min(base * 0.74, W / Math.max(w(words.slice(0, i).join(' ')), w(words.slice(i).join(' ')))));
    el.style.fontSize = `${Math.floor(fs)}px`;
  }
  document.fonts?.ready.then(fitTitle);
  // Füllung jedes Reglers folgt der Bedienung (Karte, Zeitraffer; Fenster malen in ihrem sync)
  addEventListener('input', (e) => { if (e.target.type === 'range') paintRange(e.target); }, true);

  // ---------- Karte rechts: Rundgang (mode 'tour'), einzelne Beschriftung ('topic'), Zusatz-Inhalte ('scale', 'widget', 'more') ----------
  const cardHead = card.querySelector('.hc-tour'), cardTitle = card.querySelector('.hs-card-title'), cardNav = card.querySelector('.hc-nav');
  let byKey = false;   // per Tastatur geöffnet: Fokus geht in die Karte und beim Schließen zurück auf den Auslöser
  function openCard(m, title, html, wide) {
    const from = document.activeElement;
    if (!card.contains(from)) byKey = from.matches(':focus-visible');
    mode = m;
    card.dataset.mode = m;
    card.classList.toggle('is-wide', wide);
    cardTitle.innerHTML = title;
    cardBody.innerHTML = html;
    cardBody.scrollTop = 0;
    cardHead.innerHTML = cardNav.innerHTML = '';   // Punktreihe und Knöpfe setzen fillTour bzw. openInfo neu – sonst blieben die des letzten Rundgangs stehen
    side.close();
    card.classList.remove('is-open');
    void card.offsetWidth;
    card.classList.add('is-open');
    body.classList.add('card-open');
    if (byKey && !card.contains(document.activeElement)) card.focus({ preventScroll: true });
    h.onRelayout();
    boxesOld = true;
    moreCard();
  }
  function pick(id) {
    h.onInput();
    const x = lv.hotspots.find((k) => k.id === id);
    if (!x) return;
    if (x.kind === 'dive') { closeCard(false); h.onDive(x); return; }
    const t = infoOf(x), i = stops().findIndex((s) => s.id === id);
    selected = id;
    seen.add(`${lv.id}.${id}`);
    const html = cardHtml(lv.id, id, t, cardEnv);
    openCard(i < 0 ? 'topic' : 'tour', `<span>${esc(t.t)}</span>`, html, html.includes('hc-media'));
    mountCard(card, lv.id, id, cardEnv);
    card.querySelectorAll('input[type=range]').forEach((r) => paintRange(r));
    if (i >= 0) fillTour();
    markers.forEach((m) => m.el.classList.toggle('is-active', m.x.id === id));
    h.onTopic(x);
  }
  // Punktreihe je Gruppe (gefüllt = gesehen, aktuell in Akzentfarbe, Klick springt) und Knöpfe zum vorigen und nächsten Thema
  function fillTour() {
    const s = stops(), i = s.findIndex((t) => t.id === selected);
    if (i < 0) return;
    cardHead.innerHTML = `<div class="hc-groups">${[...groupsOf(s)].map(([g, list]) => `<span class="hc-g${list.some((t) => t.id === selected) ? ' is-here' : ''}"><span>${esc(g)}</span>${list.map((t) => `<button type="button" class="hc-dot${t.id === selected ? ' is-cur' : seen.has(`${lv.id}.${t.id}`) ? ' is-seen' : ''}" data-to="${t.id}" aria-label="${esc(t.t.t)}"${t.id === selected ? ' aria-current="step"' : ''} title="${esc(t.t.t)}"></button>`).join('')}</span>`).join('')}</div><span class="hc-pos">${i + 1} von ${s.length}</span>`;
    const a = s[i - 1], b = s[i + 1];
    cardNav.innerHTML = `${a ? `<button type="button" class="hc-b" data-to="${a.id}">${I.back}<span>${esc(a.t.t)}</span></button>` : '<span></span>'}
      <button type="button" class="hc-b${b ? '' : ' hc-b--go'}" data-end>Rundgang beenden</button>
      ${b ? `<button type="button" class="hc-b hc-b--go" data-to="${b.id}"><span>${esc(b.t.t)}</span>${I.next}</button>` : '<span></span>'}`;
  }
  card.addEventListener('click', (e) => {
    const to = e.target.closest('[data-to]'), tab = e.target.closest('[data-sc-tab]'), info = e.target.closest('[data-info]');
    if (to) { const nav = to.closest('.hc-nav'); pick(to.dataset.to); (nav ? cardNav.querySelector('.hc-b--go') : cardHead.querySelector('.is-cur'))?.focus({ preventScroll: true }); }
    else if (e.target.closest('[data-end]')) closeCard();
    else if (tab) { scaleTabIdx = +tab.dataset.scTab; openInfo('scale'); } else if (info) { openInfo(info.dataset.info); cardHead.querySelector('[aria-selected=true]').focus({ preventScroll: true }); }
  });
  function openInfo(kind) {
    h.onInput();
    if (mode === 'tour' || mode === 'topic') closeCard();
    openCard(kind, '', kind === 'more' ? moreHtml() : kind === 'scale' ? renderScaleCompare(lv.id, scaleTabIdx) : `<div class="widget" id="widget">${lv.widget()}</div>`, kind === 'more');
    cardHead.innerHTML = `<div class="hc-tabs" role="tablist" aria-label="${esc(meta.title)}">${extras().map(([k, t]) => `<button type="button" role="tab" class="hc-tab" data-info="${k}" aria-selected="${k === kind}">${t}</button>`).join('')}</div>`;
    widgetEl = card.querySelector('#widget');
  }
  // Ausführlicher Text, alle Zahlen mit vollem Wortlaut, Maß und Licht der Station, Darstellung, Quellen
  function moreHtml() {
    const rows = [...(meta.facts || []).map((f) => [`${f.v}${f.u ? ` ${f.u}` : ''}`, f.l]),
      ...(meta.size ? [[fmtLength(meta.size.v), `${meta.size.l} im Bild`], [fmtTime(meta.size.v / C), 'Licht von Rand zu Rand']] : []),
      ...(meta.dist ? [[fmtLength(meta.dist), 'Entfernung zur Erde']] : []), ...(meta.lookback ? [[fmtTime(meta.lookback), 'so alt ist das Licht, das wir sehen']] : [])];
    return `<div class="hc-main"><p class="hs-card-text">${prose(meta.lead)}</p>
        <table class="hc-vals"><tbody>${rows.map(([v, l]) => `<tr><th scope="row">${prose(l)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
        <h3 class="hc-h">So ist es dargestellt</h3><p class="hs-card-text">${prose(meta.note)}</p></div>
      <div class="hc-media"><h3 class="hc-h">Quellen</h3><ol class="sources">${meta.sources.map((s) => `<li><a href="${SOURCES[s].url}" target="_blank" rel="noopener">${prose(SOURCES[s].t)}</a><span>${prose(SOURCES[s].by)}</span></li>`).join('')}</ol></div>`;
  }
  // back: Kamera fliegt zurück in die Ansicht vor dem Rundgang (beim Stationswechsel beendet ihn main.js selbst)
  function closeCard(back = true) {
    const was = mode, id = selected;
    mode = '';
    selected = null;
    widgetEl = null;
    unmountCard();
    card.classList.remove('is-open');
    body.classList.remove('card-open');
    boxesOld = true;
    markers.forEach((m) => m.el.classList.remove('is-active'));
    panel.querySelectorAll('[data-hs]').forEach((b) => b.classList.toggle('is-seen', seen.has(`${lv.id}.${b.dataset.hs}`)));
    if (!was) return;
    wakePanel();
    h.onRelayout();
    if (back && byKey) panel.querySelector(id ? `[data-hs="${id}"]` : `[data-act="${was}"]`)?.focus({ preventScroll: true });
    if (back && (was === 'tour' || was === 'topic')) h.onTopicEnd();
  }
  // Rundgang per Tastatur: ←/→ blättert, Esc beendet (die Reisetasten der Szene ruhen solange); Regler behalten ihre Pfeiltasten
  addEventListener('keydown', (e) => {
    if (!mode || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea')) return;
    const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (e.key === 'Escape') closeCard();
    else if (d && mode === 'tour') { const s = stops(), to = s[s.findIndex((t) => t.id === selected) + d]; if (to) pick(to.id); } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  // ---------- Markierungen ----------
  // Größe einer Markierung neu messen, sobald sie sich ändert (z. B. Webschrift nachgeladen) – sonst passt die Box nicht
  const sizeObs = new ResizeObserver((es) => { for (const e of es) { const m = markers.find((k) => k.el === e.target); if (m) m.w = 0; } });
  function buildMarkers() {
    markers.forEach((m) => { sizeObs.unobserve(m.el); m.el.remove(); m.dot.remove(); });
    leads.replaceChildren();
    const labels = lv.hotspots.filter((x) => infoOf(x) && x.kind === 'label' && (!x.listIf || x.listIf())).map((x) => ({ id: x.id, x, t: infoOf(x), n: 0 }));
    markers = [...topics, ...labels].map((t) => {
      const { x } = t, label = x.kind === 'label', dive = x.kind === 'dive';
      const dot = document.createElement('span');
      dot.className = `hs-dot${dive ? ' hs-dot--dive' : ''}${label ? ' hs-dot--label' : ''}`;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = label ? `hsl${x.cls ? ` ${x.cls}` : ''}` : `hsb ${dive ? 'hsb--dive' : 'hsb--info'}`;
      el.innerHTML = label ? `<span>${esc(t.t.t)}</span>` : `${badge(t)}<span class="hsb-label">${esc(t.t.t)}</span>`;
      el.setAttribute('aria-label', dive ? `${t.t.t}: hineinfliegen` : `${t.t.t}: Thema öffnen`);
      el.addEventListener('click', () => pick(x.id));
      layer.append(dot, el);
      sizeObs.observe(el);
      const path = label ? null : document.createElementNS('http://www.w3.org/2000/svg', 'path');
      if (path) { path.setAttribute('class', `hs-lead${dive ? ' hs-lead--dive' : ''}`); leads.appendChild(path); }
      return { x, el, dot, path, w: 0, hgt: 0, side: null, reach: 0, label };
    });
    markers.forEach((m) => m.el.classList.toggle('is-active', m.x.id === selected));
    order = markers;
  }

  // Lage je Bild: Punkt am Objekt, Markierung schräg daneben (45°-Knick), frei von Titelblock, Karte und übriger Bedienung, Rändern,
  // anderen Markierungen und fremden Punkten; die Leitlinie schneidet keine fremde Markierung. Einmal gefundene Lage (Seite +
  // Reichweite) bleibt, solange sie frei ist – kein Springen. Im Rundgang steht nur die Markierung des aktuellen Themas.
  let order = [];   // Reihenfolge beim Platzieren
  const OFFS = [[1, -1], [-1, -1], [1, 1], [-1, 1]];
  const DOT = 5;   // px um den Punkt (6 px) frei halten
  const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  // Strecke p→q schneidet Box o mehr als 1 px (Liang–Barsky)
  const cuts = ([x1, y1], [x2, y2], o) => {
    const dx = x2 - x1, dy = y2 - y1;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, x1 - o.l], [dx, o.r - x1], [-dy, y1 - o.t], [dy, o.b - y1]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const u = q / p;
      if (p < 0) t0 = Math.max(t0, u); else t1 = Math.min(t1, u);
      if (t0 > t1) return false;
    }
    return Math.hypot(dx, dy) * (t1 - t0) > 1;
  };
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const crosses = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
  // Hindernisse für die Markierungen: Titelblock (auch ausgeblendet, sonst sprängen sie beim Wecken), Karte, Fenster rechts, Monde der
  // Stationsleiste, Zeitraffer-Fenster, Auftakt-Titel. Nur bei Änderungen neu gemessen, die beweglichen je Bild
  let boxesOld = true, fixed = [];
  const boxesStale = () => { boxesOld = true; };
  const boxObs = new ResizeObserver(boxesStale);
  [panelBox, panel, card].forEach((el) => boxObs.observe(el));
  panel.addEventListener('scroll', boxesStale, { passive: true });
  let boxesAt = 0;
  function uiBoxes() {
    const box = (el, mx, my) => { const q = el.getBoundingClientRect(); return q.width && q.height ? [{ l: q.left - mx, r: q.right + mx, t: q.top - my, b: q.bottom + my }] : []; };
    if (boxesOld || performance.now() - boxesAt > 500) {   // dazu alle 0,5 s: Texte brechen um, ohne dass die Tafel selbst größer wird
      boxesOld = false; boxesAt = performance.now();
      fixed = [...(mode ? [] : [...panel.children, foot].flatMap((el) => box(el, 14, 8))),
        ...[$('#cfg'), $('#station')].flatMap((el) => (el && !el.hidden ? box(el, 8, 8) : []))];
    }
    const pop = $('#tl-pop');
    return [...fixed, ...(mode ? box(card, 10, 10) : []), ...band.boxes().flatMap((el) => box(el, 6, 6)), ...(pop && !pop.hidden ? box(pop, 6, 6) : []),
      ...(caption.classList.contains('is-on') ? [...caption.children].flatMap((el) => box(el, 6, 4)) : [])];
  }
  function update(camera, level, time) {
    if (DBG) window.__ovl = { camera, level, markers, selected, card, mode };
    if (!markers.length || layer.classList.contains('is-hidden')) { tickLive(time); return; }
    const W = innerWidth, H = innerHeight, s = area.getBoundingClientRect();
    const r = { x0: s.left, x1: s.right, y0: s.top, y1: s.bottom };
    const only = mode === 'tour' || mode === 'topic' ? selected : null;
    // zuerst alle Punkte: jeder ist Hindernis für fremde Markierungen (Box mit m = eigener Punkt, zählt für die Leitlinie nicht)
    const at = new Map(), ui = uiBoxes(), boxes = [...ui], segs = [];
    for (const m of markers) {
      if (only && m.x.id !== only) { hide(m); continue; }
      const p = m.x.pos.clone().project(camera);
      const ax = (p.x + 1) / 2 * W, ay = (1 - p.y) / 2 * H;
      const vis = p.z < 1 && ax > r.x0 + 4 && ax < r.x1 - 4 && ay > r.y0 + 4 && ay < r.y1 - 4 && (only ? h.there() : !m.x.visible || m.x.visible(camera))
        && !ui.some((o) => ax > o.l && ax < o.r && ay > o.t && ay < o.b);
      if (!vis) { hide(m); continue; }
      at.set(m, [ax, ay]);
      m.dot.style.transform = `translate(${ax.toFixed(1)}px, ${ay.toFixed(1)}px)`;
      m.dot.classList.remove('is-off');
      boxes.push({ l: ax - DOT, r: ax + DOT, t: ay - DOT, b: ay + DOT, m });
    }
    const free = (box, m) => !boxes.some((o) => o.m !== m && hit(box, o)) && !segs.some(([a, b]) => cuts(a, b, box));
    const lineFree = (pts) => !boxes.some((o) => !o.m && pts.some((q, i) => i && cuts(pts[i - 1], q, o)));
    const cx = (r.x0 + r.x1) / 2;
    for (const m of order) {
      const a = at.get(m);
      if (!a) continue;
      const [ax, ay] = a;
      if (!m.w) { m.w = m.el.offsetWidth; m.hgt = m.el.offsetHeight; }
      if (m.label) {
        const bx = ax + 10, by = ay - m.hgt / 2, box = { l: bx - 4, r: bx + m.w + 4, t: by - 4, b: by + m.hgt + 4 };
        if (box.r > r.x1 || !free(box, m)) { m.el.classList.add('is-off'); continue; }
        boxes.push(box);
        m.el.classList.remove('is-off');
        m.el.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
        continue;
      }
      const prefer = ax < cx ? [-1, -1] : [1, -1];
      const cands = m.side ? [[...m.side, m.reach]] : [];
      for (const [sx, sy] of [prefer, ...OFFS]) for (const reach of [52, 96]) cands.push([sx, sy, reach]);
      let placed = null, spare = null;   // spare = freie Lage, deren Leitlinie eine andere kreuzt
      for (const [sx, sy, reach] of cands) {
        const bx = ax + sx * (reach + (sx > 0 ? 0 : m.w)), by = ay + sy * reach * 0.8 - m.hgt / 2;
        const box = { l: bx - 4, r: bx + m.w + 4, t: by - 4, b: by + m.hgt + 4 };
        if (box.l < r.x0 || box.r > r.x1 || box.t < r.y0 || box.b > r.y1 || !free(box, m)) continue;
        // Leitlinie: vom Punkt 45° schräg, dann waagrecht an die Kante der Markierung
        const ex = sx > 0 ? bx : bx + m.w, ey = by + m.hgt / 2;
        const dy = ey - ay, kx = ax + Math.sign(ex - ax) * Math.min(Math.abs(dy), Math.abs(ex - ax) * 0.7);
        const pts = [[ax, ay], [kx, ey], [ex, ey]];
        if (!lineFree(pts)) continue;
        const at2 = { bx, by, box, side: [sx, sy], reach, pts };
        const other = segs.find(([a, b]) => pts.some((q, i) => i && crosses(pts[i - 1], q, a, b)));
        if (other) { spare = spare || { ...at2, other: other[2] }; continue; }
        placed = at2;
        break;
      }
      if (!placed && spare) {   // nur kreuzend frei: einmal je Station ab dem nächsten Bild vor der gekreuzten Markierung wählen
        placed = spare;
        if (!m.first) { m.first = true; spare.other.side = m.side = null; placed.side = null; order = [m, ...order.filter((k) => k !== m)]; }
      }
      if (!placed) { hide(m, true); continue; }
      m.side = placed.side;
      m.reach = placed.reach;
      boxes.push(placed.box);
      segs.push(...placed.pts.slice(1).map((q, i) => [placed.pts[i], q, m]));
      m.el.classList.remove('is-off');
      m.el.style.transform = `translate(${placed.bx.toFixed(1)}px, ${placed.by.toFixed(1)}px)`;
      m.path.setAttribute('d', placed.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''));
      m.path.classList.remove('is-off');
    }
    tickLive(time);
  }
  function hide(m, keepDot = false) {
    m.el.classList.add('is-off');
    if (m.path) m.path.classList.add('is-off');
    if (!keepDot) m.dot.classList.add('is-off');
  }
  function tickLive(time) {
    if (widgetEl && lv.widgetTick) lv.widgetTick(widgetEl, time);
    if (!liveEl || !lv.live || time - liveT < 0.5) return;
    liveT = time;
    liveEl.textContent = nbsp(lv.live());   // Zahl + Einheit nie getrennt (tests/textcheck.js)
  }

  // ---------- Auftakt-Titel, Flug ----------
  // Nur der Auftakt hat noch einen Titel über der Bühne; an den Stationen steht der Name im Titelblock
  let capTimer = 0;
  // Titel und Zeile darunter einzeilig: Schrift nach der Breite der Bühne verkleinern, gemessen vor dem Einblenden;
  // Zeile darunter nie unter 12 px, dann Umbruch nur an den Trennern ·
  function fitCaption() {
    const cs = getComputedStyle(caption), avail = caption.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    for (const [sel, min, share] of [['.cap-title', 0, 0.84], ['.cap-sub', 12, 0.98]]) {
      const el = caption.querySelector(sel);
      el.style.fontSize = '';
      el.classList.remove('is-wrap');
      if (el.scrollWidth <= avail * share) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize) * avail * share / el.scrollWidth;
      el.style.fontSize = `${Math.max(min, fs)}px`;
      el.classList.toggle('is-wrap', fs < min);
    }
  }
  // Standzeit: ≈ 4,2 s Einblenden (kosmos.css .caption, Linie zuletzt) + 5 s voll sichtbar, dann 2,6 s Ausblenden; erst danach kommt
  // der Titelblock der Station. Ein Klick beendet den Titel sofort
  const CAP_MS = 9200;
  function endCaption() {
    clearTimeout(capTimer);
    caption.classList.remove('is-on');
    if (!body.classList.contains('is-opening')) return;
    body.classList.remove('is-opening');
    wakePanel();
  }
  function showOpening() {
    caption.querySelector('.cap-n').textContent = 'Kosmos';
    caption.querySelector('.cap-title').textContent = 'Eine Reise durch das Universum';
    caption.querySelector('.cap-sub').textContent = 'Vom Urknall bis zur Erde';
    fitCaption();
    body.classList.add('is-opening');
    caption.classList.add('is-on');
    clearTimeout(capTimer);
    capTimer = setTimeout(endCaption, CAP_MS);
  }
  addEventListener('pointerdown', () => { if (body.matches('.is-opening:not(.is-intro)')) endCaption(); }, { passive: true });

  function setFlight(on, st, multi) {
    body.classList.toggle('is-flying', on);
    if (!on) wakePanel();   // Ankunft: Titelblock steht wieder volle PANEL_REST s
    if (on) { pull.classList.remove('is-on'); endCaption(); side.close(); }
    if (on && st) $('#flight-to').textContent = multi ? `Kurs auf ${st.title} …` : `Flug: ${st.title}`;
  }

  // Rand-Angebot: am Zoom-Anschlag weiter gescrollt → Knopf „Hinaus-/Hineinfliegen“, erst sein Klick startet den Flug
  function setOffer(o) {
    pull.classList.toggle('is-on', !!o);
    pull.tabIndex = o ? 0 : -1;
    pull.setAttribute('aria-hidden', o ? 'false' : 'true');
    const key = o ? `${o.out}:${o.to}` : '';
    if (!o || pull.dataset.key === key) return;
    pull.dataset.key = key;
    pull.innerHTML = `${o.out ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'}<span>${o.out ? 'Hinausfliegen' : 'Hineinfliegen'}: ${esc(STATIONS[o.to].title)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  // Bühne für die Kamera: Mitte zwischen Titelblock und rechtem Rand, damit die Szene ihn nicht verdeckt und trotzdem groß bleibt;
  // bei offener Karte links neben ihr, bei offenem Fenster (Einstellungen, Ebenen) links davon
  function stageRect() {
    const s = area.getBoundingClientRect(), r = { x0: s.left, x1: s.right, y0: s.top, y1: s.bottom };
    if (innerWidth <= 760) return r;
    if (mode) r.x1 = s.left + card.offsetLeft - 24;
    else if (settings.S.panel && !body.classList.contains('ui-off')) r.x0 = (panelBox.offsetLeft + panelBox.offsetWidth) / 2;
    for (const el of [$('#cfg'), $('#station')]) if (el && !el.hidden) r.x1 = Math.min(r.x1, el.getBoundingClientRect().left - 16);
    return r;
  }

  // Film vom Urknall: Hinweis-Zeile über der Bühne – außerhalb der Bedienung, damit sie im Auftakt (Bedienung ausgeblendet)
  // sichtbar bleibt; sitzt mittig über der Bühne, nie unter Leiste oder Infotafel. Kein „Überspringen“-Knopf mehr (User
  // 27.10.2026), Esc und die Film-Tasten in main.js überspringen weiter
  const filmHint = document.createElement('p');
  filmHint.className = 'film-hint';
  filmHint.setAttribute('aria-live', 'polite');
  body.append(filmHint);
  // Zeile erscheint erst, wenn der Stationstitel ausgeblendet ist (nie beide übereinander), und bleibt HINT_S Sekunden
  const HINT_S = 4.5;
  let hintSince = 0, hintDone = '';
  function setHint(want) {
    if (!want) hintDone = '';
    if (want && caption.classList.contains('is-on')) want = '';
    if (want && hintSince && performance.now() - hintSince > HINT_S * 1000) { hintDone = want; want = ''; }
    const text = want && want !== hintDone ? want : '';
    if (filmHint.dataset.t === text) return;
    filmHint.dataset.t = text;
    hintSince = text ? performance.now() : 0;
    if (text) {
      const r = stageRect();
      filmHint.textContent = text;
      filmHint.style.left = `${(r.x0 + r.x1) / 2}px`;
      filmHint.style.maxWidth = `${Math.max(240, Math.min(640, r.x1 - r.x0 - 32))}px`;
    }
    filmHint.classList.toggle('is-on', !!text);
  }

  buildSearch();
  // Kurzmeldung in der Hinweiszeile unten in der Bühne (sichtbar auch im Flug und schmal), danach wieder der Hinweis
  const hintEl = document.querySelector('.hint'), hintText = hintEl.textContent;
  // Höhe der Hinweiszeile für den Knopf „Hinausfliegen“ darüber: neben dem Panel bricht sie um (kosmos.css --hint-h)
  new ResizeObserver(() => body.style.setProperty('--hint-h', `${hintEl.offsetHeight}px`)).observe(hintEl);
  let noticeT = 0;
  return {
    notice(text) {
      clearTimeout(noticeT);
      hintEl.textContent = text;
      body.classList.add('is-notice');
      noticeT = setTimeout(() => { body.classList.remove('is-notice'); hintEl.textContent = hintText; }, 6000);
    },
    setStation, update, setOffer, stageRect, setFlight,
    // Auftakt-Titel; ohne opening (Station) bleibt es beim Titelblock, ohne Station sofort ausblenden (Auftakt-Film)
    caption: (st, opening) => { if (st && opening) showOpening(); else if (!st) endCaption(); },
    hideMarkers: (on) => { layer.classList.toggle('is-hidden', on); if (on) closeCard(false); },
    setLoading: (on) => body.classList.toggle('is-loading', on),
    intro: (on) => { body.classList.toggle('is-intro', on); if (!on) wakePanel(); },
    hint: (text) => setHint(text || ''),
    // offene Karte: main.js hält die Leerlauf-Fahrt an, damit das Bild beim Lesen ruht
    reading: () => !!mode,
    relayout: () => { markers.forEach((m) => { m.w = 0; }); boxesOld = true; fitTitle(); },
  };
}
