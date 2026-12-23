// Region als Reliefkarte: Rhein, Städte, Wälder; Lage aus der Einsatzgebiets-Karte (600 × 600 Einheiten → 60 × 60).
import * as THREE from 'three';
import { Batch, U, canvas, lerp, mat4, normalMap, ramp, rng, smooth, texture } from './util.js';

const pt = (x, y) => [(x - 300) / 10, (y - 300) / 10];
export const TOWNS = [
  { k: 'kamp', name: 'Kamp-Lintfort', n: 2, at: pt(254, 299), size: 1.7, office: true }, { k: 'moers', name: 'Moers', n: 6, at: pt(322, 370), size: 2.5 }, { k: 'duisburg', name: 'Duisburg', n: 4, at: pt(446, 400), size: 4.2 },
  { k: 'krefeld', name: 'Krefeld', n: 1, at: pt(288, 524), size: 3.6 }, { k: 'dinslaken', name: 'Dinslaken', n: 1, at: pt(430, 214), size: 2.0 }];
const SMALL = [[316, 85, 1.7], [64, 277, 1.4], [301, 239, 1.0], [250, 376, 1.2], [530, 340, 3.6], [395, 300, .9], [360, 262, .7], [190, 345, .7], [215, 235, .6], [330, 440, .9], [160, 440, .8], [470, 480, 2.0], [120, 180, .7], [500, 250, 1.6], [385, 470, 1.3], [120, 380, .6]];
const RHINE = 'M428 760C424 700 440 640 428 600C414 560 360 536 356 502 352 470 425 450 424 420 423 395 420 380 415 365 405 320 392 290 386 261 378 230 360 210 351 193 335 150 310 110 300 89 280 70 240 55 214 55 190 55 165 30 146 0';

