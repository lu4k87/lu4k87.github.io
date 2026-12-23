// Ablaufsteuerung: Scrollposition → Kamerafahrt, Baustand, Tageszeit; dazu Bedienung der Seite.
import { clamp, lerp, ramp, smooth, step } from './util.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = $('#stage'), secs = Object.fromEntries($$('[data-k]').map(s => [s.dataset.k, s]));

// ---------- Bedienung ohne 3D: Leistungen, Referenzen, Formular ----------
let service = 'verkauf', town = null, lampOn = true, wake = () => {};
const serv = $$('.serv button'), ANLIEGEN = { verkauf: ['Verkaufen', 'Haus'], bewertung: ['Bewerten lassen', 'Haus'], grundstueck: ['Verkaufen', 'Grundstück'], gewerbe: ['Verkaufen', 'Gewerbe'], miete: ['Vermieten', 'Wohnung'], netzwerk: ['Sonstiges', 'Haus'] };
const setService = k => { service = k; serv.forEach(b => b.setAttribute('aria-expanded', b.dataset.s === k)); wake(); };
serv.forEach(b => b.addEventListener('click', () => setService(b.dataset.s)));
$('#ask').addEventListener('click', () => { const [a, o] = ANLIEGEN[service], f = $('#form'); f.Anliegen.value = a; f.Objekt.value = o; });
$$('.towns button').forEach(b => { const on = () => { town = b.dataset.t; $$('.towns button').forEach(x => x.classList.toggle('on', x === b)); wake(); }; for (const e of ['mouseenter', 'focus', 'click']) b.addEventListener(e, on); });
$('.towns').addEventListener('mouseleave', () => { town = null; $$('.towns button').forEach(x => x.classList.remove('on')); });

