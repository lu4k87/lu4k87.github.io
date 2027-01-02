// Rundgang durch die Themen einer Station (hud.js Karte, main.js onTopic): Die Kamera fliegt zu jedem Thema, zeigt es aus der Nähe und
// bleibt daran. Wohin, rechnet poseOf() aus der Lage des Themas:
//   Boden      Punkt auf dem Körper der Station: schräg von oben, von Süden her, Sonne von der Seite
//   Gegenstand Raumschiffteil, Mond, Nebelstück: von außen auf der Seite des Besuchers, bei Monden auf der Sonnenseite
//   Ferne      Sonne, Mutterplanet, Erde am Himmel: der Körper der Station steht daneben im Bild
// STOPS nennt nur die Ausnahmen. Liegt ein Thema (oder die Raumstation) im Dunkeln, stellt die Fahrt die Uhr auf die nächste Zeit mit
// Tageslicht dort und lässt sie in Echtzeit laufen; am Ende fliegt die Kamera zurück in die Ansicht davor, die Uhr geht wie vorher.

import * as THREE from 'three';
import { PLANETS, PLUTO, planetPosition, eclToScene } from './astro.js';
import { getLayer } from './layers.js';
import { qLook, qAngle, qSlerp, qRot, back, smoother } from './flightmath.js';
import { momentum, carry, drift } from './glide.js';
import { unwarp } from './flightpath.js';

