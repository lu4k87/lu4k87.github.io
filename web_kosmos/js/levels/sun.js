// Station 02B: Sonne aus der Nähe (Einheit 1 R☉ = 695.700 km), Abstecher vom Sonnensystem. Heimpose knapp über dem Sonnenrand:
// Scheibe unten, darüber Magnetbögen und ein großer Gasbogen vor dem All. Bild aus echten Daten (sunreal.js): Karten der
// NASA-Sonde SDO aus einem ganzen Umlauf im Mai 2024 (304, 171, 193 Å und Weißlicht), Magnetbögen aus dem gemessenen Magnetfeld.
// Nachgebaut sind Gasbogen, Sonnenstürme (nach SDO-Filmen vom 31.08.2012 und 07.06.2011), Spikulen und das Brodeln.
// Die Karte dreht sich als Ganzes mit der Carrington-Rate; die echte Sonne dreht am Äquator schneller als an den Polen.
// Wahl des Users 01.01.2027: Glut:A (glutrote Oberfläche), Bogen:B (großer Gasbogen), Sturm:C (Sturm mit Druckwelle und Auswurf).

import * as THREE from 'three';
import { julianDate, mulberry32, hideBehind } from '../astro.js';
import { solarSky } from '../space.js';
import { qLook } from '../flightmath.js';
import { registerLayers } from '../layers.js';
import { GRADES, globalGrade, onSettings, settings } from '../settings.js';
import { createReal, createStorms, dirOf, SITES } from '../sunreal.js';
import { createCorona } from '../suncorona.js';
import { createFlare } from '../flare.js';
import { createComet } from '../suncomet.js';

const RAD = Math.PI / 180;
const R_SUN = 6.957e8;   // m (nasa-sun: 695.700 km)
const Y = new THREE.Vector3(0, 1, 0);
const RATE = 360 / 25.38;   // Drehung der Karte [°/Tag] (Carrington, siderisch)
// Wellenlängen (Werte für ?ctl=chan:171): Ansicht in sunreal.js, Farbscheibe, Schichten im Schichtschnitt, Erklärzeile
const CH = [
  { v: '304', n: 0, name: '304 Å', on: [1, 2], shows: 'Chromosphäre und Übergangsregion',
    disc: 'radial-gradient(circle, #ffb45a 0%, #e8641c 48%, #a12a06 86%, #3a0a02 100%)',
    cap: '<b>304 Å · Helium · ≈ 50.000 K</b> – das glutrote Gas direkt über der Oberfläche: helle Felder über den Magnetpolen, Gasbögen am Rand, dunkle Filamente auf der Scheibe.' },
  { v: '171', n: 1, name: '171 Å', on: [2, 3], shows: 'Übergangsregion und ruhige Korona',
    disc: 'radial-gradient(circle, #fbe9a0 0%, #d9b030 50%, #7d5e0a 88%, #2a1f02 100%)',
    cap: '<b>171 Å · Eisen · ≈ 0,6 Mio. K</b> – goldene Magnetbögen: heißes Gas folgt den Feldlinien über den aktiven Regionen.' },
  { v: '193', n: 3, name: '193 Å', on: [3], shows: 'die heiße Korona',
    disc: 'radial-gradient(circle, #f0d2a0 0%, #b98545 52%, #5e3a14 88%, #1e1206 100%)',
    cap: '<b>193 Å · Eisen · ≈ 1,3 Mio. K</b> – heiße Korona: aktive Regionen hell, koronale Löcher fast schwarz. Aus ihnen strömt schneller Sonnenwind.' },
  { v: 'wl', n: 2, name: 'Weißlicht', on: [0], shows: 'die Photosphäre',
    disc: 'radial-gradient(circle, #fff4d8 0%, #f6c66e 55%, #c8701e 92%, #7a3a0c 100%)',
    cap: '<b>Weißlicht · 5.772 K</b> – die sichtbare Oberfläche: brodelnde Granulation, dunkle Flecken, zum Rand hin dunkler.' },
];
const chOf = (v) => CH.find((c) => c.v === v) || CH[0];
const LAYERS = ['Photo&shy;sphäre', 'Chromo&shy;sphäre', 'Über&shy;gangs&shy;region', 'Korona'];
// Zeitraffer der Rotation [Tage je Sekunde]
const SPEEDS = [[0, 'Stopp'], [1 / 24, '1 h/s'], [0.25, '6 h/s'], [1, '1 Tag/s'], [3, '3 Tage/s']];
const OPTICS = ['Master-Optik (Referenz)', 'Klassischer Film-Halo'];
const fmtDays = (d) => `${d.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Tage`;
// Orte auf der Karte [Carrington-Länge, Breite]: größter Fleck der Region AR 13664, koronales Loch
const SPOT = [349.9, -20.2], HOLE = [322, -33.4];