const rail = $('#rail'), arrows = $$('.ib');
const railState = () => { arrows[0].disabled = rail.scrollLeft < 8; arrows[1].disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8; };
arrows.forEach(b => b.addEventListener('click', () => { const li = $('li:not([hidden])', rail), w = li.offsetWidth + parseFloat(getComputedStyle(rail).columnGap); rail.scrollBy({ left: b.dataset.d * w * Math.max(1, Math.floor(rail.clientWidth / w) - 1), behavior: reduce ? 'auto' : 'smooth' }); }));
rail.addEventListener('scroll', railState, { passive: true }); addEventListener('resize', railState); railState();
$$('.ref-c [data-f]').forEach(b => b.addEventListener('click', () => { $$('.ref-c [data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('li', rail).forEach(li => { li.hidden = !!b.dataset.f && li.dataset.f !== b.dataset.f; }); rail.scrollLeft = 0; railState(); }));
{ let x0 = null, s0 = 0; rail.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) { x0 = e.clientX; s0 = rail.scrollLeft; } }); addEventListener('pointermove', e => { if (x0 === null) return; rail.classList.add('drag'); rail.scrollLeft = s0 - (e.clientX - x0); }); addEventListener('pointerup', () => { x0 = null; rail.classList.remove('drag'); }); }

const form = $('#form'), out = $('#f-out');
form.Flaeche.addEventListener('input', () => { out.textContent = form.Flaeche.value + ' m²'; });
const flag = (el, err, bad) => { err.hidden = !bad; bad ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'); return bad; };
form.Name.addEventListener('input', () => flag(form.Name, $('#e-name'), false)); $('#f-ok').addEventListener('change', () => flag($('#f-ok'), $('#e-ok'), false));
// ponytail: mailto statt Server-Formular, Ausbau wenn das Hosting einen Formular-Endpunkt bietet
form.addEventListener('submit', ev => {
  ev.preventDefault();
  const a = flag(form.Name, $('#e-name'), !form.Name.value.trim()), b = flag($('#f-ok'), $('#e-ok'), !$('#f-ok').checked);
  if (a || b) { (a ? form.Name : $('#f-ok')).focus(); return; }
  const txt = ['Anliegen: ' + form.Anliegen.value, 'Objekt: ' + form.Objekt.value + ', ca. ' + form.Flaeche.value + ' m²', 'Name: ' + form.Name.value.trim(), 'Telefon: ' + form.Telefon.value.trim(), '', form.Nachricht.value.trim()].join('\n');
  location.href = 'mailto:info@bohlien-immo.de?subject=' + encodeURIComponent('Anfrage über die Webseite: ' + form.Objekt.value + ', ' + form.Anliegen.value) + '&body=' + encodeURIComponent(txt);
});

// Kopf: beim Runterscrollen weg, beim Hochscrollen als feste Fläche zurück
const top = $('.top'); let lastY = scrollY;
const head = () => { const y = scrollY; if (Math.abs(y - lastY) > 6 || y < 40) { top.classList.toggle('away', y > lastY && y > 200); lastY = y; } top.classList.toggle('fill', y > 40); };
addEventListener('scroll', head, { passive: true }); head();

// ---------- Kamerafahrt ----------
// Schlüsselbild: Standort und Blickziel in m; sx/sy = Verschiebung des Motivs (Anteil der Fensterbreite/-höhe), my = dasselbe am Smartphone
const D = { fov: 30, tod: .2, b: 1, lift: 0, door: 0, inside: 0, net: 0, dims: 0, sx: 0, sy: 0, my: .2 }, CH = ['tx', 'ty', 'tz', 'az', 'd', 'y', ...Object.keys(D)];
const P = (cam, tgt, o = {}) => { const dx = cam[0] - tgt[0], dz = cam[2] - tgt[2]; return { ...D, ...o, tx: tgt[0], ty: tgt[1], tz: tgt[2], az: Math.atan2(dx, dz), d: Math.hypot(dx, dz), y: cam[1] }; };
const ACTS = {
  haus: [
    ['start', .5, P([-15.6, 2.3, 24], [0, 4.6, 0], { sx: .235, tod: .15, my: -.2 })],
    ['haltung', .3, P([-6.5, 1.7, 14.5], [.8, 4.4, 1], { fov: 34, sx: .06, tod: .2, my: .02 })],
    ['haltung', .72, P([2.5, 3.6, 29], [0, 4.1, 0], { sy: .17, tod: .27, my: .3 })],
    ['leistungen', .3, P([12, 5.6, 19], [0, 3.4, 0], { sx: -.17, tod: .35 })],
    ['leistungen', .8, P([13.5, 6.2, 18], [0, 3.2, 0], { sx: -.17, tod: .38 })],
    ['ablauf', 0, P([-8, 13, 14.5], [0, 0, .6], { sx: .15, b: .05, tod: .1 })],
    ['ablauf', .15, P([-9, 12.4, 14.5], [0, 0, .6], { sx: .15, b: .06, tod: .13 })],
    ['ablauf', .29, P([-12, 9.5, 16.5], [0, 1.2, 0], { sx: .15, b: .28, tod: .24 })],
    ['ablauf', .42, P([-14.5, 8.6, 15.5], [0, 1.6, 0], { sx: .15, b: .375, dims: 1, tod: .32 })],
    ['ablauf', .56, P([-17, 7.6, 15], [0, 3, 0], { sx: .15, b: .6, tod: .44 })],
    ['ablauf', .7, P([-16, 8.4, 18], [0, 5.2, 0], { fov: 36, sx: .15, b: .76, net: 1, tod: .54 })],
    ['ablauf', .85, P([-12, 4.6, 19.5], [0, 3.8, 0], { sx: .16, b: .97, tod: .69 })],
    ['ablauf', 1, P([-9, 2.5, 19], [.2, 3.8, 0], { sx: .17, tod: .775 })],
    ['referenzen', .3, P([-7, 5, 22], [.2, 3.8, 0], { tod: .8 })]],
  region: [
    ['referenzen', .7, P([6, 46, 40], [3, 0, 6], { tod: .5, sx: .15 })],
    ['region', .28, P([-6, 28, 41], [3, 0, 9], { fov: 32, tod: .58, sx: .15 })],
    ['region', .8, P([9, 24, 37], [4, 0, 7], { tod: .68, sx: .15 })],
    ['profil', .3, P([12, 22, 36], [4, 0, 7], { tod: .7, sx: .15 })]],
  abend: [
    ['profil', .7, P([6.5, 2.1, 23], [.6, 3.7, 0], { tod: .9, sx: .17 })],
    ['eintritt', .16, P([5, 1.9, 19.5], [.9, 3.3, 2], { tod: .93, sx: .17, my: .02 })],
    ['eintritt', .4, P([2.4, 1.75, 11.6], [1.5, 2.1, 4.4], { tod: .95, sx: .05, my: .02 })],
    ['eintritt', .54, P([1.35, 1.72, 8], [1.4, 1.75, 3], { tod: .96, fov: 36, my: .02 })],
    ['eintritt', .64, P([1.2, 1.7, 6.3], [1.25, 1.65, 1.5], { tod: .97, door: 1, fov: 42, my: .02 })],
    ['eintritt', .75, P([1.2, 1.7, 4.0], [.7, 1.55, .2], { tod: .97, door: 1, inside: 1, fov: 50, my: .02 })],
    ['eintritt', .86, P([1.05, 1.7, 2.75], [-2.2, 1.35, .3], { tod: .97, door: 1, inside: 1, fov: 52, my: .06 })],
    ['kontakt', .22, P([.0, 1.68, 3.1], [-3.9, 1.2, -.62], { tod: .97, door: 1, inside: 1, fov: 52, sx: -.17, my: .17 })],
    ['kontakt', 1, P([-.25, 1.6, 2.9], [-3.9, 1.2, -.7], { tod: .97, door: 1, inside: 1, fov: 50, sx: -.17, my: .17 })]],
};
const R = -.17, SERV = {
  verkauf: P([12.5, 5.4, 19], [0, 3.4, 0], { sx: R, tod: .36 }), bewertung: P([13, 15, 21], [0, 6.2, 0], { sx: R, tod: .34, lift: 1, dims: 1, fov: 41 }), grundstueck: P([-10, 9.5, 24], [-21.5, 0, 1.5], { sx: R, tod: .3, fov: 32 }),
  gewerbe: P([14.5, 4.2, 20], [24.5, 2.7, -2], { sx: R, tod: .3, fov: 36 }), miete: P([3.6, 1.9, 10.4], [1.5, 1.75, 4.4], { sx: R, tod: .42, door: .55, fov: 32 }), netzwerk: P([11, 12, 25], [0, 6, 0], { sx: R, tod: .4, net: 1, fov: 39 }) };
const LAND = { start: .5, haltung: .72, leistungen: .4, ablauf: .06, referenzen: .5, region: .5, profil: .5, eintritt: .16, kontakt: 0 };

let vh = innerHeight, narrow = innerWidth <= 900, tracks = {}, cutA = 0, cutB = 0;
const at = (k, f) => { const s = secs[k]; return Math.max(0, s.hasAttribute('data-pin') ? s.offsetTop + f * (s.offsetHeight - vh) : s.offsetTop + f * s.offsetHeight - vh / 2); };
const measure = () => {
  vh = innerHeight; narrow = innerWidth <= 900;
  for (const [name, list] of Object.entries(ACTS)) {
    const xs = [], ps = []; for (const [k, f, p] of list) { const x = at(k, f); if (xs.length && x <= xs.at(-1)) xs.push(xs.at(-1) + 1); else xs.push(x); ps.push(p); }
    const n = xs.length, slopes = {};                          // monotone Kurve je Kanal: weich, ohne Überschwingen
    for (const c of CH) { const v = ps.map(p => p[c]), h = [], dl = [], m = []; for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); dl.push((v[i + 1] - v[i]) / h[i]); } for (let i = 0; i < n; i++) m.push(!i || i === n - 1 ? 0 : dl[i - 1] * dl[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / dl[i - 1] + (h[i] + 2 * h[i - 1]) / dl[i])); slopes[c] = m; }
    tracks[name] = { xs, ps, slopes };
  }
  const mid = k => secs[k].offsetTop + Math.max(0, secs[k].offsetHeight - vh) / 2; cutA = mid('referenzen'); cutB = mid('profil');
};
const actAt = y => y < cutA ? 'haus' : y < cutB ? 'region' : 'abend';
const sample = (y, o) => {
  const { xs, ps, slopes } = tracks[actAt(y)], n = xs.length;
  if (y <= xs[0]) return Object.assign(o, ps[0]); if (y >= xs[n - 1]) return Object.assign(o, ps[n - 1]);
  let i = 0; while (y > xs[i + 1]) i++;
  if (reduce) return Object.assign(o, ps[y - xs[i] < xs[i + 1] - y ? i : i + 1]);   // ruhige Fassung: feste Bilder statt Fahrt
  const h = xs[i + 1] - xs[i], t = (y - xs[i]) / h, t2 = t * t, t3 = t2 * t;
  for (const c of CH) o[c] = (2 * t3 - 3 * t2 + 1) * ps[i][c] + (t3 - 2 * t2 + t) * h * slopes[c][i] + (3 * t2 - 2 * t3) * ps[i + 1][c] + (t3 - t2) * h * slopes[c][i + 1];
  return o;
};
measure();