const RAD = Math.PI / 180, Y = new THREE.Vector3(0, 1, 0), V = (...a) => new THREE.Vector3(...a);
// tilt = Neigung gegen die Senkrechte, polar = dasselbe an den Polen (flacher, sonst kreiselt das Bild auf dem Weg dorthin), side = Seite (von Süden aus), zoom = Anteil am Abstand focus des Themas, near = Abstand ohne focus
// (Anteil am Abstand der Übersicht), day = Sonnenhöhe, die für Tageslicht reicht, pace = Dauer { Grundwert, je Bildweg, min, max } (s),
// spin = höchstes Drehtempo (rad/s), far = weiter Sprung: Blickziele so viele Abstände auseinander, lift = Abheben auf weiten Wegen, hold = Anhalten der Uhr (s),
// view = Dauer der Blick-Wechsel, die eine Station selbst fährt, slide = Gleiten der Zahlen-Regler (s)
const TOUR = { tilt: 34, polar: 58, side: 28, zoom: 1, near: 0.42, day: 17, pace: [1.9, 0.9, 2.9, 7.5], spin: 0.95, far: 5, lift: 0.4, hold: 0.8, view: 3.25, slide: 3 };
// d Abstand · k Anteil am focus · tilt, side wie oben · at 'c' Blickziel Mitte der Station (Zahl: Anteil des Wegs zum Thema) ·
// dir [Länge, Höhe] fester Blick, turn [Länge, Höhe] ab der Richtung des Themas, home [Länge, Höhe] ab dem Blick der Übersicht · far Ferne ·
// moon Mond vor seinem Planeten, beide im Licht (Umlauf in Tagen) · day Sonnenhöhe (°) · low kleinster Abstand des Bodens von der Mitte · sun Mond im Sonnenlicht · night ohne Tageslicht ·
// event nächste Zeit (± Tage), zu der das Thema zu sehen ist · front Zeit, zu der die Sonne hinter dem Betrachter steht (Planet am Himmel hell) ·
// set Schalter der Station für dieses Thema (Zahlen gleiten während der Fahrt, slide = Dauer in s) · view Blick der Station, sie führt die Kamera · run Zeitraffer läuft weiter
const MOON = (days, k = 3) => ({ moon: days, k });
const CRAFT = { horizon: { far: 1 }, below: { at: 'c', dir: [-38, 78], near: 0.8 }, sun: { far: 1 } };
const L2 = { earth: { view: 'earth' }, moon: { far: 1 }, sun: { far: 1 } };
const TDE = (s) => ({ set: { view: 'tde', tdepos: s }, own: 1, slide: 6 });   // Film „Sternzerriss“ läuft bis zur Filmsekunde s
export const STOPS = {
  earth: { '*': { night: 1 }, atmo: { d: 7 }, night: { d: 13 }, aurora: { d: 8, tilt: 50 }, sats: { d: 9 }, geo: { at: 'c', d: 130, turn: [30, 34] }, sun: { far: 1 }, umbra: { at: 0.5, d: 520, turn: [75, 16], set: { shadow: 'on' } } },
  moon: { phase: { night: 1, side: 90, k: 1.5 }, earth: { view: 'rise' } },
  sun: {},
  venus: { maxwell: { set: { mode: 'radar' } }, maat: { set: { mode: 'radar' } }, sif: { set: { mode: 'radar' } }, mead: { set: { mode: 'radar' } }, niobe: { set: { mode: 'radar' } }, clouds: { set: { mode: 'uv' } }, vortex: { set: { mode: 'uv' } } },
  mars: { olympus: { k: 0.7 }, valles: { k: 0.75 }, shadow: { event: 0.7, k: 0.35 } },
  phobos: { mars: { view: 'mars', front: 1 }, orbit: { view: 'orbit' } },
  deimos: { mars: { view: 'mars', front: 1 }, orbit: { view: 'orbit' } },
  iss: { ...CRAFT, radiators: { dir: [60, -14], d: 42 } }, tiangong: CRAFT, hubble: { ...CRAFT, target: { at: 0.45, d: 36, home: [0, 0] } },
  jwst: { ...L2, halo: { far: 1 }, shield: { dir: [62, 14], d: 46 } }, euclid: { ...L2, halo: { far: 1 }, survey: { at: 0.5, d: 26, home: [0, 0] } }, roman: { ...L2, trip: { far: 1 } },
  mercury: { field: { at: 'c', d: 7, home: [0, 0], set: { field: true } } },
  asteroid: { '*': { low: 0.25 }, 'psyche-basin': { set: { sunEl: -50, marks: true } } },
  solar: { belt: { at: 'c', d: 8, turn: [30, 38], run: 1 }, kuiper: { at: 'c', d: 98, turn: [30, 30], run: 1 }, moon: { sun: 1, run: 1 } },
  jupiter: { shadow: { event: 1.2, k: 2.6 }, res: { at: 'c', d: 36, turn: [40, 52], run: 1 }, sun: { far: 1 } },
  io: { pele: { view: 'pele' }, tvashtar: { view: 'tvashtar' }, jupiter: { view: 'sky', front: 1 }, torus: { far: 1, front: 1 }, flux: { far: 1, front: 1 } },
  europa: { jupiter: { view: 'sky', front: 1 }, ocean: { set: { cut: 'exag' } }, plume: { tilt: 78 } },
  ganymede: { aurora: { tilt: 60, night: 1 }, ocean: { set: { cut: true }, night: 1 } },
  callisto: { ocean: { set: { cut: true }, night: 1 } },
  saturn: { rings: { at: 'c', d: 6.2, home: [14, 3] }, ering: { at: 'c', d: 15, home: [-12, 8] }, hexagon: { set: { year: 2017 } }, shadow: { night: 1 }, mimas: MOON(0.942), tethys: MOON(1.888), dione: MOON(2.737), rhea: MOON(4.518) },
  enceladus: { plume: { tilt: 80, night: 1 }, stripes: { night: 1 }, ocean: { set: { cut: true }, night: 1 } },
  titan: { kraken: { set: { haze: 'klar' } }, ligeia: { set: { haze: 'klar' } }, huygens: { set: { haze: 'klar' } }, menrva: { set: { haze: 'klar' } }, xanadu: { set: { haze: 'klar' } }, ocean: { set: { cut: true }, night: 1 } },
  uranus: { rings: { at: 'c', d: 4.8 }, ariel: MOON(2.52, 1.7), umbriel: MOON(4.14, 1.7), titania: MOON(8.71, 1.7), oberon: MOON(13.46, 1.7) },
  miranda: { '*': { night: 1 }, uranus: { view: 'uranus', front: 1 }, orbit: { view: 'orbit' } },
  neptune: { atmo: { at: 'c', d: 3.6 }, rings: { at: 'c', d: 6 }, arcs: { moon: 0.44, at: 0.6, d: 4.4, turn: [-38, 26] }, proteus: MOON(1.12), nereid: { sun: 1, run: 1 } },
  triton: { season: { night: 1 }, neptune: { view: 'neptune', front: 1 }, geysers: { view: 'geysers' }, orbit: { view: 'orbit' } },
  pluto: { heart: { day: 40 }, cthulhu: { day: 46 }, haze: { at: 'c', d: 3.2, home: [0, 0] }, moons: { at: 'c', d: 96, turn: [140, 42], run: 1 }, charon: MOON(6.39), bary: { at: 'c', d: 62, turn: [40, 40], run: 1 } },
  galaxy: { halo: { at: 'c', d: 56, turn: [-50, 9] }, sunorbit: { at: 'c', d: 26, turn: [20, 48], set: { lines: 'on' } }, fermi: { at: 'c', d: 34, turn: [40, 5], set: { fermi: 'on' } } },
  tornado: { ced110: { at: 0.5, d: 20, dir: [-20, 20] }, layers: { at: 'c', d: 9.5, dir: [12, 4], set: { mode: 'layers' } } },
  orion: { bnkl: { set: { mode: 'ir' } }, sho: { at: 'c', d: 18, dir: [20, 8], set: { mode: 'sho' } } },
  crab: { xray: { at: 'c', d: 7, dir: [14, 10], set: { mode: 'xray' } }, radio: { at: 'c', d: 17, dir: [-16, 8], set: { mode: 'radio' } }, expansion: { at: 'c', d: 22, dir: [24, 10] } },
  sgra: { shadow: { d: 15 }, flare: { set: { hot: 'on' } }, s2: { set: { view: 'stars' }, at: 0.5, d: 34000, home: [0, 0] }, peri: { set: { view: 'stars' }, d: 9000 }, cluster: { set: { view: 'stars' }, at: 'c', d: 52000, home: [0, 0] }, tstar: TDE(12), tstream: TDE(31), tcross: TDE(56), tdisk: TDE(62), twind: TDE(65) },
  pulsar: { star: { set: { look: 2 }, at: 'c', d: 92, home: [0, 0] }, polecap: { set: { look: 2 }, at: 'c', d: 62, home: [10, 14] }, beam: { set: { look: 3 }, at: 'c', d: 5200, home: [25, 0] }, interpulse: { set: { look: 3 }, at: 'c', d: 5600, home: [-35, -10] }, field: { at: 'c', d: 2600, home: [40, 0] }, lc: { set: { look: 3 }, at: 'c', d: 6200, home: [0, 6] }, wind: { at: 'c', d: 9000, home: [50, 0] }, jet: { set: { look: 3 }, at: 0.4, d: 8000, home: [40, -8] } },
  ngc3603: { globules: { d: 5, turn: [0, -10] } },
  local: { bound: { at: 'c', d: 3000, turn: [40, 24], set: { labels: 'on' } }, future: { at: 0.5, d: 1500, turn: [80, 24], set: { future: 3000 } } },
  web: { flow: { at: 'c', d: 240, turn: [30, 20], set: { flow: 'on' } } },
  andromeda: { halo: { at: 'c', d: 110, home: [12, 4] }, sats: { at: 'c', d: 330, home: [24, 10] }, m33: { d: 14 } },
  cmb: { cmb: { at: 'c', d: 120, home: [0, 0] }, dawn: { at: 0.5, d: 46, home: [0, 0] }, probe: { set: { back: 12 } } },
};
const HOST = { moon: 'earth', iss: 'earth', tiangong: 'earth', hubble: 'earth', jwst: 'earth', euclid: 'earth', roman: 'earth', phobos: 'mars', deimos: 'mars', io: 'jupiter', europa: 'jupiter', ganymede: 'jupiter', callisto: 'jupiter', enceladus: 'saturn', titan: 'saturn', miranda: 'uranus', triton: 'neptune' };
// Umlauf des Tageslichts über den Boden (Tage): Suchfenster für die nächste helle Zeit. Raumstationen: ein Umlauf um die Erde
const DAYS = { iss: 0.0645, tiangong: 0.0641, hubble: 0.0659, moon: 29.53, mercury: 175.9, venus: 116.75, mars: 1.027, phobos: 0.3189, deimos: 1.2624, jupiter: 0.4135, io: 1.769, europa: 3.551, ganymede: 7.155, callisto: 16.69, saturn: 0.444, enceladus: 1.37, titan: 15.95, uranus: 0.718, neptune: 0.671, triton: 5.877, pluto: 6.387, asteroid: 0.2 };

