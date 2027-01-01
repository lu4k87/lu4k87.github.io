// Ablauf: Stationen laden, Kamera steuern, Stationen im durchgehenden Flug wechseln, Bild zusammenführen (post.js).
// Stationen bilden einen Baum (content.js parent): Hineinfliegen = Kind, Hinaus = Eltern; weiter entfernte Ziele fliegt
// die Reise über die gemeinsamen Eltern an – als eine Fahrt über alle Etappen (eine Zeitachse, Tempo stetig, kein Halt).
// Beide Kameras zoomen mit derselben Rate, logarithmisch im Abstand – so trägt derselbe Flug über 20 Größenordnungen.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STATIONS, ROUTE, pathTo, routeStep, entry } from './content.js';
import { createPost, LOOK } from './post.js';
import { createHud } from './hud.js';
import { settings, onSettings, globalGrade, barsPeek } from './settings.js';
import { createDeepSky } from './deepsky.js';
import { attachSound, soundTo } from './sound.js';
import { startQuality, createAuto, loadTexture, sceneTextures, releaseTextures } from './perf.js';
import { ZOOM, FLYBY } from './flightplan.js';
import { PATH, planPath, schedule, unwarp, qLook, qRot, smoother } from './flightpath.js';
import { createBoot } from './boot.js';
import { safeCompile } from './gpu.js';
import { createOpener } from './opener.js';
import { mountCursor } from './cursor.js';

// 2D-Canvas im Arbeitsspeicher statt auf der GPU: liegt der Tab länger im Hintergrund, verwirft Chrome GPU-Ressourcen
// (WebGL-Kontext verloren → wiederhergestellt) und leert dabei GPU-gestützte Canvas. three.js lädt die Muster dann leer
// neu hoch – Hüllen und Zellen der Stationen (transparent: true) verschwinden. Gilt für alle Canvas, die Texturen werden.
const getContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (type, opts) {
  return getContext.call(this, type, type === '2d' ? { willReadFrequently: true, ...opts } : opts);
};

const LOADERS = {
  earth: () => import('./levels/earth.js'),
  solar: () => import('./levels/solar.js'),
  asteroid: () => import('./levels/asteroid.js'),
  galaxy: () => import('./levels/galaxy.js'),
  orion: () => import('./levels/orion.js'),
  pillars: () => import('./levels/pillars.js'),
  ngc3603: () => import('./levels/ngc3603.js'),
  spider: () => import('./levels/spider.js'),
  tornado: () => import('./levels/tornado.js'),
  butterfly: () => import('./levels/butterfly.js'),
  crab: () => import('./levels/crab.js'),
  pulsar: () => import('./levels/pulsar.js'),
  sgra: () => import('./levels/sgra.js'),
  local: () => import('./levels/local.js'),
  andromeda: () => import('./levels/andromeda.js'),
  darkmatter: () => import('./levels/darkmatter.js'),
  web: () => import('./levels/web.js'),
  cmb: () => import('./levels/cmb.js'),
  // bigbang (Station 07 Urknall): vorerst aus der App genommen, Szene bleibt in levels/bigbang.js (TODOS K1)
  // Einfügemarken je Etappe (docs/plan_ebenen.md §2): jeder Chat fügt nur direkt unter seiner Marke ein
  // [E1] Sonne
  sun: () => import('./levels/sun.js'),
  // [E2] Erde nah
  iss: () => import('./levels/iss.js'),
  tiangong: () => import('./levels/tiangong.js'),
  hubble: () => import('./levels/hubble.js'),
  jwst: () => import('./levels/jwst.js'),
  euclid: () => import('./levels/euclid.js'),
  roman: () => import('./levels/roman.js'),
  // [E2] Mond
  moon: () => import('./levels/moon.js'),
  // [E3] Jupiter-System
  jupiter: () => import('./levels/jupiter.js'),
  // [E3] Io, Europa
  io: () => import('./levels/io.js'),
  europa: () => import('./levels/europa.js'),
  // [E3] Ganymed, Kallisto
  ganymede: () => import('./levels/ganymede.js'),
  callisto: () => import('./levels/callisto.js'),
  // [E4] Saturn + Mars
  saturn: () => import('./levels/saturn.js'),
  enceladus: () => import('./levels/enceladus.js'),
  // [E4] Titan
  titan: () => import('./levels/titan.js'),
  // [E4] Mars
  mars: () => import('./levels/mars.js'),
  phobos: () => import('./levels/phobos.js'),
  deimos: () => import('./levels/deimos.js'),
  // [E5] Neptun, Uranus, Pluto
  neptune: () => import('./levels/neptune.js'),
  // [E5] Triton
  triton: () => import('./levels/triton.js'),
  // [E5] Uranus
  uranus: () => import('./levels/uranus.js'),
  miranda: () => import('./levels/miranda.js'),
  // [E5] Pluto
  pluto: () => import('./levels/pluto.js'),
  // [E6] Merkur, Venus
  mercury: () => import('./levels/mercury.js'),
  venus: () => import('./levels/venus.js'),
};

// Mausrad: notch = ln-Schritt je Raste (Δ 100, ≈ 5,8 %; User 28.10.2026: doppelt so schnell, Ausrollen unverändert),
// maxDelta = größtes Δ je Ereignis (schnelles Drehen, Touchpad-Schwung), max = größter gesammelter Rest (ln, e^2 ≈ 7,4-fach),
// glide/ease = Ausrollen und Anlauf je s (kritisch gedämpft: ease = 4 · glide, ≈ 0,8 s ohne Nachschwingen),
// vmax = Höchsttempo (ln/s, e^2,8 ≈ 16-fach je s), edge = Abbremsen vor dem
// Zoom-Anschlag (Anteil des restlichen log. Wegs je s)
const WHEEL = { notch: 0.056, maxDelta: 150, max: 2, glide: 2.5, ease: 10, vmax: 2.8, edge: 6 };
// Rand-Angebot: so viele s nach dem letzten Scrollen am Anschlag bleibt der Hinweis „Hinaus-/Hineinfliegen“ klickbar stehen
const OFFER_HOLD = 4;
// Ankunft mit etwas mehr Abstand als die Heimpose: erst Überblick, dann zoomt der Besucher selbst
const ARRIVE = 1.25;
// Mehr-Etappen-Flug als eine Fahrt: Dauer = Flugdauer × (base + per × Summe der Etappen-Gewichte), höchstens cap;
// Gewicht einer Etappe = w0 + perDecade × Zehnerpotenzen zwischen den Bildbreiten der beiden Stationen, in [lo, hi]
const CHAIN = { base: 0.35, per: 0.55, cap: 2.8, w0: 0.6, perDecade: 0.09, lo: 0.7, hi: 1.5 };
// Leerlauf-Fahrt: nach „Start nach“ (Einstellung cineDelay) ohne Eingabe weich einblenden; Bogen (× cineK), Kran und Atmen des
// Abstands; nach einem Flug schon `land` s nach der Landung (die Kamera kommt nie ganz zur Ruhe)
const CINE = { ramp: 5, orbit: 0.012, crane: 0.05, breathe: 0.025, land: 1.2 };
// Kino im Flug, eine Welle über die ganze Fahrt (sin² der Fahrzeit): fov = Blickwinkel weitet sich im schnellsten Teil (Warp),
// vig = Vignette zieht an; bank = Rollen in die Kurve (rad je rad/s Gieren, höchstens max, Glättung tau s)
// (User 28.10.2026: Kurven weicher – Rollen schwächer und träger)
const FLYFX = { fov: 0.12, vig: 0.14, bank: 0.035, max: 0.04, tau: 0.5 };
// Auftakt ohne eigene Pose der Station: aus der Nähe (near × Abstand), um yaw seitlich versetzt, in die Heimpose
const INTRO = { dur: 9, yaw: 0.9, near: 0.5 };
// Bühne kleiner als dieser Anteil der Fensterhöhe (Handy, Tablet hochkant) → Blickwinkel weiten, damit die Bühne
// denselben Ausschnitt zeigt wie am Desktop (dort ≥ 0,8)
const STAGE_REF = 0.8, FOV_MAX = 90;

const params = new URLSearchParams(location.search);
const reducedSys = matchMedia('(prefers-reduced-motion: reduce)').matches;
const still = () => reducedSys || settings.S.motion === 'off';
const calm = () => still() || settings.S.motion === 'calm';
const freezeP = parseFloat(params.get('freeze'));   // ?freeze=abc → kein Halt (sonst NaN im Flug)
const freeze = Number.isFinite(freezeP) ? Math.min(0.999, Math.max(0, freezeP)) : null;
const tour = params.has('tour') ? { dwell: Math.max(4, +params.get('dwell') || 16), since: 0 } : null;
const fps = params.has('fps') ? { n: 0, sum: 0 } : null;
// ?pose=x,y,z,tx,ty,tz: Heimpose der ersten Station überschreiben – Detailbilder der Modelle (tests/shots.py)
const poseP = (params.get('pose') || '').split(',').map(Number);
let poseUsed = false;
// ?camlog: jede gezeigte Kamera je Bild aufzeichnen (tests/camera.py sucht darin Rucke)
// ?sim: Flüge ohne Zeichnen mit fester Bildzeit durchrechnen (tests/flightsim.py) – unabhängig von der Last des Rechners
const sim = params.has('sim');
const camlog = params.has('camlog') || sim ? (window.__camlog = []) : null;
// ?capture: Zustand für tools/card_shots.py (Bild je Info-Karte aus der Szene)
const capture = params.has('capture');

const canvas = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
} catch (err) {
  document.body.classList.add('is-fatal', 'fatal-webgl');
  throw err;
}
safeCompile(renderer);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 1);
renderer.autoClear = true;

const post = createPost(renderer);
const cubeLoader = new THREE.CubeTextureLoader();
const texCache = new Map();
// name mit „/“ am Ende = Ordner einer Würfelkarte (Seiten px, nx, py, ny, pz, nz); Bilder entpackt perf.js abseits des
// Haupt-Threads, freigegeben werden sie in dropFar
function tex(name, srgb = true) {
  if (texCache.has(name)) return texCache.get(name);
  const done = () => { for (const lv of state.levels.values()) lv.dirty = true; };
  const t = name.endsWith('/') ? cubeLoader.setPath(`tex/${name}`).load(['px.jpg', 'nx.jpg', 'py.jpg', 'ny.jpg', 'pz.jpg', 'nz.jpg'], done)
    : loadTexture(`tex/${name}`, srgb, done);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texCache.set(name, t);
  return t;
}