// Sprungmarken: kurze Wege gleiten, weite Wege blenden über
let snap = () => {};
const jump = (y, far) => { if (reduce || !far) { scrollTo({ top: y, behavior: reduce ? 'instant' : 'smooth' }); return; } const c = $('canvas', stageEl); if (c) c.style.cssText = 'opacity:0;transition-duration:.2s'; setTimeout(() => { scrollTo({ top: y, behavior: 'instant' }); snap(); setTimeout(() => { if (c) c.style.cssText = ''; }, 90); }, 210); };
// Ziel je Kapitel: ganze Karte mittig unter dem Kopf, zu hohe Karten oben bündig; fixierte Kapitel über LAND
const landing = k => { const p = ['haltung', 'kontakt', 'referenzen', 'profil'].includes(k) && (secs[k].classList.contains('solid') ? secs[k] : $('.panel, .sheet', secs[k])); if (!p) return at(k, LAND[k]); const h = p.offsetHeight, hd = top.offsetHeight, y = p.getBoundingClientRect().top + scrollY; return Math.max(0, p === secs[k] ? y + Math.max(0, h - vh) / 2 : k === 'haltung' && !narrow ? y + h - vh * .93 : y - hd - Math.max(12, (vh - hd - h) / 2)); };
const goTo = (k, hash) => { measure(); const y = landing(k); jump(y, Math.abs(y - scrollY) > vh * 1.6); if (hash) history.pushState(null, '', '#' + k); const h = $('h2, h1', secs[k]); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } };
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; const k = a.hash.slice(1); if (secs[k]) { e.preventDefault(); goTo(k, true); } });
const STEPS = [.06, .4, .7, 1]; $$('.bau button').forEach((b, i) => b.addEventListener('click', () => { const y = at('ablauf', STEPS[i]); jump(y, Math.abs(y - scrollY) > vh * 2.4); }));
if (location.hash && secs[location.hash.slice(1)]) addEventListener('load', () => { measure(); scrollTo({ top: landing(location.hash.slice(1)), behavior: 'instant' }); snap(); });