const bodyOf = (lv) => (lv.body ? { c: lv.body.c ? lv.body.c.clone() : V(), r: typeof lv.body.r === 'function' ? lv.body.r() : lv.body.r } : null);
// Richtung zur Sonne in den Achsen der Station (null außerhalb des Sonnensystems)
function sunOf(lv) {
  if (lv.space && lv.space.sun) return lv.space.sun().clone();
  const id = HOST[lv.id] || lv.id, p = id === 'pluto' ? PLUTO : PLANETS.find((x) => x.id === id);
  return lv.space && p ? V(...eclToScene(planetPosition(p, lv.space.get()))).negate().normalize().applyQuaternion(lv.space.q) : null;
}
const angles = (v) => [Math.atan2(v.x, v.z), Math.asin(THREE.MathUtils.clamp(v.y / (v.length() || 1), -1, 1))];
const fromAngles = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

// Ansicht eines Themas { pos, target, ground }; cam = jetzige Kamera (über den Polen bleibt ihre Seite)
function poseOf(lv, h, o, cam) {
  const home = lv.home.pos.clone().sub(lv.home.target), dH = home.length(), b = bodyOf(lv), C = b ? b.c : lv.home.target.clone();
  const P = h.pos.clone(), rel = P.clone().sub(C), rho = rel.length(), focus = h.focus ? h.focus() : 0, sun = sunOf(lv);
  home.normalize();
  if (o.dir || o.turn || o.home) {
    const at = o.at === 'c' ? C.clone() : o.at ? C.clone().addScaledVector(rel, o.at) : P, d = o.d || focus || (o.near || TOUR.near) * dH;
    const [az, el] = angles(o.turn && rho > 1e-6 ? rel : home), [a, e] = o.dir || o.turn || o.home;
    const dir = fromAngles((o.dir ? 0 : az) + a * RAD, (o.home ? el : 0) + e * RAD);
    return { pos: at.clone().addScaledVector(dir, d), target: at };
  }
  if (b && !o.far && !o.sun && rho > (o.low || 0.5) * b.r && rho < 1.35 * b.r) {
    const D = o.d || (focus ? focus * (o.k || TOUR.zoom) : 1.2 * b.r), n = rel.clone().divideScalar(rho), lat = Math.asin(n.y) / RAD;
    const north = Y.clone().addScaledVector(n, -n.y), polar = Math.abs(lat) > 72 || north.lengthSq() < 1e-4;
    // am Pol von der Seite her, auf der die Kamera schon steht – sonst dreht sich das Bild auf dem Weg
    const back = polar ? cam.position.clone().sub(C).addScaledVector(n, -cam.position.clone().sub(C).dot(n)).normalize() : north.normalize().multiplyScalar(lat < -50 ? 1 : -1);
    const east = V().crossVectors(n, back).normalize(), tilt = (o.tilt ?? (polar ? TOUR.polar : TOUR.tilt)) * RAD;
    const look = (a) => n.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(back, Math.sin(tilt) * Math.cos(a)).addScaledVector(east, Math.sin(tilt) * Math.sin(a));
    const s = (o.side ?? TOUR.side) * RAD, l = look(s), r = look(-s);
    // Seite mit dem Licht von schräg (≈ 55° zwischen Sonne und Kamera), ohne Sonne die Seite der Übersicht
    const good = (v) => (sun ? -Math.abs(v.angleTo(sun) / RAD - 55) : v.dot(home));
    return { pos: P.clone().addScaledVector(polar || good(l) >= good(r) ? l : r, D), target: P, ground: n };
  }
  if (o.far || (!focus && !o.d && rho > 4 * dH)) {
    // Körper und ferner Ort nebeneinander, der ferne Ort etwas höher: Kamera auf der Gegenseite, Blick auf die Mitte dazwischen
    // ohne eigenen Körper (Raumfahrzeuge) hängen ferne Orte an der Kamera: dort zählt nur die Richtung
    const r = b ? b.r : 0.34 * dH, D = o.d || (b ? 4.4 * b.r : 1.15 * dH), u = (b ? rel.clone() : P.clone().sub(cam.position)).normalize(), side = V().crossVectors(u, Y);
    const ax = Y.clone().addScaledVector(side.normalize(), 0.4).normalize(), a = Math.asin(Math.min(0.9, r / D)) + 7 * RAD;
    const q = u.clone().applyAxisAngle(ax, a), m = u.clone().applyAxisAngle(ax, a * 0.55), pos = C.clone().addScaledVector(q, -D);
    return { pos, target: pos.clone().addScaledVector(m, D) };
  }
  const D = o.d || (focus ? focus * (o.k || 1) : TOUR.near * dH), out = rho > 1e-3 * dH ? rel.clone().divideScalar(rho) : home.clone();
  if (o.moon && sun) {   // von außen auf Mond und Planet, etwas seitlich auf der Sonnenseite
    const side = sun.clone().addScaledVector(out, -sun.dot(out)).normalize();
    return { pos: P.clone().addScaledVector(out.clone().addScaledVector(side, 0.28).addScaledVector(Y, 0.12).normalize(), D), target: P };
  }
  const dir = o.sun && sun ? sun.clone().addScaledVector(out, 0.6).addScaledVector(Y, 0.2) : home.clone().addScaledVector(out, focus ? 0.7 : 0.35).applyAxisAngle(Y, focus ? 0 : 0.2);
  const aim = o.at === 'c' ? C.clone() : P;
  return { pos: aim.clone().addScaledVector(dir.normalize(), D), target: aim };
}

