// Stationsleiste oben (Vorschau 01.01.2027 Band:A): vier Bereiche vom Nahen zum Fernen (content.js AREAS). Die Überschriften stehen
// fest nebeneinander, der Bereich der aktuellen Station bekommt den freien Platz; darunter steht immer genau eine Liste: in Ruhe die
// des aktuellen Bereichs, beim Zeigen oder Fokus die des gezeigten. Ein Klick auf eine Überschrift hält ihre Liste offen, erst der
// Klick auf eine Station fliegt. Monde hängen unter ihrem Planeten (kleiner Pfeil am Namen) und öffnen beim Zeigen; an einem Mond steht
// sein Name statt der Entfernung unter dem Planeten, so bleibt die Bühne in Ruhe frei.
// Die Höhe ist fest (kosmos.css --band-h), damit die Bühne beim Zeigen nicht springt.

import { STATIONS, AREAS, MOONS, seat, shortName, around } from './content.js';
import { fmtLength } from './astro.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const OPEN_MS = 90, BACK_MS = 500;   // Zeigen öffnet kaum verzögert (kein Flackern beim Überqueren), Verlassen kehrt ruhig zurück
const far = (id) => around(id) || (STATIONS[id].dist ? fmtLength(STATIONS[id].dist) : '');

// nav = <nav class="band">, onGo(id) fliegt hin, restAfter() = Sekunden bis zur Ruhe (Einstellung „Start nach“ der Leerlauf-Fahrt)
export function createBand({ nav, onGo, restAfter }) {
  let cur = null, area = AREAS[0].id, shown = null, held = false, timer = 0, rest = 0;

  nav.innerHTML = AREAS.map((a) => {
    const n = a.of.length, sum = `${n} Stationen${a.more || ''}`;
    const station = (id, i) => {
      const moons = MOONS[id] || [];
      return `<li class="bd-it"><button type="button" class="bd-st" data-go="${id}"><span class="n">${i + 1}</span><span class="bd-nm">${esc(shortName(id))}${moons.length ? '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</span><span class="bd-far" data-far="${esc(far(id))}">${esc(far(id))}</span></button>${
        moons.length ? `<ul class="bd-moons" data-of="${id}" aria-label="${id === 'crab' ? 'Im Krebsnebel' : `Monde von ${esc(shortName(id))}`}">${moons.map((m) => `<li><button type="button" class="bd-moon" data-go="${m}">${esc(shortName(m))}</button></li>`).join('')}</ul>` : ''}</li>`;
    };
    return `<div class="bd-area" data-area="${a.id}"><button type="button" class="bd-h" aria-expanded="false" aria-controls="bd-${a.id}"><b>${a.t}</b><span>${sum}</span></button></div>
      <ol class="bd-list" id="bd-${a.id}" data-area="${a.id}" aria-label="${a.t}: ${sum}">${a.of.map(station).join('')}</ol>`;
  }).join('');
  const heads = [...nav.querySelectorAll('.bd-area')], lists = [...nav.querySelectorAll('.bd-list')];
  const listOf = (id) => lists.find((l) => l.dataset.area === id);

  // Liste linksbündig unter ihre Überschrift; reicht der Platz bis zum rechten Rand nicht, rückt sie nach links
  function place() {
    const W = nav.clientWidth;
    if (!W) return;
    lists.forEach((l, i) => {
      const h = heads[i], x = h.offsetLeft;
      l.style.minWidth = h.dataset.area === area ? `${h.offsetWidth}px` : '';
      l.style.left = `${Math.max(0, Math.min(x, W - l.offsetWidth))}px`;
    });
  }
  function show(id) {
    if (shown !== id) {
      shown = id;
      lists.forEach((l) => l.classList.toggle('is-on', l.dataset.area === id));
      heads.forEach((h) => { const on = h.dataset.area === id; h.classList.toggle('is-on', on); h.firstElementChild.setAttribute('aria-expanded', String(on)); });
    }
  }
  // Zeigen oder Fokus im Band: Monde des offenen Bereichs sichtbar
  const wide = (on) => nav.classList.toggle('is-open', on);
  function back(ms = BACK_MS) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (nav.matches(':hover') || nav.contains(document.activeElement)) return;
      held = false;
      wide(false);
      show(area);
    }, ms);
  }

  nav.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(timer);
    const h = e.target.closest('.bd-area');
    timer = setTimeout(() => { wide(true); if (h && !held) show(h.dataset.area); }, OPEN_MS);
  });
  nav.addEventListener('pointerleave', () => back());
  nav.addEventListener('focusin', (e) => { const h = e.target.closest('.bd-area'); if (e.target.matches(':focus-visible')) { clearTimeout(timer); wide(true); if (h) show(h.dataset.area); } wake(); });
  nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget)) back(); });
  nav.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]'), h = e.target.closest('.bd-area');
    if (go) { held = false; go.blur(); onGo(go.dataset.go); return; }
    if (!h) return;
    clearTimeout(timer);
    held = !(held && shown === h.dataset.area);
    wide(true);
    show(h.dataset.area);
  });
  // Pfeiltasten: links/rechts in der Zeile, runter in die Liste bzw. zu den Monden, hoch zurück (die Reisetasten der Szene ruhen hier)
  nav.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { e.preventDefault(); e.stopPropagation(); document.activeElement.blur(); back(0); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const b = e.target.closest('button');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1, side = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    const list = listOf(shown), it = b.closest('.bd-it');
    let to = null;
    if (b.classList.contains('bd-h')) to = side ? heads[heads.indexOf(b.parentElement) + d]?.firstElementChild : d > 0 && list.querySelector('.bd-st');
    else if (b.classList.contains('bd-moon')) {
      const ms = [...it.querySelectorAll('.bd-moon')];
      to = side ? null : ms[ms.indexOf(b) + d] || (d < 0 && it.querySelector('.bd-st'));
    } else if (side) to = [...list.querySelectorAll('.bd-st')][[...list.querySelectorAll('.bd-st')].indexOf(b) + d];
    else to = d > 0 ? it.querySelector('.bd-moon') : heads.find((h) => h.dataset.area === shown).firstElementChild;
    to?.focus();
  });

  // Ruhe (User 08.11.2026): ohne Maus im Bereich des Bands blendet es nach „Start nach“ der Leerlauf-Fahrt (mind. 3 s) weich aus;
  // Maus oder Tippen oben in seinem Bereich, Fokus im Band oder Ankunft holen es zurück
  function wake() {
    document.body.classList.remove('band-rest');
    clearTimeout(rest);
    rest = setTimeout(() => {
      if (nav.matches(':hover, :focus-within')) return wake();
      document.body.classList.add('band-rest');
    }, Math.max(3, restAfter()) * 1000);
  }
  const inZone = (e) => { if (e.clientY <= nav.getBoundingClientRect().bottom + 24) wake(); };
  addEventListener('pointermove', inZone, { passive: true });
  addEventListener('pointerdown', inZone, { passive: true });

  new ResizeObserver(() => requestAnimationFrame(place)).observe(nav);
  document.fonts?.ready.then(place);

  return {
    wake,
    // offene Monde-Kästen ragen über die Bühne: Hindernisse für die Markierungen (hud.js uiBoxes)
    boxes: () => [...nav.querySelectorAll('.bd-list.is-on .bd-moons')].filter((m) => getComputedStyle(m).visibility !== 'hidden'),
    setStation(id) {
      const s = seat(id), host = s.host || id;
      cur = id;
      area = s.area.id;
      held = false;
      heads.forEach((h) => h.classList.toggle('is-cur', h.dataset.area === area));
      nav.querySelectorAll('[data-go]').forEach((b) => {
        const on = b.dataset.go === cur, dist = b.querySelector('.bd-far');
        b.classList.toggle('is-cur', on);
        b.classList.toggle('is-path', !on && b.dataset.go === host);
        if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
        if (dist) dist.textContent = on ? 'du bist hier' : b.dataset.go === host ? `› ${shortName(cur)}` : dist.dataset.far;
      });
      if (!nav.matches(':hover')) { wide(false); show(area); }
      place();
      // schmal: Liste seitlich schiebbar, aktuelle Station in Sicht
      const c = listOf(area).querySelector('.is-cur, .is-path'), l = listOf(area);
      if (c && l.scrollWidth > l.clientWidth) l.scrollLeft = c.offsetLeft - l.clientWidth / 2 + c.offsetWidth / 2;
      wake();
    },
  };
}