export function create(ctx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.002, 400);
  const stars = solarSky(ctx);
  scene.add(stars);
  const ta0 = ctx.still ? 0.2 : 1;   // Bewegung reduziert: Brodeln mit 20 % Tempo, keine Stürme von selbst
  const qp = new URLSearchParams(location.search);

  // ---------- Heimpose: Kamera 0,25 R☉ über der Oberfläche, Blick über den Rand ----------
  // Q = oberster Randpunkt aus Sicht der Kamera (Tangente in der y-z-Ebene), Blickziel knapp darüber
  const C0 = new THREE.Vector3(0, 0.55, 1.12), dC = C0.clone().normalize();
  const aL = Math.acos(1 / C0.length());   // Winkel Kamerafußpunkt → Rand
  const bQ = Math.atan2(C0.y, C0.z) + aL;
  const Q = new THREE.Vector3(0, Math.sin(bQ), Math.cos(bQ));
  const home = { pos: C0.clone(), target: Q.clone().multiplyScalar(1.06) };
  // Screenshots: ?view=disk zeigt die ganze Scheibe
  if (qp.get('view') === 'disk') { home.pos.setLength(3); home.target.set(0, 0, 0); }

  // Achsen frei (space.js): jede Fahrt dreht die Station so, dass die Kamera ohne Drehung ankommt – Anflug gerade (User 09.11.2026).
  // Ohne Anflug steht der Himmel wie in der Heimpose des Sonnensystems
  const camQ = new THREE.Quaternion(...qLook(home.pos.clone().sub(home.target).toArray()));
  let jd = julianDate(ctx.date);
  const space = { q: stars.quaternion, get: () => jd, rate: () => 0, set(x) { jd = x; }, fit: ({ q }) => space.q.copy(camQ).multiply(q.clone().invert()) };
  space.fit({ q: new THREE.Quaternion(...qLook([-3.2, 4.4, 7.4])) });

  // ---------- Ausrichtung: die Region AR 13664 steht oben am sichtbaren Rand, ihre Neutrallinie schräg zum Blick ----------
  // Achsenkreuz im Bild (W = Ort über dem Rand, T quer, S längs) und auf der Karte (m, t, s) → Drehung Karte → Welt
  const e1 = Q.clone().addScaledVector(dC, -Q.dot(dC)).normalize(), e2 = new THREE.Vector3().crossVectors(dC, e1);
  const capPt = (a, b) => dC.clone().multiplyScalar(Math.cos(a)).addScaledVector(e1, Math.cos(b) * Math.sin(a)).addScaledVector(e2, Math.sin(b) * Math.sin(a)).normalize();   // a = Winkel vom Kamerafußpunkt, b = Richtung (0 = zum oberen Rand)
  const W = capPt(aL - 4 * RAD, 0), T = dC.clone().addScaledVector(W, -dC.dot(W)).normalize(), S = new THREE.Vector3().crossVectors(W, T);
  const ar = SITES[0], t0 = new THREE.Vector3().crossVectors(ar, Y).normalize(), s0 = new THREE.Vector3().crossVectors(ar, t0);
  const mat = (a, b, c) => new THREE.Matrix4().makeBasis(a, b, c);
  const qG = new THREE.Quaternion().setFromRotationMatrix(mat(W, T, S).multiply(mat(ar, t0, s0).transpose())), qGi = qG.clone().invert();
  const toMap = (v) => v.clone().applyQuaternion(qGi);

  // Gasbogen am rechten Rand, quer zum Blick
  const foot = (b) => capPt(aL - 0.5 * RAD, b), fa = foot(-0.26), fb = foot(-0.60), fm = fa.clone().add(fb).normalize();
  const real = createReal(ctx, { ar, arch: { o: toMap(fm), t: toMap(fa.sub(fb)).normalize() } });
  const map = real.group;
  scene.add(map);

  const corona = createCorona(mulberry32(29));   // nur im Weißlicht
  scene.add(corona);
  const sunFlare = createFlare({ strength: 1.15, own: true });   // Linsenreflex mit Ring (bleibt, Wahl des Users 01.01.2027)
  scene.add(sunFlare);
  const cr = mulberry32(97), comet = createComet(cr);   // seltener Sonnenstreifer-Komet (suncomet.js)
  scene.add(comet.group);

  // ---------- Zustand ----------
  let chan = CH[0].v, tourChan = null, spdIdx = 1, rotOn = false, days = 0, gradeIdx = 1;
  let spin = 0, spinOn = false;   // zusätzliche Drehung [°] im Thema „Pol und Rotation“, läuft danach zurück
  let opticIdx = 0, ghostOn = true, ghostMotionOn = true, cometOn = true, cometTimer = 45 + cr() * 45, archH = 1;
  const storm = createStorms(real, cr);
  if (qp.has('storm')) Object.assign(storm, { k: +qp.get('storm'), hold: true });   // Screenshots: ?storm=0.34 hält den Sturm an
  const look = { exposure: 1.0, bloom: 0.12 };
  // globaler Farblook (Einstellungen → Bild) gewinnt: dann bleibt die Sonne neutral und main.js legt ihn darüber
  const applyGrade = () => Object.assign(look, GRADES[globalGrade() ? 0 : gradeIdx][1]);
  applyGrade();
  const offGrade = onSettings((keys) => { if (keys.includes('grade')) applyGrade(); });
  const applyChan = () => { const n = chOf(tourChan ?? chan).n; real.setLook(n); corona.visible = n === 2; };
  applyChan();

  // ---------- Lage der Karte, Ort des Sturms ----------
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), qSpin = new THREE.Quaternion();
  const turn = () => map.quaternion.copy(qG).multiply(qSpin.setFromAxisAngle(Y, (days * RATE + spin) * RAD));
  turn();
  const world = (v, out, h = 1) => out.copy(v).applyQuaternion(map.quaternion).multiplyScalar(h);
  const facing = (p, cam) => tmp.copy(cam.position).sub(p).normalize().dot(tmp2.copy(p).normalize());
  // Ort des ersten Sturms schon in der Heimpose bestimmen: dort liegt das ruhende Filament bei der Ankunft
  camera.position.copy(home.pos); camera.lookAt(home.target); camera.aspect = 2.4; camera.updateProjectionMatrix();
  real.aim(camera);

  // ---------- Ebenen (Zahnrad „Station · Sonne“, Zeitleiste) ----------
  const TH = (k) => `img/layers/sun/${k}.webp`;   // Vorschaubilder der Ebenen (tools/layer_thumbs.py)
  registerLayers('sun', [
    { id: 'rot', type: 'play', group: 'Zeit', label: 'Rotation im Zeitraffer', value: spdIdx, min: 1, max: SPEEDS.length - 1, step: 1, fmt: (i) => SPEEDS[Math.round(i)][1],
      set: (i, playing) => { spdIdx = Math.round(i); rotOn = playing; }, get: () => ({ value: spdIdx, playing: rotOn }),
      status: () => (rotOn ? `Sonnenrotation · ${fmtDays(days)} vergangen` : `Sonnenrotation angehalten · ${fmtDays(days)}`) },
    { id: 'grade', type: 'range', group: 'Bild', label: 'Farblook', buttons: true, thumbs: GRADES.map((_, i) => TH(`grade-${i}`)), value: gradeIdx, min: 0, max: GRADES.length - 1, step: 1, fmt: (i) => GRADES[Math.round(i)][0], set: (v) => { gradeIdx = Math.round(v); applyGrade(); },
      active: () => !globalGrade(), only: 'Ruht, solange unter Allgemeine Einstellungen → Bild der Farblook nicht auf „Je Station“ steht.' },
    { id: 'cloops', type: 'toggle', group: 'Magnetfeld und Gas', label: 'Magnetbögen', thumb: TH('cloops'), value: true, set: (v) => { real.on.lines = v; } },
    { id: 'loopGain', type: 'range', label: 'Leuchtkraft der Bögen', value: 1, min: 0.3, max: 2.5, step: 0.1, unit: '×', sub: true, set: (v) => { real.setLines(v); }, active: () => real.on.lines, only: 'Nur solange „Magnetbögen“ an ist.' },
    { id: 'prom', type: 'toggle', label: 'Gasbogen am Rand', thumb: TH('prom'), value: true, set: (v) => { real.on.arch = v; } },
    { id: 'promH', type: 'range', label: 'Höhe des Gasbogens', value: 1, min: 0.5, max: 1.8, step: 0.1, unit: '×', sub: true, set: (v) => { archH = v; real.arch.u.uH.value = 0.125 * v; }, active: () => real.on.arch, only: 'Nur solange „Gasbogen am Rand“ an ist.' },
    { id: 'spic', type: 'toggle', label: 'Gashärchen am Rand (Spikulen)', thumb: TH('spic'), value: true, set: (v) => { real.on.spic = v; } },
    { id: 'flares', type: 'toggle', group: 'Sonnenstürme', label: 'Stürme von selbst', thumb: TH('flares'), value: true, set: (v) => { storm.auto = v; } },
    { id: 'flareRate', type: 'range', label: 'Häufigkeit', value: 1, min: 0.3, max: 3, step: 0.1, unit: '×', sub: true, set: (v) => storm.setRate(v), active: () => storm.auto, only: 'Nur solange „Stürme von selbst“ an ist.' },
    { id: 'ejectAmt', type: 'range', label: 'Stärke', value: 1, min: 0.3, max: 1.6, step: 0.1, unit: '×', sub: true, set: (v) => { storm.amt = v; } },
    { id: 'wave', type: 'toggle', label: 'Druckwelle über die Oberfläche', thumb: TH('wave'), value: true, sub: true, set: (v) => { real.on.wave = v; } },
    { id: 'flareNow', type: 'action', show: true, label: 'Nächster Sonnensturm', button: 'Jetzt auslösen', sub: true, run: () => storm.erupt(camera, 0.05) },
    { id: 'comet', type: 'toggle', group: 'Komet', label: 'Sonnenstreifer-Komet (selten)', value: true, set: (v) => { cometOn = v; if (!v) comet.stop(); } },
    { id: 'cometNow', type: 'action', show: true, label: 'Nächster Komet', button: 'Komet jetzt', sub: true, run: () => { comet.start(camera); } },
    { id: 'lensOptic', type: 'range', group: 'Linsenreflex', label: 'Optik-Stil', value: opticIdx, min: 0, max: OPTICS.length - 1, step: 1, fmt: (i) => OPTICS[Math.round(i)], set: (v) => { opticIdx = Math.round(v); sunFlare.userData.setOptic(opticIdx === 0 ? 'master' : 'classic'); } },
    { id: 'lensGhost', type: 'toggle', label: 'Magenta-Sensor-Ghost', value: true, sub: true, set: (v) => { ghostOn = v; sunFlare.userData.setGhost(ghostOn, ghostMotionOn); } },
    { id: 'ghostMotion', type: 'toggle', label: 'Ghost-Parallaxe auf optischer Achse', value: true, sub: true, set: (v) => { ghostMotionOn = v; sunFlare.userData.setGhost(ghostOn, ghostMotionOn); } },
  ]);

  // ---------- Infotafel: Wellenlänge ----------
  const LAY = (c) => `<div class="sw-cut" role="img" aria-label="Schichtschnitt, schematisch: ${c.name} zeigt ${c.shows}">${LAYERS.map((l, i) => `<span${c.on.includes(i) ? ' class="is-on"' : ''}>${l}</span>`).join('')}</div>
    <p class="sw-axis">von der Oberfläche nach außen →</p><p class="sw-cap">${c.cap}</p>`;
  const controls = [
    { id: 'chan', type: 'swatch', label: 'Wellenlänge · Schicht', value: chan, options: CH.map((c) => [c.v, c.name, c.disc]), set: (v) => { chan = chOf(v).v; applyChan(); }, detail: (v) => LAY(chOf(v)) },
  ];

  // ---------- Themen: jedes mit Ort auf der Karte, eigenem Blick und der Wellenlänge, in der man es sieht ----------
  const gran = toMap(capPt(aL - 9 * RAD, 0.3)), spotD = dirOf(...SPOT), holeD = dirOf(...HOLE), archD = toMap(fm), footD = toMap(foot(-0.53));
  // Blick auf den Ort d (Karte) aus der Höhe h, um tilt [°] zur Seite geneigt (Richtung az [°], 0 = zum Pol), Ziel lift über dem Boden
  const from = (d, h, tilt, az, lift = 0) => () => {
    const n = world(d, new THREE.Vector3()), up = world(Y, new THREE.Vector3()).addScaledVector(n, -world(Y, tmp).dot(n)).normalize();
    const side = up.applyAxisAngle(n, az * RAD), target = n.clone().multiplyScalar(1 + lift);
    return { target, pos: target.clone().addScaledVector(n, h * Math.cos(tilt * RAD)).addScaledVector(side, h * Math.sin(tilt * RAD)) };
  };
  // Gasbogen am Rand: waagrecht aus der Richtung der Übersicht, die Füße stehen auf der Kimm
  const archSide = toMap(dC.clone());
  const archView = () => {
    const n = world(archD, new THREE.Vector3()), s = world(archSide, new THREE.Vector3()), target = n.clone().multiplyScalar(1.06);
    s.addScaledVector(n, -s.dot(n)).normalize();
    return { target, pos: target.clone().addScaledVector(s, 0.62).addScaledVector(n, 0.04) };
  };
  const limbView = () => ({ pos: C0.clone(), target: world(real.site, new THREE.Vector3(), 1.12) });
  const side = (d, k, r) => () => ({ target: new THREE.Vector3(), pos: world(d, new THREE.Vector3(), k).add(dC).normalize().multiplyScalar(r) });   // ganze Sonne, d im Bild
  const H = (id, focus, d, h, chanFor, view, visible, extra) => ({ id, kind: 'info', pos: new THREE.Vector3(), focus: () => focus, visible, view, d, h,
    enter: () => { tourChan = chanFor; spinOn = false; applyChan(); extra?.(); } });
  const sees = (id, min) => (cam) => facing(hs[id].pos, cam) > min;
  const hs = {
    gran: H('gran', 0.12, gran, 1, 'wl', from(gran, 0.09, 38, 200), sees('gran', 0.05)),
    spots: H('spots', 0.3, spotD, 1, 'wl', from(spotD, 0.30, 30, 210), sees('spots', 0.05)),
    pole: H('pole', 1.2, Y.clone(), 1, '304', side(Y, 0.8, 3.3), sees('pole', -0.1), () => { spinOn = true; }),
    filament: H('filament', 0.5, footD, 1.035, '304', from(archD, 0.55, 14, 250, 0.05), () => real.on.arch),   // derselbe Gasbogen von oben: dunkel vor der Scheibe
    prom: H('prom', 0.5, archD, 1.12, '304', archView, () => real.on.arch),
    region: H('region', 0.6, ar, 1.05, '171', from(ar, 0.50, 74, 150, 0.07), sees('region', -0.35)),
    hole: H('hole', 0.9, holeD, 1, '193', from(holeD, 1.0, 24, 0), sees('hole', 0.05)),
    flare: H('flare', 0.6, null, 1.02, '304', limbView, sees('flare', -0.3), () => { if (storm.k < 0) storm.wait = Math.min(storm.wait, 3.5); }),
    wind: H('wind', 3, null, 1, 'wl', () => ({ target: new THREE.Vector3(), pos: dC.clone().multiplyScalar(4.6) }), () => true),
  };
  const hotspots = hideBehind(Object.values(hs), [{ center: { x: 0, y: 0, z: 0 }, radius: 1 }]);   // nie hinter der Sonne
  function placeHotspots() {
    for (const h of hotspots) if (h.d) world(h.d, h.pos, h === hs.prom ? 1 + 0.118 * archH : h.h);
    world(real.site, hs.flare.pos, hs.flare.h);
    hs.wind.pos.copy(Q).multiplyScalar(1.7);
  }
  placeHotspots();

  return {
    straight: true,   // Anflug ohne Bahnkurve: gerade auf die Sonnenmitte (User 09.11.2026)
    body: { r: 1 },   // Körper der Station: Flüge zeigen ihn in beiden Stationen gleich groß (flightpath.js match)
    scene, camera, home, ready: Promise.all([stars.userData.ready, real.ready]), unit: R_SUN, hotspots, controls, look, space,
    orbit: { minDistance: 0.06, maxDistance: 40, cineSpeed: 0.4 },
    endFocus() { tourChan = null; spinOn = false; applyChan(); },   // Thema verlassen: wieder die gewählte Wellenlänge
    update(dt, t, cam, flying) {
      if (!flying && rotOn) days += dt * SPEEDS[spdIdx][0];
      const ta = t * ta0, px = 2 * Math.tan(cam.fov * RAD / 2) / Math.max(ctx.renderer.domElement.height, 1);
      // Thema „Pol und Rotation“: 6 Stunden je Sekunde; danach dreht die Karte auf dem kürzesten Weg zurück
      if (spinOn && !ctx.still) spin += dt * 0.25 * RATE;
      else if (spin) { spin = ((spin + 180) % 360) - 180; spin *= Math.exp(-dt / 0.7); if (Math.abs(spin) < 0.01) spin = 0; }
      turn();
      // Nahebene mit dem Abstand zur Oberfläche
      const nr = THREE.MathUtils.clamp((cam.position.length() - 1) * 0.2, 5e-4, 0.05);
      if (Math.abs(nr - camera.near) / camera.near > 0.05) { camera.near = nr; camera.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
      if (corona.visible) corona.userData.update(ta, cam, 1, map.quaternion);
      storm.update(dt * ta0, cam, !ctx.still && !flying);
      real.update(ta, cam, px);
      if (cometOn && !ctx.still && !flying && !comet.active) { cometTimer -= dt; if (cometTimer <= 0) { comet.start(cam); cometTimer = 70 + cr() * 80; } }
      comet.update(dt * ta0, cam, px);
      sunFlare.userData.update(new THREE.Vector3(0, 0, 0), cam, [], settings.S.lens, dt);
      placeHotspots();
    },
    // Kamera bleibt über der Oberfläche (die Steuerung kreist um einen Punkt über dem Rand)
    orbitUpdate(c) {
      const r = c.object.position.length();
      if (r < 1.03) c.object.position.multiplyScalar(1.03 / r);
    },
    live: () => `${chOf(tourChan ?? chan).name} · ${storm.k >= 0 ? 'Sonnensturm läuft' : 'ruhige Phase'} · ${rotOn ? `Zeitraffer ${SPEEDS[spdIdx][1]}` : 'Rotation angehalten'}`,
    setPixelRatio(pr) { stars.userData.setPixelRatio(pr); },
    setDetail(d) { real.setDetail(d); },
    dispose() {
      offGrade();
      real.dispose();
      comet.dispose();
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      scene.remove(sunFlare);
    },
  };
}