// nächste Zeit (vor oder zurück), zu der die Sonne hoch genug über dem Ort steht (Raumfahrzeug: über dem Horizont und auf der Seite des
// Besuchers); o.event: zu der das Thema überhaupt da ist, z. B. ein Mondschatten. Reicht es nie, die hellste
function daylight(lv, h, c, o) {
  const jd = lv.space.get(), home = lv.home.pos.clone().sub(lv.home.target).normalize(), n = o.event ? 120 : 48, step = o.event ? o.event / n : (o.moon || DAYS[lv.id]) / 96;
  const up = (t) => {
    lv.space.set(t);
    const s = sunOf(lv);
    if (lv.space.dark && lv.space.dark()) return -1;   // Mond im Schatten seines Planeten
    if (o.event && !h.visible({ position: c.clone().addScaledVector(s, 50) })) return -1;
    if (o.front) return -h.pos.clone().sub(c).normalize().dot(s);
    return c ? h.pos.clone().sub(c).normalize().dot(s) : Math.min(s.y, s.dot(home));
  };
  const want = Math.sin((o.event ? 50 : o.front || o.moon ? 30 : o.day || TOUR.day) * RAD);
  let best = jd, high = up(jd);
  for (let k = 1; step && high < want && k <= n; k++) for (const s of [1, -1]) { const t = jd + s * k * step, e = up(t); if (e > high) { high = e; best = t; if (e >= want) break; } }
  lv.space.set(jd);
  return best;
}