const state = {
  levels: new Map(), loading: new Map(), active: null, id: null, tr: null, chain: null, controls: null,
  time: 0, intro: null, follow: null, poses: new Map(), cine: { idle: 0, w: 0, base: null }, offer: null, caption: 0,
  dragging: false, booted: false,
};
if (capture) window.__kosmos = { state, THREE };
const dateP = new Date(params.get('date') || Date.now());
const now = Number.isNaN(dateP.getTime()) ? new Date() : dateP;   // ?date=foo → heute statt NaN-Bahnen

// ---------- Qualität: Pixelverhältnis, Detailgrad; Auto schätzt die Startstufe und misst laufend die Bildzeit (perf.js) ----------
const QUALITY = [
  null,
  { pr: 1, scale: 0.7, msaa: 0, detail: 0.55 },
  { pr: 1.25, scale: 0.85, msaa: 4, detail: 0.8 },
  { pr: 2, scale: 1, msaa: 4, detail: 1 },
];
// dyn = Auflösungsfaktor der Auto-Qualität unter „Leicht“ (nur bei Auto, sonst gilt die Wahl im Zahnrad)
const autoQ = createAuto(startQuality(renderer), () => applyQuality());
const isAuto = () => !params.has('q') && settings.S.quality === 'auto';
function pickQuality() {
  const q = +params.get('q') || (settings.S.quality === 'auto' ? autoQ.q : +settings.S.quality);
  return Math.min(3, Math.max(1, q || 2));
}
function applyQuality() {
  resize();
  for (const lv of state.levels.values()) if (lv.setDetail) lv.setDetail(QUALITY[pickQuality()].detail);
}
// schwacher Rechner („Leicht“): beim Start nur die Startstation bauen, im Leerlauf nur Eltern und nächste Station der
// Route vorladen – Abstecher baut erst der Klick (sonst baut das Vorladen minutenlang und das Bild stockt)
const lean = () => pickQuality() === 1;

function pixelRatio() {
  return Math.min(window.devicePixelRatio || 1, QUALITY[pickQuality()].pr) * (isAuto() ? autoQ.dyn : 1);
}

// ---------- Größen ----------
function stageCenter() {
  const r = hud.stageRect();
  return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
}
function fit(lv) {
  const W = window.innerWidth, H = window.innerHeight;
  const c = stageCenter(), r = hud.stageRect();
  const k = Math.max(1, STAGE_REF / Math.max(0.1, Math.min(r.x1 - r.x0, r.y1 - r.y0) / H));
  const fov = lv.baseFov * settings.S.fovK;   // Einstellung „Blickwinkel“
  lv.camera.fov = Math.min(FOV_MAX, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * k)));
  lv.camera.aspect = W / H;
  lv.camera.setViewOffset(W, H, W / 2 - c.x, H / 2 - c.y, W, H);
  lv.camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio();
  const s = QUALITY[pickQuality()].scale * (lv.resScale || 1);
  lv.rt.setSize(Math.max(2, Math.round(W * pr * s)), Math.max(2, Math.round(H * pr * s)));
  if (lv.setPixelRatio) lv.setPixelRatio(pr * s, lv.rt.height);
  if (lv.deep) lv.deep.userData.setPixelRatio(pr * s);
  lv.dirty = true;
}
function resize() {
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  const pr = renderer.getPixelRatio();
  post.setSize(Math.round(window.innerWidth * pr), Math.round(window.innerHeight * pr));
  for (const lv of state.levels.values()) fit(lv);
  // im Flug: Warp rechnet relativ zum Blickwinkel vor der Fahrt – neuen Grundwert übernehmen, sonst springt er bei der Landung zurück
  if (state.chain) for (const c of state.chain.cams) c.fov = c.lv.camera.fov;
  sizeOpener();
}

// ---------- Stationen ----------
let waiting = 0;
function getLevel(id, quiet = false) {
  if (state.levels.has(id)) return Promise.resolve(state.levels.get(id));
  if (!quiet) builds.urgent.add(id);   // angefordert: überholt das Vorladen
  let job = state.loading.get(id);
  if (!job) job = buildLevel(id);
  if (!quiet) {
    waiting++;
    hud.setLoading(true);
    const done = () => hud.setLoading(--waiting > 0);
    job.then(done, done);
  }
  return job;
}

// Vorladen baut eine Station nach der anderen: nie mehrere Shader-Schübe im selben Bild
const builds = { busy: false, urgent: new Set() };
function buildLevel(id) {
  const job = (async () => {
    do await calmFrame(); while (builds.busy && !builds.urgent.has(id));
    const gated = !builds.urgent.has(id);
    if (gated) builds.busy = true;
    try { return await makeLevel(id); } finally { if (gated) builds.busy = false; builds.urgent.delete(id); }
  })();
  state.loading.set(id, job);
  job.catch((err) => { console.error(`[kosmos] Station ${id}:`, err); state.loading.delete(id); });
  return job;
}

// Welcher Schritt einer Station gerade läuft (Ladebild beim Aufruf): bootLoad setzt den Empfänger, sonst still
let onStep = null;
const step = (id, what) => { if (onStep) onStep(id, what); };

async function makeLevel(id) {
  const mod = await LOADERS[id]();
  await calmFrame();
  step(id, 'Szene bauen');
  const q = QUALITY[pickQuality()];
  const t0 = performance.now();
  const lv = mod.create({ renderer, tex, date: now, detail: q.detail, still: still() });
  if (fps) console.log(`[kosmos] Bau ${id}: ${Math.round(performance.now() - t0)} ms`);   // ?fps: Hänger beim Vorladen finden
  lv.id = id;
  lv.meta = STATIONS[id];
  lv.deep = createDeepSky(id);   // ferne Galaxien, Zirrus, Restlicht hinter den Sternen (deepsky.js)
  if (lv.deep) lv.scene.add(lv.deep);
  attachSound(lv);   // Schalter „Ton“ mit echten Aufnahmen, wo es welche gibt (sound.js)
  lv.baseFov = lv.camera.fov;
  if (!poseUsed && poseP.length === 6 && poseP.every(Number.isFinite)) { poseUsed = true; lv.home = { pos: new THREE.Vector3(...poseP.slice(0, 3)), target: new THREE.Vector3(...poseP.slice(3)) }; }
  lv.rt = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType, samples: lv.msaa === false ? 0 : q.msaa,
    generateMipmaps: !!lv.mips, minFilter: lv.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
  });
  lv.camera.position.copy(lv.home.pos);
  lv.camera.lookAt(lv.home.target);
  lv.target = lv.home.target.clone();
  fit(lv);
  if (lv.ready) step(id, 'Modell laden');
  if (lv.ready) await lv.ready;
  await warmUp(lv);
  fit(lv);   // Fenster kann sich beim Bau geändert haben – resize() erreicht nur fertige Stationen
  state.levels.set(id, lv);
  state.loading.delete(id);
  return lv;
}

// Erstes Flugbild ohne Hänger: Shader parallel binden, Texturen einzeln je Bild hochladen, einmal ins eigene Ziel rendern.
// Vorladen arbeitet nur zwischen Flügen (calmFrame): die für einen Flug nötigen Stationen sind vor dem Start fertig.
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
async function calmFrame() { do await nextFrame(); while (state.tr); }
async function warmUp(lv) {
  if (lv.update) lv.update(0, state.time, lv.camera, true);   // Station stellt ihren Flugzustand ein (Sichtbarkeit, Uniforms)
  const texs = sceneTextures(lv.scene);
  // Bilder fertig laden, bevor die Station fliegt – sonst lädt three.js sie im Flug hoch (Hänger); höchstens 30 s
  const loaded = Promise.all([...texs].map((t) => t.userData.loaded));
  const imgs = [...texs].map((t) => t.userData.loaded).filter(Boolean);
  let got = 0, up = 0;   // Bilder fertig · Texturen hochgeladen (danach meldet ein spätes Bild nichts mehr)
  const say = () => !up && step(lv.id, got < imgs.length ? `Bilder ${got}/${imgs.length} · Shader binden` : 'Shader binden');
  for (const p of imgs) p.then(() => { got++; say(); });
  say();
  await Promise.all([renderer.compileAsync(lv.scene, lv.camera), Promise.race([loaded, new Promise((r) => setTimeout(r, 30000))])]);
  const ups = [...texs].filter((t) => !t.isRenderTargetTexture && t.image).length;
  for (const t of texs) {
    if (t.isRenderTargetTexture || !t.image) continue;
    step(lv.id, `Hochladen ${++up}/${ups}`);
    await calmFrame();
    renderer.initTexture(t);
  }
  step(lv.id, 'Erstes Bild');
  await calmFrame();
  renderer.setRenderTarget(lv.rt);
  renderer.render(lv.scene, lv.camera);
  renderer.setRenderTarget(null);
}

// ---------- Ladebild beim Aufruf: erst der Programmcode aller Stationen (spätere Flüge warten nicht mehr aufs Netz), dann
// die Startstation samt Nachbarn bauen – genau das, was activate() behält, sonst gibt dropFar es gleich wieder frei.
// Die nächste Station der Route nicht: nach dem Film wäre das die ISS mit 16k-Erdkarten (~3,5 s, 44 MB) – sie lädt
// activate() nach Film bzw. Kranfahrt im Hintergrund (preload). Anteile: Code 15 %, Stationen 85 %; innerhalb einer Station zählen ihre Texturen (DefaultLoadingManager) bis 40 %,
// dazwischen kriecht der Anteil langsam gegen 95 % (Shader binden und Hochladen in warmUp melden keinen Anteil), damit
// die Linie nie steht. Der Text nennt den laufenden Schritt (step). Fehler einzelner Nachbarn halten den Start nicht auf.
const boot = createBoot();
async function bootLoad(first) {
  const ids = (lean() ? [first] : [...new Set([first, ...neighbours(first)])]).filter((id) => LOADERS[id]);
  const mods = Object.values(LOADERS);
  let code = 0, built = 0, part = 0;
  const show = (label) => boot.set(0.15 * code / mods.length + 0.85 * (built + part) / ids.length, label);
  show('Vorladen · Programmcode');
  await Promise.all(mods.map((load) => load().catch(() => null).then(() => { code++; show(); })));
  const mgr = THREE.DefaultLoadingManager;
  for (const id of ids) {
    const label = `Vorladen · ${STATIONS[id].title}`;
    part = 0;
    show(label);
    const t0 = performance.now();
    onStep = (sid, what) => { if (sid === id) show(`${STATIONS[id].title} · ${what}`); };
    const creep = setInterval(() => { part = Math.max(part, 0.95 * (1 - Math.exp((t0 - performance.now()) / 2000))); show(); }, 120);
    mgr.onProgress = (url, n, total) => { part = Math.max(part, 0.4 * n / Math.max(1, total)); show(); };
    await getLevel(id, true).catch(() => null);
    onStep = null;
    clearInterval(creep);
    built++;
    part = 0;
    show();
  }
  mgr.onProgress = undefined;
}