// Ablauf-Anzeige (läuft auch ohne 3D)
const arts = $$('.steps article'), bBtn = $$('.bau button'), bauP = $('#bau-p'), bauN = $('#bau-n'), bauL = $('.bau-l i'); let stepI = -1;
let PH = [['Grundriss', 0, 1.1]];
const showBuild = (y, b) => { const f = (y - at('ablauf', 0)) / (at('ablauf', 1) - at('ablauf', 0)); if (f < -.3 || f > 1.3) return; const i = f < .22 ? 0 : f < .5 ? 1 : f < .79 ? 2 : 3; if (i !== stepI) { stepI = i; arts.forEach((a, j) => a.classList.toggle('on', i === j)); bBtn.forEach((a, j) => i === j ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')); } bauP.textContent = Math.round(clamp(b) * 100) + ' %'; bauN.textContent = (PH.find(p => b < p[2]) || PH.at(-1))[0]; bauL.style.setProperty('--b', clamp(f).toFixed(4)); };

// ---------- 3D ----------
const boot = async () => {
  const [THREE, { createStage }, { createHouse, PHASES }, { createGarden }, { createInterior }, { createRegion, TOWNS }, { U, Batch }] = await Promise.all([import('three'), import('./stage.js'), import('./house.js'), import('./garden.js'), import('./interior.js'), import('./region.js'), import('./util.js')]);
  PH = PHASES;
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) throw new Error('kein WebGL 2');
  const inf = gl.getExtension('WEBGL_debug_renderer_info'), gpu = inf ? gl.getParameter(inf.UNMASKED_RENDERER_WEBGL) : ''; gl.getExtension('WEBGL_lose_context')?.loseContext();
  const soft = /swiftshader|llvmpipe|software/i.test(gpu), small = matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
  const q = small || soft ? { high: false, shadow: soft ? 1024 : 2048, dpr: small ? 1.6 : 1, scale: 1, leaf: .55, grass: 8000 } : { high: true, shadow: 4096, dpr: 1.5, scale: 1, leaf: 1, grass: 26000 };
  if (q.high && /intel|uhd|iris/i.test(gpu)) Object.assign(q, { shadow: 2048, scale: .82, leaf: .7, grass: 14000 });   // eingebaute Grafik
  const pause = () => new Promise(r => setTimeout(r));
  const S = createStage(stageEl, q), { scene, camera, renderer } = S, mats = {};
  await pause(); const house = createHouse(mats, q); await pause(); const room = createInterior(mats, S.roomEnv, house, q); await pause(); const garden = createGarden(mats, { map: mats.brick.map, normalMap: mats.brick.normalMap }, q); await pause(); const region = createRegion(q);
  const world = new THREE.Group(); world.add(house.group, garden.group); scene.add(world, region.group);

  // Netzwerk-Bögen + Maßlinien
  const V = (...a) => new THREE.Vector3(...a), NODES = [['Notare', V(-8.4, 5.4, 5)], ['Finanzdienstleister', V(-7.6, 9.8, -3)], ['Architekten', V(.4, 12, -2)], ['Handwerker', V(8, 9.6, -2)], ['Bauunternehmen', V(8.8, 4.8, 5.5)]];
  const nm = new THREE.MeshBasicMaterial({ color: 0xf4ffe6, transparent: true }), arcs = new THREE.Group(), pulses = []; world.add(arcs);
  const curves = NODES.map(([, p]) => { const a = V(0, 8.95, 0), m = a.clone().lerp(p, .5); m.y += 2.6; const c = new THREE.QuadraticBezierCurve3(a, m, p), t = new THREE.Mesh(new THREE.TubeGeometry(c, 48, .03, 6), nm); arcs.add(t); const s = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8be35c })); arcs.add(s); pulses.push(s); return { c, t, n: t.geometry.index.count }; });
  const dm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }), dims = new THREE.Group(); { const B = new Batch(); B.box(dm, 11, .03, .05, 0, .06, 6.35); for (const x of [-5.5, 5.5]) B.box(dm, .05, .03, .7, x, .06, 6.35); for (const s of [-1, 1]) { B.box(dm, .05, .03, 9, s * 7.2, .06, 0); for (const z of [-4.5, 4.5]) B.box(dm, .7, .03, .05, s * 7.2, .06, z); } B.build(dims, { cast: false, receive: false }); world.add(dims); }

  // Beschriftungen
  const tagBox = $('#tags'), tags = [], v = V();
  const tag = (html, pos, w, o = {}) => { const el = document.createElement('div'); el.className = 'tag' + (o.flat ? ' flat' : ''); if (!o.keep) el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-audit-ignore', ''); el.innerHTML = html; tagBox.append(el); tags.push({ el, pos: typeof pos === 'function' ? pos : () => pos, w, o, last: -1 }); return el; };
  tag('<span>11,00 m</span>', V(0, .1, 6.35), s => s.dims, { flat: 1 }); tag('<span>9,00 m</span>', () => v.set(camera.position.x > 0 ? 7.2 : -7.2, .1, 0), s => s.dims, { flat: 1 });
  const plan = s => s.act === 'haus' ? step(.03, .045, s.b) * (1 - step(.075, .1, s.b)) : 0; for (const [n, p] of [['Wohnen', V(-2.6, .1, .2)], ['Küche', V(4.1, .1, 0)], ['Flur', V(1.65, .1, 1.7)]]) { tag(`<span>${n}</span>`, p, plan, { flat: 1 }); tag(`<span>${n}</span>`, V(p.x, 1.5, p.z), s => ramp(.7, 1, s.lift)); }
  for (const [n, p] of [['Schlafen', V(-3.7, 7.8, 0)], ['Arbeiten', V(1.1, 7.8, 2)]]) tag(`<span>${n}</span>`, p, s => ramp(.7, 1, s.lift));
  const sv = k => s => service === k ? s.sw : 0; tag('<span>Baugrundstück</span>', V(-22, .3, 1.3), sv('grundstueck')); tag('<span>Halle mit Büro</span>', V(23, 6.2, 1), sv('gewerbe'));
  NODES.forEach(([n, p]) => tag(`<span>${n}</span>`, p, s => ramp(.55, 1, s.net)));
  const townTag = {}; TOWNS.forEach(t => { townTag[t.k] = tag(`<span>${t.name}<b>${t.n}</b></span>`, region.anchor(t.k), s => s.act === 'region' ? s.reveal : 0); });
  const lampB = tag('<button type="button" aria-pressed="true"><svg class="i" aria-hidden="true"><use href="#lamp"/></svg>Licht aus</button>', V(-4.7, 2.05, 1.72), s => s.act === 'abend' ? s.inK : 0, { keep: 1 }), lb = $('button', lampB); lb.addEventListener('click', () => { lampOn = !lampOn; lb.setAttribute('aria-pressed', lampOn); lb.lastChild.textContent = lampOn ? 'Licht aus' : 'Licht an'; tags.at(-1).hw = 0; wake(); });

  // Drehen per Ziehen, Klick in die Szene, Tageszeit
  const drag = { az: 0, y: 0, on: false, moved: 0, x0: 0, y0: 0 }, ray = new THREE.Raycaster(), hits = [['gewerbe', new THREE.Box3(V(17, 0, -11), V(33.5, 6, 1.5))], ['grundstueck', new THREE.Box3(V(-28.5, 0, -7.5), V(-15.5, 1, 10))], ['verkauf', new THREE.Box3(V(-5.7, 0, -4.7), V(5.7, 8.8, 4.7))]];
  const pick = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / stageEl.clientHeight * 2), camera); let b = null, bd = 1e9; for (const [k, box] of hits) { const p = ray.ray.intersectBox(box, v); if (p && p.distanceTo(camera.position) < bd) { bd = p.distanceTo(camera.position); b = k; } } return b; };
  stageEl.addEventListener('pointerdown', e => { if (e.button) return; drag.on = true; drag.moved = 0; drag.x0 = e.clientX; drag.y0 = e.clientY; stageEl.setPointerCapture(e.pointerId); stageEl.classList.add('grabbing'); wake(); });
  stageEl.addEventListener('pointermove', e => { if (drag.on) { const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x0 = e.clientX; drag.y0 = e.clientY; drag.az -= dx * .0052; drag.y = clamp(drag.y + dy * .03, -6, 16); wake(); } else if (now.sw > .5) stageEl.classList.toggle('hit', !!pick(e)); });
  const end = e => { if (!drag.on) return; drag.on = false; stageEl.classList.remove('grabbing'); if (e.type === 'pointerup' && drag.moved < 6 && now.sw > .5) { const k = pick(e); if (k) setService(k); } }; stageEl.addEventListener('pointerup', end); stageEl.addEventListener('pointercancel', end);
  const sun = $('#sun'), tod = $('#tod'), todO = $('#tod-o'); let userT = null, userY = 0, userW = 0;
  tod.addEventListener('input', () => { userT = tod.value / 100; userY = scrollY; wake(); });
  const clock = t => { const m = Math.round((7 + t * 15.5) * 4) * 15; return `${m / 60 | 0}:${String(m % 60).padStart(2, '0')} Uhr`; };

  // Zustand je Bild
  const o = {}, sc = { ...SERV.verkauf }, now = { act: 'haus', b: 1, sw: 0, lift: 0, net: 0, dims: 0, reveal: 0, inK: 0 };
  let sy = scrollY, last = performance.now(), lastIn = last, t0 = last, introDone = reduce || scrollY > vh * .5, introB = introDone ? 1 : 0, frames = 0, acc = 0, lastLow = 0, force = true, raf = 0, dark = null, lastTod = -1, shadowKey = '';
  wake = () => { lastIn = performance.now(); if (!raf) raf = requestAnimationFrame(frame); };
  snap = () => { sy = scrollY; force = true; drag.az = drag.y = 0; now.sw = inServ() ? 1 : 0; introB = 1; introDone = true; Object.assign(sc, SERV[service]); wake(); };
  const inServ = () => { const c = scrollY + vh / 2, s = secs.leistungen; return c > s.offsetTop + vh * .75 && c < s.offsetTop + s.offsetHeight - vh * .1; };
  const covered = y => { for (const k of ['referenzen', 'profil']) { const s = secs[k]; if (y >= s.offsetTop && y + vh <= s.offsetTop + s.offsetHeight) return true; } return false; };
  const apply = (dt, time) => {
    const kf = 1 - Math.exp(-dt * 7), ks = 1 - Math.exp(-dt * 3.4);
    sy = reduce || force ? scrollY : lerp(sy, scrollY, kf); if (Math.abs(sy - scrollY) < .3) sy = scrollY;
    sample(sy, o); const act = actAt(sy); now.act = act;
    const want = act === 'haus' && inServ() ? 1 : 0; now.sw = reduce || force ? want : clamp(now.sw + (want - now.sw) * ks); if (now.sw < .002) now.sw = 0;
    const tp = SERV[service]; for (const c of CH) sc[c] = reduce ? tp[c] : lerp(sc[c], tp[c], ks);
    if (now.sw) for (const c of CH) o[c] = lerp(o[c], sc[c], now.sw);
    if (!introDone) { introB += dt / (scrollY > vh * .25 ? 1.2 : 7.5); if (introB >= 1) { introB = 1; introDone = true; } o.b = Math.min(o.b, introB < .5 ? lerp(.02, .5, smooth(introB / .5) * .4 + introB * 1.2) : introB); }
    if (userT !== null && Math.abs(scrollY - userY) > vh * .7) userT = null; userW = lerp(userW, userT === null ? 0 : 1, reduce ? 1 : ks * 1.6); if (userT !== null) now.ut = userT; if (userW > .002 && act === 'haus') o.tod = lerp(o.tod, now.ut, userW);
    if (!drag.on) { const back = Math.exp(-dt * (Math.abs(scrollY - sy) > 2 ? 3.5 : .12)); drag.az *= back; drag.y *= back; }
    now.b = o.b; now.lift = o.lift; now.net = o.net; now.dims = o.dims;

    // Kamera
    const w = innerWidth, h = stageEl.clientHeight, asp = w / h, inn = o.inside, lim = act === 'haus' ? 1 : act === 'region' ? .5 : lerp(.35, .12, inn);
    let fov = o.fov, d = o.d; if (narrow && asp < 1) { fov = lerp(fov * 1.36, Math.min(66, fov * 1.25), inn); d *= lerp(act === 'region' ? 1.1 : 1.42, 1, inn); } else { const k = Math.max(1, Math.pow(1.72 / asp, .85)); d *= lerp(k, 1, inn); }
    if (act === 'abend') d = lerp(d, o.d, ramp(16, 9, o.d));
    const sw = reduce ? 0 : 1 - inn * .8, az = o.az + clamp(drag.az, -6.3, 6.3) * lim + Math.sin(time * .16) * .012 * sw, y = Math.max(act === 'region' ? 10 : .9, o.y + (d / o.d - 1) * (o.y - o.ty) + drag.y * lim * (act === 'region' ? .8 : .6) * (1 - inn) + Math.sin(time * .21) * .05 * sw);
    camera.position.set(o.tx + Math.sin(az) * d, y, o.tz + Math.cos(az) * d); camera.fov = fov; camera.aspect = asp;
    const sx = narrow ? 0 : o.sx * Math.min(1, 2300 / w), yy = narrow ? o.my : o.sy; if (sx || yy) camera.setViewOffset(w, h, -sx * w, yy * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); camera.lookAt(o.tx, o.ty, o.tz); camera.updateMatrixWorld();

    // Welt
    const isR = act === 'region'; world.visible = !isR; region.group.visible = isR;
    const day = S.setTime(o.tod, performance.now(), force); now.reveal = isR ? (reduce ? 1 : ramp(at('region', .1), at('region', .34), sy)) : 0; now.inK = act === 'abend' ? ramp(at('kontakt', -.02), at('kontakt', .15), sy) : 0;
    if (isR) { region.update(now.reveal, town, dt); for (const k in townTag) townTag[k].classList.toggle('hot', town === k); }
    else { house.update({ b: o.b, lift: smooth(clamp(o.lift)), door: smooth(clamp(o.door)), lamp: day.glow }); garden.update({ garden: step(.93, 1, o.b), glow: day.glow, hot: now.sw > .4 && service === 'grundstueck' ? 'plot' : null }); room.update({ glow: day.glow * ramp(.8, .95, o.b), b: o.b, inside: inn, lamp: lampOn ? 1 : 0 }); }
    // Schatten nur neu rechnen, wenn sich Sonne oder Bau ändern
    const sk = [act, o.tod.toFixed(3), o.b.toFixed(4), o.lift.toFixed(3), o.door.toFixed(2)].join(); if (sk !== shadowKey || force) { shadowKey = sk; renderer.shadowMap.needsUpdate = true; }
    const net = clamp(o.net); arcs.visible = net > .02; if (arcs.visible) { nm.opacity = net; curves.forEach((c, i) => { c.t.geometry.setDrawRange(0, Math.round(c.n * smooth(ramp(i * .08, .6 + i * .08, net)) / 6) * 6); const u = reduce ? 1 : (time * .22 + i * .21) % 1; c.c.getPoint(u, pulses[i].position); pulses[i].visible = net > .9; }); }
    dims.visible = o.dims > .02; dm.opacity = clamp(o.dims);
    const nd = day.night > .5 && !isR; if (dark !== nd) { dark = nd; root.classList.toggle('night', dark); }
    renderer.toneMappingExposure = lerp(isR ? .8 : lerp(.82, 1.12, day.night), .95, inn);

    // Beschriftungen auf den Bildschirm
    for (const t of tags) { const a = clamp(t.w(now)); if (a > .02) { v.copy(t.pos()).project(camera); const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h, vis = v.z < 1 && X > 0 && X < w; t.el.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0)`; t.el.style.opacity = vis ? a.toFixed(2) : 0; const hw = (t.hw ||= t.el.firstChild.offsetWidth / 2 + 8), dx = Math.round(clamp(X, hw, w - hw) - X); if (dx !== t.dx) { t.dx = dx; t.el.style.setProperty('--dx', dx + 'px'); } if (t.last <= .02) t.el.style.visibility = 'visible'; } else if (t.last > .02 || t.last < 0) { t.el.style.visibility = 'hidden'; t.el.style.opacity = 0; } t.last = a; }
    // Oberfläche
    root.style.setProperty('--veil', act === 'haus' ? (1 - ramp(vh * .15, vh * .7, sy)).toFixed(2) : act === 'abend' ? (1 - ramp(at('eintritt', .5), at('eintritt', .62), sy)).toFixed(2) : 0);
    if (act === 'abend') root.style.setProperty('--enter', (1 - ramp(at('eintritt', .46), at('eintritt', .56), sy)).toFixed(2));
    showBuild(sy, o.b);
    const sunOn = act === 'haus' && introDone && (sy < vh * .3 || now.sw > .6); sun.classList.toggle('on', sunOn); if (sunOn) { sun.dataset.side = sy < vh * .3 ? 'right' : 'left'; const tv = Math.round(o.tod * 100); if (tv !== lastTod) { lastTod = tv; todO.textContent = clock(o.tod); if (document.activeElement !== tod || userT === null) tod.value = tv; } }
    stageEl.classList.toggle('grab', inn < .5);
    force = false;
  };
  const frame = t => {
    raf = 0; const run = !document.hidden && !reduce, idle = t - lastIn > 1500 && introDone && Math.abs(sy - scrollY) < .5;
    if (idle && t - last < 30 && run) { raf = requestAnimationFrame(frame); return; }   // Ruhe: nur Wind, halbe Bildrate
    const raw = t - last, dt = Math.min(.05, raw / 1000); last = t; if (!reduce) U.time.value += dt;
    if (covered(scrollY) && !force) { sy = scrollY; if (run) raf = requestAnimationFrame(frame); return; }
    apply(dt, U.time.value); S.render();
    if (!stageEl.classList.contains('ready')) { stageEl.classList.add('ready'); t0 = t; }
    if (run && !idle && raw < 200 && t - t0 > 1500) { acc += raw; if (++frames === 45) { if (acc / 45 > 29 && t - lastLow > 1200) { S.lower(); lastLow = t; } frames = 0; acc = 0; } }
    if (run) raf = requestAnimationFrame(frame);
  };
  const resize = () => { measure(); S.resize(); wake(); };
  addEventListener('resize', resize); addEventListener('scroll', wake, { passive: true }); addEventListener('load', measure); document.fonts?.ready.then(measure); new ResizeObserver(measure).observe($('main')); document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  S.resize();
  // Programme vorab übersetzen, damit der erste Bildlauf nicht stockt
  apply(0, 0); world.visible = region.group.visible = true; house.update({ b: .5, lift: 0, door: 0, lamp: 0 }); renderer.compile(scene, camera); await pause(); force = true; last = lastIn = performance.now(); raf = requestAnimationFrame(frame);
  Object.assign(window, { __v1: { set: y => { scrollTo({ top: y, behavior: 'instant' }); snap(); }, at, landing, setService, q, info: () => ({ gpu, q, tri: renderer.info.render.triangles }), S, now, o } });
};
boot().catch(err => { console.warn('3D aus:', err); stageEl.classList.add('fallback'); root.style.setProperty('--veil', 1); const upd = () => { if (secs.ablauf) showBuild(scrollY, clamp((scrollY - at('ablauf', 0)) / (at('ablauf', 1) - at('ablauf', 0)))); }; addEventListener('scroll', upd, { passive: true }); upd(); });