// Weg um die Mitte der Station: Länge, Höhe und ln Abstand gleiten, das Blickziel läuft gerade mit; weite Wege heben etwas ab.
// Gleichmäßiges Bildtempo: cum = Bildweg (Drehung, Zoom, Schwenk) je Stützstelle
function track(a, b, C, r) {
  const A = a.pos.clone().sub(C), B = b.pos.clone().sub(C), [az, el] = angles(A), [az1, el1] = angles(B), la = Math.log(A.length()), lb = Math.log(B.length());
  const turn = Math.atan2(Math.sin(az1 - az), Math.cos(az1 - az)), lift = TOUR.lift * Math.pow(A.angleTo(B) / Math.PI, 2);
  // das Blickziel wandert im Takt des Abstands: bei großen Zooms liefe es der Kamera sonst davon
  const zoom = lb - la, aimAt = (s) => (Math.abs(zoom) < 1e-3 ? s : Math.expm1(zoom * s) / Math.expm1(zoom));
  const place = (s) => C.clone().addScaledVector(fromAngles(az + turn * s, el + (el1 - el) * s), Math.exp(la + (lb - la) * s + lift * Math.sin(Math.PI * s) ** 2));
  const look = (p) => { const v = p.pos.clone().sub(p.target); return { q: qLook(v.toArray(), p.up.toArray()), d: v.length(), f: p.target }; };
  const qa = look(a), qb = look({ ...b, up: Y });
  // Normalfall: das Blickziel gleitet, das Thema bleibt im Bild. Zöge es dicht an der Kamera vorbei (Blick in den Himmel → Übersicht),
  // würde sie herumgerissen: dann dreht der Blick auf kürzestem Weg
  const glides = (s) => ({ pos: place(s), target: a.target.clone().lerp(b.target, aimAt(s)), up: a.up.clone().lerp(Y, s).normalize() });
  const turns = (s) => {
    const pos = place(s), q = qSlerp(qa.q, qb.q, s), d = Math.exp(Math.log(qa.d) + (Math.log(qb.d) - Math.log(qa.d)) * s);
    return { pos, target: pos.clone().addScaledVector(V(...back(q)), -d), up: s < 1 ? V(...qRot(q, [0, 1, 0])) : Y.clone() };
  };
  // Weiter Sprung zwischen kleinen Zielen (Nereid → Neptun: 55 Radien, Abstand 0,15): Kamera weicht zurück, bis beide im Bild sind, und
  // fährt zum neuen Ziel heran (van Wijk & Nuij: gleiches Bildtempo). Der Weg im Maßstab der Station risse den nahen Mond an der Kamera vorbei
  const gap = a.target.distanceTo(b.target), rho2 = 2, rise = (d, e, sg) => { const x = (e * e - d * d + sg * rho2 * rho2 * gap * gap) / (2 * (sg > 0 ? d : e) * rho2 * gap); return Math.asinh(-x); };
  const r0 = rise(qa.d, qb.d, 1), len = gap ? (rise(qa.d, qb.d, -1) - r0) : 0;
  const leaps = (s) => {
    const x = r0 + len * s, d = qa.d * Math.cosh(r0) / Math.cosh(x), f = qa.d / rho2 * (Math.cosh(r0) * Math.tanh(x) - Math.sinh(r0)) / gap, q = qSlerp(qa.q, qb.q, smoother(0, 1, s));
    const target = a.target.clone().lerp(b.target, Math.min(1, f));
    return { pos: target.clone().addScaledVector(V(...back(q)), d), target, up: s < 1 ? V(...qRot(q, [0, 1, 0])) : Y.clone() };
  };
  const free = () => { for (let k = 1; k < 24; k++) if (leaps(k / 24).pos.distanceTo(C) < 1.1 * r) return false; return true; };
  const N = 240;   // Stützstellen: ein kurzes Stück dicht an einem Ziel darf nicht zwischen zwei fallen
  const walk = (at) => {
    const cum = [0];   // Drehung zählt beim Verteilen stärker als für die Dauer: sie bekommt den größeren Teil der Zeit
    let p = look(at(0)), spin = 0, way = 0;
    for (let k = 1; k <= N; k++) {
      const n = look(at(k / N)), w = qAngle(p.q, n.q);
      spin += w;
      const zoomed = Math.log(n.d / p.d) / 0.8, slid = n.f.distanceTo(p.f) / Math.min(n.d, p.d) / 0.9;
      way += Math.hypot(w / 0.6, zoomed, slid);
      cum.push(cum[k - 1] + 0.01 / N + Math.hypot(w / 0.2, zoomed, slid));
      p = n;
    }
    return { at, cum, spin, way };
  };
  const leap = gap > TOUR.far * Math.max(qa.d, qb.d) && free();
  let { at, cum, spin, way } = walk(leap ? leaps : glides);
  if (!leap && spin > 1.15 * qAngle(qa.q, qb.q) + 0.25) ({ at, cum, way } = walk(turns));
  cum = cum.map((x) => x / cum[N]);
  // dreht der Blick auf einem Stück schnell, dauert die ganze Fahrt entsprechend länger (höchstens spin rad/s)
  let fast = 0, q = qa.q;
  for (let k = 1; k <= 96; k++) { const n = look(at(unwarp(cum, smoother(0, 1, k / 96)))).q; fast = Math.max(fast, qAngle(q, n) * 96); q = n; }
  const [t0, k, lo, hi] = TOUR.pace;
  return { at, cum, T: Math.max(THREE.MathUtils.clamp(t0 + k * way, lo, hi), fast / TOUR.spin) };
}