function anchorOf(outer, innerId) {
  const h = outer.hotspots.find((x) => x.to === innerId);
  return (h ? h.pos : outer.home.target).clone();
}

// Texturen der freigegebenen Stationen mitfreigeben (material.dispose() lässt sie liegen) und aus dem Cache nehmen:
// sonst bleiben Grafikspeicher und entpackte Bilder aller je besuchten Stationen belegt
function dropFar(keep) {
  if (sim) return;   // Simulator behält alle Stationen
  const free = new Set();
  for (const [id, lv] of state.levels) {
    if (keep.includes(id)) continue;
    sceneTextures(lv.scene, free);
    lv.dispose();
    lv.rt.dispose();
    state.levels.delete(id);
  }
  if (!free.size) return;
  const gone = releaseTextures(free, state.levels.values());
  for (const [k, t] of texCache) if (gone.has(t)) texCache.delete(k);
}

function neighbours(id) {
  const m = STATIONS[id];
  const kids = Object.keys(STATIONS).filter((k) => STATIONS[k].parent === id);
  return [id, m.parent, ...kids].filter(Boolean);
}

// Steuerung nach Einstellungen → Kamera: Dreh- und Zoomtempo (Pinch; Mausrad in _handleMouseWheel), Nachlauf beim Loslassen
const DAMP = { short: 0.12, normal: 0.05, long: 0.025 };
function camTune(c) {
  c.rotateSpeed = 0.5 * settings.S.rotK;
  c.zoomSpeed = 0.8 * settings.S.zoomK;
  c.dampingFactor = DAMP[settings.S.inertia];
}

function activate(lv) {
  if (state.active && state.active !== lv) { state.active.onActive?.(false); lv.onActive?.(true); }
  else if (!state.active) lv.onActive?.(true);
  state.follow = null;
  state.id = lv.id;
  state.active = lv;
  state.cine = { idle: 0, w: 0, base: null };
  state.offer = null;
  if (state.controls) state.controls.dispose();
  const c = new OrbitControls(lv.camera, canvas);
  c.enableDamping = true;
  camTune(c);
  // Rechte Maustaste (Touch: zwei Finger) verschiebt das Blickziel wie im Digital Twin von UX Robot; das Tempo wächst mit dem
  // Abstand zum Ziel, passt also zur Stationsgröße. Der Versatz gilt nur hier: unten setzt target auf das Ziel der Station.
  c.enablePan = true;
  c.screenSpacePanning = true;
  c.panSpeed = 0.6;
  // Mausrad weich: statt je Raste zu springen sammelt das Rad nur das Ziel (log. Abstand), stepZoom rollt es je Bild aus;
  // Δ kommt von OrbitControls schon in Pixeln (Zeilen/Seiten umgerechnet), Pinch auf Touch bleibt beim Original
  state.zoom = 0;
  state.zoomV = 0;
  if (c._handleMouseWheel) c._handleMouseWheel = (ev) => {
    const dy = THREE.MathUtils.clamp(ev.deltaY, -WHEEL.maxDelta, WHEEL.maxDelta);
    state.zoom = THREE.MathUtils.clamp(state.zoom + WHEEL.notch * settings.S.zoomK * dy / 100, -WHEEL.max, WHEEL.max);
  };
  // Ziehen gleichmäßig: OrbitControls rechnet bei jedem Zeiger-Ereignis zusätzlich einen Dämpfungsschritt – je nach Zahl der
  // Ereignisse im Bild dreht die Kamera ein- oder zweimal so weit und bremst beim Loslassen auf die Hälfte. Hier rechnet
  // nur die Bildschleife. Touch ruft update() erst nach dem _handle*-Aufruf im selben Ereignis → still bis Ereignis-Ende.
  let quiet = false;
  for (const k of Object.keys(OrbitControls.prototype).concat(Object.getOwnPropertyNames(OrbitControls.prototype))) {
    if (!/^_handle(Mouse|Touch)Move/.test(k) || typeof c[k] !== 'function') continue;
    const f = c[k];
    c[k] = function (...a) { quiet = true; try { return f.apply(this, a); } finally { queueMicrotask(() => { quiet = false; }); } };
  }
  const update = c.update.bind(c);
  c.update = (...a) => (quiet ? false : update(...a));
  Object.assign(c, lv.orbit || {});
  c.autoRotate = false;
  c.target.copy(lv.target);
  c.addEventListener('start', () => { userInput(); state.dragging = true; });
  c.addEventListener('end', () => { state.dragging = false; });
  c.update();
  state.controls = c;
  soundTo(lv);   // Ton an → überblenden auf den Ton dieser Station (vor setStation: Schalter zeigt ihn)
  hud.setStation(lv);
  // ?ctl=id:wert,id:wert setzt Schalter der Station (Screenshots, Tests), z. B. ctl=const:names,shadow:on
  if (params.get('ctl') && !lv.ctlApplied) {
    lv.ctlApplied = true;
    for (const kv of params.get('ctl').split(',')) {
      const [id, val] = kv.split(':');
      const c = (lv.controls || []).find((x) => x.id === id);
      if (c) { c.value = c.type === 'range' ? +val : val; c.set(c.value); }
    }
    hud.setStation(lv);
  }
  history.replaceState(null, '', `${location.search}#station=${lv.id}`);
  document.documentElement.dataset.station = lv.id;   // Panels (layers.js, settings.js) lesen die aktive Station hier
  lv.dirty = true;
  // Nachbarn behalten, Rest freigeben; nächste Station der Route im Leerlauf vorladen
  dropFar([...neighbours(lv.id), nextOnRoute(lv.id)]);
  // erst nach der Kranfahrt bzw. dem Film: ein Bau mitten darin ruckelt sichtbar
  const preload = () => {
    if (state.id !== lv.id || state.tr) return;
    if (state.intro || state.opener) { setTimeout(() => idle(preload), 1000); return; }
    for (const n of lean() ? [lv.meta.parent, nextOnRoute(lv.id)] : [...neighbours(lv.id), nextOnRoute(lv.id)]) if (n && n !== lv.id) getLevel(n, true);   // „Weiter“ ohne Ladeanzeige (Erde → Sonne ist kein Nachbar)
  };
  // ohne Grafikkarte hält das Übersetzen der Shader den Browser 4–10 s je Station an → dort erst beim Klick laden (mit Anzeige)
  if (autoQ.cls !== 'soft') setTimeout(() => idle(preload), 2500);
}