export function createRegion(q) {
  const R = rng(33), rr = (a, b) => a + (b - a) * R(), gs = () => (R() + R() + R() - 1.5) / 1.5, g = new THREE.Group(); g.visible = false;
  // Rhein abtasten
  const sp = document.createElementNS('http://www.w3.org/2000/svg', 'path'); sp.setAttribute('d', RHINE); const L = sp.getTotalLength(), N = 260, river = [];
  for (let i = 0; i <= N; i++) { const p = sp.getPointAtLength(L * i / N); river.push(new THREE.Vector2((p.x - 300) / 10, (p.y - 300) / 10)); }
  const dRiver = (x, z) => { let d = 1e9; for (let i = 0; i < river.length; i += 2) d = Math.min(d, (river[i].x - x) ** 2 + (river[i].y - z) ** 2); return Math.sqrt(d); };
  const spots = [...TOWNS.map(t => [...t.at, t.size]), ...SMALL.map(([x, y, s]) => [...pt(x, y), s])];

  // Boden: Feldmosaik
  const S = q.high ? 2048 : 1024, M = 110, k = S / M, c = canvas(S), x = c.getContext('2d'), P = (a, b) => [(a + M / 2) * k, (b + M / 2) * k];
  x.fillStyle = '#74854a'; x.fillRect(0, 0, S, S); const F = ['#7f9150', '#a39f5e', '#c2ae6c', '#66803f', '#94985c', '#cfbb7c', '#5d773b', '#8f7f54', '#768b48'];
  for (let i = 0; i < 2600; i++) { const [a, b] = P(rr(-55, 55), rr(-55, 55)), w = rr(.5, 1.9) * k, h = rr(.25, .9) * k; x.save(); x.translate(a, b); x.rotate(Math.sin(a * .004) * .5 + (R() > .5 ? 1.57 : 0)); x.fillStyle = F[i % 9]; x.fillRect(-w / 2, -h / 2, w, h); x.fillStyle = 'rgba(40,46,20,.10)'; for (let j = -h / 2; j < h / 2; j += 3) x.fillRect(-w / 2, j, w, 1); x.restore(); }
  for (const [a, b, s] of spots) { const [u, v] = P(a, b), gr = x.createRadialGradient(u, v, 0, u, v, s * 1.05 * k); gr.addColorStop(0, 'rgba(171,158,138,.95)'); gr.addColorStop(.6, 'rgba(160,150,124,.7)'); gr.addColorStop(1, 'rgba(150,145,110,0)'); x.fillStyle = gr; x.fillRect(u - s * 1.1 * k, v - s * 1.1 * k, s * 2.2 * k, s * 2.2 * k); }
  const road = (pts, w, col) => { x.strokeStyle = col; x.lineWidth = w * k; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => { const [u, v] = P(...pt(a, b)); if (i) { const [pu, pv] = P(...pt(...pts[i - 1])); x.quadraticCurveTo(pu, pv, (pu + u) / 2, (pv + v) / 2); } else x.moveTo(u, v); }); x.stroke(); };
  for (const [w, col] of [[.2, '#6b6250'], [.13, '#e9dfc6']]) { road([[210, -200], [215, 60], [235, 200], [285, 290], [300, 360], [262, 440], [262, 560], [250, 800]], w, col); road([[60, 372], [180, 372], [300, 400], [380, 398], [460, 430], [700, 430]], w, col); road([[262, 262], [330, 300], [420, 330], [520, 330], [700, 320]], w, col); road([[480, -100], [470, 120], [500, 300], [480, 480], [440, 700]], w, col); }
  for (const [a, b] of [[0, 1], [0, 3], [1, 4], [0, 4], [1, 3]]) { const A = TOWNS[a].at, C = TOWNS[b].at; road([[A[0] * 10 + 300, A[1] * 10 + 300], [(A[0] + C[0]) * 5 + 300 + rr(-20, 20), (A[1] + C[1]) * 5 + 300 + rr(-20, 20)], [C[0] * 10 + 300, C[1] * 10 + 300]], .06, '#ddd1b4'); }
  x.strokeStyle = 'rgba(196,184,140,.9)'; x.lineWidth = 1.9 * k; x.lineJoin = 'round'; x.beginPath(); river.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...P(p.x, p.y))); x.stroke(); x.strokeStyle = 'rgba(112,134,66,1)'; x.lineWidth = 1.6 * k; x.stroke();
  const land = new THREE.Mesh(new THREE.PlaneGeometry(M, M).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture(c), roughness: 1 })); land.receiveShadow = true; g.add(land);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x78894e, roughness: 1 })); out.position.y = -.05; g.add(out);

  // Wasser
  { const pos = [], uv = [], ix = []; river.forEach((p, i) => { const a = river[Math.max(0, i - 1)], b = river[Math.min(N, i + 1)], t = b.clone().sub(a).normalize(), w = .46 + Math.sin(i * .11) * .06; pos.push(p.x - t.y * w, .03, p.y + t.x * w, p.x + t.y * w, .03, p.y - t.x * w); uv.push(0, i * .16, 1, i * .16); if (i) { const j = i * 2; ix.push(j - 2, j, j - 1, j - 1, j, j + 1); } });
    const H = new Float32Array(256 * 256); for (let y = 0; y < 256; y++) for (let a = 0; a < 256; a++) H[y * 256 + a] = (Math.sin(a * .1 + Math.sin(y * .0736) * 2) + Math.sin(y * .1718 + Math.sin(a * .0491) * 3) + Math.sin((a + y) * .147)) * .16;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
    const nm = texture(normalMap(H, 256, 256, 1.6), { srgb: false, rx: .7, ry: 1.2 }), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x4d6a6e, roughness: .2, metalness: .1, normalMap: nm, normalScale: new THREE.Vector2(.35, .35), side: THREE.DoubleSide })); m.receiveShadow = true; g.add(m); g.userData.water = nm; }

  // Häuser: Kubus mit Satteldach, Dach ziegelrot
  { const w = 1, h = .6, d = .8, r = .42, p = [], cl = [], tri = (a, b, e, cc) => { p.push(...a, ...b, ...e); for (let i = 0; i < 3; i++) cl.push(...cc); }, quad = (a, b, e, f, cc) => { tri(a, b, e, cc); tri(a, e, f, cc); }, wc = [.9, .85, .76], rc = [.56, .27, .19], X = w / 2, Z = d / 2;
    quad([-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z], wc); quad([X, 0, -Z], [-X, 0, -Z], [-X, h, -Z], [X, h, -Z], wc); quad([X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z], wc); quad([-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z], wc); tri([X, h, Z], [X, h, -Z], [X, h + r, 0], wc); tri([-X, h, -Z], [-X, h, Z], [-X, h + r, 0], wc); quad([-X, h, Z], [X, h, Z], [X, h + r, 0], [-X, h + r, 0], rc); quad([X, h, -Z], [-X, h, -Z], [-X, h + r, 0], [X, h + r, 0], rc);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); geo.computeVertexNormals();
    const list = []; for (const [a, b, s] of spots) { const n = s * s * 95 * q.leaf | 0; for (let i = 0; i < n; i++) { const u = a + gs() * s * 1.05, v = b + gs() * s * .95; if (dRiver(u, v) < .85) continue; const z = rr(.11, .2), tall = s > 2 && Math.hypot(u - a, v - b) < s * .35 && R() > .75; list.push(mat4(u, 0, v, 0, Math.round(R() * 4) * .785 + Math.sin(u) * .3, 0, z * rr(1, 1.9), z * (tall ? rr(1.6, 3) : rr(.8, 1.2)), z)); } }
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), list.length), col = new THREE.Color(); list.forEach((e, i) => { m.setMatrixAt(i, e); m.setColorAt(i, col.setScalar(rr(.72, 1.12))); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }

  // Wälder
  { const list = [], woods = [[205, 262, 1.6], [170, 300, 1.8], [235, 330, .9], [150, 230, 2.4], [90, 330, 2.0], [350, 130, 1.8], [470, 170, 2.6], [520, 130, 2.6], [215, 170, 1.9], [120, 480, 2.0], [200, 480, 1.3], [355, 330, .8], [60, 160, 2.2], [410, 540, 1.3], [500, 560, 2.4], [330, 300, .7], [260, 130, 1.4], [30, 420, 2.4]];
    for (const [a, b, s] of woods) { const [u, v] = pt(a, b); for (let i = 0; i < s * s * 130 * q.leaf; i++) { const e = u + gs() * s * 1.2, f = v + gs() * s; if (dRiver(e, f) > .9) list.push(mat4(e, rr(.07, .12), f, 0, rr(0, 6), 0, rr(.1, .2), rr(.12, .24), rr(.1, .2))); } }
    for (let i = 0; i < 900 * q.leaf; i++) { const e = rr(-34, 34), f = rr(-32, 32); if (dRiver(e, f) > 1) list.push(mat4(e, .06, f, 0, rr(0, 6), 0, .09, rr(.09, .15), .09)); }
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1 }), list.length), col = new THREE.Color(); list.forEach((e, i) => { m.setMatrixAt(i, e); m.setColorAt(i, col.setHSL(rr(.2, .27), rr(.3, .42), rr(.16, .27))); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }

  // Stecknadeln, Bögen vom Büro zu den Städten
  const pins = {}, office = TOWNS[0].at, pm = c1 => new THREE.MeshStandardMaterial({ color: c1, roughness: .35, emissive: c1, emissiveIntensity: .25 });
  for (const t of TOWNS) { const h = 1.5 + t.n * .42, o = new THREE.Group(), mat = pm(0x59b130); o.position.set(t.at[0], 0, t.at[1]); const B = new Batch(); B.cyl(mat, .035, .035, h, 0, h / 2, 0, 10); B.add(mat, new THREE.SphereGeometry(.2 + t.n * .028, 28, 18), mat4(0, h, 0)); B.build(o); const ring = new THREE.Mesh(new THREE.RingGeometry(.42, .5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 })); ring.position.y = .3; o.add(ring); g.add(o); pins[t.k] = { o, mat, h, ring, w: 0 }; }
  const arcs = TOWNS.slice(1).map((t, i) => { const a = new THREE.Vector3(office[0], .3, office[1]), b = new THREE.Vector3(t.at[0], .3, t.at[1]), m = a.clone().lerp(b, .5); m.y = a.distanceTo(b) * .42; const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 60, .035, 8), me = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf5ffe9 })); g.add(me); return { me, n: geo.index.count, i }; });

  return { group: g, pins, anchor: k1 => { const p = pins[k1]; return new THREE.Vector3(p.o.position.x, p.h + .55, p.o.position.z); },
    update(k1, hot, dt) { g.userData.water.offset.y = U.time.value * .012; TOWNS.forEach((t, i) => { const p = pins[t.k], e = smooth(ramp(i * .1, .4 + i * .1, k1)); p.o.scale.set(1, Math.max(.001, e), 1); p.w = lerp(p.w, hot === t.k ? 1 : 0, 1 - Math.exp(-dt * 9)); p.mat.emissiveIntensity = .25 + p.w * 1.3; p.ring.scale.setScalar(1 + p.w * .8 + Math.sin(U.time.value * 1.6 + i) * .05); }); for (const a of arcs) a.me.geometry.setDrawRange(0, Math.round(a.n * smooth(ramp(.25 + a.i * .12, .7 + a.i * .1, k1)) / 6) * 6); } };
}