const put = (c, v) => { c.value = v; c.set(v); };
const ctl = (lv, id) => (lv.controls || []).find((c) => c.id === id) || getLayer(lv.id, id);

// still() = ruhige Variante (kurze Fahrten), onClock() = Uhr der Station läuft wieder weich an
export function createTour({ still, onClock }) {
  let lv = null, ctrl = null, h = null, o = null, run = null;   // run = laufende Fahrt { at, cum, T, t, end, v = Schwung, p0 = Ort des Themas in der Zielansicht }
  let saved = null, last = null, place = null, clock = null;    // saved = Ansicht davor, last = Tempo der Kamera im letzten Bild, place = Ort des begleiteten Themas
  let rest = null;                                              // { m, t } Schwung, der unter dem Film einer Station ausklingt (own)
  let seen = null;                                              // Ansicht am Ende des letzten Bilds
  const kept = new Map();                                       // Schalter der Station vor dem Rundgang
  const now = () => ({ pos: ctrl.object.position.clone(), target: ctrl.target.clone(), up: ctrl.object.up.clone() });

  // Schalter der Station stellen; Zahlen (Jahr, Zeitpunkt) gleiten mit der Fahrt: slides = [{ c, a, b, t, T }]
  let slides = [];
  function turnTo(c, v, T = TOUR.slide) {
    const g = c.get && c.get(), is = typeof g === 'number' ? g : c.value;
    slides = slides.filter((x) => x.c !== c);
    if (is === v) return;
    if (typeof v === 'number' && typeof is === 'number' && !c.buttons && !still()) slides.push({ c, a: is, b: v, t: 0, T });
    else put(c, v);
  }
  function slide(dt) {
    for (const x of slides) { x.t = Math.min(1, x.t + dt / x.T); put(x.c, x.a + (x.b - x.a) * smoother(0, 1, x.t)); }
    slides = slides.filter((x) => x.t < 1);
  }
  function restore(next = {}) {
    for (const [id, v] of kept) if (!(id in next)) { const c = ctl(lv, id); if (c) turnTo(c, v); kept.delete(id); }
  }
  // Uhr der Station in T Sekunden auf jd stellen (null = nur anhalten), danach läuft sie in Echtzeit
  function setClock(jd, T) {
    clock = { jd: lv.space.get(), from: lv.space.get(), to: jd, v: clock ? 0 : lv.space.rate(), t: 0, T };
  }
  function freeClock() { if (clock) { clock = null; onClock(); } }
  function tick(dt) {
    const c = clock;
    if (!c) return;
    c.t += dt;
    const x = Math.min(c.t, TOUR.hold), e = smoother(0, 1, Math.min(1, c.t / c.T)), slip = c.v * (x - x * x / (2 * TOUR.hold));   // Auslauf beim Anhalten
    c.jd = c.from + slip * (c.to === null ? 1 : 1 - e) + (c.to === null ? 0 : (c.to - c.from) * e) + Math.max(0, c.t - c.T) / 86400;
    lv.space.set(c.jd - lv.space.rate() * dt);   // die Station zählt in ihrem update() noch ihr eigenes Tempo dazu
  }
  // Fahrt zur Ansicht `to`; der Schwung der laufenden Bewegung klingt aus (Wechsel mitten in der Fahrt ohne Ruck)
  function fly(to, spot) {   // spot = Ort des Themas, für den `to` gilt
    const b = bodyOf(lv), d = to.pos.distanceTo(to.target);
    run = { ...track(now(), to, b ? b.c : lv.home.target.clone(), b ? b.r : 0), t: 0, p0: spot || null, v: last };
    if (still()) run.T = 0.6;
    place = null;
    Object.assign(ctrl, { minDistance: Math.min(ctrl.minDistance, d * 0.3), maxDistance: Math.max(ctrl.maxDistance, d * 1.6), minPolarAngle: 0, maxPolarAngle: Math.PI });
    return run.T;
  }
  // wieder in der Ansicht davor: Grenzen der Steuerung und Uhr wie vorher
  function done() { if (ctrl) Object.assign(ctrl, { minDistance: 0, maxDistance: Infinity }, lv.orbit); freeClock(); last = null; }
  return {
    active: () => !!h, flying: () => !!run,
    settled: () => !run && !slides.length && (!clock || clock.t >= clock.T),   // Kamera, Regler und Uhr stehen (Tests)
    // Thema steht im Bild (Markierung zeigen): auf den letzten Metern der Fahrt oder danach
    there: () => !!h && (!run || run.t > 0.72),
    start(level, controls, topic) {
      if (lv !== level) { kept.clear(); saved = last = clock = seen = null; }
      lv = level; ctrl = controls;
      const stops = STOPS[lv.id] || {}, next = { ...stops['*'], ...stops[topic.id] }, b = bodyOf(lv);
      if (!saved) saved = { ...now(), jd: lv.space ? lv.space.get() : 0 };
      restore(next.set);
      const film = h && o.own;   // die Station führt schon: ihr Tempo läuft weiter
      if (h && ((o.view && !next.view) || o.own)) lv.endFocus?.();
      h = topic; o = next;
      for (const [id, v] of Object.entries(o.set || {})) { const c = ctl(lv, id); if (c) { if (!kept.has(id)) kept.set(id, c.value); turnTo(c, v, o.slide); } }
      h.enter?.();
      if (!o.view && !o.own) lv.letGo?.();
      // Zielansicht für die Endwerte der gleitenden Regler: das Jahr verschiebt Schatten, Ringlicht und Themen-Orte
      let spot = null;
      const place0 = () => lv.space && lv.space.set(lv.space.get());   // Themen-Orte sofort nachziehen
      const led = o.view || o.own, aim = () => {   // led = die Station führt die Kamera selbst
        for (const x of slides) put(x.c, x.b);
        place0();
        spot = h.pos.clone();
        const p = (h.view && h.view(ctrl.object)) || poseOf(lv, h, o, ctrl.object);
        for (const x of slides) put(x.c, x.a);
        if (slides.length) place0();
        if (!led) lv.letGo?.();
        return p;
      };
      let to = led ? null : aim(), jd = null;
      // Uhr anhalten, wo das Licht zählt: Boden, Raumfahrzeuge, Planet am Himmel; im Dunkeln auf die nächste helle Zeit
      const hold = lv.space && !o.run && sunOf(lv) && (o.event || o.front || o.moon || (!led && (to.ground || (!b && DAYS[lv.id]))));
      if (hold) {
        const was = lv.space.get();
        jd = o.night ? null : daylight(lv, h, b && b.c, o);
        if (jd !== null && Math.abs(jd - was) < 1e-9) jd = null;
        if (jd !== null && to) { lv.space.set(jd); to = aim(); lv.space.set(was); }
      }
      if (led) { ctrl.push = o.own ? null : last; rest = o.own && last && !film ? { m: last, t: 0 } : null; run = place = null; if (o.view) put(ctl(lv, 'view'), o.view); }
      const T = led ? TOUR.view : fly(to, spot);
      if (hold) setClock(jd, T); else freeClock();
    },
    // Karte zu: Kamera (und Uhr) zurück in die Ansicht vor dem Rundgang
    end() {
      if (!h) return;
      lv.endFocus?.();
      restore();
      h = o = null;
      const T = fly(saved);
      if (clock) setClock(saved.jd, T);
      saved = null;
    },
    // Besucher (Ziehen) oder Station führt die Kamera: Fahrt bricht ab, das Thema bleibt offen; stay = ein bewegtes Thema weiter begleiten
    release(stay) {
      run = last = null;
      place = stay && h ? h.pos.clone() : null;
      if (!h) done();
    },
    // sofort aus (Stationswechsel, Film) → Ansicht vor dem Rundgang oder null
    stop() {
      const before = saved && { pos: saved.pos, target: saved.target };
      if (h) { lv.endFocus?.(); restore(); }
      for (const x of slides) put(x.c, x.b);
      slides = [];
      if (lv) lv.letGo?.();
      freeClock();
      h = o = run = saved = last = place = null;
      return before;
    },
    // je Bild, nach lv.advance und vor den Steuerungen
    step(dt) {
      if (slides.length) slide(dt);
      if (ctrl) ctrl.led = !!run;   // glide.js: das Oben der Kamera führt dann die Fahrt
      if (!h && !run && !clock) return;
      const cam = ctrl.object, was = now(), moves = h && !clock && !o.far && !o.view && !o.own && o.at !== 'c';   // bewegtes Thema (Mond, Sonde)
      tick(dt);
      if (rest && o && o.own && !run) { if (!drift(cam.position, ctrl.target, rest.m, rest.t += dt, dt)) rest = null; } else rest = null;
      if (!(o && (o.view || o.own)) && (run || clock || slides.length)) lv.letGo?.();   // Uhr und Jahr springen: die Station dreht die Kamera nicht mit
      if (run) {
        run.t = Math.min(1, run.t + dt / run.T);
        const s = unwarp(run.cum, smoother(0, 1, run.t)), p = run.at(s);
        if (moves) { const d = h.pos.clone().sub(run.p0); p.pos.addScaledVector(d, s); p.target.addScaledVector(d, s); }
        carry(p, run.v, run.t * run.T, run.T);
        ctrl.target.copy(p.target);
        cam.position.copy(p.pos);
        cam.up.copy(p.up);
        cam.lookAt(ctrl.target);
        if (run.t >= 1) {
          run = null;
          if (h) place = h.pos.clone();
          else return done();
        }
      } else if (moves && place) {   // begleiten
        const d = h.pos.clone().sub(place);
        ctrl.target.add(d);
        cam.position.add(d);
        place.copy(h.pos);
      }
      const a = o && (o.view || o.own) && seen ? seen : was, b = a === seen ? was : now();   // führt die Station, zählt ihr Weg seit dem letzten Bild
      if (dt > 0) last = momentum(a, b, dt);
      seen = now();
    },
  };
}