function idle(fn) {
  (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(fn, { timeout: 3000 });
}

const nextOnRoute = (id, step = 1) => routeStep(id, step, true);

// ---------- Flug ----------
// Die ganze Reise plant flightpath.js in einem Stück (eine glatte Bahn je Station, Blickrichtung bleibt); hier stehen nur die
// Übergabe der Stationen dorthin, die beiden Sonderfälle „gleicher Raum“ und „gleicher Körper“ und das Abspielen Bild für Bild.
const pose = (pos, target) => ({ pos: pos.clone(), target: target.clone() });
function poseAt(target, from, dist) {
  const dir = from.clone().sub(target).normalize();
  return { pos: target.clone().addScaledVector(dir, dist), target: target.clone() };
}
const _d0 = new THREE.Vector3(), _d1 = new THREE.Vector3(), _q = new THREE.Quaternion();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hotOf = (lv, id) => lv.hotspots.find((x) => x.to === id);

// Gleicher Raum (Hotspot same, z. B. Milchstraße in der Lokalen Gruppe → Station 3): beide Stationen zeigen denselben Ort im
// selben Achsenkreuz, der Anker der äußeren liegt im Ursprung der inneren, Maßstab über unit. Iris und Zoom um je ZOOM passen
// hier nicht: fliegt man aus der Nähe ab, zeigt die innere Kamera ihre Station winzig in der Mitte des schon großen äußeren
// Bildes. Stattdessen sehen beide Kameras dasselbe und die Bilder blenden flächig über
// veil = Anteil von Lichtschleier und Zoom-Unschärfe, fade = Überblendung über diesen Teil der Nähe p (die innere Station ist
// für die Nähe gebaut: von weit draußen liegt ihr Halo als blauer Dunst über der Galaxie, deshalb übernimmt sie erst nah dran),
// elev = höchster Blickwinkel über der Scheibe (User 11.11.2026: nie von oben herab)
const SAME = { veil: 0.3, fade: [0.4, 0.92], elev: THREE.MathUtils.degToRad(25) };
// Richtung d (vom Anker zur Kamera) höchstens SAME.elev über bzw. unter der Scheibe mit Normale n, Seite und Himmelsrichtung bleiben
function flatDir(d, n) {
  d = d.clone().normalize();
  if (!n) return d;
  const h = d.dot(n), side = d.clone().addScaledVector(n, -h);
  if (Math.abs(h) <= Math.sin(SAME.elev) || side.lengthSq() < 1e-8) return d;
  return side.normalize().multiplyScalar(Math.cos(SAME.elev)).addScaledVector(n, Math.sign(h) * Math.sin(SAME.elev));
}
// Punkt von der äußeren in die innere Station
const sameMap = (s, v) => v.clone().sub(s.a).multiplyScalar(s.k);
// innere Kamera deckungsgleich zur äußeren; Blickwinkel gleitet logarithmisch vom Grundwert der äußeren zu dem der inneren
// (Zoom-Weitung des Flugs fx obendrauf), damit am Ende keine Kamera springt; p = Anteil der inneren Station (hinaus 1 − e:
// mit e sprang der Blickwinkel beim Hinausflug im ersten und im letzten Bild, sobald die Bühnen verschieden breit sind)
function sameCam(tr, ch, e, fx) {
  const o = tr.outer.camera, i = tr.inner.camera, base = (lv) => ch.cams.find((c) => c.lv === lv).fov, p = tr.down ? e : 1 - e;
  const fov = Math.pow(base(tr.outer), 1 - p) * Math.pow(base(tr.inner), p) * (1 + FLYFX.fov * fx);
  for (const c of [o, i]) if (Math.abs(c.fov - fov) > 1e-6) { c.fov = fov; c.updateProjectionMatrix(); }
  i.position.copy(sameMap(tr.same, o.position));
  i.quaternion.copy(o.quaternion);
  tr.inner.bank = tr.outer.bank;   // Rollen mitnehmen: die nächste Etappe dreht von hier aus weiter, ohne Sprung
}

// Gleicher Körper (Planet, Mond, Sonne): beide Stationen zeigen ihn – die äußere Kamera hält ihn genauso groß und an derselben
// Stelle wie die innere (flightpath.js match), darum flächige Überblendung (fade, Anteil p) statt Iris. Vorher lagen beide
// Kameras unabhängig: Titan erschien im Abflug doppelt, die nahe Sonne als Blase in der kleinen (User 09.11.2026)
const MATCH = { fade: [0.48, 0.82] };
const bodyOf = (lv) => (lv.body ? { c: lv.body.c ? lv.body.c.toArray() : [0, 0, 0], r: typeof lv.body.r === 'function' ? lv.body.r() : lv.body.r, host: lv.body.host ? lv.body.host.toArray() : null } : null);
// Radius des Kindes in der äußeren Station (Hotspot radius) ÷ in der eigenen
function matchOf(outer, inner) {
  const h = hotOf(outer, inner.id), b = bodyOf(inner);
  const m = h && h.radius && b ? h.radius() / b.r : 0;
  return m > 0 && Number.isFinite(m) ? m : null;
}

// opt.dur = feste Dauer der ganzen Fahrt (s), opt.opener = Fahrt des Auftakt-Films (sonst ist Navigation im Film gesperrt),
// opt.home = Landung in der Heimpose des Ziels
async function goTo(targetId, opt = {}) {
  if (!Object.hasOwn(STATIONS, targetId) || state.tr || state.chain || !state.active || targetId === state.id) return;
  if (state.opener && !opt.opener) return;
  endIntro();
  const fromId = state.id, path = still() ? [targetId] : pathTo(fromId, targetId);
  hud.setRouteTarget(targetId);
  // alle Etappen gleich laden, damit die Fahrt ohne Halt durchläuft
  const lvs = await Promise.all(path.map((id) => getLevel(id))).catch(() => null);
  if (!lvs) {
    // Nachladen gescheitert (Netz, Datei fehlt; buildLevel meldet den Grund): sagen statt still stehen, der nächste Klick baut neu
    hud.setRouteTarget(null);
    hud.notice('Station konnte nicht geladen werden – bitte noch einmal versuchen.');
    state.wish = null;
    history.replaceState(null, '', `${location.search}#station=${state.id}`);   // Adresse zeigt wieder die stehende Station
    return;
  }
  if (state.tr || state.chain || state.id !== fromId) return;
  state.controls.enabled = false;
  state.chain = planChain([state.active, ...lvs], opt);
  state.cine.base = null;   // Leerlauf-Fahrt nicht zurücknehmen: der Flug startet in der sichtbaren Pose
  hud.hideMarkers(true);
  startLeg(0);
}

// ---------- Fahrplan: alle Etappen auf einer Zeitachse, Tempo stetig, kein Halt – auch nicht an einer Wende ----------
const homeWidth = (lv) => lv.home.pos.distanceTo(lv.home.target) * Math.tan(THREE.MathUtils.degToRad(lv.camera.fov) / 2) * lv.unit;
// lv.arrive: eigene Landepose (NGC 3603 landet am Anfang ihrer Fahrt, lv.film), bei reduzierter Bewegung die Heimpose-Regel
// lv.plane = Normale der Scheibe der Station (Milchstraße): die Ankunft liegt höchstens SAME.elev über der Scheibe, auf der
// Seite der Heimpose – wie die Landung aus der Lokalen Gruppe. Vorher zog jede Fahrt aus einer Kind-Station (Sonnensystem,
// Nebel, Sgr A*; auch „Weiter“ auf der Route) die Kamera unter 43–50° von oben auf die Scheibe heraus (User 11.11.2026)
const arrival = (lv) => {
  if (lv.arrive && !still()) return pose(lv.arrive.pos, lv.arrive.target);
  const d = lv.home.pos.clone().sub(lv.home.target);
  if (!lv.plane) return poseAt(lv.home.target, lv.home.pos, d.length() * ARRIVE);
  return pose(lv.home.target.clone().addScaledVector(flatDir(d, lv.plane), d.length() * ARRIVE), lv.home.target);
};
const stationOf = (lv, P, q = null) => ({
  T: P.target.toArray(), d: P.pos.distanceTo(P.target), q: q || qLook(P.pos.clone().sub(P.target).toArray()), body: bodyOf(lv),
});
function planChain(lvs, opt) {
  const n = lvs.length - 1, last = lvs[n], c = state.controls, start = lvs[0];
  const cams = lvs.map((lv) => ({ lv, fov: lv.camera.fov }));   // Blickwinkel vor der Fahrt (Warp rechnet relativ dazu)
  for (const lv of lvs) lv.bank = null;
  const cur = pose(start.camera.position, c.target);
  // Rückflug landet im Blick, aus dem der Besucher in das Kind geflogen ist
  const saved = state.poses.get(last.id), back = saved && saved.child === lvs[n - 1].id ? saved : null;
  const land = opt.home ? pose(last.home.pos, last.home.target) : back || arrival(last);
  if (still()) return { lvs, cams, legs: [{ down: true, still: true }], T: 0.6, t: 0, land };
  const legs = lvs.slice(1).map((to, i) => {
    const from = lvs[i], down = to.meta.parent === from.id;
    return { down, outer: down ? from : to, inner: down ? to : from };
  });
  const turnAt = legs.findIndex((l, i) => i > 0 && l.down && !legs[i - 1].down);
  legs.forEach((l, i) => {
    const h = hotOf(l.outer, l.inner.id), end = i === n - 1;
    l.anchor = anchorOf(l.outer, l.inner.id);
    l.A = l.anchor.toArray();
    // gleicher Raum: nicht an einer Wende – außer beim Sinken auf eine Scheibe (Andromeda → Milchstraße)
    const turning = turnAt > 0 && (i === turnAt || i === turnAt - 1);
    if (h && h.same && (!turning || (l.down && h.plane))) l.same = { k: l.outer.unit / l.inner.unit, a: l.anchor.clone() };
    if (l.same) {
      const m = l.same;
      l.path = { k: m.k, a: l.A };
      l.free = l.down ? !(end && opt.home) : !(end && (back || opt.home));
      l.flat = (q) => { const v = new THREE.Vector3(...qRot(q, [0, 0, 1])), f = flatDir(v, h.plane); return f.distanceToSquared(v) < 1e-9 ? q : qLook(f.toArray()); };
      // Wende: die Kamera steht seitlich der Linie zwischen beiden Ankern – kein Vorbeiflug am Ziel, kein Rückweg
      if (i === turnAt) {
        const w = anchorOf(l.outer, lvs[i - 1].id).sub(l.anchor).normalize(), s = arrival(l.outer).pos.sub(l.anchor).projectOnPlane(w);
        l.side = qLook((s.lengthSq() > 1e-12 ? s : s.crossVectors(h.plane, w)).toArray());
      }
    }
    else l.match = matchOf(l.outer, l.inner);
  });
  const stations = lvs.map((lv, i) => (i === 0 ? stationOf(lv, cur, start.camera.quaternion.toArray()) : stationOf(lv, i === n ? land : arrival(lv))));
  // Bahnkurve nicht im gleichen Raum und nicht zur Sonne (User 09.11.2026: vom Universum bis zur Sonne eine gerade Fahrt)
  const arc = last.straight || legs.some((l) => l.same) ? 0 : PATH.arc * (calm() ? 0.5 : 1);
  const path = planPath(stations, legs.map((l) => ({ ...l, same: l.path })), { zoom: ZOOM, arc });
  const ws = legs.map((l, i) => Math.min(CHAIN.hi, Math.max(CHAIN.lo, CHAIN.w0 + CHAIN.perDecade * Math.abs(Math.log10(homeWidth(lvs[i]) / homeWidth(lvs[i + 1]))))));
  // Vorbeiflug an Galaxien (pass der äußeren Station, nur hinein): eigenes Gewicht, die Fahrt wird um diesen Anteil länger
  let extra = 0;
  legs.forEach((l, i) => { if (l.down && l.outer.pass) { extra += l.outer.pass.w - ws[i]; ws[i] = l.outer.pass.w; } });
  const plan = schedule(path, legs, ws, ZOOM);
  const W = ws.reduce((s, w) => s + w, 0);
  const T = opt.dur || plan.gain * settings.S.dive * (n === 1 ? (extra ? ws[0] : 1) : Math.min(CHAIN.cap + CHAIN.per * extra, CHAIN.base + CHAIN.per * W));
  // Abflugblick merken. Verschieben (rechte Maustaste) gilt nur bis zum Abflug: der Rückflug behält Drehung und Zoom, blickt aber
  // wieder auf das Ziel der Station (User 28.10.2026); ein beim Folgen gewähltes Ziel bleibt
  if (legs[0].down) state.poses.set(start.id, { ...(state.follow ? cur : pose(cur.pos.clone().sub(cur.target).add(start.target), start.target)), child: lvs[1].id });
  // Anfahren und Abbremsen dauern etwa eine Etappe
  return { lvs, cams, legs, path, T, t: 0, ramp: Math.min(0.5, 0.9 / n), cum: plan.cum, land: { pos: new THREE.Vector3(...path.end.pos), target: new THREE.Vector3(...path.end.F) } };
}
// Tempo-Rampe (Weg bei Geschwindigkeit 0 → 1), an Start und Ziel weich
const ramp = (x) => x * x * x - x * x * x * x / 2;
function runEase(u, k) {
  const A = 1 - k;
  if (u < k) return (k * ramp(u / k)) / A;
  if (u > 1 - k) return 1 - (k * ramp((1 - u) / k)) / A;
  return (k / 2 + u - k) / A;
}
// Stand der Fahrt zur Zeit u ∈ [0, 1] als Etappen-Koordinate s ∈ [0, n] (ganzzahlig = Station erreicht)
function chainPos(ch, u) {
  const n = ch.legs.length;
  if (u >= 1) return n;
  if (!ch.cum) return smoother(0, 1, u);
  return unwarp(ch.cum, n === 1 ? smoother(0, 1, u) : runEase(u, ch.ramp)) * n;
}

function startLeg(k) {
  const ch = state.chain, l = ch.legs[k], to = ch.lvs[k + 1];
  // reduzierte Bewegung: beide Kameras stehen, die Bilder blenden über – Start = äußeres, Ziel = inneres Bild
  if (l.still) {
    to.camera.position.copy(ch.land.pos);
    to.camera.lookAt(ch.land.target);
  }
  state.tr = {
    k, to, down: l.down, outer: l.outer || ch.lvs[0], inner: l.inner || to, anchor: l.anchor || state.controls.target.clone(), same: l.same || null, match: !!l.match,
    still: !!l.still, drawn: 0, prog: 0, fade: null, maskR: 0, blur: 0, veil: 0, captioned: false, pass: null,
    anchorUv: new THREE.Vector2(0.5, 0.5), innerUv: new THREE.Vector2(0.5, 0.5),
  };
  const tr = state.tr;
  // Vorbeiflug an Galaxien auf der Fahrt hinein (Station 05 → 04): Feld entlang der Zoom-Linie der äußeren Kamera
  if (l.down && !l.still && tr.outer.pass) { tr.pass = tr.outer.pass; tr.pass.begin(new THREE.Vector3(...ch.path.at(k, k).pos), tr.anchor); }
  // Station beginnt beim Hinausflug in sie (Urknall: Film von vorn, die Explosion kommt vor der Landung)
  if (!l.down && to.enter) to.enter();
  hud.setFlight(true, to.meta, k + 1 < ch.legs.length);
}

// Stärke der Kino-Effekte im Flug (0 … 1): eine Welle über die ganze Fahrt, „Ruhig“ halb, „Aus“/reduzierte Bewegung nichts
function flightFx(ch) {
  return still() ? 0 : Math.pow(Math.sin(Math.PI * ch.t), 2) * (calm() ? 0.5 : 1) * settings.S.flyFx;
}
const _fw = new THREE.Vector3(), _rt = new THREE.Vector3();
// Rollen in die Kurve: Gierrate des Blicks (nach lookAt, ohne Rollen) geglättet → Drehung um die Blickachse; k blendet aus
function bank(lv, dt, k) {
  const cam = lv.camera;
  _fw.set(0, 0, -1).applyQuaternion(cam.quaternion);
  const b = lv.bank || (lv.bank = { f: _fw.clone(), roll: 0 });
  const yaw = dt > 0 ? _rt.set(1, 0, 0).applyQuaternion(cam.quaternion).dot(_fw.clone().sub(b.f)) / dt : 0;
  b.f.copy(_fw);
  const g = settings.S.flyFx;   // Einstellung „Kino-Effekte im Flug“
  const want = THREE.MathUtils.clamp(-yaw * FLYFX.bank * g, -FLYFX.max * g, FLYFX.max * g) * k;
  b.roll += (want - b.roll) * (1 - Math.exp(-dt / FLYFX.tau));
  cam.rotateZ(b.roll * k);
}
function warp(ch, fx) {
  for (const c of ch.cams) {
    const f = c.fov * (1 + FLYFX.fov * fx);
    if (Math.abs(c.lv.camera.fov - f) > 1e-6) { c.lv.camera.fov = f; c.lv.camera.updateProjectionMatrix(); }
  }
}

// Kamera der Station i an die Stelle s ihrer Bahn setzen → Blickpunkt
function setCam(lv, ch, i, s) {
  const p = ch.path.at(i, s);
  lv.camera.position.fromArray(p.pos);
  lv.camera.quaternion.fromArray(p.q);
  return new THREE.Vector3().fromArray(p.F);
}
function stepTransition(dt) {
  const ch = state.chain;
  ch.t = freeze !== null ? freeze : Math.min(1, ch.t + dt / ch.T);
  const s = chainPos(ch, ch.t), n = ch.legs.length;
  // Station durchflogen: nächste Etappe im selben Bild, die Bahnen laufen glatt weiter
  while (s >= state.tr.k + 1 && state.tr.k + 1 < n) {
    if (state.tr.pass) state.tr.pass.end();
    startLeg(state.tr.k + 1);
  }
  const tr = state.tr, fx = flightFx(ch);
  warp(ch, fx);
  const e = Math.min(1, Math.max(0, s - tr.k));
  const p = tr.down ? e : 1 - e;            // 0 = nur äußeres Bild, 1 = nur inneres
  tr.prog = p;
  if (tr.still) tr.fade = p;
  else {
    // Rollen klingt zum Ende der Fahrt sicher auf null aus (danach dreht die Steuerung ohne Rollen weiter)
    const bk = 1 - smoother(0.8, 1, ch.t), io = tr.down ? tr.k : tr.k + 1, ii = tr.down ? tr.k + 1 : tr.k;
    tr.outerTgt = setCam(tr.outer, ch, io, s);
    bank(tr.outer, dt, bk);
    if (tr.same) {
      sameCam(tr, ch, e, fx);
      tr.innerTgt = sameMap(tr.same, tr.outerTgt);
    } else {
      tr.innerTgt = setCam(tr.inner, ch, ii, s);
      bank(tr.inner, dt, bk);
      if (tr.match) tr.innerTgt.fromArray(bodyOf(tr.inner).c);   // Mitte des Körpers liegt in beiden Bildern an derselben Stelle
    }
    if (tr.pass) tr.pass.step(e);
    // Station blendet Dinge aus, an denen die Kamera auf dem Weg hinein dicht vorbeizöge (Zwerggalaxien): Anteil des inneren Bildes
    // zweites Argument: Station, in die die äußere gerade anfliegt (Sonnensystem hebt dann den Größen-Deckel der Sonne auf)
    if (tr.outer.flight) tr.outer.flight(p, tr.match ? tr.inner.id : null);
    if (tr.inner.flight) tr.inner.flight(0, null);
    irisAt(tr, p, e);
  }
  if (!tr.captioned && e > 0.62 && tr.k === n - 1) { tr.captioned = true; hud.caption(tr.to.meta); }
  if (s >= n) land(tr.to, ch);
}
// Iris am Ort der inneren Station im äußeren Bild, Lichtschleier und Zoom-Unschärfe
function irisAt(tr, p, e) {
  tr.outer.camera.updateMatrixWorld();
  tr.inner.camera.updateMatrixWorld();
  const a = tr.anchor.clone().project(tr.outer.camera);
  // Anker hinter der Kamera: Projektion ist gespiegelt → zurückspiegeln, damit die Iris am richtigen Rand bleibt
  if (tr.anchor.clone().applyMatrix4(tr.outer.camera.matrixWorldInverse).z > 0) a.set(-a.x * 1e3, -a.y * 1e3, a.z);
  const b = tr.innerTgt.clone().project(tr.inner.camera);
  // Anker außerhalb des Bildes: Iris bleibt mit ihm draußen und gleitet erst mit ihm herein (statt in einer Ecke zu kleben)
  const uv = (v) => Math.min(1.3, Math.max(-0.3, (v + 1) / 2));
  tr.anchorUv.set(uv(a.x), uv(a.y));
  tr.innerUv.set((b.x + 1) / 2, (b.y + 1) / 2);
  tr.maskR = 0.05 * Math.pow(ZOOM, p) * smooth(0, 0.08, p);
  tr.blur = 0.09 * Math.sin(Math.PI * p);
  tr.veil = Math.pow(Math.sin(Math.PI * e), 1.6);
  // gleicher Raum und gleicher Körper: Bilder decken sich (kein Versatz), flächige Überblendung statt Iris; Lichtschleier und Zoom-Unschärfe
  // müssen keine Naht verdecken und bleiben nur angedeutet (voll verschmieren sie den hellen Kern als Dunst über die ganze Galaxie)
  if (tr.same || tr.match) {
    const f = (tr.same ? SAME : MATCH).fade;
    tr.innerUv.copy(tr.anchorUv);
    tr.fade = smoother(f[0], f[1], p);
    tr.veil *= SAME.veil;
    tr.blur *= SAME.veil;
  }
  if (tr.pass) tr.blur *= FLYBY.blur;
  // Station dämpft Kino-Effekte ihrer Fahrten (Milchstraße: Sterne sollen Punkte bleiben, kein Warp)
  const fl = tr.outer.flightLook;
  if (fl) { tr.blur *= fl.blur; tr.veil *= fl.veil; }
}
function land(to, ch) {
  if (state.tr.pass) state.tr.pass.end();
  warp(ch, 0);
  to.camera.position.copy(ch.land.pos);
  to.camera.lookAt(ch.land.target);
  to.target = ch.land.target.clone();
  if (to.flight) to.flight(0, null);   // nichts bleibt vom letzten Anflug ausgeblendet
  state.tr = null;
  state.chain = null;
  activate(to);
  // Leerlauf-Fahrt setzt bald nach der Landung weich ein
  state.cine.idle = settings.S.cineDelay - CINE.land;
  hud.setFlight(false);
  hud.hideMarkers(false);
  if (state.wish && state.wish !== state.id) goTo(state.wish);
  else { state.wish = null; if (to.film) startFilm(to); }
  if (tour) tour.since = 0;
}

// ---------- Auftakt-Film beim Aufruf (User 27.10.2026): Urknall → Plasma → Hintergrundstrahlung, Landung in Station 06 ----------
// opener.js spielt den Film; Station 06 ist von Anfang an aktiv (Bedienung ausgeblendet, Kinobalken), ab dem weißen Bild
// führt der Film ihre Kamera und blendet am Ende in ihr Bild über. Läuft bei jedem Aufruf ohne Stations-Link und bei jedem
// Neuladen (das #station=… setzt activate() selbst), auch bei reduzierter Bewegung (User 28.10.2026), nicht bei ?tour;
// ?auftakt erzwingt ihn, ?auftakt=0 schaltet ihn ab (Tests). Überspringen (Esc, Enter, Leertaste, Reisetasten, Klick):
// kurz abblenden, Heimpose.
// skipFade = Abblenden beim Überspringen, veil = Aufblenden danach (s)
const OPENER = { on: true, land: 'cmb', skipFade: 0.35, veil: 0.6 };
state.opener = null;
state.veil = 0;
let opener = null;   // einmal gebaut, beim Wiederholen neu gestartet
async function startOpener(lv) {
  if (!OPENER.on || state.opener || state.tr || state.chain) return;
  endIntro();
  state.follow = null;
  // cmb wurde inzwischen freigegeben und neu gebaut: der Film hängt an den Uniforms der alten Instanz → neu bauen
  if (opener && opener.lv !== lv) { opener.dispose(); opener.rt.dispose(); opener = null; }
  if (!opener) {
    opener = createOpener({ detail: QUALITY[pickQuality()].detail, renderer }, lv);
    opener.lv = lv;
    opener.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    sizeOpener();
    opener.apply(null);
    await Promise.all([renderer.compileAsync(opener.scene, opener.camera), opener.ready]);
    if (state.opener || state.tr || state.chain || state.active !== lv) return;   // während des Baus losgeflogen
  }
  opener.film.t = 0;
  opener.film.playing = false;
  state.opener = { o: opener, lv, skip: 0 };
  hud.intro(true);
  document.body.classList.add('is-opener');   // Hinweis „Click to skip“
  hud.caption(null);
  state.controls.enabled = false;
}
function sizeOpener() {
  if (!opener) return;
  const pr = renderer.getPixelRatio(), s = QUALITY[pickQuality()].scale;
  const w = Math.max(2, Math.round(window.innerWidth * pr * s)), h = Math.max(2, Math.round(window.innerHeight * pr * s));
  opener.rt.setSize(w, h);
  opener.setSize(w, h);
}
function stepOpener(real) {
  const a = state.opener;
  a.o.advance(real);
  if (a.skip) a.skip += real;
  if (a.o.done || a.skip >= OPENER.skipFade) endOpener();
}
// Film ins eigene Ziel (eigene Kamera bis zum weißen Bild, danach die der Station), zur Überblendung auch die Station
function renderOpener(o, lv, real) {
  o.apply(lv);
  renderer.setRenderTarget(o.rt);
  renderer.render(o.scene, o.out.view === 'own' ? o.camera : lv.camera);
  if (o.out.mix > 0) renderLevel(lv, real);
}
// Ende (oder Überspringen): Bedienung blendet ein, Titel, Kamera frei in der Heimpose der Station 06
function endOpener() {
  const a = state.opener;
  if (!a) return;
  state.opener = null;
  const lv = a.lv;
  if (!a.o.done) {
    lv.camera.up.set(0, 1, 0);
    lv.camera.position.copy(lv.home.pos);
    lv.camera.lookAt(lv.home.target);
    state.veil = 1;
  }
  if (lv.opening) lv.opening(1);
  lv.target = lv.home.target.clone();
  hud.hint('');
  hud.intro(false);
  document.body.classList.remove('is-opener');
  hud.caption(lv.meta, true);
  state.controls.target.copy(lv.target);
  state.controls.enabled = true;
  state.controls.update();
  state.cine = { idle: 0, w: 0, base: null };
}
function skipOpener() {
  if (state.opener && !state.opener.skip) state.opener.skip = 1e-6;
}

// ---------- Folgen: Blickziel gleitet zu einem Objekt und bleibt darauf (Planeten laufen im Zeitraffer weiter) ----------
function startFollow(h) {
  const c = state.controls, lv = state.active;
  if (!c || state.tr || !h.focus) return;
  cineUndo(lv);
  // Schwung der laufenden Fahrt (oder des verfolgten Objekts) mitnehmen: Zielwechsel ohne Ruck
  const prev = state.follow;
  state.follow = {
    h, t: 0, t0: c.target.clone(), d0: lv.camera.position.distanceTo(c.target), d1: h.focus(),
    v0: prev ? prev.v.clone() : new THREE.Vector3(), lv0: prev ? prev.lv : 0, v: new THREE.Vector3(), lv: 0,
  };
  c.minDistance = Math.min((lv.orbit && lv.orbit.minDistance) || Infinity, h.focus() * 0.3);
}
function stepFollow(lv, dt) {
  const f = state.follow, c = state.controls, cam = lv.camera;
  const t0 = c.target.clone(), l0 = Math.log(cam.position.distanceTo(c.target));
  if (f.t < 1) {
    const T = still() ? 0.6 : 1.8;
    f.t = Math.min(1, f.t + dt / T);
    const e = smoother(0, 1, f.t);
    // Start läuft mit dem mitgenommenen Schwung weiter und klingt ab (Zeitkonstante FOLLOW_KEEP s)
    const keep = FOLLOW_KEEP * (1 - Math.exp(-f.t * T / FOLLOW_KEEP));
    const dir = cam.position.clone().sub(c.target).normalize();
    c.target.copy(f.t0).addScaledVector(f.v0, keep).lerp(f.h.pos, e);
    const la = Math.log(f.d0) + f.lv0 * keep;
    cam.position.copy(c.target).addScaledVector(dir, Math.exp(la + (Math.log(f.d1) - la) * e));
  } else {
    const delta = f.h.pos.clone().sub(c.target);
    c.target.add(delta);
    cam.position.add(delta);
  }
  if (dt > 0) {
    f.v.copy(c.target).sub(t0).divideScalar(dt);
    f.lv = (Math.log(cam.position.distanceTo(c.target)) - l0) / dt;
  }
}
const FOLLOW_KEEP = 0.35;

// ---------- Leerlauf-Fahrt ----------
function cineUndo(lv) {
  const b = state.cine.base;
  if (!b) return;
  lv.camera.position.copy(b);
  state.cine.base = null;
}
function userInput() {
  endIntro();
  // Leerlauf-Fahrt klingt in cineApply weich aus (w sinkt), statt die Kamera auf die Grundpose zurückspringen zu lassen
  cineUndo(state.active);
  state.cine.idle = 0;
  if (tour) tour.since = -1e9;   // Tour endet bei Eingabe
}
function cineApply(lv, dt) {
  const ci = state.cine;
  ci.idle += dt;
  const on = !calm() && settings.S.cine && !state.dragging && !hud.reading();   // offene Info-Karte: Bild ruht
  ci.w = on ? Math.min(1, Math.max(0, ci.w + (ci.idle > settings.S.cineDelay ? dt / CINE.ramp : -dt))) : Math.max(0, ci.w - dt);
  if (ci.w <= 0) return;
  const c = state.controls;
  const k = ci.w * ci.w * (3 - 2 * ci.w);
  const t = state.time;
  // langsamer Bogen über die Steuerung (bleibt nach Eingriff erhalten), Kran und Atmen nur als Versatz
  const sp = ((lv.orbit && lv.orbit.cineSpeed) || 1) * settings.S.cineK;
  const off = lv.camera.position.clone().sub(c.target);
  off.applyAxisAngle(c.object.up, -CINE.orbit * sp * k * dt * 6);
  lv.camera.position.copy(c.target).add(off);
  c.update();
  ci.base = lv.camera.position.clone();
  const right = new THREE.Vector3().crossVectors(off, c.object.up).normalize();
  off.applyAxisAngle(right, Math.sin(t * 0.11) * CINE.crane * k);
  off.multiplyScalar(1 + Math.sin(t * 0.07 + 1.3) * CINE.breathe * k);
  if (off.length() < (c.minDistance || 0)) off.setLength(c.minDistance);
  lv.camera.position.copy(c.target).add(off);
  lv.camera.lookAt(c.target);
}

// ---------- Auftakt: Bogen über die Nachtseite der Erde in den Sonnenaufgang, Kinobalken ----------
// Auftaktpose: eigene der Station (lv.intro) oder aus der Nähe, seitlich versetzt – die Kamera zieht sich im Bogen in die
// Heimpose zurück und gibt die Szene frei
function introPose(lv) {
  if (lv.intro) return lv.intro;
  const T = lv.home.target, v = lv.home.pos.clone().sub(T).applyAxisAngle(lv.camera.up, INTRO.yaw).multiplyScalar(INTRO.near);
  return { pos: T.clone().add(v), target: T.clone() };
}
function startIntro(lv) {
  if (still()) return;
  state.intro = { t: 0, dur: INTRO.dur, from: introPose(lv), to: pose(lv.home.pos, lv.home.target) };
  state.controls.enabled = false;
  hud.intro(true);
}
// Fahrt der Station (lv.film, z. B. NGC 3603) nach der Landung: Kamera folgt film.at(t), endet in der Heimpose; Eingabe
// bricht ab (endIntro dreht dann um das gerade angeblickte Ziel weiter)
function startFilm(lv) {
  if (still()) return;
  state.intro = { film: lv.film, s: 0 };
  state.controls.enabled = false;
  hud.intro(true);
}
function stepIntro(dt) {
  const it = state.intro;
  if (it.film) {
    it.s = Math.min(it.film.dur, it.s + dt);
    it.tgt = it.film.at(it.s, state.active.camera).clone();
    if (it.s >= it.film.dur) endIntro();
    return;
  }
  it.t = Math.min(1, it.t + dt / it.dur);
  // Anfahren aus dem Stand, langes Ausrollen: Tempo 12 t (1 − t)², am Anfang und Ende null
  const e = 1 - Math.pow(1 - it.t, 3) * (1 + 3 * it.t);
  const lv = state.active;
  // Blickziel gleitet, Richtung dreht als Kugelbogen, Abstand logarithmisch
  it.tgt = it.from.target.clone().lerp(it.to.target, smooth(0, 0.8, it.t));
  _d0.copy(it.from.pos).sub(it.from.target);
  _d1.copy(it.to.pos).sub(it.to.target);
  const l0 = Math.log(_d0.length()), l1 = Math.log(_d1.length());
  _q.setFromUnitVectors(_d0.normalize(), _d1.normalize());
  lv.camera.position.copy(it.tgt).addScaledVector(_d0.applyQuaternion(new THREE.Quaternion().slerp(_q, e)), Math.exp(l0 + (l1 - l0) * e));
  lv.camera.lookAt(it.tgt);
  if (it.t >= 1) endIntro();
}
function endIntro() {
  const it = state.intro;
  if (!it) return;
  state.intro = null;
  // abgebrochen: um den Punkt weiterdrehen, auf den die Kamera gerade blickt – der Blick springt nicht
  state.controls.target.copy(it.tgt || state.active.home.target);
  state.controls.enabled = true;
  state.controls.update();
  hud.intro(false);
}

// ---------- Weiches Zoomen: Tempo folgt dem gesammelten Rest (Ausrollen), läuft selbst weich an und ist gedeckelt ----------
function stepZoom(lv, dt) {
  const c = state.controls;
  if (!state.zoom && !state.zoomV) return;
  const want = THREE.MathUtils.clamp(state.zoom * WHEEL.glide, -WHEEL.vmax, WHEEL.vmax);
  state.zoomV += (want - state.zoomV) * (1 - Math.exp(-dt * WHEEL.ease));
  let step = state.zoomV * dt;
  // Rest erreicht (oder fast nichts mehr übrig): genau den Rest gehen, kein Überschießen
  if ((step * state.zoom > 0 && Math.abs(step) >= Math.abs(state.zoom)) || (Math.abs(state.zoom) < 1e-4 && Math.abs(state.zoomV) < 1e-3)) {
    step = state.zoom;
    state.zoomV = 0;
  }
  const off = lv.camera.position.clone().sub(c.target), d = off.length();
  // vor dem Anschlag weich abbremsen statt im letzten Bild hart zu stoppen: je Bild höchstens ein Anteil des restlichen Wegs
  const room = Math.max(0, step > 0 ? Math.log(c.maxDistance / d) : Math.log(d / c.minDistance));
  const lim = room * (1 - Math.exp(-dt * WHEEL.edge));
  if (Math.abs(step) > lim) { step = Math.sign(step) * lim; state.zoomV = dt > 0 ? step / dt : 0; }
  state.zoom -= step;
  const d1 = THREE.MathUtils.clamp(d * Math.exp(step), c.minDistance, c.maxDistance);
  if (d1 === d) { state.zoom = 0; state.zoomV = 0; return; }   // am Anschlag Rest verwerfen – weiter scrollen übernimmt der Rand-Zug
  lv.camera.position.copy(c.target).addScaledVector(off, d1 / d);
}

// ---------- Rand-Angebot: am Zoom-Anschlag weiter scrollen → dezenter Hinweis, erst der Klick darauf fliegt hinaus bzw. hinein
// (User 2026-10-27: kein Ebenenwechsel allein durchs Mausrad) ----------
canvas.addEventListener('wheel', (ev) => {
  const c = state.controls, lv = state.active;
  if (!c || state.tr || state.intro || state.opener || !ev.deltaY) return;
  const d = lv.camera.position.distanceTo(c.target);
  const out = ev.deltaY > 0;
  const atMax = d >= (c.maxDistance || Infinity) * 0.985;
  const atMin = d <= (c.minDistance || 0) * 1.04;
  const to = out ? atMax && lv.meta.parent : atMin && diveCandidate()?.to;
  // vom Anschlag weg scrollen oder kein Ziel mehr in der Mitte: Hinweis zurückziehen
  state.offer = to ? { out, to, t: OFFER_HOLD } : null;
}, { passive: true });

function diveCandidate() {
  const lv = state.active;
  let best = null, bd = 0.3;
  for (const h of lv.hotspots) {
    if (h.kind !== 'dive') continue;
    const p = h.pos.clone().project(lv.camera);
    if (p.z > 1) continue;
    const d = Math.hypot(p.x, p.y);
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

// ---------- Zeichnen ----------
const lookA = {}, lookB = {};
const blendLook = (out, a, b, k) => {
  for (const key of Object.keys(LOOK)) {
    const x = a[key] ?? LOOK[key], y = b[key] ?? LOOK[key];
    out[key] = Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * k) : x + (y - x) * k;
  }
  return out;
};
const look = {
  exposure: 1, bloom: 0.06, sat: 1, con: 0.1, sh: new THREE.Vector3(), hi: new THREE.Vector3(), vig: 0.35,
  grain: 0.016, bars: 0, ehtA: new THREE.Vector3(), ehtB: new THREE.Vector3(),
};
let bars = 0;
const OPEN_BARS = 0.085; // Auftakt und Kranfahrt: Höhe je Balken als Anteil des Bildes (User 28.10.2026, vorher 0,11)

// advanced: die Welt der Station (bewegte Objekte) wurde in diesem Bild schon vor der Kamera weitergerückt (frame)
// show = false: Station läuft weiter (Zeit, Lage), wird aber nicht gezeichnet; clip = nur dieser Ausschnitt [Mitte uv, Radius in
// Bildhöhen]
function renderLevel(lv, dt, advanced = false, show = true, clip = null) {
  if (lv.advance && !advanced) lv.advance(dt, state.time, !!state.tr);
  if (lv.update) lv.update(dt, state.time, lv.camera, !!state.tr);
  if (!show) return;
  const rt = lv.rt;
  rt.scissorTest = !!clip;
  if (clip) {
    const r = clip.r * rt.height + 2, x = clip.uv.x * rt.width, y = clip.uv.y * rt.height;
    const x0 = Math.max(0, Math.floor(x - r)), y0 = Math.max(0, Math.floor(y - r));
    rt.scissor.set(x0, y0, Math.max(1, Math.min(rt.width, Math.ceil(x + r)) - x0), Math.max(1, Math.min(rt.height, Math.ceil(y + r)) - y0));
  }
  renderer.setRenderTarget(rt);
  renderer.render(lv.scene, lv.camera);
  rt.scissorTest = false;
}

let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  if (sim) return;
  const gap = (nowMs - last) / 1000, real = Math.min(0.1, gap);
  last = nowMs;
  if (settings.S.fpsCap && real < 1 / settings.S.fpsCap - 0.002) { last -= real * 1000; return; }
  draw(real);
  stepProbe(gap);   // echte Bildzeit: gekappt auf 0,1 s misst ein sehr langsamer Rechner zu kurz und wartet ewig auf die Umstellung
}
function draw(real) {
  state.time += real;
  let lv = state.active, advanced = false;
  if (!lv) return;
  if (state.tr) {
    stepTransition(real);
    lv = state.active;   // am Ende einer Etappe ist schon die Zielstation aktiv
  } else if (state.opener) stepOpener(real);
  else if (state.intro) stepIntro(real);
  else {
    cineUndo(lv);
    // Welt vor der Kamera: bewegte Objekte (Europa Clipper) stehen schon an der Lage dieses Bildes, bevor die Folgen-Kamera
    // auf sie zielt – sonst hinkt die Kamera ein Bild hinterher und Objekt, Punkt und Abzeichen zittern bei ungleichen Bildzeiten
    if (lv.advance) { lv.advance(real, state.time, false); advanced = true; }
    if (state.follow) stepFollow(lv, real);
    // Rückgabe 'free': die Station übernimmt die Kamera (z. B. Blick-Wechsel), Folgen endet
    if (lv.orbitUpdate && lv.orbitUpdate(state.controls, real) === 'free') state.follow = null;
    stepZoom(lv, real);
    state.controls.update();
    cineApply(lv, real);
  }
  const tr = state.tr, op = state.opener && state.opener.o;
  if (tr) {
    // nur zeichnen, was post.js in diesem Bild zeigt (Anteil des inneren Bildes w): spart bei Planeten und Monden gut die Hälfte
    // der Flugzeit eine ganze Station. Die ersten zwei Bilder einer Etappe immer beide: letztes Hochladen fällt so auf den
    // Anfang der Etappe statt mitten in die Überblendung
    const w = tr.fade ?? (tr.prog < 0.012 ? 0 : tr.prog > 0.988 ? 1 : 0.5), first = tr.drawn < 2;
    tr.drawn++;
    renderLevel(tr.outer, real, false, first || w < 0.998);
    // Iris: bis zum flächigen Aufblenden (post.js, ab 0,58) ist vom inneren Bild nur der Kreis um den Anker zu sehen
    const clip = !first && tr.fade === null && tr.prog < 0.58 ? { uv: tr.innerUv, r: Math.max(0.08, tr.maskR * 1.25) } : null;
    renderLevel(tr.inner, real, false, first || w > 0.002, clip);
  } else if (op) renderOpener(op, lv, real);
  else renderLevel(lv, real, advanced);
  if (camlog) logCams(real);

  // Grading: im Flug zwischen den Stationen überblenden
  if (tr) blendLook(lookA, tr.outer.look || {}, tr.inner.look || {}, smooth(0.2, 0.8, tr.prog));
  else { const la = op ? op.look : lv.look || {}; blendLook(lookA, la, la, 0); }   // Auftakt-Film: eigener Look, läuft auf den der Station zu
  // Farblook aus dem Zahnrad Global: Kontrast, Sättigung, Tönung, Vignette ersetzen den Look der Station, Belichtung und Bloom
  // wirken relativ (Station bleibt so hell, wie sie gebaut ist); „Station“ = null → Look der Station
  const G = globalGrade(), fx = tr && state.chain ? flightFx(state.chain) : 0;
  look.exposure = lookA.exposure * (G ? G.exposure : 1) * settings.S.exposure;
  if (state.opener && state.opener.skip) look.exposure *= Math.max(0, 1 - state.opener.skip / OPENER.skipFade);   // Überspringen: abblenden
  if (state.veil > 0) {   // danach aus dem Schwarz aufblenden
    look.exposure *= 1 - state.veil * state.veil * (3 - 2 * state.veil);
    state.veil = Math.max(0, state.veil - real / OPENER.veil);
  }
  look.bloom = settings.S.bloom ? lookA.bloom * (G ? G.bloom / 0.12 : 1) : 0;
  look.sat = G ? G.sat : lookA.sat; look.con = G ? G.con : lookA.con; look.vig = ((G ? G.vig : lookA.vig) + FLYFX.vig * fx) * settings.S.vig;
  look.grain = settings.S.grain ? lookA.grain : 0;
  look.sh.fromArray(G ? G.sh : lookA.sh); look.hi.fromArray(G ? G.hi : lookA.hi);
  const ehtOf = (x) => (x && x.post ? x.post.eht : null);
  const ea = ehtOf(tr ? tr.outer : lv), eb = ehtOf(tr ? tr.inner : null);
  look.ehtA.set(ea ? ea[0] : 0, ea ? ea[1] : 0, ea ? ea[2] : 0);
  look.ehtB.set(eb ? eb[0] : 0, eb ? eb[1] : 0, eb ? eb[2] : 0);
  // Kinobalken: Auftakt fest, sonst Zahnrad „Kinobalken“ mit Regler „Format der Kinobalken“ (Bildformat 1,85–2,76:1, Standard 2,39:1;
  // Balkenhöhe je Seite aus Fenster- und Bildformat → Fenster und Vollbild zeigen dasselbe Format; beim Ziehen des Reglers kurz sichtbar).
  // Früher Faktor auf die Balkenhöhe (0,5–2×): 2× ergab im 16:9-Vollbild 3,66:1 (User 08.11.2026 „viel zu breit“)
  bars += ((state.opener ? OPEN_BARS * state.opener.o.tune.bars : state.intro ? OPEN_BARS : settings.S.bars || barsPeek() ? Math.max(0, (1 - innerWidth / innerHeight / settings.S.barsFmt) / 2) : 0) - bars) * Math.min(1, real * 2.5);
  look.bars = bars;
  const mixed = op && op.out.mix > 0;
  post.render(op ? op.rt : tr ? tr.outer.rt : lv.rt, mixed ? lv.rt : tr ? tr.inner.rt : null,
    mixed ? { mix: op.out.mix } : tr ? { prog: tr.prog, maskR: tr.maskR, blur: tr.blur, veil: tr.veil, anchor: tr.anchorUv, inner: tr.innerUv, fade: tr.fade } : null, look, state.time);

  if (!tr) hud.update(lv.camera, lv, state.time);
  hud.hint(!tr && lv.hint ? lv.hint() : '');   // Hinweis-Zeile des Films (Station 07)
  if (state.offer && (state.offer.t -= real) <= 0) state.offer = null;
  hud.setOffer(tr ? null : state.offer);
  stepTour(real);
  if (fps) {
    fps.n++; fps.sum += real;
    if (fps.sum > 2) { console.log(`[kosmos] ${Math.round(fps.n / fps.sum)} fps · Stufe ${pickQuality()}`); fps.n = 0; fps.sum = 0; }
  }
}

// je Bild: Zeit, Bildzeit, Lage, Flugstand, Iris [x, y, Radius, Überblendung], Etappe, je Kamera Station, Ort, Blickpunkt
// (Abstand dorthin = Maß der Fahrt), Drehung (Quaternion), Blickwinkel
function logCams(real) {
  const tr = state.tr, mode = tr ? 'fly' : state.intro ? 'intro' : state.follow ? 'follow' : state.cine.w > 0 ? 'cine' : 'free';
  const cams = tr ? [[tr.outer, tr.outerTgt || tr.anchor], [tr.inner, tr.innerTgt || state.chain.land.target]] : [[state.active, state.controls.target]];
  camlog.push({
    t: state.time, dt: real, mode, prog: tr ? tr.prog : null, iris: tr ? [tr.anchorUv.x, tr.anchorUv.y, tr.maskR, tr.fade] : null, leg: tr ? tr.k : null,
    cams: cams.map(([l, tg]) => [l.id, ...l.camera.position.toArray(), ...tg.toArray(), ...l.camera.quaternion.toArray(), l.camera.fov]),
  });
}

function stepTour(dt) {
  if (!tour || !state.booted || state.tr || state.intro) return;
  tour.since += dt;
  if (tour.since > tour.dwell) { tour.since = 0; goTo(nextOnRoute(state.id)); }
}

// Auto-Qualität (perf.js): misst nur ruhige Bilder – kein Flug, kein Auftakt-Film, keine Station im Bau
function stepProbe(dt) {
  if (isAuto()) autoQ.step(dt, !state.tr && !state.opener && !state.loading.size, settings.S.fpsCap);
}

// ---------- Bedienung ----------
const hud = createHud({
  onGo: (id) => goTo(id),
  onOut: () => state.active && state.active.meta.parent && goTo(state.active.meta.parent),
  onNext: (step = 1) => state.active && goTo(routeStep(state.id, step)),
  onDive: (h) => { if (h.to) goTo(h.to); },
  onFocus: (h) => startFollow(h),
  onInput: () => userInput(),
  onRelayout: () => requestAnimationFrame(resize),
  onOffer: () => { const o = state.offer; state.offer = null; if (o) goTo(o.to); },
});
mountCursor(canvas);   // eigener Mauszeiger über der Szene (Allgemeine Einstellungen → Oberfläche)

onSettings((keys) => {
  if (keys.includes('quality')) applyQuality();
  if (keys.includes('fovK')) resize();
  if (state.controls && keys.some((k) => ['rotK', 'zoomK', 'inertia'].includes(k))) camTune(state.controls);
  if (keys.includes('motion') && still()) cineUndo(state.active);
  for (const lv of state.levels.values()) if (lv.setMotion) lv.setMotion(settings.S.motion, reducedSys);
});

window.addEventListener('keydown', (ev) => {
  if (ev.target.closest && ev.target.closest('input, select, textarea, [role="tab"], [role="radio"]')) return;
  // im Auftakt-Film: Esc, Enter, Leertaste und die Reisetasten überspringen ihn
  if (state.opener) {
    if (['Escape', 'Enter', ' ', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'PageDown', 'PageUp'].includes(ev.key)) { ev.preventDefault(); skipOpener(); }
    return;
  }
  // Fokus in scrollbarer Tafel oder Bedienleiste: Tasten scrollen bzw. bedienen dort, die Kamera bleibt
  if (ev.target.closest && ev.target.closest('.panel, .cfg-pane, .lay-scroll, [role="toolbar"]')) return;
  if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); goTo(routeStep(state.id, 1)); }
  else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); goTo(routeStep(state.id, -1)); }
  else if (ev.key === 'ArrowUp' && state.active && state.active.meta.parent) { ev.preventDefault(); goTo(state.active.meta.parent); }
  else return;
  userInput();
});
window.addEventListener('resize', () => { hud.relayout(); resize(); });
// Zurück/Vor im Browser während einer Fahrt: Wunsch merken, nach der Landung nachholen (stepTransition)
window.addEventListener('hashchange', () => {
  if (!state.active) return;   // noch beim Laden: start() hat den Hash schon gelesen, kein Wunsch bleibt hängen
  const id = (location.hash.match(/station=(\w+)/) || [])[1];
  // unbekannte Station oder Film läuft (goTo lehnt ab): Adresse zeigt wieder die stehende Station, kein Wunsch bleibt hängen
  if (!id || !Object.hasOwn(STATIONS, id) || state.opener) { history.replaceState(null, '', `${location.search}#station=${state.id}`); return; }
  state.wish = id;
  if (id !== state.id) goTo(id);
  else if (!state.chain) state.wish = null;
});
canvas.addEventListener('pointerdown', (ev) => {
  if (state.opener) return skipOpener();
  // Verschieben (rechts, wie in OrbitControls auch Strg/⇧ + links) beendet das Folgen – sonst zöge es das Ziel sofort zurück
  if (ev.button === 2 || (ev.button === 0 && (ev.ctrlKey || ev.metaKey || ev.shiftKey))) state.follow = null;
  userInput();
});
// Film erneut abspielen (Ereignis kosmos:auftakt): erst in Station 06, dann von vorn
window.addEventListener('kosmos:auftakt', async () => {
  if (state.opener || state.tr) return;
  const lv = await getLevel(OPENER.land);
  if (state.opener || state.tr || state.chain) return;   // während des Ladens losgeflogen
  if (state.active !== lv) { activate(lv); resize(); }
  await startOpener(lv);
  if (state.opener) state.opener.o.film.playing = true;
});

// ?sim: ein Flug mit fester Bildzeit dt, Start in der Ankunftspose der Station (um spin/lift rad gedreht, Abstand × zoom) → camlog
if (sim) window.__sim = async (from, to, { dt = 1 / 60, spin = 0, lift = 0, zoom = 1 } = {}) => {
  const lv = await getLevel(from, true);
  await Promise.all(pathTo(from, to).map((id) => getLevel(id, true)));
  state.tr = state.chain = state.wish = null;
  state.poses.clear();
  const a = arrival(lv), d = a.pos.clone().sub(a.target).applyAxisAngle(lv.camera.up, spin);
  d.applyAxisAngle(new THREE.Vector3().crossVectors(lv.camera.up, d).normalize(), lift).multiplyScalar(zoom);
  lv.camera.position.copy(a.target).add(d);
  lv.camera.lookAt(lv.target = a.target.clone());
  activate(lv);
  camlog.length = 0;
  logCams(dt);
  await goTo(to);
  const T = state.chain && state.chain.T;
  for (let i = 0; state.chain && i < 3000; i++) { state.time += dt; stepTransition(dt); logCams(dt); }
  for (let i = 0; i < 5; i++) { state.time += dt; state.controls.update(); logCams(dt); }
  return { T, log: camlog.slice() };
};

if (sim) window.__simSeek = async (from, to, u) => {
  if (!state.chain) {
    const lv = await getLevel(from, true);
    await Promise.all(pathTo(from, to).map((id) => getLevel(id, true)));
    state.poses.clear();
    const a = arrival(lv);
    lv.camera.position.copy(a.pos); lv.camera.lookAt(lv.target = a.target.clone());
    activate(lv); resize(); draw(0.016);
    if (u === null) return 0;
    await goTo(to);
  }
  const T = state.chain.T;
  while (state.chain && state.chain.t < u - 1e-6) { const d = Math.min(1 / 30, (u - state.chain.t) * T); state.time += d; if (state.chain.t + d / T >= u - 1e-6) draw(d); else stepTransition(d); }
  return T;
};

async function start() {
  try {
    resize();
    const id = (location.hash.match(/station=(\w+)/) || [])[1];
    // Auftakt-Film bei jedem Aufruf ohne Stations-Link und bei jedem Neuladen, danach steht Station 06; ohne Film wie
    // bisher: Stations-Link oder erste Station der Route, Kranfahrt in die Heimpose
    const reload = (performance.getEntriesByType('navigation')[0] || {}).type === 'reload';
    const film = OPENER.on && (params.has('auftakt') ? params.get('auftakt') !== '0' : !tour && (!Object.hasOwn(STATIONS, id || '') || reload));
    const first = film ? OPENER.land : Object.hasOwn(STATIONS, id || '') ? id : entry(ROUTE[0]);
    await bootLoad(first);
    const lv = await getLevel(first);
    activate(lv);
    resize();
    if (film) await startOpener(lv);
    document.body.classList.add('is-ready');
    requestAnimationFrame(frame);
    // Film, Ankunftstitel, Kranfahrt und Tour erst starten, wenn das Ladebild fast weg ist – sonst laufen sie darunter ab
    // (done() wartet auf Enter bzw. „Reise starten“)
    await boot.done();
    state.booted = true;
    if (state.opener) state.opener.o.film.playing = true;
    else if (state.active === lv && !state.tr) {
      hud.caption(lv.meta, !id);
      if (!id) startIntro(lv);
    }
  } catch (err) {
    console.error(err);
    document.body.classList.add('is-fatal', 'fatal-start');
  }
}
start();
